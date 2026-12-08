import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PRODUCT_TYPES,
  LAUNCH_CATEGORIES,
  LAUNCH_COUNTRIES,
  LAUNCH_OFFERS,
  LAUNCH_PRODUCTS,
} from '../data/catalogSeed';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../lib/firebase';
import {
  ALL_ADMIN_PERMISSIONS,
  cancelPendingOrder,
  clearUserCart,
  createOrderWithStockUpdate,
  fetchCategories,
  fetchCountries,
  fetchOffers,
  fetchProducts,
  fetchStoreConfig,
  fetchUserCart,
  fetchUserOrders,
  fetchUserWishlist,
  getAdminAccess,
  removeCartItem,
  resolveStoreAssetUrl,
  saveCartItem,
  seedInitialCatalog,
  seedMissingDepartmentProductsAdmin,
  toggleWishlistDoc,
  updateUserProfile,
  upsertUserProfile,
} from '../services/firestoreService';
import { getTranslations, TranslationBundle } from '../i18n/translations';
import {
  isSyntheticPhoneEmail,
  SYNTHETIC_PHONE_EMAIL_DOMAIN,
} from '../utils/whatsapp';
import {
  Address,
  AdminPermissionKey,
  AppLanguage,
  AppPage,
  CartItem,
  Category,
  CountrySetting,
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

export interface CartToastData {
  id: number;
  productName: string;
  productImage: string;
  formattedPrice: string;
  message: string;
}

type CollectionsSort = 'featured' | 'price-asc' | 'price-desc' | 'popular';
type SearchSort = 'relevance' | 'price-asc' | 'price-desc';

interface NavSnapshot {
  page: AppPage;
  productId: string | null;
  offerId: string | null;
  category: string;
  subcategory: string;
  collectionsSort: CollectionsSort;
  searchQuery: string;
  searchCategory: string;
  searchSizeFilter: string;
  searchMaxPrice: number;
  searchSortBy: SearchSort;
  profileSubView: ProfileSubView;
  scrollY: number;
}

interface NavigateOptions {
  productId?: string;
  offerId?: string;
  category?: 'All' | SneakerCategory;
  subcategory?: string;
  search?: string;
  profileSubView?: ProfileSubView;
  replace?: boolean;
  layoutOrigin?: string;
}

interface StoreContextValue {
  // Language & i18n
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  isRtl: boolean;
  t: TranslationBundle;

  // Navigation & Filter Persistence
  currentPage: AppPage;
  selectedProductId: string | null;
  selectedOfferId: string | null;
  selectedCategory: 'All' | SneakerCategory;
  activeDepartmentId: 'All' | SneakerCategory;
  activeDepartment: Category | null;
  categoriesSheetOpen: boolean;
  setCategoriesSheetOpen: (open: boolean) => void;
  selectedSubcategory: string;
  collectionsSort: CollectionsSort;
  searchQuery: string;
  searchCategory: string;
  searchSizeFilter: string;
  searchMaxPrice: number;
  searchSortBy: SearchSort;
  profileSubView: ProfileSubView;
  navigate: (page: AppPage, opts?: NavigateOptions) => void;
  selectDepartment: (
    categoryId: 'All' | SneakerCategory,
    opts?: { navigateTo?: 'home' | 'collections'; subcategory?: string }
  ) => void;
  setSelectedCategory: (cat: 'All' | SneakerCategory) => void;
  setSelectedSubcategory: (sub: string) => void;
  setCollectionsSort: (sort: CollectionsSort) => void;
  setSearchQuery: (q: string) => void;
  setSearchCategory: (cat: string) => void;
  setSearchSizeFilter: (sz: string) => void;
  setSearchMaxPrice: (p: number) => void;
  setSearchSortBy: (s: SearchSort) => void;
  setProfileSubView: (view: ProfileSubView) => void;
  goBack: () => void;

  // Auth, Profile & RBAC
  authReady: boolean;
  profileReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  isUserVerified: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminPermissions: AdminPermissionKey[];
  hasPermission: (perm: AdminPermissionKey) => boolean;
  authLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    name: string,
    email: string,
    pass: string
  ) => Promise<{ ok: boolean; error?: string; needsVerification?: boolean }>;
  signInWithPhonePassword: (
    dialCode: string,
    phone: string,
    pass: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signUpWithPhonePassword: (
    name: string,
    dialCode: string,
    phone: string,
    pass: string
  ) => Promise<{ ok: boolean; error?: string }>;
  resendVerification: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveProfileChanges: (updates: {
    displayName?: string;
    email?: string;
    phone?: string;
    countryCode?: string;
    countryName?: string;
    selectedZone?: string;
    preferredPayment?: PaymentMethod;
    savedCardHint?: string;
    notificationsEnabled?: boolean;
    addresses?: Address[];
  }) => Promise<void>;

  // Countries, Delivery Regions & Location
  countries: CountrySetting[];
  activeCountries: CountrySetting[];
  selectedCountryCode: string;
  selectedCountry: CountrySetting;
  selectedZone: string;
  needsRegionSelection: boolean;
  selectCountry: (countryCode: string) => Promise<void>;
  selectRegion: (countryCode: string, zone: string) => Promise<void>;
  formatPrice: (amount: number) => string;
  effectiveShippingFee: number;
  effectiveFreeShippingThreshold: number;
  effectiveMinOrderAmount: number;

  // Categories, Catalog & Storefront
  categories: Category[];
  activeCategories: Category[];
  getCategoryLabel: (catKeyOrId: string) => string;
  productMatchesCategory: (product: Product, categoryFilter: string) => boolean;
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

  // Notifications & Shared Transition Origin
  layoutOrigin: string;
  toast: ToastMessage | null;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
  cartToast: CartToastData | null;
  dismissCartToast: () => void;
}

const GUEST_CART_KEY = 'jmda_guest_cart_v1';
const GUEST_WISHLIST_KEY = 'jmda_guest_wishlist_v1';
const LANG_STORAGE_KEY = 'safqa_lang_v1';
const COUNTRY_STORAGE_KEY = 'safqa_country_v1';
const ZONE_STORAGE_KEY = 'safqa_zone_v1';
const PENDING_PHONE_KEY = 'safqa_pending_phone_v1';
const ACTIVE_DEPT_STORAGE_KEY = 'safqa_active_department_v1';

const VALID_PAGES: AppPage[] = [
  'splash',
  'home',
  'collections',
  'product',
  'offer',
  'search',
  'wishlist',
  'cart',
  'checkout',
  'orders',
  'profile',
  'location',
  'admin',
  'auth',
];

const DEFAULT_CONFIG: StoreConfig = {
  shippingFee: 20,
  freeShippingThreshold: 350,
  seeded: false,
  brandNameEn: 'Safqa',
  brandNameAr: 'صفقة',
  browserTitleEn: 'Safqa - Shop Everything You Need',
  browserTitleAr: 'صفقة | Safqa - تسوق كل اللي تحتاجه',
  defaultPageTitleEn: 'Footwear, Fashion, Supermarket & Mobiles',
  defaultPageTitleAr: 'أحذية وملابس وسوبر ماركت وموبايلات',
  siteDescriptionEn:
    'Safqa — your store for footwear, fashion, supermarket, and mobiles in one place.',
  siteDescriptionAr:
    'صفقة، متجرك للأحذية والملابس والسوبر ماركت والموبايلات في مكان واحد.',
  logoUrl: '',
  faviconUrl: '',
  contactEmail: 'support@safqa.store',
  contactPhone: '+20 100 000 0000',
  contactAddress: 'Cairo · Riyadh · Dubai',
  socialLinks: {},
  homeSections: DEFAULT_HOME_SECTIONS,
  defaultCountryCode: 'EG',
  arabicFontName: 'Cairo',
  arabicFontUrl: '',
  englishFontName: 'Outfit',
  englishFontUrl: '',
  categoriesBtnLabelEn: 'Safqa Categories',
  categoriesBtnLabelAr: 'أقسام صفقة',
  categoriesBtnColor: '#DF1B33',
  categoriesBtnStyle: 'accent',
  defaultLanguage: 'ar',
  allowLanguageSwitch: true,
  productTypes: DEFAULT_PRODUCT_TYPES,
};

const DEFAULT_COUNTRY_FALLBACK: CountrySetting = LAUNCH_COUNTRIES[0];

function parseInitialUrl(): Partial<NavSnapshot> {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawPage = params.get('p') as AppPage | null;
    if (rawPage && VALID_PAGES.includes(rawPage) && rawPage !== 'splash') {
      return {
        page: rawPage,
        productId: params.get('id') || null,
        offerId: params.get('offer') || null,
        category: params.get('cat') || 'All',
        subcategory: params.get('sub') || 'All',
        searchQuery: params.get('q') || '',
        profileSubView: (params.get('view') as ProfileSubView) || 'menu',
      };
    }
  } catch {
    // ignore URL parse errors
  }
  return { page: 'splash' };
}

function buildUrlForSnapshot(snap: Pick<NavSnapshot, 'page' | 'productId' | 'offerId' | 'category' | 'subcategory' | 'searchQuery' | 'profileSubView'>): string {
  const url = new URL(window.location.href);
  url.search = '';
  if (snap.page && snap.page !== 'splash') {
    url.searchParams.set('p', snap.page);
    if (snap.page === 'product' && snap.productId) {
      url.searchParams.set('id', snap.productId);
    }
    if (snap.page === 'offer' && snap.offerId) {
      url.searchParams.set('offer', snap.offerId);
    }
    if (snap.page === 'collections' && snap.category && snap.category !== 'All') {
      url.searchParams.set('cat', snap.category);
    }
    if (snap.page === 'collections' && snap.subcategory && snap.subcategory !== 'All') {
      url.searchParams.set('sub', snap.subcategory);
    }
    if (snap.page === 'search' && snap.searchQuery) {
      url.searchParams.set('q', snap.searchQuery);
    }
    if (snap.page === 'profile' && snap.profileSubView && snap.profileSubView !== 'menu') {
      url.searchParams.set('view', snap.profileSubView);
    }
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function isAccountVerified(fbUser: User | null): boolean {
  if (!fbUser) return false;
  return !fbUser.isAnonymous;
}

function buildPhoneCredentials(dialCode: string, rawPhone: string): {
  fullPhone: string;
  syntheticEmail: string;
  digits: string;
} {
  const digits = rawPhone.replace(/[^\d]/g, '').replace(/^0+/, '');
  const dialDigits = dialCode.replace(/[^\d]/g, '');
  const fullPhone = `+${dialDigits}${digits}`;
  const syntheticEmail = `phone_${dialDigits}_${digits}${SYNTHETIC_PHONE_EMAIL_DOMAIN}`;
  return { fullPhone, syntheticEmail, digits };
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialUrl = useMemo(() => parseInitialUrl(), []);

  const hasSavedLangRef = useRef<boolean>((() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'ar' || saved === 'en';
    } catch {
      return false;
    }
  })());

  const allowLanguageSwitchRef = useRef<boolean>(true);

  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
      return 'ar';
    } catch {
      return 'ar';
    }
  });

  const setLang = useCallback((nextLang: AppLanguage) => {
    if (!allowLanguageSwitchRef.current) return;
    setLangState(nextLang);
    hasSavedLangRef.current = true;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const isRtl = lang === 'ar';
  const t = useMemo(() => getTranslations(lang), [lang]);

  // Remembered active department & sheet state
  const [activeDepartmentId, setActiveDepartmentIdState] = useState<string>(() => {
    if (initialUrl.category && initialUrl.category !== 'All') {
      return initialUrl.category;
    }
    try {
      return localStorage.getItem(ACTIVE_DEPT_STORAGE_KEY) || 'All';
    } catch {
      return 'All';
    }
  });
  const [categoriesSheetOpen, setCategoriesSheetOpen] = useState(false);

  // Navigation & preserved filter state
  const [currentPage, setCurrentPage] = useState<AppPage>(initialUrl.page || 'splash');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialUrl.productId || null
  );
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(
    initialUrl.offerId || null
  );
  const [selectedCategory, setSelectedCategoryState] = useState<string>(
    initialUrl.category || activeDepartmentId || 'All'
  );
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(
    initialUrl.subcategory || 'All'
  );
  const [collectionsSort, setCollectionsSort] = useState<CollectionsSort>('featured');
  const [searchQuery, setSearchQuery] = useState(initialUrl.searchQuery || '');
  const [searchCategory, setSearchCategory] = useState<string>('All');
  const [searchSizeFilter, setSearchSizeFilter] = useState<string>('All');
  const [searchMaxPrice, setSearchMaxPrice] = useState<number>(500);
  const [searchSortBy, setSearchSortBy] = useState<SearchSort>('relevance');
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>(
    initialUrl.profileSubView || 'menu'
  );

  const setSelectedCategory = useCallback((cat: string) => {
    setSelectedCategoryState(cat);
    setActiveDepartmentIdState(cat);
    try {
      localStorage.setItem(ACTIVE_DEPT_STORAGE_KEY, cat);
    } catch {
      // ignore
    }
  }, []);

  // History management refs
  const snapshotsRef = useRef<Record<number, NavSnapshot>>({});
  const currentNavKeyRef = useRef<number>(0);
  const navKeyCounterRef = useRef<number>(1);
  const inAppDepthRef = useRef<number>(0);

  // Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissionKey[]>([]);
  const [authLoading, setAuthLoading] = useState(false);

  // Catalog, Categories, Countries & Config
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSeeded, setCatalogSeeded] = useState(false);
  const [products, setProducts] = useState<Product[]>(LAUNCH_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(LAUNCH_CATEGORIES);
  const [countries, setCountries] = useState<CountrySetting[]>(LAUNCH_COUNTRIES);
  const [offers, setOffers] = useState<Offer[]>(LAUNCH_OFFERS);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_CONFIG);

  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(() => {
    try {
      return localStorage.getItem(COUNTRY_STORAGE_KEY) || 'EG';
    } catch {
      return 'EG';
    }
  });
  const [selectedZone, setSelectedZone] = useState<string>(() => {
    try {
      return localStorage.getItem(ZONE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  // Cart, Wishlist, Orders, Toast, Shared Transition Origin
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [cartToast, setCartToast] = useState<CartToastData | null>(null);
  const [layoutOrigin, setLayoutOrigin] = useState<string>('carousel');

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'success') => {
      setToast({ id: Date.now(), type, text });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);
  const dismissCartToast = useCallback(() => setCartToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!cartToast) return;
    const timer = setTimeout(() => setCartToast(null), 4000);
    return () => clearTimeout(timer);
  }, [cartToast]);

  // Keep snapshot ref synced with latest state for popstate / scroll restoration
  const currentSnapshotObj = useMemo<NavSnapshot>(
    () => ({
      page: currentPage,
      productId: selectedProductId,
      offerId: selectedOfferId,
      category: selectedCategory,
      subcategory: selectedSubcategory,
      collectionsSort,
      searchQuery,
      searchCategory,
      searchSizeFilter,
      searchMaxPrice,
      searchSortBy,
      profileSubView,
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    }),
    [
      collectionsSort,
      currentPage,
      profileSubView,
      searchCategory,
      searchMaxPrice,
      searchQuery,
      searchSizeFilter,
      searchSortBy,
      selectedCategory,
      selectedOfferId,
      selectedProductId,
      selectedSubcategory,
    ]
  );

  const latestSnapRef = useRef<NavSnapshot>(currentSnapshotObj);
  latestSnapRef.current = currentSnapshotObj;

  // Initialize browser history state & popstate listener
  useEffect(() => {
    const initialSnap: NavSnapshot = {
      ...latestSnapRef.current,
      scrollY: 0,
    };
    snapshotsRef.current[0] = initialSnap;
    try {
      window.history.replaceState(
        { navKey: 0, page: initialSnap.page },
        '',
        buildUrlForSnapshot(initialSnap)
      );
    } catch {
      // ignore if history replace fails
    }

    const onPopState = (event: PopStateEvent) => {
      const navKey = typeof event.state?.navKey === 'number' ? event.state.navKey : null;
      const saved = navKey !== null ? snapshotsRef.current[navKey] : undefined;
      inAppDepthRef.current = Math.max(0, inAppDepthRef.current - 1);

      if (saved) {
        currentNavKeyRef.current = navKey!;
        setCurrentPage(saved.page === 'splash' ? 'home' : saved.page);
        setSelectedProductId(saved.productId);
        setSelectedOfferId(saved.offerId);
        setSelectedCategory(saved.category);
        setSelectedSubcategory(saved.subcategory);
        setCollectionsSort(saved.collectionsSort);
        setSearchQuery(saved.searchQuery);
        setSearchCategory(saved.searchCategory);
        setSearchSizeFilter(saved.searchSizeFilter);
        setSearchMaxPrice(saved.searchMaxPrice);
        setSearchSortBy(saved.searchSortBy);
        setProfileSubView(saved.profileSubView);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            window.scrollTo({ top: saved.scrollY || 0, behavior: 'auto' });
          });
        });
      } else {
        const parsed = parseInitialUrl();
        const fallbackPage = parsed.page && parsed.page !== 'splash' ? parsed.page : 'home';
        setCurrentPage(fallbackPage);
        if (parsed.productId !== undefined) setSelectedProductId(parsed.productId);
        if (parsed.offerId !== undefined) setSelectedOfferId(parsed.offerId);
        if (parsed.category !== undefined) setSelectedCategory(parsed.category);
        if (parsed.subcategory !== undefined) setSelectedSubcategory(parsed.subcategory);
        if (parsed.searchQuery !== undefined) setSearchQuery(parsed.searchQuery);
        if (parsed.profileSubView !== undefined) setProfileSubView(parsed.profileSubView);
        requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: 'auto' });
        });
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const authGateRef = useRef<{ ready: boolean; loggedIn: boolean; needsRegion: boolean }>({
    ready: false,
    loggedIn: false,
    needsRegion: false,
  });

  const navigate = useCallback((page: AppPage, opts?: NavigateOptions) => {
    let targetPage = page;
    const gate = authGateRef.current;
    if (gate.ready && (!gate.loggedIn || gate.needsRegion)) {
      if (targetPage !== 'splash' && targetPage !== 'auth') {
        targetPage = 'auth';
      }
    }

    const outgoingSnap: NavSnapshot = {
      ...latestSnapRef.current,
      scrollY: window.scrollY,
    };
    snapshotsRef.current[currentNavKeyRef.current] = outgoingSnap;

    const nextProductId =
      opts?.productId !== undefined ? opts.productId : latestSnapRef.current.productId;
    const nextOfferId =
      opts?.offerId !== undefined ? opts.offerId : latestSnapRef.current.offerId;
    const nextCategory =
      opts?.category !== undefined ? opts.category : latestSnapRef.current.category;
    const nextSubcategory =
      opts?.subcategory !== undefined
        ? opts.subcategory
        : opts?.category !== undefined
        ? 'All'
        : latestSnapRef.current.subcategory;
    const nextSearch =
      opts?.search !== undefined ? opts.search : latestSnapRef.current.searchQuery;
    const nextProfileSub =
      opts?.profileSubView !== undefined
        ? opts.profileSubView
        : targetPage === 'profile'
        ? 'menu'
        : latestSnapRef.current.profileSubView;

    if (opts?.productId !== undefined) setSelectedProductId(opts.productId);
    if (opts?.offerId !== undefined) setSelectedOfferId(opts.offerId);
    if (opts?.category !== undefined) setSelectedCategory(opts.category);
    if (opts?.subcategory !== undefined) {
      setSelectedSubcategory(opts.subcategory);
    } else if (opts?.category !== undefined) {
      setSelectedSubcategory('All');
    }
    if (opts?.search !== undefined) setSearchQuery(opts.search);
    if (opts?.profileSubView !== undefined) {
      setProfileSubView(opts.profileSubView);
    } else if (targetPage === 'profile') {
      setProfileSubView('menu');
    }

    const nextSnap: NavSnapshot = {
      ...outgoingSnap,
      page: targetPage,
      productId: nextProductId,
      offerId: nextOfferId,
      category: nextCategory,
      subcategory: nextSubcategory,
      searchQuery: nextSearch,
      profileSubView: nextProfileSub,
      scrollY: 0,
    };

    const nextUrl = buildUrlForSnapshot(nextSnap);
    if (opts?.replace || outgoingSnap.page === 'splash') {
      snapshotsRef.current[currentNavKeyRef.current] = nextSnap;
      try {
        window.history.replaceState({ navKey: currentNavKeyRef.current, page: targetPage }, '', nextUrl);
      } catch {
        // ignore
      }
    } else {
      const nextKey = navKeyCounterRef.current++;
      snapshotsRef.current[nextKey] = nextSnap;
      currentNavKeyRef.current = nextKey;
      inAppDepthRef.current += 1;
      try {
        window.history.pushState({ navKey: nextKey, page: targetPage }, '', nextUrl);
      } catch {
        // ignore
      }
    }

    if (opts?.layoutOrigin) {
      setLayoutOrigin(opts.layoutOrigin);
    } else if (targetPage === 'product') {
      setLayoutOrigin('carousel');
    }

    setCurrentPage(targetPage);
    if (targetPage !== 'product') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [setSelectedCategory]);

  const selectDepartment = useCallback(
    (
      categoryId: 'All' | SneakerCategory,
      opts?: { navigateTo?: 'home' | 'collections'; subcategory?: string }
    ) => {
      setSelectedCategory(categoryId);
      setSelectedSubcategory(opts?.subcategory || 'All');
      setCategoriesSheetOpen(false);
      if (opts?.navigateTo) {
        navigate(opts.navigateTo, {
          category: categoryId,
          subcategory: opts?.subcategory || 'All',
        });
      }
    },
    [navigate, setSelectedCategory]
  );

  const goBack = useCallback(() => {
    const gate = authGateRef.current;
    if (gate.ready && (!gate.loggedIn || gate.needsRegion)) {
      if (latestSnapRef.current.page !== 'splash') {
        navigate('splash', { replace: true });
      }
      return;
    }

    if (inAppDepthRef.current > 0) {
      window.history.back();
      return;
    }

    // Fallback when entered directly via deep link with no in-app history
    const page = latestSnapRef.current.page;
    if (page === 'profile' && latestSnapRef.current.profileSubView !== 'menu') {
      navigate('profile', { profileSubView: 'menu', replace: true });
      return;
    }
    const parentMap: Partial<Record<AppPage, AppPage>> = {
      product: 'collections',
      offer: 'home',
      checkout: 'cart',
      cart: 'collections',
      orders: auth.currentUser ? 'profile' : 'home',
      wishlist: 'home',
      search: 'home',
      collections: 'home',
      location: 'home',
      admin: 'home',
      auth: 'home',
      profile: 'home',
    };
    navigate(parentMap[page] || 'home', { replace: true });
  }, [navigate]);

  // Apply RTL/LTR direction, dynamic <head> title/meta/favicon, and custom uploaded EN/AR fonts
  useEffect(() => {
    let cancelled = false;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;

    const brandEn = storeConfig.brandNameEn || 'Safqa';
    const brandAr = storeConfig.brandNameAr || 'صفقة';
    const baseTitle = isRtl ? `${brandAr} | ${brandEn}` : `${brandEn} | ${brandAr}`;
    const homeFullTitle = isRtl
      ? storeConfig.browserTitleAr || 'صفقة | Safqa - تسوق كل اللي تحتاجه'
      : storeConfig.browserTitleEn || 'Safqa - Shop Everything You Need';

    const viewedProduct =
      currentPage === 'product' && selectedProductId
        ? products.find((p) => p.id === selectedProductId)
        : undefined;
    const viewedOffer =
      currentPage === 'offer' && selectedOfferId
        ? offers.find((o) => o.id === selectedOfferId)
        : undefined;

    const viewedDeptKey =
      currentPage === 'collections'
        ? selectedCategory
        : currentPage === 'home'
        ? activeDepartmentId
        : 'All';
    const viewedDeptObj =
      viewedDeptKey !== 'All'
        ? categories.find(
            (c) =>
              c.id === viewedDeptKey ||
              c.nameEn.toLowerCase() === viewedDeptKey.toLowerCase() ||
              c.nameAr === viewedDeptKey
          )
        : undefined;

    if (viewedProduct) {
      document.title = viewedProduct.seoTitle || `${viewedProduct.name} | ${baseTitle}`;
    } else if (viewedOffer) {
      document.title = `${viewedOffer.title} | ${baseTitle}`;
    } else if (viewedDeptObj) {
      const deptTitle = isRtl ? viewedDeptObj.nameAr : viewedDeptObj.nameEn;
      document.title = `${deptTitle} | ${baseTitle}`;
    } else {
      document.title = homeFullTitle;
    }

    const descriptionText =
      viewedProduct?.seoDescription ||
      (viewedDeptObj
        ? isRtl
          ? viewedDeptObj.descriptionAr || `${viewedDeptObj.nameAr} — تسوق الآن في صفقة`
          : viewedDeptObj.descriptionEn || `${viewedDeptObj.nameEn} — Shop on Safqa`
        : '') ||
      (isRtl
        ? storeConfig.siteDescriptionAr ||
          'صفقة، متجرك للأحذية والملابس والسوبر ماركت والموبايلات في مكان واحد.'
        : storeConfig.siteDescriptionEn ||
          'Safqa — your store for footwear, fashion, supermarket, and mobiles in one place.');

    const updateMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el && content) el.setAttribute('content', content);
    };
    updateMeta('meta[name="description"]', descriptionText);
    updateMeta('meta[property="og:title"]', document.title);
    updateMeta('meta[property="og:description"]', descriptionText);
    updateMeta('meta[name="twitter:title"]', document.title);
    updateMeta('meta[name="twitter:description"]', descriptionText);

    const arFontName = storeConfig.arabicFontName?.trim() || 'Cairo';
    const enFontName = storeConfig.englishFontName?.trim() || 'Outfit';

    const applyHeadAssets = async () => {
      const [resolvedArUrl, resolvedEnUrl, resolvedFavicon] = await Promise.all([
        resolveStoreAssetUrl(storeConfig.arabicFontUrl),
        resolveStoreAssetUrl(storeConfig.englishFontUrl),
        resolveStoreAssetUrl(storeConfig.faviconUrl),
      ]);
      if (cancelled) return;

      if (resolvedFavicon) {
        let iconLink = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
        if (!iconLink) {
          iconLink = document.createElement('link');
          iconLink.rel = 'icon';
          document.head.appendChild(iconLink);
        }
        iconLink.href = resolvedFavicon;
      }

      const rules: string[] = [];
      if (resolvedArUrl) {
        rules.push(`
          @font-face {
            font-family: 'SafqaCustomArabic';
            src: url('${resolvedArUrl}');
            font-display: swap;
          }
        `);
      }
      if (resolvedEnUrl) {
        rules.push(`
          @font-face {
            font-family: 'SafqaCustomEnglish';
            src: url('${resolvedEnUrl}');
            font-display: swap;
          }
        `);
      }

      const activeArFamily = resolvedArUrl
        ? `'SafqaCustomArabic', '${arFontName}', 'Cairo', system-ui, sans-serif`
        : `'${arFontName}', 'Cairo', system-ui, sans-serif`;

      const activeEnFamily = resolvedEnUrl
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
    };

    void applyHeadAssets();
    return () => {
      cancelled = true;
    };
  }, [
    activeDepartmentId,
    categories,
    currentPage,
    isRtl,
    lang,
    offers,
    products,
    selectedCategory,
    selectedOfferId,
    selectedProductId,
    storeConfig,
  ]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [remoteProducts, remoteOffers, remoteConfig, remoteCategories, remoteCountries] =
        await Promise.all([
          fetchProducts(),
          fetchOffers(),
          fetchStoreConfig(),
          fetchCategories(),
          fetchCountries(),
        ]);

      if (remoteProducts.length > 0) {
        setProducts(remoteProducts);
        setCatalogSeeded(true);
      } else {
        setProducts(LAUNCH_PRODUCTS);
        setCatalogSeeded(Boolean(remoteConfig?.seeded));
      }

      setCategories(remoteCategories.length > 0 ? remoteCategories : LAUNCH_CATEGORIES);
      setCountries(remoteCountries.length > 0 ? remoteCountries : LAUNCH_COUNTRIES);
      setOffers(remoteOffers.length > 0 ? remoteOffers : LAUNCH_OFFERS);

      if (remoteConfig) {
        const remoteSections =
          remoteConfig.homeSections && remoteConfig.homeSections.length > 0
            ? remoteConfig.homeSections
            : DEFAULT_HOME_SECTIONS;
        const catSec = remoteSections.find((s) => s.id === 'categories');
        const langSec =
          remoteSections.find((s) => s.defaultLanguage !== undefined || s.allowLanguageSwitch !== undefined) ||
          remoteSections.find((s) => s.id === 'hero_offers');

        const resolvedDefaultLang: AppLanguage =
          langSec?.defaultLanguage === 'en' || remoteConfig.defaultLanguage === 'en'
            ? 'en'
            : 'ar';
        const resolvedAllowSwitch =
          typeof langSec?.allowLanguageSwitch === 'boolean'
            ? langSec.allowLanguageSwitch
            : typeof remoteConfig.allowLanguageSwitch === 'boolean'
            ? remoteConfig.allowLanguageSwitch
            : true;

        const typeSec =
          remoteSections.find(
            (s) => Array.isArray(s.productTypes) && s.productTypes.length > 0
          ) || remoteSections.find((s) => s.id === 'latest_products');

        const resolvedProductTypes =
          Array.isArray(typeSec?.productTypes) && typeSec.productTypes.length > 0
            ? typeSec.productTypes
            : Array.isArray(remoteConfig.productTypes) && remoteConfig.productTypes.length > 0
            ? remoteConfig.productTypes
            : DEFAULT_PRODUCT_TYPES;

        allowLanguageSwitchRef.current = resolvedAllowSwitch;
        if (!resolvedAllowSwitch || !hasSavedLangRef.current) {
          setLangState(resolvedDefaultLang);
        }

        setStoreConfig({
          ...DEFAULT_CONFIG,
          ...remoteConfig,
          homeSections: remoteSections,
          categoriesBtnLabelEn:
            catSec?.buttonLabelEn ||
            remoteConfig.categoriesBtnLabelEn ||
            DEFAULT_CONFIG.categoriesBtnLabelEn,
          categoriesBtnLabelAr:
            catSec?.buttonLabelAr ||
            remoteConfig.categoriesBtnLabelAr ||
            DEFAULT_CONFIG.categoriesBtnLabelAr,
          categoriesBtnColor:
            catSec?.buttonColor ||
            remoteConfig.categoriesBtnColor ||
            DEFAULT_CONFIG.categoriesBtnColor,
          categoriesBtnStyle:
            catSec?.buttonStyle ||
            remoteConfig.categoriesBtnStyle ||
            DEFAULT_CONFIG.categoriesBtnStyle,
          defaultLanguage: resolvedDefaultLang,
          allowLanguageSwitch: resolvedAllowSwitch,
          productTypes: resolvedProductTypes,
        });
      }
    } catch (err) {
      console.error('Failed to load catalog:', err);
      setCatalogError('Unable to load live catalog. Showing launch collection.');
      setProducts(LAUNCH_PRODUCTS);
      setCategories(LAUNCH_CATEGORIES);
      setCountries(LAUNCH_COUNTRIES);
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
      showToast(
        isRtl
          ? 'تم نشر الكتالوج والأقسام والدول إلى Firestore بنجاح.'
          : 'Safqa catalog, categories & countries published to Firestore.',
        'success'
      );
    } catch (err) {
      console.error(err);
      showToast(
        isRtl ? 'تعذر نشر الكتالوج إلى Firestore.' : 'Failed to publish catalog to Firestore.',
        'error'
      );
    }
  }, [isRtl, refreshCatalog, showToast]);

  // Active Categories & Dynamic Matching Helpers
  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const activeDepartment = useMemo(
    () =>
      activeDepartmentId === 'All'
        ? null
        : categories.find(
            (c) =>
              c.id === activeDepartmentId ||
              c.nameEn.toLowerCase() === activeDepartmentId.toLowerCase() ||
              c.nameAr === activeDepartmentId
          ) || null,
    [activeDepartmentId, categories]
  );

  const autoSeededDeptsRef = useRef(false);
  useEffect(() => {
    if (autoSeededDeptsRef.current) return;
    if (!authReady || !isAdmin || !adminPermissions.includes('manageProducts')) return;
    if (!catalogSeeded || products.length === 0) return;
    const hasNonShoe = products.some((p) => p.categoryId && p.categoryId !== 'cat-shoes');
    if (hasNonShoe) return;
    autoSeededDeptsRef.current = true;
    const existingIds = new Set(products.map((p) => p.id));
    void seedMissingDepartmentProductsAdmin(existingIds)
      .then((added) => {
        if (added > 0) {
          void refreshCatalog();
        }
      })
      .catch(() => {
        // Admin can still click publish manually if needed
      });
  }, [adminPermissions, authReady, catalogSeeded, isAdmin, products, refreshCatalog]);

  const getCategoryLabel = useCallback(
    (catKeyOrId: string): string => {
      if (!catKeyOrId || catKeyOrId === 'All') return t.categories.All;
      if (t.categories[catKeyOrId]) return t.categories[catKeyOrId];
      const match = categories.find(
        (c) =>
          c.id === catKeyOrId ||
          c.nameEn.toLowerCase() === catKeyOrId.toLowerCase() ||
          c.nameAr === catKeyOrId
      );
      if (match) return isRtl ? match.nameAr : match.nameEn;
      return catKeyOrId;
    },
    [categories, isRtl, t.categories]
  );

  const productMatchesCategory = useCallback(
    (product: Product, categoryFilter: string): boolean => {
      if (!categoryFilter || categoryFilter === 'All') return true;
      if (
        product.category === categoryFilter ||
        product.categoryId === categoryFilter ||
        product.subcategory === categoryFilter
      ) {
        return true;
      }
      const matchedCat = categories.find(
        (c) =>
          c.id === categoryFilter ||
          c.nameEn.toLowerCase() === categoryFilter.toLowerCase() ||
          c.nameAr === categoryFilter
      );
      if (!matchedCat) return false;
      if (product.categoryId === matchedCat.id) return true;
      if (product.category === matchedCat.nameEn || product.category === matchedCat.nameAr) return true;
      if (matchedCat.subcategories?.includes(product.category)) return true;
      return false;
    },
    [categories]
  );

  // Countries & Pricing Helpers
  const activeCountries = useMemo(
    () => countries.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [countries]
  );

  const selectedCountry = useMemo(() => {
    const byCode =
      activeCountries.find((c) => c.code === selectedCountryCode) ||
      countries.find((c) => c.code === selectedCountryCode);
    if (byCode) return byCode;
    return (
      activeCountries.find((c) => c.code === storeConfig.defaultCountryCode) ||
      activeCountries[0] ||
      countries[0] ||
      DEFAULT_COUNTRY_FALLBACK
    );
  }, [activeCountries, countries, selectedCountryCode, storeConfig.defaultCountryCode]);

  const needsRegionSelection = useMemo(() => {
    if (!authReady || !profileReady || !user) return false;
    if (!userProfile) return true;
    const profCode = (userProfile.countryCode || '').trim().toUpperCase();
    const matchedCountry = activeCountries.find((c) => c.code === profCode);
    if (!matchedCountry) return true;
    const zones = (matchedCountry.deliveryZones || []).map((z) => z.trim()).filter(Boolean);
    if (zones.length > 0) {
      const activeZone = (userProfile.selectedZone || selectedZone || '').trim();
      if (!activeZone || !zones.includes(activeZone)) {
        return true;
      }
    }
    return false;
  }, [activeCountries, authReady, profileReady, selectedZone, user, userProfile]);

  authGateRef.current = {
    ready: authReady && profileReady,
    loggedIn: Boolean(user),
    needsRegion: needsRegionSelection,
  };

  useEffect(() => {
    if (!authReady || !profileReady) return;
    if ((!user || needsRegionSelection) && currentPage !== 'splash' && currentPage !== 'auth') {
      navigate('auth', { replace: true });
    }
  }, [authReady, currentPage, navigate, needsRegionSelection, profileReady, user]);

  const selectRegion = useCallback(
    async (countryCode: string, zone: string) => {
      const upper = countryCode.toUpperCase();
      const target = countries.find((c) => c.code === upper);
      const validZones = (target?.deliveryZones || []).map((z) => z.trim()).filter(Boolean);
      const cleanZone =
        zone.trim() && (validZones.length === 0 || validZones.includes(zone.trim()))
          ? zone.trim()
          : validZones[0] || '';

      setSelectedCountryCode(upper);
      setSelectedZone(cleanZone);
      try {
        localStorage.setItem(COUNTRY_STORAGE_KEY, upper);
        localStorage.setItem(ZONE_STORAGE_KEY, cleanZone);
      } catch {
        // ignore
      }

      if (user && isAccountVerified(user) && target) {
        try {
          if (userProfile) {
            await updateUserProfile(user.uid, {
              countryCode: target.code,
              countryName: target.nameEn,
              selectedZone: cleanZone,
            });
            setUserProfile((prev) =>
              prev
                ? {
                    ...prev,
                    countryCode: target.code,
                    countryName: target.nameEn,
                    selectedZone: cleanZone,
                  }
                : prev
            );
          } else {
            const cleanEmail = isSyntheticPhoneEmail(user.email) ? '' : user.email || '';
            const created = await upsertUserProfile({
              uid: user.uid,
              displayName: user.displayName || user.phoneNumber || 'Safqa Member',
              email: cleanEmail,
              phone: user.phoneNumber || '',
              countryCode: target.code,
              countryName: target.nameEn,
              selectedZone: cleanZone,
              photoURL: user.photoURL || '',
            });
            setUserProfile({
              ...created,
              countryCode: target.code,
              countryName: target.nameEn,
              selectedZone: cleanZone,
            });
          }
        } catch (err) {
          console.error('Failed saving selected region:', err);
          showToast(
            isRtl ? 'تعذر حفظ المنطقة المختارة.' : 'Could not save selected region.',
            'error'
          );
          throw err;
        }
      }
    },
    [countries, isRtl, showToast, user, userProfile]
  );

  const selectCountry = useCallback(
    async (countryCode: string) => {
      const upper = countryCode.toUpperCase();
      const target = countries.find((c) => c.code === upper);
      const validZones = (target?.deliveryZones || []).map((z) => z.trim()).filter(Boolean);
      const nextZone = validZones.includes(selectedZone) ? selectedZone : validZones[0] || '';
      await selectRegion(upper, nextZone);
    },
    [countries, selectRegion, selectedZone]
  );

  const formatPrice = useCallback(
    (amount: number) => {
      const symbol = selectedCountry?.currencySymbol || '$';
      return `${symbol} ${Number(amount || 0).toLocaleString(isRtl ? 'ar-EG' : 'en-US')}`;
    },
    [isRtl, selectedCountry?.currencySymbol]
  );

  const effectiveShippingFee = selectedCountry?.shippingFee ?? storeConfig.shippingFee;
  const effectiveFreeShippingThreshold =
    selectedCountry?.freeShippingThreshold ?? storeConfig.freeShippingThreshold;
  const effectiveMinOrderAmount = selectedCountry?.minOrderAmount ?? 0;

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

  // Auth listener & Firestore user sync (supports Email, Google, and Phone OTP!)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setUserProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminPermissions([]);
        setOrders([]);
        setProfileReady(true);
        setAuthReady(true);
        return;
      }

      setProfileReady(false);
      setUser(fbUser);

      const verified = isAccountVerified(fbUser);
      try {
        const access = await getAdminAccess(fbUser.uid, fbUser.email);
        const verifiedForAdmin = verified && access.isAdmin;
        setIsAdmin(verifiedForAdmin);
        setIsSuperAdmin(verified && access.isSuperAdmin);
        setAdminPermissions(verifiedForAdmin ? access.permissions : []);

        if (verified) {
          let pendingPhone = '';
          try {
            pendingPhone = localStorage.getItem(PENDING_PHONE_KEY) || '';
            if (pendingPhone) localStorage.removeItem(PENDING_PHONE_KEY);
          } catch {
            pendingPhone = '';
          }

          const synthetic = isSyntheticPhoneEmail(fbUser.email);
          const cleanEmail = synthetic ? '' : fbUser.email || '';
          const cleanPhone = fbUser.phoneNumber || pendingPhone || '';

          const fallbackName =
            fbUser.displayName ||
            (cleanEmail ? cleanEmail.split('@')[0] : '') ||
            cleanPhone ||
            'Safqa Member';
          const profile = await upsertUserProfile({
            uid: fbUser.uid,
            displayName: fallbackName,
            email: cleanEmail,
            phone: cleanPhone,
            countryCode: '',
            countryName: '',
            selectedZone: '',
            photoURL: fbUser.photoURL || '',
          });

          if (cleanPhone && !profile.phone) {
            await updateUserProfile(fbUser.uid, { phone: cleanPhone });
            profile.phone = cleanPhone;
          }

          setUserProfile(profile);
          if (profile.countryCode) {
            setSelectedCountryCode(profile.countryCode);
            try {
              localStorage.setItem(COUNTRY_STORAGE_KEY, profile.countryCode);
            } catch {
              // ignore
            }
          }
          if (profile.selectedZone) {
            setSelectedZone(profile.selectedZone);
            try {
              localStorage.setItem(ZONE_STORAGE_KEY, profile.selectedZone);
            } catch {
              // ignore
            }
          }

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
            await Promise.all(guestWish.map((pid) => toggleWishlistDoc(fbUser.uid, pid, true)));
            localStorage.removeItem(GUEST_WISHLIST_KEY);
          }

          const [remoteCart, remoteWish, remoteOrders] = await Promise.all([
            fetchUserCart(fbUser.uid),
            fetchUserWishlist(fbUser.uid),
            fetchUserOrders(fbUser.uid),
          ]);
          setCart(remoteCart);
          try {
            localStorage.setItem(GUEST_CART_KEY, JSON.stringify(remoteCart));
          } catch {
            // ignore
          }
          setWishlistIds(remoteWish);
          try {
            const localOrdersRaw = localStorage.getItem('safqa_local_orders_v1');
            const localOrders: Order[] = localOrdersRaw ? JSON.parse(localOrdersRaw) : [];
            const merged = [...localOrders.filter((lo) => !remoteOrders.some((ro) => ro.id === lo.id)), ...remoteOrders];
            setOrders(merged);
          } catch {
            setOrders(remoteOrders);
          }
        }
      } catch (err) {
        console.error('Auth sync error:', err);
      } finally {
        setProfileReady(true);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const hasPermission = useCallback(
    (perm: AdminPermissionKey): boolean => {
      if (
        user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
        Boolean(user?.emailVerified)
      ) {
        return true;
      }
      if (isSuperAdmin) return true;
      return isAdmin && adminPermissions.includes(perm);
    },
    [adminPermissions, isAdmin, isSuperAdmin, user]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(
        isRtl
          ? `أهلاً بك، ${cred.user.displayName || 'عضو صفقة'}!`
          : `Welcome back, ${cred.user.displayName || 'Member'}!`,
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      showToast(msg, 'error');
    } finally {
      setAuthLoading(false);
    }
  }, [isRtl, showToast]);

  const signInWithEmail = useCallback(
    async (email: string, pass: string) => {
      setAuthLoading(true);
      try {
        await signInWithEmailAndPassword(auth, email.trim(), pass);
        showToast(isRtl ? 'تم تسجيل الدخول بنجاح.' : 'Signed in successfully.', 'success');
        return { ok: true };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            error: isRtl
              ? 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور غير مفعّل في Firebase Console. فعّل Email/Password من Authentication → Sign-in method.'
              : 'Email/Password sign-in is not enabled in Firebase Console yet. Enable Email/Password under Authentication → Sign-in method.',
          };
        }
        if (
          code === 'auth/invalid-credential' ||
          code === 'auth/user-not-found' ||
          code === 'auth/wrong-password'
        ) {
          return {
            ok: false,
            error: isRtl
              ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
              : 'Invalid email or password.',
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
    [isRtl, showToast]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, pass: string) => {
      setAuthLoading(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
        await updateProfile(cred.user, { displayName: name.trim() || 'Safqa Member' });
        void sendEmailVerification(cred.user).catch(() => {
          // Optional background verification; never block entry
        });
        showToast(
          isRtl ? 'تم إنشاء الحساب بنجاح!' : 'Account created successfully!',
          'success'
        );
        return { ok: true, needsVerification: false };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            error: isRtl
              ? 'التسجيل بالبريد الإلكتروني غير مفعّل في Firebase Console. فعّل Email/Password أو استخدم Google.'
              : 'Email/Password sign-up is not enabled in Firebase Console yet. Please sign in with Google or enable Email/Password.',
          };
        }
        if (code === 'auth/email-already-in-use') {
          return {
            ok: false,
            error: isRtl
              ? 'هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بدلاً من ذلك.'
              : 'This email is already registered. Please sign in instead.',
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
    [isRtl, showToast]
  );

  const signInWithPhonePassword = useCallback(
    async (dialCode: string, rawPhone: string, pass: string) => {
      const { digits, syntheticEmail } = buildPhoneCredentials(dialCode, rawPhone);
      if (digits.length < 6) {
        return {
          ok: false,
          error: isRtl ? 'يرجى إدخال رقم هاتف صحيح.' : 'Please enter a valid phone number.',
        };
      }
      setAuthLoading(true);
      try {
        await signInWithEmailAndPassword(auth, syntheticEmail, pass);
        showToast(isRtl ? 'تم تسجيل الدخول برقم الهاتف بنجاح.' : 'Signed in with phone.', 'success');
        return { ok: true };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            error: isRtl
              ? 'يرجى تفعيل مزود Email/Password في Firebase Console Authentication ليعمل الدخول برقم الهاتف وكلمة المرور.'
              : 'Enable Email/Password in Firebase Console Authentication to support Phone + Password sign-in.',
          };
        }
        if (
          code === 'auth/invalid-credential' ||
          code === 'auth/user-not-found' ||
          code === 'auth/wrong-password'
        ) {
          return {
            ok: false,
            error: isRtl
              ? 'رقم الهاتف أو كلمة المرور غير صحيحة.'
              : 'Invalid phone number or password.',
          };
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to sign in with phone.',
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [isRtl, showToast]
  );

  const signUpWithPhonePassword = useCallback(
    async (name: string, dialCode: string, rawPhone: string, pass: string) => {
      const { digits, fullPhone, syntheticEmail } = buildPhoneCredentials(dialCode, rawPhone);
      if (digits.length < 6) {
        return {
          ok: false,
          error: isRtl ? 'يرجى إدخال رقم هاتف صحيح.' : 'Please enter a valid phone number.',
        };
      }
      if (pass.length < 6) {
        return {
          ok: false,
          error: isRtl
            ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'
            : 'Password must be at least 6 characters.',
        };
      }
      setAuthLoading(true);
      try {
        try {
          localStorage.setItem(PENDING_PHONE_KEY, fullPhone);
        } catch {
          // ignore
        }
        const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, pass);
        const cleanName = name.trim() || fullPhone;
        await updateProfile(cred.user, { displayName: cleanName });
        try {
          await updateUserProfile(cred.user.uid, {
            displayName: cleanName,
            phone: fullPhone,
          });
          setUserProfile((prev) =>
            prev ? { ...prev, displayName: cleanName, phone: fullPhone } : prev
          );
        } catch {
          // upsertUserProfile in onAuthStateChanged will handle if doc isn't written yet
        }
        showToast(
          isRtl ? 'تم إنشاء الحساب برقم الهاتف بنجاح!' : 'Phone account created!',
          'success'
        );
        return { ok: true };
      } catch (err: unknown) {
        try {
          localStorage.removeItem(PENDING_PHONE_KEY);
        } catch {
          // ignore
        }
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/email-already-in-use') {
          return {
            ok: false,
            error: isRtl
              ? 'رقم الهاتف مسجل بالفعل. يمكنك تسجيل الدخول مباشرة.'
              : 'This phone number is already registered. Please sign in instead.',
          };
        }
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            error: isRtl
              ? 'يرجى تفعيل مزود Email/Password في Firebase Console Authentication ليعمل التسجيل برقم الهاتف وكلمة المرور.'
              : 'Enable Email/Password in Firebase Console Authentication to support Phone + Password sign-up.',
          };
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to register with phone.',
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [isRtl, showToast]
  );

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser || isSyntheticPhoneEmail(auth.currentUser.email)) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast(
        isRtl ? 'تم إعادة إرسال رابط التفعيل.' : 'Verification email resent. Check your inbox.',
        'success'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to send verification email.', 'error');
    }
  }, [isRtl, showToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      setCart([]);
      setWishlistIds([]);
      setOrders([]);
      localStorage.removeItem(GUEST_CART_KEY);
      localStorage.removeItem(GUEST_WISHLIST_KEY);
      showToast(isRtl ? 'تم تسجيل الخروج.' : 'Signed out.', 'info');
      navigate('auth', { replace: true });
    } catch {
      showToast(isRtl ? 'تعذر تسجيل الخروج.' : 'Failed to sign out.', 'error');
    }
  }, [isRtl, navigate, showToast]);

  const saveProfileChanges = useCallback(
    async (updates: {
      displayName?: string;
      email?: string;
      phone?: string;
      countryCode?: string;
      countryName?: string;
      selectedZone?: string;
      preferredPayment?: PaymentMethod;
      savedCardHint?: string;
      notificationsEnabled?: boolean;
      addresses?: Address[];
    }) => {
      if (!user || !isAccountVerified(user)) {
        showToast(
          isRtl
            ? 'يرجى تسجيل الدخول لحفظ الإعدادات.'
            : 'Please sign in to save profile changes.',
          'error'
        );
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
      showToast(isRtl ? 'تم حفظ التغييرات.' : 'Profile settings saved.', 'success');
    },
    [isRtl, showToast, user]
  );

  const addToCart = useCallback(
    async (product: Product, size: string, color: ProductColor, quantity = 1) => {
      if (product.stock <= 0) {
        showToast(isRtl ? 'هذا المنتج غير متوفر حالياً.' : 'This product is currently out of stock.', 'error');
        return;
      }
      const cleanColorId = color.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'default';
      const cleanSizeId = (size || 'STD').replace(/[^a-zA-Z0-9]/g, '_');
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
        size: size || 'Standard',
        colorName: color.name,
        colorHex: color.hex,
        quantity: nextQty,
      };

      const updatedCart = existing
        ? cart.map((c) => (c.id === itemId ? nextItem : c))
        : [...cart, nextItem];
      setCart(updatedCart);

      try {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(updatedCart));
      } catch {
        // ignore storage errors
      }

      if (user && isAccountVerified(user)) {
        try {
          await saveCartItem(user.uid, nextItem);
        } catch (err) {
          console.warn('Firestore cart sync fallback to localStorage:', err);
        }
      }

      setCartToast({
        id: Date.now(),
        productName: product.name,
        productImage: product.images[0] || '',
        formattedPrice: formatPrice(product.price),
        message: 'تمت إضافة المنتج إلى السلة بنجاح',
      });
    },
    [cart, formatPrice, isRtl, showToast, user]
  );

  const updateCartQuantity = useCallback(
    async (itemId: string, delta: number) => {
      const target = cart.find((c) => c.id === itemId);
      if (!target) return;

      const product = products.find((p) => p.id === target.productId);
      const maxStock = product ? Math.max(1, product.stock) : 20;
      const clampedQty = Math.max(1, Math.min(20, Math.min(maxStock, target.quantity + delta)));
      if (clampedQty === target.quantity) return;

      const updatedItem = { ...target, quantity: clampedQty };
      const updatedCart = cart.map((c) => (c.id === itemId ? updatedItem : c));
      setCart(updatedCart);

      try {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(updatedCart));
      } catch {
        // ignore
      }

      if (user && isAccountVerified(user)) {
        try {
          await saveCartItem(user.uid, updatedItem);
        } catch (err) {
          console.warn('Firestore cart qty sync fallback:', err);
        }
      }
    },
    [cart, products, user]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      const filtered = cart.filter((c) => c.id !== itemId);
      setCart(filtered);
      try {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(filtered));
      } catch {
        // ignore
      }
      if (user && isAccountVerified(user)) {
        try {
          await removeCartItem(user.uid, itemId);
        } catch (err) {
          console.warn('Firestore remove cart fallback:', err);
        }
      }
      showToast(isRtl ? 'تمت إزالة المنتج من السلة.' : 'Item removed from cart.', 'info');
    },
    [cart, isRtl, showToast, user]
  );

  const clearCart = useCallback(async () => {
    const ids = cart.map((c) => c.id);
    setCart([]);
    try {
      localStorage.removeItem(GUEST_CART_KEY);
    } catch {
      // ignore
    }
    if (user && isAccountVerified(user)) {
      try {
        await clearUserCart(user.uid, ids);
      } catch (err) {
        console.warn('Firestore clear cart fallback:', err);
      }
    }
  }, [cart, user]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = wishlistIds.includes(productId);
      const next = exists
        ? wishlistIds.filter((id) => id !== productId)
        : [...wishlistIds, productId];
      setWishlistIds(next);

      if (user && isAccountVerified(user)) {
        await toggleWishlistDoc(user.uid, productId, !exists);
      } else {
        localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
      }

      showToast(
        exists
          ? isRtl
            ? 'تمت الإزالة من المفضلة.'
            : 'Removed from wishlist.'
          : isRtl
          ? 'تم الحفظ في المفضلة.'
          : 'Saved to wishlist.',
        exists ? 'info' : 'success'
      );
    },
    [isRtl, showToast, user, wishlistIds]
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
      if (!user || !isAccountVerified(user)) {
        throw new Error(
          isRtl
            ? 'يرجى تسجيل الدخول بحساب موثق لإتمام الطلب.'
            : 'Please sign in with a verified account to place your order.'
        );
      }
      if (cart.length === 0) {
        throw new Error(isRtl ? 'سلة التسوق فارغة.' : 'Your shopping cart is empty.');
      }

      if (selectedCountry && (!selectedCountry.active || !selectedCountry.allowOrders)) {
        throw new Error(
          isRtl
            ? `استقبال الطلبات متوقف حالياً في ${selectedCountry.nameAr}.`
            : `Orders are currently paused for ${selectedCountry.nameEn}.`
        );
      }

      const subtotal = cartSubtotal;
      if (effectiveMinOrderAmount > 0 && subtotal < effectiveMinOrderAmount) {
        throw new Error(
          isRtl
            ? `الحد الأدنى للطلب هو ${formatPrice(effectiveMinOrderAmount)}`
            : `Minimum order amount is ${formatPrice(effectiveMinOrderAmount)}`
        );
      }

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
        afterDiscount >= effectiveFreeShippingThreshold ? 0 : effectiveShippingFee;
      const total = Math.max(1, afterDiscount + shippingFee);

      const orderPayload = {
        userId: user.uid,
        customerName: params.shippingAddress.fullName || userProfile?.displayName || 'Customer',
        customerEmail: isSyntheticPhoneEmail(user.email) ? '' : user.email || '',
        customerPhone:
          params.shippingAddress.phone || userProfile?.phone || user.phoneNumber || '',
        countryCode: selectedCountry?.code || params.shippingAddress.countryCode || '',
        currencySymbol: selectedCountry?.currencySymbol || '$',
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
      };

      let created: Order;
      if (catalogSeeded) {
        created = await createOrderWithStockUpdate(
          orderPayload,
          products,
          cart.map((c) => c.id)
        );
        await Promise.all([refreshOrders(), refreshCatalog()]);
      } else {
        created = {
          ...orderPayload,
          id: `order-${Date.now()}`,
          orderNumber: `SAF-${Math.floor(100000 + Math.random() * 900000)}`,
          status: 'Pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setOrders((prev) => [created, ...prev]);
        try {
          const prevLocalRaw = localStorage.getItem('safqa_local_orders_v1');
          const prevLocal: Order[] = prevLocalRaw ? JSON.parse(prevLocalRaw) : [];
          localStorage.setItem('safqa_local_orders_v1', JSON.stringify([created, ...prevLocal]));
          localStorage.removeItem(GUEST_CART_KEY);
        } catch {
          // ignore
        }
      }

      setCart([]);
      try {
        localStorage.removeItem(GUEST_CART_KEY);
      } catch {
        // ignore
      }
      showToast(
        isRtl
          ? `تم تأكيد الطلب رقم ${created.orderNumber}!`
          : `Order ${created.orderNumber} confirmed!`,
        'success'
      );
      return created;
    },
    [
      cart,
      cartSubtotal,
      catalogSeeded,
      effectiveFreeShippingThreshold,
      effectiveMinOrderAmount,
      effectiveShippingFee,
      formatPrice,
      isRtl,
      offers,
      products,
      refreshCatalog,
      refreshOrders,
      selectedCountry,
      showToast,
      user,
      userProfile?.displayName,
    ]
  );

  const cancelOrder = useCallback(
    async (orderId: string) => {
      await cancelPendingOrder(orderId);
      await refreshOrders();
      showToast(isRtl ? 'تم إلغاء الطلب.' : 'Order cancelled.', 'info');
    },
    [isRtl, refreshOrders, showToast]
  );

  const bootstrappedAdmin =
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && Boolean(user?.emailVerified);

  const value: StoreContextValue = {
    lang,
    setLang,
    isRtl,
    t,
    currentPage,
    selectedProductId,
    selectedOfferId,
    selectedCategory,
    activeDepartmentId,
    activeDepartment,
    categoriesSheetOpen,
    setCategoriesSheetOpen,
    selectedSubcategory,
    collectionsSort,
    searchQuery,
    searchCategory,
    searchSizeFilter,
    searchMaxPrice,
    searchSortBy,
    profileSubView,
    navigate,
    selectDepartment,
    setSelectedCategory,
    setSelectedSubcategory,
    setCollectionsSort,
    setSearchQuery,
    setSearchCategory,
    setSearchSizeFilter,
    setSearchMaxPrice,
    setSearchSortBy,
    setProfileSubView,
    goBack,
    authReady,
    profileReady,
    user,
    userProfile,
    isUserVerified: isAccountVerified(user),
    isAdmin: isAdmin || bootstrappedAdmin,
    isSuperAdmin: isSuperAdmin || bootstrappedAdmin,
    adminPermissions: bootstrappedAdmin ? ALL_ADMIN_PERMISSIONS : adminPermissions,
    hasPermission,
    authLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInWithPhonePassword,
    signUpWithPhonePassword,
    resendVerification,
    signOutUser,
    saveProfileChanges,
    countries,
    activeCountries,
    selectedCountryCode: selectedCountry.code,
    selectedCountry,
    selectedZone,
    needsRegionSelection,
    selectCountry,
    selectRegion,
    formatPrice,
    effectiveShippingFee,
    effectiveFreeShippingThreshold,
    effectiveMinOrderAmount,
    categories,
    activeCategories,
    getCategoryLabel,
    productMatchesCategory,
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
    layoutOrigin,
    toast,
    showToast,
    dismissToast,
    cartToast,
    dismissCartToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
