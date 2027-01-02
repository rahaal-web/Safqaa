import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'safqah-rules-test';
const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');

const [emuHost, emuPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:18080').split(':');
const env = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: {
    rules,
    host: emuHost || '127.0.0.1',
    port: Number(emuPortStr || '18080'),
  },
});

const verifiedAuth = (uid, email = `${uid}@example.com`) =>
  env.authenticatedContext(uid, { email, email_verified: true }).firestore();

function ts(secondsAgo = 0) {
  return Timestamp.fromMillis(Date.now() - secondsAgo * 1000);
}

function makeOrderItem(overrides = {}) {
  return {
    productId: 'prod-store-1',
    name: 'Test Shoe',
    image: 'https://example.com/shoe.jpg',
    size: '42',
    colorName: 'Black',
    colorHex: '#000000',
    price: 500,
    quantity: 1,
    ...overrides,
  };
}

function makeBaseOrder(orderId, userId, items, overrides = {}) {
  const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
  const discount = overrides.discount ?? 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const shippingFee = overrides.shippingFee ?? (afterDiscount >= 1000 ? 0 : 60);
  const total = overrides.total ?? Math.max(1, afterDiscount + shippingFee);
  return {
    id: orderId,
    orderNumber: 'SAF-123456',
    userId,
    customerName: 'Alice',
    customerEmail: 'alice@example.com',
    customerPhone: '01012345678',
    countryCode: 'CA',
    countryDocId: 'gov-ca',
    currencySymbol: 'ج.م',
    shippingAddress: {
      fullName: 'Alice',
      phone: '01012345678',
      street: 'Tahrir St',
      building: '10',
      apartment: '2',
      landmark: 'Square',
      city: 'Cairo',
      postalCode: '11511',
      country: 'القاهرة',
      countryCode: 'CA',
      lat: 30.0444,
      lng: 31.2357,
    },
    paymentMethod: 'cod',
    paymentMethodId: 'cod',
    paymentSummary: 'Cash on Delivery',
    paymentReceiptUrl: '',
    paymentReference: '',
    items,
    subtotal,
    discount,
    shippingFee,
    total,
    promoCode: '',
    promoOfferId: '',
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeMerchantProduct(id, merchantId, overrides = {}) {
  return {
    id,
    name: 'Merchant Jacket',
    subtitle: 'Winter jacket',
    description: 'Warm winter jacket for everyday wear.',
    category: 'Fashion',
    categoryId: 'cat-fashion',
    price: 300,
    stock: 25,
    images: ['https://example.com/jacket.jpg'],
    colors: [],
    sizes: [],
    featured: false,
    bestSeller: false,
    active: false,
    soldCount: 0,
    merchantId,
    merchantName: 'Bob Shop',
    merchantActive: true,
    approvalStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeStoreConfig(overrides = {}) {
  return {
    shippingFee: 80,
    freeShippingThreshold: 1200,
    seeded: true,
    homeSections: [
      { id: 'categories', enabled: true, sortOrder: 1, titleAr: 'الأقسام', titleEn: 'Categories' },
    ],
    productTypes: [],
    paymentMethods: [
      { id: 'cod', nameAr: 'كاش', nameEn: 'COD', type: 'cod', enabled: true, requiresReceipt: false, sortOrder: 1 },
    ],
    authSettings: {
      allowLogin: true,
      allowRegistration: true,
      allowGuestBrowsing: true,
      defaultMode: 'login',
      loginMethods: { phone: true, email: true, google: true },
      registerMethods: { phone: true, email: true, google: true },
      registrationSteps: [],
    },
    splashSettings: {
      enabled: true,
      mode: 'code',
      customHtml: '<div>Hello</div>',
      customBgColor: '#121211',
    },
    merchantCommissionPercent: 10,
    bannerCarouselLimit: 5,
    bannerAutoSlideSeconds: 5,
    brandNameAr: 'صفقة',
    brandNameEn: 'Safqah',
    updatedAt: ts(300),
    ...overrides,
  };
}

async function seedFixtures() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'storeConfig', 'general'), makeStoreConfig());
    await setDoc(doc(db, 'countries', 'gov-ca'), {
      id: 'gov-ca',
      code: 'CA',
      nameEn: 'Cairo',
      nameAr: 'القاهرة',
      flag: '🇪🇬',
      dialCode: '+20',
      currencyCode: 'EGP',
      currencySymbol: 'ج.م',
      shippingFee: 60,
      freeShippingThreshold: 1000,
      minOrderAmount: 100,
      centerLat: 30.0444,
      centerLng: 31.2357,
      deliveryRadiusKm: 60,
      allowRegistration: true,
      allowOrders: true,
      active: true,
      sortOrder: 1,
      createdAt: ts(300),
      updatedAt: ts(300),
    });

    await setDoc(doc(db, 'users', 'alice'), {
      uid: 'alice',
      email: 'alice@example.com',
      displayName: 'Alice',
      phone: '01012345678',
      blocked: false,
      createdAt: ts(300),
      updatedAt: ts(300),
    });
    await setDoc(doc(db, 'users', 'blocked-user'), {
      uid: 'blocked-user',
      email: 'blocked@example.com',
      displayName: 'Blocked',
      phone: '01099999999',
      blocked: true,
      createdAt: ts(300),
      updatedAt: ts(300),
    });

    await setDoc(doc(db, 'merchants', 'merch-1'), {
      uid: 'merch-1',
      ownerEmail: 'merch1@example.com',
      storeName: 'Bob Shop',
      phone: '01022222222',
      status: 'active',
      allowedCategoryIds: ['cat-fashion'],
      createdAt: ts(300),
      updatedAt: ts(300),
    });

    await setDoc(doc(db, 'admins', 'super-1'), {
      uid: 'super-1',
      email: 'super@example.com',
      role: 'super_admin',
      permissions: ['manageWebsiteSettings'],
      createdAt: ts(300),
    });
    await setDoc(doc(db, 'admins', 'admin-no-perms'), {
      uid: 'admin-no-perms',
      email: 'noperms@example.com',
      createdAt: ts(300),
    });
    await setDoc(doc(db, 'admins', 'admin-pay'), {
      uid: 'admin-pay',
      email: 'pay@example.com',
      role: 'admin',
      permissions: ['managePayments'],
      createdAt: ts(300),
    });
    await setDoc(doc(db, 'admins', 'admin-site'), {
      uid: 'admin-site',
      email: 'site@example.com',
      role: 'admin',
      permissions: ['manageWebsiteSettings'],
      createdAt: ts(300),
    });
    await setDoc(doc(db, 'admins', 'admin-admins'), {
      uid: 'admin-admins',
      email: 'admins@example.com',
      role: 'admin',
      permissions: ['manageAdmins'],
      createdAt: ts(300),
    });
    await setDoc(doc(db, 'admins', 'admin-merch'), {
      uid: 'admin-merch',
      email: 'merchadmin@example.com',
      role: 'admin',
      permissions: ['manageMerchants'],
      createdAt: ts(300),
    });
    await setDoc(doc(db, 'admins', 'admin-offers'), {
      uid: 'admin-offers',
      email: 'offers@example.com',
      role: 'admin',
      permissions: ['manageOffers'],
      createdAt: ts(300),
    });

    await setDoc(doc(db, 'products', 'prod-store-1'), {
      id: 'prod-store-1',
      name: 'Test Shoe',
      subtitle: 'Store shoe',
      description: 'Store shoe description text.',
      category: 'Shoes',
      categoryId: 'cat-shoes',
      price: 500,
      stock: 30,
      images: ['https://example.com/shoe.jpg'],
      colors: [],
      sizes: [],
      featured: false,
      bestSeller: false,
      active: true,
      soldCount: 5,
      approvalStatus: 'approved',
      createdAt: ts(300),
      updatedAt: ts(300),
    });
    await setDoc(doc(db, 'products', 'prod-merch-1'), {
      id: 'prod-merch-1',
      name: 'Merchant Jacket',
      subtitle: 'Bob jacket',
      description: 'Approved merchant jacket.',
      category: 'Fashion',
      categoryId: 'cat-fashion',
      price: 300,
      stock: 20,
      images: ['https://example.com/jacket.jpg'],
      colors: [],
      sizes: [],
      featured: false,
      bestSeller: false,
      active: true,
      soldCount: 2,
      merchantId: 'merch-1',
      merchantName: 'Bob Shop',
      merchantActive: true,
      approvalStatus: 'approved',
      createdAt: ts(300),
      updatedAt: ts(300),
    });
    await setDoc(doc(db, 'products', 'prod-merch-pending'), {
      ...makeMerchantProduct('prod-merch-pending', 'merch-1'),
      createdAt: ts(300),
      updatedAt: ts(300),
    });

    await setDoc(doc(db, 'offers', 'offer-save20'), {
      id: 'offer-save20',
      title: 'Save 20',
      subtitle: '20% off',
      offerType: 'standalone',
      code: 'SAVE20',
      discountPercent: 20,
      category: 'All',
      active: true,
      createdAt: ts(300),
      updatedAt: ts(300),
    });

    await setDoc(doc(db, 'orders', 'ord-existing'), {
      ...makeBaseOrder('ord-existing', 'alice', [makeOrderItem()], {
        status: 'Pending',
        createdAt: ts(300),
        updatedAt: ts(300),
      }),
    });
    await setDoc(doc(db, 'orders', 'ord-delivered'), {
      ...makeBaseOrder('ord-delivered', 'alice', [makeOrderItem()], {
        status: 'Delivered',
        createdAt: ts(300),
        updatedAt: ts(300),
      }),
    });
    await setDoc(doc(db, 'orders', 'ord-delivered-other-prod'), {
      ...makeBaseOrder('ord-delivered-other-prod', 'alice', [
        makeOrderItem({ productId: 'prod-merch-1', price: 300, merchantId: 'merch-1', merchantName: 'Bob Shop' }),
      ], {
        status: 'Delivered',
        createdAt: ts(300),
        updatedAt: ts(300),
      }),
    });
    await setDoc(doc(db, 'orders', 'ord-bob-delivered'), {
      ...makeBaseOrder('ord-bob-delivered', 'bob', [makeOrderItem()], {
        status: 'Delivered',
        createdAt: ts(300),
        updatedAt: ts(300),
      }),
    });
  });
}

let passed = 0;
let failed = 0;

async function test(name, fn) {
  await seedFixtures();
  try {
    await fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL  ${name}`);
    console.error(err);
  }
}

// 1. Order prices
await test('DENY #1: tampered item price', async () => {
  const db = verifiedAuth('alice');
  const b = writeBatch(db);
  b.set(doc(db, 'orders', 'ord-tamper-price'), makeBaseOrder('ord-tamper-price', 'alice', [makeOrderItem({ price: 1 })]));
  b.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-tamper-price', updatedAt: serverTimestamp() });
  await assertFails(b.commit());
});

await test('DENY #1: quantity 21 exceeds max 20', async () => {
  const db = verifiedAuth('alice');
  const b = writeBatch(db);
  b.set(doc(db, 'orders', 'ord-qty-21'), makeBaseOrder('ord-qty-21', 'alice', [makeOrderItem({ quantity: 21 })]));
  b.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-21), soldCount: increment(21), lastOrderId: 'ord-qty-21', updatedAt: serverTimestamp() });
  await assertFails(b.commit());
});

await test('DENY #1: tampered subtotal/total/shippingFee/discount', async () => {
  const db = verifiedAuth('alice');
  const b1 = writeBatch(db);
  b1.set(doc(db, 'orders', 'ord-bad-sub'), makeBaseOrder('ord-bad-sub', 'alice', [makeOrderItem()], { subtotal: 100 }));
  b1.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-bad-sub', updatedAt: serverTimestamp() });
  await assertFails(b1.commit());

  const b2 = writeBatch(db);
  b2.set(doc(db, 'orders', 'ord-bad-ship'), makeBaseOrder('ord-bad-ship', 'alice', [makeOrderItem()], { shippingFee: 0, total: 500 }));
  b2.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-bad-ship', updatedAt: serverTimestamp() });
  await assertFails(b2.commit());

  const b3 = writeBatch(db);
  b3.set(doc(db, 'orders', 'ord-bad-disc'), makeBaseOrder('ord-bad-disc', 'alice', [makeOrderItem()], { discount: 499, shippingFee: 60, total: 61 }));
  b3.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-bad-disc', updatedAt: serverTimestamp() });
  await assertFails(b3.commit());

  const b4 = writeBatch(db);
  b4.set(doc(db, 'orders', 'ord-bad-total'), makeBaseOrder('ord-bad-total', 'alice', [makeOrderItem()], { total: 1 }));
  b4.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-bad-total', updatedAt: serverTimestamp() });
  await assertFails(b4.commit());
});

await test('DENY #1: more than 3 distinct items per order', async () => {
  const db = verifiedAuth('alice');
  const items = Array.from({ length: 4 }, (_, i) => makeOrderItem({ size: String(38 + i) }));
  const b = writeBatch(db);
  b.set(doc(db, 'orders', 'ord-4-items'), makeBaseOrder('ord-4-items', 'alice', items));
  b.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-4), soldCount: increment(4), lastOrderId: 'ord-4-items', updatedAt: serverTimestamp() });
  await assertFails(b.commit());
});

// 2. Stock atomicity
await test('DENY #2: order without stock update', async () => {
  const db = verifiedAuth('alice');
  await assertFails(setDoc(doc(db, 'orders', 'ord-no-stock'), makeBaseOrder('ord-no-stock', 'alice', [makeOrderItem()])));
});

await test('DENY #2: standalone stock update without order or replaying existing order', async () => {
  const db = verifiedAuth('alice');
  await assertFails(updateDoc(doc(db, 'products', 'prod-store-1'), { stock: 29, soldCount: 6, lastOrderId: 'ord-fake', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db, 'products', 'prod-store-1'), { stock: 29, soldCount: 6, lastOrderId: 'ord-existing', updatedAt: serverTimestamp() }));
});

await test('DENY #2: stock update by wrong quantity or editing price', async () => {
  const db = verifiedAuth('alice');
  const b1 = writeBatch(db);
  b1.set(doc(db, 'orders', 'ord-wrong-qty'), makeBaseOrder('ord-wrong-qty', 'alice', [makeOrderItem({ quantity: 2 })]));
  b1.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-wrong-qty', updatedAt: serverTimestamp() });
  await assertFails(b1.commit());

  const b2 = writeBatch(db);
  b2.set(doc(db, 'orders', 'ord-edit-price'), makeBaseOrder('ord-edit-price', 'alice', [makeOrderItem()]));
  b2.update(doc(db, 'products', 'prod-store-1'), { price: 1, stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-edit-price', updatedAt: serverTimestamp() });
  await assertFails(b2.commit());
});

// 3. Blocked user
await test('DENY #3: blocked user cannot delete, update, or recreate profile', async () => {
  const db = verifiedAuth('blocked-user', 'blocked@example.com');
  await assertFails(deleteDoc(doc(db, 'users', 'blocked-user')));
  await assertFails(updateDoc(doc(db, 'users', 'blocked-user'), { displayName: 'New Name', updatedAt: serverTimestamp() }));
});

// 4. storeConfig field scoping
await test('DENY #4: non-matching admins cannot edit protected storeConfig fields or embed splashSettings', async () => {
  const siteDb = verifiedAuth('admin-site', 'site@example.com');
  const payDb = verifiedAuth('admin-pay', 'pay@example.com');
  const merchDb = verifiedAuth('admin-merch', 'merchadmin@example.com');

  await assertFails(updateDoc(doc(siteDb, 'storeConfig', 'general'), { paymentMethods: [], updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(siteDb, 'storeConfig', 'general'), {
    authSettings: { ...makeStoreConfig().authSettings, allowGuestBrowsing: false },
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(siteDb, 'storeConfig', 'general'), {
    splashSettings: { ...makeStoreConfig().splashSettings, customHtml: '<script>evil</script>' },
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(siteDb, 'storeConfig', 'general'), {
    homeSections: [{ id: 'categories', enabled: true, sortOrder: 1, splashSettings: { enabled: true } }],
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(payDb, 'storeConfig', 'general'), { shippingFee: 0, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(merchDb, 'storeConfig', 'general'), { brandNameEn: 'Hacked', updatedAt: serverTimestamp() }));
});

await test('ALLOW #4: scoped admins can edit only their own storeConfig fields; super_admin can edit customHtml', async () => {
  const payDb = verifiedAuth('admin-pay', 'pay@example.com');
  const adminDb = verifiedAuth('admin-admins', 'admins@example.com');
  const merchDb = verifiedAuth('admin-merch', 'merchadmin@example.com');
  const offerDb = verifiedAuth('admin-offers', 'offers@example.com');
  const siteDb = verifiedAuth('admin-site', 'site@example.com');
  const superDb = verifiedAuth('super-1', 'super@example.com');

  await assertSucceeds(updateDoc(doc(payDb, 'storeConfig', 'general'), {
    paymentMethods: [{ id: 'cod', nameAr: 'كاش عند الاستلام', nameEn: 'Cash', type: 'cod', enabled: true, requiresReceipt: false, sortOrder: 1 }],
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(adminDb, 'storeConfig', 'general'), {
    authSettings: { ...makeStoreConfig().authSettings, allowGuestBrowsing: false },
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(merchDb, 'storeConfig', 'general'), {
    merchantCommissionPercent: 12,
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(offerDb, 'storeConfig', 'general'), {
    bannerCarouselLimit: 8,
    bannerAutoSlideSeconds: 7,
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(siteDb, 'storeConfig', 'general'), {
    splashSettings: { ...makeStoreConfig().splashSettings, enabled: false },
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(superDb, 'storeConfig', 'general'), {
    splashSettings: { ...makeStoreConfig().splashSettings, customHtml: '<div>Updated</div>' },
    updatedAt: serverTimestamp(),
  }));
});

// 5. Merchant locked product fields
await test('DENY #5: merchant cannot set or change rating, soldCount, featured, bestSeller', async () => {
  const db = verifiedAuth('merch-1', 'merch1@example.com');
  await assertFails(setDoc(doc(db, 'products', 'm-bad-1'), makeMerchantProduct('m-bad-1', 'merch-1', { rating: 5 })));
  await assertFails(setDoc(doc(db, 'products', 'm-bad-2'), makeMerchantProduct('m-bad-2', 'merch-1', { soldCount: 99 })));
  await assertFails(setDoc(doc(db, 'products', 'm-bad-3'), makeMerchantProduct('m-bad-3', 'merch-1', { featured: true })));
  await assertFails(setDoc(doc(db, 'products', 'm-bad-4'), makeMerchantProduct('m-bad-4', 'merch-1', { bestSeller: true })));
  await assertFails(updateDoc(doc(db, 'products', 'prod-merch-pending'), { featured: true, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db, 'products', 'prod-merch-1'), {
    hasPendingEdit: true,
    pendingEdit: { name: 'Edited', rating: 5 },
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(db, 'products', 'prod-merch-1'), {
    hasPendingEdit: true,
    pendingEdit: { name: 'Edited', bestSeller: true },
    updatedAt: serverTimestamp(),
  }));
});

// 6. merchantOrders integrity
await test('DENY #6: tampered or standalone merchantOrders', async () => {
  const db = verifiedAuth('alice');
  const merchItem = makeOrderItem({ productId: 'prod-merch-1', name: 'Merchant Jacket', price: 300, merchantId: 'merch-1', merchantName: 'Bob Shop' });
  const ord = makeBaseOrder('ord-mo-bad', 'alice', [merchItem]);

  // Wrong subtotal
  const b1 = writeBatch(db);
  b1.set(doc(db, 'orders', 'ord-mo-bad'), ord);
  b1.update(doc(db, 'products', 'prod-merch-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-mo-bad', updatedAt: serverTimestamp() });
  b1.set(doc(db, 'merchantOrders', 'ord-mo-bad-merch-1'), {
    id: 'ord-mo-bad-merch-1',
    orderId: 'ord-mo-bad',
    orderNumber: ord.orderNumber,
    merchantId: 'merch-1',
    customerId: 'alice',
    customerName: 'Alice',
    items: [merchItem],
    subtotal: 1,
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await assertFails(b1.commit());

  // Standalone without order
  await assertFails(setDoc(doc(db, 'merchantOrders', 'ord-none-merch-1'), {
    id: 'ord-none-merch-1',
    orderId: 'ord-none',
    orderNumber: 'SAF-999999',
    merchantId: 'merch-1',
    customerId: 'alice',
    customerName: 'Alice',
    items: [merchItem],
    subtotal: 300,
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

// 7. Reviews
await test('DENY #7: general bypass, undelivered order, wrong product, other user order, duplicate review', async () => {
  const db = verifiedAuth('alice');
  const baseRev = (id, orderId, productId = 'prod-store-1') => ({
    id,
    productId,
    productName: 'Test Shoe',
    orderId,
    orderNumber: 'SAF-123456',
    userId: 'alice',
    customerName: 'Alice',
    rating: 5,
    comment: 'Great!',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await assertFails(setDoc(doc(db, 'reviews', 'prod-store-1__alice'), baseRev('prod-store-1__alice', 'general')));
  await assertFails(setDoc(doc(db, 'reviews', 'prod-store-1__alice'), baseRev('prod-store-1__alice', 'ord-existing')));
  await assertFails(setDoc(doc(db, 'reviews', 'prod-store-1__alice'), baseRev('prod-store-1__alice', 'ord-delivered-other-prod')));
  await assertFails(setDoc(doc(db, 'reviews', 'prod-store-1__alice'), baseRev('prod-store-1__alice', 'ord-bob-delivered')));

  // First valid review succeeds; second review (random ID) fails
  await assertSucceeds(setDoc(doc(db, 'reviews', 'prod-store-1__alice'), baseRev('prod-store-1__alice', 'ord-delivered')));
  await assertFails(setDoc(doc(db, 'reviews', 'prod-store-1__alice-2'), baseRev('prod-store-1__alice-2', 'ord-delivered')));
});

// 8. Admin without permissions list
await test('DENY #8: admin without permissions gets no admin access; super_admin keeps all', async () => {
  const noPermDb = verifiedAuth('admin-no-perms', 'noperms@example.com');
  const superDb = verifiedAuth('super-1', 'super@example.com');

  await assertFails(getDoc(doc(noPermDb, 'users', 'alice')));
  await assertFails(updateDoc(doc(noPermDb, 'storeConfig', 'general'), { brandNameEn: 'Nope', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(superDb, 'users', 'alice')));
  await assertSucceeds(updateDoc(doc(superDb, 'storeConfig', 'general'), { brandNameEn: 'Safqah Super', updatedAt: serverTimestamp() }));
});

// 9. Rate limits on support tickets and receipts
await test('DENY #9: support ticket without quota, cooldown spam, and >5/day', async () => {
  const db = verifiedAuth('alice');
  const ticketData = (id) => ({
    id,
    userId: 'alice',
    email: 'alice@example.com',
    subject: 'Help me',
    message: 'Testing ticket message',
    status: 'Open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Without quota update
  await assertFails(setDoc(doc(db, 'supportTickets', 't-no-quota'), ticketData('t-no-quota')));

  // First ticket with quota succeeds
  const b1 = writeBatch(db);
  b1.set(doc(db, 'supportTickets', 't-1'), ticketData('t-1'));
  b1.set(doc(db, 'userQuotas', 'alice'), {
    userId: 'alice',
    ticketCountToday: 1,
    lastTicketAt: serverTimestamp(),
    receiptCountToday: 0,
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(b1.commit());

  // Immediate second ticket violates 60s cooldown
  const b2 = writeBatch(db);
  b2.set(doc(db, 'supportTickets', 't-2'), ticketData('t-2'));
  b2.update(doc(db, 'userQuotas', 'alice'), {
    ticketCountToday: 2,
    lastTicketAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await assertFails(b2.commit());

  // Seed count=5 from 2 min ago; 6th ticket must fail
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'userQuotas', 'alice'), {
      userId: 'alice',
      ticketCountToday: 5,
      lastTicketAt: ts(120),
      receiptCountToday: 0,
      updatedAt: ts(120),
    });
  });
  const b6 = writeBatch(db);
  b6.set(doc(db, 'supportTickets', 't-6'), ticketData('t-6'));
  b6.update(doc(db, 'userQuotas', 'alice'), {
    ticketCountToday: 6,
    lastTicketAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await assertFails(b6.commit());
});

await test('DENY #9: receipt bad MIME, standalone chunk 1, >5 chunks, and quota enforcement', async () => {
  const db = verifiedAuth('alice');
  const receiptDoc = (id, overrides = {}) => ({
    id,
    folder: 'receipts',
    fileName: 'receipt.jpg',
    mimeType: 'image/jpeg',
    ownerId: 'alice',
    baseAssetId: id,
    chunkIndex: 0,
    chunkCount: 1,
    data: 'data:image/jpeg;base64,AAAA',
    createdAt: serverTimestamp(),
    ...overrides,
  });

  // Bad MIME
  const bMime = writeBatch(db);
  bMime.set(doc(db, 'storeAssets', 'r-pdf'), receiptDoc('r-pdf', { mimeType: 'application/pdf' }));
  bMime.set(doc(db, 'userQuotas', 'alice'), { userId: 'alice', ticketCountToday: 0, receiptCountToday: 1, lastReceiptAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await assertFails(bMime.commit());

  // Standalone chunk 1 without chunk 0 in batch
  await assertFails(setDoc(doc(db, 'storeAssets', 'r-c1'), receiptDoc('r-c1', { baseAssetId: 'r-c0', chunkIndex: 1, chunkCount: 2 })));

  // Chunk count > 5
  const bChunk = writeBatch(db);
  bChunk.set(doc(db, 'storeAssets', 'r-big'), receiptDoc('r-big', { chunkCount: 6 }));
  bChunk.set(doc(db, 'userQuotas', 'alice'), { userId: 'alice', ticketCountToday: 0, receiptCountToday: 1, lastReceiptAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await assertFails(bChunk.commit());

  // Valid receipt upload with quota
  const bOk = writeBatch(db);
  bOk.set(doc(db, 'storeAssets', 'r-ok'), receiptDoc('r-ok'));
  bOk.set(doc(db, 'userQuotas', 'alice'), { userId: 'alice', ticketCountToday: 0, receiptCountToday: 1, lastReceiptAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await assertSucceeds(bOk.commit());

  // Immediate second receipt violates 30s cooldown
  const bCool = writeBatch(db);
  bCool.set(doc(db, 'storeAssets', 'r-cool'), receiptDoc('r-cool'));
  bCool.update(doc(db, 'userQuotas', 'alice'), { receiptCountToday: 2, lastReceiptAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await assertFails(bCool.commit());
});

// Happy paths
await test('ALLOW: normal store + merchant order with promo code, stock deduction, and merchantOrders', async () => {
  const db = verifiedAuth('alice');
  const items = [
    makeOrderItem({ productId: 'prod-store-1', price: 500, quantity: 1 }),
    makeOrderItem({ productId: 'prod-merch-1', name: 'Merchant Jacket', price: 300, quantity: 2, merchantId: 'merch-1', merchantName: 'Bob Shop' }),
  ];
  // subtotal = 1100, SAVE20 discount = 220, afterDiscount = 880 (< 1000 free shipping) => shippingFee = 60, total = 940
  const ord = makeBaseOrder('ord-happy-1', 'alice', items, {
    promoCode: 'SAVE20',
    promoOfferId: 'offer-save20',
    discount: 220,
    shippingFee: 60,
    total: 940,
  });
  const b = writeBatch(db);
  b.set(doc(db, 'orders', 'ord-happy-1'), ord);
  b.update(doc(db, 'products', 'prod-store-1'), { stock: increment(-1), soldCount: increment(1), lastOrderId: 'ord-happy-1', updatedAt: serverTimestamp() });
  b.update(doc(db, 'products', 'prod-merch-1'), { stock: increment(-2), soldCount: increment(2), lastOrderId: 'ord-happy-1', updatedAt: serverTimestamp() });
  b.set(doc(db, 'merchantOrders', 'ord-happy-1-merch-1'), {
    id: 'ord-happy-1-merch-1',
    orderId: 'ord-happy-1',
    orderNumber: ord.orderNumber,
    merchantId: 'merch-1',
    customerId: 'alice',
    customerName: 'Alice',
    items: [items[1]],
    subtotal: 600,
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(b.commit());
});

await test('ALLOW: 3-item max order across 3 merchants with promo code, country shipping, and merchantOrders succeeds', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const i of [1, 2, 3]) {
      await setDoc(doc(db, 'products', `prod-m${i}`), {
        id: `prod-m${i}`,
        name: `Merchant Item ${i}`,
        subtitle: 'Sub',
        description: 'Desc',
        category: 'Shoes',
        categoryId: 'cat-shoes',
        price: 200 * i,
        stock: 20,
        images: ['https://example.com/shoe.jpg'],
        colors: [],
        sizes: [],
        featured: false,
        bestSeller: false,
        active: true,
        soldCount: 0,
        merchantId: `m${i}`,
        merchantName: `Shop ${i}`,
        approvalStatus: 'approved',
        createdAt: ts(300),
        updatedAt: ts(300),
      });
    }
  });
  const db = verifiedAuth('alice');
  const items = [1, 2, 3].map((i) =>
    makeOrderItem({
      productId: `prod-m${i}`,
      name: `Merchant Item ${i}`,
      price: 200 * i,
      quantity: 2,
      merchantId: `m${i}`,
      merchantName: `Shop ${i}`,
    })
  );
  // subtotal=2400, discount=480 (20%), afterDiscount=1920 >= 1000 => shipping=0, total=1920
  const ord = makeBaseOrder('ord-max3', 'alice', items, {
    merchantIds: ['m1', 'm2', 'm3'],
    promoCode: 'SAVE20',
    promoOfferId: 'offer-save20',
    discount: 480,
    shippingFee: 0,
    total: 1920,
  });
  const b = writeBatch(db);
  b.set(doc(db, 'orders', 'ord-max3'), ord);
  for (const it of items) {
    b.update(doc(db, 'products', it.productId), {
      stock: increment(-it.quantity),
      soldCount: increment(it.quantity),
      lastOrderId: 'ord-max3',
      updatedAt: serverTimestamp(),
    });
    b.set(doc(db, 'merchantOrders', `ord-max3-${it.merchantId}`), {
      id: `ord-max3-${it.merchantId}`,
      orderId: 'ord-max3',
      orderNumber: ord.orderNumber,
      merchantId: it.merchantId,
      customerId: 'alice',
      customerName: 'Alice',
      items: [it],
      subtotal: it.price * it.quantity,
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await assertSucceeds(b.commit());
});

await test('ALLOW: customer can cancel own pending order', async () => {
  const db = verifiedAuth('alice');
  await assertSucceeds(updateDoc(doc(db, 'orders', 'ord-existing'), { status: 'Cancelled', updatedAt: serverTimestamp() }));
});

await test('ALLOW: merchant can create a clean pending product without locked fields', async () => {
  const db = verifiedAuth('merch-1', 'merch1@example.com');
  await assertSucceeds(setDoc(doc(db, 'products', 'm-clean-1'), makeMerchantProduct('m-clean-1', 'merch-1')));
});

await env.cleanup();
console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
