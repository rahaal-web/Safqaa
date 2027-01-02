import { auth } from '../lib/firebase';
import type { Address, Order } from '../types/store';

export interface WorkerOrderItemInput {
  productId: string;
  quantity: number;
  size?: string;
  colorName?: string;
  colorHex?: string;
}

export interface CreateOrderWorkerPayload {
  idempotencyKey?: string;
  items: WorkerOrderItemInput[];
  cartItemIds?: string[];
  shippingAddress: Omit<Address, 'id' | 'label' | 'isDefault'>;
  countryDocId?: string;
  countryCode?: string;
  customerName?: string;
  customerPhone?: string;
  paymentMethodId: string;
  paymentReference?: string;
  paymentReceiptUrl?: string;
  promoCode?: string;
  currencySymbol?: string;
}

export interface PromoValidationResult {
  valid: boolean;
  code: string;
  discountAmount: number;
  discountType?: 'percent' | 'fixed';
  discountValue?: number;
  maxDiscount?: number;
  eligibleSubtotal?: number;
  errorCode?: string;
  messageAr?: string;
  messageEn?: string;
}

export interface CancelOrderWorkerResult {
  orderId: string;
  status: string;
  alreadyCancelled: boolean;
  stockRestored: boolean;
  promoUsageRestored: boolean;
}

export interface MigrateOffersResult {
  migrated: number;
  cleanedOffers: number;
  skippedExisting: number;
}

export interface MigratePendingEditsResult {
  migrated: number;
  cleanedProducts: number;
}

export interface CleanupExpiredOrdersResult {
  scanned: number;
  cancelled: number;
  errors: number;
}

export class WorkerApiError extends Error {
  status: number;
  code: string;
  messageAr?: string;
  messageEn?: string;

  constructor(status: number, code: string, messageEn: string, messageAr?: string) {
    super(messageAr || messageEn || code);
    this.name = 'WorkerApiError';
    this.status = status;
    this.code = code;
    this.messageAr = messageAr;
    this.messageEn = messageEn;
  }
}

export function getOrdersWorkerBaseUrl(): string {
  const raw = (import.meta.env.VITE_ORDERS_WORKER_URL as string | undefined) || '';
  return raw.trim().replace(/\/+$/, '');
}

export function isOrdersWorkerConfigured(): boolean {
  const base = getOrdersWorkerBaseUrl();
  return Boolean(base && /^https?:\/\//i.test(base));
}

async function getIdTokenOrThrow(): Promise<string> {
  const user = auth?.currentUser;
  if (!user || user.isAnonymous) {
    throw new WorkerApiError(
      401,
      'auth_required',
      'Please sign in with a registered account to continue.',
      'يرجى تسجيل الدخول بحساب فعّال للمتابعة.'
    );
  }
  return user.getIdToken();
}

async function workerFetch<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number } = {}
): Promise<T> {
  const baseUrl = getOrdersWorkerBaseUrl();
  if (!baseUrl) {
    throw new WorkerApiError(
      503,
      'worker_not_configured',
      'Orders server is not connected yet. Please deploy the Cloudflare Worker and connect its URL first.',
      'سيرفر الطلبات غير مربوط بعد. يرجى نشر Cloudflare Worker وربط رابطه أولاً ثم إعادة المحاولة.'
    );
  }

  const token = await getIdTokenOrThrow();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 25_000);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || data.ok === false) {
      const code = String(data.code || data.errorCode || `http_${res.status}`);
      const messageEn = String(data.messageEn || data.error || data.message || `Request failed (${res.status}).`);
      const messageAr =
        typeof data.messageAr === 'string'
          ? data.messageAr
          : typeof data.errorAr === 'string'
          ? data.errorAr
          : undefined;
      throw new WorkerApiError(res.status, code, messageEn, messageAr);
    }
    return data as T;
  } catch (err) {
    if (err instanceof WorkerApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new WorkerApiError(
        504,
        'timeout',
        'Order server request timed out. Please check your connection and try again.',
        'انتهت مهلة الاتصال بسيرفر الطلبات. يرجى التحقق من الإنترنت والمحاولة مرة أخرى.'
      );
    }
    throw new WorkerApiError(
      0,
      'network_error',
      'Could not reach the orders server. Please try again.',
      'تعذّر الاتصال بسيرفر الطلبات حالياً. يرجى المحاولة مرة أخرى.'
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function createOrderViaWorker(
  payload: CreateOrderWorkerPayload
): Promise<{ order: Order; deduplicated?: boolean }> {
  return workerFetch<{ order: Order; deduplicated?: boolean }>('/orders', {
    method: 'POST',
    body: payload,
  });
}

export async function cancelOrderViaWorker(
  orderId: string,
  reason?: string
): Promise<CancelOrderWorkerResult> {
  return workerFetch<CancelOrderWorkerResult>(
    `/orders/${encodeURIComponent(orderId)}/cancel`,
    {
      method: 'POST',
      body: reason ? { reason } : {},
    }
  );
}

export async function validatePromoViaWorker(
  code: string,
  items: Array<{ productId: string; quantity: number }>
): Promise<PromoValidationResult> {
  return workerFetch<PromoValidationResult>('/promo/validate', {
    method: 'POST',
    body: { code, items },
  });
}

export async function migrateOfferCodesViaWorker(): Promise<MigrateOffersResult> {
  return workerFetch<MigrateOffersResult>('/offers/migrate-promo-codes', {
    method: 'POST',
    body: {},
  });
}

export async function migratePendingEditsViaWorker(): Promise<MigratePendingEditsResult> {
  return workerFetch<MigratePendingEditsResult>('/products/migrate-pending-edits', {
    method: 'POST',
    body: {},
  });
}

export async function cleanupExpiredOrdersViaWorker(): Promise<CleanupExpiredOrdersResult> {
  return workerFetch<CleanupExpiredOrdersResult>('/admin/cleanup-expired', {
    method: 'POST',
    body: {},
  });
}
