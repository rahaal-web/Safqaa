import { Env, VerifiedFirebaseToken, WorkerHttpError } from './types.ts';

const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DATASTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';

interface JwkCache {
  keys: Map<string, JsonWebKey>;
  expiresAtMs: number;
}

interface AccessTokenCache {
  token: string;
  expiresAtMs: number;
  clientEmail: string;
}

let cachedJwks: JwkCache | null = null;
let cachedAccessToken: AccessTokenCache | null = null;

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function strToBase64Url(str: string): string {
  return bytesToBase64Url(new TextEncoder().encode(str));
}

function parseMaxAgeMs(cacheControl: string | null): number {
  if (!cacheControl) return 3600_000;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600_000;
  const sec = Number(match[1]);
  return Number.isFinite(sec) && sec > 60 ? sec * 1000 : 3600_000;
}

async function getFirebasePublicKeys(fetchImpl: typeof fetch = fetch): Promise<Map<string, JsonWebKey>> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAtMs > now) {
    return cachedJwks.keys;
  }

  const res = await fetchImpl(FIREBASE_JWK_URL);
  if (!res.ok) {
    throw new WorkerHttpError(
      503,
      'auth_keys_unavailable',
      'Unable to fetch Firebase public keys.',
      'تعذر التحقق من مفاتيح المصادقة حالياً.'
    );
  }

  const data = (await res.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
  const keys = new Map<string, JsonWebKey>();
  for (const key of data.keys || []) {
    if (key.kid) {
      keys.set(key.kid, key);
    }
  }

  cachedJwks = {
    keys,
    expiresAtMs: now + parseMaxAgeMs(res.headers.get('cache-control')),
  };
  return keys;
}

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
  options?: {
    fetchImpl?: typeof fetch;
    nowSec?: number;
    keysOverride?: Map<string, JsonWebKey>;
  }
): Promise<VerifiedFirebaseToken> {
  if (!token || typeof token !== 'string') {
    throw new WorkerHttpError(
      401,
      'missing_token',
      'Missing Firebase ID token.',
      'يرجى تسجيل الدخول أولاً.'
    );
  }

  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new WorkerHttpError(
      401,
      'invalid_token_format',
      'Invalid Firebase ID token format.',
      'رمز الدخول غير صالح.'
    );
  }

  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0]))) as {
      alg?: string;
      kid?: string;
    };
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1]))) as Record<
      string,
      unknown
    >;
  } catch {
    throw new WorkerHttpError(
      401,
      'invalid_token_json',
      'Malformed Firebase ID token.',
      'تعذر قراءة رمز الدخول.'
    );
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new WorkerHttpError(
      401,
      'invalid_token_alg',
      'Unsupported token signing algorithm.',
      'توقيع رمز الدخول غير مدعوم.'
    );
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw new WorkerHttpError(
      401,
      'invalid_token_aud',
      'Token audience mismatch.',
      'رمز الدخول لا يخص هذا التطبيق.'
    );
  }
  if (payload.iss !== expectedIss) {
    throw new WorkerHttpError(
      401,
      'invalid_token_iss',
      'Token issuer mismatch.',
      'مصدر رمز الدخول غير موثوق.'
    );
  }

  const exp = Number(payload.exp);
  const iat = Number(payload.iat);
  if (!Number.isFinite(exp) || exp <= nowSec) {
    throw new WorkerHttpError(
      401,
      'token_expired',
      'Firebase ID token has expired.',
      'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.'
    );
  }
  if (!Number.isFinite(iat) || iat > nowSec + 60) {
    throw new WorkerHttpError(
      401,
      'token_iat_invalid',
      'Token issued-at timestamp is invalid.',
      'وقت إصدار رمز الدخول غير صالح.'
    );
  }

  const uid = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  if (!uid || uid.length > 128) {
    throw new WorkerHttpError(
      401,
      'token_sub_invalid',
      'Token subject (uid) is invalid.',
      'معرف المستخدم في رمز الدخول غير صالح.'
    );
  }

  const firebaseClaim = (payload.firebase && typeof payload.firebase === 'object'
    ? payload.firebase
    : {}) as { sign_in_provider?: string };
  const signInProvider =
    typeof firebaseClaim.sign_in_provider === 'string' ? firebaseClaim.sign_in_provider : '';
  if (!signInProvider || signInProvider === 'anonymous') {
    throw new WorkerHttpError(
      403,
      'anonymous_not_allowed',
      'Anonymous sessions are not permitted.',
      'يرجى تسجيل الدخول بحساب حقيقي لإتمام العملية.'
    );
  }

  const keys =
    options?.keysOverride ?? (await getFirebasePublicKeys(options?.fetchImpl ?? fetch));
  const jwk = keys.get(header.kid);
  if (!jwk) {
    throw new WorkerHttpError(
      401,
      'unknown_key_id',
      'Token key ID not recognized.',
      'مفتاح التحقق غير معروف.'
    );
  }

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlToBytes(parts[2]);
  const isValidSig = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signature as BufferSource,
    signedData as BufferSource
  );
  if (!isValidSig) {
    throw new WorkerHttpError(
      401,
      'invalid_signature',
      'Firebase ID token signature verification failed.',
      'فشل التحقق من صحة رمز الدخول.'
    );
  }

  return {
    uid,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    emailVerified: payload.email_verified === true,
    signInProvider,
    raw: payload,
  };
}

export function extractBearerToken(request: Request): string {
  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    throw new WorkerHttpError(
      401,
      'missing_auth_header',
      'Missing Authorization Bearer token.',
      'يرجى تسجيل الدخول أولاً.'
    );
  }
  return match[1].trim();
}

function pemToPkcs8Bytes(pem: string): Uint8Array {
  const normalized = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const bin = atob(normalized);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

interface ServiceAccountJson {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export function parseServiceAccount(env: Env): ServiceAccountJson {
  const raw = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw || typeof raw !== 'string') {
    throw new WorkerHttpError(
      500,
      'missing_service_account',
      'Server is missing FIREBASE_SERVICE_ACCOUNT_JSON secret.',
      'إعدادات الخادم غير مكتملة.'
    );
  }
  let parsed: Partial<ServiceAccountJson>;
  try {
    parsed = JSON.parse(raw) as Partial<ServiceAccountJson>;
  } catch {
    throw new WorkerHttpError(
      500,
      'invalid_service_account_json',
      'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.',
      'إعدادات مفتاح الخادم غير صالحة.'
    );
  }
  if (!parsed.client_email || !parsed.private_key) {
    throw new WorkerHttpError(
      500,
      'incomplete_service_account',
      'Service account JSON must contain client_email and private_key.',
      'بيانات مفتاح الخادم غير مكتملة.'
    );
  }
  return {
    client_email: parsed.client_email,
    private_key: parsed.private_key,
    token_uri: parsed.token_uri || GOOGLE_TOKEN_URL,
  };
}

export async function getGoogleAccessToken(
  env: Env,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const sa = parseServiceAccount(env);
  const nowMs = Date.now();
  if (
    cachedAccessToken &&
    cachedAccessToken.clientEmail === sa.client_email &&
    cachedAccessToken.expiresAtMs > nowMs + 60_000
  ) {
    return cachedAccessToken.token;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const headerB64 = strToBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimB64 = strToBase64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: DATASTORE_SCOPE,
      aud: sa.token_uri || GOOGLE_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${headerB64}.${claimB64}`;
  const keyData = pemToPkcs8Bytes(sa.private_key);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyData as BufferSource,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const assertion = `${signingInput}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;

  const tokenRes = await fetchImpl(sa.token_uri || GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new WorkerHttpError(
      500,
      'oauth_token_exchange_failed',
      'Failed to obtain Google OAuth2 access token.',
      'تعذر المصادقة مع قاعدة البيانات.'
    );
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenJson.access_token) {
    throw new WorkerHttpError(
      500,
      'oauth_token_missing',
      'Google OAuth2 response did not contain access_token.',
      'تعذر الحصول على تصريح قاعدة البيانات.'
    );
  }

  cachedAccessToken = {
    token: tokenJson.access_token,
    expiresAtMs: nowMs + (Number(tokenJson.expires_in) || 3600) * 1000,
    clientEmail: sa.client_email,
  };
  return tokenJson.access_token;
}

export function isBootstrappedAdminToken(token: VerifiedFirebaseToken, env: Env): boolean {
  if (!token.emailVerified || !token.email) return false;
  const list = (env.BOOTSTRAPPED_ADMIN_EMAILS || 'mfeshmeny2@gmail.com,voar44@gmail.com,cicadac03@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(token.email.trim().toLowerCase());
}

export function adminGrantHasPermission(
  grant: Record<string, unknown> | null,
  perms: string[]
): boolean {
  if (!grant) return false;
  if (grant.role === 'super_admin') return true;
  if (Array.isArray(grant.permissions)) {
    return grant.permissions.some((p) => typeof p === 'string' && perms.includes(p));
  }
  return false;
}
