export interface Env {
  FIREBASE_PROJECT_ID: string;
  FIREBASE_DATABASE_ID: string;
  FIREBASE_SERVICE_ACCOUNT_JSON: string;
  ALLOWED_ORIGINS?: string;
  MAX_OPEN_ORDERS?: string;
  MAX_ORDER_ITEMS?: string;
  MAX_ORDERS_PER_HOUR?: string;
  MAX_PROMO_CHECKS_PER_HOUR?: string;
  AWAITING_RECEIPT_TIMEOUT_HOURS?: string;
  BOOTSTRAPPED_ADMIN_EMAILS?: string;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  signInProvider: string;
  raw: Record<string, unknown>;
}

export interface GeoLatLng {
  lat: number;
  lng: number;
}

export interface CountryDoc {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  currencySymbol?: string;
  shippingFee: number;
  freeShippingThreshold: number;
  minOrderAmount: number;
  centerLat: number;
  centerLng: number;
  deliveryRadiusKm: number;
  deliveryZones?: string[];
  zonePolygons?: Record<string, GeoLatLng[]>;
  allowOrders: boolean;
  active: boolean;
}

export interface ProductColor {
  name: string;
  hex: string;
}

export interface ProductDoc {
  id: string;
  name: string;
  images: string[];
  category?: string;
  categoryId?: string;
  price: number;
  stock: number;
  soldCount?: number;
  colors?: ProductColor[];
  sizes?: string[];
  active: boolean;
  approvalStatus?: string;
  merchantId?: string;
  merchantName?: string;
  merchantActive?: boolean;
}

export interface OfferDoc {
  id: string;
  title?: string;
  offerType?: 'product' | 'standalone';
  code?: string;
  discountPercent?: number;
  specialPrice?: number;
  productId?: string;
  productIds?: string[];
  category?: string;
  startDate?: string;
  endDate?: string;
  active: boolean;
}

export interface PromoCodeDoc {
  id: string;
  code: string;
  titleAr?: string;
  titleEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount?: number;
  startDate?: string;
  endDate?: string;
  totalUsageLimit?: number;
  perUserUsageLimit?: number;
  categoryIds?: string[];
  productIds?: string[];
  active: boolean;
  usedCount?: number;
  totalDiscountGiven?: number;
}

export interface CreateOrderItemInput {
  productId: string;
  quantity: number;
  size?: string;
  colorName?: string;
  colorHex?: string;
}

export interface ShippingAddressInput {
  fullName: string;
  phone: string;
  street: string;
  building?: string;
  apartment?: string;
  landmark?: string;
  city: string;
  postalCode?: string;
  country: string;
  countryCode?: string;
  lat: number;
  lng: number;
}

export interface CreateOrderRequestBody {
  items: CreateOrderItemInput[];
  shippingAddress: ShippingAddressInput;
  countryDocId?: string;
  countryCode?: string;
  paymentMethodId: string;
  paymentReference?: string;
  paymentReceiptUrl?: string;
  promoCode?: string;
  customerName?: string;
  customerPhone?: string;
  currencySymbol?: string;
  cartItemIds?: string[];
  idempotencyKey?: string;
}

export interface HttpErrorPayload {
  error: string;
  errorAr: string;
  code: string;
}

export class WorkerHttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errorAr: string;

  constructor(status: number, code: string, messageEn: string, messageAr: string) {
    super(messageEn);
    this.status = status;
    this.code = code;
    this.errorAr = messageAr;
  }

  toJSON(): HttpErrorPayload {
    return {
      error: this.message,
      errorAr: this.errorAr,
      code: this.code,
    };
  }
}

export function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}
