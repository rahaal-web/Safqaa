import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { LAUNCH_OFFERS, LAUNCH_PRODUCTS } from '../data/catalogSeed';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from '../lib/firebase';
import {
  Address,
  CartItem,
  Offer,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  StoreConfig,
  SupportTicket,
  UserProfile,
} from '../types/store';

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchOffers(): Promise<Offer[]> {
  try {
    const q = query(collection(db, 'offers'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Offer), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'offers');
  }
}

export async function fetchStoreConfig(): Promise<StoreConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'storeConfig', 'general'));
    return snap.exists() ? (snap.data() as StoreConfig) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'storeConfig/general');
  }
}

export async function seedInitialCatalog(force = false): Promise<void> {
  const existingConfig = await fetchStoreConfig();
  if (existingConfig?.seeded && !force) {
    return;
  }
  const batch = writeBatch(db);
  for (const prod of LAUNCH_PRODUCTS) {
    const refDoc = doc(db, 'products', prod.id);
    batch.set(refDoc, {
      ...prod,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const offer of LAUNCH_OFFERS) {
    const refOffer = doc(db, 'offers', offer.id);
    batch.set(refOffer, {
      ...offer,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'storeConfig', 'general'), {
    shippingFee: 20,
    freeShippingThreshold: 350,
    seeded: true,
    brandNameEn: 'Safqa',
    brandNameAr: 'صفقة',
    logoUrl: '',
    arabicFontName: 'Cairo',
    arabicFontUrl: '',
    englishFontName: 'Outfit',
    englishFontUrl: '',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function upsertUserProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const userRef = doc(db, 'users', params.uid);
    const snap = await getDoc(userRef);
    const isAdminEmail = params.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      return existing;
    }
    const newProfile: UserProfile = {
      uid: params.uid,
      displayName: clampString(params.displayName || 'Safqa Member', 100),
      email: clampString(params.email, 200),
      photoURL: clampString(params.photoURL || '', 1000),
      role: isAdminEmail ? 'admin' : 'customer',
      preferredPayment: 'card',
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
        createdAt: serverTimestamp(),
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
  if (updates.photoURL !== undefined) {
    payload.photoURL = clampString(updates.photoURL, 1000);
  }
  if (updates.preferredPayment !== undefined) {
    payload.preferredPayment = updates.preferredPayment;
  }
  if (updates.savedCardHint !== undefined) {
    payload.savedCardHint = clampString(updates.savedCardHint, 40);
  }
  if (updates.notificationsEnabled !== undefined) {
    payload.notificationsEnabled = updates.notificationsEnabled;
  }
  if (updates.addresses !== undefined) {
    payload.addresses = updates.addresses.slice(0, 10);
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkIsAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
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
      name: clampString(item.name, 100),
      image: clampString(item.image, 1000),
      price: Number(item.price),
      size: clampString(item.size, 20),
      colorName: clampString(item.colorName, 40),
      colorHex: clampString(item.colorHex, 20),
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
  orderInput: Omit<Order, 'id' | 'orderNumber' | 'status' | 'createdAt' | 'updatedAt'>,
  currentProducts: Product[],
  cartItemIds: string[]
): Promise<Order> {
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const orderNumber = `SAFQA-${Math.floor(1000 + Math.random() * 9000)}`;
  const path = `orders/${orderId}`;

  const orderData: Order = {
    ...orderInput,
    id: orderId,
    orderNumber,
    status: 'Pending',
    customerName: clampString(orderInput.customerName, 120),
    customerEmail: clampString(orderInput.customerEmail, 200),
    paymentSummary: clampString(orderInput.paymentSummary, 120),
    promoCode: clampString(orderInput.promoCode || '', 40),
    shippingAddress: {
      fullName: clampString(orderInput.shippingAddress.fullName, 120),
      phone: clampString(orderInput.shippingAddress.phone, 40),
      street: clampString(orderInput.shippingAddress.street, 240),
      city: clampString(orderInput.shippingAddress.city, 80),
      postalCode: clampString(orderInput.shippingAddress.postalCode, 30),
      country: clampString(orderInput.shippingAddress.country, 80),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderData);

    // Aggregate quantities per productId so each product doc is updated once
    const qtyByProduct = new Map<string, number>();
    for (const item of orderInput.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
    }

    qtyByProduct.forEach((qty, productId) => {
      const prod = currentProducts.find((p) => p.id === productId);
      if (prod && prod.stock >= qty) {
        const deduct = Math.min(10, qty);
        batch.update(doc(db, 'products', productId), {
          stock: Math.max(0, Math.floor(prod.stock - deduct)),
          soldCount: Math.floor((prod.soldCount || 0) + deduct),
          updatedAt: serverTimestamp(),
        });
      }
    });

    cartItemIds.forEach((itemId) => {
      batch.delete(doc(db, 'users', orderInput.userId, 'cartItems', itemId));
    });

    await batch.commit();
    return orderData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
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

export async function cancelPendingOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Operations
// ---------------------------------------------------------------------------

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  try {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function saveProductAdmin(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const cleanData = {
      id: product.id,
      name: clampString(product.name, 100),
      subtitle: clampString(product.subtitle, 120),
      description: clampString(product.description, 2000),
      category: product.category,
      price: Number(product.price),
      compareAtPrice: Number(product.compareAtPrice || 0),
      stock: Math.max(0, Math.floor(Number(product.stock))),
      images: product.images.slice(0, 8).map((u) => clampString(u, 1000)),
      colors: product.colors.slice(0, 10),
      sizes: product.sizes.slice(0, 16),
      featured: Boolean(product.featured),
      bestSeller: Boolean(product.bestSeller),
      active: Boolean(product.active),
      rating: Number(product.rating ?? 4.8),
      soldCount: Math.max(0, Math.floor(Number(product.soldCount || 0))),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'products', product.id), {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', product.id), cleanData);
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

export async function updateOrderStatusAdmin(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveOfferAdmin(
  offer: Omit<Offer, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `offers/${offer.id}`;
  try {
    const cleanData = {
      id: offer.id,
      title: clampString(offer.title, 100),
      subtitle: clampString(offer.subtitle, 160),
      code: clampString(offer.code || '', 40).toUpperCase(),
      discountPercent: Math.min(90, Math.max(0, Number(offer.discountPercent))),
      productId: clampString(offer.productId || '', 128),
      bannerImage: clampString(offer.bannerImage || '', 1000),
      category: offer.category,
      active: Boolean(offer.active),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'offers', offer.id), {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'offers', offer.id), cleanData);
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

export async function updateStoreConfigAdmin(config: Omit<StoreConfig, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'storeConfig', 'general'), {
      shippingFee: Number(config.shippingFee),
      freeShippingThreshold: Number(config.freeShippingThreshold),
      seeded: Boolean(config.seeded),
      brandNameEn: clampString(config.brandNameEn ?? 'Safqa', 60) || 'Safqa',
      brandNameAr: clampString(config.brandNameAr ?? 'صفقة', 60) || 'صفقة',
      logoUrl: clampString(config.logoUrl ?? '', 1000),
      arabicFontName: clampString(config.arabicFontName ?? 'Cairo', 80),
      arabicFontUrl: clampString(config.arabicFontUrl ?? '', 1000),
      englishFontName: clampString(config.englishFontName ?? 'Outfit', 80),
      englishFontUrl: clampString(config.englishFontUrl ?? '', 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeConfig/general');
  }
}

export function uploadStoreAsset(
  file: File,
  folder: 'branding' | 'fonts',
  onProgress?: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(storage, `${folder}/${Date.now()}_${safeName}`);
    const task = uploadBytesResumable(storageRef, file);

    task.on(
      'state_changed',
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress?.(pct);
      },
      (error) => reject(error),
      async () => {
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

export async function createSupportTicket(params: {
  userId: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const id = `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `supportTickets/${id}`;
  try {
    await setDoc(doc(db, 'supportTickets', id), {
      id,
      userId: params.userId,
      email: clampString(params.email, 200),
      subject: clampString(params.subject, 150),
      message: clampString(params.message, 2000),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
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

export function uploadProductImage(
  file: File,
  productId: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(storage, `products/${productId}/${Date.now()}_${safeName}`);
    const task = uploadBytesResumable(storageRef, file);

    task.on(
      'state_changed',
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress?.(pct);
      },
      (error) => reject(error),
      async () => {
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
