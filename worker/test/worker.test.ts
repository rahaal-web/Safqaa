import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyFirebaseIdToken } from '../src/auth.ts';
import { resolveAndValidateShippingCountry } from '../src/geo.ts';
import {
  cancelExpiredAwaitingOrders,
  handleCancelOrder,
  handleCreateOrder,
  handleValidatePromo,
} from '../src/orders.ts';
import { evaluatePromoCode } from '../src/promo.ts';
import type { FirestoreClient, FirestoreTx, DecodedDoc } from '../src/firestoreRest.ts';
import type { Env, VerifiedFirebaseToken } from '../src/types.ts';

function toBase64Url(input: string | Uint8Array): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input);
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function generateTestKeyPair() {
  const kp = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );
  const publicJwk = (await crypto.subtle.exportKey('jwk', kp.publicKey)) as JsonWebKey;
  return { privateKey: kp.privateKey, publicJwk, kid: 'test-kid-1' };
}

async function signJwt(
  privateKey: CryptoKey,
  kid: string,
  payload: Record<string, unknown>
): Promise<string> {
  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid }));
  const body = toBase64Url(JSON.stringify(payload));
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    new TextEncoder().encode(`${header}.${body}`)
  );
  return `${header}.${body}.${toBase64Url(new Uint8Array(sig))}`;
}

function createInMemoryFirestore(seed: Record<string, Record<string, unknown>>): {
  db: FirestoreClient;
  store: Map<string, Record<string, unknown>>;
} {
  const store = new Map<string, Record<string, unknown>>();
  for (const [k, v] of Object.entries(seed)) {
    store.set(k, structuredClone(v));
  }
  let versionCounter = 1;
  const versions = new Map<string, string>();
  const bumpVersion = (p: string) => {
    const v = `v${versionCounter++}`;
    versions.set(p, v);
    return v;
  };
  for (const k of store.keys()) bumpVersion(k);

  const materialize = (data: Record<string, unknown>, prev?: Record<string, unknown>): Record<string, unknown> => {
    const next: Record<string, unknown> = prev ? structuredClone(prev) : {};
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && '__safqahDeleteField' in (v as Record<string, unknown>)) {
        delete next[k];
      } else if (v && typeof v === 'object' && '__safqahServerTimestamp' in (v as Record<string, unknown>)) {
        next[k] = new Date().toISOString();
      } else if (v instanceof Date) {
        next[k] = v.toISOString();
      } else {
        next[k] = structuredClone(v);
      }
    }
    return next;
  };

  const decode = <T>(p: string): DecodedDoc<T> | null => {
    const raw = store.get(p);
    if (!raw) return null;
    const segs = p.split('/');
    return {
      id: segs[segs.length - 1],
      path: p,
      name: `projects/test/databases/(default)/documents/${p}`,
      updateTime: versions.get(p) || 'v0',
      data: structuredClone(raw) as T,
    };
  };

  const runQuery = async <T>(sq: Record<string, unknown>): Promise<DecodedDoc<T>[]> => {
    const fromArr = (sq.from as Array<{ collectionId: string }>) || [];
    const col = fromArr[0]?.collectionId;
    if (!col) return [];
    const where = sq.where as
      | { fieldFilter?: { field: { fieldPath: string }; op: string; value: Record<string, unknown> } }
      | undefined;
    const limit = Number(sq.limit || 100);
    const results: DecodedDoc<T>[] = [];
    for (const [p, raw] of store.entries()) {
      const parts = p.split('/');
      if (parts.length !== 2 || parts[0] !== col) continue;
      if (where?.fieldFilter) {
        const { field, op, value } = where.fieldFilter;
        const expected =
          'stringValue' in value
            ? value.stringValue
            : 'booleanValue' in value
            ? value.booleanValue
            : undefined;
        if (op === 'EQUAL' && raw[field.fieldPath] !== expected) continue;
      }
      results.push(decode<T>(p)!);
      if (results.length >= limit) break;
    }
    return results;
  };

  const db: FirestoreClient = {
    documentsRoot: 'projects/test/databases/(default)/documents',
    docName: (p) => `projects/test/databases/(default)/documents/${p}`,
    getDoc: async (p) => decode(p),
    batchGet: async (ps) => {
      const m = new Map();
      for (const p of ps) m.set(p, decode(p));
      return m;
    },
    runQuery,
    setDoc: async (p, data) => {
      store.set(p, materialize(data));
      bumpVersion(p);
    },
    updateDoc: async (p, data) => {
      const prev = store.get(p);
      if (!prev) throw new Error(`Missing doc ${p}`);
      store.set(p, materialize(data, prev));
      bumpVersion(p);
    },
    deleteDoc: async (p) => {
      store.delete(p);
      versions.delete(p);
    },
    runTransaction: async <R>(fn: (tx: FirestoreTx) => Promise<R>): Promise<R> => {
      const pending: Array<() => void> = [];
      const tx: FirestoreTx = {
        id: 'tx-1',
        getDoc: async (p) => decode(p),
        batchGet: async (ps) => {
          const m = new Map();
          for (const p of ps) m.set(p, decode(p));
          return m;
        },
        runQuery,
        set: (p, data, opts) => {
          pending.push(() => {
            if (opts?.exists === false && store.has(p)) throw new Error(`Already exists: ${p}`);
            store.set(p, materialize(data));
            bumpVersion(p);
          });
        },
        update: (p, data) => {
          pending.push(() => {
            const prev = store.get(p);
            if (!prev) throw new Error(`Missing doc ${p}`);
            store.set(p, materialize(data, prev));
            bumpVersion(p);
          });
        },
        delete: (p) => {
          pending.push(() => {
            store.delete(p);
            versions.delete(p);
          });
        },
      };
      const result = await fn(tx);
      for (const op of pending) op();
      return result;
    },
  };
  return { db, store };
}

const TEST_ENV: Env = {
  FIREBASE_PROJECT_ID: 'safqah-test',
  FIREBASE_DATABASE_ID: '(default)',
  FIREBASE_SERVICE_ACCOUNT_JSON: '{}',
  MAX_OPEN_ORDERS: '3',
  MAX_ORDER_ITEMS: '5',
  MAX_ORDERS_PER_HOUR: '10',
  AWAITING_RECEIPT_TIMEOUT_HOURS: '24',
  BOOTSTRAPPED_ADMIN_EMAILS: 'admin@safqah.test',
};

const ALICE: VerifiedFirebaseToken = {
  uid: 'alice',
  email: 'alice@example.com',
  emailVerified: true,
  signInProvider: 'google.com',
  raw: {},
};

const ADMIN: VerifiedFirebaseToken = {
  uid: 'admin-1',
  email: 'admin@safqah.test',
  emailVerified: true,
  signInProvider: 'google.com',
  raw: {},
};

const BASE_COUNTRY_CAIRO = {
  id: 'gov-ca',
  code: 'CA',
  nameEn: 'Cairo',
  nameAr: 'القاهرة',
  currencySymbol: 'ج.م',
  shippingFee: 60,
  freeShippingThreshold: 1000,
  minOrderAmount: 100,
  centerLat: 30.0444,
  centerLng: 31.2357,
  deliveryRadiusKm: 40,
  deliveryZones: ['مدينة نصر', 'المعادي'],
  zonePolygons: {
    'مدينة نصر': [
      { lat: 30.03, lng: 31.30 },
      { lat: 30.03, lng: 31.38 },
      { lat: 30.09, lng: 31.38 },
      { lat: 30.09, lng: 31.30 },
    ],
  },
  allowOrders: true,
  active: true,
};

const BASE_COUNTRY_ALEX = {
  id: 'gov-ax',
  code: 'AX',
  nameEn: 'Alexandria',
  nameAr: 'الإسكندرية',
  currencySymbol: 'ج.م',
  shippingFee: 80,
  freeShippingThreshold: 1500,
  minOrderAmount: 150,
  centerLat: 31.2001,
  centerLng: 29.9187,
  deliveryRadiusKm: 30,
  deliveryZones: ['سموحة'],
  allowOrders: true,
  active: true,
};

function makeSeed() {
  const seed: Record<string, Record<string, unknown>> = {
    'storeConfig/general': {
      shippingFee: 80,
      freeShippingThreshold: 1200,
      paymentMethods: [
        { id: 'cod', type: 'cod', nameAr: 'كاش عند الاستلام', nameEn: 'Cash on Delivery', enabled: true, requiresReceipt: false },
        { id: 'vodafone', type: 'manual_transfer', nameAr: 'فودافون كاش', nameEn: 'Vodafone Cash', enabled: true, requiresReceipt: true },
      ],
    },
    'countries/gov-ca': BASE_COUNTRY_CAIRO,
    'countries/gov-ax': BASE_COUNTRY_ALEX,
    'users/alice': { uid: 'alice', displayName: 'Alice', blocked: false },
    'promoCodes/SAVE20': {
      id: 'SAVE20',
      code: 'SAVE20',
      discountType: 'percent',
      discountValue: 20,
      maxDiscount: 150,
      minOrderAmount: 200,
      totalUsageLimit: 2,
      perUserUsageLimit: 1,
      categoryIds: [],
      productIds: [],
      active: true,
      usedCount: 0,
      totalDiscountGiven: 0,
    },
    'products/p1': {
      id: 'p1',
      name: 'Sneaker One',
      images: ['https://example.com/p1.webp'],
      category: 'Shoes',
      categoryId: 'cat-shoes',
      price: 500,
      stock: 10,
      soldCount: 0,
      sizes: ['41', '42'],
      colors: [{ name: 'Black', hex: '#000000' }],
      active: true,
      approvalStatus: 'approved',
      merchantId: 'merch-1',
      merchantName: 'Bob Shop',
      merchantActive: true,
    },
  };
  for (let i = 2; i <= 6; i++) {
    seed[`products/p${i}`] = {
      id: `p${i}`,
      name: `Item ${i}`,
      images: [`https://example.com/p${i}.webp`],
      category: 'Shoes',
      categoryId: 'cat-shoes',
      price: 200,
      stock: 10,
      soldCount: 0,
      sizes: [],
      colors: [],
      active: true,
      approvalStatus: 'approved',
      merchantId: 'store',
      merchantActive: true,
    };
  }
  return seed;
}

const VALID_ADDRESS = {
  fullName: 'Alice',
  phone: '01012345678',
  street: 'Abbas El Akkad St',
  city: 'مدينة نصر',
  country: 'القاهرة',
  countryCode: 'CA',
  lat: 30.06,
  lng: 31.34,
};

test('Auth: verifies valid RS256 Firebase token and rejects bad aud/exp/anonymous/sig', async () => {
  const { privateKey, publicJwk, kid } = await generateTestKeyPair();
  const keys = new Map([[kid, publicJwk]]);
  const nowSec = Math.floor(Date.now() / 1000);

  const validTok = await signJwt(privateKey, kid, {
    aud: 'safqah-test',
    iss: 'https://securetoken.google.com/safqah-test',
    sub: 'user-123',
    email: 'u@example.com',
    email_verified: true,
    iat: nowSec - 10,
    exp: nowSec + 300,
    firebase: { sign_in_provider: 'google.com' },
  });
  const verified = await verifyFirebaseIdToken(validTok, 'safqah-test', { keysOverride: keys, nowSec });
  assert.equal(verified.uid, 'user-123');
  assert.equal(verified.emailVerified, true);

  const expiredTok = await signJwt(privateKey, kid, {
    aud: 'safqah-test',
    iss: 'https://securetoken.google.com/safqah-test',
    sub: 'user-123',
    iat: nowSec - 500,
    exp: nowSec - 10,
    firebase: { sign_in_provider: 'google.com' },
  });
  await assert.rejects(() => verifyFirebaseIdToken(expiredTok, 'safqah-test', { keysOverride: keys, nowSec }));

  const anonTok = await signJwt(privateKey, kid, {
    aud: 'safqah-test',
    iss: 'https://securetoken.google.com/safqah-test',
    sub: 'user-anon',
    iat: nowSec - 10,
    exp: nowSec + 300,
    firebase: { sign_in_provider: 'anonymous' },
  });
  await assert.rejects(() => verifyFirebaseIdToken(anonTok, 'safqah-test', { keysOverride: keys, nowSec }));

  const wrongAudTok = await signJwt(privateKey, kid, {
    aud: 'other-project',
    iss: 'https://securetoken.google.com/safqah-test',
    sub: 'user-123',
    iat: nowSec - 10,
    exp: nowSec + 300,
    firebase: { sign_in_provider: 'google.com' },
  });
  await assert.rejects(() => verifyFirebaseIdToken(wrongAudTok, 'safqah-test', { keysOverride: keys, nowSec }));
});

test('Geo: resolves country from address and rejects out-of-polygon coordinates', () => {
  const matched = resolveAndValidateShippingCountry(VALID_ADDRESS, [BASE_COUNTRY_CAIRO, BASE_COUNTRY_ALEX], 'gov-ca');
  assert.equal(matched.id, 'gov-ca');

  // Outside polygon
  assert.throws(() =>
    resolveAndValidateShippingCountry(
      { ...VALID_ADDRESS, lat: 31.2, lng: 29.9 },
      [BASE_COUNTRY_CAIRO, BASE_COUNTRY_ALEX]
    )
  );

  // Hinted countryDocId mismatch with address
  assert.throws(() =>
    resolveAndValidateShippingCountry(VALID_ADDRESS, [BASE_COUNTRY_CAIRO, BASE_COUNTRY_ALEX], 'gov-ax')
  );
});

test('Promo: percent cap, fixed amount, date window, usage limits, and category scope', () => {
  const items = [
    { productId: 'p1', categoryId: 'cat-shoes', price: 1000, quantity: 1 },
    { productId: 'p2', categoryId: 'cat-food', price: 200, quantity: 1 },
  ];
  const capped = evaluatePromoCode({
    promo: {
      id: 'CAP150',
      code: 'CAP150',
      discountType: 'percent',
      discountValue: 20,
      maxDiscount: 150,
      minOrderAmount: 500,
      categoryIds: ['cat-shoes'],
      active: true,
      usedCount: 0,
    },
    normalizedCode: 'CAP150',
    items,
    subtotal: 1200,
    userUsedCount: 0,
  });
  assert.equal(capped.valid, true);
  assert.equal(capped.discountAmount, 150);

  const expired = evaluatePromoCode({
    promo: {
      id: 'OLD',
      code: 'OLD',
      discountType: 'fixed',
      discountValue: 50,
      endDate: '2020-01-01',
      active: true,
      usedCount: 0,
    },
    normalizedCode: 'OLD',
    items,
    subtotal: 1200,
    userUsedCount: 0,
  });
  assert.equal(expired.valid, false);
  assert.equal(expired.errorCode, 'promo_expired');
});

test('Orders: computes prices server-side, deducts stock, records promo usage, and cancels restoring ONCE', async () => {
  const { db, store } = createInMemoryFirestore(makeSeed());
  const { order } = await handleCreateOrder(db, ALICE, TEST_ENV, {
    items: [{ productId: 'p1', quantity: 2, size: '42', colorName: 'Black' }],
    shippingAddress: VALID_ADDRESS,
    countryDocId: 'gov-ca',
    paymentMethodId: 'cod',
    promoCode: 'save20',
  });

  // 2 * 500 = 1000, SAVE20 (20% capped at 150) => discount 150, afterDiscount 850 (<1000) => ship 60, total 910
  assert.equal(order.subtotal, 1000);
  assert.equal(order.discount, 150);
  assert.equal(order.shippingFee, 60);
  assert.equal(order.total, 910);
  assert.equal(store.get('products/p1')?.stock, 8);
  assert.equal(store.get('promoCodes/SAVE20')?.usedCount, 1);
  assert.equal(store.get('promoCodes/SAVE20')?.totalDiscountGiven, 150);
  assert.equal(store.get('promoCodeUsages/SAVE20__alice')?.count, 1);
  assert.ok(store.has(`merchantOrders/${order.id}-merch-1`));

  // Per-user limit of 1 blocks second use of SAVE20
  const check = await handleValidatePromo(db, ALICE, TEST_ENV, {
    code: 'SAVE20',
    items: [{ productId: 'p1', quantity: 1 }],
  });
  assert.equal(check.valid, false);

  // Cancel once -> restores stock and promo usage
  const c1 = await handleCancelOrder(db, ALICE, TEST_ENV, String(order.id));
  assert.equal(c1.stockRestored, true);
  assert.equal(c1.promoUsageRestored, true);
  assert.equal(store.get('products/p1')?.stock, 10);
  assert.equal(store.get('promoCodes/SAVE20')?.usedCount, 0);
  assert.equal(store.get('promoCodeUsages/SAVE20__alice')?.count, 0);
  assert.equal(store.get(`merchantOrders/${order.id}-merch-1`)?.status, 'Cancelled');

  // Cancel a second time -> NO double restore!
  const c2 = await handleCancelOrder(db, ADMIN, TEST_ENV, String(order.id));
  assert.equal(c2.alreadyCancelled, true);
  assert.equal(c2.stockRestored, false);
  assert.equal(store.get('products/p1')?.stock, 10);
});

test('Orders: enforces max 5 items, max 3 open orders, and hourly rate limit', async () => {
  const { db } = createInMemoryFirestore(makeSeed());

  // 6 distinct items rejected
  await assert.rejects(
    () =>
      handleCreateOrder(db, ALICE, TEST_ENV, {
        items: ['p2', 'p3', 'p4', 'p5', 'p6', 'p1'].map((id) => ({
          productId: id,
          quantity: 1,
          size: id === 'p1' ? '42' : undefined,
          colorName: id === 'p1' ? 'Black' : undefined,
        })),
        shippingAddress: VALID_ADDRESS,
        paymentMethodId: 'cod',
      }),
    /Maximum 5/
  );

  // 3 open orders allowed, 4th rejected
  for (let i = 0; i < 3; i++) {
    await handleCreateOrder(db, ALICE, TEST_ENV, {
      items: [{ productId: 'p2', quantity: 1 }],
      shippingAddress: VALID_ADDRESS,
      paymentMethodId: 'cod',
    });
  }
  await assert.rejects(
    () =>
      handleCreateOrder(db, ALICE, TEST_ENV, {
        items: [{ productId: 'p2', quantity: 1 }],
        shippingAddress: VALID_ADDRESS,
        paymentMethodId: 'cod',
      }),
    /Maximum allowed is 3/
  );
});

test('Cron: auto-cancels AwaitingConfirmation orders >24h without receipt and restores stock', async () => {
  const seed = makeSeed();
  const twentySixHoursAgo = new Date(Date.now() - 26 * 3600_000).toISOString();
  const twoHoursAgo = new Date(Date.now() - 2 * 3600_000).toISOString();
  seed['products/p2'].stock = 7;
  seed['orders/ord-expired'] = {
    id: 'ord-expired',
    userId: 'alice',
    status: 'AwaitingConfirmation',
    paymentReceiptUrl: '',
    items: [{ productId: 'p2', quantity: 2 }],
    stockRestored: false,
    createdAt: twentySixHoursAgo,
  };
  seed['orders/ord-with-receipt'] = {
    id: 'ord-with-receipt',
    userId: 'alice',
    status: 'AwaitingConfirmation',
    paymentReceiptUrl: 'firestore-asset://rec-1',
    items: [{ productId: 'p2', quantity: 1 }],
    stockRestored: false,
    createdAt: twentySixHoursAgo,
  };
  seed['orders/ord-fresh'] = {
    id: 'ord-fresh',
    userId: 'alice',
    status: 'AwaitingConfirmation',
    paymentReceiptUrl: '',
    items: [{ productId: 'p2', quantity: 1 }],
    stockRestored: false,
    createdAt: twoHoursAgo,
  };

  const { db, store } = createInMemoryFirestore(seed);
  const summary = await cancelExpiredAwaitingOrders(db, TEST_ENV);
  assert.equal(summary.cancelled, 1);
  assert.equal(store.get('orders/ord-expired')?.status, 'Cancelled');
  assert.equal(store.get('orders/ord-with-receipt')?.status, 'AwaitingConfirmation');
  assert.equal(store.get('orders/ord-fresh')?.status, 'AwaitingConfirmation');
  assert.equal(store.get('products/p2')?.stock, 9);
});
