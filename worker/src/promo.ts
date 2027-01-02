import { PromoCodeDoc, round2 } from './types.ts';

export interface PricedItemForPromo {
  productId: string;
  categoryId?: string;
  category?: string;
  price: number;
  quantity: number;
}

export interface PromoEvaluationResult {
  valid: boolean;
  code: string;
  promoId: string;
  discountAmount: number;
  eligibleSubtotal: number;
  discountType?: 'percent' | 'fixed';
  discountValue?: number;
  maxDiscount?: number;
  errorCode?: string;
  messageEn?: string;
  messageAr?: string;
}

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function isWithinDateWindow(
  startDate?: string,
  endDate?: string,
  nowMs: number = Date.now()
): { ok: boolean; reason?: 'not_started' | 'expired' } {
  if (startDate && startDate.trim()) {
    const s = startDate.trim();
    const parsedStart = /^\d{4}-\d{2}-\d{2}$/.test(s)
      ? Date.parse(`${s}T00:00:00.000Z`)
      : Date.parse(s);
    if (Number.isFinite(parsedStart) && nowMs < parsedStart) {
      return { ok: false, reason: 'not_started' };
    }
  }
  if (endDate && endDate.trim()) {
    const e = endDate.trim();
    const parsedEnd = /^\d{4}-\d{2}-\d{2}$/.test(e)
      ? Date.parse(`${e}T23:59:59.999Z`)
      : Date.parse(e);
    if (Number.isFinite(parsedEnd) && nowMs > parsedEnd) {
      return { ok: false, reason: 'expired' };
    }
  }
  return { ok: true };
}

export function evaluatePromoCode(params: {
  promo: PromoCodeDoc | null;
  normalizedCode: string;
  items: PricedItemForPromo[];
  subtotal: number;
  userUsedCount: number;
  nowMs?: number;
}): PromoEvaluationResult {
  const { promo, normalizedCode, items, subtotal, userUsedCount, nowMs = Date.now() } = params;

  if (!promo || !promo.active) {
    return {
      valid: false,
      code: normalizedCode,
      promoId: '',
      discountAmount: 0,
      eligibleSubtotal: 0,
      errorCode: 'promo_invalid',
      messageEn: 'Invalid or inactive promo code.',
      messageAr: 'كود الخصم غير صحيح أو متوقف.',
    };
  }

  const windowCheck = isWithinDateWindow(promo.startDate, promo.endDate, nowMs);
  if (!windowCheck.ok) {
    return {
      valid: false,
      code: promo.code,
      promoId: promo.id,
      discountAmount: 0,
      eligibleSubtotal: 0,
      errorCode: windowCheck.reason === 'not_started' ? 'promo_not_started' : 'promo_expired',
      messageEn:
        windowCheck.reason === 'not_started'
          ? 'This promo code is not active yet.'
          : 'This promo code has expired.',
      messageAr:
        windowCheck.reason === 'not_started'
          ? 'كود الخصم لم يبدأ تفعيله بعد.'
          : 'انتهت صلاحية كود الخصم.',
    };
  }

  const totalLimit = Number(promo.totalUsageLimit || 0);
  const usedCount = Number(promo.usedCount || 0);
  if (totalLimit > 0 && usedCount >= totalLimit) {
    return {
      valid: false,
      code: promo.code,
      promoId: promo.id,
      discountAmount: 0,
      eligibleSubtotal: 0,
      errorCode: 'promo_total_limit_reached',
      messageEn: 'This promo code has reached its usage limit.',
      messageAr: 'تم استنفاد عدد مرات استخدام هذا الكود.',
    };
  }

  const perUserLimit = Number(promo.perUserUsageLimit || 0);
  if (perUserLimit > 0 && userUsedCount >= perUserLimit) {
    return {
      valid: false,
      code: promo.code,
      promoId: promo.id,
      discountAmount: 0,
      eligibleSubtotal: 0,
      errorCode: 'promo_user_limit_reached',
      messageEn: 'You have already reached the usage limit for this promo code.',
      messageAr: 'لقد استخدمت هذا الكود الحد الأقصى المسموح به لحسابك.',
    };
  }

  const minOrderAmount = Number(promo.minOrderAmount || 0);
  if (minOrderAmount > 0 && subtotal < minOrderAmount) {
    return {
      valid: false,
      code: promo.code,
      promoId: promo.id,
      discountAmount: 0,
      eligibleSubtotal: 0,
      errorCode: 'promo_min_order_not_met',
      messageEn: `Minimum order amount for this code is ${minOrderAmount}.`,
      messageAr: `الحد الأدنى للطلب لاستخدام هذا الكود هو ${minOrderAmount}.`,
    };
  }

  const catIds = Array.isArray(promo.categoryIds)
    ? promo.categoryIds.map((c) => c.trim()).filter(Boolean)
    : [];
  const prodIds = Array.isArray(promo.productIds)
    ? promo.productIds.map((p) => p.trim()).filter(Boolean)
    : [];
  const hasScopeRestriction = catIds.length > 0 || prodIds.length > 0;

  let eligibleSubtotal = 0;
  for (const item of items) {
    const lineTotal = item.price * item.quantity;
    if (!hasScopeRestriction) {
      eligibleSubtotal += lineTotal;
    } else {
      const matchProduct = prodIds.includes(item.productId);
      const matchCat =
        (item.categoryId && catIds.includes(item.categoryId)) ||
        (item.category && catIds.includes(item.category));
      if (matchProduct || matchCat) {
        eligibleSubtotal += lineTotal;
      }
    }
  }
  eligibleSubtotal = round2(eligibleSubtotal);

  if (eligibleSubtotal <= 0) {
    return {
      valid: false,
      code: promo.code,
      promoId: promo.id,
      discountAmount: 0,
      eligibleSubtotal: 0,
      errorCode: 'promo_not_applicable',
      messageEn: 'This promo code does not apply to the items in your cart.',
      messageAr: 'كود الخصم لا ينطبق على المنتجات الموجودة في سلتك.',
    };
  }

  const discountType = promo.discountType === 'fixed' ? 'fixed' : 'percent';
  const rawVal = Number(promo.discountValue || 0);
  if (!Number.isFinite(rawVal) || rawVal <= 0) {
    return {
      valid: false,
      code: promo.code,
      promoId: promo.id,
      discountAmount: 0,
      eligibleSubtotal,
      errorCode: 'promo_invalid_value',
      messageEn: 'Promo code discount value is invalid.',
      messageAr: 'قيمة خصم الكود غير صالحة.',
    };
  }

  let discountAmount = 0;
  if (discountType === 'percent') {
    const pct = Math.min(95, Math.max(0, rawVal));
    discountAmount = Math.round((eligibleSubtotal * pct) / 100);
  } else {
    discountAmount = round2(rawVal);
  }

  const maxDiscount = Number(promo.maxDiscount || 0);
  if (maxDiscount > 0 && discountAmount > maxDiscount) {
    discountAmount = round2(maxDiscount);
  }
  if (discountAmount > eligibleSubtotal) {
    discountAmount = eligibleSubtotal;
  }
  if (discountAmount > subtotal) {
    discountAmount = subtotal;
  }

  return {
    valid: true,
    code: promo.code,
    promoId: promo.id,
    discountAmount: round2(discountAmount),
    eligibleSubtotal,
    discountType,
    discountValue: rawVal,
    maxDiscount: maxDiscount > 0 ? maxDiscount : undefined,
    messageEn:
      discountType === 'percent'
        ? `Promo ${promo.code} applied (${rawVal}% off)`
        : `Promo ${promo.code} applied (${discountAmount} off)`,
    messageAr:
      discountType === 'percent'
        ? `تم تطبيق الكود ${promo.code} (خصم ${rawVal}%)`
        : `تم تطبيق الكود ${promo.code} (خصم ${discountAmount})`,
  };
}
