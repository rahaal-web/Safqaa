import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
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

const anonDb = () => env.unauthenticatedContext().firestore();

function ts(secondsAgo = 0) {
  return Timestamp.fromMillis(Date.now() - secondsAgo * 1000);
}

let passed = 0;
async function test(name, fn) {
  await env.clearFirestore();
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

async function seedBaseFixtures() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins', 'offers-admin'), {
      uid: 'offers-admin',
      role: 'admin',
      permissions: ['manageOffers'],
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'admins', 'orders-admin'), {
      uid: 'orders-admin',
      role: 'admin',
      permissions: ['manageOrders'],
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'admins', 'products-admin'), {
      uid: 'products-admin',
      role: 'admin',
      permissions: ['manageProducts', 'manageMerchants'],
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'users', 'alice'), {
      uid: 'alice',
      displayName: 'Alice',
      email: 'alice@example.com',
      role: 'customer',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'users', 'merch-active'), {
      uid: 'merch-active',
      displayName: 'Active Merchant',
      email: 'merch-active@example.com',
      role: 'customer',
      isMerchant: true,
      merchantStatus: 'active',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'merchants', 'merch-active'), {
      userId: 'merch-active',
      storeName: 'Active Store',
      ownerName: 'Active Merchant',
      allowedCategoryIds: ['cat-shoes'],
      status: 'active',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'users', 'merch-susp'), {
      uid: 'merch-susp',
      displayName: 'Suspended Merchant',
      email: 'merch-susp@example.com',
      role: 'customer',
      isMerchant: true,
      merchantStatus: 'suspended',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'merchants', 'merch-susp'), {
      userId: 'merch-susp',
      storeName: 'Suspended Store',
      ownerName: 'Suspended Merchant',
      allowedCategoryIds: ['cat-shoes'],
      status: 'suspended',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'merchantApplications', 'merch-susp'), {
      userId: 'merch-susp',
      storeName: 'Suspended Store',
      ownerName: 'Suspended Merchant',
      phone: '01000000000',
      address: 'Cairo',
      requestedCategoryIds: ['cat-shoes'],
      status: 'approved',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'users', 'merch-revoked'), {
      uid: 'merch-revoked',
      displayName: 'Revoked Merchant',
      email: 'merch-revoked@example.com',
      role: 'customer',
      isMerchant: true,
      merchantStatus: 'revoked',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'merchants', 'merch-revoked'), {
      userId: 'merch-revoked',
      storeName: 'Revoked Store',
      ownerName: 'Revoked Merchant',
      allowedCategoryIds: ['cat-shoes'],
      status: 'revoked',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'products', 'prod-approved'), {
      id: 'prod-approved',
      name: 'Approved Shoe',
      subtitle: 'Approved',
      description: 'Live approved shoe.',
      category: 'Shoes',
      categoryId: 'cat-shoes',
      price: 500,
      stock: 10,
      images: ['https://example.com/1.jpg'],
      colors: [],
      sizes: ['42'],
      featured: false,
      bestSeller: false,
      active: true,
      soldCount: 0,
      merchantId: 'merch-active',
      merchantActive: true,
      approvalStatus: 'approved',
      hasPendingEdit: true,
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'products', 'prod-pending'), {
      id: 'prod-pending',
      name: 'Pending Shoe',
      subtitle: 'Pending',
      description: 'Pending approval shoe.',
      category: 'Shoes',
      categoryId: 'cat-shoes',
      price: 400,
      stock: 5,
      images: ['https://example.com/2.jpg'],
      colors: [],
      sizes: ['42'],
      featured: false,
      bestSeller: false,
      active: false,
      soldCount: 0,
      merchantId: 'merch-active',
      merchantActive: true,
      approvalStatus: 'pending',
      hasPendingEdit: false,
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'productPendingEdits', 'prod-approved'), {
      productId: 'prod-approved',
      merchantId: 'merch-active',
      pendingEdit: { name: 'Edited Shoe', price: 550 },
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'orders', 'ord-1'), {
      id: 'ord-1',
      orderNumber: 'SAFQA-1001',
      userId: 'alice',
      customerName: 'Alice',
      customerEmail: 'alice@example.com',
      customerPhone: '01012345678',
      shippingAddress: {
        fullName: 'Alice',
        phone: '01012345678',
        street: 'Tahrir St',
        city: 'Cairo',
        country: 'القاهرة',
      },
      paymentMethod: 'cod',
      paymentSummary: 'Cash on Delivery',
      items: [
        {
          productId: 'prod-approved',
          name: 'Approved Shoe',
          image: 'https://example.com/1.jpg',
          size: '42',
          colorName: 'Default',
          colorHex: '#111114',
          price: 500,
          quantity: 1,
        },
      ],
      subtotal: 500,
      discount: 0,
      shippingFee: 50,
      total: 550,
      status: 'Pending',
      stockRestored: false,
      promoUsageRestored: false,
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'merchantOrders', 'ord-1-merch-active'), {
      id: 'ord-1-merch-active',
      orderId: 'ord-1',
      orderNumber: 'SAFQA-1001',
      merchantId: 'merch-active',
      customerId: 'alice',
      customerName: 'Alice',
      items: [
        {
          productId: 'prod-approved',
          name: 'Approved Shoe',
          image: 'https://example.com/1.jpg',
          size: '42',
          colorName: 'Default',
          colorHex: '#111114',
          price: 500,
          quantity: 1,
        },
      ],
      subtotal: 500,
      status: 'Pending',
      createdAt: ts(60),
      updatedAt: ts(60),
    });
    await setDoc(doc(db, 'promoCodes', 'SAVE20'), {
      id: 'SAVE20',
      code: 'SAVE20',
      titleAr: 'خصم 20%',
      titleEn: '20% Off',
      discountType: 'percent',
      discountValue: 20,
      maxDiscount: 200,
      minOrderAmount: 100,
      active: true,
      usedCount: 2,
      totalDiscountGiven: 150,
      createdAt: ts(60),
      updatedAt: ts(60),
    });
  });
}

// Phase 1: Server-only orders & stock deduction
await test('Phase 1: client cannot create orders or merchantOrders', async () => {
  await seedBaseFixtures();
  const alice = verifiedAuth('alice');
  await assertFails(
    setDoc(doc(alice, 'orders', 'ord-client'), {
      id: 'ord-client',
      userId: 'alice',
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(alice, 'merchantOrders', 'ord-client-merch-active'), {
      id: 'ord-client-merch-active',
      orderId: 'ord-client',
      merchantId: 'merch-active',
      customerId: 'alice',
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
});

await test('Phase 1: client cannot deduct stock on products', async () => {
  await seedBaseFixtures();
  const alice = verifiedAuth('alice');
  await assertFails(
    updateDoc(doc(alice, 'products', 'prod-approved'), {
      stock: increment(-1),
      soldCount: increment(1),
      lastOrderId: 'ord-1',
      updatedAt: serverTimestamp(),
    })
  );
});

await test('Phase 1: neither customer nor admin can set order status=Cancelled directly via client SDK', async () => {
  await seedBaseFixtures();
  const alice = verifiedAuth('alice');
  const ordersAdmin = verifiedAuth('orders-admin');

  await assertFails(
    updateDoc(doc(alice, 'orders', 'ord-1'), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(ordersAdmin, 'orders', 'ord-1'), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    })
  );
  // Non-cancelled admin transition still works
  await assertSucceeds(
    updateDoc(doc(ordersAdmin, 'orders', 'ord-1'), {
      status: 'Confirmed',
      updatedAt: serverTimestamp(),
    })
  );
});

await test('Phase 1: server-only collections deny all client read/write', async () => {
  await seedBaseFixtures();
  const alice = verifiedAuth('alice');
  const admin = verifiedAuth('orders-admin');
  await assertFails(getDoc(doc(alice, 'serverRateLimits', 'alice')));
  await assertFails(setDoc(doc(admin, 'serverRateLimits', 'alice'), { count: 0 }));
  await assertFails(getDoc(doc(alice, 'serverOrderIdempotency', 'k1')));
});

// Phase 2: Promo codes restricted to manageOffers admin
await test('Phase 2: promoCodes readable/writable ONLY by manageOffers admin, counters immutable', async () => {
  await seedBaseFixtures();
  const anon = anonDb();
  const alice = verifiedAuth('alice');
  const ordersAdmin = verifiedAuth('orders-admin');
  const offersAdmin = verifiedAuth('offers-admin');

  await assertFails(getDoc(doc(anon, 'promoCodes', 'SAVE20')));
  await assertFails(getDoc(doc(alice, 'promoCodes', 'SAVE20')));
  await assertFails(getDoc(doc(ordersAdmin, 'promoCodes', 'SAVE20')));
  await assertSucceeds(getDoc(doc(offersAdmin, 'promoCodes', 'SAVE20')));

  // Admin can update active flag without modifying counters
  await assertSucceeds(
    updateDoc(doc(offersAdmin, 'promoCodes', 'SAVE20'), {
      active: false,
      updatedAt: serverTimestamp(),
    })
  );

  // Admin cannot forge usedCount or totalDiscountGiven
  await assertFails(
    updateDoc(doc(offersAdmin, 'promoCodes', 'SAVE20'), {
      usedCount: 999,
      updatedAt: serverTimestamp(),
    })
  );

  // Offers can no longer contain code field
  await assertFails(
    setDoc(doc(offersAdmin, 'offers', 'off-bad'), {
      id: 'off-bad',
      title: 'Legacy Offer',
      subtitle: 'Should fail with code field',
      code: 'BADCODE',
      discountPercent: 10,
      category: 'All',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
});

// Phase 3: Public products & private pendingEdits & suspended/revoked merchant delete block
await test('Phase 3: public can read/list ONLY approved, active products from active merchants', async () => {
  await seedBaseFixtures();
  const anon = anonDb();
  const merch = verifiedAuth('merch-active');
  const prodAdmin = verifiedAuth('products-admin');

  await assertSucceeds(getDoc(doc(anon, 'products', 'prod-approved')));
  await assertFails(getDoc(doc(anon, 'products', 'prod-pending')));

  // Unfiltered public list fails; filtered approved+active+merchantActive succeeds
  await assertFails(getDocs(collection(anon, 'products')));
  const pubSnap = await assertSucceeds(
    getDocs(
      query(
        collection(anon, 'products'),
        where('active', '==', true),
        where('approvalStatus', '==', 'approved'),
        where('merchantActive', '==', true)
      )
    )
  );
  assert.equal(pubSnap.size, 1);

  // Owning merchant & admin can read pending product
  await assertSucceeds(getDoc(doc(merch, 'products', 'prod-pending')));
  await assertSucceeds(getDoc(doc(prodAdmin, 'products', 'prod-pending')));
});

await test('Phase 3: productPendingEdits is private to owning merchant and admins', async () => {
  await seedBaseFixtures();
  const anon = anonDb();
  const alice = verifiedAuth('alice');
  const merch = verifiedAuth('merch-active');
  const prodAdmin = verifiedAuth('products-admin');

  await assertFails(getDoc(doc(anon, 'productPendingEdits', 'prod-approved')));
  await assertFails(getDoc(doc(alice, 'productPendingEdits', 'prod-approved')));
  await assertSucceeds(getDoc(doc(merch, 'productPendingEdits', 'prod-approved')));
  await assertSucceeds(getDoc(doc(prodAdmin, 'productPendingEdits', 'prod-approved')));

  // Public product doc cannot contain inline pendingEdit map
  await assertFails(
    updateDoc(doc(merch, 'products', 'prod-approved'), {
      pendingEdit: { name: 'Leak' },
      hasPendingEdit: true,
      updatedAt: serverTimestamp(),
    })
  );
});

await test('Phase 3: suspended or revoked merchant cannot delete user, merchant, or application docs', async () => {
  await seedBaseFixtures();
  const susp = verifiedAuth('merch-susp');
  const rev = verifiedAuth('merch-revoked');
  const alice = verifiedAuth('alice');

  await assertFails(deleteDoc(doc(susp, 'users', 'merch-susp')));
  await assertFails(deleteDoc(doc(susp, 'merchants', 'merch-susp')));
  await assertFails(deleteDoc(doc(susp, 'merchantApplications', 'merch-susp')));

  await assertFails(deleteDoc(doc(rev, 'users', 'merch-revoked')));
  await assertFails(deleteDoc(doc(rev, 'merchants', 'merch-revoked')));

  // Regular non-merchant customer can still delete own user doc
  await assertSucceeds(deleteDoc(doc(alice, 'users', 'alice')));
});

await env.cleanup();
console.log(`\nALL ${passed} FIRESTORE RULE TEST GROUPS PASSED.`);
