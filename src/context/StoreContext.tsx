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
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  collectMissingDemoProducts,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCT_TYPES,
  LAUNCH_BANNERS,
  LAUNCH_CATEGORIES,
  LAUNCH_COUNTRIES,
  LAUNCH_OFFERS,
  LAUNCH_PRODUCTS,
} from '../data/catalogSeed';
import { auth, db, googleProvider, isBootstrappedAdminEmail } from '../lib/firebase';
import {
  ALL_ADMIN_PERMISSIONS,
  cancelPendingOrder,
  clearUserCart,
  createOrderWithStockUpdate,
  fetchActiveBanners,
  fetchAllBannersAdmin,
  fetchCategories,
  fetchCountries,
  fetchMyMerchantAccount,
  fetchMyMerchantApplication,
  fetchOffers,
  fetchProducts,
  fetchStoreConfig,
  fetchUserCart,
  fetchUserNotifications,
  fetchUserOrders,
  fetchUserWishlist,
  getAdminAccess,
  markNotificationRead,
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
  applyBrandThemeToDocument,
  applyDynamicFontStylesToDocument,
  DEFAULT_BRAND_LOGO_URL,
  DEFAULT_PRIMARY_COLOR,
  readCachedResolvedFontUrls,
  readCachedStoreConfig,
  writeCachedResolvedFontUrls,
  writeCachedStoreConfig,
} from '../utils/brandTheme';
import { NO_COLOR_SENTINEL, NO_SIZE_SENTINEL } from '../utils/categoryFields';
import {
  isSyntheticPhoneEmail,
  SYNTHETIC_PHONE_EMAIL_DOMAIN,
} from '../utils/whatsapp';
import {
  Address,
  AdminPermissionKey,
  AlertToastItem,
  AppLanguage,
  AppPage,
  Banner,
  CartItem,
  Category,
  CountrySetting,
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
  StoreNotificationItem,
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
}

interface StoreContextValue {
  // Language & i18n
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  isRtl: boolean;
  t: TranslationBundle;

  // Navigation, History Overlay Stack & Filter Persistence
  currentPage: AppPage;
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
  notificationFeed: StoreNotificationItem[];
  unreadNotificationsCount: number;
  notificationsDrawerOpen: boolean;
  setNotificationsDrawerOpen: (open: boolean) => void;
  notificationsEnabled: boolean;
  toggleNotificationsEnabled: () => Promise<void>;
  refreshMerchantState: () => Promise<void>;
  markUserNotificationRead: (notifId: string) => Promise<void>;
  markNotificationItemRead: (item: StoreNotificationItem) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  dismissNotificationItem: (item: StoreNotificationItem) => Promise<void>;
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
  alertToasts: AlertToastItem[];
  pushAlertToast: (item: Omit<AlertToastItem, 'id'> & { id?: string }) => void;
  dismissAlertToast: (id: string) => void;
  storefrontEntered: boolean;
  setStorefrontEntered: (entered: boolean) => void;
}

const GUEST_CART_KEY = 'jmda_guest_cart_v1';
const GUEST_WISHLIST_KEY = 'jmda_guest_wishlist_v1';
const LANG_STORAGE_KEY = 'safqa_lang_v1';
const COUNTRY_STORAGE_KEY = 'safqa_country_v1';
const ZONE_STORAGE_KEY = 'safqa_zone_v1';
const PENDING_PHONE_KEY = 'safqa_pending_phone_v1';
const DISPLAY_MODE_KEY = 'safqa_display_mode_v1';
const GUEST_MODE_KEY = 'safqah_guest_mode_v1';
const LOCAL_ALERTS_KEY = 'safqa_local_alerts_v1';
const READ_LOCAL_ALERTS_KEY = 'safqa_read_alert_ids_v1';
const DISMISSED_ALERTS_KEY = 'safqa_dismissed_alert_ids_v1';
const WISHLIST_PRICE_WATCH_KEY = 'safqa_wishlist_price_watch_v1';
const ALERTED_PRICE_DROPS_KEY = 'safqa_alerted_price_drops_v1';
const TOASTED_PROMO_IDS_KEY = 'safqa_toasted_promo_ids_v1';
const SEEN_ORDER_STATUSES_KEY = 'safqa_seen_order_statuses_v1';
const OFFER_FIRST_SEEN_KEY = 'safqa_offer_first_seen_v1';
const GUEST_NOTIFS_ENABLED_KEY = 'safqa_guest_notifs_enabled_v1';

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function toEpochMs(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (raw && typeof raw === 'object') {
    const maybeTs = raw as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') {
      try {
        return maybeTs.toMillis();
      } catch {
        // ignore
      }
    }
    if (typeof maybeTs.seconds === 'number') {
      return maybeTs.seconds * 1000;
    }
  }
  return fallback;
}

function computeEffectiveProductPrice(
  product: Product,
  activeOffers: Offer[]
): { price: number; offer?: Offer } {
  let best = Number(product.price || 0);
  let matchedOffer: Offer | undefined;
  for (const offer of activeOffers) {
    if (!offer.active) continue;
    const targetsProduct =
      offer.productId === product.id ||
      (Array.isArray(offer.productIds) && offer.productIds.includes(product.id));
    if (!targetsProduct) continue;
    let candidate = best;
    if (offer.specialPrice && offer.specialPrice > 0) {
      candidate = Math.min(candidate, Number(offer.specialPrice));
    } else if (offer.discountPercent > 0) {
      candidate = Math.min(
        candidate,
        Math.round(Number(product.price || 0) * (1 - offer.discountPercent / 100))
      );
    }
    if (candidate < best) {
      best = candidate;
      matchedOffer = offer;
    }
  }
  return { price: Math.max(1, best), offer: matchedOffer };
}

function getOrderStatusCopy(status: OrderStatus): { ar: string; en: string } {
  const map: Record<OrderStatus, { ar: string; en: string }> = {
    AwaitingConfirmation: { ar: 'في انتظار التأكيد', en: 'Awaiting Confirmation' },
    Pending: { ar: 'قيد المراجعة', en: 'Pending review' },
    Confirmed: { ar: 'تم التأكيد', en: 'Confirmed' },
    Shipped: { ar: 'تم الشحن', en: 'Shipped' },
    Delivered: { ar: 'تم التوصيل', en: 'Delivered' },
    Cancelled: { ar: 'ملغي', en: 'Cancelled' },
  };
  return map[status] || { ar: status, en: status };
}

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
  faviconUrl: '',
  primaryColor: DEFAULT_PRIMARY_COLOR,
  contactEmail: 'support@safqah.store',
  contactPhone: '+20 100 000 0000',
  contactAddress: 'Cairo · Riyadh · Dubai',
  socialLinks: {},
  homeSections: DEFAULT_HOME_SECTIONS,
  defaultCountryCode: 'EG',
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

  // Catalog, Categories, Countries & Config
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSeeded, setCatalogSeeded] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>(LAUNCH_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(LAUNCH_CATEGORIES);
  const [countries, setCountries] = useState<CountrySetting[]>(LAUNCH_COUNTRIES);
  const [offers, setOffers] = useState<Offer[]>(LAUNCH_OFFERS);
  const [banners, setBanners] = useState<Banner[]>(() => {
    try {
      if (localStorage.getItem('safqa_demo_banners_cleared_v1') === '1') {
        return [];
      }
    } catch {
      // ignore
    }
    return LAUNCH_BANNERS;
  });
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => {
    const cached = readCachedStoreConfig<StoreConfig>();
    return cached ? { ...DEFAULT_CONFIG, ...cached } : DEFAULT_CONFIG;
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

  // Notification drawer, unified feed, and stacked toast alerts
  const [storefrontEntered, setStorefrontEntered] = useState<boolean>(false);
  const [notificationsDrawerOpen, setNotificationsDrawerOpen] = useState<boolean>(false);
  const [guestNotificationsEnabled, setGuestNotificationsEnabled] = useState<boolean>(() =>
    readStorageJson<boolean>(GUEST_NOTIFS_ENABLED_KEY, true)
  );
  const [localAlerts, setLocalAlerts] = useState<StoreNotificationItem[]>(() =>
    readStorageJson<StoreNotificationItem[]>(LOCAL_ALERTS_KEY, [])
  );
  const [readLocalIds, setReadLocalIds] = useState<string[]>(() =>
    readStorageJson<string[]>(READ_LOCAL_ALERTS_KEY, [])
  );
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>(() =>
    readStorageJson<string[]>(DISMISSED_ALERTS_KEY, [])
  );
  const [alertToasts, setAlertToasts] = useState<AlertToastItem[]>([]);

  const notificationsEnabled = userProfile?.notificationsEnabled ?? guestNotificationsEnabled;
  const notificationsEnabledRef = useRef<boolean>(notificationsEnabled);
  notificationsEnabledRef.current = notificationsEnabled;

  const wishlistPriceWatchRef = useRef<Record<string, number>>(
    readStorageJson<Record<string, number>>(WISHLIST_PRICE_WATCH_KEY, {})
  );
  const alertedPriceDropsRef = useRef<Record<string, number>>(
    readStorageJson<Record<string, number>>(ALERTED_PRICE_DROPS_KEY, {})
  );
  const toastedPromoIdsRef = useRef<string[]>(
    readStorageJson<string[]>(TOASTED_PROMO_IDS_KEY, [])
  );
  const seenOrderStatusesRef = useRef<Record<string, OrderStatus>>(
    readStorageJson<Record<string, OrderStatus>>(SEEN_ORDER_STATUSES_KEY, {})
  );
  const offerFirstSeenRef = useRef<Record<string, number>>(
    readStorageJson<Record<string, number>>(OFFER_FIRST_SEEN_KEY, {})
  );
  const wishlistJustAddedRef = useRef<Set<string>>(new Set());
  const knownFirestoreNotifIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'success') => {
      setToast({ id: Date.now(), type, text });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);
  const dismissCartToast = useCallback(() => setCartToast(null), []);

  const pushAlertToast = useCallback(
    (item: Omit<AlertToastItem, 'id'> & { id?: string }) => {
      if (!notificationsEnabledRef.current) return;
      const id =
        item.id || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setAlertToasts((prev) => {
        const deduped = prev.filter((tItem) => tItem.id !== id);
        return [...deduped, { ...item, id }].slice(-3);
      });
    },
    []
  );

  const dismissAlertToast = useCallback((id: string) => {
    setAlertToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const appendLocalAlert = useCallback((alert: StoreNotificationItem) => {
    setLocalAlerts((prev) => {
      if (prev.some((existing) => existing.id === alert.id)) return prev;
      const next = [alert, ...prev].slice(0, 40);
      writeStorageJson(LOCAL_ALERTS_KEY, next);
      return next;
    });
  }, []);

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
        setProfileSubViewState(saved.profileSubView);
        setAdminTabState(saved.adminTab ?? null);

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
        if (parsed.profileSubView !== undefined) setProfileSubViewState(parsed.profileSubView);
        setAdminTabState(parsed.adminTab ?? null);
        requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: 'auto' });
        });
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
      scrollY: 0,
    };

    const nextUrl = buildUrlForSnapshot(nextSnap);
    if (opts?.replace || outgoingSnap.page === 'splash') {
      snapshotsRef.current[currentNavKeyRef.current] = nextSnap;
      try {
        window.history.replaceState(
          { navKey: currentNavKeyRef.current, page: targetPage },
          '',
          nextUrl
        );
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
  }, []);

  const setProfileSubView = useCallback(
    (view: ProfileSubView) => {
      if (latestSnapRef.current.page === 'profile' && latestSnapRef.current.profileSubView !== view) {
        navigate('profile', { profileSubView: view });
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
        navigate('admin', { adminTab: tab, replace: opts?.replace });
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
        navigate('auth', { replace: true });
      }
      return;
    }
    if (gate.ready && !gate.loggedIn && !gate.guest) {
      if (latestSnapRef.current.page !== 'splash') {
        navigate('splash', { replace: true });
      }
      return;
    }

    if (inAppDepthRef.current > 0) {
      window.history.back();
      return;
    }

    const page = latestSnapRef.current.page;
    if (page === 'admin' && latestSnapRef.current.adminTab) {
      navigate('admin', { adminTab: null, replace: true });
      return;
    }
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
      sell: 'profile',
      merchant: 'profile',
      auth: 'splash',
      profile: 'home',
    };
    navigate(parentMap[page] || 'home', { replace: true });
  }, [navigate]);

  // Inject dynamic Safqah theme tokens synchronously before paint whenever primaryColor changes
  useLayoutEffect(() => {
    applyBrandThemeToDocument(storeConfig.primaryColor);
  }, [storeConfig.primaryColor]);

  // Apply RTL/LTR direction, dynamic <head> title/meta/favicon, and custom uploaded EN/AR fonts
  useEffect(() => {
    let cancelled = false;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;

    const brandEn = storeConfig.brandNameEn || 'Safqah';
    const brandAr = storeConfig.brandNameAr || 'صفقة';
    const baseTitle = isRtl ? `${brandAr} | ${brandEn}` : `${brandEn} | ${brandAr}`;
    const homeFullTitle = isRtl
      ? storeConfig.browserTitleAr || 'صفقة | Safqah - تسوق كل اللي تحتاجه'
      : storeConfig.browserTitleEn || 'Safqah - Shop Everything You Need';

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
      const [remoteProducts, remoteOffers, remoteConfig, remoteCategories, remoteCountries] =
        await Promise.all([
          fetchProducts(),
          fetchOffers(),
          fetchStoreConfig(),
          fetchCategories(),
          fetchCountries(),
        ]);

      if (remoteProducts.length > 0) {
        setAllProducts(remoteProducts);
        setCatalogSeeded(true);
      } else if (remoteConfig?.demoSeeded || remoteConfig?.seeded) {
        setAllProducts([]);
        setCatalogSeeded(true);
      } else {
        setAllProducts(LAUNCH_PRODUCTS);
        setCatalogSeeded(false);
      }

      setCategories(remoteCategories.length > 0 ? remoteCategories : LAUNCH_CATEGORIES);
      setCountries(remoteCountries.length > 0 ? remoteCountries : LAUNCH_COUNTRIES);
      setOffers(remoteOffers.length > 0 ? remoteOffers : LAUNCH_OFFERS);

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

        const nextMergedConfig: StoreConfig = {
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
        };
        writeCachedStoreConfig(nextMergedConfig as unknown as Record<string, unknown>);
        setStoreConfig(nextMergedConfig);
      }
    } catch (err) {
      console.error('Failed to load catalog:', err);
      setCatalogError('Unable to load live catalog. Showing launch collection.');
      setAllProducts(LAUNCH_PRODUCTS);
      setCategories(LAUNCH_CATEGORIES);
      setCountries(LAUNCH_COUNTRIES);
      setOffers(LAUNCH_OFFERS);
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

    try {
      let remoteBanners: Banner[] = [];
      if (canViewAllAdminBanners) {
        try {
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
        let demoCleared = false;
        try {
          demoCleared = localStorage.getItem('safqa_demo_banners_cleared_v1') === '1';
        } catch {
          // ignore
        }
        setBanners(demoCleared ? [] : LAUNCH_BANNERS);
      }
    } catch {
      let demoCleared = false;
      try {
        demoCleared = localStorage.getItem('safqa_demo_banners_cleared_v1') === '1';
      } catch {
        // ignore
      }
      setBanners(demoCleared ? [] : LAUNCH_BANNERS);
    }
  }, [adminPermissions, isAdmin, isSuperAdmin, user?.email, user?.emailVerified]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    void refreshBanners();
  }, [refreshBanners]);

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

  // Never re-seed demo products once demoSeeded is true (e.g. after Admin deletes them)
  const autoSeededDeptsRef = useRef(false);
  useEffect(() => {
    if (autoSeededDeptsRef.current) return;
    if (catalogLoading || !authReady) return;
    if (storeConfig.demoSeeded) return;
    const canSeedDemo =
      (isBootstrappedAdminEmail(user?.email) && Boolean(user?.emailVerified)) ||
      isSuperAdmin ||
      (isAdmin && adminPermissions.includes('manageProducts'));
    if (!canSeedDemo) return;

    const targetCategories = categories.length > 0 ? categories : LAUNCH_CATEGORIES;
    const persistedProducts = catalogSeeded ? allProducts : [];
    const missing = collectMissingDemoProducts(persistedProducts, targetCategories);
    if (missing.length === 0 && catalogSeeded) return;

    autoSeededDeptsRef.current = true;
    const runSeed = async () => {
      if (!catalogSeeded) {
        await seedInitialCatalog(false);
        return missing.length;
      }
      return await seedMissingDepartmentProductsAdmin(persistedProducts, targetCategories);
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

  const enterAsGuest = useCallback(() => {
    setGuestMode(true);
    try {
      sessionStorage.setItem(GUEST_MODE_KEY, '1');
    } catch {
      // ignore
    }
    authGateRef.current.guest = true;
    navigate('home', { replace: true });
  }, [navigate]);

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
    guest: guestMode,
    needsRegion: needsRegionSelection,
  };

  useEffect(() => {
    if (!authReady || !profileReady) return;
    if (user && currentPage === 'splash') {
      navigate(needsRegionSelection ? 'auth' : 'home', { replace: true });
      return;
    }
    if (user && needsRegionSelection && currentPage !== 'auth') {
      navigate('auth', { replace: true });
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
  }, [authReady, currentPage, guestMode, navigate, needsRegionSelection, profileReady, user]);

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
      const symbol = selectedCountry?.currencySymbol || 'ج.م';
      return `${symbol} ${Number(amount || 0).toLocaleString(isRtl ? 'ar-EG' : 'en-US')}`;
    },
    [isRtl, selectedCountry?.currencySymbol]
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

  // Real-time Firestore listener for user notifications
  useEffect(() => {
    if (!authReady || !user || !isAccountVerified(user)) {
      knownFirestoreNotifIdsRef.current.clear();
      return;
    }

    let initialLoaded = false;
    const q = query(
      collection(db, 'users', user.uid, 'notifications'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as UserNotification), id: d.id }));
        setUserNotifications(list);

        if (!initialLoaded) {
          knownFirestoreNotifIdsRef.current = new Set(list.map((n) => n.id));
          initialLoaded = true;
          return;
        }

        for (const item of list) {
          if (knownFirestoreNotifIdsRef.current.has(item.id)) continue;
          knownFirestoreNotifIdsRef.current.add(item.id);
          if (!item.read) {
            const category =
              item.type === 'order_update'
                ? 'order_update'
                : item.type === 'promotion'
                ? 'promotion'
                : item.type === 'price_drop'
                ? 'price_drop'
                : 'info';
            const actionPage: AppPage =
              item.type === 'order_update'
                ? 'orders'
                : item.type === 'promotion'
                ? 'offer'
                : item.type === 'price_drop'
                ? 'product'
                : 'profile';
            const matchedOrder =
              item.type === 'order_update' && item.relatedId
                ? orders.find((o) => o.id === item.relatedId)
                : undefined;
            if (matchedOrder) {
              seenOrderStatusesRef.current[matchedOrder.id] = matchedOrder.status;
              writeStorageJson(SEEN_ORDER_STATUSES_KEY, seenOrderStatusesRef.current);
            }
            pushAlertToast({
              id: `fs-${item.id}`,
              category,
              title: isRtl ? item.titleAr : item.titleEn,
              message: isRtl ? item.messageAr : item.messageEn,
              image: matchedOrder?.items[0]?.image,
              badgeText: matchedOrder?.orderNumber,
              actionLabel:
                item.type === 'order_update'
                  ? t.notifications.viewOrder
                  : item.type === 'promotion'
                  ? t.notifications.viewOffer
                  : item.type === 'price_drop'
                  ? t.notifications.viewItem
                  : undefined,
              actionPage,
              actionProductId: item.type === 'price_drop' ? item.relatedId : undefined,
              actionOfferId: item.type === 'promotion' ? item.relatedId : undefined,
            });
          }
        }
      },
      (err) => {
        console.warn('Notifications snapshot error:', err);
      }
    );

    return () => unsubscribe();
  }, [authReady, isRtl, orders, pushAlertToast, t.notifications.viewItem, t.notifications.viewOffer, t.notifications.viewOrder, user]);

  // Auth listener & Firestore user sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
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
        setProfileReady(true);
        setAuthReady(true);
        return;
      }

      setProfileReady(false);
      setUser(fbUser);
      setGuestMode(false);
      try {
        sessionStorage.removeItem(GUEST_MODE_KEY);
      } catch {
        // ignore
      }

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

          const [remoteCart, remoteWish, remoteOrders, mAcc, mApp, notifs] =
            await Promise.all([
              fetchUserCart(fbUser.uid),
              fetchUserWishlist(fbUser.uid),
              fetchUserOrders(fbUser.uid),
              fetchMyMerchantAccount(fbUser.uid),
              fetchMyMerchantApplication(fbUser.uid),
              fetchUserNotifications(fbUser.uid),
            ]);
          setCart(remoteCart);
          try {
            localStorage.setItem(GUEST_CART_KEY, JSON.stringify(remoteCart));
          } catch {
            // ignore
          }
          setWishlistIds(remoteWish);
          setMerchantAccount(mAcc);
          setMerchantApplication(mApp);
          setUserNotifications(notifs);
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

  // Unified notification feed: Firestore user notifications + local order/price-drop alerts + active offer promotions
  const notificationFeed = useMemo<StoreNotificationItem[]>(() => {
    const dismissedSet = new Set(dismissedAlertIds);
    const readSet = new Set(readLocalIds);
    const now = Date.now();
    let offerSeenDirty = false;

    const firestoreItems: StoreNotificationItem[] = userNotifications
      .filter((n) => !dismissedSet.has(n.id))
      .map((n) => {
        const matchedOrder =
          n.type === 'order_update' && n.relatedId
            ? orders.find((o) => o.id === n.relatedId)
            : undefined;
        const matchedProduct =
          n.type === 'price_drop' && n.relatedId
            ? allProducts.find((p) => p.id === n.relatedId)
            : undefined;
        const matchedOffer =
          n.type === 'promotion' && n.relatedId
            ? offers.find((o) => o.id === n.relatedId)
            : undefined;
        const actionPage: AppPage | undefined =
          n.type === 'order_update'
            ? 'orders'
            : n.type === 'promotion'
            ? 'offer'
            : n.type === 'price_drop'
            ? 'product'
            : n.type === 'product_approved' ||
              n.type === 'product_rejected' ||
              n.type === 'edit_approved' ||
              n.type === 'edit_rejected' ||
              n.type === 'merchant_approved' ||
              n.type === 'merchant_rejected' ||
              n.type === 'merchant_suspended'
            ? 'merchant'
            : 'profile';
        return {
          id: n.id,
          titleAr: n.titleAr,
          titleEn: n.titleEn,
          messageAr: n.messageAr,
          messageEn: n.messageEn,
          type: n.type,
          relatedId: n.relatedId,
          read: Boolean(n.read),
          createdAtMs: toEpochMs(n.createdAt, now),
          source: 'firestore' as const,
          imageUrl:
            matchedOrder?.items[0]?.image ||
            matchedProduct?.images[0] ||
            matchedOffer?.bannerImage,
          badgeText: matchedOrder?.orderNumber,
          promoCode: matchedOffer?.code,
          actionPage,
        };
      });

    const localItems: StoreNotificationItem[] = localAlerts
      .filter((a) => !dismissedSet.has(a.id))
      .map((a) => ({
        ...a,
        read: Boolean(a.read || readSet.has(a.id)),
      }));

    const activeOffersList = offers.filter((o) => o.active);
    const promoItems: StoreNotificationItem[] = activeOffersList
      .filter((o) => !dismissedSet.has(`promo-${o.id}`))
      .map((offer, idx) => {
        const promoId = `promo-${offer.id}`;
        let createdMs = toEpochMs(offer.updatedAt ?? offer.createdAt, 0);
        if (!createdMs) {
          if (!offerFirstSeenRef.current[offer.id]) {
            offerFirstSeenRef.current[offer.id] = now - idx * 15 * 60 * 1000;
            offerSeenDirty = true;
          }
          createdMs = offerFirstSeenRef.current[offer.id];
        }
        const linkedProd =
          allProducts.find((p) => p.id === offer.productId) ||
          allProducts.find((p) => offer.productIds?.includes(p.id));
        const badgeText =
          offer.discountPercent > 0
            ? `-${offer.discountPercent}%`
            : offer.specialPrice
            ? formatPrice(offer.specialPrice)
            : undefined;
        return {
          id: promoId,
          titleAr: offer.title,
          titleEn: offer.title,
          messageAr: offer.subtitle || (offer.code ? `استخدم كود ${offer.code}` : 'عرض نشط الآن في صفقة'),
          messageEn: offer.subtitle || (offer.code ? `Use code ${offer.code}` : 'Active promotion now on Safqah'),
          type: 'promotion',
          relatedId: offer.id,
          read: readSet.has(promoId),
          createdAtMs: createdMs,
          source: 'offer' as const,
          imageUrl: offer.bannerImage || linkedProd?.images[0],
          badgeText,
          promoCode: offer.code,
          actionPage: 'offer',
        };
      });

    if (offerSeenDirty) {
      writeStorageJson(OFFER_FIRST_SEEN_KEY, offerFirstSeenRef.current);
    }

    return [...firestoreItems, ...localItems, ...promoItems].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
  }, [allProducts, dismissedAlertIds, formatPrice, localAlerts, offers, orders, readLocalIds, userNotifications]);

  const unreadNotificationsCount = useMemo(
    () => notificationFeed.filter((n) => !n.read).length,
    [notificationFeed]
  );

  const markNotificationItemRead = useCallback(
    async (item: StoreNotificationItem) => {
      if (item.read) return;
      if (item.source === 'firestore') {
        await markUserNotificationRead(item.id);
        return;
      }
      setReadLocalIds((prev) => {
        if (prev.includes(item.id)) return prev;
        const next = [...prev, item.id].slice(-120);
        writeStorageJson(READ_LOCAL_ALERTS_KEY, next);
        return next;
      });
      setLocalAlerts((prev) => {
        const next = prev.map((a) => (a.id === item.id ? { ...a, read: true } : a));
        writeStorageJson(LOCAL_ALERTS_KEY, next);
        return next;
      });
    },
    [markUserNotificationRead]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unreadFirestore = userNotifications.filter((n) => !n.read);
    const uid = auth.currentUser?.uid;
    if (uid && unreadFirestore.length > 0) {
      setUserNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      await Promise.all(unreadFirestore.map((n) => markNotificationRead(uid, n.id)));
    }
    const allLocalAndOfferIds = notificationFeed
      .filter((n) => n.source !== 'firestore')
      .map((n) => n.id);
    if (allLocalAndOfferIds.length > 0) {
      setReadLocalIds((prev) => {
        const next = Array.from(new Set([...prev, ...allLocalAndOfferIds])).slice(-150);
        writeStorageJson(READ_LOCAL_ALERTS_KEY, next);
        return next;
      });
      setLocalAlerts((prev) => {
        const next = prev.map((a) => ({ ...a, read: true }));
        writeStorageJson(LOCAL_ALERTS_KEY, next);
        return next;
      });
    }
  }, [notificationFeed, userNotifications]);

  const dismissNotificationItem = useCallback(
    async (item: StoreNotificationItem) => {
      setDismissedAlertIds((prev) => {
        if (prev.includes(item.id)) return prev;
        const next = [...prev, item.id].slice(-150);
        writeStorageJson(DISMISSED_ALERTS_KEY, next);
        return next;
      });
      if (item.source === 'firestore' && !item.read) {
        await markUserNotificationRead(item.id);
      }
    },
    [markUserNotificationRead]
  );

  // Detect order status updates across refreshes
  useEffect(() => {
    if (orders.length === 0) return;
    let changed = false;
    const nextSeen = { ...seenOrderStatusesRef.current };

    for (const order of orders) {
      const prevStatus = nextSeen[order.id];
      if (!prevStatus) {
        nextSeen[order.id] = order.status;
        changed = true;
        continue;
      }
      if (prevStatus !== order.status) {
        nextSeen[order.id] = order.status;
        changed = true;

        const hasRecentFirestoreNotif = userNotifications.some(
          (n) =>
            n.type === 'order_update' &&
            n.relatedId === order.id &&
            !n.read
        );
        if (!hasRecentFirestoreNotif) {
          const statusCopy = getOrderStatusCopy(order.status);
          const alertId = `ord-${order.id}-${order.status}`;
          const titleAr = `تحديث حالة الطلب ${order.orderNumber}`;
          const titleEn = `Order ${order.orderNumber} ${statusCopy.en}`;
          const messageAr = `أصبحت حالة طلبك (${order.orderNumber}) الآن: ${statusCopy.ar}.`;
          const messageEn = `Your order (${order.orderNumber}) status is now ${statusCopy.en}.`;

          appendLocalAlert({
            id: alertId,
            titleAr,
            titleEn,
            messageAr,
            messageEn,
            type: 'order_update',
            relatedId: order.id,
            read: false,
            createdAtMs: Date.now(),
            source: 'local',
            imageUrl: order.items[0]?.image,
            badgeText: order.orderNumber,
            actionPage: 'orders',
          });

          if (storefrontEntered && currentPage !== 'splash') {
            pushAlertToast({
              id: alertId,
              category: 'order_update',
              title: isRtl ? titleAr : titleEn,
              message: isRtl ? messageAr : messageEn,
              image: order.items[0]?.image,
              badgeText: order.orderNumber,
              actionLabel: t.notifications.viewOrder,
              actionPage: 'orders',
            });
          }
        }
      }
    }

    if (changed) {
      seenOrderStatusesRef.current = nextSeen;
      writeStorageJson(SEEN_ORDER_STATUSES_KEY, nextSeen);
    }
  }, [
    appendLocalAlert,
    currentPage,
    isRtl,
    orders,
    pushAlertToast,
    storefrontEntered,
    t.notifications.viewOrder,
    userNotifications,
  ]);

  // Detect wishlist price drops (on catalog/offer updates or pre-existing wishlisted deals)
  useEffect(() => {
    if (catalogLoading || wishlistIds.length === 0 || allProducts.length === 0) return;
    if (!storefrontEntered || currentPage === 'splash') return;

    const activeOffers = offers.filter((o) => o.active);
    let watchDirty = false;
    let alertedDirty = false;

    for (const pid of wishlistIds) {
      if (wishlistJustAddedRef.current.has(pid)) {
        wishlistJustAddedRef.current.delete(pid);
        continue;
      }
      const product = allProducts.find((p) => p.id === pid);
      if (!product || product.active === false) continue;

      const { price: effectivePrice, offer } = computeEffectiveProductPrice(product, activeOffers);
      const watchedPrice = wishlistPriceWatchRef.current[pid];
      const compareRef =
        product.compareAtPrice && product.compareAtPrice > effectivePrice
          ? product.compareAtPrice
          : 0;

      if (watchedPrice === undefined) {
        wishlistPriceWatchRef.current[pid] = effectivePrice;
        watchDirty = true;

        // If a pre-existing wishlisted item has a lower effective price via active offer or compareAtPrice, surface a drop once
        const baseline =
          offer && effectivePrice < product.price
            ? product.price
            : compareRef > effectivePrice
            ? compareRef
            : 0;
        if (baseline > effectivePrice && alertedPriceDropsRef.current[pid] !== effectivePrice) {
          alertedPriceDropsRef.current[pid] = effectivePrice;
          alertedDirty = true;
          const pct = Math.max(1, Math.round(((baseline - effectivePrice) / baseline) * 100));
          const alertId = `drop-${pid}-${effectivePrice}`;
          const titleAr = `انخفض سعر ${product.name}`;
          const titleEn = `Price drop on ${product.name}`;
          const messageAr = `هبط السعر من ${formatPrice(baseline)} إلى ${formatPrice(effectivePrice)} (وفر ${pct}%).`;
          const messageEn = `Dropped from ${formatPrice(baseline)} to ${formatPrice(effectivePrice)} (${pct}% off).`;

          appendLocalAlert({
            id: alertId,
            titleAr,
            titleEn,
            messageAr,
            messageEn,
            type: 'price_drop',
            relatedId: pid,
            read: false,
            createdAtMs: Date.now(),
            source: 'local',
            imageUrl: product.images[0],
            badgeText: `-${pct}%`,
            oldPrice: baseline,
            newPrice: effectivePrice,
            actionPage: 'product',
          });

          pushAlertToast({
            id: alertId,
            category: 'price_drop',
            title: isRtl ? titleAr : titleEn,
            message: isRtl ? messageAr : messageEn,
            image: product.images[0],
            badgeText: `-${pct}%`,
            actionLabel: t.notifications.viewItem,
            actionPage: 'product',
            actionProductId: pid,
          });
        }
        continue;
      }

      if (effectivePrice < watchedPrice) {
        const oldPrice = watchedPrice;
        wishlistPriceWatchRef.current[pid] = effectivePrice;
        watchDirty = true;

        if (alertedPriceDropsRef.current[pid] !== effectivePrice) {
          alertedPriceDropsRef.current[pid] = effectivePrice;
          alertedDirty = true;
          const pct = Math.max(1, Math.round(((oldPrice - effectivePrice) / oldPrice) * 100));
          const alertId = `drop-${pid}-${effectivePrice}`;
          const titleAr = `انخفض سعر ${product.name}`;
          const titleEn = `Price drop on ${product.name}`;
          const messageAr = `هبط السعر من ${formatPrice(oldPrice)} إلى ${formatPrice(effectivePrice)} (وفر ${pct}%).`;
          const messageEn = `Dropped from ${formatPrice(oldPrice)} to ${formatPrice(effectivePrice)} (${pct}% off).`;

          appendLocalAlert({
            id: alertId,
            titleAr,
            titleEn,
            messageAr,
            messageEn,
            type: 'price_drop',
            relatedId: pid,
            read: false,
            createdAtMs: Date.now(),
            source: 'local',
            imageUrl: product.images[0],
            badgeText: `-${pct}%`,
            oldPrice,
            newPrice: effectivePrice,
            actionPage: 'product',
          });

          pushAlertToast({
            id: alertId,
            category: 'price_drop',
            title: isRtl ? titleAr : titleEn,
            message: isRtl ? messageAr : messageEn,
            image: product.images[0],
            badgeText: `-${pct}%`,
            actionLabel: t.notifications.viewItem,
            actionPage: 'product',
            actionProductId: pid,
          });
        }
      } else if (effectivePrice > watchedPrice) {
        wishlistPriceWatchRef.current[pid] = effectivePrice;
        watchDirty = true;
      }
    }

    if (watchDirty) {
      writeStorageJson(WISHLIST_PRICE_WATCH_KEY, wishlistPriceWatchRef.current);
    }
    if (alertedDirty) {
      writeStorageJson(ALERTED_PRICE_DROPS_KEY, alertedPriceDropsRef.current);
    }
  }, [
    allProducts,
    appendLocalAlert,
    catalogLoading,
    currentPage,
    formatPrice,
    isRtl,
    offers,
    pushAlertToast,
    storefrontEntered,
    t.notifications.viewItem,
    wishlistIds,
  ]);

  // Surface a promotional toast after storefront entry (once per unseen active offer)
  useEffect(() => {
    if (!storefrontEntered || catalogLoading || currentPage === 'splash' || currentPage === 'auth') {
      return;
    }
    if (!user && !guestMode) return;
    if (user && needsRegionSelection) return;
    if (!notificationsEnabledRef.current) return;

    const readSet = new Set(readLocalIds);
    const dismissedSet = new Set(dismissedAlertIds);
    const candidateOffer = offers.find(
      (o) =>
        o.active &&
        !toastedPromoIdsRef.current.includes(o.id) &&
        !dismissedSet.has(`promo-${o.id}`) &&
        !readSet.has(`promo-${o.id}`)
    );

    if (!candidateOffer) return;

    const timer = window.setTimeout(() => {
      if (!notificationsEnabledRef.current) return;
      toastedPromoIdsRef.current = [...toastedPromoIdsRef.current, candidateOffer.id].slice(-60);
      writeStorageJson(TOASTED_PROMO_IDS_KEY, toastedPromoIdsRef.current);

      const linkedProd =
        allProducts.find((p) => p.id === candidateOffer.productId) ||
        allProducts.find((p) => candidateOffer.productIds?.includes(p.id));
      const badgeText =
        candidateOffer.discountPercent > 0
          ? `-${candidateOffer.discountPercent}%`
          : candidateOffer.specialPrice
          ? formatPrice(candidateOffer.specialPrice)
          : t.notifications.promoBadge;

      pushAlertToast({
        id: `promo-toast-${candidateOffer.id}`,
        category: 'promotion',
        title: candidateOffer.title,
        message:
          candidateOffer.subtitle ||
          (candidateOffer.code
            ? isRtl
              ? `استخدم كود ${candidateOffer.code}`
              : `Use code ${candidateOffer.code}`
            : isRtl
            ? 'عرض جديد متاح الآن'
            : 'Featured promotion available now'),
        image: candidateOffer.bannerImage || linkedProd?.images[0],
        badgeText,
        actionLabel: t.notifications.viewOffer,
        actionPage: 'offer',
        actionOfferId: candidateOffer.id,
      });
    }, 850);

    return () => window.clearTimeout(timer);
  }, [
    allProducts,
    catalogLoading,
    currentPage,
    dismissedAlertIds,
    formatPrice,
    guestMode,
    isRtl,
    needsRegionSelection,
    offers,
    pushAlertToast,
    readLocalIds,
    storefrontEntered,
    t.notifications.promoBadge,
    t.notifications.viewOffer,
    user,
  ]);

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
    [isRtl, showToast]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, pass: string) => {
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
      showToast(
        err instanceof Error ? err.message : 'Failed to send verification email.',
        'error'
      );
    }
  }, [isRtl, showToast]);

  const signOutUser = useCallback(async () => {
    try {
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

  const toggleNotificationsEnabled = useCallback(async () => {
    const next = !notificationsEnabled;
    if (user && isAccountVerified(user)) {
      try {
        await updateUserProfile(user.uid, { notificationsEnabled: next });
        setUserProfile((prev) => (prev ? { ...prev, notificationsEnabled: next } : prev));
      } catch {
        // fallback to guest preference if profile update fails
        setGuestNotificationsEnabled(next);
        writeStorageJson(GUEST_NOTIFS_ENABLED_KEY, next);
      }
    } else {
      setGuestNotificationsEnabled(next);
      writeStorageJson(GUEST_NOTIFS_ENABLED_KEY, next);
    }
    showToast(
      next
        ? isRtl
          ? 'تم تفعيل التنبيهات المنبثقة.'
          : 'Toast alerts enabled.'
        : isRtl
        ? 'تم إيقاف التنبيهات المنبثقة مؤقتاً.'
        : 'Toast alerts paused.',
      'info'
    );
  }, [isRtl, notificationsEnabled, showToast, user]);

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

      if (!exists) {
        wishlistJustAddedRef.current.add(productId);
        const prod = allProducts.find((p) => p.id === productId);
        if (prod) {
          const { price } = computeEffectiveProductPrice(
            prod,
            offers.filter((o) => o.active)
          );
          wishlistPriceWatchRef.current[productId] = price;
          writeStorageJson(WISHLIST_PRICE_WATCH_KEY, wishlistPriceWatchRef.current);
        }
      } else {
        wishlistJustAddedRef.current.delete(productId);
        delete wishlistPriceWatchRef.current[productId];
        writeStorageJson(WISHLIST_PRICE_WATCH_KEY, wishlistPriceWatchRef.current);
      }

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
    [allProducts, isRtl, offers, showToast, user, wishlistIds]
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
        currencySymbol: selectedCountry?.currencySymbol || 'ج.م',
        shippingAddress: params.shippingAddress,
        paymentMethod: params.paymentMethod,
        paymentMethodId: params.paymentMethodId || params.paymentMethod,
        paymentSummary: params.paymentSummary,
        paymentReceiptUrl: params.paymentReceiptUrl,
        paymentReference: params.paymentReference,
        initialStatus: params.initialStatus,
        items: cart.map((c) => {
          const prod = allProducts.find((p) => p.id === c.productId);
          return {
            productId: c.productId,
            name: c.name,
            image: c.image,
            size: c.size,
            colorName: c.colorName,
            colorHex: c.colorHex,
            price: c.price,
            quantity: c.quantity,
            ...(prod?.merchantId && prod.merchantId !== 'store'
              ? { merchantId: prod.merchantId, merchantName: prod.merchantName }
              : {}),
          };
        }),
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
          allProducts,
          cart.map((c) => c.id)
        );
        await Promise.all([refreshOrders(), refreshCatalog()]);
      } else {
        created = {
          ...orderPayload,
          id: `order-${Date.now()}`,
          orderNumber: `SAF-${Math.floor(100000 + Math.random() * 900000)}`,
          status: params.initialStatus || 'Pending',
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

      seenOrderStatusesRef.current[created.id] = created.status;
      writeStorageJson(SEEN_ORDER_STATUSES_KEY, seenOrderStatusesRef.current);

      const statusCopy = getOrderStatusCopy(created.status);
      const orderAlertId = `ord-${created.id}-${created.status}`;
      const titleAr = `تم استلام الطلب ${created.orderNumber}`;
      const titleEn = `Order ${created.orderNumber} placed`;
      const messageAr = `طلبك (${created.orderNumber}) مسجّل بنجاح. الحالة: ${statusCopy.ar}.`;
      const messageEn = `Your order (${created.orderNumber}) is confirmed. Status: ${statusCopy.en}.`;

      appendLocalAlert({
        id: orderAlertId,
        titleAr,
        titleEn,
        messageAr,
        messageEn,
        type: 'order_update',
        relatedId: created.id,
        read: false,
        createdAtMs: Date.now(),
        source: 'local',
        imageUrl: created.items[0]?.image,
        badgeText: created.orderNumber,
        actionPage: 'orders',
      });

      if (notificationsEnabledRef.current) {
        pushAlertToast({
          id: orderAlertId,
          category: 'order_update',
          title: isRtl ? titleAr : titleEn,
          message: isRtl ? messageAr : messageEn,
          image: created.items[0]?.image,
          badgeText: created.orderNumber,
          actionLabel: t.notifications.viewOrder,
          actionPage: 'orders',
        });
      } else {
        showToast(
          isRtl
            ? `تم استلام الطلب رقم ${created.orderNumber}!`
            : `Order ${created.orderNumber} placed!`,
          'success'
        );
      }
      return created;
    },
    [
      allProducts,
      appendLocalAlert,
      cart,
      cartSubtotal,
      catalogSeeded,
      effectiveFreeShippingThreshold,
      effectiveMinOrderAmount,
      effectiveShippingFee,
      formatPrice,
      isRtl,
      offers,
      pushAlertToast,
      refreshCatalog,
      refreshOrders,
      selectedCountry,
      showToast,
      t.notifications.viewOrder,
      user,
      userProfile?.displayName,
      userProfile?.phone,
    ]
  );

  const cancelOrder = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      await cancelPendingOrder(orderId, target?.merchantIds);

      seenOrderStatusesRef.current[orderId] = 'Cancelled';
      writeStorageJson(SEEN_ORDER_STATUSES_KEY, seenOrderStatusesRef.current);

      const orderNumber = target?.orderNumber || orderId;
      const cancelAlertId = `ord-${orderId}-Cancelled`;
      const titleAr = `تم إلغاء الطلب ${orderNumber}`;
      const titleEn = `Order ${orderNumber} cancelled`;
      const messageAr = `تم تحديث حالة الطلب (${orderNumber}) إلى ملغي.`;
      const messageEn = `Your order (${orderNumber}) status is now Cancelled.`;

      appendLocalAlert({
        id: cancelAlertId,
        titleAr,
        titleEn,
        messageAr,
        messageEn,
        type: 'order_update',
        relatedId: orderId,
        read: false,
        createdAtMs: Date.now(),
        source: 'local',
        imageUrl: target?.items[0]?.image,
        badgeText: orderNumber,
        actionPage: 'orders',
      });

      await refreshOrders();
      if (notificationsEnabledRef.current) {
        pushAlertToast({
          id: cancelAlertId,
          category: 'order_update',
          title: isRtl ? titleAr : titleEn,
          message: isRtl ? messageAr : messageEn,
          image: target?.items[0]?.image,
          badgeText: orderNumber,
          actionLabel: t.notifications.viewOrder,
          actionPage: 'orders',
        });
      } else {
        showToast(isRtl ? 'تم إلغاء الطلب.' : 'Order cancelled.', 'info');
      }
    },
    [appendLocalAlert, isRtl, orders, pushAlertToast, refreshOrders, showToast, t.notifications.viewOrder]
  );

  const bootstrappedAdmin =
    isBootstrappedAdminEmail(user?.email) && Boolean(user?.emailVerified);

  const value: StoreContextValue = {
    lang,
    setLang,
    isRtl,
    t,
    currentPage,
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
    notificationFeed,
    unreadNotificationsCount,
    notificationsDrawerOpen,
    setNotificationsDrawerOpen,
    notificationsEnabled,
    toggleNotificationsEnabled,
    refreshMerchantState,
    markUserNotificationRead,
    markNotificationItemRead,
    markAllNotificationsRead,
    dismissNotificationItem,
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
    alertToasts,
    pushAlertToast,
    dismissAlertToast,
    storefrontEntered,
    setStorefrontEntered,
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
