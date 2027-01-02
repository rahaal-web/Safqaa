import { adminGrantHasPermission, isBootstrappedAdminToken } from './auth.ts';
import {
  DELETE_FIELD_SENTINEL,
  FirestoreClient,
  SERVER_TIMESTAMP_SENTINEL,
} from './firestoreRest.ts';
import { resolveAndValidateShippingCountry } from './geo.ts';
import { evaluatePromoCode, isWithinDateWindow, normalizePromoCode } from './promo.ts';
import {
  clampStr,
  CountryDoc,
  CreateOrderRequestBody,
  Env,
  isValidId,
  OfferDoc,
  parsePositiveInt,
  ProductDoc,
  PromoCodeDoc,
  round2,
  VerifiedFirebaseToken,
  WorkerHttpError,
} from './types.ts';

const OPEN_ORDER_STATUSES = new Set([
  'AwaitingConfirmation',
  'Pending',
  'Confirmed',
  'Shipped',
]);

const DEFAULT_CURRENCY_SYMBOL = 'ج.م';

interface StoreConfigDoc {
  shippingFee?: number;
  freeShippingThreshold?: number;
  paymentMethods?: Array<{
    id: string;
    type: string;
    nameAr?: string;
    nameEn?: string;
    enabled: boolean;
    requiresReceipt?: boolean;
  }>;
}

interface ResolvedOrderItem {
  productId: string;
  name: string;
  image: string;
  size: string;
  colorName: string;
  colorHex: string;
  price: number;
  quantity: number;
  categoryId?: string;
  category?: string;
  merchantId?: string;
  merchantName?: string;
}

function generateOrderId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 7);
  return `ord-${Date.now()}-${rand}`;
}

function generateOrderNumber(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return `SAFQA-${1000 + (buf[0] % 9000)}`;
}

function validateReceiptUrl(rawUrl: string | undefined): string {
  const clean = clampStr(rawUrl, 1000);
  if (!clean) return '';
  if (clean.startsWith('firestore-asset://') || clean.startsWith('https://')) {
    return clean;
  }
  throw new WorkerHttpError(
    400,
    'invalid_receipt_url',
    'Payment receipt URL must use https:// or firestore-asset://.',
    'رابط إيصال الدفع غير صالح.'
  );
}

function isHiddenPlaceholder(val?: string | null): boolean {
  const v = (val || '').trim().toLowerCase();
  return !v || v === 'n/a' || v === 'default' || v === 'none' || v === 'بدون';
}

function validateAndResolveVariant(
  product: ProductDoc,
  rawSize?: string,
  rawColorName?: string,
  rawColorHex?: string
): { size: string; colorName: string; colorHex: string } {
  const productSizes = Array.isArray(product.sizes)
    ? product.sizes.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const requestedSize = clampStr(rawSize, 40);
  let resolvedSize = 'N/A';

  if (productSizes.length > 0) {
    const matchedSize = productSizes.find((s) => s.toLowerCase() === requestedSize.toLowerCase());
    if (!matchedSize) {
      throw new WorkerHttpError(
        400,
        'invalid_product_size',
        `Selected size "${requestedSize || '-'}" is not available for "${product.name}".`,
        `المقاس أو الخيار المحدد غير متاح للمنتج "${product.name}".`
      );
    }
    resolvedSize = matchedSize;
  } else if (!isHiddenPlaceholder(requestedSize)) {
    resolvedSize = requestedSize;
  }

  const productColors = Array.isArray(product.colors)
    ? product.colors.filter((c) => c && typeof c.name === 'string' && c.name.trim())
    : [];
  const requestedColor = clampStr(rawColorName, 40);
  let resolvedColorName = 'Default';
  let resolvedColorHex = '#111114';

  if (productColors.length > 0) {
    const matchedColor = productColors.find(
      (c) => c.name.trim().toLowerCase() === requestedColor.toLowerCase()
    );
    if (!matchedColor) {
      throw new WorkerHttpError(
        400,
        'invalid_product_color',
        `Selected color "${requestedColor || '-'}" is not available for "${product.name}".`,
        `اللون المحدد غير متاح للمنتج "${product.name}".`
      );
    }
    resolvedColorName = clampStr(matchedColor.name, 40);
    resolvedColorHex = clampStr(matchedColor.hex || '#111114', 20) || '#111114';
  } else if (!isHiddenPlaceholder(requestedColor)) {
    resolvedColorName = requestedColor;
    const candidateHex = clampStr(rawColorHex, 20);
    resolvedColorHex = /^#[0-9a-fA-F]{3,8}$/.test(candidateHex) ? candidateHex : '#111114';
  }

  return { size: resolvedSize, colorName: resolvedColorName, colorHex: resolvedColorHex };
}

function getEffectiveUnitPrice(
  product: ProductDoc,
  activeOffers: OfferDoc[],
  nowMs: number
): number {
  const basePrice = Number(product.price);
  if (!Number.isFinite(basePrice) || basePrice <= 0) {
    throw new WorkerHttpError(
      400,
      'invalid_product_price',
      `Product "${product.name}" has an invalid price.`,
      `سعر المنتج "${product.name}" غير صالح.`
    );
  }

  let bestPrice = basePrice;
  for (const offer of activeOffers) {
    if (!offer.active) continue;
    if (offer.offerType !== 'product') continue;
    const specialPrice = Number(offer.specialPrice || 0);
    if (!Number.isFinite(specialPrice) || specialPrice <= 0 || specialPrice >= bestPrice) continue;
    const win = isWithinDateWindow(offer.startDate, offer.endDate, nowMs);
    if (!win.ok) continue;
    const matchesProduct =
      offer.productId === product.id ||
      (Array.isArray(offer.productIds) && offer.productIds.includes(product.id));
    if (matchesProduct) {
      bestPrice = round2(specialPrice);
    }
  }
  return bestPrice;
}

export async function userHasAdminPermission(
  db: FirestoreClient,
  token: VerifiedFirebaseToken,
  env: Env,
  perms: string[]
): Promise<boolean> {
  if (isBootstrappedAdminToken(token, env)) return true;
  const grantDoc = await db.getDoc<Record<string, unknown>>(`admins/${token.uid}`);
  return adminGrantHasPermission(grantDoc?.data ?? null, perms);
}

/**
 * Rolling 1-hour rate limiter persisted in server-only collection `serverRateLimits/{uid}`.
 */
export async function enforceHourlyRateLimit(
  db: FirestoreClient,
  uid: string,
  bucket: 'orders' | 'promoChecks',
  maxPerHour: number
): Promise<void> {
  const path = `serverRateLimits/${uid}`;
  const nowMs = Date.now();
  const oneHourAgoMs = nowMs - 3600_000;

  await db.runTransaction(async (tx) => {
    const snap = await tx.getDoc<Record<string, unknown>>(path);
    const data = snap?.data || {};
    const fieldName = bucket === 'orders' ? 'orderAttemptTimesMs' : 'promoCheckTimesMs';
    const rawList = Array.isArray(data[fieldName]) ? (data[fieldName] as unknown[]) : [];
    const recent = rawList
      .map((n) => Number(n))
      .filter((ts) => Number.isFinite(ts) && ts > oneHourAgoMs);

    if (recent.length >= maxPerHour) {
      throw new WorkerHttpError(
        429,
        'rate_limit_exceeded',
        bucket === 'orders'
          ? `Too many order attempts. Maximum ${maxPerHour} per hour.`
          : `Too many promo code checks. Maximum ${maxPerHour} per hour.`,
        bucket === 'orders'
          ? `تم تجاوز الحد المسموح لمحاولات الطلب (${maxPerHour} في الساعة). يرجى المحاولة لاحقاً.`
          : `تم تجاوز عدد محاولات تجربة أكواد الخصم (${maxPerHour} في الساعة). يرجى المحاولة لاحقاً.`
      );
    }

    recent.push(nowMs);
    const nextData: Record<string, unknown> = {
      ...data,
      uid,
      [fieldName]: recent.slice(-maxPerHour),
      updatedAt: SERVER_TIMESTAMP_SENTINEL,
    };
    if (snap) {
      tx.update(path, nextData, { updateTime: snap.updateTime });
    } else {
      tx.set(path, nextData, { exists: false });
    }
  });
}

async function fetchActivePromoByCode(
  db: FirestoreClient,
  rawCode: string,
  tx?: { getDoc: FirestoreClient['getDoc']; runQuery: FirestoreClient['runQuery'] }
): Promise<{ id: string; data: PromoCodeDoc; updateTime?: string } | null> {
  const code = normalizePromoCode(rawCode);
  if (!code) return null;

  const reader = tx ?? db;
  const direct = await reader.getDoc<PromoCodeDoc>(`promoCodes/${code}`);
  if (direct) {
    return { id: direct.id, data: { ...direct.data, id: direct.id, code: direct.data.code || direct.id }, updateTime: direct.updateTime };
  }

  const queried = await reader.runQuery<PromoCodeDoc>({
    from: [{ collectionId: 'promoCodes' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'code' },
        op: 'EQUAL',
        value: { stringValue: code },
      },
    },
    limit: 1,
  });
  if (queried.length > 0) {
    const doc = queried[0];
    return { id: doc.id, data: { ...doc.data, id: doc.id, code: doc.data.code || code }, updateTime: doc.updateTime };
  }
  return null;
}

export async function handleValidatePromo(
  db: FirestoreClient,
  token: VerifiedFirebaseToken,
  env: Env,
  body: { code?: string; items?: Array<{ productId?: string; quantity?: number }> }
): Promise<Record<string, unknown>> {
  const maxChecks = parsePositiveInt(env.MAX_PROMO_CHECKS_PER_HOUR, 30);
  await enforceHourlyRateLimit(db, token.uid, 'promoChecks', maxChecks);

  const normalizedCode = normalizePromoCode(body.code || '');
  if (!normalizedCode) {
    throw new WorkerHttpError(
      400,
      'empty_promo_code',
      'Please enter a promo code.',
      'يرجى إدخال كود الخصم.'
    );
  }

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 10) : [];
  if (rawItems.length === 0) {
    throw new WorkerHttpError(
      400,
      'empty_cart',
      'Cart is empty.',
      'سلة التسوق فارغة.'
    );
  }

  const productIds = Array.from(
    new Set(rawItems.map((it) => clampStr(it.productId, 128)).filter((id) => isValidId(id)))
  );
  if (productIds.length === 0) {
    throw new WorkerHttpError(400, 'invalid_items', 'Invalid cart items.', 'منتجات السلة غير صالحة.');
  }

  const [productsMap, activeOffers, promoFound] = await Promise.all([
    db.batchGet<ProductDoc>(productIds.map((id) => `products/${id}`)),
    db.runQuery<OfferDoc>({
      from: [{ collectionId: 'offers' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'active' },
          op: 'EQUAL',
          value: { booleanValue: true },
        },
      },
      limit: 100,
    }),
    fetchActivePromoByCode(db, normalizedCode),
  ]);

  const nowMs = Date.now();
  const offerDocs = activeOffers.map((d) => ({ ...d.data, id: d.id }));
  const pricedItems: ResolvedOrderItem[] = [];
  let subtotal = 0;

  for (const raw of rawItems) {
    const pid = clampStr(raw.productId, 128);
    const qty = Math.min(20, Math.max(1, Math.floor(Number(raw.quantity) || 1)));
    const pDoc = productsMap.get(`products/${pid}`);
    if (!pDoc || !pDoc.data.active || (pDoc.data.approvalStatus || 'approved') !== 'approved') {
      continue;
    }
    const unitPrice = getEffectiveUnitPrice({ ...pDoc.data, id: pid }, offerDocs, nowMs);
    subtotal += unitPrice * qty;
    pricedItems.push({
      productId: pid,
      name: pDoc.data.name,
      image: pDoc.data.images?.[0] || '',
      size: 'N/A',
      colorName: 'Default',
      colorHex: '#111114',
      price: unitPrice,
      quantity: qty,
      categoryId: pDoc.data.categoryId,
      category: pDoc.data.category,
    });
  }
  subtotal = round2(subtotal);

  let userUsedCount = 0;
  if (promoFound) {
    const usageSnap = await db.getDoc<{ count?: number }>(
      `promoCodeUsages/${promoFound.id}__${token.uid}`
    );
    userUsedCount = Math.max(0, Math.floor(Number(usageSnap?.data.count || 0)));
  }

  const evalResult = evaluatePromoCode({
    promo: promoFound?.data ?? null,
    normalizedCode,
    items: pricedItems,
    subtotal,
    userUsedCount,
    nowMs,
  });

  if (!evalResult.valid) {
    return {
      valid: false,
      code: normalizedCode,
      discountAmount: 0,
      errorCode: evalResult.errorCode,
      messageEn: evalResult.messageEn,
      messageAr: evalResult.messageAr,
    };
  }

  return {
    valid: true,
    code: evalResult.code,
    discountAmount: evalResult.discountAmount,
    discountType: evalResult.discountType,
    discountValue: evalResult.discountValue,
    maxDiscount: evalResult.maxDiscount,
    eligibleSubtotal: evalResult.eligibleSubtotal,
    messageEn: evalResult.messageEn,
    messageAr: evalResult.messageAr,
  };
}

export async function handleCreateOrder(
  db: FirestoreClient,
  token: VerifiedFirebaseToken,
  env: Env,
  body: CreateOrderRequestBody
): Promise<{ order: Record<string, unknown>; deduplicated?: boolean }> {
  const maxItems = parsePositiveInt(env.MAX_ORDER_ITEMS, 5);
  const maxOpenOrders = parsePositiveInt(env.MAX_OPEN_ORDERS, 3);
  const maxOrdersPerHour = parsePositiveInt(env.MAX_ORDERS_PER_HOUR, 10);
  const receiptTimeoutHours = parsePositiveInt(env.AWAITING_RECEIPT_TIMEOUT_HOURS, 24);

  // 1. Rate-limit attempts first (blocks spam even on invalid payloads)
  await enforceHourlyRateLimit(db, token.uid, 'orders', maxOrdersPerHour);

  // 2. Validate idempotency key (optional) to avoid duplicate orders on flaky mobile retries
  const rawIdempKey = clampStr(body.idempotencyKey, 80);
  const safeIdempKey = rawIdempKey && /^[a-zA-Z0-9_-]+$/.test(rawIdempKey) ? rawIdempKey : '';
  const idempPath = safeIdempKey ? `serverOrderIdempotency/${token.uid}__${safeIdempKey}` : '';
  if (idempPath) {
    const existingIdemp = await db.getDoc<{ orderId?: string }>(idempPath);
    if (existingIdemp?.data.orderId) {
      const existingOrder = await db.getDoc<Record<string, unknown>>(
        `orders/${existingIdemp.data.orderId}`
      );
      if (existingOrder) {
        return {
          order: { ...existingOrder.data, id: existingOrder.id },
          deduplicated: true,
        };
      }
    }
  }

  // 3. Structural validation of items & address
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    throw new WorkerHttpError(400, 'empty_order', 'Your cart is empty.', 'سلة التسوق فارغة.');
  }
  if (rawItems.length > maxItems) {
    throw new WorkerHttpError(
      400,
      'too_many_items',
      `Maximum ${maxItems} distinct items per order.`,
      `الحد الأقصى ${maxItems} منتجات مختلفة لكل طلب.`
    );
  }

  const normalizedItems = rawItems.map((it) => {
    if (!isValidId(it?.productId)) {
      throw new WorkerHttpError(400, 'invalid_product_id', 'Invalid product ID.', 'معرف المنتج غير صالح.');
    }
    const qty = Number(it.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw new WorkerHttpError(
        400,
        'invalid_quantity',
        'Quantity must be an integer between 1 and 20.',
        'الكمية يجب أن تكون رقماً صحيحاً بين 1 و 20.'
      );
    }
    return {
      productId: it.productId,
      quantity: qty,
      size: clampStr(it.size, 40),
      colorName: clampStr(it.colorName, 40),
      colorHex: clampStr(it.colorHex, 20),
    };
  });

  const qtyByProduct = new Map<string, number>();
  for (const item of normalizedItems) {
    const nextQty = (qtyByProduct.get(item.productId) || 0) + item.quantity;
    if (nextQty > 20) {
      throw new WorkerHttpError(
        400,
        'max_qty_per_product',
        'Maximum 20 units per product per order.',
        'الحد الأقصى 20 وحدة من نفس المنتج لكل طلب.'
      );
    }
    qtyByProduct.set(item.productId, nextQty);
  }

  const addr = body.shippingAddress;
  if (!addr || typeof addr !== 'object') {
    throw new WorkerHttpError(400, 'missing_address', 'Shipping address is required.', 'عنوان التوصيل مطلوب.');
  }
  const cleanFullName = clampStr(addr.fullName || body.customerName, 120);
  const cleanPhone = clampStr(addr.phone || body.customerPhone, 40);
  const cleanStreet = clampStr(addr.street, 240);
  const cleanCity = clampStr(addr.city, 80);
  const cleanCountry = clampStr(addr.country, 80);

  if (!cleanFullName || !cleanPhone || !cleanStreet || !cleanCity) {
    throw new WorkerHttpError(
      400,
      'incomplete_address',
      'Full name, phone, street, and city are required.',
      'يرجى إكمال الاسم ورقم الهاتف والشارع والمدينة.'
    );
  }

  const cleanReceiptUrl = validateReceiptUrl(body.paymentReceiptUrl);
  if (cleanReceiptUrl.startsWith('firestore-asset://')) {
    const assetId = cleanReceiptUrl.slice('firestore-asset://'.length).trim();
    if (!isValidId(assetId)) {
      throw new WorkerHttpError(400, 'invalid_receipt_asset', 'Invalid receipt asset ID.', 'معرف إيصال الدفع غير صالح.');
    }
    const assetDoc = await db.getDoc<{ folder?: string; ownerId?: string }>(`storeAssets/${assetId}`);
    if (!assetDoc || assetDoc.data.folder !== 'receipts' || assetDoc.data.ownerId !== token.uid) {
      throw new WorkerHttpError(
        403,
        'receipt_ownership_invalid',
        'Payment receipt does not belong to your account.',
        'إيصال الدفع غير مرتبط بحسابك.'
      );
    }
  }

  // 4. Read static/reference docs before transaction (countries, storeConfig, active product offers)
  const [userProfileDoc, storeConfigDoc, countryDocs, activeOfferDocs] = await Promise.all([
    db.getDoc<{ blocked?: boolean; displayName?: string; email?: string; phone?: string }>(
      `users/${token.uid}`
    ),
    db.getDoc<StoreConfigDoc>('storeConfig/general'),
    db.runQuery<CountryDoc>({ from: [{ collectionId: 'countries' }], limit: 100 }),
    db.runQuery<OfferDoc>({
      from: [{ collectionId: 'offers' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'active' },
          op: 'EQUAL',
          value: { booleanValue: true },
        },
      },
      limit: 100,
    }),
  ]);

  if (userProfileDoc?.data.blocked === true) {
    throw new WorkerHttpError(
      403,
      'user_blocked',
      'Your account is blocked from placing orders.',
      'حسابك موقوف حالياً ولا يمكنه إنشاء طلبات جديدة.'
    );
  }

  const countries = countryDocs.map((d) => ({ ...d.data, id: d.id }));
  const resolvedCountry = resolveAndValidateShippingCountry(
    {
      ...addr,
      fullName: cleanFullName,
      phone: cleanPhone,
      street: cleanStreet,
      city: cleanCity,
      country: cleanCountry,
      countryCode: clampStr(addr.countryCode || body.countryCode, 10).toUpperCase(),
      lat: Number(addr.lat),
      lng: Number(addr.lng),
    },
    countries,
    clampStr(body.countryDocId, 128) || undefined
  );

  // Validate payment method from storeConfig
  const storeCfg = storeConfigDoc?.data || {};
  const enabledMethods = (storeCfg.paymentMethods || []).filter((m) => m && m.enabled);
  const requestedMethodId = clampStr(body.paymentMethodId, 60);
  const paymentMethod =
    enabledMethods.find((m) => m.id === requestedMethodId) ||
    (enabledMethods.length === 0 && requestedMethodId === 'cod'
      ? { id: 'cod', type: 'cod', nameAr: 'الدفع عند الاستلام', nameEn: 'Cash on Delivery', enabled: true, requiresReceipt: false }
      : null);

  if (!paymentMethod) {
    throw new WorkerHttpError(
      400,
      'invalid_payment_method',
      'Selected payment method is invalid or disabled.',
      'طريقة الدفع المحددة غير متاحة حالياً.'
    );
  }

  const requiresReceipt = Boolean(paymentMethod.requiresReceipt);
  const initialStatus = requiresReceipt ? 'AwaitingConfirmation' : 'Pending';
  const cleanPaymentRef = clampStr(body.paymentReference, 120);
  const paymentSummaryBase = clampStr(paymentMethod.nameAr || paymentMethod.nameEn || paymentMethod.type, 80);
  const paymentSummary = cleanPaymentRef
    ? clampStr(`${paymentSummaryBase} (${cleanPaymentRef})`, 120)
    : paymentSummaryBase;

  const cleanPromoCode = normalizePromoCode(body.promoCode || '');
  const nowMs = Date.now();
  const offerDocs = activeOfferDocs.map((d) => ({ ...d.data, id: d.id }));
  const uniqueProductIds = Array.from(qtyByProduct.keys());
  const safeCartIds = Array.isArray(body.cartItemIds)
    ? Array.from(new Set(body.cartItemIds.filter((id) => isValidId(id)))).slice(0, 30)
    : [];

  // 5. Atomic Firestore transaction: check open orders, verify products/stock, verify promo, deduct stock, write order + merchantOrders + promo usage
  const createdOrder = await db.runTransaction(async (tx) => {
    // Open orders cap (single-field query on userId to avoid needing composite index)
    const userOrders = await tx.runQuery<{ status?: string }>({
      from: [{ collectionId: 'orders' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'userId' },
          op: 'EQUAL',
          value: { stringValue: token.uid },
        },
      },
      limit: 50,
    });
    const openCount = userOrders.filter((d) => OPEN_ORDER_STATUSES.has(String(d.data.status || ''))).length;
    if (openCount >= maxOpenOrders) {
      throw new WorkerHttpError(
        409,
        'max_open_orders_reached',
        `You already have ${openCount} open orders. Maximum allowed is ${maxOpenOrders}.`,
        `لديك بالفعل ${openCount} طلبات مفتوحة. الحد الأقصى المسموح به هو ${maxOpenOrders} طلبات.`
      );
    }

    // Re-read authoritative products inside the transaction
    const productsMap = await tx.batchGet<ProductDoc>(uniqueProductIds.map((id) => `products/${id}`));

    const resolvedItems: ResolvedOrderItem[] = [];
    let subtotal = 0;

    for (const reqItem of normalizedItems) {
      const pSnap = productsMap.get(`products/${reqItem.productId}`);
      if (!pSnap) {
        throw new WorkerHttpError(
          404,
          'product_not_found',
          `Product "${reqItem.productId}" was not found.`,
          'أحد المنتجات في سلتك لم يعد متاحاً.'
        );
      }
      const p: ProductDoc = { ...pSnap.data, id: pSnap.id };
      if (!p.active || (p.approvalStatus || 'approved') !== 'approved' || p.merchantActive === false) {
        throw new WorkerHttpError(
          400,
          'product_unavailable',
          `Product "${p.name}" is currently unavailable.`,
          `المنتج "${p.name}" غير متاح للطلب حالياً.`
        );
      }

      const variant = validateAndResolveVariant(p, reqItem.size, reqItem.colorName, reqItem.colorHex);
      const unitPrice = getEffectiveUnitPrice(p, offerDocs, nowMs);
      const merchantId = clampStr(p.merchantId, 128);
      const hasMerchant = Boolean(merchantId && merchantId !== 'store');

      resolvedItems.push({
        productId: p.id,
        name: clampStr(p.name, 140),
        image: clampStr(Array.isArray(p.images) ? p.images[0] : '', 1000) || '',
        size: variant.size,
        colorName: variant.colorName,
        colorHex: variant.colorHex,
        price: unitPrice,
        quantity: reqItem.quantity,
        categoryId: p.categoryId,
        category: p.category,
        ...(hasMerchant
          ? {
              merchantId,
              merchantName: clampStr(p.merchantName || 'Merchant', 120),
            }
          : {}),
      });
      subtotal += unitPrice * reqItem.quantity;
    }
    subtotal = round2(subtotal);

    // Check total stock per product inside the transaction
    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const pSnap = productsMap.get(`products/${productId}`)!;
      const currentStock = Math.floor(Number(pSnap.data.stock || 0));
      if (currentStock < totalQty) {
        throw new WorkerHttpError(
          409,
          'insufficient_stock',
          `Insufficient stock for "${pSnap.data.name}". Available: ${currentStock}.`,
          `المخزون غير كافٍ للمنتج "${pSnap.data.name}". المتاح حالياً: ${currentStock}.`
        );
      }
    }

    // Check country minimum order amount
    if (Number(resolvedCountry.minOrderAmount || 0) > 0 && subtotal < resolvedCountry.minOrderAmount) {
      throw new WorkerHttpError(
        400,
        'below_min_order',
        `Minimum order amount for ${resolvedCountry.nameEn} is ${resolvedCountry.minOrderAmount}.`,
        `الحد الأدنى للطلب في ${resolvedCountry.nameAr} هو ${resolvedCountry.minOrderAmount}.`
      );
    }

    // Promo validation & discount calculation strictly inside transaction
    let discount = 0;
    let appliedPromoId = '';
    let appliedPromoCode = '';
    let promoDocRef: { id: string; data: PromoCodeDoc; updateTime?: string } | null = null;
    let promoUsageSnap: { updateTime?: string; data: { count?: number } } | null = null;
    let userUsedCount = 0;

    if (cleanPromoCode) {
      promoDocRef = await fetchActivePromoByCode(db, cleanPromoCode, tx);
      if (promoDocRef) {
        const usage = await tx.getDoc<{ count?: number }>(
          `promoCodeUsages/${promoDocRef.id}__${token.uid}`
        );
        promoUsageSnap = usage;
        userUsedCount = Math.max(0, Math.floor(Number(usage?.data.count || 0)));
      }
      const promoResult = evaluatePromoCode({
        promo: promoDocRef?.data ?? null,
        normalizedCode: cleanPromoCode,
        items: resolvedItems,
        subtotal,
        userUsedCount,
        nowMs,
      });
      if (!promoResult.valid) {
        throw new WorkerHttpError(
          400,
          promoResult.errorCode || 'promo_invalid',
          promoResult.messageEn || 'Invalid promo code.',
          promoResult.messageAr || 'كود الخصم غير صالح.'
        );
      }
      discount = promoResult.discountAmount;
      appliedPromoId = promoResult.promoId;
      appliedPromoCode = promoResult.code;
    }

    const afterDiscount = Math.max(0, round2(subtotal - discount));
    const shipFeeBase = Number(resolvedCountry.shippingFee ?? storeCfg.shippingFee ?? 0);
    const freeShipThreshold = Number(
      resolvedCountry.freeShippingThreshold ?? storeCfg.freeShippingThreshold ?? 0
    );
    const shippingFee =
      freeShipThreshold > 0 && afterDiscount >= freeShipThreshold ? 0 : Math.max(0, round2(shipFeeBase));
    const total = Math.max(1, round2(afterDiscount + shippingFee));

    // Group merchant items
    const merchantItemsMap = new Map<string, ResolvedOrderItem[]>();
    for (const item of resolvedItems) {
      if (item.merchantId && item.merchantId !== 'store') {
        const list = merchantItemsMap.get(item.merchantId) || [];
        list.push(item);
        merchantItemsMap.set(item.merchantId, list);
      }
    }
    const merchantIds = Array.from(merchantItemsMap.keys());

    const orderId = generateOrderId();
    const orderNumber = generateOrderNumber();
    const currencySymbol = clampStr(
      resolvedCountry.currencySymbol || body.currencySymbol || DEFAULT_CURRENCY_SYMBOL,
      16
    );
    const customerEmail =
      token.email && !token.email.toLowerCase().endsWith('@phone.safqa.local')
        ? clampStr(token.email, 200)
        : '';

    const cleanAddress: Record<string, unknown> = {
      fullName: cleanFullName,
      phone: cleanPhone,
      street: cleanStreet,
      building: clampStr(addr.building, 40),
      apartment: clampStr(addr.apartment, 40),
      landmark: clampStr(addr.landmark, 120),
      city: cleanCity,
      postalCode: clampStr(addr.postalCode, 30),
      country: resolvedCountry.nameAr || resolvedCountry.nameEn,
      countryCode: resolvedCountry.code,
      lat: Number(addr.lat),
      lng: Number(addr.lng),
    };

    const orderDocItems = resolvedItems.map(({ categoryId: _cId, category: _cat, ...rest }) => rest);
    const expiresAtDate =
      initialStatus === 'AwaitingConfirmation'
        ? new Date(nowMs + receiptTimeoutHours * 3600_000)
        : null;

    const orderDoc: Record<string, unknown> = {
      id: orderId,
      orderNumber,
      userId: token.uid,
      customerName: cleanFullName,
      customerEmail,
      customerPhone: cleanPhone,
      countryCode: resolvedCountry.code,
      countryDocId: resolvedCountry.id,
      currencySymbol,
      shippingAddress: cleanAddress,
      paymentMethod: paymentMethod.type,
      paymentMethodId: paymentMethod.id,
      paymentSummary,
      ...(cleanReceiptUrl ? { paymentReceiptUrl: cleanReceiptUrl } : {}),
      ...(cleanPaymentRef ? { paymentReference: cleanPaymentRef } : {}),
      ...(merchantIds.length > 0 ? { merchantIds } : {}),
      items: orderDocItems,
      subtotal,
      discount,
      shippingFee,
      total,
      promoCode: appliedPromoCode,
      ...(appliedPromoId ? { promoCodeId: appliedPromoId } : {}),
      status: initialStatus,
      stockRestored: false,
      promoUsageRestored: false,
      ...(expiresAtDate ? { expiresAt: expiresAtDate } : {}),
      createdAt: SERVER_TIMESTAMP_SENTINEL,
      updatedAt: SERVER_TIMESTAMP_SENTINEL,
    };

    tx.set(`orders/${orderId}`, orderDoc, { exists: false });

    // Create merchant-isolated slices
    for (const [merchantId, mItems] of merchantItemsMap.entries()) {
      const moId = `${orderId}-${merchantId}`;
      const mSubtotal = round2(mItems.reduce((acc, it) => acc + it.price * it.quantity, 0));
      const cleanMItems = mItems.map(({ categoryId: _cId, category: _cat, ...rest }) => rest);
      tx.set(
        `merchantOrders/${moId}`,
        {
          id: moId,
          orderId,
          orderNumber,
          merchantId,
          customerId: token.uid,
          customerName: cleanFullName,
          customerPhone: cleanPhone,
          street: cleanStreet,
          ...(cleanAddress.building ? { building: cleanAddress.building } : {}),
          ...(cleanAddress.apartment ? { apartment: cleanAddress.apartment } : {}),
          ...(cleanAddress.landmark ? { landmark: cleanAddress.landmark } : {}),
          city: cleanCity,
          country: cleanAddress.country,
          lat: Number(addr.lat),
          lng: Number(addr.lng),
          items: cleanMItems,
          subtotal: mSubtotal,
          currencySymbol,
          status: initialStatus,
          createdAt: SERVER_TIMESTAMP_SENTINEL,
          updatedAt: SERVER_TIMESTAMP_SENTINEL,
        },
        { exists: false }
      );
    }

    // Deduct stock atomically inside transaction
    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const pSnap = productsMap.get(`products/${productId}`)!;
      const oldStock = Math.floor(Number(pSnap.data.stock || 0));
      const oldSold = Math.floor(Number(pSnap.data.soldCount || 0));
      tx.update(
        `products/${productId}`,
        {
          stock: oldStock - totalQty,
          soldCount: oldSold + totalQty,
          lastOrderId: orderId,
          updatedAt: SERVER_TIMESTAMP_SENTINEL,
        },
        { updateTime: pSnap.updateTime }
      );
    }

    // Record promo usage atomically
    if (promoDocRef && appliedPromoId && discount > 0) {
      const prevUsed = Math.max(0, Math.floor(Number(promoDocRef.data.usedCount || 0)));
      const prevTotalDiscount = round2(Math.max(0, Number(promoDocRef.data.totalDiscountGiven || 0)));
      tx.update(
        `promoCodes/${appliedPromoId}`,
        {
          usedCount: prevUsed + 1,
          totalDiscountGiven: round2(prevTotalDiscount + discount),
          updatedAt: SERVER_TIMESTAMP_SENTINEL,
        },
        { updateTime: promoDocRef.updateTime }
      );
      const usagePath = `promoCodeUsages/${appliedPromoId}__${token.uid}`;
      const usagePayload = {
        promoCodeId: appliedPromoId,
        code: appliedPromoCode,
        userId: token.uid,
        count: userUsedCount + 1,
        lastOrderId: orderId,
        updatedAt: SERVER_TIMESTAMP_SENTINEL,
      };
      if (promoUsageSnap) {
        tx.update(usagePath, usagePayload, { updateTime: promoUsageSnap.updateTime });
      } else {
        tx.set(usagePath, usagePayload, { exists: false });
      }
    }

    // Save idempotency marker
    if (idempPath) {
      tx.set(
        idempPath,
        {
          orderId,
          userId: token.uid,
          createdAt: SERVER_TIMESTAMP_SENTINEL,
        },
        { exists: false }
      );
    }

    // Delete cart items belonging to caller
    for (const itemId of safeCartIds) {
      tx.delete(`users/${token.uid}/cartItems/${itemId}`);
    }

    return {
      ...orderDoc,
      expiresAt: expiresAtDate ? expiresAtDate.toISOString() : undefined,
      createdAt: new Date(nowMs).toISOString(),
      updatedAt: new Date(nowMs).toISOString(),
    };
  });

  return { order: createdOrder };
}

interface CancelActor {
  uid: string;
  isAdmin: boolean;
  isSystemCron?: boolean;
  reason?: string;
}

export async function cancelOrderInTransaction(
  db: FirestoreClient,
  orderId: string,
  actor: CancelActor
): Promise<{
  orderId: string;
  status: string;
  alreadyCancelled: boolean;
  stockRestored: boolean;
  promoUsageRestored: boolean;
}> {
  if (!isValidId(orderId)) {
    throw new WorkerHttpError(400, 'invalid_order_id', 'Invalid order ID.', 'معرف الطلب غير صالح.');
  }

  return db.runTransaction(async (tx) => {
    const orderSnap = await tx.getDoc<Record<string, unknown>>(`orders/${orderId}`);
    if (!orderSnap) {
      throw new WorkerHttpError(404, 'order_not_found', 'Order not found.', 'الطلب غير موجود.');
    }

    const order = orderSnap.data;
    const ownerUid = String(order.userId || '');
    const currentStatus = String(order.status || '');
    const alreadyStockRestored = order.stockRestored === true;
    const alreadyPromoRestored = order.promoUsageRestored === true;

    if (!actor.isSystemCron && !actor.isAdmin && ownerUid !== actor.uid) {
      throw new WorkerHttpError(
        403,
        'forbidden_cancel',
        'You do not have permission to cancel this order.',
        'ليس لديك صلاحية لإلغاء هذا الطلب.'
      );
    }

    if (currentStatus === 'Delivered') {
      throw new WorkerHttpError(
        400,
        'order_already_delivered',
        'Delivered orders cannot be cancelled.',
        'لا يمكن إلغاء طلب تم تسليمه بالفعل.'
      );
    }

    if (!actor.isSystemCron && !actor.isAdmin && !['Pending', 'AwaitingConfirmation'].includes(currentStatus)) {
      throw new WorkerHttpError(
        400,
        'order_cannot_be_cancelled',
        'This order can no longer be cancelled by the customer.',
        'لا يمكن إلغاء هذا الطلب في حالته الحالية.'
      );
    }

    // Strict idempotency: if already cancelled and stock already restored, do NOTHING.
    if (currentStatus === 'Cancelled' && alreadyStockRestored) {
      return {
        orderId,
        status: 'Cancelled',
        alreadyCancelled: true,
        stockRestored: false,
        promoUsageRestored: false,
      };
    }

    // Read merchantOrders, products, and promo docs before writing
    const merchantIds = Array.isArray(order.merchantIds)
      ? Array.from(new Set(order.merchantIds.map((m) => String(m || '')).filter((m) => m && m !== 'store')))
      : [];
    const moPaths = merchantIds.map((mId) => `merchantOrders/${orderId}-${mId}`);
    const moDocsMap = moPaths.length > 0 ? await tx.batchGet(moPaths) : new Map();

    const items = Array.isArray(order.items) ? (order.items as Array<Record<string, unknown>>) : [];
    const qtyToRestore = new Map<string, number>();
    if (!alreadyStockRestored) {
      for (const it of items) {
        const pid = String(it.productId || '');
        const qty = Math.floor(Number(it.quantity || 0));
        if (isValidId(pid) && qty > 0) {
          qtyToRestore.set(pid, (qtyToRestore.get(pid) || 0) + qty);
        }
      }
    }
    const productPaths = Array.from(qtyToRestore.keys()).map((pid) => `products/${pid}`);
    const productsMap =
      productPaths.length > 0 ? await tx.batchGet<ProductDoc>(productPaths) : new Map();

    const promoCodeId = clampStr(order.promoCodeId, 128);
    const orderDiscount = round2(Math.max(0, Number(order.discount || 0)));
    const shouldRestorePromo = Boolean(promoCodeId && !alreadyPromoRestored && ownerUid);
    const promoSnap = shouldRestorePromo
      ? await tx.getDoc<PromoCodeDoc>(`promoCodes/${promoCodeId}`)
      : null;
    const promoUsageSnap = shouldRestorePromo
      ? await tx.getDoc<{ count?: number }>(`promoCodeUsages/${promoCodeId}__${ownerUid}`)
      : null;

    // 1. Update order document (marks stockRestored = true atomically)
    tx.update(
      `orders/${orderId}`,
      {
        status: 'Cancelled',
        stockRestored: true,
        ...(promoCodeId ? { promoUsageRestored: true } : {}),
        cancelledBy: actor.uid,
        cancelReason: clampStr(actor.reason || (actor.isSystemCron ? 'auto_expired_no_receipt' : actor.isAdmin ? 'cancelled_by_admin' : 'cancelled_by_customer'), 200),
        cancelledAt: SERVER_TIMESTAMP_SENTINEL,
        updatedAt: SERVER_TIMESTAMP_SENTINEL,
      },
      { updateTime: orderSnap.updateTime }
    );

    // 2. Cancel linked merchantOrders
    for (const [moPath, moDoc] of moDocsMap.entries()) {
      if (moDoc) {
        tx.update(
          moPath,
          {
            status: 'Cancelled',
            updatedAt: SERVER_TIMESTAMP_SENTINEL,
          },
          { updateTime: moDoc.updateTime }
        );
      }
    }

    // 3. Restore stock ONCE
    let restoredStock = false;
    if (!alreadyStockRestored) {
      for (const [pid, qty] of qtyToRestore.entries()) {
        const pSnap = productsMap.get(`products/${pid}`);
        if (!pSnap) continue;
        const oldStock = Math.max(0, Math.floor(Number(pSnap.data.stock || 0)));
        const oldSold = Math.max(0, Math.floor(Number(pSnap.data.soldCount || 0)));
        tx.update(
          `products/${pid}`,
          {
            stock: oldStock + qty,
            soldCount: Math.max(0, oldSold - qty),
            updatedAt: SERVER_TIMESTAMP_SENTINEL,
          },
          { updateTime: pSnap.updateTime }
        );
      }
      restoredStock = qtyToRestore.size > 0;
    }

    // 4. Restore promo usage ONCE
    let restoredPromo = false;
    if (shouldRestorePromo) {
      if (promoSnap) {
        const oldUsed = Math.max(0, Math.floor(Number(promoSnap.data.usedCount || 0)));
        const oldTotalDisc = round2(Math.max(0, Number(promoSnap.data.totalDiscountGiven || 0)));
        tx.update(
          `promoCodes/${promoCodeId}`,
          {
            usedCount: Math.max(0, oldUsed - 1),
            totalDiscountGiven: Math.max(0, round2(oldTotalDisc - orderDiscount)),
            updatedAt: SERVER_TIMESTAMP_SENTINEL,
          },
          { updateTime: promoSnap.updateTime }
        );
        restoredPromo = true;
      }
      if (promoUsageSnap) {
        const oldCount = Math.max(0, Math.floor(Number(promoUsageSnap.data.count || 0)));
        tx.update(
          `promoCodeUsages/${promoCodeId}__${ownerUid}`,
          {
            count: Math.max(0, oldCount - 1),
            updatedAt: SERVER_TIMESTAMP_SENTINEL,
          },
          { updateTime: promoUsageSnap.updateTime }
        );
      }
    }

    return {
      orderId,
      status: 'Cancelled',
      alreadyCancelled: currentStatus === 'Cancelled',
      stockRestored: restoredStock,
      promoUsageRestored: restoredPromo,
    };
  });
}

export async function handleCancelOrder(
  db: FirestoreClient,
  token: VerifiedFirebaseToken,
  env: Env,
  orderId: string,
  reason?: string
) {
  const isAdmin = await userHasAdminPermission(db, token, env, ['manageOrders']);
  return cancelOrderInTransaction(db, orderId, {
    uid: token.uid,
    isAdmin,
    reason,
  });
}

export async function cancelExpiredAwaitingOrders(
  db: FirestoreClient,
  env: Env,
  nowMs: number = Date.now()
): Promise<{ scanned: number; cancelled: number; errors: number }> {
  const timeoutHours = parsePositiveInt(env.AWAITING_RECEIPT_TIMEOUT_HOURS, 24);
  const cutoffMs = nowMs - timeoutHours * 3600_000;

  const awaitingDocs = await db.runQuery<Record<string, unknown>>({
    from: [{ collectionId: 'orders' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'status' },
        op: 'EQUAL',
        value: { stringValue: 'AwaitingConfirmation' },
      },
    },
    limit: 100,
  });

  let cancelled = 0;
  let errors = 0;

  for (const doc of awaitingDocs) {
    const receiptUrl = clampStr(doc.data.paymentReceiptUrl, 1000);
    if (receiptUrl) {
      // Receipt was uploaded; awaiting admin verification, do not auto-cancel.
      continue;
    }
    const createdAtRaw = doc.data.createdAt;
    const createdMs =
      typeof createdAtRaw === 'string'
        ? Date.parse(createdAtRaw)
        : createdAtRaw instanceof Date
        ? createdAtRaw.getTime()
        : NaN;
    if (!Number.isFinite(createdMs) || createdMs > cutoffMs) {
      continue;
    }

    try {
      const res = await cancelOrderInTransaction(db, doc.id, {
        uid: 'system-cron',
        isAdmin: true,
        isSystemCron: true,
        reason: `auto_expired_after_${timeoutHours}h_no_receipt`,
      });
      if (!res.alreadyCancelled) {
        cancelled += 1;
      }
    } catch {
      errors += 1;
    }
  }

  return { scanned: awaitingDocs.length, cancelled, errors };
}

/**
 * Admin-only migration: copies legacy `offers.code` entries into `promoCodes/{CODE}`
 * and removes the `code` field from every offer document.
 */
export async function migrateLegacyOfferCodes(
  db: FirestoreClient,
  token: VerifiedFirebaseToken,
  env: Env
): Promise<{ migrated: number; cleanedOffers: number; skippedExisting: number }> {
  const allowed = await userHasAdminPermission(db, token, env, ['manageOffers']);
  if (!allowed) {
    throw new WorkerHttpError(
      403,
      'forbidden',
      'Requires manageOffers permission.',
      'تحتاج إلى صلاحية إدارة العروض (manageOffers).'
    );
  }

  const offers = await db.runQuery<OfferDoc>({
    from: [{ collectionId: 'offers' }],
    limit: 200,
  });

  let migrated = 0;
  let cleanedOffers = 0;
  let skippedExisting = 0;

  for (const offer of offers) {
    const rawCode = typeof offer.data.code === 'string' ? offer.data.code : '';
    const hasCodeField = 'code' in offer.data;
    const code = normalizePromoCode(rawCode);

    if (code) {
      const existingPromo = await db.getDoc(`promoCodes/${code}`);
      if (!existingPromo) {
        const discountPct = Math.min(95, Math.max(0, Number(offer.data.discountPercent || 0)));
        if (discountPct > 0) {
          const catIds =
            offer.data.category && offer.data.category !== 'All' ? [offer.data.category] : [];
          const prodIds = Array.from(
            new Set([
              ...(Array.isArray(offer.data.productIds) ? offer.data.productIds : []),
              ...(offer.data.productId ? [offer.data.productId] : []),
            ])
          ).filter(Boolean);

          await db.setDoc(
            `promoCodes/${code}`,
            {
              id: code,
              code,
              titleAr: clampStr(offer.data.title || code, 120),
              titleEn: clampStr(offer.data.title || code, 120),
              descriptionAr: clampStr(`تم نقله من العرض: ${offer.data.title || ''}`, 240),
              descriptionEn: clampStr(`Migrated from offer: ${offer.data.title || ''}`, 240),
              discountType: 'percent',
              discountValue: discountPct,
              maxDiscount: 0,
              minOrderAmount: 0,
              startDate: clampStr(offer.data.startDate, 40),
              endDate: clampStr(offer.data.endDate, 40),
              totalUsageLimit: 0,
              perUserUsageLimit: 0,
              categoryIds: catIds,
              productIds: prodIds,
              active: Boolean(offer.data.active),
              usedCount: 0,
              totalDiscountGiven: 0,
              createdAt: SERVER_TIMESTAMP_SENTINEL,
              updatedAt: SERVER_TIMESTAMP_SENTINEL,
            },
            { exists: false }
          );
          migrated += 1;
        }
      } else {
        skippedExisting += 1;
      }
    }

    if (hasCodeField) {
      await db.updateDoc(
        `offers/${offer.id}`,
        {
          code: DELETE_FIELD_SENTINEL,
          updatedAt: SERVER_TIMESTAMP_SENTINEL,
        },
        { updateTime: offer.updateTime }
      );
      cleanedOffers += 1;
    }
  }

  return { migrated, cleanedOffers, skippedExisting };
}

/**
 * Admin-only migration: moves legacy `products/{id}.pendingEdit` into private
 * `productPendingEdits/{id}` and deletes `pendingEdit` from public product docs.
 */
export async function migrateLegacyPendingEdits(
  db: FirestoreClient,
  token: VerifiedFirebaseToken,
  env: Env
): Promise<{ migrated: number; cleanedProducts: number }> {
  const allowed = await userHasAdminPermission(db, token, env, [
    'manageProducts',
    'manageMerchants',
  ]);
  if (!allowed) {
    throw new WorkerHttpError(
      403,
      'forbidden',
      'Requires manageProducts or manageMerchants permission.',
      'تحتاج إلى صلاحية إدارة المنتجات أو التجار.'
    );
  }

  const products = await db.runQuery<Record<string, unknown>>({
    from: [{ collectionId: 'products' }],
    limit: 500,
  });

  let migrated = 0;
  let cleanedProducts = 0;

  for (const prod of products) {
    if (!('pendingEdit' in prod.data)) continue;
    const pe = prod.data.pendingEdit;
    const merchantId = clampStr(prod.data.merchantId, 128);
    if (pe && typeof pe === 'object' && merchantId) {
      await db.setDoc(`productPendingEdits/${prod.id}`, {
        productId: prod.id,
        merchantId,
        pendingEdit: pe,
        updatedAt: SERVER_TIMESTAMP_SENTINEL,
      });
      migrated += 1;
    }
    await db.updateDoc(
      `products/${prod.id}`,
      {
        hasPendingEdit: Boolean(pe && typeof pe === 'object' && merchantId),
        pendingEdit: DELETE_FIELD_SENTINEL,
        updatedAt: SERVER_TIMESTAMP_SENTINEL,
      },
      { updateTime: prod.updateTime }
    );
    cleanedProducts += 1;
  }

  return { migrated, cleanedProducts };
}
