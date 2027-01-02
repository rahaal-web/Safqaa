import { extractBearerToken, verifyFirebaseIdToken } from './auth.ts';
import { createFirestoreClient } from './firestoreRest.ts';
import {
  cancelExpiredAwaitingOrders,
  handleCancelOrder,
  handleCreateOrder,
  handleValidatePromo,
  migrateLegacyOfferCodes,
  migrateLegacyPendingEdits,
  userHasAdminPermission,
} from './orders.ts';
import { CreateOrderRequestBody, Env, WorkerHttpError } from './types.ts';

function resolveAllowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  const allowedList = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (allowedList.includes(origin.replace(/\/+$/, ''))) {
    return origin;
  }
  return null;
}

function buildCorsHeaders(allowedOrigin: string | null): Headers {
  const headers = new Headers();
  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  headers.set('Access-Control-Max-Age', '86400');
  return headers;
}

function jsonResponse(data: unknown, status: number, corsHeaders: Headers): Response {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(data), { status, headers });
}

async function readJsonBody<T>(request: Request): Promise<T> {
  const text = await request.text();
  if (!text) return {} as T;
  if (text.length > 64 * 1024) {
    throw new WorkerHttpError(
      413,
      'payload_too_large',
      'Request body is too large.',
      'حجم الطلب كبير جداً.'
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new WorkerHttpError(
      400,
      'invalid_json',
      'Request body must be valid JSON.',
      'صيغة الطلب غير صالحة.'
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const allowedOrigin = resolveAllowedOrigin(request, env);
    const corsHeaders = buildCorsHeaders(allowedOrigin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (request.method === 'GET' && path === '/health') {
        return jsonResponse({ ok: true, service: 'safqah-orders-worker' }, 200, corsHeaders);
      }

      // Reject cross-origin calls from disallowed origins on authenticated endpoints
      if (request.headers.get('Origin') && !allowedOrigin) {
        return jsonResponse(
          { error: 'Origin not allowed.', errorAr: 'المصدر غير مسموح به.', code: 'cors_forbidden' },
          403,
          corsHeaders
        );
      }

      // Every non-health endpoint requires a valid, non-anonymous Firebase ID token
      const idToken = extractBearerToken(request);
      const verifiedUser = await verifyFirebaseIdToken(idToken, env.FIREBASE_PROJECT_ID);
      const db = createFirestoreClient(env);

      if (request.method === 'POST' && path === '/orders') {
        const body = await readJsonBody<CreateOrderRequestBody>(request);
        const result = await handleCreateOrder(db, verifiedUser, env, body);
        return jsonResponse(result, 201, corsHeaders);
      }

      const cancelMatch = path.match(/^\/orders\/([a-zA-Z0-9_-]+)\/cancel$/);
      if (request.method === 'POST' && cancelMatch) {
        const body = await readJsonBody<{ reason?: string }>(request);
        const result = await handleCancelOrder(db, verifiedUser, env, cancelMatch[1], body.reason);
        return jsonResponse(result, 200, corsHeaders);
      }

      if (request.method === 'POST' && path === '/promo/validate') {
        const body = await readJsonBody<{
          code?: string;
          items?: Array<{ productId?: string; quantity?: number }>;
        }>(request);
        const result = await handleValidatePromo(db, verifiedUser, env, body);
        return jsonResponse(result, 200, corsHeaders);
      }

      if (request.method === 'POST' && path === '/offers/migrate-promo-codes') {
        const result = await migrateLegacyOfferCodes(db, verifiedUser, env);
        return jsonResponse(result, 200, corsHeaders);
      }

      if (request.method === 'POST' && path === '/products/migrate-pending-edits') {
        const result = await migrateLegacyPendingEdits(db, verifiedUser, env);
        return jsonResponse(result, 200, corsHeaders);
      }

      if (request.method === 'POST' && path === '/admin/cleanup-expired') {
        const isAdmin = await userHasAdminPermission(db, verifiedUser, env, ['manageOrders']);
        if (!isAdmin) {
          throw new WorkerHttpError(
            403,
            'forbidden',
            'Requires manageOrders permission.',
            'تحتاج إلى صلاحية إدارة الطلبات.'
          );
        }
        const result = await cancelExpiredAwaitingOrders(db, env);
        return jsonResponse(result, 200, corsHeaders);
      }

      return jsonResponse(
        { error: 'Not found.', errorAr: 'المسار غير موجود.', code: 'not_found' },
        404,
        corsHeaders
      );
    } catch (err) {
      if (err instanceof WorkerHttpError) {
        return jsonResponse(err.toJSON(), err.status, corsHeaders);
      }
      console.error('[SafqahWorkerError]', err instanceof Error ? err.message : String(err));
      return jsonResponse(
        {
          error: 'Internal server error.',
          errorAr: 'حدث خطأ غير متوقع في الخادم.',
          code: 'internal_error',
        },
        500,
        corsHeaders
      );
    }
  },

  async scheduled(
    _controller: { scheduledTime?: number; cron?: string },
    env: Env,
    ctx: { waitUntil(promise: Promise<unknown>): void }
  ): Promise<void> {
    const db = createFirestoreClient(env);
    ctx.waitUntil(
      cancelExpiredAwaitingOrders(db, env).then((summary) => {
        console.log('[SafqahWorkerCron] cleanup summary:', JSON.stringify(summary));
      })
    );
  },
};
