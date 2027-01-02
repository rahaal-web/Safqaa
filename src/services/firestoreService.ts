import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCT_TYPES,
} from '../data/storeDefaults';
import { rewriteConvertedAssetUrl } from '../utils/convertedImages';
import {
  auth,
  db,
  extractFirebaseErrorDetails,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
  getStorageInstance,
  notifyOrder,
} from '../lib/firebase';
import {
  DEFAULT_DARK_BRAND_LOGO_URL,
  writeCachedStoreConfig,
} from '../utils/brandTheme';
import {
  DEFAULT_CURRENCY_CODE,
  DEFAULT_CURRENCY_SYMBOL,
  DEFAULT_LOCAL_DIAL_CODE,
} from '../utils/locations';
import { normalizeAuthSettings } from '../utils/authSettings';
import { normalizeSplashSettings } from '../utils/splashSettings';
import { isValidYouTubeVideoId, parseYouTubeUrl } from '../utils/youtube';
import {
  Address,
  AdminGrant,
  AdminPermissionKey,
  Banner,
  CartItem,
  Category,
  CategoryHeroFeature,
  ContentReport,
  CountrySetting,
  HomeSectionConfig,
  MerchantAccount,
  MerchantApplication,
  MerchantOrder,
  MerchantStatus,
  Offer,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentMethodConfig,
  Product,
  ProductPendingEdit,
  ProductPendingEditRecord,
  ProductReview,
  ProductType,
  ProductTypeDefinition,
  PromoCode,
  PromoDiscountType,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  ReviewStatus,
  StoreConfig,
  SupportTicket,
  UserNotification,
  UserProfile,
  UserRole,
} from '../types/store';

export const ALL_ADMIN_PERMISSIONS: AdminPermissionKey[] = [
  'manageProducts',
  'manageCategories',
  'manageOffers',
  'manageOrders',
  'manageCustomers',
  'manageCountries',
  'manageWebsiteSettings',
  'manageMerchants',
  'managePayments',
  'viewAnalytics',
  'manageAdmins',
];

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function sanitizePaymentMethods(
  methods: PaymentMethodConfig[] | undefined
): PaymentMethodConfig[] {
  const source =
    Array.isArray(methods) && methods.length > 0 ? methods : DEFAULT_PAYMENT_METHODS;
  return source
    .slice(0, 20)
    .map((m, idx) => ({
      id: clampString(m.id.replace(/[^a-zA-Z0-9_-]/g, ''), 50) || `pay-${idx + 1}`,
      nameEn: clampString(m.nameEn, 60) || 'Payment Method',
      nameAr: clampString(m.nameAr, 60) || m.nameEn || 'طريقة دفع',
      iconName: clampString(m.iconName, 40) || 'Wallet',
      type:
        m.type === 'cod' || m.type === 'manual_transfer' || m.type === 'online'
          ? m.type
          : 'manual_transfer',
      accountNumber: clampString(m.accountNumber || '', 120),
      instructionsEn: clampString(m.instructionsEn || '', 400),
      instructionsAr: clampString(m.instructionsAr || '', 400),
      requiresReceipt: Boolean(m.requiresReceipt),
      enabled: Boolean(m.enabled),
      sortOrder: Math.max(0, Math.floor(Number(m.sortOrder ?? idx + 1))),
      isBuiltIn: Boolean(m.isBuiltIn),
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

const VALID_BASE_PRODUCT_TYPES = new Set<Product['productType']>([
  'shoes',
  'clothing',
  'supermarket',
  'electronics',
  'home',
  'beauty',
  'accessories',
  'general',
]);

function normalizeBaseProductType(raw?: string): NonNullable<Product['productType']> {
  if (raw && VALID_BASE_PRODUCT_TYPES.has(raw as Product['productType'])) {
    return raw as NonNullable<Product['productType']>;
  }
  return 'general';
}

function buildCleanProductPayload(
  product: Omit<Product, 'createdAt' | 'updatedAt'>
): Record<string, unknown> {
  const status = product.status || (product.active ? 'published' : 'draft');
  const cleanAttrs: Record<string, string> = {};
  if (product.attributes && typeof product.attributes === 'object') {
    Object.entries(product.attributes)
      .slice(0, 25)
      .forEach(([rawKey, rawVal]) => {
        const cleanKey = clampString(rawKey.replace(/[^a-zA-Z0-9_-]/g, ''), 40);
        const cleanVal = clampString(
          typeof rawVal === 'string' ? rawVal : String(rawVal ?? ''),
          240
        );
        if (cleanKey && cleanVal) {
          cleanAttrs[cleanKey] = cleanVal;
        }
      });
  }

  const cleanColors = (product.colors || [])
    .slice(0, 10)
    .map((c) => ({
      name: clampString(c.name || 'Default', 40) || 'Default',
      hex: clampString(c.hex || '#111114', 20) || '#111114',
    }));

  const cleanImages = (product.images || [])
    .slice(0, 8)
    .map((u) => clampString(u, 1000))
    .filter(Boolean);

  const cleanCategory = clampString(product.category, 60) || 'General';
  const cleanSubtitle =
    clampString(product.subtitle || cleanCategory, 160) || cleanCategory || 'Safqah';
  const rawPrice = Number(product.price);
  const safePrice = Number.isFinite(rawPrice)
    ? Math.min(1000000, Math.max(0.01, rawPrice))
    : 1;
  const rawCompare = Number(product.compareAtPrice || 0);
  const safeCompare = Number.isFinite(rawCompare)
    ? Math.min(1000000, Math.max(0, rawCompare))
    : 0;
  const rawStock = Number(product.stock);
  const safeStock = Number.isFinite(rawStock)
    ? Math.min(100000, Math.max(0, Math.floor(rawStock)))
    : 0;
  const safeRating = Number.isFinite(Number(product.rating))
    ? Math.min(5, Math.max(0, Number(product.rating)))
    : 4.8;

  const rawYoutubeUrl =
    typeof product.youtube_url === 'string' ? product.youtube_url.trim() : '';
  const parsedYoutube = rawYoutubeUrl ? parseYouTubeUrl(rawYoutubeUrl) : null;

  return {
    id: clampString(product.id.replace(/[^a-zA-Z0-9_-]/g, ''), 128) || product.id,
    name: clampString(product.name, 140),
    subtitle: cleanSubtitle,
    description: clampString(product.description, 3000),
    category: cleanCategory,
    categoryId: clampString(product.categoryId || '', 128),
    subcategory: clampString(product.subcategory || '', 80),
    brand: clampString(product.brand || '', 80),
    sku: clampString(product.sku || '', 64),
    productType: normalizeBaseProductType(product.productType),
    attributes: cleanAttrs,
    status,
    availability:
      product.availability || (safeStock > 0 ? 'in_stock' : 'out_of_stock'),
    sortOrder: Math.min(10000, Math.max(0, Math.floor(Number(product.sortOrder ?? 100)))),
    seoTitle: clampString(product.seoTitle || '', 160),
    seoDescription: clampString(product.seoDescription || '', 320),
    seoKeywords: clampString(product.seoKeywords || '', 240),
    price: safePrice,
    compareAtPrice: safeCompare,
    stock: safeStock,
    images: cleanImages.length > 0 ? cleanImages : ['/assets/aistudio/image_bc422494.webp'],
    ...(parsedYoutube?.valid && parsedYoutube.videoId
      ? {
          youtube_url: clampString(parsedYoutube.normalizedUrl, 500),
          youtubeVideoId: parsedYoutube.videoId,
        }
      : product.youtube_url === undefined && isValidYouTubeVideoId(product.youtubeVideoId)
      ? {
          youtubeVideoId: product.youtubeVideoId.trim(),
        }
      : {}),
    colors: cleanColors,
    sizes: (product.sizes || [])
      .slice(0, 20)
      .map((s) => clampString(s, 40))
      .filter(Boolean),
    featured: Boolean(product.featured),
    bestSeller: Boolean(product.bestSeller),
    active: status === 'published' && Boolean(product.active),
    rating: safeRating,
    soldCount: Math.min(10000000, Math.max(0, Math.floor(Number(product.soldCount || 0)))),
    isDemo: Boolean(product.isDemo),
    merchantId: clampString(product.merchantId || 'store', 128) || 'store',
    merchantName: clampString(product.merchantName || 'Safqah Store', 120) || 'Safqah Store',
    merchantActive: product.merchantActive !== false,
    approvalStatus: product.approvalStatus || 'approved',
    ...(product.rejectionReason
      ? { rejectionReason: clampString(product.rejectionReason, 400) }
      : {}),
    hasPendingEdit: Boolean(product.hasPendingEdit),
  };
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('active', '==', true),
      where('approvalStatus', '==', 'approved'),
      where('merchantActive', '==', true),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Product), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Product), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchProductsFromServer(): Promise<Product[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('active', '==', true),
      where('approvalStatus', '==', 'approved'),
      where('merchantActive', '==', true),
      limit(500)
    );
    const snap = await getDocsFromServer(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Product), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const q = query(collection(db, 'categories'), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Category), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function fetchCountries(): Promise<CountrySetting[]> {
  try {
    const q = query(collection(db, 'countries'), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as CountrySetting), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'countries');
  }
}

export async function fetchOffers(): Promise<Offer[]> {
  try {
    const q = query(collection(db, 'offers'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Offer), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'offers');
  }
}

export function formatFirestoreRealError(error: unknown, isAr: boolean): string {
  const { code, message, parsedInfo } = extractFirebaseErrorDetails(error);
  const pathPart = parsedInfo?.path ? ` [${parsedInfo.path}]` : '';
  const opPart = parsedInfo?.operationType ? ` (${parsedInfo.operationType})` : '';
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const cleanMsg = (message || '').replace(/^FirebaseError:\s*/i, '').trim();
  const normalizedCode = (code || '').toLowerCase();
  const lowerMsg = cleanMsg.toLowerCase();

  if (normalizedCode.includes('permission-denied') || lowerMsg.includes('missing or insufficient permissions')) {
    return isAr
      ? `تم رفض الصلاحية في Firestore (${code}${opPart}${pathPart}). السبب الفعلي: القواعد المنشورة في قاعدة البيانات "${dbId}" لم تُحدّث بعد أو لا تملك صلاحية الأدمن المطلوبة. (${cleanMsg})`
      : `Firestore permission denied (${code}${opPart}${pathPart}). Actual cause: Rules published on database "${dbId}" may not include the latest rules or your account lacks required admin permissions. (${cleanMsg})`;
  }
  if (normalizedCode.includes('unauthenticated') || lowerMsg.includes('unauthenticated')) {
    return isAr
      ? `يجب تسجيل الدخول أولاً بحساب مُفعل (${code}${pathPart}). (${cleanMsg})`
      : `Authentication required before saving (${code}${pathPart}). (${cleanMsg})`;
  }
  if (normalizedCode.includes('unavailable') || lowerMsg.includes('offline') || lowerMsg.includes('network')) {
    return isAr
      ? `تعذر الاتصال بخادم Firestore (${code}${pathPart}). تحقق من الإنترنت وحاول مجدداً. (${cleanMsg})`
      : `Cannot reach Firestore server (${code}${pathPart}). Check your connection and retry. (${cleanMsg})`;
  }
  if (normalizedCode.includes('invalid-argument') || lowerMsg.includes('invalid-argument')) {
    return isAr
      ? `بيانات غير صالحة مرفوضة من Firestore (${code}${pathPart}): ${cleanMsg}`
      : `Invalid data rejected by Firestore (${code}${pathPart}): ${cleanMsg}`;
  }

  return cleanMsg
    ? `${cleanMsg}${code && code !== 'unknown' ? ` [${code}]` : ''}${pathPart}`
    : isAr
    ? `حدث خطأ غير معروف (${code}${pathPart}).`
    : `Unknown error occurred (${code}${pathPart}).`;
}

export async function fetchStoreConfig(): Promise<StoreConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'storeConfig', 'general'));
    return snap.exists() ? (snap.data() as StoreConfig) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'storeConfig/general');
  }
}

export async function fetchStoreConfigFromServer(): Promise<StoreConfig | null> {
  try {
    const snap = await getDocFromServer(doc(db, 'storeConfig', 'general'));
    return snap.exists() ? (snap.data() as StoreConfig) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'storeConfig/general');
  }
}

export async function seedInitialCatalog(force = false): Promise<void> {
  const existingConfig = force
    ? await fetchStoreConfig()
    : await fetchStoreConfigFromServer();
  if ((existingConfig?.seeded || existingConfig?.demoSeeded) && !force) {
    return;
  }

  const {
    LAUNCH_BANNERS,
    LAUNCH_CATEGORIES,
    LAUNCH_COUNTRIES,
    LAUNCH_OFFERS,
    LAUNCH_PRODUCTS,
  } = await import('../data/catalogSeed');

  const shouldWriteDemoProducts = !existingConfig?.demoSeeded || force;

  if (shouldWriteDemoProducts) {
    for (let i = 0; i < LAUNCH_PRODUCTS.length; i += 400) {
      const batch = writeBatch(db);
      for (const prod of LAUNCH_PRODUCTS.slice(i, i + 400)) {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    }
  }

  const batch = writeBatch(db);
  for (const cat of LAUNCH_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      ...cat,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const country of LAUNCH_COUNTRIES) {
    batch.set(doc(db, 'countries', country.id), {
      ...country,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const offer of LAUNCH_OFFERS) {
    batch.set(doc(db, 'offers', offer.id), {
      ...offer,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const banner of LAUNCH_BANNERS) {
    batch.set(doc(db, 'banners', banner.id), {
      ...banner,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'storeConfig', 'general'), {
    shippingFee: existingConfig?.shippingFee ?? 65,
    freeShippingThreshold: existingConfig?.freeShippingThreshold ?? 1500,
    seeded: true,
    demoSeeded: existingConfig?.demoSeeded ?? true,
    brandNameEn: existingConfig?.brandNameEn ?? 'Safqah',
    brandNameAr: existingConfig?.brandNameAr ?? 'صفقة',
    browserTitleEn: existingConfig?.browserTitleEn ?? 'Safqah · Multi-Category Store',
    browserTitleAr: existingConfig?.browserTitleAr ?? 'صفقة | Safqah - تسوق كل اللي تحتاجه',
    defaultPageTitleEn: existingConfig?.defaultPageTitleEn ?? 'Shop Smart Deals',
    defaultPageTitleAr: existingConfig?.defaultPageTitleAr ?? 'تسوق أفضل العروض',
    siteDescriptionEn:
      existingConfig?.siteDescriptionEn ??
      'Safqah (صفقة) — Multi-category shopping across Footwear, Fashion, Electronics, Supermarket & Daily Deals.',
    siteDescriptionAr:
      existingConfig?.siteDescriptionAr ??
      'صفقة — متجر شامل للأحذية والملابس والإلكترونيات والسوبر ماركت مع توصيل سريع.',
    logoUrl: existingConfig?.logoUrl ?? '',
    darkLogoUrl: existingConfig?.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL,
    faviconUrl: existingConfig?.faviconUrl ?? '',
    primaryColor: existingConfig?.primaryColor ?? '#FEB401',
    contactEmail: existingConfig?.contactEmail ?? 'support@safqah.store',
    contactPhone: existingConfig?.contactPhone ?? '+20 100 000 0000',
    contactAddress: existingConfig?.contactAddress ?? 'Cairo · Riyadh · Dubai',
    socialLinks: existingConfig?.socialLinks ?? {},
    homeSections: (existingConfig?.homeSections ?? DEFAULT_HOME_SECTIONS)
      .filter((sec) => (sec.id as string) !== 'hero_offers')
      .map((sec) => {
        if (sec.id === 'categories') {
          return {
            ...sec,
            buttonLabelEn:
              sec.buttonLabelEn ||
              existingConfig?.categoriesBtnLabelEn ||
              'Safqah Categories',
            buttonLabelAr:
              sec.buttonLabelAr ||
              existingConfig?.categoriesBtnLabelAr ||
              'أقسام صفقة',
            buttonColor:
              sec.buttonColor || existingConfig?.categoriesBtnColor || '#FEB401',
            buttonStyle:
              sec.buttonStyle || existingConfig?.categoriesBtnStyle || 'accent',
            defaultLanguage:
              sec.defaultLanguage || existingConfig?.defaultLanguage || 'ar',
            allowLanguageSwitch:
              typeof sec.allowLanguageSwitch === 'boolean'
                ? sec.allowLanguageSwitch
                : existingConfig?.allowLanguageSwitch ?? true,
          };
        }
        if (sec.id === 'latest_products') {
          return {
            ...sec,
            productTypes:
              Array.isArray(sec.productTypes) && sec.productTypes.length > 0
                ? sec.productTypes
                : existingConfig?.productTypes || DEFAULT_PRODUCT_TYPES,
          };
        }
        return sec;
      }),
    defaultCountryCode: existingConfig?.defaultCountryCode ?? 'EG',
    arabicFontName: existingConfig?.arabicFontName ?? 'Cairo',
    arabicFontUrl: existingConfig?.arabicFontUrl ?? '',
    englishFontName: existingConfig?.englishFontName ?? 'Outfit',
    englishFontUrl: existingConfig?.englishFontUrl ?? '',
    defaultProductView: existingConfig?.defaultProductView ?? 'list',
    gridColsMobile: existingConfig?.gridColsMobile ?? 2,
    gridColsDesktop: existingConfig?.gridColsDesktop ?? 4,
    paymentMethods: sanitizePaymentMethods(existingConfig?.paymentMethods),
    merchantCommissionPercent:
      typeof existingConfig?.merchantCommissionPercent === 'number'
        ? Math.min(100, Math.max(0, existingConfig.merchantCommissionPercent))
        : 10,
    bannerCarouselLimit:
      typeof existingConfig?.bannerCarouselLimit === 'number'
        ? Math.min(20, Math.max(1, Math.floor(existingConfig.bannerCarouselLimit)))
        : 5,
    bannerAutoSlideSeconds:
      typeof existingConfig?.bannerAutoSlideSeconds === 'number'
        ? Math.min(30, Math.max(2, Math.floor(existingConfig.bannerAutoSlideSeconds)))
        : 5,
    authSettings: normalizeAuthSettings(existingConfig?.authSettings),
    splashSettings: normalizeSplashSettings(existingConfig?.splashSettings),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeConfig/general');
  }
}

export async function seedCategoriesAndCountriesAdmin(): Promise<void> {
  const { LAUNCH_CATEGORIES, LAUNCH_COUNTRIES } = await import('../data/catalogSeed');
  const batch = writeBatch(db);
  for (const cat of LAUNCH_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      ...cat,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const country of LAUNCH_COUNTRIES) {
    batch.set(doc(db, 'countries', country.id), {
      ...country,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

async function markDemoSeededAdmin(demoSeeded: boolean): Promise<void> {
  const refDoc = doc(db, 'storeConfig', 'general');
  const snap = await getDoc(refDoc);
  if (snap.exists()) {
    await updateDoc(refDoc, {
      demoSeeded,
      updatedAt: serverTimestamp(),
    });
    return;
  }
  await setDoc(refDoc, {
    shippingFee: 65,
    freeShippingThreshold: 1500,
    seeded: true,
    demoSeeded,
    brandNameEn: 'Safqah',
    brandNameAr: 'صفقة',
    browserTitleEn: 'Safqah - Shop Everything You Need',
    browserTitleAr: 'صفقة | Safqah - تسوق كل اللي تحتاجه',
    defaultPageTitleEn: 'Shop Smart Deals',
    defaultPageTitleAr: 'تسوق أفضل العروض',
    siteDescriptionEn:
      'Safqah (صفقة) — Multi-category shopping across Footwear, Fashion, Electronics, Supermarket & Daily Deals.',
    siteDescriptionAr:
      'صفقة — متجر شامل للأحذية والملابس والإلكترونيات والسوبر ماركت مع توصيل سريع.',
    logoUrl: '',
    darkLogoUrl: DEFAULT_DARK_BRAND_LOGO_URL,
    faviconUrl: '',
    primaryColor: '#FEB401',
    contactEmail: 'support@safqah.store',
    contactPhone: '+20 100 000 0000',
    contactAddress: 'Cairo · Riyadh · Dubai',
    socialLinks: {},
    homeSections: DEFAULT_HOME_SECTIONS,
    defaultCountryCode: 'EG',
    arabicFontName: 'Cairo',
    arabicFontUrl: '',
    englishFontName: 'Outfit',
    englishFontUrl: '',
    defaultProductView: 'list',
    gridColsMobile: 2,
    gridColsDesktop: 4,
    paymentMethods: sanitizePaymentMethods(DEFAULT_PAYMENT_METHODS),
    merchantCommissionPercent: 10,
    bannerCarouselLimit: 5,
    bannerAutoSlideSeconds: 5,
    updatedAt: serverTimestamp(),
  });
}

export async function seedMissingDepartmentProductsAdmin(
  existingProducts: Product[],
  targetCategories?: Category[]
): Promise<number> {
  const { collectMissingDemoProducts, LAUNCH_CATEGORIES } = await import('../data/catalogSeed');
  const resolvedCategories = targetCategories ?? LAUNCH_CATEGORIES;
  const missing = collectMissingDemoProducts(existingProducts, resolvedCategories);
  if (missing.length === 0) {
    try {
      await markDemoSeededAdmin(true);
    } catch {
      // ignore if storeConfig update fails when nothing was added
    }
    return 0;
  }
  for (let i = 0; i < missing.length; i += 400) {
    const batch = writeBatch(db);
    for (const prod of missing.slice(i, i + 400)) {
      batch.set(doc(db, 'products', prod.id), {
        ...buildCleanProductPayload(prod),
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }
  try {
    await markDemoSeededAdmin(true);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeConfig/general');
  }
  return missing.length;
}

export async function deleteDemoProductsAdmin(): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), where('isDemo', '==', true)));
    const demoDocs = snap.docs;
    for (let i = 0; i < demoDocs.length; i += 400) {
      const batch = writeBatch(db);
      for (const d of demoDocs.slice(i, i + 400)) {
        batch.delete(doc(db, 'products', d.id));
      }
      await batch.commit();
    }
    await markDemoSeededAdmin(true);
    return demoDocs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'products');
  }
}

export function isLegacyDemoProduct(product: Product): boolean {
  const haystack = `${product.name || ''} ${product.subtitle || ''} ${product.description || ''}`;
  if (haystack.includes('منتج تجريبي')) return true;
  if (product.id.startsWith('demo-')) return true;
  if ((product.sku || '').toUpperCase().startsWith('DEMO-')) return true;
  return false;
}

export interface DemoDataProgress {
  phase: 'fetching' | 'checking_images' | 'writing_categories' | 'writing_products' | 'deleting' | 'done';
  messageAr: string;
  current: number;
  total: number;
}

export interface DemoImportResult {
  fetchedCount: number;
  importedProductsCount: number;
  skippedProductsCount: number;
  skippedImagesCount: number;
  createdCategoriesCount: number;
  updatedCategoriesCount: number;
  skippedForCategoryRulesCount?: number;
  categoryWarningAr?: string;
}

export interface DemoDeleteResult {
  deletedProductsCount: number;
  deletedCategoriesCount: number;
}

const FIRESTORE_SAFE_BATCH_SIZE = 350;

function checkSingleImageLoad(url: string, timeoutMs = 4500): Promise<boolean> {
  if (!url || typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    return Promise.resolve(false);
  }
  if (typeof Image === 'undefined') {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 0);
    img.onerror = () => finish(false);
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  });
}

async function filterValidProductImages(
  rawImages: string[],
  cache: Map<string, boolean>
): Promise<{ valid: string[]; skippedCount: number }> {
  const uniqueUrls = Array.from(
    new Set(rawImages.map((u) => (typeof u === 'string' ? u.trim() : '')).filter(Boolean))
  ).slice(0, 8);

  const valid: string[] = [];
  let skippedCount = 0;

  for (const url of uniqueUrls) {
    let ok = cache.get(url);
    if (ok === undefined) {
      ok = await checkSingleImageLoad(url);
      cache.set(url, ok);
    }
    if (ok) {
      valid.push(clampString(url, 1000));
    } else {
      skippedCount += 1;
    }
  }

  return { valid, skippedCount };
}

export async function importDummyJsonDemoDataAdmin(params: {
  existingCategories: Category[];
  onProgress?: (progress: DemoDataProgress) => void;
}): Promise<DemoImportResult> {
  const { existingCategories, onProgress } = params;
  const {
    DUMMYJSON_CATEGORY_MAP,
    convertUsdToSensibleEgp,
    findMatchingExistingCategory,
    getArabicProductCopy,
    getDefaultSizesForCategory,
  } = await import('../data/dummyJsonArabicMap');

  onProgress?.({
    phase: 'fetching',
    messageAr: 'جاري جلب المنتجات من dummyjson.com...',
    current: 0,
    total: 1,
  });

  const response = await fetch('https://dummyjson.com/products?limit=0');
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const payload = (await response.json()) as {
    products?: import('../data/dummyJsonArabicMap').DummyJsonRawProduct[];
  };
  const rawProducts = Array.isArray(payload.products) ? payload.products : [];
  if (rawProducts.length === 0) {
    throw new Error('لم يتم العثور على منتجات في المصدر.');
  }

  onProgress?.({
    phase: 'checking_images',
    messageAr: `جاري فحص الصور (0 / ${rawProducts.length})...`,
    current: 0,
    total: rawProducts.length,
  });

  const imageCache = new Map<string, boolean>();
  const validatedImagesByProductId = new Map<number, string[]>();
  let skippedImagesCount = 0;
  let checkedCount = 0;
  const concurrency = 10;
  let cursor = 0;

  const workers = Array.from({ length: Math.min(concurrency, rawProducts.length) }, async () => {
    while (cursor < rawProducts.length) {
      const idx = cursor;
      cursor += 1;
      const item = rawProducts[idx];
      const candidates: string[] = [];
      if (Array.isArray(item.images)) {
        candidates.push(...item.images);
      }
      if (item.thumbnail && !candidates.includes(item.thumbnail)) {
        candidates.push(item.thumbnail);
      }
      const { valid, skippedCount } = await filterValidProductImages(candidates, imageCache);
      skippedImagesCount += skippedCount;
      validatedImagesByProductId.set(item.id, valid);
      checkedCount += 1;
      if (checkedCount === rawProducts.length || checkedCount % 5 === 0) {
        onProgress?.({
          phase: 'checking_images',
          messageAr: `جاري فحص الصور (${checkedCount} / ${rawProducts.length})...`,
          current: checkedCount,
          total: rawProducts.length,
        });
      }
    }
  });
  await Promise.all(workers);

  // Plan category creations (new isDemo: true only) & subcategory merges on existing categories
  const liveCategories = [...existingCategories];
  const categoriesToCreate = new Map<string, Omit<Category, 'createdAt' | 'updatedAt'>>();
  const categorySubcategoryMerges = new Map<string, { cat: Category; subs: Set<string> }>();
  const resolvedProductCategory = new Map<
    string,
    { categoryId: string; categoryName: string; subcategoryAr: string; productType: ProductType }
  >();

  let maxSortOrder = liveCategories.reduce(
    (max, c) => (typeof c.sortOrder === 'number' && c.sortOrder > max ? c.sortOrder : max),
    0
  );

  for (const item of rawProducts) {
    const validImgs = validatedImagesByProductId.get(item.id) || [];
    if (validImgs.length === 0) continue;
    const rawCat = item.category;
    if (resolvedProductCategory.has(rawCat)) continue;

    const target = DUMMYJSON_CATEGORY_MAP[rawCat] || {
      targetCategoryId: `cat-demo-${rawCat.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'misc'}`,
      subcategoryAr: 'منتجات متنوعة',
      subcategoryEn: rawCat,
      isNewDemoCategory: true,
      newCategoryDef: {
        id: `cat-demo-${rawCat.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'misc'}`,
        nameEn: rawCat,
        nameAr: 'منتجات متنوعة',
        descriptionEn: rawCat,
        descriptionAr: 'منتجات متنوعة تجريبية',
        iconName: 'Package',
        iconUrl: '',
        bannerImage: '',
        accentColor: '#64748B',
        productType: 'general' as ProductType,
        designVariant: 'layout_1' as const,
        backgroundMode: 'preset' as const,
        backgroundPreset: 'auto',
        subcategories: ['منتجات متنوعة'],
        sortOrder: maxSortOrder + 1,
        active: true,
        showOnHome: true,
        isDemo: true,
      },
    };

    const matched = findMatchingExistingCategory(target, liveCategories);
    if (matched) {
      let mergeEntry = categorySubcategoryMerges.get(matched.id);
      if (!mergeEntry) {
        mergeEntry = {
          cat: matched,
          subs: new Set(Array.isArray(matched.subcategories) ? matched.subcategories : []),
        };
        categorySubcategoryMerges.set(matched.id, mergeEntry);
      }
      if (mergeEntry.subs.size < 30 && target.subcategoryAr) {
        mergeEntry.subs.add(target.subcategoryAr);
      }
      resolvedProductCategory.set(rawCat, {
        categoryId: matched.id,
        categoryName: clampString(matched.nameAr || matched.nameEn || 'General', 60),
        subcategoryAr: clampString(target.subcategoryAr, 80),
        productType: normalizeBaseProductType(matched.productType),
      });
    } else if (target.newCategoryDef) {
      const def = target.newCategoryDef;
      let pending = categoriesToCreate.get(def.id);
      if (!pending) {
        maxSortOrder += 1;
        pending = {
          ...def,
          subcategories: [...(def.subcategories || [])],
          sortOrder: Math.min(10000, maxSortOrder),
          isDemo: true,
        };
        categoriesToCreate.set(def.id, pending);
      }
      const nextSubs = new Set(pending.subcategories || []);
      if (nextSubs.size < 30 && target.subcategoryAr) {
        nextSubs.add(target.subcategoryAr);
      }
      pending.subcategories = Array.from(nextSubs).slice(0, 30);
      resolvedProductCategory.set(rawCat, {
        categoryId: pending.id,
        categoryName: clampString(pending.nameAr || pending.nameEn, 60),
        subcategoryAr: clampString(target.subcategoryAr, 80),
        productType: normalizeBaseProductType(pending.productType),
      });
    }
  }

  // Only keep category updates that actually added new subcategories
  const categoriesToUpdate: Array<{ cat: Category; nextSubs: string[] }> = [];
  for (const [, entry] of categorySubcategoryMerges) {
    const prevSubs = Array.isArray(entry.cat.subcategories) ? entry.cat.subcategories : [];
    const nextSubs = Array.from(entry.subs).slice(0, 30);
    const changed =
      nextSubs.length !== prevSubs.length || nextSubs.some((s, i) => s !== prevSubs[i]);
    if (changed) {
      categoriesToUpdate.push({ cat: entry.cat, nextSubs });
    }
  }

  const totalCatOps = categoriesToCreate.size + categoriesToUpdate.length;
  let completedCatOps = 0;
  let createdCategoriesCount = 0;
  let updatedCategoriesCount = 0;
  const blockedNewCategoryIds = new Set<string>();
  const failedUpdateCategoryIds: string[] = [];
  let categoryRulesBlocked = false;

  if (totalCatOps > 0) {
    onProgress?.({
      phase: 'writing_categories',
      messageAr: `جاري تحديث وإضافة الأقسام (0 / ${totalCatOps})...`,
      current: 0,
      total: totalCatOps,
    });

    const existingUpdateOps = categoriesToUpdate.map(({ cat, nextSubs }) => ({
      cat,
      nextSubs,
    }));
    const newCreateOps = Array.from(categoriesToCreate.values());

    // 1) Update existing categories (never adding isDemo to real categories).
    //    If live Firestore rules block category writes, continue importing products into those existing categories!
    for (let i = 0; i < existingUpdateOps.length; i += FIRESTORE_SAFE_BATCH_SIZE) {
      const chunk = existingUpdateOps.slice(i, i + FIRESTORE_SAFE_BATCH_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const { safeId, cleanData } = buildCleanCategoryPayload({
          ...op.cat,
          subcategories: op.nextSubs,
        });
        batch.set(
          doc(db, 'categories', safeId),
          {
            subcategories: cleanData.subcategories,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      try {
        await batch.commit();
        updatedCategoriesCount += chunk.length;
        completedCatOps += chunk.length;
        onProgress?.({
          phase: 'writing_categories',
          messageAr: `جاري تحديث وإضافة الأقسام (${completedCatOps} / ${totalCatOps})...`,
          current: completedCatOps,
          total: totalCatOps,
        });
      } catch (batchError) {
        const batchDetails = extractFirebaseErrorDetails(batchError);
        if (batchDetails.code === 'permission-denied') {
          categoryRulesBlocked = true;
          chunk.forEach((c) => failedUpdateCategoryIds.push(c.cat.id));
          completedCatOps += chunk.length;
          onProgress?.({
            phase: 'writing_categories',
            messageAr: 'تعذر تحديث قائمة الأقسام الفرعية بسبب قواعد Firestore — جاري المتابعة لاستيراد المنتجات...',
            current: completedCatOps,
            total: totalCatOps,
          });
        } else {
          const ids = chunk.map((c) => c.cat.id).join(', ');
          handleFirestoreError(batchError, OperationType.WRITE, `categories (update: ${ids})`);
        }
      }
    }

    // 2) Create only new demo categories with isDemo: true.
    //    If live rules reject isDemo on categories, skip creating them and skip only products pointing to them (no orphans).
    for (let i = 0; i < newCreateOps.length; i += FIRESTORE_SAFE_BATCH_SIZE) {
      const chunk = newCreateOps.slice(i, i + FIRESTORE_SAFE_BATCH_SIZE);
      const batch = writeBatch(db);
      for (const catDef of chunk) {
        const { safeId, cleanData } = buildCleanCategoryPayload({
          ...catDef,
          isDemo: true,
        });
        batch.set(doc(db, 'categories', safeId), {
          ...cleanData,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        createdCategoriesCount += chunk.length;
        completedCatOps += chunk.length;
        onProgress?.({
          phase: 'writing_categories',
          messageAr: `جاري تحديث وإضافة الأقسام (${completedCatOps} / ${totalCatOps})...`,
          current: completedCatOps,
          total: totalCatOps,
        });
      } catch (error) {
        const details = extractFirebaseErrorDetails(error);
        if (details.code === 'permission-denied') {
          categoryRulesBlocked = true;
          chunk.forEach((c) => blockedNewCategoryIds.add(c.id));
          completedCatOps += chunk.length;
          onProgress?.({
            phase: 'writing_categories',
            messageAr: 'تعذر إنشاء الأقسام التجريبية الجديدة (isDemo) بسبب قواعد Firestore — جاري استيراد منتجات الأقسام الحالية...',
            current: completedCatOps,
            total: totalCatOps,
          });
        } else {
          const ids = chunk.map((c) => c.id).join(', ');
          handleFirestoreError(error, OperationType.CREATE, `categories (isDemo create: ${ids})`);
        }
      }
    }
  }

  // Build product documents with isDemo: true, NO rating, NO reviews, soldCount: 0
  const productPayloads: Array<{ id: string; data: Record<string, unknown> }> = [];
  let skippedProductsCount = 0;
  let skippedForCategoryRulesCount = 0;

  for (const item of rawProducts) {
    const validImgs = validatedImagesByProductId.get(item.id) || [];
    if (validImgs.length === 0) {
      skippedProductsCount += 1;
      continue;
    }
    const catInfo = resolvedProductCategory.get(item.category);
    if (!catInfo) {
      skippedProductsCount += 1;
      continue;
    }
    if (blockedNewCategoryIds.has(catInfo.categoryId)) {
      skippedForCategoryRulesCount += 1;
      continue;
    }
    const copy = getArabicProductCopy(item);
    const { price, compareAtPrice } = convertUsdToSensibleEgp(
      item.price,
      item.category,
      item.discountPercentage || 0
    );
    const stock = Number.isFinite(Number(item.stock))
      ? Math.min(100000, Math.max(0, Math.floor(Number(item.stock))))
      : 10;
    const prodId = `dj-prod-${item.id}`;
    const safeSku = item.sku
      ? clampString(item.sku.replace(/[^a-zA-Z0-9_-]/g, ''), 64)
      : `DJ-${item.id}`;
    const attributes: Record<string, string> = {};
    if (item.warrantyInformation) {
      attributes.warranty = clampString(item.warrantyInformation, 120);
    }
    if (typeof item.weight === 'number' && Number.isFinite(item.weight) && item.weight > 0) {
      attributes.weight = `${item.weight}`;
    }

    const data: Record<string, unknown> = {
      id: prodId,
      name: clampString(copy.name, 140),
      subtitle: clampString(catInfo.subcategoryAr || catInfo.categoryName, 160),
      description: clampString(copy.description, 3000),
      category: clampString(catInfo.subcategoryAr || catInfo.categoryName, 60),
      categoryId: clampString(catInfo.categoryId, 128),
      subcategory: clampString(catInfo.subcategoryAr, 80),
      brand: clampString(item.brand || '', 80),
      sku: safeSku,
      productType: catInfo.productType,
      attributes,
      status: 'published',
      availability: stock > 0 ? 'in_stock' : 'out_of_stock',
      sortOrder: Math.min(10000, Math.max(0, Math.floor(item.id))),
      price,
      compareAtPrice: compareAtPrice ?? 0,
      stock,
      images: validImgs.slice(0, 8),
      colors: [],
      sizes: getDefaultSizesForCategory(item.category),
      featured: item.id <= 12,
      bestSeller: false,
      active: true,
      soldCount: 0,
      isDemo: true,
      merchantId: 'store',
      merchantActive: true,
      approvalStatus: 'approved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    productPayloads.push({ id: prodId, data });
  }

  let writtenProducts = 0;
  onProgress?.({
    phase: 'writing_products',
    messageAr: `جاري حفظ المنتجات التجريبية (0 / ${productPayloads.length})...`,
    current: 0,
    total: Math.max(1, productPayloads.length),
  });

  for (let i = 0; i < productPayloads.length; i += FIRESTORE_SAFE_BATCH_SIZE) {
    const chunk = productPayloads.slice(i, i + FIRESTORE_SAFE_BATCH_SIZE);
    const batch = writeBatch(db);
    for (const entry of chunk) {
      batch.set(doc(db, 'products', entry.id), entry.data);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
    writtenProducts += chunk.length;
    onProgress?.({
      phase: 'writing_products',
      messageAr: `جاري حفظ المنتجات التجريبية (${writtenProducts} / ${productPayloads.length})...`,
      current: writtenProducts,
      total: Math.max(1, productPayloads.length),
    });
  }

  try {
    await markDemoSeededAdmin(true);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeConfig/general');
  }

  let categoryWarningAr: string | undefined;
  if (categoryRulesBlocked) {
    const parts: string[] = [];
    if (failedUpdateCategoryIds.length > 0) {
      parts.push(
        `لم يتم تحديث قائمة الأقسام الفرعية داخل ${failedUpdateCategoryIds.length} أقسام حالية`
      );
    }
    if (blockedNewCategoryIds.size > 0) {
      parts.push(
        `وتم تخطي إنشاء ${blockedNewCategoryIds.size} قسم تجريبي جديد (${skippedForCategoryRulesCount} منتج للرياضة والسيارات والدراجات)`
      );
    }
    categoryWarningAr = `${parts.join(' ')} لأن قواعد Firestore المنشورة على قاعدة البيانات ترفض الكتابة في مجموعة categories. انشر ملف firestore.rules المحدّث ثم أعد الاستيراد لإكمالها.`;
  }

  onProgress?.({
    phase: 'done',
    messageAr: categoryRulesBlocked
      ? `تم استيراد ${writtenProducts} منتج بنجاح مع تنبيه بخصوص قواعد الأقسام.`
      : 'اكتمل الاستيراد بنجاح.',
    current: writtenProducts,
    total: Math.max(1, writtenProducts),
  });

  return {
    fetchedCount: rawProducts.length,
    importedProductsCount: writtenProducts,
    skippedProductsCount,
    skippedImagesCount,
    createdCategoriesCount,
    updatedCategoriesCount,
    skippedForCategoryRulesCount,
    categoryWarningAr,
  };
}

export async function deleteAllDemoDataAdmin(
  onProgress?: (progress: DemoDataProgress) => void
): Promise<DemoDeleteResult> {
  onProgress?.({
    phase: 'deleting',
    messageAr: 'جاري البحث عن البيانات التجريبية (isDemo: true)...',
    current: 0,
    total: 1,
  });

  let demoProductDocs;
  let demoCategoryDocs;
  try {
    const [prodSnap, catSnap] = await Promise.all([
      getDocs(query(collection(db, 'products'), where('isDemo', '==', true))),
      getDocs(query(collection(db, 'categories'), where('isDemo', '==', true))),
    ]);
    demoProductDocs = prodSnap.docs;
    demoCategoryDocs = catSnap.docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }

  const targets: Array<{ col: 'products' | 'categories'; id: string }> = [
    ...demoProductDocs.map((d) => ({ col: 'products' as const, id: d.id })),
    ...demoCategoryDocs.map((d) => ({ col: 'categories' as const, id: d.id })),
  ];

  let deleted = 0;
  onProgress?.({
    phase: 'deleting',
    messageAr: `جاري حذف البيانات التجريبية (0 / ${targets.length})...`,
    current: 0,
    total: Math.max(1, targets.length),
  });

  for (let i = 0; i < targets.length; i += FIRESTORE_SAFE_BATCH_SIZE) {
    const chunk = targets.slice(i, i + FIRESTORE_SAFE_BATCH_SIZE);
    const batch = writeBatch(db);
    for (const target of chunk) {
      batch.delete(doc(db, target.col, target.id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, chunk[0]?.col || 'products');
    }
    deleted += chunk.length;
    onProgress?.({
      phase: 'deleting',
      messageAr: `جاري حذف البيانات التجريبية (${deleted} / ${targets.length})...`,
      current: deleted,
      total: Math.max(1, targets.length),
    });
  }

  try {
    await markDemoSeededAdmin(true);
  } catch {
    // ignore config flag write error after delete
  }

  onProgress?.({
    phase: 'done',
    messageAr: 'تم حذف البيانات التجريبية فقط بنجاح.',
    current: deleted,
    total: Math.max(1, targets.length),
  });

  return {
    deletedProductsCount: demoProductDocs.length,
    deletedCategoriesCount: demoCategoryDocs.length,
  };
}

export async function deleteSelectedProductsBatchAdmin(
  productIds: string[],
  onProgress?: (progress: DemoDataProgress) => void
): Promise<number> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  if (uniqueIds.length === 0) return 0;

  let deleted = 0;
  onProgress?.({
    phase: 'deleting',
    messageAr: `جاري حذف المنتجات المحددة (0 / ${uniqueIds.length})...`,
    current: 0,
    total: uniqueIds.length,
  });

  for (let i = 0; i < uniqueIds.length; i += FIRESTORE_SAFE_BATCH_SIZE) {
    const chunk = uniqueIds.slice(i, i + FIRESTORE_SAFE_BATCH_SIZE);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, 'products', id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'products');
    }
    deleted += chunk.length;
    onProgress?.({
      phase: 'deleting',
      messageAr: `جاري حذف المنتجات المحددة (${deleted} / ${uniqueIds.length})...`,
      current: deleted,
      total: uniqueIds.length,
    });
  }

  return deleted;
}

export async function upsertUserProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  countryCode?: string;
  countryName?: string;
  selectedZone?: string;
  photoURL?: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const userRef = doc(db, 'users', params.uid);
    const snap = await getDoc(userRef);
    const isAdminEmail = isBootstrappedAdminEmail(params.email);

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      if (isAdminEmail) {
        const adminSnap = await getDoc(doc(db, 'admins', params.uid));
        if (!adminSnap.exists()) {
          await setDoc(doc(db, 'admins', params.uid), {
            uid: params.uid,
            email: clampString(params.email, 200),
            displayName: clampString(params.displayName || existing.displayName, 100),
            role: 'super_admin',
            permissions: ALL_ADMIN_PERMISSIONS,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      return existing;
    }

    const newProfile: UserProfile = {
      uid: params.uid,
      displayName: clampString(params.displayName || 'Safqa Member', 100),
      email: clampString(params.email, 200),
      phone: clampString(params.phone || '', 40),
      countryCode: clampString(params.countryCode || '', 10),
      countryName: clampString(params.countryName || '', 80),
      selectedZone: clampString(params.selectedZone || '', 80),
      photoURL: clampString(params.photoURL || '', 1000),
      role: isAdminEmail ? 'super_admin' : 'customer',
      preferredPayment: 'cod',
      savedCardHint: '',
      notificationsEnabled: true,
      addresses: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    if (isAdminEmail) {
      await setDoc(doc(db, 'admins', params.uid), {
        uid: params.uid,
        email: clampString(params.email, 200),
        displayName: clampString(params.displayName, 100),
        role: 'super_admin',
        permissions: ALL_ADMIN_PERMISSIONS,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    email?: string;
    phone?: string;
    countryCode?: string;
    countryName?: string;
    selectedZone?: string;
    photoURL?: string;
    preferredPayment?: PaymentMethod;
    savedCardHint?: string;
    notificationsEnabled?: boolean;
    addresses?: Address[];
  }
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.displayName !== undefined) {
    payload.displayName = clampString(updates.displayName, 100) || 'Safqa Member';
  }
  if (updates.email !== undefined) {
    payload.email = clampString(updates.email, 200);
  }
  if (updates.phone !== undefined) {
    payload.phone = clampString(updates.phone, 40);
  }
  if (updates.countryCode !== undefined) {
    payload.countryCode = clampString(updates.countryCode, 10);
  }
  if (updates.countryName !== undefined) {
    payload.countryName = clampString(updates.countryName, 80);
  }
  if (updates.selectedZone !== undefined) {
    payload.selectedZone = clampString(updates.selectedZone, 80);
  }
  if (updates.photoURL !== undefined) {
    payload.photoURL = clampString(updates.photoURL, 1000);
  }
  if (updates.preferredPayment !== undefined) {
    payload.preferredPayment = clampString(updates.preferredPayment, 60);
  }
  if (updates.savedCardHint !== undefined) {
    payload.savedCardHint = clampString(updates.savedCardHint, 40);
  }
  if (updates.notificationsEnabled !== undefined) {
    payload.notificationsEnabled = updates.notificationsEnabled;
  }
  if (updates.addresses !== undefined) {
    payload.addresses = updates.addresses.slice(0, 10).map((addr) => {
      const sanitized: Record<string, unknown> = {
        id: clampString(addr.id || `addr-${Date.now()}`, 80) || `addr-${Date.now()}`,
        label: clampString(addr.label || 'Home', 40) || 'Home',
        fullName: clampString(addr.fullName || 'Safqah Customer', 120) || 'Safqah Customer',
        phone: clampString(addr.phone || '', 40),
        street: clampString(addr.street || addr.city || 'Pinned Location', 240) || 'Pinned Location',
        city: clampString(addr.city || '', 80),
        country: clampString(addr.country || '', 80),
        isDefault: Boolean(addr.isDefault),
      };
      if (addr.building !== undefined && addr.building !== '') {
        sanitized.building = clampString(addr.building, 40);
      }
      if (addr.apartment !== undefined && addr.apartment !== '') {
        sanitized.apartment = clampString(addr.apartment, 40);
      }
      if (addr.landmark !== undefined && addr.landmark !== '') {
        sanitized.landmark = clampString(addr.landmark, 120);
      }
      if (addr.postalCode !== undefined && addr.postalCode !== '') {
        sanitized.postalCode = clampString(addr.postalCode, 30);
      }
      if (addr.countryCode !== undefined && addr.countryCode !== '') {
        sanitized.countryCode = clampString(addr.countryCode, 10);
      }
      if (typeof addr.lat === 'number' && Number.isFinite(addr.lat)) {
        sanitized.lat = Number(addr.lat.toFixed(6));
      }
      if (typeof addr.lng === 'number' && Number.isFinite(addr.lng)) {
        sanitized.lng = Number(addr.lng.toFixed(6));
      }
      return sanitized;
    });
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getAdminAccess(
  uid: string,
  email?: string | null
): Promise<{
  isAdmin: boolean;
  isSuperAdmin: boolean;
  permissions: AdminPermissionKey[];
}> {
  if (isBootstrappedAdminEmail(email)) {
    return {
      isAdmin: true,
      isSuperAdmin: true,
      permissions: ALL_ADMIN_PERMISSIONS,
    };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) {
      return { isAdmin: false, isSuperAdmin: false, permissions: [] };
    }
    const grant = snap.data() as AdminGrant;
    const isSuper = grant.role === 'super_admin';
    const permissions = isSuper
      ? ALL_ADMIN_PERMISSIONS
      : Array.isArray(grant.permissions)
      ? grant.permissions
      : [];
    return {
      isAdmin: true,
      isSuperAdmin: isSuper,
      permissions,
    };
  } catch {
    return { isAdmin: false, isSuperAdmin: false, permissions: [] };
  }
}

export async function fetchUserCart(uid: string): Promise<CartItem[]> {
  const path = `users/${uid}/cartItems`;
  try {
    const q = query(collection(db, 'users', uid, 'cartItems'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CartItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCartItem(uid: string, item: Omit<CartItem, 'updatedAt'>): Promise<void> {
  const path = `users/${uid}/cartItems/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'cartItems', item.id), {
      id: item.id,
      userId: uid,
      productId: item.productId,
      name: clampString(item.name, 140),
      image: clampString(item.image, 1000),
      price: Number(item.price),
      size: clampString(item.size || 'N/A', 40) || 'N/A',
      colorName: clampString(item.colorName || 'Default', 40) || 'Default',
      colorHex: clampString(item.colorHex || '#111114', 20) || '#111114',
      quantity: Math.min(20, Math.max(1, Math.floor(item.quantity))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeCartItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/cartItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cartItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearUserCart(uid: string, itemIds: string[]): Promise<void> {
  const path = `users/${uid}/cartItems`;
  if (itemIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    itemIds.forEach((id) => {
      batch.delete(doc(db, 'users', uid, 'cartItems', id));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserWishlist(uid: string): Promise<string[]> {
  const path = `users/${uid}/wishlist`;
  try {
    const q = query(collection(db, 'users', uid, 'wishlist'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleWishlistDoc(uid: string, productId: string, add: boolean): Promise<void> {
  const path = `users/${uid}/wishlist/${productId}`;
  try {
    const refDoc = doc(db, 'users', uid, 'wishlist', productId);
    if (add) {
      await setDoc(refDoc, {
        userId: uid,
        productId,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(refDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOrderWithStockUpdate(
  _orderInput: Omit<Order, 'id' | 'orderNumber' | 'status' | 'createdAt' | 'updatedAt'> & {
    initialStatus?: OrderStatus;
  },
  _currentProducts: Product[],
  _cartItemIds: string[]
): Promise<Order> {
  throw new Error(
    'إنشاء الطلبات يتم عبر السيرفر (Cloudflare Worker) فقط. استخدم createOrderViaWorker.'
  );
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function cancelPendingOrder(_orderId: string, _merchantIds?: string[]): Promise<void> {
  throw new Error(
    'إلغاء الطلبات يتم عبر السيرفر (Cloudflare Worker) فقط لضمان إرجاع المخزون مرة واحدة.'
  );
}

// ---------------------------------------------------------------------------
// Admin Operations
// ---------------------------------------------------------------------------

export async function fetchAllOrdersAdmin(maxLimit = 1000): Promise<Order[]> {
  try {
    const safeLimit = Math.min(2000, Math.max(50, Math.floor(maxLimit)));
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(safeLimit));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAllAdmins(): Promise<AdminGrant[]> {
  try {
    const q = query(collection(db, 'admins'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminGrant);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function updateUserRoleAndPermissionsAdmin(params: {
  targetUser: UserProfile;
  role: UserRole;
  permissions: AdminPermissionKey[];
}): Promise<void> {
  const { targetUser, role, permissions } = params;
  const userPath = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      role,
      permissions: role === 'customer' ? [] : permissions,
      updatedAt: serverTimestamp(),
    });

    const adminRef = doc(db, 'admins', targetUser.uid);
    if (role === 'customer') {
      const existingGrant = await getDoc(adminRef);
      if (existingGrant.exists()) {
        await deleteDoc(adminRef);
      }
    } else {
      const existingGrant = await getDoc(adminRef);
      const payload = {
        uid: targetUser.uid,
        email: clampString(targetUser.email, 200),
        displayName: clampString(targetUser.displayName, 100),
        role: role === 'super_admin' ? 'super_admin' : 'admin',
        permissions: role === 'super_admin' ? ALL_ADMIN_PERMISSIONS : permissions,
        updatedAt: serverTimestamp(),
      };
      if (existingGrant.exists()) {
        await updateDoc(adminRef, payload);
      } else {
        await setDoc(adminRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveProductAdmin(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const cleanData: Record<string, unknown> = {
      ...buildCleanProductPayload(product),
      updatedAt: serverTimestamp(),
    };

    const prodRef = doc(db, 'products', product.id);
    if (isNew) {
      await setDoc(prodRef, {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(prodRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data();
        const updatePayload: Record<string, unknown> = { ...cleanData };
        if (!cleanData.youtube_url && existingData?.youtube_url !== undefined) {
          updatePayload.youtube_url = deleteField();
        }
        if (!cleanData.youtubeVideoId && existingData?.youtubeVideoId !== undefined) {
          updatePayload.youtubeVideoId = deleteField();
        }
        await updateDoc(prodRef, updatePayload);
      } else {
        await setDoc(prodRef, {
          ...cleanData,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildCleanCategoryPayload(cat: Omit<Category, 'createdAt' | 'updatedAt'>): {
  safeId: string;
  cleanData: Record<string, unknown>;
} {
  const safeId = clampString(cat.id.replace(/[^a-zA-Z0-9_-]/g, ''), 128) || cat.id;
  const validFieldTypes = ['sizes', 'colors', 'brand', 'text', 'number', 'select', 'date'] as const;
  const designVariant =
    cat.designVariant === 'layout_2' || cat.designVariant === 'layout_3'
      ? cat.designVariant
      : 'layout_1';
  const backgroundMode =
    cat.backgroundMode === 'image' || cat.backgroundMode === 'color'
      ? cat.backgroundMode
      : 'preset';
  const safeProductType = VALID_BASE_PRODUCT_TYPES.has(cat.productType)
    ? cat.productType
    : 'general';
  const rawAccent = clampString(cat.accentColor || '#FEB401', 20);
  const safeAccent = rawAccent.length >= 4 ? rawAccent : '#FEB401';
  const rawOpacity = Number(cat.backgroundOpacity ?? 85);
  const safeOpacity = Number.isFinite(rawOpacity)
    ? Math.min(100, Math.max(0, rawOpacity))
    : 85;
  const rawBlur = Number(cat.backgroundBlur ?? 0);
  const safeBlur = Number.isFinite(rawBlur) ? Math.min(24, Math.max(0, rawBlur)) : 0;
  const rawSortOrder = Number(cat.sortOrder ?? 1);
  const safeSortOrder = Number.isFinite(rawSortOrder)
    ? Math.min(10000, Math.max(0, Math.floor(rawSortOrder)))
    : 1;

  const sanitizeFieldSchemaList = (rawList: unknown[]) =>
    rawList
      .slice(0, 25)
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((f, idx) => {
        const rawType = String(f.type || 'text');
        const fType = (validFieldTypes as readonly string[]).includes(rawType)
          ? rawType
          : 'text';
        const safeFieldId =
          clampString(String(f.id || '').replace(/[^a-zA-Z0-9_-]/g, ''), 60) ||
          `field_${idx + 1}`;
        const entry: Record<string, unknown> = {
          id: safeFieldId,
          labelEn: clampString(String(f.labelEn || f.labelAr || safeFieldId), 80) || safeFieldId,
          labelAr: clampString(String(f.labelAr || f.labelEn || safeFieldId), 80) || safeFieldId,
          type: fType,
          required: Boolean(f.required),
          isBuiltIn: Boolean(f.isBuiltIn),
        };
        if (Array.isArray(f.options) && f.options.length > 0) {
          entry.options = f.options
            .slice(0, 30)
            .map((o) => clampString(String(o || ''), 60))
            .filter(Boolean);
        }
        if (typeof f.placeholderEn === 'string' && f.placeholderEn.trim()) {
          entry.placeholderEn = clampString(f.placeholderEn, 100);
        }
        if (typeof f.placeholderAr === 'string' && f.placeholderAr.trim()) {
          entry.placeholderAr = clampString(f.placeholderAr, 100);
        }
        return entry;
      });

  const cleanData: Record<string, unknown> = {
    id: safeId,
    nameEn: clampString(cat.nameEn || cat.nameAr || 'Department', 80) || 'Department',
    nameAr: clampString(cat.nameAr || cat.nameEn || 'قسم', 80) || 'قسم',
    descriptionEn: clampString(cat.descriptionEn || '', 300),
    descriptionAr: clampString(cat.descriptionAr || '', 300),
    iconName: clampString(cat.iconName || 'Package', 50) || 'Package',
    iconUrl: clampString(cat.iconUrl || '', 1000),
    bannerImage: clampString(cat.bannerImage || '', 1000),
    accentColor: safeAccent,
    productType: safeProductType,
    designVariant,
    backgroundMode,
    backgroundPreset: clampString(cat.backgroundPreset || 'gradient_soft', 60),
    backgroundValue: clampString(cat.backgroundValue || '', 1000),
    backgroundOpacity: safeOpacity,
    backgroundBlur: safeBlur,
    heroTitleAr: clampString(cat.heroTitleAr || '', 80),
    heroTitleEn: clampString(cat.heroTitleEn || '', 80),
    heroSubtitleAr: clampString(cat.heroSubtitleAr || '', 200),
    heroSubtitleEn: clampString(cat.heroSubtitleEn || '', 200),
    heroCtaAr: clampString(cat.heroCtaAr || '', 40),
    heroCtaEn: clampString(cat.heroCtaEn || '', 40),
    heroBgColor: clampString(cat.heroBgColor || '', 24),
    heroShowFeatures: cat.heroShowFeatures !== false,
    subcategories: (Array.isArray(cat.subcategories) ? cat.subcategories : [])
      .slice(0, 30)
      .map((s) => clampString(String(s || ''), 60))
      .filter(Boolean),
    sortOrder: safeSortOrder,
    active: Boolean(cat.active),
    showOnHome: Boolean(cat.showOnHome),
    ...(cat.isDemo === true ? { isDemo: true } : {}),
    updatedAt: serverTimestamp(),
  };

  cleanData.heroFeatures = Array.isArray(cat.heroFeatures)
    ? cat.heroFeatures
        .slice(0, 3)
        .filter((feat): feat is CategoryHeroFeature => Boolean(feat && typeof feat === 'object'))
        .map((feat) => ({
          icon: clampString(feat.icon || 'Sparkles', 50) || 'Sparkles',
          labelAr: clampString(feat.labelAr || feat.labelEn || '', 60),
          labelEn: clampString(feat.labelEn || feat.labelAr || '', 60),
          visible: feat.visible !== false,
        }))
    : [];

  if (Array.isArray(cat.fieldSchema)) {
    cleanData.fieldSchema = sanitizeFieldSchemaList(cat.fieldSchema);
  }

  if (cat.subcategoryIcons && typeof cat.subcategoryIcons === 'object') {
    const cleanSubIcons: Record<string, { iconName?: string; iconUrl?: string }> = {};
    const isReservedFirestoreKey = (k: string) => /^__.*__$/.test(k);
    Object.entries(cat.subcategoryIcons)
      .slice(0, 31)
      .forEach(([rawKey, val]) => {
        const trimmed = clampString(rawKey, 60);
        if (!trimmed || !val || typeof val !== 'object') return;
        const key = trimmed === '__all__' ? '_all' : trimmed;
        if (isReservedFirestoreKey(key)) return;
        const entry: { iconName?: string; iconUrl?: string } = {};
        if (typeof val.iconName === 'string' && val.iconName.trim()) {
          entry.iconName = clampString(val.iconName, 50);
        }
        if (typeof val.iconUrl === 'string' && val.iconUrl.trim()) {
          entry.iconUrl = clampString(val.iconUrl, 1000);
        }
        if (entry.iconName || entry.iconUrl) {
          if (trimmed === '__all__' && cleanSubIcons['_all']) return;
          cleanSubIcons[key] = entry;
        }
      });
    cleanData.subcategoryIcons = cleanSubIcons;
  }

  return { safeId, cleanData };
}

export async function saveCategoryAdmin(
  cat: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const { safeId, cleanData } = buildCleanCategoryPayload(cat);
  const path = `categories/${safeId}`;
  try {
    const ALLOWED_CATEGORY_KEYS = new Set([
      'id', 'nameEn', 'nameAr', 'descriptionEn', 'descriptionAr',
      'iconName', 'iconUrl', 'bannerImage', 'accentColor', 'productType',
      'fieldSchema',
      'designVariant', 'backgroundMode', 'backgroundPreset', 'backgroundValue',
      'backgroundOpacity', 'backgroundBlur',
      'heroTitleAr', 'heroTitleEn', 'heroSubtitleAr', 'heroSubtitleEn',
      'heroCtaAr', 'heroCtaEn', 'heroBgColor', 'heroShowFeatures', 'heroFeatures',
      'subcategories', 'subcategoryIcons', 'sortOrder',
      'active', 'showOnHome', 'isDemo', 'createdAt', 'updatedAt',
    ]);

    const catRef = doc(db, 'categories', safeId);
    if (isNew) {
      await setDoc(catRef, {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDocFromServer(catRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as Record<string, unknown>;
        if (!('fieldSchema' in cleanData) && Array.isArray(existingData?.fieldSchema)) {
          const rebuilt = buildCleanCategoryPayload({
            ...cat,
            fieldSchema: existingData.fieldSchema as Category['fieldSchema'],
          });
          if ('fieldSchema' in rebuilt.cleanData) {
            cleanData.fieldSchema = rebuilt.cleanData.fieldSchema;
          }
        }
        const existingCreatedAt = existingData?.createdAt;
        const hasTimestampCreatedAt =
          existingCreatedAt !== null &&
          typeof existingCreatedAt === 'object' &&
          'seconds' in (existingCreatedAt as Record<string, unknown>);
        const hasStrayKeys = Object.keys(existingData || {}).some(
          (k) => !ALLOWED_CATEGORY_KEYS.has(k)
        );
        const hasNullFields = Object.values(existingData || {}).some((v) => v === null);
        const hasInvalidOptionalArrays =
          ('fieldSchema' in existingData && !Array.isArray(existingData.fieldSchema)) ||
          ('heroFeatures' in existingData && !Array.isArray(existingData.heroFeatures));

        const isPermDenied = (err: unknown): boolean => {
          if (!err || typeof err !== 'object') return false;
          const c = 'code' in err ? String((err as { code?: unknown }).code) : '';
          const m = err instanceof Error ? err.message : String((err as { message?: unknown }).message || '');
          return c === 'permission-denied' || m.toLowerCase().includes('permission');
        };

        if (
          hasTimestampCreatedAt &&
          !hasStrayKeys &&
          !hasNullFields &&
          !hasInvalidOptionalArrays &&
          existingData?.id === safeId
        ) {
          try {
            await updateDoc(catRef, cleanData);
          } catch (updateErr) {
            if (!isPermDenied(updateErr)) {
              throw updateErr;
            }
            const cleanWithoutId: Record<string, unknown> = { ...cleanData };
            delete cleanWithoutId.id;
            try {
              await updateDoc(catRef, cleanWithoutId);
            } catch (withoutIdErr) {
              if (!isPermDenied(withoutIdErr)) {
                throw withoutIdErr;
              }
              const pickGroup = (keys: string[]) => {
                const part: Record<string, unknown> = { updatedAt: serverTimestamp() };
                keys.forEach((k) => {
                  if (k in cleanWithoutId) part[k] = cleanWithoutId[k];
                });
                return part;
              };
              await updateDoc(
                catRef,
                pickGroup([
                  'nameEn', 'nameAr', 'descriptionEn', 'descriptionAr',
                  'iconName', 'iconUrl', 'accentColor', 'productType',
                  'subcategories', 'sortOrder', 'active', 'showOnHome', 'fieldSchema',
                ])
              );
              await updateDoc(catRef, pickGroup(['bannerImage']));
              await updateDoc(
                catRef,
                pickGroup([
                  'designVariant', 'backgroundMode', 'backgroundPreset',
                  'backgroundValue', 'backgroundOpacity', 'backgroundBlur',
                ])
              );
              await updateDoc(
                catRef,
                pickGroup([
                  'heroTitleAr', 'heroTitleEn', 'heroSubtitleAr', 'heroSubtitleEn',
                  'heroCtaAr', 'heroCtaEn', 'heroBgColor', 'heroShowFeatures',
                ])
              );
              if ('heroFeatures' in cleanWithoutId) {
                await updateDoc(catRef, pickGroup(['heroFeatures']));
              }
              if ('subcategoryIcons' in cleanWithoutId) {
                await updateDoc(catRef, pickGroup(['subcategoryIcons']));
              }
            }
          }
        } else {
          await setDoc(catRef, {
            ...cleanData,
            createdAt: hasTimestampCreatedAt ? existingCreatedAt : serverTimestamp(),
          });
        }
      } else {
        await setDoc(catRef, {
          ...cleanData,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function diagnoseCategoryWriteFailure(
  categoryId: string,
  attemptedCat?: Omit<Category, 'createdAt' | 'updatedAt'>
): Promise<{
  causeAr: string;
  causeEn: string;
  details: string;
}> {
  const user = auth.currentUser;
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';
  let signInProvider: string | null = null;
  let emailVerifiedClaim = false;
  let emailClaim = '';

  try {
    const tokenRes = await user?.getIdTokenResult();
    if (tokenRes) {
      signInProvider = tokenRes.signInProvider || null;
      const claims = tokenRes.claims as Record<string, unknown>;
      emailVerifiedClaim = claims.email_verified === true;
      emailClaim = typeof claims.email === 'string' ? claims.email : '';
    }
  } catch {
    // ignore
  }

  let adminExists = false;
  let adminRole: string | null = null;
  let adminPerms: unknown = null;
  let adminRawKeys: string[] = [];
  if (user?.uid) {
    try {
      const aSnap = await getDocFromServer(doc(db, 'admins', user.uid));
      if (aSnap.exists()) {
        adminExists = true;
        const aData = aSnap.data() as Record<string, unknown>;
        adminRawKeys = Object.keys(aData);
        adminRole = typeof aData.role === 'string' ? aData.role : null;
        adminPerms = aData.permissions ?? null;
      }
    } catch {
      // ignore
    }
  }

  let catExists = false;
  let catData: Record<string, unknown> | null = null;
  let catFetchErr = '';
  try {
    const cSnap = await getDocFromServer(doc(db, 'categories', categoryId));
    if (cSnap.exists()) {
      catExists = true;
      catData = cSnap.data() as Record<string, unknown>;
    }
  } catch (e) {
    catFetchErr = e instanceof Error ? e.message : String(e);
  }

  const ALLOWED_KEYS = new Set([
    'id', 'nameEn', 'nameAr', 'descriptionEn', 'descriptionAr',
    'iconName', 'iconUrl', 'bannerImage', 'accentColor', 'productType',
    'fieldSchema',
    'designVariant', 'backgroundMode', 'backgroundPreset', 'backgroundValue',
    'backgroundOpacity', 'backgroundBlur',
    'heroTitleAr', 'heroTitleEn', 'heroSubtitleAr', 'heroSubtitleEn',
    'heroCtaAr', 'heroCtaEn', 'heroBgColor', 'heroShowFeatures', 'heroFeatures',
    'subcategories', 'subcategoryIcons', 'sortOrder',
    'active', 'showOnHome', 'isDemo', 'createdAt', 'updatedAt',
  ]);

  const catKeys = catData ? Object.keys(catData) : [];
  const strayKeys = catKeys.filter((k) => !ALLOWED_KEYS.has(k));
  const nullKeys = catData
    ? Object.entries(catData)
        .filter(([, v]) => v === null)
        .map(([k]) => k)
    : [];
  const describeFieldKind = (val: unknown): string => {
    if (val === undefined) return 'missing';
    if (val === null) return 'null';
    if (Array.isArray(val)) return `array(${val.length})`;
    return typeof val;
  };
  const rawCreatedAt = catData?.createdAt;
  const createdAtKind =
    rawCreatedAt === undefined
      ? 'missing'
      : rawCreatedAt === null
      ? 'null'
      : typeof rawCreatedAt === 'object' && 'seconds' in (rawCreatedAt as Record<string, unknown>)
      ? 'timestamp'
      : typeof rawCreatedAt;
  const catIdVal = catData?.id;
  const catSortOrder = catData?.sortOrder;
  const catProductType = catData?.productType;
  const fieldSchemaKind = describeFieldKind(catData?.fieldSchema);
  const heroFeaturesKind = describeFieldKind(catData?.heroFeatures);
  const catFieldSchema0 = Array.isArray(catData?.fieldSchema) ? catData?.fieldSchema[0] : undefined;

  const schemaIssues: string[] = [];
  if (catData && 'fieldSchema' in catData && !Array.isArray(catData.fieldSchema)) {
    schemaIssues.push(`server.fieldSchema=${fieldSchemaKind}`);
  }
  if (catData && 'heroFeatures' in catData && !Array.isArray(catData.heroFeatures)) {
    schemaIssues.push(`server.heroFeatures=${heroFeaturesKind}`);
  }

  let cleanKeysSummary = 'none';
  let cleanPayload: Record<string, unknown> | null = null;
  if (attemptedCat) {
    const { cleanData } = buildCleanCategoryPayload(attemptedCat);
    cleanPayload = cleanData;
    cleanKeysSummary = `${Object.keys(cleanData).length}k`;
    const badCleanKeys = Object.keys(cleanData).filter((k) => !ALLOWED_KEYS.has(k));
    if (badCleanKeys.length > 0) schemaIssues.push(`badCleanKeys=${badCleanKeys.join('+')}`);
    const nullCleanKeys = Object.entries(cleanData)
      .filter(([, v]) => v === null || v === undefined)
      .map(([k]) => k);
    if (nullCleanKeys.length > 0) schemaIssues.push(`nullClean=${nullCleanKeys.join('+')}`);
    if (!Number.isInteger(cleanData.sortOrder)) {
      schemaIssues.push(`clean.sortOrder=${String(cleanData.sortOrder)}`);
    }
    if (!attemptedCat.nameEn?.trim()) schemaIssues.push('nameEn empty');
    if (!attemptedCat.nameAr?.trim()) schemaIssues.push('nameAr empty');
    if ((attemptedCat.bannerImage || '').length > 1000) schemaIssues.push('bannerImage>1000');
    if ((attemptedCat.backgroundValue || '').length > 1000) schemaIssues.push('backgroundValue>1000');
    if ((attemptedCat.iconUrl || '').length > 1000) schemaIssues.push('iconUrl>1000');
    if (Array.isArray(attemptedCat.heroFeatures)) {
      if (attemptedCat.heroFeatures.length > 3) schemaIssues.push(`heroFeatures.len=${attemptedCat.heroFeatures.length}`);
      attemptedCat.heroFeatures.forEach((f, idx) => {
        if (!f.icon) schemaIssues.push(`feat[${idx}].icon empty`);
        if ((f.labelAr || '').length > 60) schemaIssues.push(`feat[${idx}].labelAr>60`);
        if ((f.labelEn || '').length > 60) schemaIssues.push(`feat[${idx}].labelEn>60`);
      });
    }
    const checkOpacity = Number(attemptedCat.backgroundOpacity ?? 85);
    if (!Number.isFinite(checkOpacity) || checkOpacity < 0 || checkOpacity > 100) {
      schemaIssues.push(`bgOpacity=${String(attemptedCat.backgroundOpacity)}`);
    }
    const checkBlur = Number(attemptedCat.backgroundBlur ?? 0);
    if (!Number.isFinite(checkBlur) || checkBlur < 0 || checkBlur > 24) {
      schemaIssues.push(`bgBlur=${String(attemptedCat.backgroundBlur)}`);
    }
    const checkSort = Number(attemptedCat.sortOrder ?? 1);
    if (!Number.isFinite(checkSort) || checkSort < 0 || checkSort > 10000) {
      schemaIssues.push(`sortOrder=${String(attemptedCat.sortOrder)}`);
    }
  }

  let probeUpdatedAt = 'skipped';
  const rejectedFields: string[] = [];
  if (catExists && user) {
    const catDocRef = doc(db, 'categories', categoryId);
    try {
      await updateDoc(catDocRef, {
        updatedAt: serverTimestamp(),
      });
      probeUpdatedAt = 'ok';
    } catch (e) {
      const code =
        e && typeof e === 'object' && 'code' in e ? String((e as { code?: unknown }).code) : 'err';
      probeUpdatedAt = `denied(${code})`;
    }

    if (probeUpdatedAt === 'ok' && cleanPayload && catData) {
      const revertKeys = async (keys: string[]) => {
        const revertPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        keys.forEach((k) => {
          revertPatch[k] = k in catData! ? catData![k] : deleteField();
        });
        try {
          await updateDoc(catDocRef, revertPatch);
        } catch {
          // ignore
        }
      };

      const candidateKeys = Object.keys(cleanPayload).filter(
        (k) => k !== 'id' && k !== 'updatedAt'
      );
      const groups: string[][] = [
        candidateKeys.filter((k) =>
          [
            'nameAr', 'nameEn', 'descriptionAr', 'descriptionEn',
            'iconName', 'iconUrl', 'accentColor', 'productType',
            'subcategories', 'sortOrder', 'active', 'showOnHome', 'fieldSchema',
          ].includes(k)
        ),
        candidateKeys.filter((k) => k === 'bannerImage'),
        candidateKeys.filter((k) =>
          [
            'designVariant', 'backgroundMode', 'backgroundPreset',
            'backgroundValue', 'backgroundOpacity', 'backgroundBlur',
          ].includes(k)
        ),
        candidateKeys.filter((k) =>
          [
            'heroTitleAr', 'heroTitleEn', 'heroSubtitleAr', 'heroSubtitleEn',
            'heroCtaAr', 'heroCtaEn', 'heroBgColor', 'heroShowFeatures',
          ].includes(k)
        ),
        candidateKeys.filter((k) => k === 'heroFeatures'),
      ].filter((g) => g.length > 0);

      for (const group of groups) {
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        group.forEach((k) => {
          patch[k] = cleanPayload![k];
        });
        try {
          await updateDoc(catDocRef, patch);
          await revertKeys(group);
        } catch {
          if (group.length === 1) {
            rejectedFields.push(`${group[0]}=${JSON.stringify(cleanPayload![group[0]])?.slice(0, 60)}`);
          } else {
            for (const key of group) {
              try {
                await updateDoc(catDocRef, {
                  [key]: cleanPayload![key],
                  updatedAt: serverTimestamp(),
                });
                await revertKeys([key]);
              } catch {
                rejectedFields.push(`${key}=${JSON.stringify(cleanPayload![key])?.slice(0, 60)}`);
              }
            }
          }
        }
      }
    }
  }

  const isBootstrapped = isBootstrappedAdminEmail(emailClaim) && emailVerifiedClaim;
  const hasPermInDoc =
    adminExists &&
    (adminRole === 'super_admin' ||
      !Array.isArray(adminPerms) ||
      adminPerms.includes('manageCategories') ||
      adminPerms.includes('manageWebsiteSettings'));

  const details = [
    `origin=${origin}`,
    `uid=${user?.uid || 'none'}`,
    `provider=${signInProvider || 'none'}`,
    `email=${emailClaim || 'none'}`,
    `emailVerified=${String(emailVerifiedClaim)}`,
    `adminDoc=${adminExists}(role=${adminRole || 'none'},keys=${adminRawKeys.join('+')},perms=${Array.isArray(adminPerms) ? adminPerms.join('+') : String(adminPerms)})`,
    `catId=${categoryId}`,
    `catExists=${catExists}`,
    `catIdField=${String(catIdVal)}`,
    `createdAt=${createdAtKind}`,
    `sortOrder=${String(catSortOrder)}(${typeof catSortOrder})`,
    `productType=${String(catProductType)}`,
    `serverKeys=${catKeys.join('+') || 'none'}`,
    `strayKeys=${strayKeys.join('+') || 'none'}`,
    `nullKeys=${nullKeys.join('+') || 'none'}`,
    `fieldSchema=${fieldSchemaKind}`,
    `heroFeatures=${heroFeaturesKind}`,
    `fieldSchema0=${catFieldSchema0 ? JSON.stringify(catFieldSchema0) : 'none'}`,
    `clean=${cleanKeysSummary}`,
    `probeUpdatedAt=${probeUpdatedAt}`,
    `rejectedFields=${rejectedFields.join(' | ') || 'none'}`,
    `schemaIssues=${schemaIssues.join('+') || 'none'}`,
    catFetchErr ? `catFetchErr=${catFetchErr}` : '',
    `db=${projectId}/${dbId}`,
  ]
    .filter(Boolean)
    .join(', ');

  if (!user) {
    return {
      causeAr: 'جلسة تسجيل الدخول غير نشطة. سجل الدخول مجدداً.',
      causeEn: 'Not signed in. Please sign in again.',
      details,
    };
  }
  if (user.isAnonymous) {
    return {
      causeAr: 'الحساب الحالي مجهول ولا يملك صلاحيات الإدارة.',
      causeEn: 'Anonymous account cannot modify categories.',
      details,
    };
  }
  if (!isBootstrapped && !hasPermInDoc) {
    return {
      causeAr:
        !emailVerifiedClaim && isBootstrappedAdminEmail(user.email)
          ? 'تم تسجيل الدخول بطريقة لا توثّق البريد الإلكتروني في التوكن. سجّل الدخول عبر Google أو أضف صلاحية manageCategories في وثيقة admins.'
          : 'حسابك الحالي لا يملك صلاحية "إدارة الأقسام" (manageCategories) في وثيقة admins على الخادم.',
      causeEn:
        'Your signed-in account lacks verified bootstrapped admin status or manageCategories permission in admins/{uid}.',
      details,
    };
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(categoryId)) {
    return {
      causeAr: `معرّف القسم (${categoryId}) يحتوي على رموز غير مسموح بها في القواعد.`,
      causeEn: `Category ID "${categoryId}" contains invalid characters.`,
      details,
    };
  }
  return {
    causeAr: `تم رفض الكتابة على قاعدة البيانات "${dbId}". اضغط "نسخ التفاصيل" وأرسلها في المحادثة.`,
    causeEn: `Write to "${dbId}" was denied. Click "Copy details" and share them.`,
    details,
  };
}

export async function deleteCategoryAdmin(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCountryAdmin(
  country: Omit<CountrySetting, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `countries/${country.id}`;
  try {
    const parsedLat = Number(country.centerLat);
    const parsedLng = Number(country.centerLng);
    const parsedRadius = Number(country.deliveryRadiusKm);
    const rawDial = clampString(country.dialCode, 10);
    const normalizedDial =
      rawDial && rawDial !== '+'
        ? rawDial.startsWith('+')
          ? rawDial
          : `+${rawDial}`
        : DEFAULT_LOCAL_DIAL_CODE;

    const sanitizedZonePolygons: Record<string, { lat: number; lng: number }[]> = {};
    if (country.zonePolygons && typeof country.zonePolygons === 'object') {
      for (const [rawKey, rawPts] of Object.entries(country.zonePolygons)) {
        if (Object.keys(sanitizedZonePolygons).length >= 100) break;
        const key = clampString(rawKey, 80);
        if (!key || !Array.isArray(rawPts)) continue;
        const cleanPts = rawPts
          .slice(0, 300)
          .map((pt) => ({
            lat: Number(pt?.lat),
            lng: Number(pt?.lng),
          }))
          .filter(
            (pt) =>
              Number.isFinite(pt.lat) &&
              Number.isFinite(pt.lng) &&
              pt.lat >= -90 &&
              pt.lat <= 90 &&
              pt.lng >= -180 &&
              pt.lng <= 180
          )
          .map((pt) => ({
            lat: Number(pt.lat.toFixed(6)),
            lng: Number(pt.lng.toFixed(6)),
          }));
        if (cleanPts.length >= 3) {
          sanitizedZonePolygons[key] = cleanPts;
        }
      }
    }

    const cleanData = {
      id: country.id,
      code: clampString(country.code.toUpperCase(), 5),
      nameEn: clampString(country.nameEn, 80),
      nameAr: clampString(country.nameAr, 80),
      flag: clampString(country.flag || '📍', 16) || '📍',
      dialCode: clampString(normalizedDial, 10),
      currencyCode: clampString((country.currencyCode || DEFAULT_CURRENCY_CODE).toUpperCase(), 10),
      currencySymbol: clampString(country.currencySymbol || DEFAULT_CURRENCY_SYMBOL, 16) || DEFAULT_CURRENCY_SYMBOL,
      shippingFee: Math.min(100000, Math.max(0, Number(country.shippingFee) || 0)),
      freeShippingThreshold: Math.min(
        10000000,
        Math.max(0, Number(country.freeShippingThreshold) || 0)
      ),
      minOrderAmount: Math.min(10000000, Math.max(0, Number(country.minOrderAmount) || 0)),
      centerLat: Math.min(90, Math.max(-90, Number.isFinite(parsedLat) ? parsedLat : 30.0444)),
      centerLng: Math.min(180, Math.max(-180, Number.isFinite(parsedLng) ? parsedLng : 31.2357)),
      deliveryRadiusKm:
        Number.isFinite(parsedRadius) && parsedRadius >= 0
          ? Math.min(100000, parsedRadius)
          : 150,
      deliveryZones: (country.deliveryZones || [])
        .slice(0, 100)
        .map((z) => clampString(z, 4000))
        .filter(Boolean),
      zonePolygons: sanitizedZonePolygons,
      allowRegistration: Boolean(country.allowRegistration),
      allowOrders: Boolean(country.allowOrders),
      active: Boolean(country.active),
      sortOrder: Math.min(10000, Math.max(0, Math.floor(Number(country.sortOrder ?? 1)) || 1)),
      updatedAt: serverTimestamp(),
    };
    const countryRef = doc(db, 'countries', country.id);
    if (isNew) {
      await setDoc(countryRef, {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(countryRef);
      if (existingSnap.exists()) {
        await updateDoc(countryRef, cleanData);
      } else {
        await setDoc(countryRef, {
          ...cleanData,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCountryAdmin(countryId: string): Promise<void> {
  const path = `countries/${countryId}`;
  try {
    await deleteDoc(doc(db, 'countries', countryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function migrateLegacyCountriesToGovernoratesAdmin(
  legacyIdsToDelete: string[]
): Promise<void> {
  const { LAUNCH_COUNTRIES } = await import('../data/catalogSeed');
  const batch = writeBatch(db);
  for (const id of legacyIdsToDelete) {
    batch.delete(doc(db, 'countries', id));
  }
  for (const gov of LAUNCH_COUNTRIES) {
    batch.set(doc(db, 'countries', gov.id), {
      ...gov,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'countries');
  }
}

export async function seedDefaultGovernoratesAdmin(): Promise<{ addedCount: number }> {
  const { LAUNCH_COUNTRIES } = await import('../data/catalogSeed');
  try {
    const existingSnap = await getDocs(query(collection(db, 'countries'), limit(100)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const missing = LAUNCH_COUNTRIES.filter((gov) => !existingIds.has(gov.id));
    if (missing.length === 0) {
      return { addedCount: 0 };
    }
    const batch = writeBatch(db);
    for (const gov of missing) {
      batch.set(doc(db, 'countries', gov.id), {
        ...gov,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { addedCount: missing.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'countries');
  }
}

export async function updateOrderStatusAdmin(orderId: string, status: OrderStatus): Promise<void> {
  if (status === 'Cancelled') {
    throw new Error(
      'إلغاء الطلب يجب أن يتم عبر السيرفر (cancelOrderViaWorker) لضمان إرجاع المخزون واستخدام كود الخصم مرة واحدة.'
    );
  }
  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
    try {
      const moSnap = await getDocs(
        query(collection(db, 'merchantOrders'), where('orderId', '==', orderId))
      );
      moSnap.docs.forEach((d) => {
        batch.update(doc(db, 'merchantOrders', d.id), {
          status,
          updatedAt: serverTimestamp(),
        });
      });
    } catch {
      // Ignore if no merchant sub-orders exist
    }
    await batch.commit();
    void notifyOrder(orderId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderAdmin(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', orderId));
    try {
      const moSnap = await getDocs(
        query(collection(db, 'merchantOrders'), where('orderId', '==', orderId))
      );
      moSnap.docs.forEach((d) => {
        batch.delete(doc(db, 'merchantOrders', d.id));
      });
    } catch {
      // Ignore if no merchant sub-orders exist
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteOrdersBatchAdmin(orderIds: string[]): Promise<number> {
  const uniqueIds = Array.from(new Set(orderIds.filter((id) => Boolean(id && id.trim()))));
  if (uniqueIds.length === 0) return 0;

  try {
    const refsToDelete = uniqueIds.map((id) => doc(db, 'orders', id));

    // Fetch linked merchantOrders in parallel batches of 15
    for (let i = 0; i < uniqueIds.length; i += 15) {
      const chunk = uniqueIds.slice(i, i + 15);
      await Promise.all(
        chunk.map(async (orderId) => {
          try {
            const moSnap = await getDocs(
              query(collection(db, 'merchantOrders'), where('orderId', '==', orderId))
            );
            moSnap.docs.forEach((d) => {
              refsToDelete.push(doc(db, 'merchantOrders', d.id));
            });
          } catch {
            // Ignore if no merchant sub-orders exist
          }
        })
      );
    }

    // Commit deletes in safe chunks of 400 (Firestore max is 500 ops/batch)
    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      refsToDelete.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }

    return uniqueIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'orders');
  }
}

export async function saveOfferAdmin(
  offer: Omit<Offer, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `offers/${offer.id}`;
  try {
    const cleanProductIds = (offer.productIds || []).slice(0, 30).filter(Boolean);
    const primaryProd = offer.productId || cleanProductIds[0] || '';
    const cleanData: Record<string, unknown> = {
      id: offer.id,
      title: clampString(offer.title, 120),
      subtitle: clampString(offer.subtitle, 240),
      offerType: offer.offerType || (primaryProd ? 'product' : 'standalone'),
      discountPercent: Math.min(95, Math.max(0, Number(offer.discountPercent))),
      specialPrice: Number(offer.specialPrice || 0),
      productId: clampString(primaryProd, 128),
      productIds: cleanProductIds,
      bannerImage: clampString(offer.bannerImage || '', 1000),
      category: clampString(offer.category || 'All', 60) || 'All',
      startDate: clampString(offer.startDate || '', 40),
      endDate: clampString(offer.endDate || '', 40),
      sortOrder: Math.min(10000, Math.max(0, Math.floor(Number(offer.sortOrder ?? 1)))),
      active: Boolean(offer.active),
      updatedAt: serverTimestamp(),
    };
    const offerRef = doc(db, 'offers', offer.id);
    if (isNew) {
      await setDoc(offerRef, {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(offerRef);
      if (existingSnap.exists()) {
        await updateDoc(offerRef, {
          ...cleanData,
          code: deleteField(),
        });
      } else {
        await setDoc(offerRef, {
          ...cleanData,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteOfferAdmin(offerId: string): Promise<void> {
  const path = `offers/${offerId}`;
  try {
    await deleteDoc(doc(db, 'offers', offerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Promo Codes CRUD (Admin manageOffers only)
// ---------------------------------------------------------------------------

export function normalizePromoCodeValue(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
}

export async function fetchPromoCodesAdmin(): Promise<PromoCode[]> {
  try {
    const q = query(collection(db, 'promoCodes'), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as PromoCode;
        return {
          ...data,
          id: d.id,
          code: normalizePromoCodeValue(data.code || d.id),
          usedCount: Math.max(0, Math.floor(Number(data.usedCount || 0))),
          totalDiscountGiven: Math.max(0, Number(data.totalDiscountGiven || 0)),
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'promoCodes');
  }
}

export async function savePromoCodeAdmin(
  promo: Omit<PromoCode, 'id' | 'usedCount' | 'totalDiscountGiven' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<PromoCode> {
  const normalizedCode = normalizePromoCodeValue(promo.code);
  if (!normalizedCode || normalizedCode.length < 2) {
    throw new Error('كود الخصم يجب أن يتكون من حرفين على الأقل (أحرف إنجليزية وأرقام فقط).');
  }
  const path = `promoCodes/${normalizedCode}`;
  const discountType: PromoDiscountType = promo.discountType === 'fixed' ? 'fixed' : 'percent';
  const rawVal = Number(promo.discountValue || 0);
  const discountValue =
    discountType === 'percent'
      ? Math.min(95, Math.max(1, Math.round(rawVal * 100) / 100))
      : Math.max(0.5, Math.round(rawVal * 100) / 100);

  const cleanBase: Record<string, unknown> = {
    id: normalizedCode,
    code: normalizedCode,
    titleAr: clampString(promo.titleAr || normalizedCode, 120),
    titleEn: clampString(promo.titleEn || normalizedCode, 120),
    descriptionAr: clampString(promo.descriptionAr || '', 240),
    descriptionEn: clampString(promo.descriptionEn || '', 240),
    discountType,
    discountValue,
    maxDiscount: Math.max(0, Math.round(Number(promo.maxDiscount || 0) * 100) / 100),
    minOrderAmount: Math.max(0, Math.round(Number(promo.minOrderAmount || 0) * 100) / 100),
    startDate: clampString(promo.startDate || '', 40),
    endDate: clampString(promo.endDate || '', 40),
    totalUsageLimit: Math.max(0, Math.floor(Number(promo.totalUsageLimit || 0))),
    perUserUsageLimit: Math.max(0, Math.floor(Number(promo.perUserUsageLimit || 0))),
    categoryIds: Array.from(new Set((promo.categoryIds || []).filter(Boolean))).slice(0, 50),
    productIds: Array.from(new Set((promo.productIds || []).filter(Boolean))).slice(0, 100),
    active: Boolean(promo.active),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'promoCodes', normalizedCode);
    if (isNew) {
      await setDoc(ref, {
        ...cleanBase,
        usedCount: 0,
        totalDiscountGiven: 0,
        createdAt: serverTimestamp(),
      });
      return {
        ...(cleanBase as unknown as PromoCode),
        usedCount: 0,
        totalDiscountGiven: 0,
      };
    } else {
      await updateDoc(ref, cleanBase);
      const snap = await getDoc(ref);
      const data = snap.data() as PromoCode | undefined;
      return {
        ...(cleanBase as unknown as PromoCode),
        usedCount: Math.max(0, Math.floor(Number(data?.usedCount || 0))),
        totalDiscountGiven: Math.max(0, Number(data?.totalDiscountGiven || 0)),
      };
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function togglePromoCodeActiveAdmin(promoId: string, active: boolean): Promise<void> {
  const path = `promoCodes/${promoId}`;
  try {
    await updateDoc(doc(db, 'promoCodes', promoId), {
      active: Boolean(active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePromoCodeAdmin(promoId: string): Promise<void> {
  const path = `promoCodes/${promoId}`;
  try {
    await deleteDoc(doc(db, 'promoCodes', promoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function migrateLegacyOfferCodesDirect(): Promise<{
  migrated: number;
  cleanedOffers: number;
  skippedExisting: number;
}> {
  try {
    const snap = await getDocs(query(collection(db, 'offers'), limit(200)));
    let migrated = 0;
    let cleanedOffers = 0;
    let skippedExisting = 0;

    for (const d of snap.docs) {
      const data = d.data() as Offer & { code?: string };
      const hasCodeField = Object.prototype.hasOwnProperty.call(data, 'code');
      const code = normalizePromoCodeValue(data.code || '');

      if (code) {
        const promoRef = doc(db, 'promoCodes', code);
        const existingPromo = await getDoc(promoRef);
        if (!existingPromo.exists()) {
          const discountPct = Math.min(95, Math.max(0, Number(data.discountPercent || 0)));
          if (discountPct > 0) {
            const catIds = data.category && data.category !== 'All' ? [data.category] : [];
            const prodIds = Array.from(
              new Set([
                ...(Array.isArray(data.productIds) ? data.productIds : []),
                ...(data.productId ? [data.productId] : []),
              ])
            ).filter(Boolean);
            await setDoc(promoRef, {
              id: code,
              code,
              titleAr: clampString(data.title || code, 120),
              titleEn: clampString(data.title || code, 120),
              descriptionAr: clampString(`تم نقله من العرض: ${data.title || ''}`, 240),
              descriptionEn: clampString(`Migrated from offer: ${data.title || ''}`, 240),
              discountType: 'percent',
              discountValue: discountPct,
              maxDiscount: 0,
              minOrderAmount: 0,
              startDate: clampString(data.startDate || '', 40),
              endDate: clampString(data.endDate || '', 40),
              totalUsageLimit: 0,
              perUserUsageLimit: 0,
              categoryIds: catIds,
              productIds: prodIds,
              active: Boolean(data.active),
              usedCount: 0,
              totalDiscountGiven: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            migrated += 1;
          }
        } else {
          skippedExisting += 1;
        }
      }

      if (hasCodeField) {
        await updateDoc(doc(db, 'offers', d.id), {
          code: deleteField(),
          updatedAt: serverTimestamp(),
        });
        cleanedOffers += 1;
      }
    }

    return { migrated, cleanedOffers, skippedExisting };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'promoCodes');
  }
}

// ---------------------------------------------------------------------------
// Offer Banners CRUD & Demo Seeding
// ---------------------------------------------------------------------------

function buildCleanBannerPayload(banner: Omit<Banner, 'createdAt' | 'updatedAt'>): {
  safeId: string;
  cleanData: Record<string, unknown>;
} {
  const safeId =
    clampString(banner.id.replace(/[^a-zA-Z0-9_-]/g, ''), 128) || `banner-${Date.now()}`;
  const bannerType = banner.bannerType === 'full_image' ? 'full_image' : 'designed';
  const showText = banner.showText !== false;
  const showCta = banner.showCta !== false;
  const cleanImageUrl = clampString(banner.imageUrl || '', 1000);
  const cleanFullImageUrl = clampString(banner.fullImageUrl || '', 1000);
  const cleanMobileImageUrl = clampString(banner.mobileImageUrl || '', 1000);
  const cleanPosterImageUrl = clampString(banner.posterImageUrl || '', 1000);

  if (bannerType === 'full_image') {
    if (!cleanFullImageUrl) {
      throw new Error('Full banner image is required (upload an image or provide a URL).');
    }
  } else if (!cleanImageUrl) {
    throw new Error('Banner image is required (upload an image or provide a URL).');
  }

  const cleanTitleAr = clampString(banner.titleAr || banner.titleEn || '', 120);
  const cleanTitleEn = clampString(banner.titleEn || banner.titleAr || '', 120);
  if (showText && (!cleanTitleAr || !cleanTitleEn)) {
    throw new Error('Banner title is required.');
  }
  const cleanCtaAr = showCta
    ? clampString(banner.ctaAr || 'تسوق الآن', 60) || 'تسوق الآن'
    : clampString(banner.ctaAr || '', 60);
  const cleanCtaEn = showCta
    ? clampString(banner.ctaEn || 'Shop Now', 60) || 'Shop Now'
    : clampString(banner.ctaEn || '', 60);
  const rawBg = clampString(banner.bgColor || '#FEB401', 24);
  const rawText = clampString(banner.textColor || '#121211', 24);
  const cleanDestType =
    banner.destinationType === 'product' ||
    banner.destinationType === 'offer' ||
    banner.destinationType === 'url'
      ? banner.destinationType
      : 'category';
  const cleanDestValue = clampString(
    banner.destinationValue || (cleanDestType === 'category' ? banner.categoryId || 'all' : 'all'),
    500
  ) || 'all';
  const rawSort = Number(banner.sortOrder ?? 1);
  const cleanSortOrder = Number.isFinite(rawSort)
    ? Math.min(10000, Math.max(0, Math.floor(rawSort)))
    : 1;
  const cleanBannerHeight =
    banner.bannerHeight === 'compact' ||
    banner.bannerHeight === 'tall' ||
    banner.bannerHeight === 'auto'
      ? banner.bannerHeight
      : 'medium';
  const cleanImageFit =
    banner.imageFit === 'cover' ||
    banner.imageFit === 'contain' ||
    banner.imageFit === 'fill'
      ? banner.imageFit
      : bannerType === 'full_image'
      ? 'cover'
      : 'contain';
  const rawScale = Number(banner.imageScale ?? 100);
  const cleanImageScale = Number.isFinite(rawScale)
    ? Math.min(200, Math.max(50, Math.round(rawScale)))
    : 100;
  const rawPosX = Number(banner.imagePosX ?? 50);
  const cleanImagePosX = Number.isFinite(rawPosX)
    ? Math.min(100, Math.max(0, Math.round(rawPosX)))
    : 50;
  const rawPosY = Number(banner.imagePosY ?? 50);
  const cleanImagePosY = Number.isFinite(rawPosY)
    ? Math.min(100, Math.max(0, Math.round(rawPosY)))
    : 50;

  const cleanData: Record<string, unknown> = {
    id: safeId,
    categoryId: clampString(banner.categoryId || 'all', 80) || 'all',
    bannerType,
    imageUrl: cleanImageUrl,
    fullImageUrl: cleanFullImageUrl,
    ...(cleanMobileImageUrl ? { mobileImageUrl: cleanMobileImageUrl } : {}),
    ...(cleanPosterImageUrl ? { posterImageUrl: cleanPosterImageUrl } : {}),
    bannerHeight: cleanBannerHeight,
    imageFit: cleanImageFit,
    imageScale: cleanImageScale,
    imagePosX: cleanImagePosX,
    imagePosY: cleanImagePosY,
    showText,
    showCta,
    badgeAr: clampString(banner.badgeAr || '', 60),
    badgeEn: clampString(banner.badgeEn || '', 60),
    titleAr: cleanTitleAr,
    titleEn: cleanTitleEn,
    subtitleAr: clampString(banner.subtitleAr || '', 200),
    subtitleEn: clampString(banner.subtitleEn || '', 200),
    ctaAr: cleanCtaAr,
    ctaEn: cleanCtaEn,
    bgColor: rawBg.length >= 4 ? rawBg : '#FEB401',
    textColor: rawText.length >= 4 ? rawText : '#121211',
    destinationType: cleanDestType,
    destinationValue: cleanDestValue,
    startDate: clampString(banner.startDate || '', 40),
    endDate: clampString(banner.endDate || '', 40),
    sortOrder: cleanSortOrder,
    active: Boolean(banner.active),
    isDemo: Boolean(banner.isDemo),
    updatedAt: serverTimestamp(),
  };

  return { safeId, cleanData };
}

export async function fetchActiveBanners(): Promise<Banner[]> {
  try {
    const q = query(collection(db, 'banners'), where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Banner), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'banners');
  }
}

export async function fetchAllBannersAdmin(): Promise<Banner[]> {
  try {
    const q = query(collection(db, 'banners'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Banner), id: d.id }))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'banners');
  }
}

export async function saveBannerAdmin(
  banner: Omit<Banner, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<string> {
  const { safeId, cleanData } = buildCleanBannerPayload(banner);
  const path = `banners/${safeId}`;
  try {
    const bannerRef = doc(db, 'banners', safeId);
    if (isNew) {
      await setDoc(bannerRef, {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(bannerRef);
      if (existingSnap.exists()) {
        const hadPoster = Boolean((existingSnap.data() as { posterImageUrl?: string })?.posterImageUrl);
        const updatePayload: Record<string, unknown> =
          hadPoster && !('posterImageUrl' in cleanData)
            ? { ...cleanData, posterImageUrl: '' }
            : cleanData;
        await updateDoc(bannerRef, updatePayload);
      } else {
        await setDoc(bannerRef, {
          ...cleanData,
          createdAt: serverTimestamp(),
        });
      }
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function reorderBannersAdmin(
  updates: Array<{ id: string; sortOrder: number }>
): Promise<void> {
  if (updates.length === 0) return;
  try {
    const batch = writeBatch(db);
    updates.forEach((item) => {
      batch.update(doc(db, 'banners', item.id), {
        sortOrder: Math.min(10000, Math.max(0, Math.floor(item.sortOrder))),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'banners');
  }
}

export async function deleteBannerAdmin(bannerId: string): Promise<void> {
  const path = `banners/${bannerId}`;
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDemoBannersAdmin(
  targetCategories?: Category[]
): Promise<number> {
  const { buildDemoBannersForCategories, LAUNCH_CATEGORIES } = await import('../data/catalogSeed');
  const resolvedCategories = targetCategories ?? LAUNCH_CATEGORIES;
  const demoBanners = buildDemoBannersForCategories(resolvedCategories);
  if (demoBanners.length === 0) return 0;

  const existingCreatedAtMap = new Map<string, unknown>();
  try {
    const existingSnap = await getDocs(query(collection(db, 'banners'), limit(150)));
    existingSnap.docs.forEach((d) => {
      const data = d.data();
      if (data && data.createdAt) {
        existingCreatedAtMap.set(d.id, data.createdAt);
      }
    });
  } catch {
    // Proceed assuming documents do not exist yet
  }

  for (let i = 0; i < demoBanners.length; i += 350) {
    const batch = writeBatch(db);
    for (const banner of demoBanners.slice(i, i + 350)) {
      const { safeId, cleanData } = buildCleanBannerPayload(banner);
      const existingCreatedAt = existingCreatedAtMap.get(safeId);
      batch.set(doc(db, 'banners', safeId), {
        ...cleanData,
        isDemo: true,
        createdAt: existingCreatedAt || serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'banners');
    }
  }
  return demoBanners.length;
}

export async function deleteDemoBannersAdmin(): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, 'banners'), where('isDemo', '==', true)));
    const demoDocs = snap.docs;
    for (let i = 0; i < demoDocs.length; i += 350) {
      const batch = writeBatch(db);
      for (const d of demoDocs.slice(i, i + 350)) {
        batch.delete(doc(db, 'banners', d.id));
      }
      await batch.commit();
    }
    return demoDocs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'banners');
  }
}

export async function updateStoreConfigAdmin(config: Omit<StoreConfig, 'updatedAt'>): Promise<void> {
  try {
    let existingBannerLimit: number | undefined;
    let existingBannerSpeed: number | undefined;
    let existingAuthSettings = config.authSettings;
    let existingSplashSettings = config.splashSettings;
    if (
      config.bannerCarouselLimit === undefined ||
      config.bannerAutoSlideSeconds === undefined ||
      config.authSettings === undefined ||
      config.splashSettings === undefined
    ) {
      try {
        const snap = await getDoc(doc(db, 'storeConfig', 'general'));
        if (snap.exists()) {
          const data = snap.data() as StoreConfig;
          existingBannerLimit = data.bannerCarouselLimit;
          existingBannerSpeed = data.bannerAutoSlideSeconds;
          if (existingAuthSettings === undefined) {
            existingAuthSettings = data.authSettings;
          }
          if (existingSplashSettings === undefined) {
            existingSplashSettings = extractSplashSettingsFromConfig(data);
          }
        }
      } catch {
        // use fallback defaults if read fails
      }
    }

    const baseSections =
      config.homeSections && config.homeSections.length > 0
        ? config.homeSections
        : DEFAULT_HOME_SECTIONS;
    const btnLabelEn =
      clampString(config.categoriesBtnLabelEn ?? 'Safqah Categories', 60) || 'Safqah Categories';
    const btnLabelAr =
      clampString(config.categoriesBtnLabelAr ?? 'أقسام صفقة', 60) || 'أقسام صفقة';
    const btnColor = clampString(config.categoriesBtnColor ?? '#FEB401', 20) || '#FEB401';
    const btnStyle: NonNullable<HomeSectionConfig['buttonStyle']> =
      config.categoriesBtnStyle === 'dark' || config.categoriesBtnStyle === 'soft'
        ? config.categoriesBtnStyle
        : 'accent';

    const defaultLang: NonNullable<HomeSectionConfig['defaultLanguage']> =
      config.defaultLanguage === 'en' ? 'en' : 'ar';
    const allowSwitch =
      typeof config.allowLanguageSwitch === 'boolean' ? config.allowLanguageSwitch : true;

    const validBaseTypes = [
      'shoes',
      'clothing',
      'supermarket',
      'electronics',
      'home',
      'beauty',
      'accessories',
      'general',
    ] as const;

    const cleanProductTypes: ProductTypeDefinition[] = (
      Array.isArray(config.productTypes) && config.productTypes.length > 0
        ? config.productTypes
        : DEFAULT_PRODUCT_TYPES
    )
      .slice(0, 30)
      .map((pt) => {
        const base = validBaseTypes.includes(pt.baseType) ? pt.baseType : 'general';
        return {
          id: clampString(pt.id, 60) || `type-${Date.now()}`,
          baseType: base,
          nameEn: clampString(pt.nameEn, 60) || base,
          nameAr: clampString(pt.nameAr, 60) || pt.nameEn || base,
          optionPresets: (pt.optionPresets || [])
            .slice(0, 20)
            .map((o) => clampString(o, 40))
            .filter(Boolean),
          optionLabelEn: clampString(pt.optionLabelEn || '', 40),
          optionLabelAr: clampString(pt.optionLabelAr || '', 40),
          fields: {
            material: Boolean(pt.fields?.material),
            weightVolume: Boolean(pt.fields?.weightVolume),
            expiryDate: Boolean(pt.fields?.expiryDate),
            modelWarranty: Boolean(pt.fields?.modelWarranty),
          },
          active: pt.active !== false,
          isBuiltIn: Boolean(pt.isBuiltIn),
        };
      });

    const filteredSections = baseSections
      .filter((sec) => (sec.id as string) !== 'hero_offers')
      .slice(0, 20);
    const effectiveSections =
      filteredSections.length > 0 ? filteredSections : DEFAULT_HOME_SECTIONS;
    const mergedSections = effectiveSections.map((sec) => {
      if (sec.id === 'categories') {
        return {
          ...sec,
          buttonLabelEn: btnLabelEn,
          buttonLabelAr: btnLabelAr,
          buttonColor: btnColor,
          buttonStyle: btnStyle,
          defaultLanguage: defaultLang,
          allowLanguageSwitch: allowSwitch,
        };
      }
      if (sec.id === 'latest_products') {
        return {
          ...sec,
          productTypes: cleanProductTypes,
        };
      }
      return sec;
    });

    const gridColsMobile = config.gridColsMobile === 3 ? 3 : 2;
    const rawDesktop = Math.floor(Number(config.gridColsDesktop ?? 4));
    const gridColsDesktop = Math.min(6, Math.max(3, rawDesktop)) as 3 | 4 | 5 | 6;
    const defaultProductView = config.defaultProductView === 'grid' ? 'grid' : 'list';

    const rawCommission = Number(config.merchantCommissionPercent);
    const merchantCommissionPercent = Number.isFinite(rawCommission)
      ? Math.min(100, Math.max(0, Math.round(rawCommission * 100) / 100))
      : 10;

    const rawBannerLimit = Number(config.bannerCarouselLimit ?? existingBannerLimit ?? 5);
    const bannerCarouselLimit = Number.isFinite(rawBannerLimit)
      ? Math.min(20, Math.max(1, Math.floor(rawBannerLimit)))
      : 5;

    const rawBannerSpeed = Number(config.bannerAutoSlideSeconds ?? existingBannerSpeed ?? 5);
    const bannerAutoSlideSeconds = Number.isFinite(rawBannerSpeed)
      ? Math.min(30, Math.max(2, Math.floor(rawBannerSpeed)))
      : 5;

    const normalizedDarkLogoUrl =
      config.darkLogoUrl !== undefined
        ? clampString(config.darkLogoUrl, 1000)
        : DEFAULT_DARK_BRAND_LOGO_URL;

    const cleanSocialLinks = { ...(config.socialLinks || {}) } as Record<string, string>;
    delete cleanSocialLinks._darkLogoUrl;

    const payload = {
      shippingFee: Number(config.shippingFee),
      freeShippingThreshold: Number(config.freeShippingThreshold),
      seeded: Boolean(config.seeded),
      demoSeeded: Boolean(config.demoSeeded),
      brandNameEn: clampString(config.brandNameEn ?? 'Safqah', 60),
      brandNameAr: clampString(config.brandNameAr ?? 'صفقة', 60),
      browserTitleEn: clampString(config.browserTitleEn ?? 'Safqah · Multi-Category Store', 120),
      browserTitleAr: clampString(config.browserTitleAr ?? 'صفقة | Safqah - تسوق كل اللي تحتاجه', 120),
      defaultPageTitleEn: clampString(config.defaultPageTitleEn ?? 'Shop Smart Deals', 120),
      defaultPageTitleAr: clampString(config.defaultPageTitleAr ?? 'تسوق أفضل العروض', 120),
      siteDescriptionEn: clampString(config.siteDescriptionEn ?? '', 320),
      siteDescriptionAr: clampString(config.siteDescriptionAr ?? '', 320),
      logoUrl: clampString(config.logoUrl ?? '', 1000),
      darkLogoUrl: normalizedDarkLogoUrl,
      faviconUrl: clampString(config.faviconUrl ?? '', 1000),
      primaryColor: clampString(config.primaryColor || '#FEB401', 24) || '#FEB401',
      contactEmail: clampString(config.contactEmail ?? '', 200),
      contactPhone: clampString(config.contactPhone ?? '', 40),
      contactAddress: clampString(config.contactAddress ?? '', 240),
      socialLinks: cleanSocialLinks,
      homeSections: stripSplashSettingsFromSections(mergedSections),
      defaultCountryCode: clampString(config.defaultCountryCode || 'EG', 10),
      arabicFontName: clampString(config.arabicFontName ?? 'Cairo', 80),
      arabicFontUrl: clampString(config.arabicFontUrl ?? '', 1000),
      englishFontName: clampString(config.englishFontName ?? 'Outfit', 80),
      englishFontUrl: clampString(config.englishFontUrl ?? '', 1000),
      categoriesBtnLabelEn: btnLabelEn,
      categoriesBtnLabelAr: btnLabelAr,
      categoriesBtnColor: btnColor,
      categoriesBtnStyle: btnStyle,
      defaultLanguage: defaultLang,
      allowLanguageSwitch: allowSwitch,
      productTypes: cleanProductTypes,
      defaultProductView,
      gridColsMobile,
      gridColsDesktop,
      paymentMethods: sanitizePaymentMethods(config.paymentMethods),
      merchantCommissionPercent,
      bannerCarouselLimit,
      bannerAutoSlideSeconds,
      ...(existingAuthSettings !== undefined
        ? { authSettings: normalizeAuthSettings(existingAuthSettings) }
        : {}),
      ...(existingSplashSettings !== undefined
        ? { splashSettings: normalizeSplashSettings(existingSplashSettings) }
        : {}),
      updatedAt: serverTimestamp(),
    };

    const cfgRef = doc(db, 'storeConfig', 'general');
    const existingSnap = await getDoc(cfgRef).catch(() => null);
    if (existingSnap && existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      const diffPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      const stableStringify = (v: unknown): string => {
        if (v === undefined) return '__undef__';
        try {
          return JSON.stringify(v, (_k, val) => {
            if (val && typeof val === 'object' && !Array.isArray(val)) {
              return Object.keys(val as Record<string, unknown>)
                .sort()
                .reduce<Record<string, unknown>>((acc, key) => {
                  acc[key] = (val as Record<string, unknown>)[key];
                  return acc;
                }, {});
            }
            return val;
          });
        } catch {
          return String(v);
        }
      };
      for (const [k, v] of Object.entries(payload)) {
        if (k === 'updatedAt') continue;
        if (stableStringify(v) !== stableStringify(existingData[k])) {
          diffPayload[k] = v;
        }
      }
      if (Object.keys(diffPayload).length > 1) {
        await updateDoc(cfgRef, diffPayload);
      }
    } else {
      await setDoc(cfgRef, payload);
    }
    writeCachedStoreConfig({
      ...(config as unknown as Record<string, unknown>),
      ...(existingAuthSettings !== undefined
        ? { authSettings: normalizeAuthSettings(existingAuthSettings) }
        : {}),
      ...(existingSplashSettings !== undefined
        ? { splashSettings: normalizeSplashSettings(existingSplashSettings) }
        : {}),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeConfig/general');
  }
}

export async function patchStoreConfigFieldsAdmin(
  fields: Partial<Omit<StoreConfig, 'updatedAt'>>
): Promise<void> {
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (fields.paymentMethods !== undefined) {
      cleanPatch.paymentMethods = sanitizePaymentMethods(fields.paymentMethods);
    }
    if (fields.authSettings !== undefined) {
      cleanPatch.authSettings = normalizeAuthSettings(fields.authSettings);
    }
    if (fields.splashSettings !== undefined) {
      cleanPatch.splashSettings = normalizeSplashSettings(fields.splashSettings);
    }
    if (fields.merchantCommissionPercent !== undefined) {
      const raw = Number(fields.merchantCommissionPercent);
      cleanPatch.merchantCommissionPercent = Number.isFinite(raw)
        ? Math.min(100, Math.max(0, Math.round(raw * 100) / 100))
        : 10;
    }
    if (fields.bannerCarouselLimit !== undefined) {
      cleanPatch.bannerCarouselLimit = Math.min(20, Math.max(1, Math.floor(Number(fields.bannerCarouselLimit) || 5)));
    }
    if (fields.bannerAutoSlideSeconds !== undefined) {
      cleanPatch.bannerAutoSlideSeconds = Math.min(30, Math.max(2, Math.floor(Number(fields.bannerAutoSlideSeconds) || 5)));
    }
    if (fields.productTypes !== undefined) {
      cleanPatch.productTypes = fields.productTypes;
    }
    if (fields.demoSeeded !== undefined) {
      cleanPatch.demoSeeded = Boolean(fields.demoSeeded);
    }
    await updateDoc(doc(db, 'storeConfig', 'general'), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'storeConfig/general');
  }
}

function extractSplashSettingsFromConfig(
  cfg?: Partial<StoreConfig> | null
): StoreConfig['splashSettings'] | undefined {
  if (!cfg) return undefined;
  const fromSection = Array.isArray(cfg.homeSections)
    ? cfg.homeSections.find((s) => s && s.splashSettings !== undefined)?.splashSettings
    : undefined;
  if (fromSection !== undefined) return fromSection;
  return cfg.splashSettings;
}

function stripSplashSettingsFromSections(
  sections: HomeSectionConfig[]
): HomeSectionConfig[] {
  return sections.map((sec) => {
    if (!sec || !('splashSettings' in sec)) return sec;
    const { splashSettings: _removed, ...rest } = sec;
    return rest;
  });
}

export async function updateSplashSettingsAdmin(
  splashSettings: NonNullable<StoreConfig['splashSettings']>,
  fallbackConfig: Omit<StoreConfig, 'updatedAt'>
): Promise<void> {
  const clean = normalizeSplashSettings(splashSettings);
  const fallbackSections =
    fallbackConfig.homeSections && fallbackConfig.homeSections.length > 0
      ? fallbackConfig.homeSections
      : DEFAULT_HOME_SECTIONS;
  const hasEmbeddedSplash = fallbackSections.some(
    (sec) => sec && sec.splashSettings !== undefined
  );
  const runTopLevelUpdate = () =>
    updateDoc(
      doc(db, 'storeConfig', 'general'),
      hasEmbeddedSplash
        ? {
            splashSettings: clean,
            homeSections: stripSplashSettingsFromSections(fallbackSections),
            updatedAt: serverTimestamp(),
          }
        : {
            splashSettings: clean,
            updatedAt: serverTimestamp(),
          }
    );

  try {
    await runTopLevelUpdate();
    writeCachedStoreConfig({
      ...(fallbackConfig as unknown as Record<string, unknown>),
      homeSections: stripSplashSettingsFromSections(fallbackSections),
      splashSettings: clean,
    });
  } catch (err) {
    const { code } = extractFirebaseErrorDetails(err);
    if (code === 'not-found' || code === 'firestore/not-found') {
      await updateStoreConfigAdmin({
        ...fallbackConfig,
        splashSettings: clean,
      });
      return;
    }
    handleFirestoreError(err, OperationType.UPDATE, 'storeConfig/general');
  }
}

export async function diagnoseStoreConfigWriteFailure(
  attemptedSplash?: NonNullable<StoreConfig['splashSettings']>
): Promise<{
  causeAr: string;
  causeEn: string;
  details: string;
}> {
  const user = auth.currentUser;
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  let signInProvider: string | null = null;
  let emailVerifiedClaim = false;
  let emailClaim = '';

  try {
    const tokenRes = await user?.getIdTokenResult(true);
    if (tokenRes) {
      signInProvider = tokenRes.signInProvider || null;
      const claims = tokenRes.claims as Record<string, unknown>;
      emailVerifiedClaim = claims.email_verified === true;
      emailClaim = typeof claims.email === 'string' ? claims.email : '';
    }
  } catch {
    // ignore
  }

  let adminExists = false;
  let adminRole: string | null = null;
  let adminPerms: unknown = null;
  if (user?.uid) {
    try {
      const aSnap = await getDocFromServer(doc(db, 'admins', user.uid));
      if (aSnap.exists()) {
        adminExists = true;
        const aData = aSnap.data() as Record<string, unknown>;
        adminRole = typeof aData.role === 'string' ? aData.role : null;
        adminPerms = aData.permissions ?? null;
      }
    } catch {
      // ignore
    }
  }

  const ALLOWED_STORE_CONFIG_KEYS = new Set([
    'shippingFee', 'freeShippingThreshold', 'seeded', 'demoSeeded',
    'brandNameEn', 'brandNameAr',
    'browserTitleEn', 'browserTitleAr',
    'defaultPageTitleEn', 'defaultPageTitleAr',
    'siteDescriptionEn', 'siteDescriptionAr',
    'logoUrl', 'darkLogoUrl', 'faviconUrl', 'primaryColor',
    'contactEmail', 'contactPhone', 'contactAddress',
    'socialLinks', 'homeSections',
    'defaultCountryCode',
    'arabicFontName', 'arabicFontUrl', 'englishFontName', 'englishFontUrl',
    'categoriesBtnLabelEn', 'categoriesBtnLabelAr', 'categoriesBtnColor', 'categoriesBtnStyle',
    'defaultLanguage', 'allowLanguageSwitch', 'productTypes',
    'defaultProductView', 'gridColsMobile', 'gridColsDesktop', 'paymentMethods',
    'merchantCommissionPercent', 'bannerCarouselLimit', 'bannerAutoSlideSeconds',
    'authSettings', 'splashSettings', 'updatedAt',
  ]);
  const REQUIRED_KEYS = ['shippingFee', 'freeShippingThreshold', 'seeded', 'updatedAt'];

  let docExists = false;
  let cfgData: Record<string, unknown> | null = null;
  let fetchErr = '';
  try {
    const snap = await getDocFromServer(doc(db, 'storeConfig', 'general'));
    if (snap.exists()) {
      docExists = true;
      cfgData = snap.data() as Record<string, unknown>;
    }
  } catch (e) {
    fetchErr = e instanceof Error ? e.message : String(e);
  }

  const serverKeys = cfgData ? Object.keys(cfgData) : [];
  const strayKeys = serverKeys.filter((k) => !ALLOWED_STORE_CONFIG_KEYS.has(k));
  const missingRequired = cfgData ? REQUIRED_KEYS.filter((k) => !(k in cfgData)) : [];
  const nullKeys = cfgData
    ? Object.entries(cfgData)
        .filter(([, v]) => v === null)
        .map(([k]) => k)
    : [];

  const fieldIssues: string[] = [];
  if (cfgData) {
    const checkStrLen = (key: string, max: number, min = 0) => {
      if (!(key in cfgData!)) return;
      const v = cfgData![key];
      if (typeof v !== 'string') fieldIssues.push(`${key}:${typeof v}`);
      else if (v.length < min || v.length > max) fieldIssues.push(`${key}:len=${v.length}`);
    };
    const checkIntRange = (key: string, min: number, max: number) => {
      if (!(key in cfgData!)) return;
      const v = cfgData![key];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
        fieldIssues.push(`${key}=${String(v)}(${typeof v})`);
      }
    };
    const checkNumRange = (key: string, min: number, max: number) => {
      if (!(key in cfgData!)) return;
      const v = cfgData![key];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
        fieldIssues.push(`${key}=${String(v)}(${typeof v})`);
      }
    };
    checkNumRange('shippingFee', 0, 10000);
    checkNumRange('freeShippingThreshold', 0, 100000);
    checkNumRange('merchantCommissionPercent', 0, 100);
    checkIntRange('gridColsMobile', 2, 3);
    checkIntRange('gridColsDesktop', 3, 6);
    checkIntRange('bannerCarouselLimit', 1, 20);
    checkIntRange('bannerAutoSlideSeconds', 2, 30);
    checkStrLen('logoUrl', 1000);
    checkStrLen('darkLogoUrl', 1000);
    checkStrLen('faviconUrl', 1000);
    checkStrLen('primaryColor', 24, 4);
    checkStrLen('arabicFontUrl', 1000);
    checkStrLen('englishFontUrl', 1000);
    checkStrLen('siteDescriptionEn', 320);
    checkStrLen('siteDescriptionAr', 320);
    if ('seeded' in cfgData && typeof cfgData.seeded !== 'boolean') {
      fieldIssues.push(`seeded:${typeof cfgData.seeded}`);
    }
    if ('socialLinks' in cfgData) {
      const s = cfgData.socialLinks;
      if (!s || typeof s !== 'object' || Array.isArray(s)) {
        fieldIssues.push(`socialLinks:${typeof s}`);
      } else if (Object.keys(s as Record<string, unknown>).length > 10) {
        fieldIssues.push(`socialLinks:keys=${Object.keys(s as Record<string, unknown>).length}`);
      }
    }
    if ('homeSections' in cfgData) {
      if (!Array.isArray(cfgData.homeSections)) fieldIssues.push('homeSections:notArray');
      else if (cfgData.homeSections.length > 20) fieldIssues.push(`homeSections:len=${cfgData.homeSections.length}`);
    }
    if ('productTypes' in cfgData) {
      if (!Array.isArray(cfgData.productTypes)) fieldIssues.push('productTypes:notArray');
      else if (cfgData.productTypes.length > 40) fieldIssues.push(`productTypes:len=${cfgData.productTypes.length}`);
    }
    if ('paymentMethods' in cfgData) {
      if (!Array.isArray(cfgData.paymentMethods)) fieldIssues.push('paymentMethods:notArray');
      else if (cfgData.paymentMethods.length > 20) fieldIssues.push(`paymentMethods:len=${cfgData.paymentMethods.length}`);
    }
    if ('authSettings' in cfgData) {
      const a = cfgData.authSettings;
      if (!a || typeof a !== 'object' || Array.isArray(a)) {
        fieldIssues.push(`authSettings:${typeof a}`);
      } else if (Object.keys(a as Record<string, unknown>).length > 12) {
        fieldIssues.push(`authSettings:keys=${Object.keys(a as Record<string, unknown>).length}`);
      }
    }
    if (
      'categoriesBtnStyle' in cfgData &&
      !['accent', 'dark', 'soft', 'solid', 'glass', 'outline'].includes(String(cfgData.categoriesBtnStyle))
    ) {
      fieldIssues.push(`categoriesBtnStyle=${String(cfgData.categoriesBtnStyle)}`);
    }
    if ('defaultLanguage' in cfgData && !['ar', 'en'].includes(String(cfgData.defaultLanguage))) {
      fieldIssues.push(`defaultLanguage=${String(cfgData.defaultLanguage)}`);
    }
    if (
      'defaultProductView' in cfgData &&
      !['list', 'grid'].includes(String(cfgData.defaultProductView))
    ) {
      fieldIssues.push(`defaultProductView=${String(cfgData.defaultProductView)}`);
    }
  }

  const splashIssues: string[] = [];
  if (attemptedSplash) {
    const clean = normalizeSplashSettings(attemptedSplash);
    const keys = Object.keys(clean);
    if (keys.length > 25) splashIssues.push(`keys=${keys.length}`);
    if ((clean.customHtml || '').length > 20000) splashIssues.push(`customHtml=${clean.customHtml.length}`);
    if ((clean.mediaUrl || '').length > 1000) splashIssues.push(`mediaUrl=${clean.mediaUrl.length}`);
  }

  let probeUpdatedAt = 'skipped';
  if (docExists && user) {
    try {
      await updateDoc(doc(db, 'storeConfig', 'general'), {
        updatedAt: serverTimestamp(),
      });
      probeUpdatedAt = 'ok';
    } catch (e) {
      const { code } = extractFirebaseErrorDetails(e);
      probeUpdatedAt = `denied(${code})`;
    }
  }

  const requiredPerms = [
    'manageWebsiteSettings',
    'manageProducts',
    'managePayments',
    'manageMerchants',
  ];
  const isBootstrapped = isBootstrappedAdminEmail(emailClaim) && emailVerifiedClaim;
  const hasPermInDoc =
    adminExists &&
    (adminRole === 'super_admin' ||
      !Array.isArray(adminPerms) ||
      requiredPerms.some((p) => (adminPerms as unknown[]).includes(p)));

  const details = [
    `db=${projectId}/${dbId}`,
    `uid=${user?.uid || 'none'}`,
    `provider=${signInProvider || 'none'}`,
    `email=${emailClaim || 'none'}`,
    `emailVerified=${String(emailVerifiedClaim)}`,
    `adminDoc=${adminExists}(role=${adminRole || 'none'},perms=${Array.isArray(adminPerms) ? adminPerms.join('+') : String(adminPerms)})`,
    `docExists=${String(docExists)}`,
    `probeUpdatedAt=${probeUpdatedAt}`,
    `missingReq=${missingRequired.join('+') || 'none'}`,
    `strayKeys=${strayKeys.join('+') || 'none'}`,
    `nullKeys=${nullKeys.join('+') || 'none'}`,
    `fieldIssues=${fieldIssues.join(' | ') || 'none'}`,
    `splashIssues=${splashIssues.join(' | ') || 'none'}`,
    `splashCustomLen=${attemptedSplash?.customHtml?.length ?? 0}`,
    `splashMediaLen=${attemptedSplash?.mediaUrl?.length ?? 0}`,
    fetchErr ? `fetchErr=${fetchErr}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  if (!user || user.isAnonymous) {
    return {
      causeAr: 'الحساب الحالي غير مسجّل الدخول أو مجهول ولا يملك صلاحيات الإدارة.',
      causeEn: 'Not signed in with a verified admin account.',
      details,
    };
  }
  if (!isBootstrapped && !hasPermInDoc) {
    return {
      causeAr:
        !emailVerifiedClaim && isBootstrappedAdminEmail(user.email)
          ? 'حساب الأدمن مسجّل الدخول بطريقة لا توثّق البريد الإلكتروني في التوكن (emailVerified=false). سجّل الدخول عبر Google أو أضف صلاحية manageWebsiteSettings في مستند admins.'
          : 'حسابك الحالي لا يملك صلاحية manageWebsiteSettings في مستند admins على الخادم.',
      causeEn:
        'Your current account lacks verified bootstrapped admin status or manageWebsiteSettings permission in admins/{uid}.',
      details,
    };
  }
  if (strayKeys.length > 0 || missingRequired.length > 0 || fieldIssues.length > 0 || nullKeys.length > 0) {
    return {
      causeAr: `مستند storeConfig/general الحالي في قاعدة البيانات يحتوي على حقول غير مطابقة لقواعد Firestore (${[
        ...strayKeys.map((k) => `غريب:${k}`),
        ...missingRequired.map((k) => `ناقص:${k}`),
        ...nullKeys.map((k) => `فارغ:${k}`),
        ...fieldIssues,
      ].join('، ')}).`,
      causeEn: `Existing storeConfig/general doc violates rules: ${details}`,
      details,
    };
  }
  if (probeUpdatedAt === 'ok') {
    return {
      causeAr: `صلاحية الأدمن ومستند الإعدادات سليمان تماماً! السبب الأكيد أن القواعد المنشورة في قاعدة البيانات "${dbId}" ترفض الحقل "splashSettings" نفسه (لم يُضَف 'splashSettings' إلى allowedKeys أو دالة isValidSplashSettings لم تُنشر على هذه القاعدة بالتحديد).`,
      causeEn: `Admin permission and existing doc are valid! The live rules on "${dbId}" specifically rejected the splashSettings field (check allowedKeys & isValidSplashSettings on that exact database).`,
      details,
    };
  }
  return {
    causeAr: `تم رفض حتى تحديث updatedAt وحده على "${dbId}". تأكد من نشر القواعد على نفس قاعدة البيانات، أو انسخ التفاصيل وأرسلها.`,
    causeEn: `Even updating updatedAt alone was denied on "${dbId}". Copy the details below to investigate.`,
    details,
  };
}

// ---------------------------------------------------------------------------
// Notifications, Merchant System & Product Moderation
// ---------------------------------------------------------------------------

export async function createUserNotificationAdmin(params: {
  userId: string;
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  type: UserNotification['type'];
  relatedId?: string;
}): Promise<void> {
  const id = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${params.userId}/notifications/${id}`;
  try {
    await setDoc(doc(db, 'users', params.userId, 'notifications', id), {
      id,
      userId: params.userId,
      titleAr: clampString(params.titleAr, 160),
      titleEn: clampString(params.titleEn, 160),
      messageAr: clampString(params.messageAr, 500),
      messageEn: clampString(params.messageEn, 500),
      type: clampString(params.type, 40),
      ...(params.relatedId ? { relatedId: clampString(params.relatedId, 128) } : {}),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserNotifications(userId: string): Promise<UserNotification[]> {
  try {
    const q = query(
      collection(db, 'users', userId, 'notifications'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as UserNotification), id: d.id }));
  } catch {
    return [];
  }
}

export async function markNotificationRead(userId: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', userId, 'notifications', notifId), { read: true });
  } catch {
    // non-fatal
  }
}

export async function submitMerchantApplication(params: {
  userId: string;
  storeName: string;
  ownerName: string;
  phone: string;
  address: string;
  requestedCategoryIds: string[];
  bio?: string;
  isResubmit?: boolean;
}): Promise<void> {
  const path = `merchantApplications/${params.userId}`;
  try {
    const appRef = doc(db, 'merchantApplications', params.userId);
    const existing = await getDoc(appRef);
    const payload = {
      userId: params.userId,
      storeName: clampString(params.storeName, 100),
      ownerName: clampString(params.ownerName, 100),
      phone: clampString(params.phone, 40),
      address: clampString(params.address, 240),
      requestedCategoryIds: params.requestedCategoryIds.slice(0, 20).filter(Boolean),
      bio: clampString(params.bio || '', 1000),
      status: 'pending' as const,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists() && params.isResubmit) {
      await setDoc(appRef, {
        ...payload,
        createdAt: existing.data().createdAt || serverTimestamp(),
      });
    } else {
      await setDoc(appRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMyMerchantApplication(
  userId: string
): Promise<MerchantApplication | null> {
  try {
    const snap = await getDoc(doc(db, 'merchantApplications', userId));
    return snap.exists() ? (snap.data() as MerchantApplication) : null;
  } catch {
    return null;
  }
}

export async function fetchMyMerchantAccount(userId: string): Promise<MerchantAccount | null> {
  try {
    const snap = await getDoc(doc(db, 'merchants', userId));
    return snap.exists() ? (snap.data() as MerchantAccount) : null;
  } catch {
    return null;
  }
}

export async function fetchAllMerchantApplicationsAdmin(): Promise<MerchantApplication[]> {
  try {
    const snap = await getDocs(query(collection(db, 'merchantApplications'), limit(120)));
    return snap.docs.map((d) => d.data() as MerchantApplication);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'merchantApplications');
  }
}

export async function fetchAllMerchantsAdmin(): Promise<MerchantAccount[]> {
  try {
    const snap = await getDocs(query(collection(db, 'merchants'), limit(120)));
    return snap.docs.map((d) => d.data() as MerchantAccount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'merchants');
  }
}

export async function approveMerchantApplicationAdmin(params: {
  application: MerchantApplication;
  allowedCategoryIds: string[];
  adminUid: string;
}): Promise<void> {
  const { application, allowedCategoryIds, adminUid } = params;
  const uid = application.userId;
  const cleanCats = allowedCategoryIds.slice(0, 30).filter(Boolean);
  try {
    const merchantRef = doc(db, 'merchants', uid);
    const existingMerchant = await getDoc(merchantRef);
    const batch = writeBatch(db);

    if (existingMerchant.exists()) {
      batch.update(merchantRef, {
        storeName: clampString(application.storeName, 100),
        ownerName: clampString(application.ownerName, 100),
        phone: clampString(application.phone, 40),
        address: clampString(application.address, 240),
        bio: clampString(application.bio || '', 1000),
        allowedCategoryIds: cleanCats,
        status: 'active',
        suspendedReason: deleteField(),
        approvedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(merchantRef, {
        userId: uid,
        storeName: clampString(application.storeName, 100),
        ownerName: clampString(application.ownerName, 100),
        phone: clampString(application.phone, 40),
        address: clampString(application.address, 240),
        bio: clampString(application.bio || '', 1000),
        allowedCategoryIds: cleanCats,
        status: 'active',
        approvedBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'merchantApplications', uid), {
      status: 'approved',
      approvedCategoryIds: cleanCats,
      reviewedBy: adminUid,
      rejectionReason: deleteField(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid), {
      isMerchant: true,
      merchantStatus: 'active',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    await createUserNotificationAdmin({
      userId: uid,
      type: 'merchant_approved',
      titleAr: 'تم قبول طلبك كتاجر على صفقة!',
      titleEn: 'Your Safqa merchant application was approved!',
      messageAr: `مرحباً بك في عائلة تجار صفقة (${application.storeName}). يمكنك الآن فتح لوحة التاجر وإضافة منتجاتك.`,
      messageEn: `Welcome to Safqa sellers (${application.storeName}). Open your Merchant Dashboard to add products.`,
      relatedId: uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `merchants/${uid}`);
  }
}

export async function rejectMerchantApplicationAdmin(params: {
  userId: string;
  reason: string;
  adminUid: string;
}): Promise<void> {
  const { userId, reason, adminUid } = params;
  const cleanReason = clampString(reason, 400);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'merchantApplications', userId), {
      status: 'rejected',
      rejectionReason: cleanReason,
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', userId), {
      isMerchant: false,
      merchantStatus: 'revoked',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await createUserNotificationAdmin({
      userId,
      type: 'merchant_rejected',
      titleAr: 'تم رفض طلب الانضمام كتاجر',
      titleEn: 'Merchant application rejected',
      messageAr: `السبب: ${cleanReason}`,
      messageEn: `Reason: ${cleanReason}`,
      relatedId: userId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `merchantApplications/${userId}`);
  }
}

export async function promoteUserToMerchantAdmin(params: {
  targetUser: UserProfile;
  storeName: string;
  allowedCategoryIds: string[];
  adminUid: string;
}): Promise<void> {
  const { targetUser, storeName, allowedCategoryIds, adminUid } = params;
  const uid = targetUser.uid;
  const cleanCats = allowedCategoryIds.slice(0, 30).filter(Boolean);
  try {
    const merchantRef = doc(db, 'merchants', uid);
    const existing = await getDoc(merchantRef);
    const batch = writeBatch(db);
    const baseData = {
      userId: uid,
      storeName: clampString(storeName || `${targetUser.displayName} Store`, 100),
      ownerName: clampString(targetUser.displayName, 100),
      phone: clampString(targetUser.phone || '', 40),
      address: '',
      bio: '',
      allowedCategoryIds: cleanCats,
      status: 'active' as const,
      approvedBy: adminUid,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      batch.update(merchantRef, baseData);
    } else {
      batch.set(merchantRef, { ...baseData, createdAt: serverTimestamp() });
    }
    batch.update(doc(db, 'users', uid), {
      isMerchant: true,
      merchantStatus: 'active',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await createUserNotificationAdmin({
      userId: uid,
      type: 'merchant_approved',
      titleAr: 'تمت ترقيتك إلى حساب تاجر!',
      titleEn: 'Your account has been upgraded to Merchant!',
      messageAr: `يمكنك الآن إدارة متجرك "${baseData.storeName}" وإضافة منتجاتك في الأقسام المسموحة.`,
      messageEn: `You can now manage your store "${baseData.storeName}" and add products in allowed categories.`,
      relatedId: uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `merchants/${uid}`);
  }
}

export async function updateMerchantAccountAdmin(params: {
  userId: string;
  allowedCategoryIds: string[];
  status: MerchantStatus;
  suspendedReason?: string;
}): Promise<void> {
  const { userId, allowedCategoryIds, status, suspendedReason } = params;
  const cleanCats = allowedCategoryIds.slice(0, 30).filter(Boolean);
  const cleanReason = clampString(suspendedReason || '', 400);
  try {
    const merchantUpdate: Record<string, unknown> = {
      allowedCategoryIds: cleanCats,
      status,
      updatedAt: serverTimestamp(),
    };
    if (status === 'active') {
      merchantUpdate.suspendedReason = deleteField();
    } else if (cleanReason) {
      merchantUpdate.suspendedReason = cleanReason;
    }

    await updateDoc(doc(db, 'merchants', userId), merchantUpdate);
    await updateDoc(doc(db, 'users', userId), {
      isMerchant: status === 'active',
      merchantStatus: status,
      updatedAt: serverTimestamp(),
    });

    const prodsSnap = await getDocs(
      query(collection(db, 'products'), where('merchantId', '==', userId))
    );
    const shouldBeMerchantActive = status === 'active';
    for (let i = 0; i < prodsSnap.docs.length; i += 400) {
      const batch = writeBatch(db);
      prodsSnap.docs.slice(i, i + 400).forEach((d) => {
        batch.update(doc(db, 'products', d.id), {
          merchantActive: shouldBeMerchantActive,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    if (status !== 'active') {
      await createUserNotificationAdmin({
        userId,
        type: 'merchant_suspended',
        titleAr: status === 'revoked' ? 'تم إلغاء صلاحية التاجر' : 'تم إيقاف حساب التاجر مؤقتاً',
        titleEn: status === 'revoked' ? 'Merchant access revoked' : 'Merchant account suspended',
        messageAr: cleanReason
          ? `السبب: ${cleanReason}. تم إخفاء منتجاتك من المتجر.`
          : 'تم إخفاء منتجاتك من المتجر. تواصل مع الإدارة لمزيد من التفاصيل.',
        messageEn: cleanReason
          ? `Reason: ${cleanReason}. Your products are hidden from customers.`
          : 'Your products are temporarily hidden from the store.',
        relatedId: userId,
      });
    } else {
      await createUserNotificationAdmin({
        userId,
        type: 'merchant_approved',
        titleAr: 'تم تفعيل حساب التاجر وتحديث الصلاحيات',
        titleEn: 'Merchant account activated',
        messageAr: 'حسابك نشط الآن ومنتجاتك المعتمدة ظاهرة للعملاء.',
        messageEn: 'Your merchant account is active and approved products are visible.',
        relatedId: userId,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `merchants/${userId}`);
  }
}

export async function fetchMerchantProducts(merchantId: string): Promise<Product[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('merchantId', '==', merchantId),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchMerchantOrders(merchantId: string): Promise<MerchantOrder[]> {
  try {
    const q = query(
      collection(db, 'merchantOrders'),
      where('merchantId', '==', merchantId),
      orderBy('createdAt', 'desc'),
      limit(80)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as MerchantOrder), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'merchantOrders');
  }
}

export interface MerchantProductDiagnosticContext {
  userRole?: string;
  merchantStatus?: string;
  allowedCategoryIds?: string[];
  selectedCategoryName?: string;
  selectedSubcategory?: string;
}

export async function saveMerchantProduct(params: {
  product: Omit<Product, 'createdAt' | 'updatedAt'>;
  isNew: boolean;
  existingApproved: boolean;
  diagnosticContext?: MerchantProductDiagnosticContext;
}): Promise<void> {
  const { product, isNew, existingApproved, diagnosticContext } = params;
  const uid = auth.currentUser?.uid || product.merchantId || '';
  const path = `products/${product.id}`;
  let sentPayload: Record<string, unknown> | null = null;

  try {
    const prodRef = doc(db, 'products', product.id);
    if (!isNew && existingApproved) {
      const cleanPayload = buildCleanProductPayload(product);
      const pendingEdit: ProductPendingEdit = {
        name: cleanPayload.name as string,
        subtitle: cleanPayload.subtitle as string,
        description: cleanPayload.description as string,
        category: cleanPayload.category as string,
        categoryId: cleanPayload.categoryId as string,
        subcategory: cleanPayload.subcategory as string,
        brand: cleanPayload.brand as string,
        sku: cleanPayload.sku as string,
        productType: cleanPayload.productType as Product['productType'],
        attributes: cleanPayload.attributes as Product['attributes'],
        price: cleanPayload.price as number,
        compareAtPrice: cleanPayload.compareAtPrice as number,
        stock: cleanPayload.stock as number,
        images: cleanPayload.images as string[],
        colors: cleanPayload.colors as Product['colors'],
        sizes: cleanPayload.sizes as string[],
        youtube_url: (cleanPayload.youtube_url as string) || '',
        youtubeVideoId: (cleanPayload.youtubeVideoId as string) || '',
        submittedAt: new Date().toISOString(),
      };
      sentPayload = {
        privatePendingEditPath: `productPendingEdits/${product.id}`,
        pendingEdit,
        hasPendingEdit: true,
        updatedAt: 'serverTimestamp()',
      };
      const batch = writeBatch(db);
      batch.set(doc(db, 'productPendingEdits', product.id), {
        productId: product.id,
        merchantId: uid,
        pendingEdit,
        updatedAt: serverTimestamp(),
      });
      batch.update(prodRef, {
        hasPendingEdit: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    const baseData = buildCleanProductPayload({
      ...product,
      merchantId: uid,
      isDemo: false,
      merchantActive: true,
      approvalStatus: 'pending',
      active: false,
      status: 'draft',
      featured: false,
      bestSeller: false,
      soldCount: 0,
      hasPendingEdit: false,
      rejectionReason: '',
    });
    delete baseData.rejectionReason;
    delete baseData.pendingEdit;
    delete baseData.rating;
    delete baseData.lastOrderId;

    if (isNew) {
      sentPayload = {
        ...baseData,
        createdAt: 'serverTimestamp()',
        updatedAt: 'serverTimestamp()',
      };
      await setDoc(prodRef, {
        ...baseData,
        soldCount: 0,
        featured: false,
        bestSeller: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      delete baseData.soldCount;
      delete baseData.featured;
      delete baseData.bestSeller;
      sentPayload = {
        ...baseData,
        rejectionReason: 'deleteField()',
        pendingEdit: 'deleteField()',
        updatedAt: 'serverTimestamp()',
      };
      await updateDoc(prodRef, {
        ...baseData,
        ...(!baseData.youtube_url ? { youtube_url: deleteField() } : {}),
        ...(!baseData.youtubeVideoId ? { youtubeVideoId: deleteField() } : {}),
        rejectionReason: deleteField(),
        pendingEdit: deleteField(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    const rawCode =
      error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
        ? (error as { code: string }).code
        : 'unknown';
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error('[MerchantProductSaveError]', {
      code: rawCode,
      message: rawMessage,
      operation: isNew ? 'create' : 'update',
      path,
      isNew,
      existingApproved,
      authUid: auth.currentUser?.uid || null,
      authEmail: auth.currentUser?.email || null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      userRole: diagnosticContext?.userRole || null,
      merchantStatus: diagnosticContext?.merchantStatus || null,
      allowedCategoryIds: diagnosticContext?.allowedCategoryIds || [],
      selectedCategoryId: product.categoryId,
      selectedCategoryName: diagnosticContext?.selectedCategoryName || product.category,
      selectedSubcategory: diagnosticContext?.selectedSubcategory || product.subcategory || '',
      sentPayload,
    });
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export interface MerchantWriteDiagnosisReport {
  projectId: string;
  firestoreDatabaseId: string;
  rulesConsoleUrl: string;
  operation: 'create' | 'update_pending_or_rejected' | 'update_approved_pendingEdit';
  path: string;
  auth: {
    uid: string | null;
    email: string | null;
    isAnonymous: boolean | null;
    signInProvider: string | null;
    hasEmailClaim: boolean;
    hasEmailVerifiedClaim: boolean;
    emailVerifiedClaim: unknown;
  };
  serverMerchantDoc: {
    fetchError?: string;
    exists: boolean;
    status: string | null;
    allowedCategoryIds: unknown;
    categoryIncludedOnServer: boolean;
  };
  serverProductDoc?: {
    fetchError?: string;
    exists: boolean;
    merchantId: string | null;
    approvalStatus: string | null;
    hasId: boolean;
    hasCreatedAt: boolean;
    missingRequiredKeys: string[];
  };
  ruleChecks: string[];
  likelyCauseAr: string;
  likelyCauseEn: string;
}

export async function diagnoseMerchantProductWriteFailure(params: {
  product: Omit<Product, 'createdAt' | 'updatedAt'>;
  isNew: boolean;
  existingApproved: boolean;
}): Promise<MerchantWriteDiagnosisReport> {
  const { product, isNew, existingApproved } = params;
  const uid = auth.currentUser?.uid || null;
  const operation: MerchantWriteDiagnosisReport['operation'] = isNew
    ? 'create'
    : existingApproved
    ? 'update_approved_pendingEdit'
    : 'update_pending_or_rejected';
  const path = `products/${product.id}`;
  const projectId = firebaseConfig.projectId;
  const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const rulesConsoleUrl = `https://console.firebase.google.com/project/${projectId}/firestore/databases/${firestoreDatabaseId}/rules`;

  let signInProvider: string | null = null;
  let hasEmailClaim = false;
  let hasEmailVerifiedClaim = false;
  let emailVerifiedClaim: unknown = null;

  try {
    const tokenRes = await auth.currentUser?.getIdTokenResult();
    if (tokenRes) {
      signInProvider = tokenRes.signInProvider || null;
      const claims = tokenRes.claims as Record<string, unknown>;
      hasEmailClaim = 'email' in claims;
      hasEmailVerifiedClaim = 'email_verified' in claims;
      emailVerifiedClaim = claims.email_verified ?? null;
    }
  } catch {
    // ignore token inspect failure
  }

  let serverMerchantDoc: MerchantWriteDiagnosisReport['serverMerchantDoc'] = {
    exists: false,
    status: null,
    allowedCategoryIds: null,
    categoryIncludedOnServer: false,
  };

  if (uid) {
    try {
      const mSnap = await getDocFromServer(doc(db, 'merchants', uid));
      if (mSnap.exists()) {
        const mData = mSnap.data() as Record<string, unknown>;
        const serverCats = Array.isArray(mData.allowedCategoryIds)
          ? (mData.allowedCategoryIds as unknown[])
          : [];
        serverMerchantDoc = {
          exists: true,
          status: typeof mData.status === 'string' ? mData.status : null,
          allowedCategoryIds: mData.allowedCategoryIds ?? null,
          categoryIncludedOnServer: serverCats.includes(product.categoryId || ''),
        };
      }
    } catch (e) {
      serverMerchantDoc.fetchError = e instanceof Error ? e.message : String(e);
    }
  }

  let serverProductDoc: MerchantWriteDiagnosisReport['serverProductDoc'] | undefined;
  if (!isNew) {
    try {
      const pSnap = await getDocFromServer(doc(db, 'products', product.id));
      if (pSnap.exists()) {
        const pData = pSnap.data() as Record<string, unknown>;
        const requiredKeys = [
          'id', 'name', 'subtitle', 'description', 'category', 'price',
          'stock', 'images', 'colors', 'sizes', 'featured', 'bestSeller',
          'active', 'soldCount', 'createdAt', 'updatedAt',
        ];
        serverProductDoc = {
          exists: true,
          merchantId: typeof pData.merchantId === 'string' ? pData.merchantId : null,
          approvalStatus: typeof pData.approvalStatus === 'string' ? pData.approvalStatus : null,
          hasId: 'id' in pData,
          hasCreatedAt: 'createdAt' in pData,
          missingRequiredKeys: requiredKeys.filter((k) => !(k in pData)),
        };
      } else {
        serverProductDoc = {
          exists: false,
          merchantId: null,
          approvalStatus: null,
          hasId: false,
          hasCreatedAt: false,
          missingRequiredKeys: [],
        };
      }
    } catch (e) {
      serverProductDoc = {
        fetchError: e instanceof Error ? e.message : String(e),
        exists: false,
        merchantId: null,
        approvalStatus: null,
        hasId: false,
        hasCreatedAt: false,
        missingRequiredKeys: [],
      };
    }
  }

  const ruleChecks: string[] = [];
  if (!uid) ruleChecks.push('auth.uid is missing');
  if (auth.currentUser?.isAnonymous) ruleChecks.push('auth user is anonymous');
  if (!hasEmailVerifiedClaim || !hasEmailClaim) {
    ruleChecks.push(
      'auth token lacks email or email_verified claim (old isBootstrappedAdmin rule crashes in CEL)'
    );
  }
  if (!serverMerchantDoc.exists) {
    ruleChecks.push(`merchants/${uid || '?'} does NOT exist on server`);
  } else {
    if (serverMerchantDoc.status !== 'active') {
      ruleChecks.push(`server merchants/${uid}.status is "${serverMerchantDoc.status}" (expected "active")`);
    }
    if (!serverMerchantDoc.categoryIncludedOnServer) {
      ruleChecks.push(
        `categoryId "${product.categoryId}" is NOT in server merchants/${uid}.allowedCategoryIds (${JSON.stringify(serverMerchantDoc.allowedCategoryIds)})`
      );
    }
  }
  if (serverProductDoc && serverProductDoc.exists && serverProductDoc.missingRequiredKeys.length > 0) {
    ruleChecks.push(
      `existing product missing required fields: ${serverProductDoc.missingRequiredKeys.join(', ')}`
    );
  }

  let likelyCauseAr: string;
  let likelyCauseEn: string;
  if (!serverMerchantDoc.exists) {
    likelyCauseAr = `وثيقة التاجر merchants/${uid} غير موجودة على الخادم.`;
    likelyCauseEn = `Server document merchants/${uid} does not exist.`;
  } else if (serverMerchantDoc.status !== 'active') {
    likelyCauseAr = `حالة التاجر على الخادم هي "${serverMerchantDoc.status}" وليست "active".`;
    likelyCauseEn = `Server merchant status is "${serverMerchantDoc.status}", not "active".`;
  } else if (!serverMerchantDoc.categoryIncludedOnServer) {
    likelyCauseAr = `القسم (${product.categoryId}) غير موجود فعلياً داخل allowedCategoryIds على الخادم: ${JSON.stringify(serverMerchantDoc.allowedCategoryIds)}.`;
    likelyCauseEn = `Category "${product.categoryId}" is missing from server allowedCategoryIds.`;
  } else if (serverProductDoc && serverProductDoc.missingRequiredKeys.length > 0) {
    likelyCauseAr = `المنتج القديم ينقصه حقول مطلوبة في القواعد: ${serverProductDoc.missingRequiredKeys.join(', ')}.`;
    likelyCauseEn = `Existing product misses required fields: ${serverProductDoc.missingRequiredKeys.join(', ')}.`;
  } else if (!hasEmailVerifiedClaim || !hasEmailClaim) {
    likelyCauseAr =
      'توكن المصادقة لا يحتوي على email/email_verified (مثل تسجيل الدخول برقم الهاتف)، ما يسبب تعطل دالة isBootstrappedAdmin في قواعد Firestore القديمة. حدّث قواعد Firestore بالنسخة المحصّنة الجديدة.';
    likelyCauseEn =
      'Auth token lacks email/email_verified claim, causing old isBootstrappedAdmin rule to throw in CEL. Publish the updated firestore.rules.';
  } else {
    likelyCauseAr =
      firestoreDatabaseId === '(default)'
        ? `كل بيانات التاجر والقسم (${product.categoryId}) والحقول سليمة 100% على الخادم! هذا يعني أن القواعد المنشورة في قاعدة البيانات "${firestoreDatabaseId}" ليست أحدث نسخة (تأكد من نشر ملف firestore.rules المحدّث في المشروع "${projectId}").`
        : `كل بيانات التاجر والقسم (${product.categoryId}) والحقول سليمة 100% على الخادم! هذا يعني أن القواعد المنشورة في قاعدة البيانات المسمّاة "${firestoreDatabaseId}" ليست أحدث نسخة (تأكد أنك نشرت firestore.rules داخل "${firestoreDatabaseId}" وليس "(default)").`;
    likelyCauseEn =
      firestoreDatabaseId === '(default)'
        ? `All merchant, category (${product.categoryId}), and payload checks passed on the server. Ensure the latest firestore.rules is published to database "${firestoreDatabaseId}" in project "${projectId}".`
        : `All merchant, category (${product.categoryId}), and payload checks passed on the server. Ensure firestore.rules is published to named database "${firestoreDatabaseId}" (not "(default)").`;
  }

  return {
    projectId,
    firestoreDatabaseId,
    rulesConsoleUrl,
    operation,
    path,
    auth: {
      uid,
      email: auth.currentUser?.email || null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      signInProvider,
      hasEmailClaim,
      hasEmailVerifiedClaim,
      emailVerifiedClaim,
    },
    serverMerchantDoc,
    ...(serverProductDoc ? { serverProductDoc } : {}),
    ruleChecks,
    likelyCauseAr,
    likelyCauseEn,
  };
}

export async function fetchMerchantPendingEdits(
  merchantId: string
): Promise<Record<string, ProductPendingEdit>> {
  try {
    const q = query(
      collection(db, 'productPendingEdits'),
      where('merchantId', '==', merchantId),
      limit(150)
    );
    const snap = await getDocs(q);
    const map: Record<string, ProductPendingEdit> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as ProductPendingEditRecord;
      if (data?.pendingEdit) {
        map[data.productId || d.id] = data.pendingEdit;
      }
    });
    return map;
  } catch {
    return {};
  }
}

export async function fetchAllPendingEditsAdmin(): Promise<Record<string, ProductPendingEdit>> {
  try {
    const snap = await getDocs(query(collection(db, 'productPendingEdits'), limit(300)));
    const map: Record<string, ProductPendingEdit> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as ProductPendingEditRecord;
      if (data?.pendingEdit) {
        map[data.productId || d.id] = data.pendingEdit;
      }
    });
    return map;
  } catch {
    return {};
  }
}

export async function migrateLegacyPendingEditsDirect(): Promise<{
  migrated: number;
  cleanedProducts: number;
}> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(500)));
    let migrated = 0;
    let cleanedProducts = 0;

    for (const d of snap.docs) {
      const data = d.data() as Product;
      if (!Object.prototype.hasOwnProperty.call(data, 'pendingEdit')) continue;
      const pe = data.pendingEdit;
      const merchantId = clampString(data.merchantId || '', 128);
      const batch = writeBatch(db);
      if (pe && typeof pe === 'object' && merchantId) {
        batch.set(doc(db, 'productPendingEdits', d.id), {
          productId: d.id,
          merchantId,
          pendingEdit: pe,
          updatedAt: serverTimestamp(),
        });
        migrated += 1;
      }
      batch.update(doc(db, 'products', d.id), {
        hasPendingEdit: Boolean(pe && typeof pe === 'object' && merchantId),
        pendingEdit: deleteField(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      cleanedProducts += 1;
    }

    return { migrated, cleanedProducts };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'productPendingEdits');
  }
}

export async function approveMerchantProductAdmin(
  product: Product,
  externalPendingEdit?: ProductPendingEdit
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    let pe: ProductPendingEdit | undefined = externalPendingEdit || product.pendingEdit;
    let hasPrivateDoc = false;
    if (!pe && product.hasPendingEdit) {
      const peSnap = await getDoc(doc(db, 'productPendingEdits', product.id)).catch(() => null);
      if (peSnap?.exists()) {
        hasPrivateDoc = true;
        const data = peSnap.data() as ProductPendingEditRecord;
        pe = data.pendingEdit;
      }
    } else if (externalPendingEdit) {
      hasPrivateDoc = true;
    }

    const isEdit = Boolean(product.hasPendingEdit && pe);
    const updates: Record<string, unknown> = {
      approvalStatus: 'approved',
      rejectionReason: deleteField(),
      hasPendingEdit: false,
      active: true,
      status: 'published',
      updatedAt: serverTimestamp(),
    };
    if (product.pendingEdit !== undefined) {
      updates.pendingEdit = deleteField();
    }
    if (isEdit && pe) {
      if (pe.name !== undefined) updates.name = clampString(pe.name, 140);
      if (pe.subtitle !== undefined) updates.subtitle = clampString(pe.subtitle, 160);
      if (pe.description !== undefined) updates.description = clampString(pe.description, 3000);
      if (pe.category !== undefined) updates.category = clampString(pe.category, 60);
      if (pe.categoryId !== undefined) updates.categoryId = clampString(pe.categoryId, 128);
      if (pe.subcategory !== undefined) updates.subcategory = clampString(pe.subcategory, 80);
      if (pe.brand !== undefined) updates.brand = clampString(pe.brand, 80);
      if (pe.sku !== undefined) updates.sku = clampString(pe.sku, 64);
      if (pe.productType !== undefined) updates.productType = pe.productType;
      if (pe.attributes !== undefined) updates.attributes = pe.attributes;
      if (pe.price !== undefined) updates.price = Number(pe.price);
      if (pe.compareAtPrice !== undefined) updates.compareAtPrice = Number(pe.compareAtPrice || 0);
      if (pe.stock !== undefined) {
        updates.stock = Math.max(0, Math.floor(Number(pe.stock)));
        updates.availability = updates.stock === 0 ? 'out_of_stock' : 'in_stock';
      }
      if (Array.isArray(pe.images) && pe.images.length > 0) updates.images = pe.images.slice(0, 8);
      if (Array.isArray(pe.colors)) updates.colors = pe.colors.slice(0, 10);
      if (Array.isArray(pe.sizes)) updates.sizes = pe.sizes.slice(0, 20);
      if (pe.youtube_url !== undefined) {
        if (pe.youtube_url && pe.youtubeVideoId) {
          updates.youtube_url = clampString(pe.youtube_url, 500);
          updates.youtubeVideoId = pe.youtubeVideoId;
        } else {
          updates.youtube_url = deleteField();
          updates.youtubeVideoId = deleteField();
        }
      }
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'products', product.id), updates);
    if (hasPrivateDoc || product.hasPendingEdit) {
      batch.delete(doc(db, 'productPendingEdits', product.id));
    }
    await batch.commit();

    if (product.merchantId && product.merchantId !== 'store') {
      await createUserNotificationAdmin({
        userId: product.merchantId,
        type: isEdit ? 'edit_approved' : 'product_approved',
        titleAr: isEdit ? 'تمت الموافقة على تعديل منتجك' : 'تمت الموافقة على منتجك الجديد',
        titleEn: isEdit ? 'Product edit approved' : 'New product approved',
        messageAr: isEdit
          ? `تم نشر التعديلات الجديدة لمنتج "${pe?.name || product.name}".`
          : `تمت الموافقة على منتج "${product.name}" وهو متاح الآن للعملاء.`,
        messageEn: isEdit
          ? `Updates to "${pe?.name || product.name}" are now live.`
          : `"${product.name}" is now live in the store.`,
        relatedId: product.id,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectMerchantProductAdmin(params: {
  product: Product;
  reason: string;
  isPendingEditRejection: boolean;
}): Promise<void> {
  const { product, reason, isPendingEditRejection } = params;
  const cleanReason = clampString(reason, 400);
  const path = `products/${product.id}`;
  try {
    if (isPendingEditRejection) {
      const batch = writeBatch(db);
      batch.update(doc(db, 'products', product.id), {
        hasPendingEdit: false,
        ...(product.pendingEdit !== undefined ? { pendingEdit: deleteField() } : {}),
        rejectionReason: cleanReason,
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'productPendingEdits', product.id));
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'products', product.id), {
        approvalStatus: 'rejected',
        rejectionReason: cleanReason,
        active: false,
        status: 'draft',
        updatedAt: serverTimestamp(),
      });
    }

    if (product.merchantId && product.merchantId !== 'store') {
      await createUserNotificationAdmin({
        userId: product.merchantId,
        type: isPendingEditRejection ? 'edit_rejected' : 'product_rejected',
        titleAr: isPendingEditRejection ? 'تم رفض تعديل المنتج' : 'تم رفض المنتج',
        titleEn: isPendingEditRejection ? 'Product edit rejected' : 'Product rejected',
        messageAr: `المنتج: ${product.name} — السبب: ${cleanReason}`,
        messageEn: `Product: ${product.name} — Reason: ${cleanReason}`,
        relatedId: product.id,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Asset Upload & Resolution (Firestore Assets + Storage fallback)
// ---------------------------------------------------------------------------

const FIRESTORE_ASSET_PREFIX = 'firestore-asset://';
const MAX_CHUNK_CHARS = 500000;
const MAX_CHUNKS = 20;

const resolvedAssetCache = new Map<string, string>();
const resolvedAssetMimeCache = new Map<string, string>();
const pendingAssetReads = new Map<string, Promise<string>>();

function inferAssetMimeType(file: File): string {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.woff2')) return 'font/woff2';
  if (lower.endsWith('.woff')) return 'font/woff';
  if (lower.endsWith('.ttf')) return 'font/ttf';
  if (lower.endsWith('.otf')) return 'font/otf';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.ico')) return 'image/x-icon';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.apng')) return 'image/apng';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  return file.type || 'application/octet-stream';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

async function compressImageFile(
  file: File,
  maxDim = 1280,
  quality = 0.82
): Promise<{ file: File; buffer: ArrayBuffer; mimeType: string }> {
  const mime = inferAssetMimeType(file);
  if (
    !mime.startsWith('image/') ||
    mime === 'image/svg+xml' ||
    mime === 'image/x-icon' ||
    mime === 'image/gif' ||
    mime === 'image/apng'
  ) {
    return { file, buffer: await file.arrayBuffer(), mimeType: mime };
  }
  if (mime === 'image/webp') {
    const rawBuffer = await file.arrayBuffer();
    const { isAnimatedWebpBuffer } = await import('../utils/bannerImage');
    if (isAnimatedWebpBuffer(rawBuffer)) {
      return { file, buffer: rawBuffer, mimeType: mime };
    }
  }
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { file, buffer: await file.arrayBuffer(), mimeType: mime };
    ctx.drawImage(img, 0, 0, width, height);
    const outMime = 'image/webp';
    let blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outMime, quality)
    );
    let finalMime = outMime;
    if (!blob || blob.size === 0) {
      finalMime = 'image/jpeg';
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), finalMime, quality)
      );
    }
    if (!blob) return { file, buffer: await file.arrayBuffer(), mimeType: mime };
    if (blob.size >= file.size && scale === 1) {
      return { file, buffer: await file.arrayBuffer(), mimeType: mime };
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    const ext = finalMime === 'image/jpeg' ? 'jpg' : 'webp';
    const compressedFile = new File([blob], `${baseName}.${ext}`, {
      type: finalMime,
      lastModified: Date.now(),
    });
    return {
      file: compressedFile,
      buffer: await blob.arrayBuffer(),
      mimeType: finalMime,
    };
  } catch {
    return { file, buffer: await file.arrayBuffer(), mimeType: mime };
  }
}

async function saveAssetToFirestore(
  file: File,
  folder: 'branding' | 'fonts' | 'products' | 'categories' | 'offers' | 'banners' | 'receipts' | 'splash',
  onProgress?: (pct: number) => void
): Promise<string> {
  onProgress?.(20);
  const maxDim =
    folder === 'branding'
      ? 600
      : folder === 'banners'
      ? 800
      : folder === 'receipts'
      ? 1100
      : folder === 'categories' || folder === 'offers'
      ? 1280
      : 1000;
  const { buffer, mimeType } =
    folder === 'fonts' || folder === 'banners' || folder === 'splash'
      ? { buffer: await file.arrayBuffer(), mimeType: inferAssetMimeType(file) }
      : await compressImageFile(file, maxDim);

  const base64 = arrayBufferToBase64(buffer);
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += MAX_CHUNK_CHARS) {
    chunks.push(base64.slice(i, i + MAX_CHUNK_CHARS));
  }

  if (chunks.length === 0) {
    throw new Error('Selected file is empty.');
  }
  const maxAllowedChunks = folder === 'receipts' ? 5 : MAX_CHUNKS;
  if (chunks.length > maxAllowedChunks) {
    throw new Error('File is too large. Please select a smaller image.');
  }

  const baseId = `asset-${folder}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cleanFileName = clampString(file.name.replace(/[^a-zA-Z0-9._-]/g, '_'), 120) || 'asset';
  const cleanMime = clampString(mimeType, 80) || 'application/octet-stream';
  const ownerId = auth.currentUser?.uid || '';

  const allowedReceiptMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (folder === 'receipts' && !allowedReceiptMimes.includes(cleanMime)) {
    throw new Error('Receipts must be JPEG, PNG, or WebP images.');
  }

  onProgress?.(45);
  try {
    let receiptQuotaUpdate:
      | { exists: boolean; nextCount: number }
      | null = null;
    if (folder === 'receipts' && ownerId) {
      const qSnap = await getDoc(doc(db, 'userQuotas', ownerId));
      const now = new Date();
      const todayKey = `${now.getUTCFullYear()}-${now.getUTCMonth()}-${now.getUTCDate()}`;
      if (qSnap.exists()) {
        const qData = qSnap.data() as {
          receiptCountToday?: number;
          lastReceiptAt?: { toDate?: () => Date; toMillis?: () => number };
        };
        const lastDate =
          typeof qData.lastReceiptAt?.toDate === 'function'
            ? qData.lastReceiptAt.toDate()
            : null;
        if (lastDate && now.getTime() - lastDate.getTime() < 30_000) {
          throw new Error('Please wait 30 seconds before uploading another receipt.');
        }
        const lastKey = lastDate
          ? `${lastDate.getUTCFullYear()}-${lastDate.getUTCMonth()}-${lastDate.getUTCDate()}`
          : '';
        const nextCount = lastKey === todayKey ? Number(qData.receiptCountToday || 0) + 1 : 1;
        if (nextCount > 10) {
          throw new Error('Daily receipt upload limit (10) reached. Please try again tomorrow.');
        }
        receiptQuotaUpdate = { exists: true, nextCount };
      } else {
        receiptQuotaUpdate = { exists: false, nextCount: 1 };
      }
    }

    for (let start = 0; start < chunks.length; start += 5) {
      const batch = writeBatch(db);
      const end = Math.min(chunks.length, start + 5);
      for (let i = start; i < end; i++) {
        const docId = i === 0 ? baseId : `${baseId}_c${i}`;
        batch.set(doc(db, 'storeAssets', docId), {
          id: docId,
          folder,
          ...(ownerId ? { ownerId } : {}),
          ...(folder === 'receipts' ? { baseAssetId: baseId } : {}),
          fileName: cleanFileName,
          mimeType: cleanMime,
          chunkIndex: i,
          chunkCount: chunks.length,
          data: chunks[i],
          createdAt: serverTimestamp(),
        });
      }
      if (start === 0 && receiptQuotaUpdate && ownerId) {
        const quotaRef = doc(db, 'userQuotas', ownerId);
        if (receiptQuotaUpdate.exists) {
          batch.update(quotaRef, {
            receiptCountToday: receiptQuotaUpdate.nextCount,
            lastReceiptAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(quotaRef, {
            userId: ownerId,
            ticketCountToday: 0,
            receiptCountToday: 1,
            lastReceiptAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      onProgress?.(45 + Math.round((end / chunks.length) * 50));
    }

    const bytes = new Uint8Array(buffer);
    const objectUrl = URL.createObjectURL(new Blob([bytes], { type: cleanMime }));
    const refUrl = `${FIRESTORE_ASSET_PREFIX}${baseId}`;
    resolvedAssetCache.set(refUrl, objectUrl);
    resolvedAssetMimeCache.set(refUrl, cleanMime);
    onProgress?.(100);
    return refUrl;
  } catch (error) {
    const rawCode =
      error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
        ? (error as { code: string }).code
        : 'unknown';
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error('[StoreAssetUploadError]', {
      code: rawCode,
      message: rawMessage,
      folder,
      ownerId: ownerId || null,
      fileName: cleanFileName,
      mimeType: cleanMime,
      chunkCount: chunks.length,
      path: `storeAssets/${baseId}`,
    });
    handleFirestoreError(error, OperationType.CREATE, `storeAssets/${baseId}`);
  }
}

export async function resolveStoreAssetUrl(rawUrl: string | undefined): Promise<string> {
  const url = (rawUrl ?? '').trim();
  if (!url) return '';
  if (!url.startsWith(FIRESTORE_ASSET_PREFIX)) {
    const mapped = rewriteConvertedAssetUrl(url);
    if (mapped.startsWith('/src/assets/') || mapped.startsWith('/assets/')) {
      const base = import.meta.env.BASE_URL || '/';
      const cleanBase = base.endsWith('/') ? base : `${base}/`;
      return `${cleanBase}${mapped.slice(1)}`;
    }
    return mapped;
  }

  const cached = resolvedAssetCache.get(url);
  if (cached) return cached;

  const existingPromise = pendingAssetReads.get(url);
  if (existingPromise) return existingPromise;

  const assetId = url.slice(FIRESTORE_ASSET_PREFIX.length).trim();
  if (!assetId) return '';

  const loader = (async () => {
    try {
      const firstSnap = await getDoc(doc(db, 'storeAssets', assetId));
      if (!firstSnap.exists()) return '';
      const firstData = firstSnap.data() as {
        mimeType?: string;
        chunkCount?: number;
        data?: string;
      };
      const chunkCount = Math.max(1, Number(firstData.chunkCount) || 1);
      const mimeType = firstData.mimeType || 'application/octet-stream';
      const parts: string[] = [firstData.data || ''];

      if (chunkCount > 1) {
        const restSnaps = await Promise.all(
          Array.from({ length: chunkCount - 1 }, (_, idx) =>
            getDoc(doc(db, 'storeAssets', `${assetId}_c${idx + 1}`))
          )
        );
        restSnaps.forEach((s) => {
          if (s.exists()) {
            parts.push((s.data() as { data?: string }).data || '');
          }
        });
      }

      const fullBase64 = parts.join('');
      const binStr = atob(fullBase64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeType });
      const objectUrl = URL.createObjectURL(blob);
      resolvedAssetCache.set(url, objectUrl);
      resolvedAssetMimeCache.set(url, mimeType);
      return objectUrl;
    } catch (err) {
      console.error('Failed to resolve stored asset:', err);
      return '';
    } finally {
      pendingAssetReads.delete(url);
    }
  })();

  pendingAssetReads.set(url, loader);
  return loader;
}

export async function resolveStoreAssetMedia(
  rawUrl: string | undefined
): Promise<{ url: string; mimeType: string }> {
  const url = (rawUrl ?? '').trim();
  if (!url) return { url: '', mimeType: '' };
  const resolved = await resolveStoreAssetUrl(url);
  const cachedMime = resolvedAssetMimeCache.get(url) || '';
  return { url: resolved, mimeType: cachedMime };
}

async function tryUploadToFirebaseStorage(
  file: File,
  storagePath: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const [{ getDownloadURL, ref, uploadBytesResumable }, storage] = await Promise.all([
    import('firebase/storage'),
    getStorageInstance(),
  ]);
  return new Promise((resolve, reject) => {
    let settled = false;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, file);

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new Error('Storage upload timed out'));
      }
    }, 2800);

    task.on(
      'state_changed',
      (snapshot) => {
        if (settled) return;
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress?.(pct);
      },
      (error) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(error);
        }
      },
      async () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function uploadStoreAsset(
  file: File,
  folder: 'branding' | 'fonts' | 'categories' | 'offers' | 'banners' | 'splash',
  onProgress?: (pct: number) => void
): Promise<string> {
  const maxDim = folder === 'branding' ? 600 : folder === 'banners' ? 800 : 1280;
  const preparedFile =
    folder === 'fonts' || folder === 'banners' || folder === 'splash'
      ? file
      : (await compressImageFile(file, maxDim, 0.82)).file;
  const safeName = preparedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  try {
    return await tryUploadToFirebaseStorage(
      preparedFile,
      `${folder}/${Date.now()}_${safeName}`,
      onProgress
    );
  } catch {
    try {
      return await saveAssetToFirestore(preparedFile, folder, onProgress);
    } catch (assetErr) {
      if (folder === 'splash') {
        const { code } = extractFirebaseErrorDetails(assetErr);
        if (code === 'permission-denied' || code === 'firestore/permission-denied') {
          return await saveAssetToFirestore(preparedFile, 'banners', onProgress);
        }
      }
      throw assetErr;
    }
  }
}

export async function uploadBannerImage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{
  url: string;
  width: number;
  height: number;
  wasCropped: boolean;
  preservedOriginal: boolean;
  mediaKind: 'static_image' | 'animated_image' | 'video';
  mimeType: string;
  storedIn: 'storage' | 'firestore';
}> {
  onProgress?.(10);
  const { cropAndCompressBannerImage } = await import('../utils/bannerImage');
  const processed = await cropAndCompressBannerImage(file);
  const safeName = processed.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  let url: string;
  let storedIn: 'storage' | 'firestore' = 'storage';
  try {
    url = await tryUploadToFirebaseStorage(
      processed.file,
      `banners/${Date.now()}_${safeName}`,
      onProgress
    );
  } catch {
    storedIn = 'firestore';
    url = await saveAssetToFirestore(processed.file, 'banners', onProgress);
  }
  return {
    url,
    width: processed.width,
    height: processed.height,
    wasCropped: processed.wasCropped,
    preservedOriginal: processed.preservedOriginal,
    mediaKind: processed.mediaKind,
    mimeType: processed.mimeType,
    storedIn,
  };
}

export async function uploadFullBannerImage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{
  url: string;
  width: number;
  height: number;
  preservedOriginal: boolean;
  mediaKind: 'static_image' | 'animated_image' | 'video';
  mimeType: string;
  storedIn: 'storage' | 'firestore';
}> {
  onProgress?.(10);
  const { compressFullBannerImage } = await import('../utils/bannerImage');
  const processed = await compressFullBannerImage(file);
  const safeName = processed.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  let url: string;
  let storedIn: 'storage' | 'firestore' = 'storage';
  try {
    url = await tryUploadToFirebaseStorage(
      processed.file,
      `banners/${Date.now()}_${safeName}`,
      onProgress
    );
  } catch {
    storedIn = 'firestore';
    url = await saveAssetToFirestore(processed.file, 'banners', onProgress);
  }
  return {
    url,
    width: processed.width,
    height: processed.height,
    preservedOriginal: processed.preservedOriginal,
    mediaKind: processed.mediaKind,
    mimeType: processed.mimeType,
    storedIn,
  };
}

export async function uploadMobileBannerImage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{
  url: string;
  width: number;
  height: number;
  preservedOriginal: boolean;
  mediaKind: 'static_image' | 'animated_image' | 'video';
  mimeType: string;
  storedIn: 'storage' | 'firestore';
}> {
  onProgress?.(10);
  const { compressPortraitBannerImage } = await import('../utils/bannerImage');
  const processed = await compressPortraitBannerImage(file);
  const safeName = processed.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  let url: string;
  let storedIn: 'storage' | 'firestore' = 'storage';
  try {
    url = await tryUploadToFirebaseStorage(
      processed.file,
      `banners/mobile_${Date.now()}_${safeName}`,
      onProgress
    );
  } catch {
    storedIn = 'firestore';
    url = await saveAssetToFirestore(processed.file, 'banners', onProgress);
  }
  return {
    url,
    width: processed.width,
    height: processed.height,
    preservedOriginal: processed.preservedOriginal,
    mediaKind: processed.mediaKind,
    mimeType: processed.mimeType,
    storedIn,
  };
}

export async function uploadBannerPosterImage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ url: string; storedIn: 'storage' | 'firestore' }> {
  onProgress?.(10);
  const compressed = await compressImageFile(file, 1200, 0.84);
  const safeName = compressed.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  try {
    const url = await tryUploadToFirebaseStorage(
      compressed.file,
      `banners/poster_${Date.now()}_${safeName}`,
      onProgress
    );
    return { url, storedIn: 'storage' };
  } catch {
    const url = await saveAssetToFirestore(compressed.file, 'banners', onProgress);
    return { url, storedIn: 'firestore' };
  }
}

export async function uploadReceiptImage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  return await saveAssetToFirestore(file, 'receipts', onProgress);
}

export async function uploadMerchantProductImage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  return await saveAssetToFirestore(file, 'products', onProgress);
}

export async function createSupportTicket(params: {
  userId: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const id = `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `supportTickets/${id}`;
  try {
    const quotaRef = doc(db, 'userQuotas', params.userId);
    const qSnap = await getDoc(quotaRef);
    const now = new Date();
    const todayKey = `${now.getUTCFullYear()}-${now.getUTCMonth()}-${now.getUTCDate()}`;
    let exists = false;
    let nextCount = 1;
    if (qSnap.exists()) {
      exists = true;
      const qData = qSnap.data() as {
        ticketCountToday?: number;
        lastTicketAt?: { toDate?: () => Date };
      };
      const lastDate =
        typeof qData.lastTicketAt?.toDate === 'function' ? qData.lastTicketAt.toDate() : null;
      if (lastDate && now.getTime() - lastDate.getTime() < 60_000) {
        throw new Error('Please wait 60 seconds before sending another support ticket.');
      }
      const lastKey = lastDate
        ? `${lastDate.getUTCFullYear()}-${lastDate.getUTCMonth()}-${lastDate.getUTCDate()}`
        : '';
      nextCount = lastKey === todayKey ? Number(qData.ticketCountToday || 0) + 1 : 1;
      if (nextCount > 5) {
        throw new Error('Daily support ticket limit (5) reached. Please try again tomorrow.');
      }
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'supportTickets', id), {
      id,
      userId: params.userId,
      email: clampString(params.email, 200),
      subject: clampString(params.subject, 150),
      message: clampString(params.message, 2000),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (exists) {
      batch.update(quotaRef, {
        ticketCountToday: nextCount,
        lastTicketAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(quotaRef, {
        userId: params.userId,
        ticketCountToday: 1,
        lastTicketAt: serverTimestamp(),
        receiptCountToday: 0,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('Please ')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchSupportTicketsAdmin(): Promise<SupportTicket[]> {
  try {
    const q = query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SupportTicket);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

export async function uploadProductImage(
  file: File,
  productId: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  try {
    return await tryUploadToFirebaseStorage(
      file,
      `products/${productId}/${Date.now()}_${safeName}`,
      onProgress
    );
  } catch {
    return await saveAssetToFirestore(file, 'products', onProgress);
  }
}

// ---------------------------------------------------------------------------
// Verified Product Reviews & Ratings
// ---------------------------------------------------------------------------

function toTimestampMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null) {
    const maybe = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export async function fetchApprovedProductReviews(productId: string): Promise<ProductReview[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', productId),
      where('status', '==', 'approved'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as ProductReview), id: d.id }))
      .sort((a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchUserProductReviews(userId: string): Promise<ProductReview[]> {
  try {
    const q = query(collection(db, 'reviews'), where('userId', '==', userId), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as ProductReview), id: d.id }))
      .sort((a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchAllReviewsAdmin(): Promise<ProductReview[]> {
  try {
    const q = query(collection(db, 'reviews'), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as ProductReview), id: d.id }))
      .sort((a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function submitProductReview(params: {
  orderId?: string;
  orderNumber?: string;
  productId: string;
  productName?: string;
  productImage?: string;
  merchantId?: string;
  userId: string;
  customerName: string;
  rating: number;
  comment: string;
}): Promise<ProductReview> {
  const effectiveOrderId = params.orderId ? params.orderId.trim() : '';
  if (!effectiveOrderId || effectiveOrderId === 'general') {
    throw new Error('A delivered order containing this product is required to submit a review.');
  }
  const safeProdId = clampString(params.productId.replace(/[^a-zA-Z0-9_-]/g, ''), 90) || 'product';
  const reviewId = `${safeProdId}__${params.userId}`;
  const path = `reviews/${reviewId}`;
  const cleanRating = Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5)));
  const cleanComment = clampString(params.comment, 1000);
  const payload: Record<string, unknown> = {
    id: reviewId,
    productId: params.productId,
    productName: clampString(params.productName || '', 140),
    productImage: clampString(params.productImage || '', 1000),
    merchantId: clampString(params.merchantId || 'store', 128) || 'store',
    orderId: effectiveOrderId,
    orderNumber: clampString(params.orderNumber || '', 32),
    userId: params.userId,
    customerName: clampString(params.customerName || 'Safqa Customer', 120) || 'Safqa Customer',
    rating: cleanRating,
    comment: cleanComment,
    status: 'pending' as ReviewStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reviews', reviewId), payload);
    return {
      ...(payload as unknown as ProductReview),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recalculateProductRatingAdmin(productId: string): Promise<number> {
  try {
    const approvedSnap = await getDocs(
      query(
        collection(db, 'reviews'),
        where('productId', '==', productId),
        where('status', '==', 'approved'),
        limit(250)
      )
    );
    const ratings = approvedSnap.docs
      .map((d) => Number((d.data() as ProductReview).rating))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);
    const avg =
      ratings.length > 0
        ? Math.round((ratings.reduce((acc, r) => acc + r, 0) / ratings.length) * 10) / 10
        : 0;
    const prodRef = doc(db, 'products', productId);
    const prodSnap = await getDoc(prodRef);
    if (prodSnap.exists()) {
      await updateDoc(prodRef, {
        rating: avg,
        updatedAt: serverTimestamp(),
      });
    }
    return avg;
  } catch {
    return 0;
  }
}

export async function moderateReviewAdmin(params: {
  reviewId: string;
  productId: string;
  status: ReviewStatus;
  adminReply?: string;
  adminUid?: string;
}): Promise<void> {
  const path = `reviews/${params.reviewId}`;
  try {
    const updates: Record<string, unknown> = {
      status: params.status,
      updatedAt: serverTimestamp(),
    };
    if (params.adminReply !== undefined) {
      const cleanReply = clampString(params.adminReply, 1000);
      if (cleanReply) {
        updates.adminReply = cleanReply;
        updates.repliedBy = clampString(params.adminUid || 'admin', 128);
        updates.repliedAt = new Date().toISOString();
      } else {
        updates.adminReply = deleteField();
        updates.repliedBy = deleteField();
        updates.repliedAt = deleteField();
      }
    }
    await updateDoc(doc(db, 'reviews', params.reviewId), updates);
    await recalculateProductRatingAdmin(params.productId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewAdmin(reviewId: string, productId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
    await recalculateProductRatingAdmin(productId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* Content Reporting & User Moderation                                        */
/* -------------------------------------------------------------------------- */

export async function createContentReport(params: {
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  targetOwnerId?: string;
  productId?: string;
  reason: ReportReason;
  details?: string;
  reporterId: string;
}): Promise<ContentReport> {
  const reportId = `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `reports/${reportId}`;
  const cleanTargetId = clampString(params.targetId.replace(/[^a-zA-Z0-9_-]/g, ''), 128) || 'unknown';
  const payload: Record<string, unknown> = {
    id: reportId,
    targetType: params.targetType,
    targetId: cleanTargetId,
    targetLabel: clampString(params.targetLabel || cleanTargetId, 140) || cleanTargetId,
    reason: params.reason,
    reporterId: params.reporterId,
    status: 'open' as ReportStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.targetOwnerId && params.targetOwnerId.trim() && params.targetOwnerId !== 'store') {
    payload.targetOwnerId = clampString(params.targetOwnerId.trim(), 128);
  }
  if (params.productId && params.productId.trim()) {
    payload.productId = clampString(params.productId.trim(), 128);
  }
  if (params.details && params.details.trim()) {
    payload.details = clampString(params.details.trim(), 500);
  }

  try {
    await setDoc(doc(db, 'reports', reportId), payload);
    return {
      ...(payload as unknown as ContentReport),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllReportsAdmin(): Promise<ContentReport[]> {
  try {
    const q = query(collection(db, 'reports'), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as ContentReport), id: d.id }))
      .sort((a, b) => toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function updateContentReportStatusAdmin(params: {
  reportId: string;
  status: ReportStatus;
  actionTaken?: string;
  resolvedBy?: string;
}): Promise<void> {
  const path = `reports/${params.reportId}`;
  try {
    const updates: Record<string, unknown> = {
      status: params.status,
      updatedAt: serverTimestamp(),
    };
    if (params.actionTaken) {
      updates.actionTaken = clampString(params.actionTaken, 80);
    }
    if (params.resolvedBy) {
      updates.resolvedBy = clampString(params.resolvedBy, 128);
    }
    await updateDoc(doc(db, 'reports', params.reportId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setUserBlockedAdmin(
  userId: string,
  blocked: boolean,
  reason?: string
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const updates: Record<string, unknown> = {
      blocked,
      updatedAt: serverTimestamp(),
    };
    if (blocked && reason && reason.trim()) {
      updates.blockedReason = clampString(reason.trim(), 400);
    } else if (!blocked) {
      updates.blockedReason = deleteField();
    }
    await updateDoc(doc(db, 'users', userId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* Account Deletion & Data Anonymization                                      */
/* -------------------------------------------------------------------------- */

async function deleteStoragePrefixBestEffort(prefixPath: string): Promise<void> {
  try {
    const [{ deleteObject, listAll, ref }, storage] = await Promise.all([
      import('firebase/storage'),
      getStorageInstance(),
    ]);
    const folderRef = ref(storage, prefixPath);
    const res = await listAll(folderRef);
    await Promise.all([
      ...res.items.map((itemRef) => deleteObject(itemRef).catch(() => {})),
      ...res.prefixes.map((subRef) => deleteStoragePrefixBestEffort(subRef.fullPath)),
    ]);
  } catch {
    // Prefix may not exist or Storage may not be populated for this user
  }
}

export async function deleteAccountData(uid: string): Promise<void> {
  // 0. Block suspended or revoked merchants from deleting their account/merchant records
  try {
    const [mSnap, uSnap, appSnap] = await Promise.all([
      getDoc(doc(db, 'merchants', uid)).catch(() => null),
      getDoc(doc(db, 'users', uid)).catch(() => null),
      getDoc(doc(db, 'merchantApplications', uid)).catch(() => null),
    ]);
    const mStatus = mSnap?.exists() ? String((mSnap.data() as Record<string, unknown>).status || '') : '';
    const uMStatus = uSnap?.exists() ? String((uSnap.data() as Record<string, unknown>).merchantStatus || '') : '';
    const aStatus = appSnap?.exists() ? String((appSnap.data() as Record<string, unknown>).status || '') : '';
    const blocked = new Set(['suspended', 'revoked']);
    if (blocked.has(mStatus) || blocked.has(uMStatus) || blocked.has(aStatus)) {
      throw new Error(
        'لا يمكن حذف حساب التاجر أو طلب الانضمام لأن الحساب موقوف أو ملغي. يرجى التواصل مع إدارة المتجر.'
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('موقوف أو ملغي')) {
      throw err;
    }
  }

  // 1. Delete user subcollections: cartItems, wishlist, notifications
  const subcollections = ['cartItems', 'wishlist', 'notifications'] as const;
  for (const sub of subcollections) {
    try {
      const snap = await getDocs(query(collection(db, 'users', uid, sub), limit(500)));
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
    } catch {
      // continue cleanup even if subcollection is empty/unavailable
    }
  }

  // 2. Delete user support tickets
  try {
    const ticketsSnap = await getDocs(
      query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(250))
    );
    await Promise.all(ticketsSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
  } catch {
    // ignore
  }

  // 3. Delete user reviews (and recalculate affected products best-effort)
  try {
    const reviewsSnap = await getDocs(
      query(collection(db, 'reviews'), where('userId', '==', uid), limit(250))
    );
    await Promise.all(reviewsSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
  } catch {
    // ignore
  }

  // 4. Delete user-uploaded storeAssets (e.g., transfer receipts or merchant images)
  try {
    const assetsSnap = await getDocs(
      query(collection(db, 'storeAssets'), where('ownerId', '==', uid), limit(500))
    );
    await Promise.all(assetsSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
  } catch {
    // ignore
  }

  // 5. Delete Firebase Storage files belonging to this user
  await Promise.all([
    deleteStoragePrefixBestEffort(`users/${uid}`),
    deleteStoragePrefixBestEffort(`receipts/${uid}`),
  ]);

  // 6. Anonymize order records (retain non-PII transaction totals/items for accounting/legal obligations)
  try {
    const ordersSnap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(250))
    );
    await Promise.all(
      ordersSnap.docs.map(async (d) => {
        const data = d.data() as Order;
        const addr = data.shippingAddress;
        const anonymizedAddress: Record<string, unknown> = {
          fullName: 'Deleted User',
          phone: '',
          street: 'Removed',
          city: addr?.city || '',
          country: addr?.country || '',
        };
        if (addr?.countryCode) anonymizedAddress.countryCode = addr.countryCode;
        await updateDoc(d.ref, {
          customerName: 'Deleted User',
          customerEmail: '',
          customerPhone: '',
          shippingAddress: anonymizedAddress,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      })
    );
  } catch {
    // ignore
  }

  // 7. Anonymize merchant order copies linked to this customer
  try {
    const mOrdersSnap = await getDocs(
      query(collection(db, 'merchantOrders'), where('customerId', '==', uid), limit(250))
    );
    await Promise.all(
      mOrdersSnap.docs.map((d) =>
        updateDoc(d.ref, {
          customerName: 'Deleted User',
          customerPhone: '',
          street: 'Removed',
          building: '',
          apartment: '',
          landmark: '',
          lat: deleteField(),
          lng: deleteField(),
          updatedAt: serverTimestamp(),
        }).catch(() => {})
      )
    );
  } catch {
    // ignore
  }

  // 8. Delete merchant application / merchant record if present
  await deleteDoc(doc(db, 'merchantApplications', uid)).catch(() => {});
  await deleteDoc(doc(db, 'merchants', uid)).catch(() => {});

  // 9. Delete main user profile document last
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
