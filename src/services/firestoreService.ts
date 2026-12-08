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
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PRODUCT_TYPES,
  LAUNCH_CATEGORIES,
  LAUNCH_COUNTRIES,
  LAUNCH_OFFERS,
  LAUNCH_PRODUCTS,
} from '../data/catalogSeed';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from '../lib/firebase';
import {
  Address,
  AdminGrant,
  AdminPermissionKey,
  CartItem,
  Category,
  CountrySetting,
  Offer,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductTypeDefinition,
  StoreConfig,
  SupportTicket,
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
  'viewAnalytics',
  'manageAdmins',
];

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(150));
    const snap = await getDocs(q);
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
  for (const cat of LAUNCH_CATEGORIES) {
    const refCat = doc(db, 'categories', cat.id);
    batch.set(refCat, {
      ...cat,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const country of LAUNCH_COUNTRIES) {
    const refCountry = doc(db, 'countries', country.id);
    batch.set(refCountry, {
      ...country,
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
    shippingFee: existingConfig?.shippingFee ?? 20,
    freeShippingThreshold: existingConfig?.freeShippingThreshold ?? 350,
    seeded: true,
    brandNameEn: existingConfig?.brandNameEn ?? 'Safqa',
    brandNameAr: existingConfig?.brandNameAr ?? 'صفقة',
    browserTitleEn: existingConfig?.browserTitleEn ?? 'Safqa · Multi-Category Store',
    browserTitleAr: existingConfig?.browserTitleAr ?? 'صفقة · متجر صفقة الشامل',
    defaultPageTitleEn: existingConfig?.defaultPageTitleEn ?? 'Shop Smart Deals',
    defaultPageTitleAr: existingConfig?.defaultPageTitleAr ?? 'تسوق أفضل العروض',
    siteDescriptionEn:
      existingConfig?.siteDescriptionEn ??
      'Safqa (صفقة) — Multi-category shopping across Footwear, Fashion, Electronics, Supermarket & Daily Deals.',
    siteDescriptionAr:
      existingConfig?.siteDescriptionAr ??
      'صفقة — متجر شامل للأحذية والملابس والإلكترونيات والسوبر ماركت مع توصيل سريع.',
    logoUrl: existingConfig?.logoUrl ?? '',
    faviconUrl: existingConfig?.faviconUrl ?? '',
    contactEmail: existingConfig?.contactEmail ?? 'support@safqa.store',
    contactPhone: existingConfig?.contactPhone ?? '+20 100 000 0000',
    contactAddress: existingConfig?.contactAddress ?? 'Cairo · Riyadh · Dubai',
    socialLinks: existingConfig?.socialLinks ?? {},
    homeSections: (existingConfig?.homeSections ?? DEFAULT_HOME_SECTIONS).map((sec) => {
      if (sec.id === 'categories') {
        return {
          ...sec,
          buttonLabelEn:
            sec.buttonLabelEn ||
            existingConfig?.categoriesBtnLabelEn ||
            'Safqa Categories',
          buttonLabelAr:
            sec.buttonLabelAr ||
            existingConfig?.categoriesBtnLabelAr ||
            'أقسام صفقة',
          buttonColor:
            sec.buttonColor || existingConfig?.categoriesBtnColor || '#DF1B33',
          buttonStyle:
            sec.buttonStyle || existingConfig?.categoriesBtnStyle || 'accent',
        };
      }
      if (sec.id === 'hero_offers') {
        return {
          ...sec,
          defaultLanguage:
            sec.defaultLanguage || existingConfig?.defaultLanguage || 'en',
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
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function seedCategoriesAndCountriesAdmin(): Promise<void> {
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

export async function seedMissingDepartmentProductsAdmin(existingIds: Set<string>): Promise<number> {
  const missing = LAUNCH_PRODUCTS.filter((p) => !existingIds.has(p.id));
  if (missing.length === 0) return 0;
  const batch = writeBatch(db);
  for (const prod of missing) {
    batch.set(doc(db, 'products', prod.id), {
      ...prod,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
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
    const isAdminEmail =
      Boolean(params.email) && params.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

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

export async function getAdminAccess(
  uid: string,
  email?: string | null
): Promise<{
  isAdmin: boolean;
  isSuperAdmin: boolean;
  permissions: AdminPermissionKey[];
}> {
  if (email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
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
      : Array.isArray(grant.permissions) && grant.permissions.length > 0
      ? grant.permissions
      : ALL_ADMIN_PERMISSIONS;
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
      size: clampString(item.size, 40),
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

  const cleanAddress: Omit<Address, 'id' | 'label' | 'isDefault'> = {
    fullName: clampString(orderInput.shippingAddress.fullName, 120),
    phone: clampString(orderInput.shippingAddress.phone, 40),
    street: clampString(orderInput.shippingAddress.street, 240),
    building: clampString(orderInput.shippingAddress.building || '', 40),
    apartment: clampString(orderInput.shippingAddress.apartment || '', 40),
    landmark: clampString(orderInput.shippingAddress.landmark || '', 120),
    city: clampString(orderInput.shippingAddress.city, 80),
    postalCode: clampString(orderInput.shippingAddress.postalCode || '', 30),
    country: clampString(orderInput.shippingAddress.country, 80),
    countryCode: clampString(orderInput.shippingAddress.countryCode || orderInput.countryCode || '', 10),
  };
  if (typeof orderInput.shippingAddress.lat === 'number') {
    cleanAddress.lat = orderInput.shippingAddress.lat;
  }
  if (typeof orderInput.shippingAddress.lng === 'number') {
    cleanAddress.lng = orderInput.shippingAddress.lng;
  }

  const orderData: Order = {
    ...orderInput,
    id: orderId,
    orderNumber,
    status: 'Pending',
    customerName: clampString(orderInput.customerName, 120),
    customerEmail: clampString(orderInput.customerEmail || '', 200),
    customerPhone: clampString(orderInput.customerPhone || cleanAddress.phone, 40),
    countryCode: clampString(orderInput.countryCode || cleanAddress.countryCode || '', 10),
    currencySymbol: clampString(orderInput.currencySymbol || '$', 16),
    paymentSummary: clampString(orderInput.paymentSummary, 120),
    promoCode: clampString(orderInput.promoCode || '', 40),
    shippingAddress: cleanAddress,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderData);

    const qtyByProduct = new Map<string, number>();
    for (const item of orderInput.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
    }

    qtyByProduct.forEach((qty, productId) => {
      const prod = currentProducts.find((p) => p.id === productId);
      if (prod && prod.stock >= qty) {
        const deduct = Math.min(20, qty);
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
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(120));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(120));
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
    const status = product.status || (product.active ? 'published' : 'draft');
    const cleanData: Record<string, unknown> = {
      id: product.id,
      name: clampString(product.name, 140),
      subtitle: clampString(product.subtitle || product.category, 160),
      description: clampString(product.description, 3000),
      category: clampString(product.category, 60) || 'General',
      categoryId: clampString(product.categoryId || '', 128),
      subcategory: clampString(product.subcategory || '', 80),
      brand: clampString(product.brand || '', 80),
      sku: clampString(product.sku || '', 64),
      productType: product.productType || 'general',
      attributes: product.attributes || {},
      status,
      availability: product.availability || (Number(product.stock) > 0 ? 'in_stock' : 'out_of_stock'),
      sortOrder: Math.max(0, Math.floor(Number(product.sortOrder ?? 100))),
      seoTitle: clampString(product.seoTitle || '', 160),
      seoDescription: clampString(product.seoDescription || '', 320),
      seoKeywords: clampString(product.seoKeywords || '', 240),
      price: Number(product.price),
      compareAtPrice: Number(product.compareAtPrice || 0),
      stock: Math.max(0, Math.floor(Number(product.stock))),
      images: product.images.slice(0, 8).map((u) => clampString(u, 1000)),
      colors: product.colors.slice(0, 10),
      sizes: product.sizes.slice(0, 20).map((s) => clampString(s, 40)).filter(Boolean),
      featured: Boolean(product.featured),
      bestSeller: Boolean(product.bestSeller),
      active: status === 'published' && Boolean(product.active),
      rating: Number(product.rating ?? 4.8),
      soldCount: Math.max(0, Math.floor(Number(product.soldCount || 0))),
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
        await updateDoc(prodRef, cleanData);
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

export async function saveCategoryAdmin(
  cat: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `categories/${cat.id}`;
  try {
    const validVariant =
      cat.designVariant === 'layout_2' || cat.designVariant === 'layout_3'
        ? cat.designVariant
        : 'layout_1';
    const validBgMode =
      cat.backgroundMode === 'image' || cat.backgroundMode === 'color'
        ? cat.backgroundMode
        : 'preset';
    const bgOpacityRaw = Number(cat.backgroundOpacity);
    const cleanBgOpacity = Number.isFinite(bgOpacityRaw)
      ? Math.min(100, Math.max(0, Math.round(bgOpacityRaw)))
      : 85;
    const bgBlurRaw = Number(cat.backgroundBlur);
    const cleanBgBlur = Number.isFinite(bgBlurRaw)
      ? Math.min(24, Math.max(0, Math.round(bgBlurRaw)))
      : 0;
    const cleanData = {
      id: cat.id,
      nameEn: clampString(cat.nameEn, 80),
      nameAr: clampString(cat.nameAr, 80),
      descriptionEn: clampString(cat.descriptionEn || '', 300),
      descriptionAr: clampString(cat.descriptionAr || '', 300),
      iconName: clampString(cat.iconName || 'Package', 50),
      iconUrl: clampString(cat.iconUrl || '', 1000),
      bannerImage: clampString(cat.bannerImage || '', 1000),
      accentColor: clampString(cat.accentColor || '#DF1B33', 20),
      productType: cat.productType || 'general',
      designVariant: validVariant,
      backgroundMode: validBgMode,
      backgroundPreset: clampString(cat.backgroundPreset || 'auto', 60),
      backgroundValue: clampString(cat.backgroundValue || '', 1000),
      backgroundOpacity: cleanBgOpacity,
      backgroundBlur: cleanBgBlur,
      subcategories: (cat.subcategories || []).slice(0, 30).map((s) => clampString(s, 60)).filter(Boolean),
      sortOrder: Math.min(10000, Math.max(0, Math.floor(Number(cat.sortOrder ?? 1)))),
      active: Boolean(cat.active),
      showOnHome: Boolean(cat.showOnHome),
      updatedAt: serverTimestamp(),
    };
    const catRef = doc(db, 'categories', cat.id);
    if (isNew) {
      await setDoc(catRef, {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(catRef);
      if (existingSnap.exists()) {
        await updateDoc(catRef, cleanData);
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
    const rawDial = clampString(country.dialCode, 10);
    const normalizedDial =
      rawDial && rawDial !== '+'
        ? rawDial.startsWith('+')
          ? rawDial
          : `+${rawDial}`
        : '+1';

    const cleanData = {
      id: country.id,
      code: clampString(country.code.toUpperCase(), 5),
      nameEn: clampString(country.nameEn, 80),
      nameAr: clampString(country.nameAr, 80),
      flag: clampString(country.flag || '🌍', 16) || '🌍',
      dialCode: clampString(normalizedDial, 10),
      currencyCode: clampString(country.currencyCode.toUpperCase(), 10),
      currencySymbol: clampString(country.currencySymbol, 16) || '$',
      shippingFee: Math.min(100000, Math.max(0, Number(country.shippingFee) || 0)),
      freeShippingThreshold: Math.min(
        10000000,
        Math.max(0, Number(country.freeShippingThreshold) || 0)
      ),
      minOrderAmount: Math.min(10000000, Math.max(0, Number(country.minOrderAmount) || 0)),
      centerLat: Math.min(90, Math.max(-90, Number.isFinite(parsedLat) ? parsedLat : 30.0444)),
      centerLng: Math.min(180, Math.max(-180, Number.isFinite(parsedLng) ? parsedLng : 31.2357)),
      deliveryRadiusKm: Math.min(25000, Math.max(1, Number(country.deliveryRadiusKm) || 400)),
      deliveryZones: (country.deliveryZones || [])
        .slice(0, 100)
        .map((z) => clampString(z, 60))
        .filter(Boolean),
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
    const cleanProductIds = (offer.productIds || []).slice(0, 30).filter(Boolean);
    const primaryProd = offer.productId || cleanProductIds[0] || '';
    const cleanData = {
      id: offer.id,
      title: clampString(offer.title, 120),
      subtitle: clampString(offer.subtitle, 240),
      offerType: offer.offerType || (primaryProd ? 'product' : 'standalone'),
      code: clampString(offer.code || '', 40).toUpperCase(),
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
        await updateDoc(offerRef, cleanData);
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

export async function updateStoreConfigAdmin(config: Omit<StoreConfig, 'updatedAt'>): Promise<void> {
  try {
    const baseSections =
      config.homeSections && config.homeSections.length > 0
        ? config.homeSections
        : DEFAULT_HOME_SECTIONS;
    const btnLabelEn =
      clampString(config.categoriesBtnLabelEn ?? 'Safqa Categories', 60) || 'Safqa Categories';
    const btnLabelAr =
      clampString(config.categoriesBtnLabelAr ?? 'أقسام صفقة', 60) || 'أقسام صفقة';
    const btnColor = clampString(config.categoriesBtnColor ?? '#DF1B33', 20) || '#DF1B33';
    const btnStyle =
      config.categoriesBtnStyle === 'dark' || config.categoriesBtnStyle === 'soft'
        ? config.categoriesBtnStyle
        : 'accent';

    const defaultLang = config.defaultLanguage === 'ar' ? 'ar' : 'en';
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

    const mergedSections = baseSections.slice(0, 20).map((sec) => {
      if (sec.id === 'categories') {
        return {
          ...sec,
          buttonLabelEn: btnLabelEn,
          buttonLabelAr: btnLabelAr,
          buttonColor: btnColor,
          buttonStyle: btnStyle,
        };
      }
      if (sec.id === 'hero_offers') {
        return {
          ...sec,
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

    await setDoc(doc(db, 'storeConfig', 'general'), {
      shippingFee: Number(config.shippingFee),
      freeShippingThreshold: Number(config.freeShippingThreshold),
      seeded: Boolean(config.seeded),
      brandNameEn: clampString(config.brandNameEn ?? 'Safqa', 60) || 'Safqa',
      brandNameAr: clampString(config.brandNameAr ?? 'صفقة', 60) || 'صفقة',
      browserTitleEn: clampString(config.browserTitleEn ?? 'Safqa · Multi-Category Store', 120),
      browserTitleAr: clampString(config.browserTitleAr ?? 'صفقة · متجر صفقة الشامل', 120),
      defaultPageTitleEn: clampString(config.defaultPageTitleEn ?? 'Shop Smart Deals', 120),
      defaultPageTitleAr: clampString(config.defaultPageTitleAr ?? 'تسوق أفضل العروض', 120),
      siteDescriptionEn: clampString(config.siteDescriptionEn ?? '', 320),
      siteDescriptionAr: clampString(config.siteDescriptionAr ?? '', 320),
      logoUrl: clampString(config.logoUrl ?? '', 1000),
      faviconUrl: clampString(config.faviconUrl ?? '', 1000),
      contactEmail: clampString(config.contactEmail ?? '', 200),
      contactPhone: clampString(config.contactPhone ?? '', 40),
      contactAddress: clampString(config.contactAddress ?? '', 240),
      socialLinks: config.socialLinks || {},
      homeSections: mergedSections,
      defaultCountryCode: clampString(config.defaultCountryCode || 'EG', 10),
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

const FIRESTORE_ASSET_PREFIX = 'firestore-asset://';
const MAX_CHUNK_CHARS = 500000;
const MAX_CHUNKS = 20;

const resolvedAssetCache = new Map<string, string>();
const pendingAssetReads = new Map<string, Promise<string>>();

function inferAssetMimeType(file: File): string {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.woff2')) return 'font/woff2';
  if (lower.endsWith('.woff')) return 'font/woff';
  if (lower.endsWith('.ttf')) return 'font/ttf';
  if (lower.endsWith('.otf')) return 'font/otf';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.ico')) return 'image/x-icon';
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

async function compressImageIfNeeded(file: File, maxDim = 900): Promise<{ buffer: ArrayBuffer; mimeType: string }> {
  const mime = inferAssetMimeType(file);
  if (
    !mime.startsWith('image/') ||
    mime === 'image/svg+xml' ||
    mime === 'image/x-icon' ||
    file.size <= 320 * 1024
  ) {
    return { buffer: await file.arrayBuffer(), mimeType: mime };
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
    if (!ctx) return { buffer: await file.arrayBuffer(), mimeType: mime };
    ctx.drawImage(img, 0, 0, width, height);
    const outMime = mime === 'image/png' ? 'image/png' : 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outMime, 0.85)
    );
    if (!blob) return { buffer: await file.arrayBuffer(), mimeType: mime };
    return { buffer: await blob.arrayBuffer(), mimeType: outMime };
  } catch {
    return { buffer: await file.arrayBuffer(), mimeType: mime };
  }
}

async function saveAssetToFirestore(
  file: File,
  folder: 'branding' | 'fonts' | 'products' | 'categories' | 'offers',
  onProgress?: (pct: number) => void
): Promise<string> {
  onProgress?.(20);
  const { buffer, mimeType } =
    folder === 'fonts'
      ? { buffer: await file.arrayBuffer(), mimeType: inferAssetMimeType(file) }
      : await compressImageIfNeeded(file, folder === 'branding' ? 600 : 1000);

  const base64 = arrayBufferToBase64(buffer);
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += MAX_CHUNK_CHARS) {
    chunks.push(base64.slice(i, i + MAX_CHUNK_CHARS));
  }

  if (chunks.length === 0) {
    throw new Error('Selected file is empty.');
  }
  if (chunks.length > MAX_CHUNKS) {
    throw new Error('File is too large (max ~7 MB). Please use a smaller or .woff2 file.');
  }

  const baseId = `asset-${folder}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cleanFileName = clampString(file.name.replace(/[^a-zA-Z0-9._-]/g, '_'), 120) || 'asset';
  const cleanMime = clampString(mimeType, 80) || 'application/octet-stream';

  onProgress?.(45);
  try {
    for (let start = 0; start < chunks.length; start += 5) {
      const batch = writeBatch(db);
      const end = Math.min(chunks.length, start + 5);
      for (let i = start; i < end; i++) {
        const docId = i === 0 ? baseId : `${baseId}_c${i}`;
        batch.set(doc(db, 'storeAssets', docId), {
          id: docId,
          folder,
          fileName: cleanFileName,
          mimeType: cleanMime,
          chunkIndex: i,
          chunkCount: chunks.length,
          data: chunks[i],
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      onProgress?.(45 + Math.round((end / chunks.length) * 50));
    }

    const bytes = new Uint8Array(buffer);
    const objectUrl = URL.createObjectURL(new Blob([bytes], { type: cleanMime }));
    const refUrl = `${FIRESTORE_ASSET_PREFIX}${baseId}`;
    resolvedAssetCache.set(refUrl, objectUrl);
    onProgress?.(100);
    return refUrl;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `storeAssets/${baseId}`);
  }
}

export async function resolveStoreAssetUrl(rawUrl: string | undefined): Promise<string> {
  const url = (rawUrl ?? '').trim();
  if (!url) return '';
  if (!url.startsWith(FIRESTORE_ASSET_PREFIX)) {
    if (url.startsWith('/src/assets/') || url.startsWith('/assets/')) {
      const base = import.meta.env.BASE_URL || '/';
      const cleanBase = base.endsWith('/') ? base : `${base}/`;
      return `${cleanBase}${url.slice(1)}`;
    }
    return url;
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

function tryUploadToFirebaseStorage(
  file: File,
  storagePath: string,
  onProgress?: (pct: number) => void
): Promise<string> {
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
  folder: 'branding' | 'fonts' | 'categories' | 'offers',
  onProgress?: (pct: number) => void
): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  try {
    return await tryUploadToFirebaseStorage(file, `${folder}/${Date.now()}_${safeName}`, onProgress);
  } catch {
    return await saveAssetToFirestore(file, folder, onProgress);
  }
}

export async function compressBackgroundImageFile(
  file: File,
  maxDim = 1280
): Promise<{ file: File; originalBytes: number; compressedBytes: number }> {
  const originalBytes = file.size;
  const mime = inferAssetMimeType(file);
  if (!mime.startsWith('image/') || mime === 'image/svg+xml' || mime === 'image/x-icon') {
    return { file, originalBytes, compressedBytes: originalBytes };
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
    if (!ctx) return { file, originalBytes, compressedBytes: originalBytes };
    ctx.drawImage(img, 0, 0, width, height);

    const encode = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), type, quality));

    let blob = await encode('image/webp', 0.78);
    if (blob && blob.size > 380 * 1024) {
      const smaller = await encode('image/webp', 0.62);
      if (smaller && smaller.size < blob.size) blob = smaller;
    }
    if (!blob || blob.type === 'image/png') {
      const jpegBlob = await encode('image/jpeg', 0.78);
      if (jpegBlob && (!blob || jpegBlob.size < blob.size)) blob = jpegBlob;
    }

    if (!blob || blob.size >= originalBytes) {
      return { file, originalBytes, compressedBytes: originalBytes };
    }

    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'background';
    const compressedFile = new File([blob], `${baseName}.${ext}`, { type: blob.type });
    return { file: compressedFile, originalBytes, compressedBytes: compressedFile.size };
  } catch {
    return { file, originalBytes, compressedBytes: originalBytes };
  }
}

export async function uploadCompressedCategoryBackground(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ url: string; originalBytes: number; compressedBytes: number }> {
  onProgress?.(10);
  const { file: compressed, originalBytes, compressedBytes } = await compressBackgroundImageFile(file, 1280);
  // Save directly in existing Firestore storeAssets collection (no paid Firebase Storage plan needed)
  const url = await saveAssetToFirestore(compressed, 'categories', onProgress);
  return { url, originalBytes, compressedBytes };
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
