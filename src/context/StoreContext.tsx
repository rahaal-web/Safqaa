import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { LAUNCH_OFFERS, LAUNCH_PRODUCTS } from '../data/catalogSeed';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../lib/firebase';
import {
  cancelPendingOrder,
  checkIsAdmin,
  clearUserCart,
  createOrderWithStockUpdate,
  fetchOffers,
  fetchProducts,
  fetchStoreConfig,
  fetchUserCart,
  fetchUserOrders,
  fetchUserWishlist,
  removeCartItem,
  saveCartItem,
  seedInitialCatalog,
  toggleWishlistDoc,
  updateUserProfile,
  upsertUserProfile,
} from '../services/firestoreService';
import { getTranslations, TranslationBundle } from '../i18n/translations';
import {
  Address,
  AppLanguage,
  AppPage,
  CartItem,
  Offer,
  Order,
  PaymentMethod,
  Product,
  ProductColor,
  ProfileSubView,
  SneakerCategory,
  StoreConfig,
  UserProfile,
} from '../types/store';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface StoreContextValue {
  // Language & i18n
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  isRtl: boolean;
  t: TranslationBundle;

  // Navigation
  currentPage: AppPage;
  selectedProductId: string | null;
  selectedCategory: 'All' | SneakerCategory;
  searchQuery: string;
  profileSubView: ProfileSubView;
  navigate: (
    page: AppPage,
    opts?: {
      productId?: string;
      category?: 'All' | SneakerCategory;
      search?: string;
      profileSubView?: ProfileSubView;
    }
  ) => void;
  setSelectedCategory: (cat: 'All' | SneakerCategory) => void;
  setSearchQuery: (q: string) => void;
  setProfileSubView: (view: ProfileSubView) => void;
  goBack: () => void;

  // Auth & Profile
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  authLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    name: string,
    email: string,
    pass: string
  ) => Promise<{ ok: boolean; error?: string; needsVerification?: boolean }>;
  resendVerification: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveProfileChanges: (updates: {
    displayName?: string;
    preferredPayment?: PaymentMethod;
    savedCardHint?: string;
    notificationsEnabled?: boolean;
    addresses?: Address[];
  }) => Promise<void>;

  // Catalog & Storefront
  catalogLoading: boolean;
  catalogError: string | null;
  catalogSeeded: boolean;
  products: Product[];
  offers: Offer[];
  storeConfig: StoreConfig;
  refreshCatalog: () => Promise<void>;
  publishLaunchCatalog: () => Promise<void>;

  // Cart & Wishlist
  cart: CartItem[];
  wishlistIds: string[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (
    product: Product,
    size: string,
    color: ProductColor,
    quantity?: number
  ) => Promise<void>;
  updateCartQuantity: (itemId: string, delta: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;

  // Orders
  orders: Order[];
  ordersLoading: boolean;
  refreshOrders: () => Promise<void>;
  placeOrder: (params: {
    shippingAddress: Omit<Address, 'id' | 'label' | 'isDefault'>;
    paymentMethod: PaymentMethod;
    paymentSummary: string;
    promoCode?: string;
  }) => Promise<Order>;
  cancelOrder: (orderId: string) => Promise<void>;

  // Notifications
  toast: ToastMessage | null;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
}

const GUEST_CART_KEY = 'jmda_guest_cart_v1';
const GUEST_WISHLIST_KEY = 'jmda_guest_wishlist_v1';
const LANG_STORAGE_KEY = 'safqa_lang_v1';

const DEFAULT_CONFIG: StoreConfig = {
  shippingFee: 20,
  freeShippingThreshold: 350,
  seeded: false,
  brandNameEn: 'Safqa',
  brandNameAr: 'صفقة',
  logoUrl: '',
  arabicFontName: 'Cairo',
  arabicFontUrl: '',
  englishFontName: 'Outfit',
  englishFontUrl: '',
};

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = useCallback((nextLang: AppLanguage) => {
    setLangState(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const isRtl = lang === 'ar';
  const t = useMemo(() => getTranslations(lang), [lang]);

  const [currentPage, setCurrentPage] = useState<AppPage>('splash');
  const [pageHistory, setPageHistory] = useState<AppPage[]>(['home']);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'All' | SneakerCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>('menu');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSeeded, setCatalogSeeded] = useState(false);
  const [products, setProducts] = useState<Product[]>(LAUNCH_PRODUCTS);
  const [offers, setOffers] = useState<Offer[]>(LAUNCH_OFFERS);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_CONFIG);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'success') => {
      setToast({ id: Date.now(), type, text });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Apply RTL/LTR direction, page title, and custom uploaded EN/AR fonts
  useEffect(() => {
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;

    const brandEn = storeConfig.brandNameEn || 'Safqa';
    const brandAr = storeConfig.brandNameAr || 'صفقة';
    document.title = `${brandEn} · ${brandAr} — ${t.nav.footerTagline}`;

    const arFontName = storeConfig.arabicFontName?.trim() || 'Cairo';
    const enFontName = storeConfig.englishFontName?.trim() || 'Outfit';

    const rules: string[] = [];
    if (storeConfig.arabicFontUrl?.trim()) {
      rules.push(`
        @font-face {
          font-family: 'SafqaCustomArabic';
          src: url('${storeConfig.arabicFontUrl.trim()}');
          font-display: swap;
        }
      `);
    }
    if (storeConfig.englishFontUrl?.trim()) {
      rules.push(`
        @font-face {
          font-family: 'SafqaCustomEnglish';
          src: url('${storeConfig.englishFontUrl.trim()}');
          font-display: swap;
        }
      `);
    }

    const activeArFamily = storeConfig.arabicFontUrl?.trim()
      ? `'SafqaCustomArabic', '${arFontName}', 'Cairo', system-ui, sans-serif`
      : `'${arFontName}', 'Cairo', system-ui, sans-serif`;

    const activeEnFamily = storeConfig.englishFontUrl?.trim()
      ? `'SafqaCustomEnglish', '${enFontName}', 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`
      : `'${enFontName}', 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`;

    const chosenFamily = isRtl ? activeArFamily : activeEnFamily;

    rules.push(`
      :root {
        --font-display: ${chosenFamily};
        --font-sans: ${chosenFamily};
      }
      body {
        font-family: ${chosenFamily};
      }
    `);

    let styleEl = document.getElementById('safqa-dynamic-fonts') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'safqa-dynamic-fonts';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = rules.join('\n');
  }, [
    isRtl,
    lang,
    storeConfig.arabicFontName,
    storeConfig.arabicFontUrl,
    storeConfig.brandNameAr,
    storeConfig.brandNameEn,
    storeConfig.englishFontName,
    storeConfig.englishFontUrl,
    t.nav.footerTagline,
  ]);

  const navigate = useCallback(
    (
      page: AppPage,
      opts?: {
        productId?: string;
        category?: 'All' | SneakerCategory;
        search?: string;
        profileSubView?: ProfileSubView;
      }
    ) => {
      if (opts?.productId !== undefined) setSelectedProductId(opts.productId);
      if (opts?.category !== undefined) setSelectedCategory(opts.category);
      if (opts?.search !== undefined) setSearchQuery(opts.search);
      if (opts?.profileSubView !== undefined) {
        setProfileSubView(opts.profileSubView);
      } else if (page === 'profile') {
        setProfileSubView('menu');
      }

      setCurrentPage((prev) => {
        if (prev !== page && prev !== 'splash') {
          setPageHistory((hist) => [...hist.slice(-12), prev]);
        }
        return page;
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const goBack = useCallback(() => {
    setPageHistory((hist) => {
      const next = [...hist];
      const last = next.pop() || 'home';
      setCurrentPage(last);
      return next;
    });
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [remoteProducts, remoteOffers, remoteConfig] = await Promise.all([
        fetchProducts(),
        fetchOffers(),
        fetchStoreConfig(),
      ]);

      if (remoteProducts.length > 0) {
        setProducts(remoteProducts);
        setCatalogSeeded(true);
      } else {
        setProducts(LAUNCH_PRODUCTS);
        setCatalogSeeded(Boolean(remoteConfig?.seeded));
      }

      if (remoteOffers.length > 0) {
        setOffers(remoteOffers);
      } else {
        setOffers(LAUNCH_OFFERS);
      }

      if (remoteConfig) {
        setStoreConfig(remoteConfig);
      }
    } catch (err) {
      console.error('Failed to load catalog:', err);
      setCatalogError('Unable to load live catalog. Showing launch collection.');
      setProducts(LAUNCH_PRODUCTS);
      setOffers(LAUNCH_OFFERS);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const publishLaunchCatalog = useCallback(async () => {
    try {
      await seedInitialCatalog(true);
      await refreshCatalog();
      showToast('Safqa Launch Catalog published to Firestore.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to publish catalog to Firestore.', 'error');
    }
  }, [refreshCatalog, showToast]);

  // Load guest cart/wishlist initially
  useEffect(() => {
    if (user) return;
    try {
      const savedCart = localStorage.getItem(GUEST_CART_KEY);
      const savedWish = localStorage.getItem(GUEST_WISHLIST_KEY);
      if (savedCart) setCart(JSON.parse(savedCart));
      if (savedWish) setWishlistIds(JSON.parse(savedWish));
    } catch {
      // Ignore invalid localStorage
    }
  }, [user]);

  const refreshOrders = useCallback(async () => {
    if (!auth.currentUser) {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    try {
      const list = await fetchUserOrders(auth.currentUser.uid);
      setOrders(list);
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  // Auth listener & Firestore user sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setUserProfile(null);
        setIsAdmin(false);
        setOrders([]);
        setAuthReady(true);
        return;
      }

      try {
        const adminFlag = await checkIsAdmin(fbUser.uid, fbUser.email);
        setIsAdmin(adminFlag && fbUser.emailVerified);

        if (fbUser.emailVerified) {
          const profile = await upsertUserProfile({
            uid: fbUser.uid,
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Safqa Member',
            email: fbUser.email || '',
            photoURL: fbUser.photoURL || '',
          });
          setUserProfile(profile);

          // Merge guest cart & wishlist
          let guestCart: CartItem[] = [];
          let guestWish: string[] = [];
          try {
            guestCart = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]');
            guestWish = JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY) || '[]');
          } catch {
            guestCart = [];
            guestWish = [];
          }

          if (guestCart.length > 0) {
            await Promise.all(
              guestCart.map((item) =>
                saveCartItem(fbUser.uid, {
                  ...item,
                  userId: fbUser.uid,
                })
              )
            );
            localStorage.removeItem(GUEST_CART_KEY);
          }

          if (guestWish.length > 0) {
            await Promise.all(
              guestWish.map((pid) => toggleWishlistDoc(fbUser.uid, pid, true))
            );
            localStorage.removeItem(GUEST_WISHLIST_KEY);
          }

          const [remoteCart, remoteWish, remoteOrders] = await Promise.all([
            fetchUserCart(fbUser.uid),
            fetchUserWishlist(fbUser.uid),
            fetchUserOrders(fbUser.uid),
          ]);
          setCart(remoteCart);
          setWishlistIds(remoteWish);
          setOrders(remoteOrders);
        }
      } catch (err) {
        console.error('Auth sync error:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(`Welcome back, ${cred.user.displayName || 'Sneakerhead'}!`, 'success');
      if (currentPage === 'auth') {
        navigate('home');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      showToast(msg, 'error');
    } finally {
      setAuthLoading(false);
    }
  }, [currentPage, navigate, showToast]);

  const signInWithEmail = useCallback(
    async (email: string, pass: string) => {
      setAuthLoading(true);
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
        if (!cred.user.emailVerified) {
          showToast('Please verify your email address before placing orders.', 'info');
        } else {
          showToast('Signed in successfully.', 'success');
          if (currentPage === 'auth') navigate('home');
        }
        return { ok: true };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            error:
              'Email/Password sign-in is not enabled in Firebase Console yet. Use Google Sign-In above, or enable Email/Password under Firebase Console → Authentication → Sign-in method.',
          };
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid email or password.',
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [currentPage, navigate, showToast]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, pass: string) => {
      setAuthLoading(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
        await updateProfile(cred.user, { displayName: name.trim() });
        await sendEmailVerification(cred.user);
        showToast('Account created! Verification email sent.', 'success');
        return { ok: true, needsVerification: true };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            error:
              'Email/Password sign-up is not enabled in Firebase Console yet. Please sign in with Google, or enable Email/Password in Firebase Console → Authentication → Sign-in method.',
          };
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to create account.',
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [showToast]
  );

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification email resent. Check your inbox.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to send verification email.', 'error');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      setCart([]);
      setWishlistIds([]);
      setOrders([]);
      localStorage.removeItem(GUEST_CART_KEY);
      localStorage.removeItem(GUEST_WISHLIST_KEY);
      showToast('Signed out.', 'info');
      navigate('home');
    } catch {
      showToast('Failed to sign out.', 'error');
    }
  }, [navigate, showToast]);

  const saveProfileChanges = useCallback(
    async (updates: {
      displayName?: string;
      preferredPayment?: PaymentMethod;
      savedCardHint?: string;
      notificationsEnabled?: boolean;
      addresses?: Address[];
    }) => {
      if (!user || !user.emailVerified) {
        showToast('Please sign in with a verified account to save profile changes.', 'error');
        return;
      }
      await updateUserProfile(user.uid, updates);
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              ...updates,
            }
          : prev
      );
      showToast('Profile settings saved.', 'success');
    },
    [showToast, user]
  );

  // Cart Actions
  const addToCart = useCallback(
    async (product: Product, size: string, color: ProductColor, quantity = 1) => {
      if (product.stock <= 0) {
        showToast('This sneaker is currently out of stock.', 'error');
        return;
      }
      const cleanColorId = color.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanSizeId = size.replace(/[^a-zA-Z0-9]/g, '_');
      const itemId = `${product.id}_${cleanSizeId}_${cleanColorId}`;

      const existing = cart.find((c) => c.id === itemId);
      const nextQty = Math.min(20, Math.min(product.stock, (existing?.quantity || 0) + quantity));

      const nextItem: CartItem = {
        id: itemId,
        userId: user?.uid || 'guest',
        productId: product.id,
        name: product.name,
        image: product.images[0] || '',
        price: product.price,
        size,
        colorName: color.name,
        colorHex: color.hex,
        quantity: nextQty,
      };

      const updatedCart = existing
        ? cart.map((c) => (c.id === itemId ? nextItem : c))
        : [...cart, nextItem];
      setCart(updatedCart);

      if (user && user.emailVerified) {
        await saveCartItem(user.uid, nextItem);
      } else {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(updatedCart));
      }

      showToast(`${product.name} (Size ${size}) added to cart.`, 'success');
    },
    [cart, showToast, user]
  );

  const updateCartQuantity = useCallback(
    async (itemId: string, delta: number) => {
      const target = cart.find((c) => c.id === itemId);
      if (!target) return;

      const nextQty = target.quantity + delta;
      if (nextQty <= 0) {
        const filtered = cart.filter((c) => c.id !== itemId);
        setCart(filtered);
        if (user && user.emailVerified) {
          await removeCartItem(user.uid, itemId);
        } else {
          localStorage.setItem(GUEST_CART_KEY, JSON.stringify(filtered));
        }
        return;
      }

      const product = products.find((p) => p.id === target.productId);
      const maxStock = product ? Math.max(1, product.stock) : 20;
      const clampedQty = Math.min(20, Math.min(maxStock, nextQty));
      const updatedItem = { ...target, quantity: clampedQty };
      const updatedCart = cart.map((c) => (c.id === itemId ? updatedItem : c));
      setCart(updatedCart);

      if (user && user.emailVerified) {
        await saveCartItem(user.uid, updatedItem);
      } else {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(updatedCart));
      }
    },
    [cart, products, user]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      const filtered = cart.filter((c) => c.id !== itemId);
      setCart(filtered);
      if (user && user.emailVerified) {
        await removeCartItem(user.uid, itemId);
      } else {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(filtered));
      }
      showToast('Item removed from cart.', 'info');
    },
    [cart, showToast, user]
  );

  const clearCart = useCallback(async () => {
    const ids = cart.map((c) => c.id);
    setCart([]);
    if (user && user.emailVerified) {
      await clearUserCart(user.uid, ids);
    } else {
      localStorage.removeItem(GUEST_CART_KEY);
    }
  }, [cart, user]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = wishlistIds.includes(productId);
      const next = exists
        ? wishlistIds.filter((id) => id !== productId)
        : [...wishlistIds, productId];
      setWishlistIds(next);

      if (user && user.emailVerified) {
        await toggleWishlistDoc(user.uid, productId, !exists);
      } else {
        localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
      }

      showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.', exists ? 'info' : 'success');
    },
    [showToast, user, wishlistIds]
  );

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart]
  );

  const placeOrder = useCallback(
    async (params: {
      shippingAddress: Omit<Address, 'id' | 'label' | 'isDefault'>;
      paymentMethod: PaymentMethod;
      paymentSummary: string;
      promoCode?: string;
    }) => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with a verified account to place your order.');
      }
      if (cart.length === 0) {
        throw new Error('Your shopping cart is empty.');
      }
      if (!catalogSeeded) {
        throw new Error(
          'The store catalog has not been published to Firestore yet. An Admin must publish the catalog in the Admin Dashboard first.'
        );
      }

      const subtotal = cartSubtotal;
      let discount = 0;
      const cleanPromo = (params.promoCode || '').trim().toUpperCase();
      if (cleanPromo) {
        const matchingOffer = offers.find(
          (o) => o.active && o.code?.toUpperCase() === cleanPromo
        );
        if (matchingOffer && matchingOffer.discountPercent > 0) {
          discount = Math.round((subtotal * matchingOffer.discountPercent) / 100);
        }
      }

      const afterDiscount = Math.max(0, subtotal - discount);
      const shippingFee =
        afterDiscount >= storeConfig.freeShippingThreshold ? 0 : storeConfig.shippingFee;
      const total = Math.max(1, afterDiscount + shippingFee);

      const created = await createOrderWithStockUpdate(
        {
          userId: user.uid,
          customerName: params.shippingAddress.fullName || userProfile?.displayName || 'Customer',
          customerEmail: user.email || '',
          shippingAddress: params.shippingAddress,
          paymentMethod: params.paymentMethod,
          paymentSummary: params.paymentSummary,
          items: cart.map((c) => ({
            productId: c.productId,
            name: c.name,
            image: c.image,
            size: c.size,
            colorName: c.colorName,
            colorHex: c.colorHex,
            price: c.price,
            quantity: c.quantity,
          })),
          subtotal,
          discount,
          shippingFee,
          total,
          promoCode: cleanPromo,
        },
        products,
        cart.map((c) => c.id)
      );

      setCart([]);
      await Promise.all([refreshOrders(), refreshCatalog()]);
      showToast(`Order ${created.orderNumber} confirmed!`, 'success');
      return created;
    },
    [
      cart,
      cartSubtotal,
      catalogSeeded,
      offers,
      products,
      refreshCatalog,
      refreshOrders,
      showToast,
      storeConfig.freeShippingThreshold,
      storeConfig.shippingFee,
      user,
      userProfile?.displayName,
    ]
  );

  const cancelOrder = useCallback(
    async (orderId: string) => {
      await cancelPendingOrder(orderId);
      await refreshOrders();
      showToast('Order cancelled.', 'info');
    },
    [refreshOrders, showToast]
  );

  const value: StoreContextValue = {
    lang,
    setLang,
    isRtl,
    t,
    currentPage,
    selectedProductId,
    selectedCategory,
    searchQuery,
    profileSubView,
    navigate,
    setSelectedCategory,
    setSearchQuery,
    setProfileSubView,
    goBack,
    authReady,
    user,
    userProfile,
    isAdmin: isAdmin || (user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && Boolean(user?.emailVerified)),
    authLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerification,
    signOutUser,
    saveProfileChanges,
    catalogLoading,
    catalogError,
    catalogSeeded,
    products,
    offers,
    storeConfig,
    refreshCatalog,
    publishLaunchCatalog,
    cart,
    wishlistIds,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    orders,
    ordersLoading,
    refreshOrders,
    placeOrder,
    cancelOrder,
    toast,
    showToast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
