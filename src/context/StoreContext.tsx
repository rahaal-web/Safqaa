import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithRedirect,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  DEFAULT_COUNTRY_FALLBACK,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCT_TYPES,
} from '../data/storeDefaults';
import {
  auth,
  googleProvider,
  googleSignIn,
  isBootstrappedAdminEmail,
  isVerifiedBootstrappedAdmin,
  notifyOrder,
} from '../lib/firebase';
import {
  ALL_ADMIN_PERMISSIONS,
  clearUserCart,
  fetchActiveBanners,
  fetchAllProductsAdmin,
  fetchCategories,
  fetchCountries,
  fetchMyMerchantAccount,
  fetchMyMerchantApplication,
  fetchOffers,
  fetchProducts,
  fetchProductsFromServer,
  fetchStoreConfig,
  fetchStoreConfigFromServer,
  fetchUserCart,
  fetchUserNotifications,
  fetchUserOrders,
  fetchUserWishlist,
  getAdminAccess,
  markNotificationRead,
  removeCartItem,
  resolveStoreAssetUrl,
  saveCartItem,
  toggleWishlistDoc,
  updateUserProfile,
  upsertUserProfile,
} from '../services/firestoreService';
import {
  cancelOrderViaWorker,
  createOrderViaWorker,
} from '../services/workerApi';
import { isPublicLegalPage } from '../utils/legalInfo';
import { getTranslations, TranslationBundle } from '../i18n/translations';
import {
  applyBrandThemeToDocument,
  applyDynamicFontStylesToDocument,
  applyThemeToDocument,
  AppTheme,
  DEFAULT_BRAND_LOGO_URL,
  DEFAULT_DARK_BRAND_LOGO_URL,
  DEFAULT_PRIMARY_COLOR,
  getInitialTheme,
  getSavedThemePreference,
  readCachedResolvedFontUrls,
  readCachedStoreConfig,
  THEME_STORAGE_KEY,
  writeCachedResolvedFontUrls,
  writeCachedStoreConfig,
} from '../utils/brandTheme';
import { NO_COLOR_SENTINEL, NO_SIZE_SENTINEL } from '../utils/categoryFields';
import {
  DEFAULT_SPLASH_SETTINGS,
  normalizeSplashSettings,
} from '../utils/splashSettings';
import {
  DEFAULT_CURRENCY_SYMBOL,
  DEFAULT_LOCAL_DIAL_CODE,
  getAllVillageZonesForGovernorate,
  isLegacyCountrySeedDoc,
  isLegacyForeignSeedDoc,
  isZoneValidInGovernorate,
} from '../utils/locations';
import {
  isSyntheticPhoneEmail,
  SYNTHETIC_PHONE_EMAIL_DOMAIN,
} from '../utils/whatsapp';
import {
  DEFAULT_AUTH_SETTINGS,
  normalizeAuthSettings,
} from '../utils/authSettings';
import {
  Address,
  AdminPermissionKey,
  AppLanguage,
  AppPage,
  AuthSettingsConfig,
  Banner,
  CartItem,
  Category,
  CountrySetting,
  MAX_ORDER_ITEMS,
  MerchantAccount,
  MerchantApplication,
  Offer,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductColor,
  ProductDisplayMode,
  ProfileSubView,
  SneakerCategory,
  StoreConfig,
  UserNotification,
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
  adminTab: string | null;
  scrollY: number;
}

export type NavTransitionDirection = 'push' | 'pop' | 'tab';

interface NavigateOptions {
  productId?: string;
  offerId?: string;
  category?: 'All' | SneakerCategory;
  subcategory?: string;
  search?: string;
  profileSubView?: ProfileSubView;
  adminTab?: string | null;
  replace?: boolean;
  layoutOrigin?: string;
  transition?: NavTransitionDirection;
}

interface StoreContextValue {
  // Language, Theme & i18n
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  isRtl: boolean;
  t: TranslationBundle;
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;

  // Navigation, History Overlay Stack & Filter Persistence
  currentPage: AppPage;
  navKey: number;
  navDirection: NavTransitionDirection;
  navTransitionSeq: number;
  outgoingScrollY: number;
  getNavScrollY: (key: number) => number;
  selectedProductId: string | null;
  selectedOfferId: string | null;
  selectedCategory: 'All' | SneakerCategory;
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
  adminTab: string | null;
  setAdminTab: (tab: string | null, opts?: { replace?: boolean }) => void;
  openHistoryOverlay: (id: string, onClose: () => void) => void;
  closeHistoryOverlay: (id: string) => void;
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

  // Display View Preference
  productDisplayMode: ProductDisplayMode;
  setProductDisplayMode: (mode: ProductDisplayMode) => void;

  // Auth, Profile, Merchant & RBAC
  authReady: boolean;
  profileReady: boolean;
  user: User | null;
  guestMode: boolean;
  enterAsGuest: () => void;
  exitGuestMode: () => void;
  authInitialMode: 'login' | 'register';
  setAuthInitialMode: (mode: 'login' | 'register') => void;
  authSettings: AuthSettingsConfig;
  userProfile: UserProfile | null;
  isUserVerified: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminPermissions: AdminPermissionKey[];
  hasPermission: (perm: AdminPermissionKey) => boolean;
  merchantAccount: MerchantAccount | null;
  merchantApplication: MerchantApplication | null;
  isActiveMerchant: boolean;
  userNotifications: UserNotification[];
  unreadNotificationsCount: number;
  refreshMerchantState: () => Promise<void>;
  markUserNotificationRead: (notifId: string) => Promise<void>;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (
    preferRedirect?: boolean
  ) => Promise<{ ok: boolean; error?: string; canRetryWithRedirect?: boolean }>;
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
  countriesSeeded: boolean;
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
  allProducts: Product[];
  products: Product[];
  offers: Offer[];
  banners: Banner[];
  storeConfig: StoreConfig;
  refreshCatalog: () => Promise<void>;
  refreshBanners: () => Promise<void>;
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
    paymentMethodId?: string;
    paymentSummary: string;
    paymentReceiptUrl?: string;
    paymentReference?: string;
    initialStatus?: OrderStatus;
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
const DISPLAY_MODE_KEY = 'safqa_display_mode_v1';
const GUEST_MODE_KEY = 'safqah_guest_mode_v1';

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
  'sell',
  'merchant',
  'auth',
  'privacy',
  'terms',
  'returns',
  'contact',
  'delete-account',
];

const DEFAULT_CONFIG: StoreConfig = {
  shippingFee: 65,
  freeShippingThreshold: 1500,
  seeded: false,
  demoSeeded: false,
  brandNameEn: 'Safqah',
  brandNameAr: 'صفقة',
  browserTitleEn: 'Safqah - Shop Everything You Need',
  browserTitleAr: 'صفقة | Safqah - تسوق كل اللي تحتاجه',
  defaultPageTitleEn: 'Footwear, Fashion, Supermarket & Mobiles',
  defaultPageTitleAr: 'أحذية وملابس وسوبر ماركت وموبايلات',
  siteDescriptionEn:
    'Safqah — your store for footwear, fashion, supermarket, and mobiles in one place.',
  siteDescriptionAr:
    'صفقة، متجرك للأحذية والملابس والسوبر ماركت والموبايلات في مكان واحد.',
  logoUrl: '',
  darkLogoUrl: DEFAULT_DARK_BRAND_LOGO_URL,
  faviconUrl: '',
  primaryColor: DEFAULT_PRIMARY_COLOR,
  contactEmail: 'support@safqah.store',
  contactPhone: '+20 100 000 0000',
  contactAddress: 'القاهرة · الجيزة · الدقهلية',
  socialLinks: {},
  homeSections: DEFAULT_HOME_SECTIONS,
  defaultCountryCode: 'CA',
  arabicFontName: 'Cairo',
  arabicFontUrl: '',
  englishFontName: 'Outfit',
  englishFontUrl: '',
  categoriesBtnLabelEn: 'Safqah Categories',
  categoriesBtnLabelAr: 'أقسام صفقة',
  categoriesBtnColor: DEFAULT_PRIMARY_COLOR,
  categoriesBtnStyle: 'accent',
  defaultLanguage: 'ar',
  allowLanguageSwitch: true,
  productTypes: DEFAULT_PRODUCT_TYPES,
  defaultProductView: 'list',
  gridColsMobile: 2,
  gridColsDesktop: 4,
  paymentMethods: DEFAULT_PAYMENT_METHODS,
  merchantCommissionPercent: 10,
  bannerCarouselLimit: 5,
  bannerAutoSlideSeconds: 5,
  authSettings: DEFAULT_AUTH_SETTINGS,
  splashSettings: DEFAULT_SPLASH_SETTINGS,
};

let catalogSeedPromise: Promise<typeof import('../data/catalogSeed')> | null = null;
function loadCatalogSeed() {
  if (!catalogSeedPromise) {
    catalogSeedPromise = import('../data/catalogSeed');
  }
  return catalogSeedPromise;
}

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
        adminTab: params.get('tab') || null,
      };
    }
  } catch {
    // ignore URL parse errors
  }
  return { page: 'splash', adminTab: null };
}

function buildUrlForSnapshot(
  snap: Pick<
    NavSnapshot,
    | 'page'
    | 'productId'
    | 'offerId'
    | 'category'
    | 'subcategory'
    | 'searchQuery'
    | 'profileSubView'
    | 'adminTab'
  >
): string {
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
    if (snap.page === 'admin' && snap.adminTab) {
      url.searchParams.set('tab', snap.adminTab);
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
  let digits = rawPhone.replace(/[^\d]/g, '');
  const dialDigits = (dialCode || DEFAULT_LOCAL_DIAL_CODE).replace(/[^\d]/g, '') || '20';
  if (digits.startsWith(`00${dialDigits}`)) {
    digits = digits.slice(2 + dialDigits.length);
  } else if (digits.startsWith(dialDigits) && digits.length >= 11) {
    digits = digits.slice(dialDigits.length);
  }
  digits = digits.replace(/^0+/, '');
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

  const hasSavedDisplayModeRef = useRef<boolean>((() => {
    try {
      const saved = localStorage.getItem(DISPLAY_MODE_KEY);
      return saved === 'list' || saved === 'grid';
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

  // إدارة الوضع الفاتح والداكن مع حفظ التفضيل ومتابعة إعدادات النظام في الزيارة الأولى
  const [theme, setThemeState] = useState<AppTheme>(() => getInitialTheme());

  const setTheme = useCallback((nextTheme: AppTheme) => {
    setThemeState(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: AppTheme = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      // إذا لم يختر المستخدم ثيماً يدوياً، يتبع إعدادات جهازه تلقائياً
      if (!getSavedThemePreference()) {
        setThemeState(e.matches ? 'dark' : 'light');
      }
    };
    media.addEventListener('change', handleSystemChange);
    return () => media.removeEventListener('change', handleSystemChange);
  }, []);

  const [productDisplayMode, setProductDisplayModeState] = useState<ProductDisplayMode>(() => {
    try {
      const saved = localStorage.getItem(DISPLAY_MODE_KEY);
      if (saved === 'list' || saved === 'grid') return saved;
      return 'list';
    } catch {
      return 'list';
    }
  });

  const setProductDisplayMode = useCallback((mode: ProductDisplayMode) => {
    setProductDisplayModeState(mode);
    hasSavedDisplayModeRef.current = true;
    try {
      localStorage.setItem(DISPLAY_MODE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, []);

  const isRtl = lang === 'ar';
  const t = useMemo(() => getTranslations(lang), [lang]);

  const [categoriesSheetOpen, setCategoriesSheetOpen] = useState(false);

  // Navigation & preserved filter state
  const [currentPage, setCurrentPage] = useState<AppPage>(initialUrl.page || 'splash');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialUrl.productId || null
  );
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(
    initialUrl.offerId || null
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialUrl.category || 'All'
  );
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(
    initialUrl.subcategory || 'All'
  );
  const [collectionsSort, setCollectionsSort] = useState<CollectionsSort>('featured');
  const [searchQuery, setSearchQuery] = useState(initialUrl.searchQuery || '');
  const [searchCategory, setSearchCategory] = useState<string>('All');
  const [searchSizeFilter, setSearchSizeFilter] = useState<string>('All');
  const [searchMaxPrice, setSearchMaxPrice] = useState<number>(25000);
  const [searchSortBy, setSearchSortBy] = useState<SearchSort>('relevance');
  const [profileSubView, setProfileSubViewState] = useState<ProfileSubView>(
    initialUrl.profileSubView || 'menu'
  );
  const [adminTab, setAdminTabState] = useState<string | null>(
    initialUrl.adminTab || null
  );

  // History management refs (including modal/sheet/drawer stack)
  const snapshotsRef = useRef<Record<number, NavSnapshot>>({});
  const currentNavKeyRef = useRef<number>(0);
  const navKeyCounterRef = useRef<number>(1);
  const inAppDepthRef = useRef<number>(0);
  const overlayStackRef = useRef<Array<{ id: string; onClose: () => void }>>([]);
  const closingProgrammaticallyRef = useRef<number>(0);
  const [navKey, setNavKey] = useState<number>(0);
  const [navDirection, setNavDirection] = useState<NavTransitionDirection>('push');
  const [navTransitionSeq, setNavTransitionSeq] = useState<number>(0);
  const [outgoingScrollY, setOutgoingScrollY] = useState<number>(0);
  const getNavScrollY = useCallback((key: number) => snapshotsRef.current[key]?.scrollY ?? 0, []);

  // Auth, Merchant & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(GUEST_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissionKey[]>([]);
  const [merchantAccount, setMerchantAccount] = useState<MerchantAccount | null>(null);
  const [merchantApplication, setMerchantApplication] =
    useState<MerchantApplication | null>(null);
  const [userNotifications, setUserNotifications] = useState<UserNotification[]>([]);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Catalog, Categories, Countries & Config
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSeeded, setCatalogSeeded] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [countries, setCountries] = useState<CountrySetting[]>([DEFAULT_COUNTRY_FALLBACK]);
  const [countriesSeeded, setCountriesSeeded] = useState(true);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => {
    const cached = readCachedStoreConfig<StoreConfig>();
    if (!cached) return DEFAULT_CONFIG;
    const cachedSections = Array.isArray(cached.homeSections) ? cached.homeSections : [];
    const cachedSplashFromSection = cachedSections.find(
      (s) => s && s.splashSettings !== undefined
    )?.splashSettings;
    return {
      ...DEFAULT_CONFIG,
      ...cached,
      splashSettings: normalizeSplashSettings(
        cachedSplashFromSection ?? cached.splashSettings
      ),
    };
  });

  const products = useMemo(
    () =>
      allProducts.filter((p) => {
        if (p.active === false) return false;
        if (p.status === 'draft') return false;
        if (p.approvalStatus === 'pending' || p.approvalStatus === 'rejected') return false;
        if (p.merchantActive === false) return false;
        return true;
      }),
    [allProducts]
  );

  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(() => {
    try {
      return localStorage.getItem(COUNTRY_STORAGE_KEY) || 'CA';
    } catch {
      return 'CA';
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
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_WISHLIST_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const cartRef = useRef<CartItem[]>(cart);
  cartRef.current = cart;
  const wishlistRef = useRef<string[]>(wishlistIds);
  wishlistRef.current = wishlistIds;
  const cartRevisionRef = useRef<number>(0);
  const wishlistRevisionRef = useRef<number>(0);
  const touchedCartIdsRef = useRef<Set<string>>(new Set());
  const cartClearedInSessionRef = useRef<boolean>(false);
  const touchedWishlistIdsRef = useRef<Set<string>>(new Set());
  const authSyncSessionRef = useRef<number>(0);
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
    const timer = setTimeout(() => setToast(null), toast.type === 'error' ? 5800 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!cartToast) return;
    const timer = setTimeout(() => setCartToast(null), 4000);
    return () => clearTimeout(timer);
  }, [cartToast]);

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
      adminTab,
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    }),
    [
      adminTab,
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

  const openHistoryOverlay = useCallback((id: string, onClose: () => void) => {
    const existingIdx = overlayStackRef.current.findIndex((o) => o.id === id);
    if (existingIdx !== -1) {
      overlayStackRef.current[existingIdx].onClose = onClose;
      return;
    }
    overlayStackRef.current.push({ id, onClose });
    inAppDepthRef.current += 1;
    try {
      window.history.pushState(
        {
          navKey: currentNavKeyRef.current,
          page: latestSnapRef.current.page,
          overlayId: id,
        },
        '',
        window.location.href
      );
    } catch {
      // ignore
    }
  }, []);

  const closeHistoryOverlay = useCallback((id: string) => {
    const idx = overlayStackRef.current.findIndex((o) => o.id === id);
    if (idx === -1) return;
    overlayStackRef.current.splice(idx, 1);
    const currentState = window.history.state as { overlayId?: string } | null;
    if (currentState?.overlayId === id) {
      closingProgrammaticallyRef.current += 1;
      try {
        window.history.back();
      } catch {
        closingProgrammaticallyRef.current = Math.max(0, closingProgrammaticallyRef.current - 1);
      }
    }
  }, []);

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
      if (closingProgrammaticallyRef.current > 0) {
        closingProgrammaticallyRef.current -= 1;
        inAppDepthRef.current = Math.max(0, inAppDepthRef.current - 1);
        return;
      }

      if (overlayStackRef.current.length > 0) {
        const top = overlayStackRef.current.pop();
        inAppDepthRef.current = Math.max(0, inAppDepthRef.current - 1);
        if (top) {
          top.onClose();
        }
        return;
      }

      const exitingScrollY = window.scrollY;
      const currentSnap = snapshotsRef.current[currentNavKeyRef.current];
      if (currentSnap) {
        currentSnap.scrollY = exitingScrollY;
      }

      const targetNavKey = typeof event.state?.navKey === 'number' ? event.state.navKey : null;
      const saved = targetNavKey !== null ? snapshotsRef.current[targetNavKey] : undefined;
      inAppDepthRef.current = Math.max(0, inAppDepthRef.current - 1);

      if (saved && targetNavKey !== null) {
        const dir: NavTransitionDirection =
          targetNavKey > currentNavKeyRef.current ? 'push' : 'pop';
        currentNavKeyRef.current = targetNavKey;
        setOutgoingScrollY(exitingScrollY);
        setNavDirection(dir);
        setNavKey(targetNavKey);
        setNavTransitionSeq((seq) => seq + 1);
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
        setProfileSubViewState(saved.profileSubView);
        setAdminTabState(saved.adminTab ?? null);
      } else {
        const fallbackKey = navKeyCounterRef.current++;
        const parsed = parseInitialUrl();
        const fallbackPage = parsed.page && parsed.page !== 'splash' ? parsed.page : 'home';
        const fallbackSnap: NavSnapshot = {
          ...latestSnapRef.current,
          page: fallbackPage,
          productId: parsed.productId !== undefined ? parsed.productId : null,
          offerId: parsed.offerId !== undefined ? parsed.offerId : null,
          category: parsed.category !== undefined ? parsed.category : 'All',
          subcategory: parsed.subcategory !== undefined ? parsed.subcategory : 'All',
          searchQuery: parsed.searchQuery !== undefined ? parsed.searchQuery : '',
          profileSubView:
            parsed.profileSubView !== undefined ? parsed.profileSubView : 'menu',
          adminTab: parsed.adminTab ?? null,
          scrollY: 0,
        };
        snapshotsRef.current[fallbackKey] = fallbackSnap;
        currentNavKeyRef.current = fallbackKey;
        setOutgoingScrollY(exitingScrollY);
        setNavDirection('pop');
        setNavKey(fallbackKey);
        setNavTransitionSeq((seq) => seq + 1);
        setCurrentPage(fallbackPage);
        setSelectedProductId(fallbackSnap.productId);
        setSelectedOfferId(fallbackSnap.offerId);
        setSelectedCategory(fallbackSnap.category);
        setSelectedSubcategory(fallbackSnap.subcategory);
        setSearchQuery(fallbackSnap.searchQuery);
        setProfileSubViewState(fallbackSnap.profileSubView);
        setAdminTabState(fallbackSnap.adminTab);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const authGateRef = useRef<{
    ready: boolean;
    loggedIn: boolean;
    guest: boolean;
    needsRegion: boolean;
  }>({
    ready: false,
    loggedIn: false,
    guest: false,
    needsRegion: false,
  });

  const navigate = useCallback((page: AppPage, opts?: NavigateOptions) => {
    let targetPage = page;
    const gate = authGateRef.current;
    if (gate.ready && gate.loggedIn && targetPage === 'splash') {
      targetPage = gate.needsRegion ? 'auth' : 'home';
    }
    if (gate.ready && ((gate.loggedIn && gate.needsRegion) || (!gate.loggedIn && !gate.guest))) {
      if (targetPage !== 'splash' && targetPage !== 'auth') {
        targetPage = 'auth';
      }
    }

    // Clear any open overlays cleanly when navigating pages
    overlayStackRef.current = [];
    setCategoriesSheetOpen(false);

    const prevScrollY = window.scrollY;
    const outgoingSnap: NavSnapshot = {
      ...latestSnapRef.current,
      scrollY: prevScrollY,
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
    const nextAdminTab =
      opts?.adminTab !== undefined
        ? opts.adminTab
        : targetPage === 'admin'
        ? null
        : latestSnapRef.current.adminTab;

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
      setProfileSubViewState(opts.profileSubView);
    } else if (targetPage === 'profile') {
      setProfileSubViewState('menu');
    }
    if (opts?.adminTab !== undefined) {
      setAdminTabState(opts.adminTab);
    } else if (targetPage === 'admin') {
      setAdminTabState(null);
    }

    const nextDirection: NavTransitionDirection =
      opts?.transition ?? (outgoingSnap.page === 'splash' ? 'tab' : 'push');

    const nextSnap: NavSnapshot = {
      ...outgoingSnap,
      page: targetPage,
      productId: nextProductId,
      offerId: nextOfferId,
      category: nextCategory,
      subcategory: nextSubcategory,
      searchQuery: nextSearch,
      profileSubView: nextProfileSub,
      adminTab: nextAdminTab,
      scrollY: targetPage === 'product' ? 0 : 0,
    };

    const nextUrl = buildUrlForSnapshot(nextSnap);
    const hasViewIdentityChange =
      targetPage !== outgoingSnap.page ||
      nextDirection === 'pop' ||
      nextProductId !== outgoingSnap.productId ||
      nextOfferId !== outgoingSnap.offerId ||
      nextProfileSub !== outgoingSnap.profileSubView;

    let activeNavKey = currentNavKeyRef.current;
    if (opts?.replace || outgoingSnap.page === 'splash') {
      if (hasViewIdentityChange) {
        activeNavKey = navKeyCounterRef.current++;
        currentNavKeyRef.current = activeNavKey;
      }
      snapshotsRef.current[activeNavKey] = nextSnap;
      try {
        window.history.replaceState(
          { navKey: activeNavKey, page: targetPage },
          '',
          nextUrl
        );
      } catch {
        // ignore
      }
    } else {
      activeNavKey = navKeyCounterRef.current++;
      snapshotsRef.current[activeNavKey] = nextSnap;
      currentNavKeyRef.current = activeNavKey;
      inAppDepthRef.current += 1;
      try {
        window.history.pushState({ navKey: activeNavKey, page: targetPage }, '', nextUrl);
      } catch {
        // ignore
      }
    }

    if (opts?.layoutOrigin) {
      setLayoutOrigin(opts.layoutOrigin);
    } else if (targetPage === 'product') {
      setLayoutOrigin('carousel');
    }

    setOutgoingScrollY(prevScrollY);
    setNavDirection(nextDirection);
    setNavKey(activeNavKey);
    setNavTransitionSeq((seq) => seq + 1);
    setCurrentPage(targetPage);
  }, []);

  const setProfileSubView = useCallback(
    (view: ProfileSubView) => {
      if (latestSnapRef.current.page === 'profile' && latestSnapRef.current.profileSubView !== view) {
        navigate('profile', {
          profileSubView: view,
          transition: view === 'menu' ? 'pop' : 'push',
        });
      } else {
        setProfileSubViewState(view);
      }
    },
    [navigate]
  );

  const setAdminTab = useCallback(
    (tab: string | null, opts?: { replace?: boolean }) => {
      if (latestSnapRef.current.page === 'admin') {
        if (latestSnapRef.current.adminTab === tab) return;
        navigate('admin', { adminTab: tab, replace: opts?.replace, transition: 'tab' });
      } else {
        setAdminTabState(tab);
      }
    },
    [navigate]
  );

  const selectDepartment = useCallback(
    (
      categoryId: 'All' | SneakerCategory,
      opts?: { navigateTo?: 'home' | 'collections'; subcategory?: string }
    ) => {
      setSelectedCategory(categoryId);
      setSelectedSubcategory(opts?.subcategory || 'All');
      setCategoriesSheetOpen(false);
      const targetPage = opts?.navigateTo || (categoryId === 'All' ? 'home' : 'collections');
      navigate(targetPage, {
        category: categoryId,
        subcategory: opts?.subcategory || 'All',
      });
    },
    [navigate]
  );

  const goBack = useCallback(() => {
    if (overlayStackRef.current.length > 0 && inAppDepthRef.current > 0) {
      window.history.back();
      return;
    }

    const gate = authGateRef.current;
    if (gate.ready && gate.loggedIn && gate.needsRegion) {
      if (latestSnapRef.current.page !== 'auth') {
        navigate('auth', { replace: true, transition: 'pop' });
      }
      return;
    }
    if (gate.ready && !gate.loggedIn && !gate.guest) {
      if (latestSnapRef.current.page !== 'splash') {
        navigate('splash', { replace: true, transition: 'pop' });
      }
      return;
    }

    if (inAppDepthRef.current > 0) {
      window.history.back();
      return;
    }

    const page = latestSnapRef.current.page;
    if (page === 'admin' && latestSnapRef.current.adminTab) {
      navigate('admin', { adminTab: null, replace: true, transition: 'pop' });
      return;
    }
    if (page === 'profile' && latestSnapRef.current.profileSubView !== 'menu') {
      navigate('profile', { profileSubView: 'menu', replace: true, transition: 'pop' });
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
      sell: 'profile',
      merchant: 'profile',
      auth: 'splash',
      profile: 'home',
    };
    navigate(parentMap[page] || 'home', { replace: true, transition: 'pop' });
  }, [navigate]);

  // حقن ألوان الثيم (الفاتح/الداكن) ولون الهوية قبل رسم الواجهة لتفادي الوميض
  useLayoutEffect(() => {
    applyThemeToDocument(theme);
    applyBrandThemeToDocument(storeConfig.primaryColor, theme);
  }, [storeConfig.primaryColor, theme]);

  // Apply RTL/LTR direction, dynamic <head> title/meta/favicon, and custom uploaded EN/AR fonts
  useEffect(() => {
    let cancelled = false;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;

    const brandEn = (storeConfig.brandNameEn ?? 'Safqah').trim();
    const brandAr = (storeConfig.brandNameAr ?? 'صفقة').trim();
    const baseTitle =
      brandAr && brandEn
        ? isRtl
          ? `${brandAr} | ${brandEn}`
          : `${brandEn} | ${brandAr}`
        : isRtl
        ? brandAr || brandEn
        : brandEn || brandAr;

    const rawBrowserTitle = isRtl
      ? storeConfig.browserTitleAr
      : storeConfig.browserTitleEn;
    const hasExplicitEmptyBrowserTitle =
      typeof rawBrowserTitle === 'string' && rawBrowserTitle.trim() === '';
    const homeFullTitle =
      typeof rawBrowserTitle === 'string'
        ? rawBrowserTitle.trim() || '\u200E'
        : isRtl
        ? 'صفقة | Safqah - تسوق كل اللي تحتاجه'
        : 'Safqah - Shop Everything You Need';

    const viewedProduct =
      currentPage === 'product' && selectedProductId
        ? products.find((p) => p.id === selectedProductId)
        : undefined;
    const viewedOffer =
      currentPage === 'offer' && selectedOfferId
        ? offers.find((o) => o.id === selectedOfferId)
        : undefined;

    const viewedDeptKey = currentPage === 'collections' ? selectedCategory : 'All';
    const viewedDeptObj =
      viewedDeptKey !== 'All'
        ? categories.find(
            (c) =>
              c.id === viewedDeptKey ||
              c.nameEn.toLowerCase() === viewedDeptKey.toLowerCase() ||
              c.nameAr === viewedDeptKey
          )
        : undefined;

    const titleSuffix = !hasExplicitEmptyBrowserTitle && baseTitle ? ` | ${baseTitle}` : '';

    if (viewedProduct) {
      document.title = viewedProduct.seoTitle || `${viewedProduct.name}${titleSuffix}`;
    } else if (viewedOffer) {
      document.title = `${viewedOffer.title}${titleSuffix}`;
    } else if (viewedDeptObj) {
      const deptTitle = isRtl ? viewedDeptObj.nameAr : viewedDeptObj.nameEn;
      document.title = `${deptTitle}${titleSuffix}`;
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
      if (el) el.setAttribute('content', content);
    };
    const metaTitle = document.title === '\u200E' ? '' : document.title;
    updateMeta('meta[name="description"]', descriptionText);
    updateMeta('meta[property="og:title"]', metaTitle);
    updateMeta('meta[property="og:description"]', descriptionText);
    updateMeta('meta[name="twitter:title"]', metaTitle);
    updateMeta('meta[name="twitter:description"]', descriptionText);

    const arFontName = storeConfig.arabicFontName?.trim() || 'Cairo';
    const enFontName = storeConfig.englishFontName?.trim() || 'Outfit';
    const cachedFonts = readCachedResolvedFontUrls();
    const cachedArUrl =
      cachedFonts.arSource === (storeConfig.arabicFontUrl || '') && cachedFonts.arResolved
        ? cachedFonts.arResolved
        : storeConfig.arabicFontUrl && !storeConfig.arabicFontUrl.startsWith('firestore-asset://')
        ? storeConfig.arabicFontUrl
        : '';
    const cachedEnUrl =
      cachedFonts.enSource === (storeConfig.englishFontUrl || '') && cachedFonts.enResolved
        ? cachedFonts.enResolved
        : storeConfig.englishFontUrl && !storeConfig.englishFontUrl.startsWith('firestore-asset://')
        ? storeConfig.englishFontUrl
        : '';

    // Apply cached/Google font CSS synchronously so the old font never flashes before Firestore responds
    applyDynamicFontStylesToDocument({
      isRtl,
      arFontName,
      enFontName,
      resolvedArUrl: cachedArUrl,
      resolvedEnUrl: cachedEnUrl,
    });

    const applyHeadAssets = async () => {
      const [resolvedArUrl, resolvedEnUrl, resolvedFavicon] = await Promise.all([
        resolveStoreAssetUrl(storeConfig.arabicFontUrl),
        resolveStoreAssetUrl(storeConfig.englishFontUrl),
        resolveStoreAssetUrl(storeConfig.faviconUrl || DEFAULT_BRAND_LOGO_URL),
      ]);
      if (cancelled) return;

      writeCachedResolvedFontUrls({
        arSource: storeConfig.arabicFontUrl || '',
        arResolved: resolvedArUrl || '',
        enSource: storeConfig.englishFontUrl || '',
        enResolved: resolvedEnUrl || '',
        faviconSource: storeConfig.faviconUrl || DEFAULT_BRAND_LOGO_URL,
        faviconResolved: resolvedFavicon || '',
      });

      if (resolvedFavicon) {
        let iconLink = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
        if (!iconLink) {
          iconLink = document.createElement('link');
          iconLink.rel = 'icon';
          document.head.appendChild(iconLink);
        }
        iconLink.href = resolvedFavicon;
      }

      applyDynamicFontStylesToDocument({
        isRtl,
        arFontName,
        enFontName,
        resolvedArUrl,
        resolvedEnUrl,
      });
    };

    void applyHeadAssets();
    return () => {
      cancelled = true;
    };
  }, [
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
      const canSeeAllProducts =
        (isBootstrappedAdminEmail(auth?.currentUser?.email) &&
          Boolean(auth?.currentUser?.emailVerified)) ||
        isSuperAdmin ||
        (isAdmin &&
          (adminPermissions.includes('manageProducts') ||
            adminPermissions.includes('manageMerchants') ||
            adminPermissions.includes('manageOffers')));
      const [remoteProducts, remoteOffers, remoteConfig, remoteCategories, remoteCountries] =
        await Promise.all([
          canSeeAllProducts
            ? fetchAllProductsAdmin().catch(() => fetchProducts())
            : fetchProducts(),
          fetchOffers(),
          fetchStoreConfig(),
          fetchCategories(),
          fetchCountries(),
        ]);

      const needsLegacyCountryFallback =
        remoteCountries.length === 0 ||
        remoteCountries.every((c) => isLegacyCountrySeedDoc(c));
      const needSeedFallback =
        (remoteProducts.length === 0 && !(remoteConfig?.demoSeeded || remoteConfig?.seeded)) ||
        remoteCategories.length === 0 ||
        needsLegacyCountryFallback ||
        remoteOffers.length === 0;
      const seed = needSeedFallback ? await loadCatalogSeed() : null;

      if (remoteProducts.length > 0) {
        setAllProducts(remoteProducts);
        setCatalogSeeded(true);
      } else if (remoteConfig?.demoSeeded || remoteConfig?.seeded) {
        setAllProducts([]);
        setCatalogSeeded(true);
      } else if (seed) {
        setAllProducts(seed.LAUNCH_PRODUCTS);
        setCatalogSeeded(false);
      }

      setCategories(
        remoteCategories.length > 0 ? remoteCategories : seed?.LAUNCH_CATEGORIES || []
      );
      setCountriesSeeded(remoteCountries.length > 0);
      setCountries(
        !needsLegacyCountryFallback
          ? remoteCountries
          : seed?.LAUNCH_COUNTRIES || [DEFAULT_COUNTRY_FALLBACK]
      );
      setOffers(remoteOffers.length > 0 ? remoteOffers : seed?.LAUNCH_OFFERS || []);

      if (remoteConfig) {
        const rawRemoteSections =
          remoteConfig.homeSections && remoteConfig.homeSections.length > 0
            ? remoteConfig.homeSections.filter((s) => (s.id as string) !== 'hero_offers')
            : DEFAULT_HOME_SECTIONS;
        const remoteSections =
          rawRemoteSections.length > 0 ? rawRemoteSections : DEFAULT_HOME_SECTIONS;
        const catSec = remoteSections.find((s) => s.id === 'categories');
        const langSec =
          remoteSections.find(
            (s) => s.defaultLanguage !== undefined || s.allowLanguageSwitch !== undefined
          ) || catSec;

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

        const resolvedDefaultView: ProductDisplayMode =
          remoteConfig.defaultProductView === 'grid' ? 'grid' : 'list';
        if (!hasSavedDisplayModeRef.current) {
          setProductDisplayModeState(resolvedDefaultView);
        }

        const legacyDarkLogo = (
          remoteConfig.socialLinks as Record<string, unknown> | undefined
        )?._darkLogoUrl;
        const resolvedDarkLogoUrl =
          typeof remoteConfig.darkLogoUrl === 'string'
            ? remoteConfig.darkLogoUrl
            : typeof legacyDarkLogo === 'string'
            ? legacyDarkLogo
            : DEFAULT_DARK_BRAND_LOGO_URL;

        const splashSec =
          remoteSections.find((s) => s && s.splashSettings !== undefined) || catSec;

        const nextMergedConfig: StoreConfig = {
          ...DEFAULT_CONFIG,
          ...remoteConfig,
          darkLogoUrl: resolvedDarkLogoUrl,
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
          defaultProductView: resolvedDefaultView,
          gridColsMobile: remoteConfig.gridColsMobile === 3 ? 3 : 2,
          gridColsDesktop:
            remoteConfig.gridColsDesktop && remoteConfig.gridColsDesktop >= 3 && remoteConfig.gridColsDesktop <= 6
              ? remoteConfig.gridColsDesktop
              : 4,
          paymentMethods:
            Array.isArray(remoteConfig.paymentMethods) && remoteConfig.paymentMethods.length > 0
              ? remoteConfig.paymentMethods
              : DEFAULT_PAYMENT_METHODS,
          merchantCommissionPercent:
            typeof remoteConfig.merchantCommissionPercent === 'number' &&
            Number.isFinite(remoteConfig.merchantCommissionPercent)
              ? Math.min(100, Math.max(0, remoteConfig.merchantCommissionPercent))
              : 10,
          bannerCarouselLimit:
            typeof remoteConfig.bannerCarouselLimit === 'number' &&
            Number.isFinite(remoteConfig.bannerCarouselLimit)
              ? Math.min(20, Math.max(1, Math.floor(remoteConfig.bannerCarouselLimit)))
              : 5,
          bannerAutoSlideSeconds:
            typeof remoteConfig.bannerAutoSlideSeconds === 'number' &&
            Number.isFinite(remoteConfig.bannerAutoSlideSeconds)
              ? Math.min(30, Math.max(2, Math.floor(remoteConfig.bannerAutoSlideSeconds)))
              : 5,
          authSettings: normalizeAuthSettings(remoteConfig.authSettings),
          splashSettings: normalizeSplashSettings(
            splashSec?.splashSettings ?? remoteConfig.splashSettings
          ),
        };
        writeCachedStoreConfig(nextMergedConfig as unknown as Record<string, unknown>);
        setStoreConfig(nextMergedConfig);
      }
    } catch (err) {
      console.error('Failed to load catalog:', err);
      setCatalogError('Unable to load live catalog. Showing launch collection.');
      try {
        const seed = await loadCatalogSeed();
        setAllProducts((prev) => (prev.length > 0 ? prev : seed.LAUNCH_PRODUCTS));
        setCategories((prev) => (prev.length > 0 ? prev : seed.LAUNCH_CATEGORIES));
        setCountries((prev) =>
          prev.length > 0 && !prev.every((c) => isLegacyCountrySeedDoc(c))
            ? prev
            : seed.LAUNCH_COUNTRIES
        );
        setOffers((prev) => (prev.length > 0 ? prev : seed.LAUNCH_OFFERS));
      } catch (seedErr) {
        console.error('Failed to load fallback catalog seed:', seedErr);
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshBanners = useCallback(async () => {
    const canViewAllAdminBanners =
      (isBootstrappedAdminEmail(user?.email) && Boolean(user?.emailVerified)) ||
      isSuperAdmin ||
      (isAdmin &&
        (adminPermissions.includes('manageOffers') ||
          adminPermissions.includes('manageWebsiteSettings') ||
          adminPermissions.includes('manageProducts')));

    const loadFallbackBanners = async () => {
      let demoCleared = false;
      try {
        demoCleared = localStorage.getItem('safqa_demo_banners_cleared_v1') === '1';
      } catch {
        // ignore
      }
      if (demoCleared) {
        setBanners([]);
        return;
      }
      try {
        const seed = await loadCatalogSeed();
        setBanners(seed.LAUNCH_BANNERS);
      } catch {
        setBanners([]);
      }
    };

    try {
      let remoteBanners: Banner[] = [];
      if (canViewAllAdminBanners) {
        try {
          const { fetchAllBannersAdmin } = await import('../services/firestoreService');
          remoteBanners = await fetchAllBannersAdmin();
        } catch {
          remoteBanners = await fetchActiveBanners();
        }
      } else {
        remoteBanners = await fetchActiveBanners();
      }

      if (remoteBanners.length > 0) {
        setBanners(remoteBanners);
      } else {
        await loadFallbackBanners();
      }
    } catch {
      await loadFallbackBanners();
    }
  }, [adminPermissions, isAdmin, isSuperAdmin, user?.email, user?.emailVerified]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Once admin privileges resolve, upgrade product list to include pending/inactive/rejected items
  useEffect(() => {
    const canSeeAllProducts =
      (isBootstrappedAdminEmail(user?.email) && Boolean(user?.emailVerified)) ||
      isSuperAdmin ||
      (isAdmin &&
        (adminPermissions.includes('manageProducts') ||
          adminPermissions.includes('manageMerchants') ||
          adminPermissions.includes('manageOffers')));
    if (!canSeeAllProducts || !catalogSeeded) return;
    let cancelled = false;
    void fetchAllProductsAdmin()
      .then((adminProds) => {
        if (!cancelled && adminProds.length > 0) {
          setAllProducts(adminProds);
        }
      })
      .catch(() => {
        // Keep public catalog on failure
      });
    return () => {
      cancelled = true;
    };
  }, [adminPermissions, catalogSeeded, isAdmin, isSuperAdmin, user?.email, user?.emailVerified]);

  useEffect(() => {
    void refreshBanners();
  }, [refreshBanners]);

  const publishLaunchCatalog = useCallback(async () => {
    try {
      const { seedInitialCatalog } = await import('../services/firestoreService');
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

  // Never re-seed demo products once demoSeeded is true or when data comes from stale local cache
  const autoSeededDeptsRef = useRef(false);
  useEffect(() => {
    if (autoSeededDeptsRef.current) return;
    if (catalogLoading || !authReady || catalogError) return;
    if (storeConfig.demoSeeded) return;
    const canSeedDemo =
      (isBootstrappedAdminEmail(user?.email) && Boolean(user?.emailVerified)) ||
      isSuperAdmin ||
      (isAdmin && adminPermissions.includes('manageProducts'));
    if (!canSeedDemo) return;

    autoSeededDeptsRef.current = true;
    const runSeed = async () => {
      const { collectMissingDemoProducts, LAUNCH_CATEGORIES } = await loadCatalogSeed();
      const targetCategories = categories.length > 0 ? categories : LAUNCH_CATEGORIES;
      const persistedProducts = catalogSeeded ? allProducts : [];
      const missing = collectMissingDemoProducts(persistedProducts, targetCategories);
      if (missing.length === 0 && catalogSeeded) return 0;

      // Always confirm authoritative server state so local persistent cache cannot trigger duplicate demo seeding
      const [serverConfig, serverProducts] = await Promise.all([
        fetchStoreConfigFromServer(),
        fetchProductsFromServer(),
      ]);
      if (serverConfig?.demoSeeded) {
        setStoreConfig((prev) => {
          const updated = { ...prev, demoSeeded: true };
          writeCachedStoreConfig(updated as unknown as Record<string, unknown>);
          return updated;
        });
        return 0;
      }
      const isServerSeeded = Boolean(serverConfig?.seeded) || serverProducts.length > 0;
      const serverPersisted = isServerSeeded ? serverProducts : [];
      const serverMissing = collectMissingDemoProducts(serverPersisted, targetCategories);
      if (serverMissing.length === 0 && isServerSeeded) {
        return 0;
      }
      if (!isServerSeeded) {
        const { seedInitialCatalog } = await import('../services/firestoreService');
        await seedInitialCatalog(false);
        return serverMissing.length;
      }
      const { seedMissingDepartmentProductsAdmin } = await import('../services/firestoreService');
      return await seedMissingDepartmentProductsAdmin(serverPersisted, targetCategories);
    };

    void runSeed()
      .then((added) => {
        if (added > 0) {
          void refreshCatalog();
          showToast(
            isRtl
              ? `تمت إضافة ${added} منتج تجريبي موزعة على الأقسام.`
              : `Added ${added} demo products across categories.`,
            'info'
          );
        }
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
        if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('network')) {
          autoSeededDeptsRef.current = false;
          return;
        }
        console.error('Demo auto-seed failed:', err);
        showToast(
          isRtl
            ? 'تعذر إضافة المنتجات التجريبية تلقائياً. تأكد من تحديث قواعد Firestore أو أضفها من لوحة الإدارة.'
            : 'Could not auto-seed demo products. Verify Firestore rules or trigger seeding from Admin.',
          'error'
        );
      });
  }, [
    adminPermissions,
    allProducts,
    authReady,
    catalogError,
    catalogLoading,
    catalogSeeded,
    categories,
    isAdmin,
    isRtl,
    isSuperAdmin,
    refreshCatalog,
    showToast,
    storeConfig.demoSeeded,
    user?.email,
    user?.emailVerified,
  ]);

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
      if (product.category === matchedCat.nameEn || product.category === matchedCat.nameAr)
        return true;
      if (matchedCat.subcategories?.includes(product.category)) return true;
      return false;
    },
    [categories]
  );

  // Governorates, Cities, Villages & Unified Pricing Helpers
  const activeCountries = useMemo(() => {
    const usesOnlyLegacyCountrySeeds =
      countries.length > 0 && countries.every((c) => isLegacyCountrySeedDoc(c));
    const source = usesOnlyLegacyCountrySeeds ? [DEFAULT_COUNTRY_FALLBACK] : countries;
    return source
      .filter((c) => c.active && !isLegacyForeignSeedDoc(c))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [countries]);

  const selectedCountry = useMemo(() => {
    const byCode = activeCountries.find((c) => c.code === selectedCountryCode);
    if (byCode) return byCode;
    return (
      activeCountries.find((c) => c.code === storeConfig.defaultCountryCode) ||
      activeCountries[0] ||
      DEFAULT_COUNTRY_FALLBACK
    );
  }, [activeCountries, selectedCountryCode, storeConfig.defaultCountryCode]);

  const authSettings = useMemo(
    () => normalizeAuthSettings(storeConfig.authSettings),
    [storeConfig.authSettings]
  );

  const bootstrappedAdmin = isVerifiedBootstrappedAdmin(user);

  const needsRegionSelection = useMemo(() => {
    if (!authReady || !profileReady || !user) return false;
    if (bootstrappedAdmin) return false;
    const enabledSteps = authSettings.registrationSteps.filter((s) => s.enabled);
    if (enabledSteps.length === 0) return false;
    if (!userProfile) return true;
    const profCode = (userProfile.countryCode || '').trim().toUpperCase();
    const matchedGov = activeCountries.find((c) => c.code === profCode);
    if (!matchedGov) return true;
    const requireRegion = enabledSteps.some((s) => s.id === 'region');
    if (requireRegion) {
      const activeZone = (userProfile.selectedZone || '').trim();
      const hasPlaces = getAllVillageZonesForGovernorate(matchedGov).length > 0;
      if (hasPlaces && (!activeZone || !isZoneValidInGovernorate(matchedGov, activeZone))) {
        return true;
      }
    }
    return false;
  }, [
    activeCountries,
    authReady,
    authSettings.registrationSteps,
    bootstrappedAdmin,
    profileReady,
    user,
    userProfile,
  ]);

  const enterAsGuest = useCallback(() => {
    if (!authSettings.allowGuestBrowsing) {
      navigate('auth', { replace: true });
      return;
    }
    setGuestMode(true);
    try {
      sessionStorage.setItem(GUEST_MODE_KEY, '1');
    } catch {
      // ignore
    }
    authGateRef.current.guest = true;
    navigate('home', { replace: true });
  }, [authSettings.allowGuestBrowsing, navigate]);

  const exitGuestMode = useCallback(() => {
    setGuestMode(false);
    try {
      sessionStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      // ignore
    }
    authGateRef.current.guest = false;
  }, []);

  authGateRef.current = {
    ready: authReady && profileReady,
    loggedIn: Boolean(user),
    guest: authSettings.allowGuestBrowsing ? guestMode : false,
    needsRegion: needsRegionSelection,
  };

  useEffect(() => {
    if (!authReady) return;
    if (isPublicLegalPage(currentPage)) return;
    if (user && currentPage === 'splash') {
      navigate(bootstrappedAdmin ? 'admin' : 'home', { replace: true });
      return;
    }
    if (!profileReady) return;
    if (user && needsRegionSelection && currentPage !== 'auth') {
      navigate('auth', { replace: true });
      return;
    }
    if (!user && !authSettings.allowGuestBrowsing) {
      if (guestMode) {
        exitGuestMode();
      }
      if (currentPage !== 'splash' && currentPage !== 'auth') {
        navigate('auth', { replace: true });
      }
      return;
    }
    if (!user && !guestMode && currentPage !== 'splash' && currentPage !== 'auth') {
      // If user opened a direct storefront link (e.g. ?p=home), allow seamless guest browsing except restricted account pages
      const protectedPages: AppPage[] = ['checkout', 'orders', 'profile', 'sell', 'merchant', 'admin'];
      if (!protectedPages.includes(currentPage)) {
        setGuestMode(true);
        try {
          sessionStorage.setItem(GUEST_MODE_KEY, '1');
        } catch {
          // ignore
        }
      } else {
        navigate('auth', { replace: true });
      }
    }
  }, [
    authReady,
    authSettings.allowGuestBrowsing,
    bootstrappedAdmin,
    currentPage,
    exitGuestMode,
    guestMode,
    navigate,
    needsRegionSelection,
    profileReady,
    user,
  ]);

  const selectRegion = useCallback(
    async (countryCode: string, zone: string) => {
      const upper = countryCode.toUpperCase();
      const target =
        activeCountries.find((c) => c.code === upper) ||
        countries.find((c) => c.code === upper);
      const validZones = target ? getAllVillageZonesForGovernorate(target) : [];
      const trimmedZone = zone.trim();
      const cleanZone =
        trimmedZone && (validZones.length === 0 || (target && isZoneValidInGovernorate(target, trimmedZone)))
          ? trimmedZone.slice(0, 80)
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
          const displayGovName = target.nameAr || target.nameEn;
          if (userProfile) {
            await updateUserProfile(user.uid, {
              countryCode: target.code,
              countryName: displayGovName,
              selectedZone: cleanZone,
            });
            setUserProfile((prev) =>
              prev
                ? {
                    ...prev,
                    countryCode: target.code,
                    countryName: displayGovName,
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
              countryName: displayGovName,
              selectedZone: cleanZone,
              photoURL: user.photoURL || '',
            });
            setUserProfile({
              ...created,
              countryCode: target.code,
              countryName: displayGovName,
              selectedZone: cleanZone,
            });
          }
        } catch (err) {
          console.error('Failed saving selected region:', err);
          showToast(
            isRtl ? 'تعذر حفظ المحافظة والقرية المختارة.' : 'Could not save selected area.',
            'error'
          );
          throw err;
        }
      }
    },
    [activeCountries, countries, isRtl, showToast, user, userProfile]
  );

  const selectCountry = useCallback(
    async (countryCode: string) => {
      const upper = countryCode.toUpperCase();
      const target =
        activeCountries.find((c) => c.code === upper) ||
        countries.find((c) => c.code === upper);
      const validZones = target ? getAllVillageZonesForGovernorate(target) : [];
      const nextZone =
        target && isZoneValidInGovernorate(target, selectedZone)
          ? selectedZone
          : validZones[0] || '';
      await selectRegion(upper, nextZone);
    },
    [activeCountries, countries, selectRegion, selectedZone]
  );

  const formatPrice = useCallback(
    (amount: number) => {
      const symbol = isRtl ? DEFAULT_CURRENCY_SYMBOL : 'EGP';
      return `${symbol} ${Number(amount || 0).toLocaleString(isRtl ? 'ar-EG' : 'en-US')}`;
    },
    [isRtl]
  );

  const effectiveShippingFee = selectedCountry?.shippingFee ?? storeConfig.shippingFee;
  const effectiveFreeShippingThreshold =
    selectedCountry?.freeShippingThreshold ?? storeConfig.freeShippingThreshold;
  const effectiveMinOrderAmount = selectedCountry?.minOrderAmount ?? 0;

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

  const refreshMerchantState = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser || !isAccountVerified(fbUser)) {
      setMerchantAccount(null);
      setMerchantApplication(null);
      setUserNotifications([]);
      return;
    }
    const [mAcc, mApp, notifs] = await Promise.all([
      fetchMyMerchantAccount(fbUser.uid),
      fetchMyMerchantApplication(fbUser.uid),
      fetchUserNotifications(fbUser.uid),
    ]);
    setMerchantAccount(mAcc);
    setMerchantApplication(mApp);
    setUserNotifications(notifs);
  }, []);

  const markUserNotificationRead = useCallback(async (notifId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setUserNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    await markNotificationRead(uid, notifId);
  }, []);

  // Auth listener & non-blocking background Firestore user sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      const sessionId = ++authSyncSessionRef.current;
      touchedCartIdsRef.current.clear();
      cartClearedInSessionRef.current = false;
      touchedWishlistIdsRef.current.clear();

      if (!fbUser) {
        setUser(null);
        setUserProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminPermissions([]);
        setMerchantAccount(null);
        setMerchantApplication(null);
        setUserNotifications([]);
        setOrders([]);
        setToast(null);
        setProfileReady(true);
        setAuthReady(true);
        return;
      }

      // Immediately unblock the UI and route logged-in users to home without awaiting Firestore
      setUser(fbUser);
      setGuestMode(false);
      try {
        sessionStorage.removeItem(GUEST_MODE_KEY);
      } catch {
        // ignore
      }
      setProfileReady(false);
      setAuthReady(true);

      const verified = isAccountVerified(fbUser);

      // Background task 1: verify admin access & load/upsert user profile (gates only admin/merchant/checkout/region check)
      void (async () => {
        try {
          const accessPromise = getAdminAccess(fbUser.uid, fbUser.email);
          let profilePromise: Promise<UserProfile | null> = Promise.resolve(null);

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

            profilePromise = upsertUserProfile({
              uid: fbUser.uid,
              displayName: fallbackName,
              email: cleanEmail,
              phone: cleanPhone,
              countryCode: '',
              countryName: '',
              selectedZone: '',
              photoURL: fbUser.photoURL || '',
            }).then(async (prof) => {
              if (cleanPhone && !prof.phone) {
                try {
                  await updateUserProfile(fbUser.uid, { phone: cleanPhone });
                  prof.phone = cleanPhone;
                } catch {
                  // ignore phone backfill error
                }
              }
              return prof;
            });
          }

          const [access, profile] = await Promise.all([accessPromise, profilePromise]);
          if (authSyncSessionRef.current !== sessionId) return;

          const isBootstrappedVerified = isVerifiedBootstrappedAdmin(fbUser);
          const allowsBootstrappedAdmin =
            !isBootstrappedAdminEmail(fbUser.email) || isBootstrappedVerified;
          const verifiedForAdmin = verified && access.isAdmin && allowsBootstrappedAdmin;
          setIsAdmin(verifiedForAdmin);
          setIsSuperAdmin(verified && access.isSuperAdmin && allowsBootstrappedAdmin);
          setAdminPermissions(verifiedForAdmin ? access.permissions : []);

          if (profile) {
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
          }
        } catch (err) {
          console.error('Auth profile/access sync error:', err);
        } finally {
          if (authSyncSessionRef.current === sessionId) {
            setProfileReady(true);
          }
        }
      })();

      if (!verified) return;

      // Background task 2: sync cart safely without clearing local data before save or overwriting user edits
      void (async () => {
        const startCartRev = cartRevisionRef.current;
        let localSnapshot: CartItem[] = [];
        try {
          const raw = localStorage.getItem(GUEST_CART_KEY);
          localSnapshot = raw ? JSON.parse(raw) : [];
        } catch {
          localSnapshot = [];
        }

        const failedLocalIds = new Set<string>();
        if (localSnapshot.length > 0) {
          const saveResults = await Promise.allSettled(
            localSnapshot.map((item) =>
              saveCartItem(fbUser.uid, {
                ...item,
                userId: fbUser.uid,
              })
            )
          );
          saveResults.forEach((res, idx) => {
            if (res.status === 'rejected') {
              failedLocalIds.add(localSnapshot[idx].id);
            }
          });
        }

        if (authSyncSessionRef.current !== sessionId) return;

        try {
          const remoteCart = await fetchUserCart(fbUser.uid);
          if (authSyncSessionRef.current !== sessionId) return;
          if (cartClearedInSessionRef.current) return;

          const currentCart = cartRef.current;
          const touched = touchedCartIdsRef.current;
          const userEdited = cartRevisionRef.current !== startCartRev;

          let nextCart: CartItem[];
          if (!userEdited) {
            const byId = new Map<string, CartItem>();
            remoteCart.forEach((item) => byId.set(item.id, item));
            localSnapshot.forEach((item) => {
              if (failedLocalIds.has(item.id) || !byId.has(item.id)) {
                byId.set(item.id, { ...item, userId: fbUser.uid });
              }
            });
            nextCart = Array.from(byId.values());
          } else {
            const byId = new Map<string, CartItem>();
            currentCart.forEach((item) => byId.set(item.id, item));
            remoteCart.forEach((item) => {
              if (!touched.has(item.id) && !byId.has(item.id)) {
                byId.set(item.id, item);
              }
            });
            localSnapshot.forEach((item) => {
              if (failedLocalIds.has(item.id) && !touched.has(item.id) && !byId.has(item.id)) {
                byId.set(item.id, { ...item, userId: fbUser.uid });
              }
            });
            nextCart = Array.from(byId.values());
          }

          setCart(nextCart);
          try {
            localStorage.setItem(GUEST_CART_KEY, JSON.stringify(nextCart));
          } catch {
            // ignore
          }
        } catch (err) {
          console.warn('Background cart sync failed; keeping local cart:', err);
        }
      })();

      // Background task 3: sync wishlist safely without clearing local data before save or overwriting user edits
      void (async () => {
        const startWishRev = wishlistRevisionRef.current;
        let localWishSnapshot: string[] = [];
        try {
          const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
          localWishSnapshot = raw ? JSON.parse(raw) : [];
        } catch {
          localWishSnapshot = [];
        }

        const failedWishIds = new Set<string>();
        if (localWishSnapshot.length > 0) {
          const wishResults = await Promise.allSettled(
            localWishSnapshot.map((pid) => toggleWishlistDoc(fbUser.uid, pid, true))
          );
          wishResults.forEach((res, idx) => {
            if (res.status === 'rejected') {
              failedWishIds.add(localWishSnapshot[idx]);
            }
          });
        }

        if (authSyncSessionRef.current !== sessionId) return;

        try {
          const remoteWish = await fetchUserWishlist(fbUser.uid);
          if (authSyncSessionRef.current !== sessionId) return;

          const currentWish = wishlistRef.current;
          const touched = touchedWishlistIdsRef.current;
          const userEdited = wishlistRevisionRef.current !== startWishRev;

          let nextWish: string[];
          if (!userEdited) {
            const set = new Set<string>(remoteWish);
            failedWishIds.forEach((id) => set.add(id));
            nextWish = Array.from(set);
          } else {
            const set = new Set<string>(currentWish);
            remoteWish.forEach((id) => {
              if (!touched.has(id)) {
                set.add(id);
              }
            });
            failedWishIds.forEach((id) => {
              if (!touched.has(id)) {
                set.add(id);
              }
            });
            nextWish = Array.from(set);
          }

          setWishlistIds(nextWish);
          try {
            localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(nextWish));
          } catch {
            // ignore
          }
        } catch (err) {
          console.warn('Background wishlist sync failed; keeping local wishlist:', err);
        }
      })();

      // Background task 4: load orders
      setOrdersLoading(true);
      void fetchUserOrders(fbUser.uid)
        .then((remoteOrders) => {
          if (authSyncSessionRef.current !== sessionId) return;
          try {
            const localOrdersRaw = localStorage.getItem('safqa_local_orders_v1');
            const localOrders: Order[] = localOrdersRaw ? JSON.parse(localOrdersRaw) : [];
            const merged = [
              ...localOrders.filter((lo) => !remoteOrders.some((ro) => ro.id === lo.id)),
              ...remoteOrders,
            ];
            setOrders(merged);
          } catch {
            setOrders(remoteOrders);
          }
        })
        .catch((err) => {
          console.warn('Background orders load failed:', err);
        })
        .finally(() => {
          if (authSyncSessionRef.current === sessionId) {
            setOrdersLoading(false);
          }
        });

      // Background task 5: load merchant account, merchant application & notifications independently
      void fetchMyMerchantAccount(fbUser.uid)
        .then((mAcc) => {
          if (authSyncSessionRef.current === sessionId) setMerchantAccount(mAcc);
        })
        .catch((err) => console.warn('Background merchant account load failed:', err));

      void fetchMyMerchantApplication(fbUser.uid)
        .then((mApp) => {
          if (authSyncSessionRef.current === sessionId) setMerchantApplication(mApp);
        })
        .catch((err) => console.warn('Background merchant application load failed:', err));

      void fetchUserNotifications(fbUser.uid)
        .then((notifs) => {
          if (authSyncSessionRef.current === sessionId) setUserNotifications(notifs);
        })
        .catch((err) => console.warn('Background notifications load failed:', err));
    });

    return () => unsub();
  }, []);

  const hasPermission = useCallback(
    (perm: AdminPermissionKey): boolean => {
      if (isBootstrappedAdminEmail(user?.email) && Boolean(user?.emailVerified)) {
        return true;
      }
      if (isSuperAdmin) return true;
      return isAdmin && adminPermissions.includes(perm);
    },
    [adminPermissions, isAdmin, isSuperAdmin, user]
  );

  const isActiveMerchant = useMemo(
    () => Boolean(user && isAccountVerified(user) && merchantAccount?.status === 'active'),
    [merchantAccount?.status, user]
  );

  const unreadNotificationsCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications]
  );

  const formatSocialAuthError = useCallback(
    (err: unknown, providerName: 'Google' = 'Google'): { code: string; message: string } => {
      const code = typeof (err as { code?: unknown })?.code === 'string'
        ? (err as { code: string }).code
        : '';
      const rawMessage = err instanceof Error ? err.message : String(err || '');
      const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
      const arProvider = 'Google';

      if (code === 'auth/unauthorized-domain') {
        return {
          code,
          message: isRtl
            ? `تعذر تسجيل الدخول لأن النطاق الحالي (${hostname}) غير مضاف ضمن النطاقات المصرح بها (Authorized Domains) في Firebase Console.`
            : `Sign-in failed because "${hostname}" is not added to Authorized Domains in Firebase Console.`,
        };
      }
      if (code === 'auth/popup-blocked') {
        return {
          code,
          message: isRtl
            ? 'تم حظر نافذة تسجيل الدخول المنبثقة. جرّب السماح بالنوافذ المنبثقة أو استخدام المتابعة بإعادة التوجيه.'
            : 'The sign-in popup was blocked by the browser. Please allow popups or retry with redirect.',
        };
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return {
          code,
          message: isRtl
            ? 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.'
            : `The ${providerName} sign-in window was closed before completing.`,
        };
      }
      if (code === 'auth/operation-not-allowed') {
        return {
          code,
          message: isRtl
            ? `تسجيل الدخول بحساب ${arProvider} غير مفعّل في Firebase Console.`
            : `${providerName} Sign-In is not enabled in Firebase Console.`,
        };
      }
      if (code === 'auth/network-request-failed') {
        return {
          code,
          message: isRtl
            ? `تعذر الاتصال بالإنترنت أو بخدمات ${arProvider}. تأكد من اتصالك وأعد المحاولة.`
            : `Network error while connecting to ${providerName} Sign-In. Please check your connection.`,
        };
      }
      if (code === 'auth/account-exists-with-different-credential') {
        return {
          code,
          message: isRtl
            ? 'هذا البريد الإلكتروني مسجل بالفعل بطريقة دخول أخرى (مثل Google أو البريد الإلكتروني).'
            : 'An account already exists with the same email using a different sign-in method.',
        };
      }
      if (
        code === 'auth/missing-or-invalid-nonce' ||
        rawMessage.toLowerCase().includes('missing initial state')
      ) {
        return {
          code,
          message: isRtl
            ? 'تعذر إكمال جلسة المصادقة داخل التطبيق المثبّت بسبب قيود المتصفح. جرّب تسجيل الدخول عبر المتصفح أو بالبريد/الهاتف.'
            : 'Browser storage isolation blocked the redirect session. Try signing in via browser or email/phone.',
        };
      }
      return {
        code,
        message: isRtl
          ? `تعذر تسجيل الدخول بحساب ${arProvider}${code ? ` (${code})` : ''}. حاول مرة أخرى.`
          : rawMessage || `${providerName} sign-in failed.`,
      };
    },
    [isRtl]
  );

  // إتمام تسجيل الدخول في حال العودة من المصادقة الاجتماعية بإعادة التوجيه (خاصة في وضع التطبيق المثبت PWA)
  useEffect(() => {
    let cancelled = false;
    const pendingProvider = (() => {
      try {
        const stored = sessionStorage.getItem('safqa_social_redirect_provider');
        if (stored === 'Google') return stored;
        if (sessionStorage.getItem('safqa_google_redirect_pending') === '1') return 'Google';
        return null;
      } catch {
        return null;
      }
    })();

    if (pendingProvider) {
      setAuthLoading(true);
    }

    getRedirectResult(auth)
      .then((result) => {
        if (cancelled) return;
        try {
          sessionStorage.removeItem('safqa_social_redirect_provider');
          sessionStorage.removeItem('safqa_google_redirect_pending');
        } catch {
          // ignore
        }
        if (result?.user) {
          setAuthError(null);
          showToast(
            isRtl
              ? `أهلاً بك، ${result.user.displayName || 'عضو صفقة'}!`
              : `Welcome back, ${result.user.displayName || 'Member'}!`,
            'success'
          );
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        try {
          sessionStorage.removeItem('safqa_social_redirect_provider');
          sessionStorage.removeItem('safqa_google_redirect_pending');
        } catch {
          // ignore
        }
        const { message } = formatSocialAuthError(err, pendingProvider || 'Google');
        setAuthError(message);
        showToast(message, 'error');
      })
      .finally(() => {
        if (!cancelled && pendingProvider) {
          setAuthLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [formatSocialAuthError, isRtl, showToast]);

  const signInWithSocialProvider = useCallback(
    async (
      provider: AuthProvider,
      providerName: 'Google',
      preferRedirect = false
    ): Promise<{ ok: boolean; error?: string; canRetryWithRedirect?: boolean }> => {
      setAuthLoading(true);
      setAuthError(null);

      const isStandalone =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(display-mode: standalone)').matches ||
          (window.navigator as { standalone?: boolean }).standalone === true);
      const isInIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
      const isIOS =
        typeof navigator !== 'undefined' &&
        (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
          (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

      try {
        if (!isInIframe && (preferRedirect || (isStandalone && isIOS))) {
          try {
            sessionStorage.setItem('safqa_social_redirect_provider', providerName);
          } catch {
            // ignore
          }
          await signInWithRedirect(auth, provider);
          return { ok: true };
        }

        const cred = await googleSignIn(auth, provider);
        showToast(
          isRtl
            ? `أهلاً بك، ${cred.user.displayName || 'عضو صفقة'}!`
            : `Welcome back, ${cred.user.displayName || 'Member'}!`,
          'success'
        );
        return { ok: true };
      } catch (err: unknown) {
        const rawCode =
          typeof (err as { code?: unknown })?.code === 'string'
            ? (err as { code: string }).code
            : '';

        if (
          !isInIframe &&
          (rawCode === 'auth/popup-blocked' ||
            rawCode === 'auth/operation-not-supported-in-this-environment' ||
            (isStandalone &&
              (rawCode === 'auth/internal-error' || rawCode === 'auth/web-storage-unsupported')))
        ) {
          try {
            sessionStorage.setItem('safqa_social_redirect_provider', providerName);
          } catch {
            // ignore
          }
          try {
            await signInWithRedirect(auth, provider);
            return { ok: true };
          } catch (redirectErr: unknown) {
            const { message } = formatSocialAuthError(redirectErr, providerName);
            setAuthError(message);
            showToast(message, 'error');
            return { ok: false, error: message };
          }
        }

        const { code, message } = formatSocialAuthError(err, providerName);
        setAuthError(message);
        showToast(message, 'error');
        const canRetryWithRedirect =
          !isInIframe &&
          isStandalone &&
          (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request');
        return { ok: false, error: message, canRetryWithRedirect };
      } finally {
        setAuthLoading(false);
      }
    },
    [formatSocialAuthError, isRtl, showToast]
  );

  const signInWithGoogle = useCallback(
    async (preferRedirect = false) => {
      const canUseGoogle =
        (authSettings.allowLogin && authSettings.loginMethods.google) ||
        (authSettings.allowRegistration && authSettings.registerMethods.google);
      if (!canUseGoogle) {
        const msg = isRtl
          ? 'الدخول عبر Google معطّل حالياً من إعدادات المتجر.'
          : 'Google sign-in is currently disabled by store settings.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      return signInWithSocialProvider(googleProvider, 'Google', preferRedirect);
    },
    [
      authSettings.allowLogin,
      authSettings.allowRegistration,
      authSettings.loginMethods.google,
      authSettings.registerMethods.google,
      isRtl,
      signInWithSocialProvider,
    ]
  );

  const signInWithEmail = useCallback(
    async (email: string, pass: string) => {
      if (!authSettings.allowLogin || !authSettings.loginMethods.email) {
        return {
          ok: false,
          error: isRtl
            ? 'تسجيل الدخول بالبريد الإلكتروني معطّل حالياً من إعدادات المتجر.'
            : 'Email sign-in is currently disabled by store settings.',
        };
      }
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
              ? 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور غير مفعّل في Firebase Console.'
              : 'Email/Password sign-in is not enabled in Firebase Console yet.',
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
    [authSettings.allowLogin, authSettings.loginMethods.email, isRtl, showToast]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, pass: string) => {
      if (!authSettings.allowRegistration || !authSettings.registerMethods.email) {
        return {
          ok: false,
          error: isRtl
            ? 'إنشاء الحساب بالبريد الإلكتروني معطّل حالياً من إعدادات المتجر.'
            : 'Email registration is currently disabled by store settings.',
        };
      }
      setAuthLoading(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
        await updateProfile(cred.user, { displayName: name.trim() || 'Safqa Member' });
        void sendEmailVerification(cred.user).catch(() => {});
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
              ? 'التسجيل بالبريد الإلكتروني غير مفعّل في Firebase Console.'
              : 'Email/Password sign-up is not enabled in Firebase Console yet.',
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
    [authSettings.allowRegistration, authSettings.registerMethods.email, isRtl, showToast]
  );

  const signInWithPhonePassword = useCallback(
    async (dialCode: string, rawPhone: string, pass: string) => {
      if (!authSettings.allowLogin || !authSettings.loginMethods.phone) {
        return {
          ok: false,
          error: isRtl
            ? 'تسجيل الدخول برقم الهاتف معطّل حالياً من إعدادات المتجر.'
            : 'Phone sign-in is currently disabled by store settings.',
        };
      }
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
        showToast(
          isRtl ? 'تم تسجيل الدخول برقم الهاتف بنجاح.' : 'Signed in with phone.',
          'success'
        );
        return { ok: true };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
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
    [authSettings.allowLogin, authSettings.loginMethods.phone, isRtl, showToast]
  );

  const signUpWithPhonePassword = useCallback(
    async (name: string, dialCode: string, rawPhone: string, pass: string) => {
      if (!authSettings.allowRegistration || !authSettings.registerMethods.phone) {
        return {
          ok: false,
          error: isRtl
            ? 'إنشاء الحساب برقم الهاتف معطّل حالياً من إعدادات المتجر.'
            : 'Phone registration is currently disabled by store settings.',
        };
      }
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
          // upsertUserProfile handles initial creation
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
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to register with phone.',
        };
      } finally {
        setAuthLoading(false);
      }
    },
    [authSettings.allowRegistration, authSettings.registerMethods.phone, isRtl, showToast]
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
      showToast(
        err instanceof Error ? err.message : 'Failed to send verification email.',
        'error'
      );
    }
  }, [isRtl, showToast]);

  const signOutUser = useCallback(async () => {
    try {
      authSyncSessionRef.current += 1;
      cartRevisionRef.current += 1;
      wishlistRevisionRef.current += 1;
      touchedCartIdsRef.current.clear();
      cartClearedInSessionRef.current = false;
      touchedWishlistIdsRef.current.clear();
      await signOut(auth);
      setCart([]);
      setWishlistIds([]);
      setOrders([]);
      setMerchantAccount(null);
      setMerchantApplication(null);
      setUserNotifications([]);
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
        showToast(
          isRtl ? 'هذا المنتج غير متوفر حالياً.' : 'This product is currently out of stock.',
          'error'
        );
        return;
      }
      const cleanColorName = (color?.name || NO_COLOR_SENTINEL.name).trim();
      const cleanColorHex = (color?.hex || NO_COLOR_SENTINEL.hex).trim();
      const cleanSize = (size || NO_SIZE_SENTINEL).trim();
      const cleanColorId = cleanColorName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'default';
      const cleanSizeId = cleanSize.replace(/[^a-zA-Z0-9]/g, '_') || 'na';
      const itemId = `${product.id}_${cleanSizeId}_${cleanColorId}`;

      const existing = cart.find((c) => c.id === itemId);
      if (!existing && cart.length >= MAX_ORDER_ITEMS) {
        showToast(
          isRtl
            ? `الحد الأقصى ${MAX_ORDER_ITEMS} منتجات مختلفة لكل طلب.`
            : `Maximum ${MAX_ORDER_ITEMS} distinct items per order.`,
          'error'
        );
        return;
      }
      const nextQty = Math.min(20, Math.min(product.stock, (existing?.quantity || 0) + quantity));

      const nextItem: CartItem = {
        id: itemId,
        userId: user?.uid || 'guest',
        productId: product.id,
        name: product.name,
        image: product.images[0] || '',
        price: product.price,
        size: cleanSize,
        colorName: cleanColorName,
        colorHex: cleanColorHex,
        quantity: nextQty,
      };

      const updatedCart = existing
        ? cart.map((c) => (c.id === itemId ? nextItem : c))
        : [...cart, nextItem];
      cartRevisionRef.current += 1;
      cartClearedInSessionRef.current = false;
      touchedCartIdsRef.current.add(itemId);
      cartRef.current = updatedCart;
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
        message: isRtl ? 'تمت إضافة المنتج إلى السلة بنجاح' : 'Added to your bag',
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
      cartRevisionRef.current += 1;
      touchedCartIdsRef.current.add(itemId);
      cartRef.current = updatedCart;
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
      cartRevisionRef.current += 1;
      touchedCartIdsRef.current.add(itemId);
      cartRef.current = filtered;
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
    cartRevisionRef.current += 1;
    cartClearedInSessionRef.current = true;
    touchedCartIdsRef.current.clear();
    cartRef.current = [];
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
      wishlistRevisionRef.current += 1;
      touchedWishlistIdsRef.current.add(productId);
      wishlistRef.current = next;
      setWishlistIds(next);

      try {
        localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }

      if (user && isAccountVerified(user)) {
        try {
          await toggleWishlistDoc(user.uid, productId, !exists);
        } catch (err) {
          console.warn('Firestore wishlist sync fallback to localStorage:', err);
        }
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
      paymentMethodId?: string;
      paymentSummary: string;
      paymentReceiptUrl?: string;
      paymentReference?: string;
      initialStatus?: OrderStatus;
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
      if (cart.length > MAX_ORDER_ITEMS) {
        throw new Error(
          isRtl
            ? `الحد الأقصى ${MAX_ORDER_ITEMS} منتجات مختلفة لكل طلب. يرجى تقليل عدد المنتجات في السلة.`
            : `Maximum ${MAX_ORDER_ITEMS} distinct items per order. Please remove extra items from your cart.`
        );
      }

      if (selectedCountry && (!selectedCountry.active || !selectedCountry.allowOrders)) {
        throw new Error(
          isRtl
            ? `استقبال الطلبات متوقف حالياً في محافظة ${selectedCountry.nameAr}.`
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

      const cleanPromo = (params.promoCode || '').trim().toUpperCase();
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      const { order: created } = await createOrderViaWorker({
        idempotencyKey,
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          size: c.size,
          colorName: c.colorName,
          colorHex: c.colorHex,
        })),
        cartItemIds: cart.map((c) => c.id),
        shippingAddress: {
          ...params.shippingAddress,
          countryCode: params.shippingAddress.countryCode || selectedCountry?.code || '',
        },
        countryDocId: selectedCountry?.id || '',
        countryCode: selectedCountry?.code || params.shippingAddress.countryCode || '',
        customerName: params.shippingAddress.fullName || userProfile?.displayName || 'Customer',
        customerPhone:
          params.shippingAddress.phone || userProfile?.phone || user.phoneNumber || '',
        paymentMethodId: params.paymentMethodId || params.paymentMethod,
        paymentReference: params.paymentReference,
        paymentReceiptUrl: params.paymentReceiptUrl,
        promoCode: cleanPromo || undefined,
        currencySymbol: isRtl ? DEFAULT_CURRENCY_SYMBOL : 'EGP',
      });

      void notifyOrder(created.id);
      await Promise.all([refreshOrders(), refreshCatalog()]);

      setCart([]);
      try {
        localStorage.removeItem(GUEST_CART_KEY);
      } catch {
        // ignore
      }
      showToast(
        isRtl
          ? `تم استلام الطلب رقم ${created.orderNumber}!`
          : `Order ${created.orderNumber} placed!`,
        'success'
      );
      return created;
    },
    [
      cart,
      cartSubtotal,
      effectiveMinOrderAmount,
      formatPrice,
      isRtl,
      refreshCatalog,
      refreshOrders,
      selectedCountry,
      showToast,
      user,
      userProfile?.displayName,
      userProfile?.phone,
    ]
  );

  const cancelOrder = useCallback(
    async (orderId: string) => {
      await cancelOrderViaWorker(orderId, 'cancelled_by_customer');
      void notifyOrder(orderId);
      await Promise.all([refreshOrders(), refreshCatalog()]);
      showToast(
        isRtl ? 'تم إلغاء الطلب وإرجاع المخزون بنجاح.' : 'Order cancelled and stock restored.',
        'info'
      );
    },
    [isRtl, refreshCatalog, refreshOrders, showToast]
  );

  const value: StoreContextValue = {
    lang,
    setLang,
    isRtl,
    t,
    theme,
    setTheme,
    toggleTheme,
    currentPage,
    navKey,
    navDirection,
    navTransitionSeq,
    outgoingScrollY,
    getNavScrollY,
    selectedProductId,
    selectedOfferId,
    selectedCategory,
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
    adminTab,
    setAdminTab,
    openHistoryOverlay,
    closeHistoryOverlay,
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
    productDisplayMode,
    setProductDisplayMode,
    authReady,
    profileReady,
    user,
    guestMode,
    enterAsGuest,
    exitGuestMode,
    authInitialMode,
    setAuthInitialMode,
    authSettings,
    userProfile,
    isUserVerified: isAccountVerified(user),
    isAdmin: isAdmin || bootstrappedAdmin,
    isSuperAdmin: isSuperAdmin || bootstrappedAdmin,
    adminPermissions: bootstrappedAdmin ? ALL_ADMIN_PERMISSIONS : adminPermissions,
    hasPermission,
    merchantAccount,
    merchantApplication,
    isActiveMerchant,
    userNotifications,
    unreadNotificationsCount,
    refreshMerchantState,
    markUserNotificationRead,
    authLoading,
    authError,
    clearAuthError,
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
    countriesSeeded,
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
    allProducts,
    products,
    offers,
    banners,
    storeConfig,
    refreshCatalog,
    refreshBanners,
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

export function useHistoryOverlay(id: string, isOpen: boolean, onClose: () => void): void {
  const { openHistoryOverlay, closeHistoryOverlay } = useStore();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    openHistoryOverlay(id, () => onCloseRef.current());
    return () => {
      closeHistoryOverlay(id);
    };
  }, [closeHistoryOverlay, id, isOpen, openHistoryOverlay]);
}
