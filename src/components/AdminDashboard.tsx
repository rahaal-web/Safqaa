import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Banknote,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  Film,
  Flag,
  Globe,
  Grid,
  ImagePlus,
  KeyRound,
  Layers,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  MapPinned,
  MessageCircle,
  Package,
  Palette,
  Percent,
  Megaphone,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  Trash2,
  Type,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  collectMissingDemoProducts,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCT_TYPES,
  LAUNCH_CATEGORIES,
  STUDIO_SNEAKER_IMAGES,
} from '../data/catalogSeed';
import { useHistoryOverlay, useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { BOOTSTRAPPED_ADMIN_EMAIL, isBootstrappedAdminEmail } from '../lib/firebase';
import {
  ALL_ADMIN_PERMISSIONS,
  deleteCategoryAdmin,
  deleteCountryAdmin,
  deleteDemoProductsAdmin,
  deleteOfferAdmin,
  deleteOrdersBatchAdmin,
  deleteProductAdmin,
  fetchAllOrdersAdmin,
  fetchAllReportsAdmin,
  fetchAllReviewsAdmin,
  fetchAllUsersAdmin,
  fetchSupportTicketsAdmin,
  migrateLegacyCountriesToGovernoratesAdmin,
  saveCategoryAdmin,
  saveCountryAdmin,
  saveOfferAdmin,
  saveProductAdmin,
  seedCategoriesAndCountriesAdmin,
  seedDefaultGovernoratesAdmin,
  seedMissingDepartmentProductsAdmin,
  updateOrderStatusAdmin,
  updateStoreConfigAdmin,
  updateUserRoleAndPermissionsAdmin,
  uploadProductImage,
  uploadStoreAsset,
} from '../services/firestoreService';
import {
  AdminPermissionKey,
  CategoriesButtonStyle,
  Category,
  CategoryFieldDefinition,
  CategoryFieldType,
  ContentReport,
  CountrySetting,
  GeoLatLng,
  HomeSectionConfig,
  HomeSectionId,
  Offer,
  Order,
  OrderStatus,
  Product,
  ProductAttributes,
  ProductColor,
  ProductDisplayMode,
  ProductReview,
  ProductType,
  ProductTypeDefinition,
  ProductTypeFields,
  SubcategoryIconConfig,
  SupportTicket,
  UserProfile,
  UserRole,
} from '../types/store';
import {
  DEFAULT_DARK_BRAND_LOGO_URL,
  DEFAULT_PRIMARY_COLOR,
  getContrastTextColor,
  normalizeHexColor,
  sanitizeFontUrl,
} from '../utils/brandTheme';
import {
  FIELD_LIBRARY_SUGGESTIONS,
  formatCartItemVariantParts,
  getDefaultFieldsForProductType,
  resolveCategoryFields,
} from '../utils/categoryFields';
import {
  CATEGORY_ICON_OPTIONS,
  inferSubcategoryIconName,
  SUBCATEGORY_ALL_ICON_KEY,
} from '../utils/categoryIcons';
import { getCanonicalYouTubeUrl, parseYouTubeUrl } from '../utils/youtube';
import {
  DEFAULT_CURRENCY_CODE,
  DEFAULT_CURRENCY_SYMBOL,
  DEFAULT_LOCAL_DIAL_CODE,
  generateGovernorateCode,
  isLegacyCountrySeedDoc,
  isLegacyForeignSeedDoc,
  parseGovernoratePlaces,
  resolveZonePolygon,
  serializeGovernoratePlaces,
} from '../utils/locations';
import { extractWhatsAppDigits, isSyntheticPhoneEmail } from '../utils/whatsapp';
import { BrandLogo } from './BrandLogo';
import {
  CategoryIconBox,
  CategoryIconLoadStatus,
} from './CategoryIconVisual';
import { StatusLabel } from './OrdersPage';
import { PlacePolygonDrawerModal } from './PlacePolygonDrawerModal';
import { ProductDeleteConfirmModal } from './ProductDeleteConfirmModal';
import { SafqaCategoriesButton } from './SafqaCategoriesButton';
import { SneakerImage } from './SneakerImage';
import { AdminAnalyticsTab } from './admin/AdminAnalyticsTab';
import { AdminBannersTab } from './admin/AdminBannersTab';
import { AdminCategoryDesignTab } from './admin/AdminCategoryDesignTab';
import { AdminMerchantsTab } from './admin/AdminMerchantsTab';
import { AdminPaymentsTab } from './admin/AdminPaymentsTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
import { AdminAuthSettingsTab } from './admin/AdminAuthSettingsTab';
import { AdminPushTab } from './admin/AdminPushTab';
import { AdminReportsTab } from './admin/AdminReportsTab';
import { AdminSplashTab } from './admin/AdminSplashTab';
import { AdminDemoDataTab } from './admin/AdminDemoDataTab';
import { AdminPromoCodesTab } from './admin/AdminPromoCodesTab';
import { notifyOrder } from '../lib/firebase';
import { cancelOrderViaWorker } from '../services/workerApi';

type AdminTab =
  | 'analytics'
  | 'products'
  | 'categories'
  | 'category_design'
  | 'banners'
  | 'offers'
  | 'promo_codes'
  | 'orders'
  | 'payments'
  | 'merchants'
  | 'reviews'
  | 'reports'
  | 'customers'
  | 'countries'
  | 'auth_settings'
  | 'splash_settings'
  | 'push'
  | 'demo_data'
  | 'website';

const EMPTY_POLYGON_POINTS: GeoLatLng[] = [];

const BASE_PRODUCT_TYPE_LABELS: Record<ProductType, { en: string; ar: string }> = {
  shoes: { en: 'Footwear / Shoes', ar: 'أحذية' },
  clothing: { en: 'Clothing / Fashion', ar: 'ملابس وأزياء' },
  supermarket: { en: 'Supermarket / Food', ar: 'سوبر ماركت / أغذية' },
  electronics: { en: 'Electronics & Tech', ar: 'إلكترونيات وتقنية' },
  home: { en: 'Home & Kitchen', ar: 'أدوات منزلية ومطبخ' },
  beauty: { en: 'Beauty & Personal Care', ar: 'جمال وعناية شخصية' },
  accessories: { en: 'Accessories', ar: 'إكسسوارات' },
  general: { en: 'General Product', ar: 'منتج عام' },
};

const PERMISSION_LABELS: Record<AdminPermissionKey, { en: string; ar: string }> = {
  manageProducts: { en: 'Manage Products', ar: 'إدارة المنتجات' },
  manageCategories: { en: 'Manage Categories', ar: 'إدارة الأقسام' },
  manageOffers: { en: 'Manage Offers', ar: 'إدارة العروض' },
  manageOrders: { en: 'Manage Orders', ar: 'إدارة الطلبات' },
  manageCustomers: { en: 'View Users & Tickets', ar: 'عرض المستخدمين والتذاكر' },
  manageCountries: { en: 'Manage Countries & Shipping', ar: 'إدارة الدول والشحن' },
  manageWebsiteSettings: { en: 'Website Settings & Branding', ar: 'إعدادات الموقع والهوية' },
  manageMerchants: { en: 'Manage Merchants & Products', ar: 'إدارة التجار ومنتجاتهم' },
  managePayments: { en: 'Manage Payment Methods', ar: 'إدارة طرق الدفع' },
  viewAnalytics: { en: 'View Analytics', ar: 'عرض الإحصائيات' },
  manageAdmins: { en: 'Manage Admins & Roles', ar: 'إدارة المديرين والصلاحيات' },
};

const AdminReceiptBlock: React.FC<{
  rawUrl: string;
  isAr: boolean;
  onPreview: (url: string) => void;
}> = ({ rawUrl, isAr, onPreview }) => {
  const resolved = useResolvedAssetUrl(rawUrl);
  if (!resolved) return null;
  return (
    <div className="pt-2 space-y-2">
      <span className="text-xs font-bold text-[var(--text-primary)] block">
        {isAr ? 'صورة إيصال التحويل المرفقة' : 'Uploaded Transfer Receipt'}
      </span>
      <button
        type="button"
        onClick={() => onPreview(resolved)}
        className="group relative inline-flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--brand-primary)] transition-colors cursor-pointer"
      >
        <img
          src={resolved}
          alt={isAr ? 'إيصال الدفع' : 'Payment receipt'}
          className="w-20 h-20 rounded-xl object-cover bg-[var(--bg-secondary)]"
        />
        <div className="text-start space-y-1 pe-2">
          <span className="text-xs font-bold text-[var(--text-primary)] block">
            {isAr ? 'عرض الإيصال بالحجم الكامل' : 'View Full Receipt'}
          </span>
          <span className="text-[11px] text-[var(--text-primary)] font-semibold inline-flex items-center gap-1 underline decoration-[var(--brand-primary)] decoration-2">
            <Eye className="w-3.5 h-3.5" />
            {isAr ? 'تكبير الصورة' : 'Zoom Image'}
          </span>
        </div>
      </button>
    </div>
  );
};

const SECTION_LABELS: Record<HomeSectionId, { en: string; ar: string }> = {
  categories: { en: 'Shop by Category Grid', ar: 'شبكة الأقسام' },
  todays_deals: { en: "Today's Deals Cards", ar: 'عروض اليوم' },
  latest_products: { en: 'Latest Arrivals', ar: 'أحدث المنتجات' },
  best_sellers: { en: 'Best Sellers', ar: 'الأكثر مبيعاً' },
  featured_products: { en: 'Featured Products', ar: 'منتجات مميزة' },
  category_shelves: { en: 'Per-Category Product Shelves', ar: 'رفوف المنتجات حسب كل قسم' },
};

export const AdminDashboard: React.FC = () => {
  const {
    isAdmin,
    isSuperAdmin,
    hasPermission,
    products,
    allProducts,
    categories,
    countries,
    countriesSeeded,
    offers,
    banners,
    storeConfig,
    catalogSeeded,
    publishLaunchCatalog,
    refreshCatalog,
    getCategoryLabel,
    productMatchesCategory,
    formatPrice,
    showToast,
    navigate,
    goBack,
    adminTab,
    setAdminTab,
    lang,
    setLang,
    isRtl,
    t,
  } = useStore();

  const isAr = lang === 'ar';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminReviews, setAdminReviews] = useState<ProductReview[]>([]);
  const [adminReports, setAdminReports] = useState<ContentReport[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  const [productFilter, setProductFilter] = useState<'all' | 'store' | 'demo' | 'pending'>('all');
  const [deleteProductTarget, setDeleteProductTarget] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [confirmDeleteDemo, setConfirmDeleteDemo] = useState(false);
  const [deletingDemo, setDeletingDemo] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);

  const demoCount = useMemo(() => allProducts.filter((p) => p.isDemo).length, [allProducts]);
  const missingDemoCount = useMemo(() => {
    const targetCats = categories.length > 0 ? categories : LAUNCH_CATEGORIES;
    return collectMissingDemoProducts(catalogSeeded ? allProducts : [], targetCats).length;
  }, [allProducts, catalogSeeded, categories]);
  const pendingMerchantReviewsCount = useMemo(
    () =>
      allProducts.filter(
        (p) =>
          p.merchantId &&
          p.merchantId !== 'store' &&
          (p.approvalStatus === 'pending' || p.hasPendingEdit)
      ).length,
    [allProducts]
  );
  const pendingReviewsCount = useMemo(
    () => adminReviews.filter((r) => r.status === 'pending').length,
    [adminReviews]
  );
  const openReportsCount = useMemo(
    () => adminReports.filter((r) => r.status === 'open').length,
    [adminReports]
  );
  const awaitingOrdersCount = useMemo(
    () =>
      adminOrders.filter((o) => o.status === 'Pending' || o.status === 'AwaitingConfirmation')
        .length,
    [adminOrders]
  );

  const availableTabs = useMemo(
    () =>
      [
        {
          id: 'products' as const,
          label: isAr ? 'المنتجات' : 'Products',
          icon: Package,
          badge: `${allProducts.length}`,
          alert: false,
          allowed: hasPermission('manageProducts'),
        },
        {
          id: 'categories' as const,
          label: isAr ? 'الأقسام' : 'Categories',
          icon: LayoutGrid,
          badge: `${categories.length}`,
          alert: false,
          allowed: hasPermission('manageCategories'),
        },
        {
          id: 'category_design' as const,
          label: isAr ? 'تصميم الأقسام والزر' : 'Category & Button Design',
          icon: Sparkles,
          badge: '',
          alert: false,
          allowed: hasPermission('manageCategories') || hasPermission('manageWebsiteSettings'),
        },
        {
          id: 'orders' as const,
          label: isAr ? 'الطلبات' : 'Orders',
          icon: ShoppingBag,
          badge: awaitingOrdersCount > 0 ? `${awaitingOrdersCount}` : `${adminOrders.length || ''}`,
          alert: awaitingOrdersCount > 0,
          allowed: hasPermission('manageOrders'),
        },
        {
          id: 'payments' as const,
          label: isAr ? 'طرق الدفع' : 'Payment Methods',
          icon: CreditCard,
          badge: `${(storeConfig.paymentMethods || DEFAULT_PAYMENT_METHODS).filter((m) => m.enabled).length}`,
          alert: false,
          allowed: hasPermission('managePayments'),
        },
        {
          id: 'merchants' as const,
          label: isAr ? 'التجار' : 'Merchants',
          icon: Store,
          badge: pendingMerchantReviewsCount > 0 ? `${pendingMerchantReviewsCount}` : '',
          alert: pendingMerchantReviewsCount > 0,
          allowed: hasPermission('manageMerchants') || hasPermission('manageAdmins'),
        },
        {
          id: 'reviews' as const,
          label: isAr ? 'التقييمات والتعليقات' : 'Reviews',
          icon: Star,
          badge:
            pendingReviewsCount > 0
              ? `${pendingReviewsCount}`
              : adminReviews.length > 0
              ? `${adminReviews.length}`
              : '',
          alert: pendingReviewsCount > 0,
          allowed:
            hasPermission('manageProducts') ||
            hasPermission('manageCustomers') ||
            hasPermission('manageMerchants'),
        },
        {
          id: 'reports' as const,
          label: isAr ? 'البلاغات' : 'Reports',
          icon: Flag,
          badge: openReportsCount > 0 ? `${openReportsCount}` : '',
          alert: openReportsCount > 0,
          allowed:
            hasPermission('manageCustomers') ||
            hasPermission('manageMerchants') ||
            hasPermission('manageProducts'),
        },
        {
          id: 'banners' as const,
          label: isAr ? 'البانرات' : 'Banners',
          icon: Layers,
          badge: `${banners.length}`,
          alert: false,
          allowed: hasPermission('manageOffers') || hasPermission('manageWebsiteSettings'),
        },
        {
          id: 'offers' as const,
          label: isAr ? 'العروض' : 'Offers',
          icon: Tag,
          badge: `${offers.length}`,
          alert: false,
          allowed: hasPermission('manageOffers'),
        },
        {
          id: 'promo_codes' as const,
          label: isAr ? 'أكواد الخصم' : 'Promo Codes',
          icon: Percent,
          badge: '',
          alert: false,
          allowed: hasPermission('manageOffers'),
        },
        {
          id: 'customers' as const,
          label: isAr ? 'المستخدمون والصلاحيات' : 'Users & RBAC',
          icon: Users,
          badge: adminUsers.length > 0 ? `${adminUsers.length}` : '',
          alert: false,
          allowed: hasPermission('manageCustomers') || hasPermission('manageAdmins'),
        },
        {
          id: 'countries' as const,
          label: isAr ? 'الدول والشحن' : 'Countries & Shipping',
          icon: Globe,
          badge: `${countries.length}`,
          alert: false,
          allowed: hasPermission('manageCountries'),
        },
        {
          id: 'analytics' as const,
          label: isAr ? 'الإحصائيات' : 'Analytics',
          icon: BarChart3,
          badge: '',
          alert: false,
          allowed: hasPermission('viewAnalytics'),
        },
        {
          id: 'auth_settings' as const,
          label: isAr ? 'تسجيل الدخول والتسجيل' : 'Auth & Onboarding',
          icon: KeyRound,
          badge: `${(storeConfig.authSettings?.registrationSteps || [1, 2, 3, 4]).filter((s) => typeof s === 'number' || s.enabled).length}`,
          alert: false,
          allowed: hasPermission('manageAdmins'),
        },
        {
          id: 'splash_settings' as const,
          label: isAr ? 'شاشة الدخول' : 'Splash Screen',
          icon: Film,
          badge: '',
          alert: false,
          allowed: hasPermission('manageWebsiteSettings'),
        },
        {
          id: 'push' as const,
          label: isAr ? 'الإشعارات' : 'Notifications',
          icon: Megaphone,
          badge: '',
          alert: false,
          allowed: hasPermission('manageAdmins'),
        },
        {
          id: 'demo_data' as const,
          label: isAr ? 'بيانات تجريبية' : 'Demo Data',
          icon: Database,
          badge: demoCount > 0 ? `${demoCount}` : '',
          alert: false,
          allowed: hasPermission('manageProducts') || hasPermission('manageCategories'),
        },
        {
          id: 'website' as const,
          label: isAr ? 'الإعدادات' : 'Settings',
          icon: Palette,
          badge: '',
          alert: false,
          allowed: hasPermission('manageWebsiteSettings'),
        },
      ].filter((x) => x.allowed),
    [
      adminOrders.length,
      adminReports.length,
      adminReviews.length,
      adminUsers.length,
      allProducts.length,
      awaitingOrdersCount,
      banners.length,
      categories.length,
      countries.length,
      demoCount,
      hasPermission,
      isAr,
      offers.length,
      openReportsCount,
      pendingMerchantReviewsCount,
      pendingReviewsCount,
      storeConfig.authSettings,
      storeConfig.paymentMethods,
    ]
  );

  const activeTab = useMemo<AdminTab | null>(() => {
    if (!adminTab) return null;
    return availableTabs.some((a) => a.id === adminTab) ? (adminTab as AdminTab) : null;
  }, [adminTab, availableTabs]);
  const tab = activeTab;
  const setTab = useCallback(
    (next: AdminTab | null) => {
      setAdminTab(next);
    },
    [setAdminTab]
  );

  // -------------------------------------------------------------------------
  // Product Types Manager & Product Editor State
  // -------------------------------------------------------------------------
  const productTypesList = useMemo<ProductTypeDefinition[]>(
    () =>
      storeConfig.productTypes && storeConfig.productTypes.length > 0
        ? storeConfig.productTypes
        : DEFAULT_PRODUCT_TYPES,
    [storeConfig.productTypes]
  );
  const activeProductTypes = useMemo(
    () => productTypesList.filter((pt) => pt.active !== false),
    [productTypesList]
  );
  const [showTypesManager, setShowTypesManager] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [ptNameAr, setPtNameAr] = useState('');
  const [ptNameEn, setPtNameEn] = useState('');
  const [ptBaseType, setPtBaseType] = useState<ProductType>('general');
  const [ptOptionLabelAr, setPtOptionLabelAr] = useState('');
  const [ptOptionLabelEn, setPtOptionLabelEn] = useState('');
  const [ptOptionPresetsText, setPtOptionPresetsText] = useState('');
  const [ptFields, setPtFields] = useState<ProductTypeFields>({
    material: true,
    weightVolume: false,
    expiryDate: false,
    modelWarranty: false,
  });
  const [ptActive, setPtActive] = useState(true);
  const [savingProductTypes, setSavingProductTypes] = useState(false);

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pSku, setPSku] = useState('');
  const [pProductTypeId, setPProductTypeId] = useState<string>('shoes');
  const selectedProductTypeDef = useMemo(
    () =>
      productTypesList.find((pt) => pt.id === pProductTypeId) ||
      productTypesList.find((pt) => pt.baseType === pProductTypeId) ||
      productTypesList[0] ||
      DEFAULT_PRODUCT_TYPES[0],
    [productTypesList, pProductTypeId]
  );
  const [pCategoryId, setPCategoryId] = useState('cat-shoes');
  const [pSubcategory, setPSubcategory] = useState('');
  const [pPrice, setPPrice] = useState('200');
  const [pComparePrice, setPComparePrice] = useState('240');
  const [pStock, setPStock] = useState('25');
  const [pSizes, setPSizes] = useState<string[]>([]);
  const [customOptionInput, setCustomOptionInput] = useState('');
  const [pColors, setPColors] = useState<ProductColor[]>([]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#2563EB');
  const [pImages, setPImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [pYoutubeUrl, setPYoutubeUrl] = useState('');
  const [pYoutubeError, setPYoutubeError] = useState('');
  const adminYoutubeInputRef = useRef<HTMLInputElement | null>(null);
  const [pStatus, setPStatus] = useState<'published' | 'draft'>('published');
  const [pAvailability, setPAvailability] = useState<'in_stock' | 'out_of_stock' | 'preorder'>(
    'in_stock'
  );
  const [pSortOrder, setPSortOrder] = useState('10');
  const [pDynamicAttrs, setPDynamicAttrs] = useState<Record<string, string>>({});
  const [pSeoTitle, setPSeoTitle] = useState('');
  const [pSeoDescription, setPSeoDescription] = useState('');
  const [pSeoKeywords, setPSeoKeywords] = useState('');
  const [pFeatured, setPFeatured] = useState(true);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pActive, setPActive] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  // -------------------------------------------------------------------------
  // Category Editor & Dynamic Field Schema State
  // -------------------------------------------------------------------------
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [showCatForm, setShowCatForm] = useState(false);
  const [cNameEn, setCNameEn] = useState('');
  const [cNameAr, setCNameAr] = useState('');
  const [cDescEn, setCDescEn] = useState('');
  const [cDescAr, setCDescAr] = useState('');
  const [cIconName, setCIconName] = useState('Package');
  const [cIconUrl, setCIconUrl] = useState('');
  const [cBannerUrl, setCBannerUrl] = useState('');
  const [cAccent, setCAccent] = useState(DEFAULT_PRIMARY_COLOR);
  const [cProdType, setCProdType] = useState<ProductType>('general');
  const [cFieldSchema, setCFieldSchema] = useState<CategoryFieldDefinition[]>(
    getDefaultFieldsForProductType('general')
  );
  const [newFieldLabelAr, setNewFieldLabelAr] = useState('');
  const [newFieldLabelEn, setNewFieldLabelEn] = useState('');
  const [newFieldType, setNewFieldType] = useState<CategoryFieldType>('text');
  const [newFieldOptionsText, setNewFieldOptionsText] = useState('');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [cSubcategoriesText, setCSubcategoriesText] = useState('');
  const [cSubcategoryIcons, setCSubcategoryIcons] = useState<
    Record<string, SubcategoryIconConfig>
  >({});
  const [uploadingSubIconKey, setUploadingSubIconKey] = useState<string | null>(null);
  const [cSortOrder, setCSortOrder] = useState('1');
  const [cActive, setCActive] = useState(true);
  const [cShowOnHome, setCShowOnHome] = useState(true);
  const [savingCat, setSavingCat] = useState(false);
  const [uploadingCatIcon, setUploadingCatIcon] = useState(false);
  const [uploadingCatBanner, setUploadingCatBanner] = useState(false);
  const [catIconStatus, setCatIconStatus] = useState<CategoryIconLoadStatus>('empty');
  const [catBannerFailed, setCatBannerFailed] = useState(false);
  const [seedingTaxonomy, setSeedingTaxonomy] = useState(false);

  // -------------------------------------------------------------------------
  // Offer Editor State (Create + Edit)
  // -------------------------------------------------------------------------
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [oTitle, setOTitle] = useState('');
  const [oSubtitle, setOSubtitle] = useState('');
  const [oType, setOType] = useState<'product' | 'standalone'>('product');
  const [oDiscount, setODiscount] = useState('15');
  const [oSpecialPrice, setOSpecialPrice] = useState('');
  const [oCategory, setOCategory] = useState<string>('All');
  const [oProductIds, setOProductIds] = useState<string[]>(
    products[0]?.id ? [products[0].id] : []
  );
  const [oBannerImage, setOBannerImage] = useState(STUDIO_SNEAKER_IMAGES[0].url);
  const [oStartDate, setOStartDate] = useState('');
  const [oEndDate, setOEndDate] = useState('');
  const [oSortOrder, setOSortOrder] = useState('1');
  const [oActive, setOActive] = useState(true);
  const [savingOffer, setSavingOffer] = useState(false);

  // -------------------------------------------------------------------------
  // Governorate / City / Village Editor State
  // -------------------------------------------------------------------------
  const [editingCountryId, setEditingCountryId] = useState<string | null>(null);
  const [showCountryForm, setShowCountryForm] = useState(false);
  const [ctCode, setCtCode] = useState('');
  const [ctNameEn, setCtNameEn] = useState('');
  const [ctNameAr, setCtNameAr] = useState('');
  const [ctShippingFee, setCtShippingFee] = useState('45');
  const [ctFreeThreshold, setCtFreeThreshold] = useState('1200');
  const [ctMinOrder, setCtMinOrder] = useState('100');
  const [ctLat, setCtLat] = useState('30.0444');
  const [ctLng, setCtLng] = useState('31.2357');
  const [ctRadiusKm, setCtRadiusKm] = useState('150');
  const [ctPlaces, setCtPlaces] = useState<string[]>(['']);
  const [ctPlacePolygons, setCtPlacePolygons] = useState<GeoLatLng[][]>([[]]);
  const [drawingPlaceIdx, setDrawingPlaceIdx] = useState<number | null>(null);
  const placeInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const pendingFocusPlaceIdxRef = useRef<number | null>(null);
  useEffect(() => {
    const idx = pendingFocusPlaceIdxRef.current;
    if (idx !== null && placeInputRefs.current[idx]) {
      placeInputRefs.current[idx]?.focus();
      pendingFocusPlaceIdxRef.current = null;
    }
  }, [ctPlaces.length]);
  const [ctAllowReg, setCtAllowReg] = useState(true);
  const [ctAllowOrders, setCtAllowOrders] = useState(true);
  const [ctActive, setCtActive] = useState(true);
  const [ctSortOrder, setCtSortOrder] = useState('1');
  const [savingCountry, setSavingCountry] = useState(false);
  const [migratingLegacyCountries, setMigratingLegacyCountries] = useState(false);
  const [seedingDefaultCountries, setSeedingDefaultCountries] = useState(false);

  // -------------------------------------------------------------------------
  // Orders & RBAC User Permission Editor State
  // -------------------------------------------------------------------------
  const [orderFilter, setOrderFilter] = useState<'All' | OrderStatus>('All');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [editingUserUid, setEditingUserUid] = useState<string | null>(null);
  const [editUserRole, setEditUserRole] = useState<UserRole>('customer');
  const [editUserPerms, setEditUserPerms] = useState<AdminPermissionKey[]>([]);
  const [savingUserRole, setSavingUserRole] = useState(false);

  // -------------------------------------------------------------------------
  // Website Settings, Branding & Fonts State
  // -------------------------------------------------------------------------
  const [shippingFeeInput, setShippingFeeInput] = useState(String(storeConfig.shippingFee));
  const [freeThresholdInput, setFreeThresholdInput] = useState(
    String(storeConfig.freeShippingThreshold)
  );
  const [commissionPercentInput, setCommissionPercentInput] = useState(
    String(storeConfig.merchantCommissionPercent ?? 10)
  );
  const [defaultCountryInput, setDefaultCountryInput] = useState(
    storeConfig.defaultCountryCode || 'EG'
  );
  const [brandNameEn, setBrandNameEn] = useState(storeConfig.brandNameEn ?? 'Safqah');
  const [brandNameAr, setBrandNameAr] = useState(storeConfig.brandNameAr ?? 'صفقة');
  const [browserTitleEn, setBrowserTitleEn] = useState(
    storeConfig.browserTitleEn ?? 'صفقة | Safqah'
  );
  const [browserTitleAr, setBrowserTitleAr] = useState(
    storeConfig.browserTitleAr ?? 'صفقة | Safqah'
  );
  const [defaultPageTitleEn, setDefaultPageTitleEn] = useState(
    storeConfig.defaultPageTitleEn ?? 'Shop Smart Deals'
  );
  const [defaultPageTitleAr, setDefaultPageTitleAr] = useState(
    storeConfig.defaultPageTitleAr ?? 'تسوق أفضل العروض'
  );
  const [siteDescriptionEn, setSiteDescriptionEn] = useState(
    storeConfig.siteDescriptionEn || ''
  );
  const [siteDescriptionAr, setSiteDescriptionAr] = useState(
    storeConfig.siteDescriptionAr || ''
  );
  const [logoUrl, setLogoUrl] = useState(storeConfig.logoUrl || '');
  const [darkLogoUrl, setDarkLogoUrl] = useState(
    storeConfig.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL
  );
  const [faviconUrl, setFaviconUrl] = useState(storeConfig.faviconUrl || '');
  const [primaryColor, setPrimaryColor] = useState(
    normalizeHexColor(storeConfig.primaryColor, DEFAULT_PRIMARY_COLOR)
  );
  const [savingBrandIdentity, setSavingBrandIdentity] = useState(false);
  const [contactEmail, setContactEmail] = useState(storeConfig.contactEmail || '');
  const [contactPhone, setContactPhone] = useState(storeConfig.contactPhone || '');
  const [contactAddress, setContactAddress] = useState(storeConfig.contactAddress || '');
  const [socialInstagram, setSocialInstagram] = useState(
    storeConfig.socialLinks?.instagram || ''
  );
  const [socialWhatsapp, setSocialWhatsapp] = useState(storeConfig.socialLinks?.whatsapp || '');
  const [socialFacebook, setSocialFacebook] = useState(storeConfig.socialLinks?.facebook || '');
  const [arabicFontName, setArabicFontName] = useState(storeConfig.arabicFontName || 'Cairo');
  const [arabicFontUrl, setArabicFontUrl] = useState(storeConfig.arabicFontUrl || '');
  const [englishFontName, setEnglishFontName] = useState(storeConfig.englishFontName || 'Outfit');
  const [englishFontUrl, setEnglishFontUrl] = useState(storeConfig.englishFontUrl || '');
  const [categoriesBtnLabelEn, setCategoriesBtnLabelEn] = useState(
    storeConfig.categoriesBtnLabelEn || 'Safqah Categories'
  );
  const [categoriesBtnLabelAr, setCategoriesBtnLabelAr] = useState(
    storeConfig.categoriesBtnLabelAr || 'أقسام صفقة'
  );
  const [categoriesBtnColor, setCategoriesBtnColor] = useState(
    storeConfig.categoriesBtnColor || DEFAULT_PRIMARY_COLOR
  );
  const [categoriesBtnStyle, setCategoriesBtnStyle] = useState<CategoriesButtonStyle>(
    storeConfig.categoriesBtnStyle || 'accent'
  );
  const [defaultLanguageInput, setDefaultLanguageInput] = useState<'en' | 'ar'>(
    storeConfig.defaultLanguage === 'ar' ? 'ar' : 'en'
  );
  const [allowLanguageSwitchInput, setAllowLanguageSwitchInput] = useState<boolean>(
    storeConfig.allowLanguageSwitch !== false
  );
  const [savingLangSettings, setSavingLangSettings] = useState(false);
  const [savingCatBtn, setSavingCatBtn] = useState(false);
  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>(() => {
    const raw =
      storeConfig.homeSections && storeConfig.homeSections.length > 0
        ? storeConfig.homeSections.filter((s) => (s.id as string) !== 'hero_offers')
        : DEFAULT_HOME_SECTIONS;
    return raw.length > 0 ? raw : DEFAULT_HOME_SECTIONS;
  });
  const [defaultProductView, setDefaultProductView] = useState<ProductDisplayMode>(
    storeConfig.defaultProductView === 'grid' ? 'grid' : 'list'
  );
  const [gridColsMobile, setGridColsMobile] = useState<2 | 3>(
    storeConfig.gridColsMobile === 3 ? 3 : 2
  );
  const [gridColsDesktop, setGridColsDesktop] = useState<3 | 4 | 5 | 6>(
    storeConfig.gridColsDesktop && [3, 4, 5, 6].includes(storeConfig.gridColsDesktop)
      ? storeConfig.gridColsDesktop
      : 4
  );
  const [savingDisplaySettings, setSavingDisplaySettings] = useState(false);

  const [assetUploadPct, setAssetUploadPct] = useState<string | null>(null);
  const [savingWebsite, setSavingWebsite] = useState(false);

  const resolvedPreviewLogo = useResolvedAssetUrl(logoUrl);
  const resolvedPreviewDarkLogo = useResolvedAssetUrl(darkLogoUrl);
  const resolvedPreviewFavicon = useResolvedAssetUrl(faviconUrl);
  const resolvedPreviewArFont = useResolvedAssetUrl(arabicFontUrl);
  const resolvedPreviewEnFont = useResolvedAssetUrl(englishFontUrl);
  const resolvedCatBannerPreview = useResolvedAssetUrl(cBannerUrl);

  useEffect(() => {
    setCatBannerFailed(false);
  }, [resolvedCatBannerPreview]);

  const loadAdminRecords = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdminData(true);
    try {
      const promises: Promise<unknown>[] = [];
      if (
        hasPermission('manageOrders') ||
        hasPermission('viewAnalytics') ||
        hasPermission('manageMerchants') ||
        hasPermission('manageAdmins')
      ) {
        promises.push(fetchAllOrdersAdmin().then(setAdminOrders));
      }
      if (
        hasPermission('manageCustomers') ||
        hasPermission('manageAdmins') ||
        hasPermission('manageMerchants')
      ) {
        promises.push(fetchAllUsersAdmin().then(setAdminUsers));
        promises.push(fetchSupportTicketsAdmin().then(setTickets));
      }
      if (
        hasPermission('manageProducts') ||
        hasPermission('manageCustomers') ||
        hasPermission('manageMerchants')
      ) {
        promises.push(
          fetchAllReviewsAdmin()
            .then(setAdminReviews)
            .catch(() => setAdminReviews([]))
        );
        promises.push(
          fetchAllReportsAdmin()
            .then(setAdminReports)
            .catch(() => setAdminReports([]))
        );
      }
      await Promise.all(promises);
    } catch (err) {
      console.error('Failed loading admin records:', err);
      showToast(
        isAr ? 'تعذر تحميل بعض بيانات لوحة التحكم.' : 'Failed to load some admin data.',
        'error'
      );
    } finally {
      setLoadingAdminData(false);
    }
  }, [hasPermission, isAdmin, isAr, showToast]);

  const handleConfirmDeleteProduct = async () => {
    if (!deleteProductTarget || deletingProduct) return;
    setDeletingProduct(true);
    try {
      await deleteProductAdmin(deleteProductTarget.id);
      await refreshCatalog();
      setDeleteProductTarget(null);
      showToast(
        isAr ? 'تم حذف المنتج بنجاح.' : 'Product deleted successfully.',
        'success'
      );
    } catch {
      showToast(
        isAr ? 'تعذر حذف المنتج. حاول مرة أخرى.' : 'Failed to delete product.',
        'error'
      );
    } finally {
      setDeletingProduct(false);
    }
  };

  useEffect(() => {
    void loadAdminRecords();
  }, [loadAdminRecords]);

  useEffect(() => {
    setShippingFeeInput(String(storeConfig.shippingFee));
    setFreeThresholdInput(String(storeConfig.freeShippingThreshold));
    setCommissionPercentInput(String(storeConfig.merchantCommissionPercent ?? 10));
    setDefaultCountryInput(storeConfig.defaultCountryCode || 'EG');
    setBrandNameEn(storeConfig.brandNameEn ?? 'Safqah');
    setBrandNameAr(storeConfig.brandNameAr ?? 'صفقة');
    setBrowserTitleEn(storeConfig.browserTitleEn ?? 'صفقة | Safqah');
    setBrowserTitleAr(storeConfig.browserTitleAr ?? 'صفقة | Safqah');
    setDefaultPageTitleEn(storeConfig.defaultPageTitleEn ?? 'Shop Smart Deals');
    setDefaultPageTitleAr(storeConfig.defaultPageTitleAr ?? 'تسوق أفضل العروض');
    setSiteDescriptionEn(storeConfig.siteDescriptionEn || '');
    setSiteDescriptionAr(storeConfig.siteDescriptionAr || '');
    setLogoUrl(storeConfig.logoUrl || '');
    setDarkLogoUrl(storeConfig.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL);
    setFaviconUrl(storeConfig.faviconUrl || '');
    setPrimaryColor(normalizeHexColor(storeConfig.primaryColor, DEFAULT_PRIMARY_COLOR));
    setContactEmail(storeConfig.contactEmail || '');
    setContactPhone(storeConfig.contactPhone || '');
    setContactAddress(storeConfig.contactAddress || '');
    setSocialInstagram(storeConfig.socialLinks?.instagram || '');
    setSocialWhatsapp(storeConfig.socialLinks?.whatsapp || '');
    setSocialFacebook(storeConfig.socialLinks?.facebook || '');
    setArabicFontName(storeConfig.arabicFontName || 'Cairo');
    setArabicFontUrl(storeConfig.arabicFontUrl || '');
    setEnglishFontName(storeConfig.englishFontName || 'Outfit');
    setEnglishFontUrl(storeConfig.englishFontUrl || '');
    setCategoriesBtnLabelEn(storeConfig.categoriesBtnLabelEn || 'Safqah Categories');
    setCategoriesBtnLabelAr(storeConfig.categoriesBtnLabelAr || 'أقسام صفقة');
    setCategoriesBtnColor(storeConfig.categoriesBtnColor || DEFAULT_PRIMARY_COLOR);
    setCategoriesBtnStyle(storeConfig.categoriesBtnStyle || 'accent');
    setDefaultLanguageInput(storeConfig.defaultLanguage === 'ar' ? 'ar' : 'en');
    setAllowLanguageSwitchInput(storeConfig.allowLanguageSwitch !== false);
    setDefaultProductView(storeConfig.defaultProductView === 'grid' ? 'grid' : 'list');
    setGridColsMobile(storeConfig.gridColsMobile === 3 ? 3 : 2);
    setGridColsDesktop(
      storeConfig.gridColsDesktop && [3, 4, 5, 6].includes(storeConfig.gridColsDesktop)
        ? storeConfig.gridColsDesktop
        : 4
    );
    setHomeSections(() => {
      const filtered =
        storeConfig.homeSections && storeConfig.homeSections.length > 0
          ? [...storeConfig.homeSections]
              .filter((s) => (s.id as string) !== 'hero_offers')
              .sort((a, b) => a.sortOrder - b.sortOrder)
          : DEFAULT_HOME_SECTIONS;
      return filtered.length > 0 ? filtered : DEFAULT_HOME_SECTIONS;
    });
  }, [storeConfig]);

  useHistoryOverlay('admin-order-modal', Boolean(selectedOrderId), () => setSelectedOrderId(null));
  useHistoryOverlay('admin-receipt-modal', Boolean(receiptPreviewUrl), () =>
    setReceiptPreviewUrl(null)
  );
  useHistoryOverlay('admin-delete-demo-modal', confirmDeleteDemo, () =>
    setConfirmDeleteDemo(false)
  );
  useHistoryOverlay('admin-product-form', showProductForm, () => setShowProductForm(false));
  useHistoryOverlay('admin-cat-form', showCatForm, () => setShowCatForm(false));
  useHistoryOverlay('admin-offer-form', showOfferForm, () => setShowOfferForm(false));
  useHistoryOverlay('admin-country-form', showCountryForm, () => setShowCountryForm(false));
  useHistoryOverlay('admin-types-manager', showTypesManager, () => setShowTypesManager(false));

  const handleDeleteOrdersAdmin = useCallback(
    async (orderIds: string[]) => {
      try {
        const deletedCount = await deleteOrdersBatchAdmin(orderIds);
        const removedSet = new Set(orderIds);
        setAdminOrders((prev) => prev.filter((o) => !removedSet.has(o.id)));
        if (selectedOrderId && removedSet.has(selectedOrderId)) {
          setSelectedOrderId(null);
        }
        showToast(
          isAr
            ? `تم حذف ${deletedCount} طلب نهائياً وتحديث الإحصائيات.`
            : `Deleted ${deletedCount} order(s) and updated analytics.`,
          'success'
        );
      } catch (err) {
        console.error('Failed to delete orders:', err);
        showToast(
          isAr
            ? 'تعذر حذف الطلبات. تأكد من صلاحية إدارة الطلبات.'
            : 'Failed to delete orders. Check manageOrders permission.',
          'error'
        );
        throw err;
      }
    },
    [isAr, selectedOrderId, showToast]
  );

  if (!isAdmin || availableTabs.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          {isAr ? 'صلاحية الإدارة مطلوبة' : 'Admin Access Required'}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {isAr
            ? 'هذه اللوحة مخصصة لمديري متجر صفقة (Safqah) الموثقين فقط.'
            : 'This studio is restricted to verified صفقة | Safqah administrators.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
        >
          {isAr ? 'العودة إلى المتجر' : 'Return to Store'}
        </button>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Product Types Management Handlers
  // -------------------------------------------------------------------------
  const persistProductTypes = async (
    nextTypes: ProductTypeDefinition[],
    successMsgAr: string,
    successMsgEn: string
  ) => {
    setSavingProductTypes(true);
    try {
      await updateStoreConfigAdmin({
        shippingFee: storeConfig.shippingFee,
        freeShippingThreshold: storeConfig.freeShippingThreshold,
        seeded: catalogSeeded,
        demoSeeded: storeConfig.demoSeeded,
        brandNameEn: storeConfig.brandNameEn || 'Safqah',
        brandNameAr: storeConfig.brandNameAr || 'صفقة',
        browserTitleEn: storeConfig.browserTitleEn || 'صفقة | Safqah',
        browserTitleAr: storeConfig.browserTitleAr || 'صفقة | Safqah',
        defaultPageTitleEn: storeConfig.defaultPageTitleEn || 'Shop Smart Deals',
        defaultPageTitleAr: storeConfig.defaultPageTitleAr || 'تسوق أفضل العروض',
        siteDescriptionEn: storeConfig.siteDescriptionEn || '',
        siteDescriptionAr: storeConfig.siteDescriptionAr || '',
        logoUrl: storeConfig.logoUrl || '',
        darkLogoUrl: storeConfig.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL,
        faviconUrl: storeConfig.faviconUrl || '',
        primaryColor: storeConfig.primaryColor || DEFAULT_PRIMARY_COLOR,
        contactEmail: storeConfig.contactEmail || '',
        contactPhone: storeConfig.contactPhone || '',
        contactAddress: storeConfig.contactAddress || '',
        socialLinks: storeConfig.socialLinks || {},
        homeSections:
          storeConfig.homeSections && storeConfig.homeSections.length > 0
            ? storeConfig.homeSections
            : DEFAULT_HOME_SECTIONS,
        defaultCountryCode: storeConfig.defaultCountryCode || 'EG',
        arabicFontName: storeConfig.arabicFontName || 'Cairo',
        arabicFontUrl: storeConfig.arabicFontUrl || '',
        englishFontName: storeConfig.englishFontName || 'Outfit',
        englishFontUrl: storeConfig.englishFontUrl || '',
        categoriesBtnLabelEn: storeConfig.categoriesBtnLabelEn || 'Safqah Categories',
        categoriesBtnLabelAr: storeConfig.categoriesBtnLabelAr || 'أقسام صفقة',
        categoriesBtnColor: storeConfig.categoriesBtnColor || DEFAULT_PRIMARY_COLOR,
        categoriesBtnStyle: storeConfig.categoriesBtnStyle || 'accent',
        defaultLanguage: storeConfig.defaultLanguage || 'en',
        allowLanguageSwitch: storeConfig.allowLanguageSwitch !== false,
        productTypes: nextTypes,
        defaultProductView,
        gridColsMobile,
        gridColsDesktop,
        paymentMethods: storeConfig.paymentMethods || DEFAULT_PAYMENT_METHODS,
        merchantCommissionPercent: storeConfig.merchantCommissionPercent ?? 10,
      });
      await refreshCatalog();
      showToast(isAr ? successMsgAr : successMsgEn, 'success');
    } catch {
      showToast(
        isAr ? 'تعذر حفظ أنواع المنتجات.' : 'Failed to save product types.',
        'error'
      );
    } finally {
      setSavingProductTypes(false);
    }
  };

  const openNewProductTypeForm = () => {
    setEditingTypeId(null);
    setPtNameAr('');
    setPtNameEn('');
    setPtBaseType('general');
    setPtOptionLabelAr('الخيار');
    setPtOptionLabelEn('Option');
    setPtOptionPresetsText('Standard, Medium, Large');
    setPtFields({
      material: true,
      weightVolume: false,
      expiryDate: false,
      modelWarranty: false,
    });
    setPtActive(true);
    setShowTypeForm(true);
  };

  const openEditProductTypeForm = (pt: ProductTypeDefinition) => {
    setEditingTypeId(pt.id);
    setPtNameAr(pt.nameAr);
    setPtNameEn(pt.nameEn);
    setPtBaseType(pt.baseType);
    setPtOptionLabelAr(pt.optionLabelAr || '');
    setPtOptionLabelEn(pt.optionLabelEn || '');
    setPtOptionPresetsText((pt.optionPresets || []).join(', '));
    setPtFields({
      material: Boolean(pt.fields?.material),
      weightVolume: Boolean(pt.fields?.weightVolume),
      expiryDate: Boolean(pt.fields?.expiryDate),
      modelWarranty: Boolean(pt.fields?.modelWarranty),
    });
    setPtActive(pt.active !== false);
    setShowTypeForm(true);
  };

  const handleSaveProductType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ptNameAr.trim() && !ptNameEn.trim()) {
      showToast(
        isAr ? 'يرجى إدخال اسم نوع المنتج.' : 'Please enter a product type name.',
        'error'
      );
      return;
    }

    const parsedPresets = Array.from(
      new Set(
        ptOptionPresetsText
          .split(/[,،\n]/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
    const finalPresets = parsedPresets.length > 0 ? parsedPresets : ['Standard'];
    const existing = editingTypeId
      ? productTypesList.find((item) => item.id === editingTypeId)
      : undefined;

    const cleanSlug =
      ptNameEn
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'type';
    const newId =
      editingTypeId || `custom-${cleanSlug}-${Date.now().toString().slice(-4)}`;

    const nextDef: ProductTypeDefinition = {
      id: newId,
      baseType: existing?.isBuiltIn ? existing.baseType : ptBaseType,
      nameEn: ptNameEn.trim() || ptNameAr.trim(),
      nameAr: ptNameAr.trim() || ptNameEn.trim(),
      optionPresets: finalPresets,
      optionLabelEn: ptOptionLabelEn.trim(),
      optionLabelAr: ptOptionLabelAr.trim(),
      fields: {
        material: Boolean(ptFields.material),
        weightVolume: Boolean(ptFields.weightVolume),
        expiryDate: Boolean(ptFields.expiryDate),
        modelWarranty: Boolean(ptFields.modelWarranty),
      },
      active: ptActive,
      isBuiltIn: Boolean(existing?.isBuiltIn),
    };

    const nextList = editingTypeId
      ? productTypesList.map((item) => (item.id === editingTypeId ? nextDef : item))
      : [...productTypesList, nextDef];

    await persistProductTypes(
      nextList,
      editingTypeId ? 'تم تحديث نوع المنتج بنجاح.' : 'تمت إضافة نوع المنتج الجديد بنجاح.',
      editingTypeId ? 'Product type updated.' : 'New product type added.'
    );
    setShowTypeForm(false);
    setEditingTypeId(null);
  };

  const handleToggleProductTypeActive = async (ptId: string) => {
    const target = productTypesList.find((pt) => pt.id === ptId);
    if (!target) return;
    if (target.active !== false && activeProductTypes.length <= 1) {
      showToast(
        isAr
          ? 'يجب أن يظل نوع منتج واحد على الأقل مفعلاً.'
          : 'At least one product type must remain active.',
        'error'
      );
      return;
    }
    const nextList = productTypesList.map((pt) =>
      pt.id === ptId ? { ...pt, active: pt.active === false } : pt
    );
    await persistProductTypes(
      nextList,
      'تم تحديث حالة نوع المنتج.',
      'Product type status updated.'
    );
  };

  const handleDeleteProductType = async (ptId: string) => {
    const target = productTypesList.find((pt) => pt.id === ptId);
    if (!target || target.isBuiltIn) return;
    const nextList = productTypesList.filter((pt) => pt.id !== ptId);
    await persistProductTypes(
      nextList,
      'تم حذف نوع المنتج.',
      'Product type deleted.'
    );
  };

  const handleResetProductTypes = async () => {
    await persistProductTypes(
      DEFAULT_PRODUCT_TYPES,
      'تمت استعادة أنواع المنتجات الافتراضية.',
      'Default product types restored.'
    );
    setShowTypeForm(false);
    setEditingTypeId(null);
  };

  // -------------------------------------------------------------------------
  // Product Handlers
  // -------------------------------------------------------------------------
  const applyCategoryDefaultsForNewProduct = (cat?: Category) => {
    const baseType = cat?.productType || 'general';
    const fields = resolveCategoryFields(cat, baseType);
    const matchedTypeDef =
      activeProductTypes.find((pt) => pt.id === baseType || pt.baseType === baseType) ||
      activeProductTypes[0] ||
      DEFAULT_PRODUCT_TYPES[0];
    setPProductTypeId(matchedTypeDef.id);
    setPSubcategory(cat?.subcategories?.[0] || '');

    const sizesField = fields.find((f) => f.type === 'sizes' || f.id === 'sizes');
    setPSizes(sizesField?.options?.slice(0, 4) || []);
    setPColors([]);
    setPDynamicAttrs({});
  };

  const openNewProductForm = () => {
    const defaultCat = categories[0];
    setEditingProductId(null);
    setPName('');
    setPSubtitle('');
    setPDescription('');
    setPBrand('');
    setPSku('');
    setPCategoryId(defaultCat?.id || '');
    setPPrice('100');
    setPComparePrice('');
    setPStock('25');
    setPImages([]);
    setPYoutubeUrl('');
    setPYoutubeError('');
    setPStatus('published');
    setPAvailability('in_stock');
    setPSortOrder(String(allProducts.length + 1));
    setPSeoTitle('');
    setPSeoDescription('');
    setPSeoKeywords('');
    setPFeatured(false);
    setPBestSeller(false);
    setPActive(true);
    applyCategoryDefaultsForNewProduct(defaultCat);
    setShowProductForm(true);
    window.scrollTo(0, 0);
  };

  const openEditProductForm = (p: Product) => {
    const matchedCat = categories.find(
      (c) => c.id === p.categoryId || c.id === p.category || c.nameEn === p.category
    );
    const resolvedTypeId =
      p.attributes?.customTypeId || matchedCat?.productType || p.productType || 'general';
    setEditingProductId(p.id);
    setPName(p.name);
    setPSubtitle(p.subtitle);
    setPDescription(p.description);
    setPBrand(p.brand || '');
    setPSku(p.sku || '');
    setPProductTypeId(resolvedTypeId);
    setPCategoryId(matchedCat?.id || p.categoryId || p.category);
    setPSubcategory(p.subcategory || p.category || '');
    setPPrice(String(p.price));
    setPComparePrice(p.compareAtPrice ? String(p.compareAtPrice) : '');
    setPStock(String(p.stock));
    setPSizes(p.sizes || []);
    setPColors(p.colors || []);
    setPImages(p.images || []);
    setPYoutubeUrl(
      p.youtube_url ||
        (p.youtubeVideoId ? getCanonicalYouTubeUrl(p.youtubeVideoId) : '')
    );
    setPYoutubeError('');
    setPStatus(p.status || (p.active ? 'published' : 'draft'));
    setPAvailability(p.availability || (p.stock > 0 ? 'in_stock' : 'out_of_stock'));
    setPSortOrder(String(p.sortOrder ?? 10));

    const nextAttrs: Record<string, string> = {};
    if (p.attributes) {
      Object.entries(p.attributes).forEach(([k, v]) => {
        if (typeof v === 'string' && v.trim() && k !== 'customTypeId') {
          nextAttrs[k] = v;
        }
      });
    }
    if (!nextAttrs.weightVolume && (nextAttrs.weight || nextAttrs.volume)) {
      nextAttrs.weightVolume = [nextAttrs.weight, nextAttrs.volume].filter(Boolean).join(' · ');
    }
    setPDynamicAttrs(nextAttrs);

    setPSeoTitle(p.seoTitle || '');
    setPSeoDescription(p.seoDescription || '');
    setPSeoKeywords(p.seoKeywords || '');
    setPFeatured(p.featured);
    setPBestSeller(p.bestSeller);
    setPActive(p.active);
    setShowProductForm(true);
    window.scrollTo(0, 0);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pDescription.trim() || pImages.length === 0) {
      showToast(
        isAr
          ? 'يرجى استكمال اسم المنتج والوصف وإضافة صورة واحدة على الأقل.'
          : 'Please enter product name, description, and at least 1 image.',
        'error'
      );
      return;
    }

    const trimmedYoutubeUrl = pYoutubeUrl.trim();
    const parsedYoutube = trimmedYoutubeUrl ? parseYouTubeUrl(trimmedYoutubeUrl) : null;
    if (trimmedYoutubeUrl && !parsedYoutube?.valid) {
      const ytErr = isAr
        ? 'الرابط غير صحيح، تأكد إنه رابط يوتيوب'
        : 'Invalid URL, please make sure it is a YouTube link';
      setPYoutubeError(ytErr);
      showToast(ytErr, 'error');
      adminYoutubeInputRef.current?.focus();
      adminYoutubeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setPYoutubeError('');

    const matchedCat = categories.find(
      (c) => c.id === pCategoryId || c.nameEn === pCategoryId
    );
    const activeCatFields = resolveCategoryFields(
      matchedCat,
      matchedCat?.productType || selectedProductTypeDef.baseType
    );
    const hasSizesField = activeCatFields.some((f) => f.type === 'sizes' || f.id === 'sizes');
    const hasColorsField = activeCatFields.some((f) => f.type === 'colors' || f.id === 'colors');
    const hasBrandField = activeCatFields.some((f) => f.type === 'brand' || f.id === 'brand');

    for (const field of activeCatFields) {
      if (!field.required) continue;
      if (field.type === 'sizes' || field.id === 'sizes') {
        if (pSizes.length === 0) {
          showToast(
            isAr
              ? `يرجى تحديد خيار واحد على الأقل لحقل "${field.labelAr}".`
              : `Please select at least one option for "${field.labelEn}".`,
            'error'
          );
          return;
        }
      } else if (field.type === 'colors' || field.id === 'colors') {
        if (pColors.length === 0) {
          showToast(
            isAr
              ? `يرجى إضافة لون واحد على الأقل لحقل "${field.labelAr}".`
              : `Please add at least one color for "${field.labelEn}".`,
            'error'
          );
          return;
        }
      } else if (field.type === 'brand' || field.id === 'brand') {
        if (!pBrand.trim()) {
          showToast(
            isAr
              ? `حقل "${field.labelAr}" مطلوب لهذا القسم.`
              : `"${field.labelEn}" is required for this category.`,
            'error'
          );
          return;
        }
      } else if (!pDynamicAttrs[field.id]?.trim()) {
        showToast(
          isAr
            ? `حقل "${field.labelAr}" مطلوب لهذا القسم.`
            : `"${field.labelEn}" is required for this category.`,
          'error'
        );
        return;
      }
    }

    const isNew = !editingProductId;
    const id =
      editingProductId ||
      `safqa-${pName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'prod'}-${Date.now().toString().slice(-4)}`;

    const existingProd = allProducts.find((p) => p.id === id);
    const cleanAttributes: ProductAttributes = {};
    const activeFieldIds = new Set(activeCatFields.map((f) => f.id));

    Object.entries(pDynamicAttrs).forEach(([k, val]) => {
      const trimmed = (val || '').trim();
      if (!trimmed) return;
      if (k === 'weightVolume') {
        cleanAttributes.weight = trimmed;
      }
      if (activeFieldIds.has(k) || !isNew) {
        cleanAttributes[k] = trimmed;
      }
    });

    const effectiveProductType = matchedCat?.productType || selectedProductTypeDef.baseType;
    cleanAttributes.customTypeId = effectiveProductType;

    const finalSizes = hasSizesField ? pSizes : isNew ? [] : pSizes;
    const finalColors = hasColorsField ? pColors : isNew ? [] : pColors;
    const finalBrand = hasBrandField ? pBrand.trim() : isNew ? '' : pBrand.trim();

    setSavingProduct(true);
    try {
      await saveProductAdmin(
        {
          id,
          name: pName.trim(),
          subtitle:
            pSubtitle.trim() ||
            (isAr ? matchedCat?.nameAr : matchedCat?.nameEn) ||
            pName.trim(),
          description: pDescription.trim(),
          category:
            pSubcategory.trim() ||
            matchedCat?.nameEn ||
            pCategoryId ||
            'General',
          categoryId: matchedCat?.id || pCategoryId,
          subcategory: pSubcategory.trim(),
          brand: finalBrand,
          sku: pSku.trim(),
          productType: effectiveProductType,
          attributes: cleanAttributes,
          status: pStatus,
          availability: pAvailability,
          sortOrder: Math.max(0, Number(pSortOrder) || 100),
          seoTitle: pSeoTitle.trim(),
          seoDescription: pSeoDescription.trim(),
          seoKeywords: pSeoKeywords.trim(),
          price: Math.max(1, Number(pPrice) || 100),
          compareAtPrice: Math.max(0, Number(pComparePrice) || 0),
          stock: Math.max(0, Math.floor(Number(pStock) || 0)),
          images: pImages,
          youtube_url: parsedYoutube?.valid ? parsedYoutube.normalizedUrl : '',
          youtubeVideoId: parsedYoutube?.videoId || '',
          colors: finalColors,
          sizes: finalSizes,
          featured: pFeatured,
          bestSeller: pBestSeller,
          active: pStatus === 'published' && pActive,
          rating: existingProd?.rating ?? 4.8,
          soldCount: existingProd?.soldCount ?? 0,
          isDemo: existingProd?.isDemo ?? false,
          merchantId: existingProd?.merchantId || 'store',
          merchantName: existingProd?.merchantName || 'Safqah Store',
          merchantActive: existingProd?.merchantActive ?? true,
          approvalStatus: existingProd?.approvalStatus || 'approved',
        },
        isNew
      );
      await refreshCatalog();
      setShowProductForm(false);
      window.scrollTo(0, 0);
      showToast(
        isNew
          ? isAr
            ? 'تمت إضافة المنتج إلى المتجر بنجاح.'
            : 'Product created successfully.'
          : isAr
          ? 'تم تحديث بيانات المنتج.'
          : 'Product updated.',
        'success'
      );
    } catch (err) {
      console.error(err);
      showToast(isAr ? 'تعذر حفظ المنتج.' : 'Failed to save product.', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleProductFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetId = editingProductId || `draft-${Date.now()}`;
    setUploadPct(0);
    try {
      const url = await uploadProductImage(file, targetId, (pct) => setUploadPct(pct));
      setPImages((prev) => [...prev.slice(0, 7), url]);
      showToast(isAr ? 'تم رفع الصورة بنجاح.' : 'Image uploaded.', 'success');
    } catch {
      showToast(
        isAr
          ? 'تعذر رفع الصورة. استخدم صورة أصغر أو رابط مباشر.'
          : 'Image upload failed. Try a smaller file or paste a URL.',
        'error'
      );
    } finally {
      setUploadPct(null);
      e.target.value = '';
    }
  };

  // -------------------------------------------------------------------------
  // Category Handlers & Dynamic Field Schema Builder
  // -------------------------------------------------------------------------
  const openNewCategoryForm = () => {
    setEditingCatId(null);
    setCNameEn('');
    setCNameAr('');
    setCDescEn('');
    setCDescAr('');
    setCIconName('Package');
    setCIconUrl('');
    setCBannerUrl('');
    setCAccent(DEFAULT_PRIMARY_COLOR);
    setCProdType('general');
    setCFieldSchema(getDefaultFieldsForProductType('general'));
    setNewFieldLabelAr('');
    setNewFieldLabelEn('');
    setNewFieldType('text');
    setNewFieldOptionsText('');
    setNewFieldRequired(false);
    setCSubcategoriesText('');
    setCSubcategoryIcons({});
    setUploadingSubIconKey(null);
    setCSortOrder(String(categories.length + 1));
    setCActive(true);
    setCShowOnHome(true);
    setShowCatForm(true);
    window.scrollTo(0, 0);
  };

  const openEditCategoryForm = (cat: Category) => {
    setEditingCatId(cat.id);
    setCNameEn(cat.nameEn);
    setCNameAr(cat.nameAr);
    setCDescEn(cat.descriptionEn || '');
    setCDescAr(cat.descriptionAr || '');
    setCIconName(cat.iconName || 'Package');
    setCIconUrl(cat.iconUrl || '');
    setCBannerUrl(cat.bannerImage || '');
    setCAccent(cat.accentColor || DEFAULT_PRIMARY_COLOR);
    setCProdType(cat.productType || 'general');
    setCFieldSchema(resolveCategoryFields(cat, cat.productType || 'general'));
    setNewFieldLabelAr('');
    setNewFieldLabelEn('');
    setNewFieldType('text');
    setNewFieldOptionsText('');
    setNewFieldRequired(false);
    setCSubcategoriesText((cat.subcategories || []).join(', '));
    setCSubcategoryIcons(
      cat.subcategoryIcons
        ? Object.entries(cat.subcategoryIcons).reduce<Record<string, SubcategoryIconConfig>>(
            (acc, [k, v]) => {
              const normalizedKey = k === '__all__' ? SUBCATEGORY_ALL_ICON_KEY : k;
              if (k === '__all__' && acc[normalizedKey]) return acc;
              acc[normalizedKey] = v;
              return acc;
            },
            {}
          )
        : {}
    );
    setUploadingSubIconKey(null);
    setCSortOrder(String(cat.sortOrder ?? 1));
    setCActive(cat.active);
    setCShowOnHome(cat.showOnHome);
    setShowCatForm(true);
    window.scrollTo(0, 0);
  };

  const handleUploadSubcategoryIconFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    subKey: string
  ) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setUploadingSubIconKey(subKey);
    try {
      const url = await uploadStoreAsset(f, 'categories');
      setCSubcategoryIcons((prev) => ({
        ...prev,
        [subKey]: {
          ...prev[subKey],
          iconUrl: url,
        },
      }));
      showToast(
        isAr
          ? 'تم رفع أيقونة القسم الفرعي. اضغط حفظ القسم لتأكيد التغيير.'
          : 'Subcategory icon uploaded. Click Save Category to apply.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg ||
          (isAr
            ? 'تعذر رفع الأيقونة. تأكد من حجم الصورة وصلاحية الحساب.'
            : 'Failed to upload icon. Check file size and permissions.'),
        'error'
      );
    } finally {
      setUploadingSubIconKey(null);
    }
  };

  const handleAddCustomCategoryField = () => {
    const labelAr = newFieldLabelAr.trim();
    const labelEn = newFieldLabelEn.trim() || labelAr;
    if (!labelAr && !labelEn) {
      showToast(
        isAr ? 'يرجى إدخال اسم الحقل الجديد.' : 'Please enter a name for the new field.',
        'error'
      );
      return;
    }

    const baseSlug = (labelEn || 'custom')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const id =
      newFieldType === 'sizes' && !cFieldSchema.some((f) => f.id === 'sizes')
        ? 'sizes'
        : newFieldType === 'colors' && !cFieldSchema.some((f) => f.id === 'colors')
        ? 'colors'
        : `custom_${baseSlug || 'attr'}_${Date.now().toString().slice(-4)}`;

    const parsedOptions = newFieldOptionsText
      .split(/[,،\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const newField: CategoryFieldDefinition = {
      id,
      labelAr: labelAr || labelEn,
      labelEn: labelEn || labelAr,
      type: newFieldType,
      options:
        newFieldType === 'select' || newFieldType === 'sizes'
          ? parsedOptions.length > 0
            ? parsedOptions
            : newFieldType === 'sizes'
            ? ['S', 'M', 'L', 'XL']
            : [isAr ? 'خيار 1' : 'Option 1']
          : undefined,
      required: newFieldRequired,
      isBuiltIn: false,
    };

    setCFieldSchema((prev) => [...prev, newField]);
    setNewFieldLabelAr('');
    setNewFieldLabelEn('');
    setNewFieldOptionsText('');
    setNewFieldRequired(false);
  };

  const convertDataImageToFile = async (dataUrl: string, baseName: string): Promise<File> => {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const ext = blob.type.split('/')[1]?.split('+')[0]?.replace(/[^a-z0-9]/gi, '') || 'png';
    return new File([blob], `${baseName}.${ext}`, { type: blob.type || 'image/png' });
  };

  const handleCategoryAssetUrlChange = async (
    rawVal: string,
    target: 'icon' | 'banner'
  ) => {
    const setter = target === 'icon' ? setCIconUrl : setCBannerUrl;
    const setUploading = target === 'icon' ? setUploadingCatIcon : setUploadingCatBanner;
    const trimmed = rawVal.trim();
    if (trimmed.startsWith('data:image/')) {
      setUploading(true);
      try {
        const file = await convertDataImageToFile(
          trimmed,
          target === 'icon' ? 'category-icon' : 'category-banner'
        );
        const uploadedUrl = await uploadStoreAsset(file, 'categories');
        setter(uploadedUrl);
        showToast(
          isAr ? 'تم تحويل الصورة ورفعها بنجاح.' : 'Image uploaded successfully.',
          'success'
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        showToast(
          msg ||
            (isAr
              ? 'تعذر رفع الصورة المنسوخة. جرّب رفع الملف مباشرة من جهازك.'
              : 'Failed to upload pasted image. Try uploading the file from your device.'),
          'error'
        );
      } finally {
        setUploading(false);
      }
      return;
    }
    setter(rawVal);
  };

  const handleUploadCategoryAssetFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'icon' | 'banner'
  ) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const setter = target === 'icon' ? setCIconUrl : setCBannerUrl;
    const setUploading = target === 'icon' ? setUploadingCatIcon : setUploadingCatBanner;
    setUploading(true);
    try {
      const url = await uploadStoreAsset(f, 'categories');
      setter(url);
      showToast(
        target === 'icon'
          ? isAr
            ? 'تم رفع الأيقونة بنجاح. اضغط تحديث/حفظ القسم لتأكيد التغيير.'
            : 'Icon uploaded. Click Save/Update Category to apply.'
          : isAr
          ? 'تم رفع صورة القسم بنجاح.'
          : 'Category image uploaded.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg ||
          (isAr
            ? 'تعذر رفع الصورة. تأكد من حجم الصورة وصلاحية الحساب.'
            : 'Failed to upload image. Check file size and permissions.'),
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cNameEn.trim() || !cNameAr.trim()) return;
    if (uploadingCatIcon || uploadingCatBanner) {
      showToast(
        isAr ? 'جاري رفع الصورة، انتظر لحظة قبل الحفظ.' : 'Image upload in progress, please wait.',
        'info'
      );
      return;
    }

    let finalIconUrl = cIconUrl.trim();
    let finalBannerUrl = cBannerUrl.trim();

    if (finalIconUrl.startsWith('data:image/')) {
      setSavingCat(true);
      try {
        const file = await convertDataImageToFile(finalIconUrl, 'category-icon');
        finalIconUrl = await uploadStoreAsset(file, 'categories');
        setCIconUrl(finalIconUrl);
      } catch {
        setSavingCat(false);
        showToast(
          isAr ? 'تعذر رفع الأيقونة، جرّب اختيار الملف من جهازك.' : 'Failed to upload icon.',
          'error'
        );
        return;
      }
    }

    if (finalBannerUrl.startsWith('data:image/')) {
      setSavingCat(true);
      try {
        const file = await convertDataImageToFile(finalBannerUrl, 'category-banner');
        finalBannerUrl = await uploadStoreAsset(file, 'categories');
        setCBannerUrl(finalBannerUrl);
      } catch {
        setSavingCat(false);
        showToast(
          isAr ? 'تعذر رفع صورة القسم، جرّب اختيار الملف من جهازك.' : 'Failed to upload image.',
          'error'
        );
        return;
      }
    }

    if (finalIconUrl.length > 1000) {
      showToast(
        isAr
          ? 'رابط الأيقونة المخصصة أطول من 1000 حرف. استخدم رابطاً أقصر أو ارفع الصورة من جهازك.'
          : 'Custom icon URL exceeds 1000 characters. Use a shorter URL or upload the image.',
        'error'
      );
      return;
    }

    if (finalBannerUrl.length > 1000) {
      showToast(
        isAr
          ? 'رابط صورة القسم أطول من 1000 حرف. استخدم رابطاً أقصر أو ارفع الصورة من جهازك.'
          : 'Category image URL exceeds 1000 characters. Use a shorter URL or upload the image.',
        'error'
      );
      return;
    }

    setSavingCat(true);
    const isNew = !editingCatId;
    const id =
      editingCatId ||
      `cat-${cNameEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'dept'}-${Date.now().toString().slice(-4)}`;
    const existingCat = editingCatId
      ? categories.find((c) => c.id === editingCatId)
      : undefined;
    try {
      await saveCategoryAdmin(
        {
          id,
          nameEn: cNameEn.trim(),
          nameAr: cNameAr.trim(),
          descriptionEn: cDescEn.trim(),
          descriptionAr: cDescAr.trim(),
          iconName: cIconName,
          iconUrl: finalIconUrl,
          bannerImage: finalBannerUrl,
          accentColor: cAccent,
          productType: cProdType,
          fieldSchema: cFieldSchema,
          designVariant: existingCat?.designVariant,
          backgroundMode: existingCat?.backgroundMode,
          backgroundPreset: existingCat?.backgroundPreset,
          backgroundValue: existingCat?.backgroundValue,
          backgroundOpacity: existingCat?.backgroundOpacity,
          backgroundBlur: existingCat?.backgroundBlur,
          subcategories: (() => {
            const subs = cSubcategoriesText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            return subs;
          })(),
          subcategoryIcons: (() => {
            const subs = cSubcategoriesText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            const allowedKeys = new Set([SUBCATEGORY_ALL_ICON_KEY, ...subs]);
            const nextIcons: Record<string, SubcategoryIconConfig> = {};
            Object.entries(cSubcategoryIcons).forEach(([rawKey, val]) => {
              const k = rawKey === '__all__' ? SUBCATEGORY_ALL_ICON_KEY : rawKey;
              if (!allowedKeys.has(k) || /^__.*__$/.test(k) || !val) return;
              const entry: SubcategoryIconConfig = {};
              if (val.iconName && val.iconName.trim()) {
                entry.iconName = val.iconName.trim().slice(0, 50);
              }
              if (val.iconUrl && val.iconUrl.trim() && val.iconUrl.trim().length <= 1000) {
                entry.iconUrl = val.iconUrl.trim();
              }
              if (entry.iconName || entry.iconUrl) {
                nextIcons[k] = entry;
              }
            });
            return nextIcons;
          })(),
          sortOrder: Math.max(0, Number(cSortOrder) || 1),
          active: cActive,
          showOnHome: cShowOnHome,
        },
        isNew
      );
      await refreshCatalog();
      setShowCatForm(false);
      window.scrollTo(0, 0);
      showToast(isAr ? 'تم حفظ القسم وحقوله بنجاح.' : 'Category & fields saved.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg || (isAr ? 'تعذر حفظ القسم.' : 'Failed to save category.'),
        'error'
      );
    } finally {
      setSavingCat(false);
    }
  };

  // -------------------------------------------------------------------------
  // Offer Handlers (Create & Edit)
  // -------------------------------------------------------------------------
  const resetOfferForm = () => {
    setEditingOfferId(null);
    setOTitle('');
    setOSubtitle('');
    setOType('product');
    setODiscount('15');
    setOSpecialPrice('');
    setOCategory('All');
    setOProductIds(products[0]?.id ? [products[0].id] : []);
    setOBannerImage(STUDIO_SNEAKER_IMAGES[0].url);
    setOStartDate('');
    setOEndDate('');
    setOSortOrder(String(offers.length + 1));
    setOActive(true);
  };

  const openNewOfferForm = () => {
    resetOfferForm();
    setShowOfferForm(true);
    window.scrollTo(0, 0);
  };

  const openEditOffer = (offer: Offer) => {
    setEditingOfferId(offer.id);
    setOTitle(offer.title);
    setOSubtitle(offer.subtitle);
    setOType(offer.offerType || (offer.productId ? 'product' : 'standalone'));
    setODiscount(String(offer.discountPercent || 0));
    setOSpecialPrice(offer.specialPrice ? String(offer.specialPrice) : '');
    setOCategory(offer.category || 'All');
    setOProductIds(
      Array.from(
        new Set([...(offer.productIds || []), ...(offer.productId ? [offer.productId] : [])])
      )
    );
    setOBannerImage(offer.bannerImage || STUDIO_SNEAKER_IMAGES[0].url);
    setOStartDate(offer.startDate || '');
    setOEndDate(offer.endDate || '');
    setOSortOrder(String(offer.sortOrder ?? 1));
    setOActive(offer.active);
    setShowOfferForm(true);
    window.scrollTo(0, 0);
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oTitle.trim() || !oSubtitle.trim()) return;
    setSavingOffer(true);
    try {
      const isNew = !editingOfferId;
      const id = editingOfferId || `offer-${Date.now()}`;
      await saveOfferAdmin(
        {
          id,
          title: oTitle.trim(),
          subtitle: oSubtitle.trim(),
          offerType: oType,
          discountPercent: Math.min(95, Math.max(0, Number(oDiscount) || 0)),
          specialPrice: Number(oSpecialPrice) || 0,
          productId: oType === 'product' ? oProductIds[0] || '' : '',
          productIds: oType === 'product' ? oProductIds : [],
          bannerImage: oBannerImage.trim(),
          category: oCategory || 'All',
          startDate: oStartDate,
          endDate: oEndDate,
          sortOrder: Math.max(0, Number(oSortOrder) || 1),
          active: oActive,
        },
        isNew
      );
      await refreshCatalog();
      resetOfferForm();
      setShowOfferForm(false);
      window.scrollTo(0, 0);
      showToast(
        isNew
          ? isAr
            ? 'تم نشر العرض الترويجي.'
            : 'Offer published.'
          : isAr
          ? 'تم تحديث العرض.'
          : 'Offer updated.',
        'success'
      );
    } catch {
      showToast(isAr ? 'تعذر حفظ العرض.' : 'Failed to save offer.', 'error');
    } finally {
      setSavingOffer(false);
    }
  };

  // -------------------------------------------------------------------------
  // Governorate Handlers
  // -------------------------------------------------------------------------
  const openNewCountryForm = () => {
    setEditingCountryId(null);
    setCtCode('');
    setCtNameEn('');
    setCtNameAr('');
    setCtShippingFee('45');
    setCtFreeThreshold('1200');
    setCtMinOrder('100');
    setCtLat('30.0444');
    setCtLng('31.2357');
    setCtRadiusKm('150');
    setCtPlaces(['']);
    setCtPlacePolygons([[]]);
    setDrawingPlaceIdx(null);
    pendingFocusPlaceIdxRef.current = null;
    setCtAllowReg(true);
    setCtAllowOrders(true);
    setCtActive(true);
    setCtSortOrder(String(countries.length + 1));
    setShowCountryForm(true);
    window.scrollTo(0, 0);
  };

  const openEditCountryForm = (c: CountrySetting) => {
    setEditingCountryId(c.id);
    setCtCode(c.code);
    setCtNameEn(c.nameEn);
    setCtNameAr(c.nameAr);
    setCtShippingFee(String(c.shippingFee));
    setCtFreeThreshold(String(c.freeShippingThreshold));
    setCtMinOrder(String(c.minOrderAmount));
    setCtLat(String(c.centerLat));
    setCtLng(String(c.centerLng));
    setCtRadiusKm(String(c.deliveryRadiusKm));
    const parsedPlaces = parseGovernoratePlaces(c.deliveryZones);
    const placeRows = parsedPlaces.length > 0 ? parsedPlaces : [''];
    setCtPlaces(placeRows);
    setCtPlacePolygons(placeRows.map((name) => resolveZonePolygon(c, name)));
    setDrawingPlaceIdx(null);
    pendingFocusPlaceIdxRef.current = null;
    setCtAllowReg(c.allowRegistration);
    setCtAllowOrders(c.allowOrders);
    setCtActive(c.active);
    setCtSortOrder(String(c.sortOrder ?? 1));
    setShowCountryForm(true);
    window.scrollTo(0, 0);
  };

  const handleAddPlaceRow = () => {
    setCtPlaces((prev) => {
      const nextIdx = prev.length;
      pendingFocusPlaceIdxRef.current = nextIdx;
      return [...prev, ''];
    });
    setCtPlacePolygons((prev) => [...prev, []]);
  };

  const handleSaveCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNameAr = ctNameAr.trim();
    const cleanNameEn = ctNameEn.trim() || cleanNameAr;

    if (!cleanNameAr) {
      showToast(
        isAr ? 'يرجى إدخال اسم المحافظة.' : 'Please enter the governorate name.',
        'error'
      );
      return;
    }

    const cleanCode =
      ctCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) ||
      generateGovernorateCode(
        cleanNameEn,
        countries.filter((c) => c.id !== editingCountryId).map((c) => c.code)
      );

    const serializedPlaces = serializeGovernoratePlaces(ctPlaces);

    if (serializedPlaces.length === 0) {
      showToast(
        isAr
          ? 'يرجى إضافة بلد واحدة على الأقل داخل المحافظة.'
          : 'Please add at least one town/place inside this governorate.',
        'error'
      );
      return;
    }

    setSavingCountry(true);
    const isNew = !editingCountryId;
    const baseId = `gov-${cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
    const id =
      editingCountryId ||
      (countries.some((c) => c.id === baseId)
        ? `${baseId}-${Date.now().toString(36)}`
        : baseId);

    const parsedLat = Number(ctLat);
    const parsedLng = Number(ctLng);
    const parsedRadius = Number(ctRadiusKm);

    const zonePolygons: Record<string, GeoLatLng[]> = {};
    ctPlaces.forEach((rawPlace, pIdx) => {
      const pts = ctPlacePolygons[pIdx];
      if (!Array.isArray(pts) || pts.length < 3) return;
      const tokens = serializeGovernoratePlaces([rawPlace]);
      tokens.forEach((token) => {
        if (token && Object.keys(zonePolygons).length < 100) {
          zonePolygons[token] = pts;
        }
      });
    });

    try {
      await saveCountryAdmin(
        {
          id,
          code: cleanCode.length >= 2 ? cleanCode : `G${cleanCode}`,
          nameEn: cleanNameEn,
          nameAr: cleanNameAr,
          flag: '📍',
          dialCode: DEFAULT_LOCAL_DIAL_CODE,
          currencyCode: DEFAULT_CURRENCY_CODE,
          currencySymbol: DEFAULT_CURRENCY_SYMBOL,
          shippingFee: Math.max(0, Number(ctShippingFee) || 0),
          freeShippingThreshold: Math.max(0, Number(ctFreeThreshold) || 0),
          minOrderAmount: Math.max(0, Number(ctMinOrder) || 0),
          centerLat: Number.isFinite(parsedLat) ? parsedLat : 30.0444,
          centerLng: Number.isFinite(parsedLng) ? parsedLng : 31.2357,
          deliveryRadiusKm:
            ctRadiusKm.trim() !== '' && Number.isFinite(parsedRadius) && parsedRadius >= 0
              ? parsedRadius
              : 150,
          deliveryZones: serializedPlaces,
          zonePolygons,
          allowRegistration: ctAllowReg,
          allowOrders: ctAllowOrders,
          active: ctActive,
          sortOrder: Math.max(0, Math.floor(Number(ctSortOrder) || 1)),
        },
        isNew
      );
      await refreshCatalog();
      setShowCountryForm(false);
      window.scrollTo(0, 0);
      showToast(
        isAr ? 'تم حفظ المحافظة والبلاد بنجاح.' : 'Governorate & places saved.',
        'success'
      );
    } catch (err) {
      console.error('Save governorate error:', err);
      const rawMsg = err instanceof Error ? err.message : '';
      const isPerm =
        rawMsg.includes('Missing or insufficient permissions') ||
        rawMsg.includes('permission-denied');
      showToast(
        isPerm
          ? isAr
            ? 'تعذر الحفظ بسبب صلاحيات قاعدة البيانات أو عدم تطابق الحقول.'
            : 'Permission or validation error while saving governorate.'
          : isAr
          ? 'تعذر حفظ المحافظة. يرجى مراجعة البيانات والمحاولة مرة أخرى.'
          : 'Failed to save governorate. Please check the fields and try again.',
        'error'
      );
    } finally {
      setSavingCountry(false);
    }
  };

  const handleSeedDefaultGovernorates = async () => {
    setSeedingDefaultCountries(true);
    try {
      const { addedCount } = await seedDefaultGovernoratesAdmin();
      await refreshCatalog();
      if (addedCount > 0) {
        showToast(
          isAr
            ? `تمت إضافة ${addedCount} محافظة افتراضية ببلادها ونطاقات التوصيل إلى قاعدة البيانات.`
            : `Added ${addedCount} default governorates & delivery zones to Firestore.`,
          'success'
        );
      } else {
        showToast(
          isAr
            ? 'جميع المحافظات الافتراضية موجودة بالفعل في قاعدة البيانات.'
            : 'All default governorates are already saved in Firestore.',
          'info'
        );
      }
    } catch (err) {
      console.error('Seed default governorates error:', err);
      const rawMsg = err instanceof Error ? err.message : '';
      const isPerm =
        rawMsg.includes('Missing or insufficient permissions') ||
        rawMsg.includes('permission-denied');
      showToast(
        isPerm
          ? isAr
            ? 'تعذر الحفظ بسبب صلاحيات قاعدة البيانات (تأكد من صلاحية manageCountries ونشر firestore.rules).'
            : 'Permission denied while saving default governorates.'
          : isAr
          ? 'تعذر إضافة المحافظات الافتراضية. حاول مرة أخرى.'
          : 'Failed to seed default governorates.',
        'error'
      );
    } finally {
      setSeedingDefaultCountries(false);
    }
  };

  // -------------------------------------------------------------------------
  // Home Section Reorder Handler
  // -------------------------------------------------------------------------
  const moveHomeSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= homeSections.length) return;
    const copy = [...homeSections];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    setHomeSections(copy.map((s, i) => ({ ...s, sortOrder: i + 1 })));
  };

  const orderStatusCounts = useMemo(() => {
    const counts: Record<'All' | OrderStatus, number> = {
      All: adminOrders.length,
      AwaitingConfirmation: 0,
      Pending: 0,
      Confirmed: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    adminOrders.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return counts;
  }, [adminOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearchQuery.trim().toLowerCase();
    return adminOrders.filter((o) => {
      if (orderFilter !== 'All' && o.status !== orderFilter) return false;
      if (!q) return true;
      const haystack = [
        o.orderNumber,
        o.customerName,
        o.customerPhone || '',
        !isSyntheticPhoneEmail(o.customerEmail) ? o.customerEmail || '' : '',
        o.shippingAddress.city,
        o.shippingAddress.street,
        ...o.items.map((i) => i.name),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [adminOrders, orderFilter, orderSearchQuery]);

  const selectedOrder = useMemo(
    () => (selectedOrderId ? adminOrders.find((o) => o.id === selectedOrderId) || null : null),
    [adminOrders, selectedOrderId]
  );

  useEffect(() => {
    if (!selectedOrderId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedOrderId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrderId]);

  const formatOrderMoney = useCallback(
    (_ord: Order, amount: number) => formatPrice(amount),
    [formatPrice]
  );

  const formatOrderTimestamp = useCallback(
    (raw: unknown): string => {
      if (!raw) return '';
      let date: Date | null = null;
      if (typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
        date = (raw as { toDate: () => Date }).toDate();
      } else if (typeof raw === 'object' && raw !== null && 'seconds' in raw) {
        date = new Date(Number((raw as { seconds: number }).seconds) * 1000);
      } else if (typeof raw === 'string' || typeof raw === 'number') {
        date = new Date(raw);
      }
      if (!date || Number.isNaN(date.getTime())) return '';
      return date.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    },
    [isAr]
  );

  const handleAdminOrderStatusChange = useCallback(
    async (ord: Order, nextStatus: OrderStatus) => {
      setUpdatingOrderId(ord.id);
      try {
        if (nextStatus === 'Cancelled') {
          await cancelOrderViaWorker(ord.id, 'cancelled_by_admin');
          void notifyOrder(ord.id);
          await refreshCatalog();
        } else {
          await updateOrderStatusAdmin(ord.id, nextStatus);
        }
        setAdminOrders((prev) =>
          prev.map((item) => (item.id === ord.id ? { ...item, status: nextStatus } : item))
        );
        showToast(
          isAr
            ? nextStatus === 'Cancelled'
              ? `تم إلغاء الطلب ${ord.orderNumber} وإرجاع المخزون.`
              : `تم تحديث حالة الطلب ${ord.orderNumber} إلى ${t.statuses[nextStatus]}.`
            : `Order ${ord.orderNumber} updated to ${t.statuses[nextStatus]}.`,
          'success'
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر تحديث حالة الطلب.'
            : 'Failed to update order status.';
        showToast(msg, 'error');
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [isAr, refreshCatalog, showToast, t.statuses]
  );

  const handleCopyOrderSummary = useCallback(
    async (ord: Order) => {
      const addr = [
        ord.shippingAddress.street,
        ord.shippingAddress.building ? (isAr ? `مبنى ${ord.shippingAddress.building}` : `Bldg ${ord.shippingAddress.building}`) : '',
        ord.shippingAddress.apartment ? (isAr ? `شقة ${ord.shippingAddress.apartment}` : `Apt ${ord.shippingAddress.apartment}`) : '',
        ord.shippingAddress.city,
        ord.shippingAddress.country,
      ]
        .filter(Boolean)
        .join(', ');
      const mapPin =
        typeof ord.shippingAddress.lat === 'number' && typeof ord.shippingAddress.lng === 'number'
          ? `https://www.google.com/maps?q=${ord.shippingAddress.lat},${ord.shippingAddress.lng}`
          : '';
      const lines = [
        `${isAr ? 'طلب رقم' : 'Order'}: ${ord.orderNumber} (${t.statuses[ord.status]})`,
        `${isAr ? 'العميل' : 'Customer'}: ${ord.customerName}`,
        ord.customerPhone || ord.shippingAddress.phone
          ? `${isAr ? 'الهاتف' : 'Phone'}: ${ord.customerPhone || ord.shippingAddress.phone}`
          : '',
        `${isAr ? 'العنوان' : 'Address'}: ${addr}`,
        ord.shippingAddress.landmark ? `${isAr ? 'علامة مميزة' : 'Landmark'}: ${ord.shippingAddress.landmark}` : '',
        mapPin ? `${isAr ? 'الخريطة' : 'Map'}: ${mapPin}` : '',
        `${isAr ? 'الدفع' : 'Payment'}: ${ord.paymentSummary}`,
        '',
        ...(ord.items || []).map((i, idx) => {
          const parts = formatCartItemVariantParts(i, isAr);
          const meta = [
            parts.showSize ? parts.sizeText : '',
            parts.showColor ? parts.colorName : '',
            `×${i.quantity}`,
          ]
            .filter(Boolean)
            .join(' | ');
          return `${idx + 1}. ${i.name} | ${meta} = ${formatOrderMoney(ord, i.price * i.quantity)}`;
        }),
        '',
        `${isAr ? 'الإجمالي' : 'Total'}: ${formatOrderMoney(ord, ord.total)}`,
      ]
        .filter(Boolean)
        .join('\n');

      try {
        await navigator.clipboard.writeText(lines);
        showToast(isAr ? 'تم نسخ ملخص الطلب.' : 'Order summary copied.', 'success');
      } catch {
        showToast(isAr ? 'تعذر النسخ التلقائي.' : 'Unable to copy automatically.', 'error');
      }
    },
    [formatOrderMoney, isAr, showToast, t.statuses]
  );

  const selectedCatObjForProduct = categories.find(
    (c) => c.id === pCategoryId || c.nameEn === pCategoryId
  );
  const activeProductCategoryFields = useMemo(
    () =>
      resolveCategoryFields(
        selectedCatObjForProduct,
        selectedCatObjForProduct?.productType || selectedProductTypeDef.baseType
      ),
    [selectedCatObjForProduct, selectedProductTypeDef.baseType]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {(() => {
        const safeAr = sanitizeFontUrl(resolvedPreviewArFont);
        const safeEn = sanitizeFontUrl(resolvedPreviewEnFont);
        if (!safeAr && !safeEn) return null;
        return (
          <style>{`
            ${
              safeAr
                ? `@font-face { font-family: 'SafqaPreviewArabic'; src: url('${safeAr}'); font-display: swap; }`
                : ''
            }
            ${
              safeEn
                ? `@font-face { font-family: 'SafqaPreviewEnglish'; src: url('${safeEn}'); font-display: swap; }`
                : ''
            }
          `}</style>
        );
      })()}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {tab !== null && (
            <button
              type="button"
              onClick={() => goBack()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
            >
              <BackIcon className="w-4 h-4" />
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
          )}
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)]">
              {tab
                ? availableTabs.find((x) => x.id === tab)?.label || t.admin.title
                : t.admin.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              {tab ? (
                <button
                  type="button"
                  onClick={() => setTab(null)}
                  className="text-[var(--text-primary)] font-semibold underline decoration-[var(--brand-primary)] decoration-2 cursor-pointer"
                >
                  {isAr ? 'العودة لكل مربعات لوحة التحكم' : 'All Dashboard Sections'}
                </button>
              ) : (
                t.admin.subtitle
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => void Promise.all([refreshCatalog(), loadAdminRecords()])}
            className="px-4 py-2 rounded-full border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAdminData ? 'animate-spin' : ''}`} />
            <span>{t.admin.sync}</span>
          </button>

          {!catalogSeeded && hasPermission('manageProducts') && (
            <button
              type="button"
              onClick={() => void publishLaunchCatalog()}
              className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer"
            >
              {t.admin.publishCatalog}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {tab === null ? (
          <motion.div
            key="admin-home-tiles"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 pt-2"
          >
            {availableTabs.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => setTab(tile.id)}
                  className="relative min-h-[144px] sm:min-h-[168px] p-5 sm:p-6 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--brand-primary)] shadow-xs dark:shadow-none hover:shadow-md transition-all flex flex-col items-center justify-center text-center gap-3.5 group cursor-pointer"
                >
                  {tile.badge && (
                    <span
                      className={`absolute top-3.5 end-3.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        tile.alert
                          ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                          : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {tile.badge}
                    </span>
                  )}
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[var(--bg-secondary)] text-[var(--text-primary)] group-hover:bg-[var(--brand-primary)] group-hover:text-[var(--brand-on-primary)] transition-colors flex items-center justify-center">
                    <Icon className="w-7 h-7 sm:w-8 sm:h-8" />
                  </div>
                  <span className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)]">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-6"
          >
      {/* TAB 1: ANALYTICS */}
      {tab === 'analytics' && (
        <AdminAnalyticsTab
          orders={adminOrders}
          allProducts={allProducts}
          categories={categories}
          isAr={isAr}
          canManageOrders={hasPermission('manageOrders')}
          loading={loadingAdminData}
          formatPrice={formatPrice}
          getCategoryLabel={getCategoryLabel}
          productMatchesCategory={productMatchesCategory}
          onRefresh={loadAdminRecords}
          onOpenOrder={(orderId) => setSelectedOrderId(orderId)}
          onUpdateOrderStatus={handleAdminOrderStatusChange}
          onDeleteOrders={handleDeleteOrdersAdmin}
          statusLabels={t.statuses}
        />
      )}

      {/* TAB 2: PRODUCTS */}
      {tab === 'products' && (
        <div className="space-y-6">
          {!showProductForm && (
            <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                {isAr ? `كتالوج المنتجات (${allProducts.length})` : `Products Catalog (${allProducts.length})`}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {demoCount > 0
                  ? isAr
                    ? `يحتوي الكتالوج على ${demoCount} منتج تجريبي (10 لكل قسم) يمكنك حذفها بنقرة واحدة دون المساس بمنتجاتك.`
                    : `Catalog includes ${demoCount} demo products tagged as Demo so you can delete them without touching your own products.`
                  : isAr
                  ? 'لا توجد منتجات تجريبية مضافة حالياً. يمكنك إضافة 10 منتجات تجريبية في كل قسم للمعاينة أو حذفها في أي وقت.'
                  : 'No demo products currently in Firestore. You can seed 10 demo products per category anytime.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {missingDemoCount > 0 && (
                <button
                  type="button"
                  disabled={seedingDemo}
                  onClick={async () => {
                    setSeedingDemo(true);
                    try {
                      const targetCats = categories.length > 0 ? categories : LAUNCH_CATEGORIES;
                      const added = await seedMissingDepartmentProductsAdmin(
                        catalogSeeded ? allProducts : [],
                        targetCats
                      );
                      await refreshCatalog();
                      showToast(
                        added > 0
                          ? isAr
                            ? `تمت إضافة ${added} منتج تجريبي بنجاح (10 لكل قسم).`
                            : `Added ${added} demo products across categories.`
                          : isAr
                          ? 'جميع الأقسام تحتوي بالفعل على المنتجات التجريبية.'
                          : 'All categories already contain demo products.',
                        'success'
                      );
                    } catch (err) {
                      console.error('Manual demo seed failed:', err);
                      showToast(
                        isAr
                          ? 'تعذر إضافة المنتجات التجريبية. تأكد من صلاحيات الحساب وقواعد Firestore.'
                          : 'Failed to seed demo products. Check account permissions & Firestore rules.',
                        'error'
                      );
                    } finally {
                      setSeedingDemo(false);
                    }
                  }}
                  className="px-4 py-2.5 rounded-full bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border border-amber-200 dark:border-amber-500/30 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {seedingDemo
                      ? isAr
                        ? 'جاري إضافة التجريبية...'
                        : 'Seeding Demo...'
                      : isAr
                      ? `إضافة 10 منتجات تجريبية لكل قسم`
                      : `Add 10 Demo Products / Category`}
                  </span>
                </button>
              )}
              <button
                type="button"
                disabled={demoCount === 0}
                onClick={() => setConfirmDeleteDemo(true)}
                className="px-4 py-2.5 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-700 dark:text-red-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border border-red-200 dark:border-red-500/30 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {isAr
                    ? `حذف المنتجات التجريبية (${demoCount})`
                    : `Delete Demo Products (${demoCount})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowTypesManager((prev) => !prev)}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                  showTypesManager
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent'
                    : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>
                  {isAr
                    ? `أنواع المنتجات (${productTypesList.length})`
                    : `Product Types (${productTypesList.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={openNewProductForm}
                className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة منتج جديد' : 'Add Product'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', ar: `الكل (${allProducts.length})`, en: `All (${allProducts.length})` },
                {
                  id: 'store',
                  ar: 'منتجات المتجر',
                  en: 'Store Products',
                },
                {
                  id: 'demo',
                  ar: `تجريبية (${demoCount})`,
                  en: `Demo (${demoCount})`,
                },
                {
                  id: 'pending',
                  ar: `بانتظار الموافقة (${pendingMerchantReviewsCount})`,
                  en: `Pending Review (${pendingMerchantReviewsCount})`,
                },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setProductFilter(chip.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  productFilter === chip.id
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] font-bold'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {isAr ? chip.ar : chip.en}
              </button>
            ))}
          </div>

          {showTypesManager && (
            <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-lg text-[var(--text-primary)] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[var(--text-primary)]" />
                    <span>
                      {isAr ? 'إدارة أنواع المنتجات وإضافة نوع جديد' : 'Manage & Add Product Types'}
                    </span>
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {isAr
                      ? 'تحكم في أنواع المنتجات المتاحة، فعّلها أو عطّلها، وأضف أنواعاً مخصصة بالمقاسات والحقول المناسبة.'
                      : 'Add custom product types, configure preset options and spec fields, or enable/disable existing types.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingProductTypes}
                    onClick={handleResetProductTypes}
                    className="px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openNewProductTypeForm}
                    className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة نوع منتج' : 'Add Type'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTypesManager(false)}
                    className="p-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showTypeForm && (
                <form
                  onSubmit={handleSaveProductType}
                  className="bg-[var(--bg-secondary)] rounded-2xl p-4 sm:p-5 space-y-4 border border-[var(--border-color)]"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)]">
                      {editingTypeId
                        ? isAr
                          ? 'تعديل نوع المنتج'
                          : 'Edit Product Type'
                        : isAr
                        ? 'إضافة نوع منتج جديد'
                        : 'New Product Type'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setShowTypeForm(false);
                        setEditingTypeId(null);
                      }}
                      className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                        {isAr ? 'اسم النوع (بالعربي)' : 'Type Name (AR)'}
                      </label>
                      <input
                        type="text"
                        required
                        dir="rtl"
                        maxLength={60}
                        value={ptNameAr}
                        onChange={(e) => setPtNameAr(e.target.value)}
                        placeholder="مثال: عطور، كتب، قطع غيار"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                        {isAr ? 'اسم النوع (بالإنجليزية)' : 'Type Name (EN)'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={ptNameEn}
                        onChange={(e) => setPtNameEn(e.target.value)}
                        placeholder="e.g. Perfumes, Books, Auto Parts"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                        {isAr ? 'القالب الأساسي (للمتجر)' : 'Base Template'}
                      </label>
                      <select
                        value={ptBaseType}
                        disabled={Boolean(
                          editingTypeId &&
                            productTypesList.find((x) => x.id === editingTypeId)?.isBuiltIn
                        )}
                        onChange={(e) => setPtBaseType(e.target.value as ProductType)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm font-semibold disabled:opacity-60"
                      >
                        {(Object.keys(BASE_PRODUCT_TYPE_LABELS) as ProductType[]).map((bt) => (
                          <option key={bt} value={bt}>
                            {isAr ? BASE_PRODUCT_TYPE_LABELS[bt].ar : BASE_PRODUCT_TYPE_LABELS[bt].en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                        {isAr ? 'عنوان الخيار للعميل (عربي)' : 'Option Label (AR)'}
                      </label>
                      <input
                        type="text"
                        dir="rtl"
                        maxLength={40}
                        value={ptOptionLabelAr}
                        onChange={(e) => setPtOptionLabelAr(e.target.value)}
                        placeholder="مثال: السعة / المقاس / الوزن"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                        {isAr ? 'عنوان الخيار للعميل (إنجليزي)' : 'Option Label (EN)'}
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={ptOptionLabelEn}
                        onChange={(e) => setPtOptionLabelEn(e.target.value)}
                        placeholder="e.g. Bottle Size, Edition"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                        {isAr
                          ? 'الخيارات الافتراضية (مفصولة بفاصلة)'
                          : 'Preset Options (comma separated)'}
                      </label>
                      <input
                        type="text"
                        value={ptOptionPresetsText}
                        onChange={(e) => setPtOptionPresetsText(e.target.value)}
                        placeholder="50ml, 100ml, 200ml"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
                      {isAr
                        ? 'الحقول الإضافية الظاهرة عند إضافة منتج من هذا النوع:'
                        : 'Specification Fields Enabled for This Type:'}
                    </span>
                    <div className="flex flex-wrap gap-4 text-xs font-semibold text-[var(--text-primary)]">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(ptFields.material)}
                          onChange={(e) =>
                            setPtFields((prev) => ({ ...prev, material: e.target.checked }))
                          }
                          className="accent-[var(--brand-primary)]"
                        />
                        <span>{isAr ? 'الخامة / المادة' : 'Material'}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(ptFields.weightVolume)}
                          onChange={(e) =>
                            setPtFields((prev) => ({ ...prev, weightVolume: e.target.checked }))
                          }
                          className="accent-[var(--brand-primary)]"
                        />
                        <span>{isAr ? 'الوزن والحجم' : 'Weight & Volume'}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(ptFields.expiryDate)}
                          onChange={(e) =>
                            setPtFields((prev) => ({ ...prev, expiryDate: e.target.checked }))
                          }
                          className="accent-[var(--brand-primary)]"
                        />
                        <span>{isAr ? 'تاريخ الصلاحية' : 'Expiry Date'}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(ptFields.modelWarranty)}
                          onChange={(e) =>
                            setPtFields((prev) => ({ ...prev, modelWarranty: e.target.checked }))
                          }
                          className="accent-[var(--brand-primary)]"
                        />
                        <span>{isAr ? 'الموديل والضمان' : 'Model & Warranty'}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer ms-auto">
                        <input
                          type="checkbox"
                          checked={ptActive}
                          onChange={(e) => setPtActive(e.target.checked)}
                          className="accent-[#16A34A]"
                        />
                        <span>{isAr ? 'مفعّل' : 'Active'}</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingProductTypes}
                      className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {savingProductTypes
                        ? isAr
                          ? 'جاري الحفظ...'
                          : 'Saving...'
                        : editingTypeId
                        ? isAr
                          ? 'حفظ التعديلات'
                          : 'Save Type'
                        : isAr
                        ? 'إضافة النوع'
                        : 'Create Type'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {productTypesList.map((pt) => {
                  const isActive = pt.active !== false;
                  return (
                    <div
                      key={pt.id}
                      className={`rounded-2xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                        isActive
                          ? 'bg-[var(--bg-secondary)] border-[var(--border-color)]'
                          : 'bg-[var(--bg-secondary)] border-[var(--border-color)] opacity-65'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                              {isAr ? pt.nameAr : pt.nameEn}
                            </h4>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              {isAr ? pt.nameEn : pt.nameAr}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isActive
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {isActive
                                ? isAr
                                  ? 'مفعّل'
                                  : 'Active'
                                : isAr
                                ? 'معطّل'
                                : 'Disabled'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[var(--bg-card)] text-[10px] font-semibold text-[var(--text-secondary)] border border-[var(--border-color)]">
                              {pt.isBuiltIn
                                ? isAr
                                  ? 'أساسي'
                                  : 'Built-in'
                                : isAr
                                ? 'مخصص'
                                : 'Custom'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {(pt.optionPresets || []).slice(0, 6).map((opt) => (
                            <span
                              key={opt}
                              className="px-2 py-0.5 rounded-lg bg-[var(--bg-card)] text-[10px] font-semibold text-[var(--text-secondary)] border border-[var(--border-color)]"
                            >
                              {opt}
                            </span>
                          ))}
                          {(pt.optionPresets || []).length > 6 && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                              +{(pt.optionPresets || []).length - 6}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[10px] text-[var(--text-secondary)]">
                          {pt.fields?.material && (
                            <span>• {isAr ? 'الخامة' : 'Material'}</span>
                          )}
                          {pt.fields?.weightVolume && (
                            <span>• {isAr ? 'الوزن/الحجم' : 'Weight/Vol'}</span>
                          )}
                          {pt.fields?.expiryDate && (
                            <span>• {isAr ? 'الصلاحية' : 'Expiry'}</span>
                          )}
                          {pt.fields?.modelWarranty && (
                            <span>• {isAr ? 'الموديل/الضمان' : 'Model/Warranty'}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProductTypeForm(pt)}
                            className="text-xs font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تعديل' : 'Edit'}</span>
                          </button>
                          {!pt.isBuiltIn && (
                            <button
                              type="button"
                              disabled={savingProductTypes}
                              onClick={() => handleDeleteProductType(pt.id)}
                              className="text-xs font-semibold text-[var(--text-muted)] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isAr ? 'حذف' : 'Delete'}</span>
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={savingProductTypes}
                          onClick={() => handleToggleProductTypeActive(pt.id)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                            isActive
                              ? 'bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] border border-[var(--border-color)]'
                              : 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                          }`}
                        >
                          {isActive
                            ? isAr
                              ? 'تعطيل'
                              : 'Disable'
                            : isAr
                            ? 'تفعيل'
                            : 'Enable'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
            </>
          )}

          {showProductForm && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 bg-[var(--bg-card)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProductForm(false);
                      window.scrollTo(0, 0);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <BackIcon className="w-4 h-4" />
                    <span>{isAr ? 'رجوع للمنتجات' : 'Back to Products'}</span>
                  </button>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
                    {editingProductId
                      ? isAr
                        ? 'تعديل بيانات المنتج'
                        : 'Edit Product'
                      : isAr
                      ? 'إضافة منتج جديد'
                      : 'New Product'}
                  </h3>
                </div>
              </div>
              <form
                onSubmit={handleSaveProduct}
                className="bg-[var(--bg-secondary)] rounded-3xl p-5 sm:p-6 space-y-5 border border-[var(--border-color)]"
              >

              {/* Step 1: Select Department / Category First */}
              <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr
                      ? '1. اختر القسم أولاً (تتغير الحقول تلقائياً حسب القسم)'
                      : '1. Select Category First (Fields adapt automatically)'}
                  </span>
                  {selectedCatObjForProduct && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[11px] font-semibold text-[var(--text-secondary)]">
                      {isAr
                        ? `${activeProductCategoryFields.length} حقول خاصة بالقسم`
                        : `${activeProductCategoryFields.length} category fields`}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'القسم الرئيسي *' : 'Category *'}
                    </label>
                    <select
                      value={pCategoryId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPCategoryId(val);
                        const cat = categories.find((c) => c.id === val);
                        if (!editingProductId) {
                          applyCategoryDefaultsForNewProduct(cat);
                        } else if (cat?.productType) {
                          const matchedType = activeProductTypes.find(
                            (pt) => pt.id === cat.productType || pt.baseType === cat.productType
                          );
                          if (matchedType) setPProductTypeId(matchedType.id);
                          setPSubcategory(cat.subcategories?.[0] || '');
                        }
                      }}
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] text-sm font-bold text-[var(--text-primary)] border border-[var(--border-color)]"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {isAr ? cat.nameAr : cat.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'القسم الفرعي (اختياري)' : 'Subcategory (Optional)'}
                    </label>
                    <input
                      type="text"
                      list="safqa-subcat-list"
                      value={pSubcategory}
                      onChange={(e) => setPSubcategory(e.target.value)}
                      placeholder={isAr ? 'اختر أو اكتب قسماً فرعياً' : 'Select or type subcategory'}
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                    />
                    <datalist id="safqa-subcat-list">
                      {(selectedCatObjForProduct?.subcategories || []).map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'رمز المنتج SKU (اختياري)' : 'Product SKU (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={pSku}
                      onChange={(e) => setPSku(e.target.value)}
                      placeholder="SAF-001"
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Common Product Fields */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-[var(--text-primary)] block">
                  {isAr ? '2. البيانات الأساسية للمنتج' : '2. Common Product Details'}
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder={isAr ? 'اسم المنتج *' : 'Product Name *'}
                    className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                  />
                  <input
                    type="text"
                    value={pSubtitle}
                    onChange={(e) => setPSubtitle(e.target.value)}
                    placeholder={isAr ? 'وصف مختصر / سطر تعريفي (اختياري)' : 'Short Subtitle (Optional)'}
                    className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'السعر الحالي *' : 'Price *'}
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={pPrice}
                      onChange={(e) => setPPrice(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'السعر قبل الخصم' : 'Compare-At / Discount'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pComparePrice}
                      onChange={(e) => setPComparePrice(e.target.value)}
                      placeholder="0"
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'الكمية المتاحة *' : 'Available Stock *'}
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={pStock}
                      onChange={(e) => setPStock(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'حالة النشر' : 'Status'}
                    </label>
                    <select
                      value={pStatus}
                      onChange={(e) => setPStatus(e.target.value as 'published' | 'draft')}
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm font-semibold"
                    >
                      <option value="published">{isAr ? 'منشور' : 'Published'}</option>
                      <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                      {isAr ? 'حالة التوفر' : 'Availability'}
                    </label>
                    <select
                      value={pAvailability}
                      onChange={(e) =>
                        setPAvailability(
                          e.target.value as 'in_stock' | 'out_of_stock' | 'preorder'
                        )
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm font-semibold"
                    >
                      <option value="in_stock">{isAr ? 'متوفر' : 'In Stock'}</option>
                      <option value="preorder">{isAr ? 'حجز مسبق' : 'Pre-order'}</option>
                      <option value="out_of_stock">{isAr ? 'غير متوفر' : 'Out of Stock'}</option>
                    </select>
                  </div>
                </div>

                <textarea
                  rows={3}
                  required
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  placeholder={
                    isAr ? 'الوصف الكامل للمنتج *' : 'Detailed product description *'
                  }
                  className="w-full px-4 py-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
              </div>

              {/* Step 3: Category-Specific Fields ONLY */}
              {activeProductCategoryFields.length > 0 && (
                <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {isAr
                        ? `3. حقول قسم «${selectedCatObjForProduct?.nameAr || ''}»`
                        : `3. Fields for "${selectedCatObjForProduct?.nameEn || 'Category'}"`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedCatObjForProduct) {
                          setShowProductForm(false);
                          setTab('categories');
                          openEditCategoryForm(selectedCatObjForProduct);
                        }
                      }}
                      className="text-[11px] font-semibold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 cursor-pointer"
                    >
                      {isAr ? 'تعديل حقول هذا القسم' : 'Edit category fields'}
                    </button>
                  </div>

                  {/* Scalar / Select / Date / Brand Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeProductCategoryFields
                      .filter((f) => f.type !== 'sizes' && f.type !== 'colors')
                      .map((field) => {
                        const fieldLabel = isAr ? field.labelAr : field.labelEn;
                        if (field.type === 'brand' || field.id === 'brand') {
                          return (
                            <div key={field.id}>
                              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                {fieldLabel}
                                {field.required ? ' *' : ''}
                              </label>
                              <input
                                type="text"
                                required={Boolean(field.required)}
                                value={pBrand}
                                onChange={(e) => setPBrand(e.target.value)}
                                placeholder={
                                  isAr
                                    ? field.placeholderAr || fieldLabel
                                    : field.placeholderEn || fieldLabel
                                }
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm"
                              />
                            </div>
                          );
                        }

                        if (field.type === 'select') {
                          const opts = field.options || [];
                          const currentVal = pDynamicAttrs[field.id] || '';
                          return (
                            <div key={field.id}>
                              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                {fieldLabel}
                                {field.required ? ' *' : ''}
                              </label>
                              <select
                                value={opts.includes(currentVal) ? currentVal : currentVal ? '__custom' : ''}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  if (v !== '__custom') {
                                    setPDynamicAttrs((prev) => ({ ...prev, [field.id]: v }));
                                  }
                                }}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold"
                              >
                                <option value="">
                                  {isAr ? `اختر ${fieldLabel}...` : `Select ${fieldLabel}...`}
                                </option>
                                {opts.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                                {currentVal && !opts.includes(currentVal) && (
                                  <option value="__custom">{currentVal}</option>
                                )}
                              </select>
                            </div>
                          );
                        }

                        return (
                          <div key={field.id}>
                            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                              {fieldLabel}
                              {field.required ? ' *' : ''}
                            </label>
                            <input
                              type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                              required={Boolean(field.required)}
                              value={pDynamicAttrs[field.id] || ''}
                              onChange={(e) =>
                                setPDynamicAttrs((prev) => ({
                                  ...prev,
                                  [field.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                isAr
                                  ? field.placeholderAr || fieldLabel
                                  : field.placeholderEn || fieldLabel
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm"
                            />
                          </div>
                        );
                      })}
                  </div>

                  {/* Sizes Field (Only shown when category schema includes a sizes field) */}
                  {activeProductCategoryFields
                    .filter((f) => f.type === 'sizes' || f.id === 'sizes')
                    .map((sizesField) => {
                      const presets = sizesField.options || [];
                      return (
                        <div key={sizesField.id} className="space-y-2 pt-1 border-t border-[var(--border-color)]">
                          <span className="text-xs font-semibold text-[var(--text-secondary)] block">
                            {isAr ? sizesField.labelAr : sizesField.labelEn}
                            {sizesField.required ? ' *' : ''}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {Array.from(new Set([...presets, ...pSizes])).map((sz) => {
                              const selected = pSizes.includes(sz);
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() =>
                                    setPSizes((prev) =>
                                      selected ? prev.filter((x) => x !== sz) : [...prev, sz]
                                    )
                                  }
                                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                                    selected
                                      ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                                  }`}
                                >
                                  {sz}
                                </button>
                              );
                            })}
                            <div className="inline-flex items-center gap-1.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] px-2.5 py-1 rounded-xl">
                              <input
                                type="text"
                                value={customOptionInput}
                                onChange={(e) => setCustomOptionInput(e.target.value)}
                                placeholder={isAr ? 'مقاس مخصص' : 'Custom size'}
                                className="text-xs w-24 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!customOptionInput.trim()) return;
                                  setPSizes((prev) =>
                                    Array.from(new Set([...prev, customOptionInput.trim()]))
                                  );
                                  setCustomOptionInput('');
                                }}
                                className="text-xs font-extrabold text-[var(--text-primary)] cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {/* Colors Field (Only shown when category schema includes a colors field) */}
                  {activeProductCategoryFields
                    .filter((f) => f.type === 'colors' || f.id === 'colors')
                    .map((colorsField) => (
                      <div key={colorsField.id} className="space-y-2 pt-1 border-t border-[var(--border-color)]">
                        <span className="text-xs font-semibold text-[var(--text-secondary)] block">
                          {isAr ? colorsField.labelAr : colorsField.labelEn}
                          {colorsField.required ? ' *' : ''}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {pColors.map((col, idx) => (
                            <span
                              key={`${col.name}-${idx}`}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs font-semibold"
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-black/10 dark:border-white/20"
                                style={{ backgroundColor: col.hex }}
                              />
                              <span>{col.name}</span>
                              <button
                                type="button"
                                onClick={() => setPColors((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))}

                          <div className="inline-flex items-center gap-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] px-2.5 py-1 rounded-xl">
                            <input
                              type="color"
                              value={newColorHex}
                              onChange={(e) => setNewColorHex(e.target.value)}
                              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                            />
                            <input
                              type="text"
                              value={newColorName}
                              onChange={(e) => setNewColorName(e.target.value)}
                              placeholder={isAr ? 'اسم اللون' : 'Color name'}
                              className="text-xs w-24 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!newColorName.trim()) return;
                                setPColors((prev) => [
                                  ...prev,
                                  { name: newColorName.trim(), hex: newColorHex },
                                ]);
                                setNewColorName('');
                              }}
                              className="text-xs font-extrabold text-[var(--text-primary)] cursor-pointer"
                            >
                              {isAr ? '+ إضافة' : '+ Add'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Images */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isAr
                      ? `صور المنتج (${pImages.length}/8)`
                      : `Product Images (${pImages.length}/8)`}
                  </span>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadPct !== null
                        ? `${isAr ? 'جاري الرفع' : 'Uploading'} ${uploadPct}%`
                        : isAr
                        ? 'رفع صورة من جهازك'
                        : 'Upload Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProductFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-3">
                  {pImages.map((img, idx) => (
                    <div
                      key={`${img}-${idx}`}
                      className="relative w-20 h-16 rounded-xl bg-[var(--bg-card)] overflow-hidden border border-[var(--border-color)]"
                    >
                      <SneakerImage src={img} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 end-1 w-5 h-5 rounded-full bg-black/70 text-white text-xs flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  <select
                    onChange={(e) => {
                      if (e.target.value && pImages.length < 8) {
                        setPImages((prev) => [...prev, e.target.value]);
                      }
                      e.target.value = '';
                    }}
                    defaultValue=""
                    className="px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-medium"
                  >
                    <option value="">
                      {isAr ? '+ اختر من مكتبة استوديو صفقة' : '+ Add from Safqah Studio Library'}
                    </option>
                    {STUDIO_SNEAKER_IMAGES.map((item) => (
                      <option key={item.url} value={item.url}>
                        {item.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
                    <input
                      type="text"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder={isAr ? 'أو الصق رابط الصورة...' : 'Or paste image URL...'}
                      className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (imageUrlInput.trim() && pImages.length < 8) {
                          setPImages((prev) => [...prev, imageUrlInput.trim()]);
                          setImageUrlInput('');
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Optional Product YouTube Video URL */}
              {(() => {
                const ytPreview = pYoutubeUrl.trim()
                  ? parseYouTubeUrl(pYoutubeUrl.trim())
                  : null;
                return (
                  <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="admin-product-youtube-url"
                        className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 text-[#FEB401] fill-[#FEB401]" />
                        <span>
                          {isAr
                            ? 'رابط فيديو يوتيوب للمنتج'
                            : 'Product YouTube Video URL'}
                        </span>
                      </label>
                      {pYoutubeUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setPYoutubeUrl('');
                            setPYoutubeError('');
                          }}
                          className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          {isAr ? 'إزالة الفيديو' : 'Remove video'}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 space-y-1">
                        <input
                          ref={adminYoutubeInputRef}
                          id="admin-product-youtube-url"
                          name="youtube_url"
                          type="url"
                          dir="ltr"
                          value={pYoutubeUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPYoutubeUrl(val);
                            if (!val.trim() || parseYouTubeUrl(val).valid) {
                              setPYoutubeError('');
                            }
                          }}
                          onBlur={() => {
                            if (pYoutubeUrl.trim() && !parseYouTubeUrl(pYoutubeUrl).valid) {
                              setPYoutubeError(
                                isAr
                                  ? 'الرابط غير صحيح، تأكد إنه رابط يوتيوب'
                                  : 'Invalid URL, please make sure it is a YouTube link'
                              );
                            }
                          }}
                          placeholder="https://www.youtube.com/watch?v=... أو https://youtu.be/..."
                          aria-invalid={Boolean(pYoutubeError)}
                          className={`w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs font-mono transition-colors ${
                            pYoutubeError
                              ? 'border-red-500 ring-1 ring-red-500/30'
                              : 'border-[var(--border-color)]'
                          }`}
                        />
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {isAr
                            ? 'اختياري - لو أضفته هيظهر زر فيديو في صفحة المنتج'
                            : 'Optional - if added, a video button will appear on the product page'}
                        </p>
                        {pYoutubeError && (
                          <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                            {pYoutubeError}
                          </p>
                        )}
                      </div>

                      {ytPreview?.valid && ytPreview.videoId && (
                        <div className="flex items-center gap-2.5 shrink-0 rounded-xl bg-[var(--bg-card)] border border-[#FEB401]/50 p-1.5 pe-3">
                          <div className="relative w-20 h-14 rounded-lg overflow-hidden bg-black shrink-0">
                            <img
                              src={ytPreview.thumbnailUrl}
                              alt="YouTube preview"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <span className="w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center">
                                <Play className="w-3 h-3 fill-current ms-0.5" />
                              </span>
                            </span>
                          </div>
                          <div className="space-y-0.5 text-start">
                            <span className="inline-block px-1.5 py-0.5 rounded bg-[#FEB401]/20 text-[#9a6a00] dark:text-[#FEB401] text-[10px] font-bold">
                              {isAr ? 'معاينة الفيديو' : 'Video ready'}
                            </span>
                            <p dir="ltr" className="text-[11px] font-mono text-[var(--text-secondary)]">
                              {ytPreview.videoId}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* SEO Metadata & Sort */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
                <input
                  type="text"
                  value={pSeoTitle}
                  onChange={(e) => setPSeoTitle(e.target.value)}
                  placeholder={isAr ? 'عنوان SEO (اختياري)' : 'SEO Title (Optional)'}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
                <input
                  type="text"
                  value={pSeoDescription}
                  onChange={(e) => setPSeoDescription(e.target.value)}
                  placeholder={isAr ? 'وصف SEO (اختياري)' : 'SEO Description (Optional)'}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs md:col-span-2"
                />
                <input
                  type="number"
                  min={0}
                  value={pSortOrder}
                  onChange={(e) => setPSortOrder(e.target.value)}
                  placeholder={isAr ? 'ترتيب الظهور' : 'Sort Order'}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs tabular-nums"
                />
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-5 text-xs font-semibold text-[var(--text-primary)]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pFeatured}
                    onChange={(e) => setPFeatured(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'منتج مميز' : 'Featured'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pBestSeller}
                    onChange={(e) => setPBestSeller(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'الأكثر مبيعاً' : 'Best Seller'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pActive}
                    onChange={(e) => setPActive(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'مفعّل في المتجر' : 'Active on Storefront'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingProduct
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : editingProductId
                  ? isAr
                    ? 'تحديث المنتج'
                    : 'Update Product'
                  : isAr
                  ? 'حفظ وإضافة المنتج'
                  : 'Create Product'}
              </button>
            </form>
            </div>
          )}

          {/* Product Grid */}
          {!showProductForm && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allProducts
              .filter((prod) => {
                if (productFilter === 'demo') return Boolean(prod.isDemo);
                if (productFilter === 'store') {
                  return !prod.isDemo && (!prod.merchantId || prod.merchantId === 'store');
                }
                if (productFilter === 'pending') {
                  return (
                    prod.merchantId &&
                    prod.merchantId !== 'store' &&
                    (prod.approvalStatus === 'pending' || prod.hasPendingEdit)
                  );
                }
                return true;
              })
              .map((prod) => (
                <div
                  key={prod.id}
                  className="bg-[var(--bg-card)] rounded-3xl p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none flex gap-4 items-center"
                >
                  <div className="w-20 h-16 rounded-2xl bg-[var(--bg-secondary)] overflow-hidden shrink-0">
                    <SneakerImage
                      src={prod.images[0] || ''}
                      alt={prod.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                        {prod.name}
                      </h3>
                      {prod.isDemo && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          {isAr ? 'تجريبي' : 'Demo'}
                        </span>
                      )}
                      {prod.merchantId && prod.merchantId !== 'store' && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                          {prod.merchantName || (isAr ? 'تاجر' : 'Merchant')}
                        </span>
                      )}
                      {prod.approvalStatus === 'pending' && (
                        <span className="px-1.5 py-0.5 rounded bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 text-[10px] font-bold">
                          {isAr ? 'بانتظار الموافقة' : 'Pending'}
                        </span>
                      )}
                      {prod.approvalStatus === 'rejected' && (
                        <span className="px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 text-[10px] font-bold">
                          {isAr ? 'مرفوض' : 'Rejected'}
                        </span>
                      )}
                      {prod.hasPendingEdit && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                          {isAr ? 'تعديل معلق' : 'Pending Edit'}
                        </span>
                      )}
                      {prod.status === 'draft' && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] text-[10px] font-semibold text-[var(--text-secondary)]">
                          {isAr ? 'مسودة' : 'Draft'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] tabular-nums truncate mt-0.5">
                      {getCategoryLabel(prod.categoryId || prod.category)} · {formatPrice(prod.price)} ·{' '}
                      {isAr ? 'المخزون:' : 'Stock:'} {prod.stock}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <button
                        type="button"
                        onClick={() => openEditProductForm(prod)}
                        className="text-xs font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تعديل' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteProductTarget(prod)}
                        className="text-xs font-semibold text-[var(--text-muted)] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حذف' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
          )}
        </div>
      )}

      {/* TAB 3: DYNAMIC CATEGORIES */}
      {tab === 'categories' && (
        <div className="space-y-6">
          {!showCatForm && (
            <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
              {isAr ? 'إدارة الأقسام وزر «أقسام صفقة»' : 'Dynamic Categories & Button Settings'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('category_design')}
                className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'تصميم الأقسام والزر' : 'Category & Button Design'}</span>
              </button>
              <button
                type="button"
                disabled={seedingTaxonomy}
                onClick={async () => {
                  setSeedingTaxonomy(true);
                  try {
                    await seedCategoriesAndCountriesAdmin();
                    await refreshCatalog();
                    showToast(
                      isAr
                        ? 'تمت تهيئة الأقسام والدول الافتراضية.'
                        : 'Default categories & countries seeded.',
                      'success'
                    );
                  } finally {
                    setSeedingTaxonomy(false);
                  }
                }}
                className="px-4 py-2 rounded-full border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer disabled:opacity-50"
              >
                {seedingTaxonomy
                  ? t.auth.pleaseWait
                  : isAr
                  ? 'تهيئة الأقسام الافتراضية'
                  : 'Seed Default Categories'}
              </button>
              <button
                type="button"
                onClick={openNewCategoryForm}
                className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة قسم جديد' : 'Add Category'}</span>
              </button>
            </div>
          </div>

          {hasPermission('manageWebsiteSettings') && (
            <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
                    <Palette className="w-4 h-4 text-[var(--text-primary)]" />
                    <span>
                      {isAr
                        ? 'تخصيص زر الأقسام واسمه وشكله'
                        : 'Customize Categories Button Name & Style'}
                    </span>
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {isAr
                      ? 'غيّر اسم الزر ولونه وشكله كما يظهر للعملاء في المتجر.'
                      : 'Edit the button label, color, and style displayed in the storefront.'}
                  </p>
                </div>

                <div className="flex items-center gap-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] px-4 py-2.5 rounded-2xl">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {isAr ? 'معاينة:' : 'Preview:'}
                  </span>
                  <SafqaCategoriesButton
                    variant="preview"
                    previewOverride={{
                      labelEn: categoriesBtnLabelEn,
                      labelAr: categoriesBtnLabelAr,
                      color: categoriesBtnColor,
                      style: categoriesBtnStyle,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'اسم الزر (عربي)' : 'Button Name (AR)'}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={60}
                    value={categoriesBtnLabelAr}
                    onChange={(e) => setCategoriesBtnLabelAr(e.target.value)}
                    placeholder="أقسام صفقة"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'اسم الزر (إنجليزي)' : 'Button Name (EN)'}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={categoriesBtnLabelEn}
                    onChange={(e) => setCategoriesBtnLabelEn(e.target.value)}
                    placeholder="Safqah Categories"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'نمط الزر' : 'Button Style'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] p-1 rounded-xl">
                    {(
                      [
                        { id: 'accent', ar: 'ملوّن', en: 'Filled' },
                        { id: 'dark', ar: 'داكن', en: 'Dark' },
                        { id: 'soft', ar: 'ناعم', en: 'Soft' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategoriesBtnStyle(opt.id)}
                        className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          categoriesBtnStyle === opt.id
                            ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs dark:shadow-none'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isAr ? opt.ar : opt.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'لون الزر' : 'Button Color'}
                  </label>
                  <div className="flex items-center justify-between gap-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] px-3 py-2 rounded-xl">
                    <div className="flex items-center gap-1.5">
                      {['#FEB401', '#121211', '#2563EB', '#059669', '#D97706', '#7C3AED'].map(
                        (sw) => (
                          <button
                            key={sw}
                            type="button"
                            onClick={() => setCategoriesBtnColor(sw)}
                            aria-label={`Color ${sw}`}
                            style={{ backgroundColor: sw }}
                            className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                              categoriesBtnColor.toLowerCase() === sw.toLowerCase()
                                ? 'ring-2 ring-offset-2 ring-[var(--border-strong)] scale-110'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                          />
                        )
                      )}
                    </div>
                    <input
                      type="color"
                      value={categoriesBtnColor}
                      onChange={(e) => setCategoriesBtnColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent shrink-0"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCategoriesBtnLabelAr('أقسام صفقة');
                    setCategoriesBtnLabelEn('Safqah Categories');
                    setCategoriesBtnColor(DEFAULT_PRIMARY_COLOR);
                    setCategoriesBtnStyle('accent');
                  }}
                  className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  {isAr ? 'استعادة الافتراضي' : 'Reset Default'}
                </button>
                <button
                  type="button"
                  disabled={savingCatBtn}
                  onClick={async () => {
                    setSavingCatBtn(true);
                    try {
                      await updateStoreConfigAdmin({
                        shippingFee: storeConfig.shippingFee,
                        freeShippingThreshold: storeConfig.freeShippingThreshold,
                        seeded: catalogSeeded,
                        demoSeeded: storeConfig.demoSeeded,
                        brandNameEn: storeConfig.brandNameEn || 'Safqah',
                        brandNameAr: storeConfig.brandNameAr || 'صفقة',
                        browserTitleEn: storeConfig.browserTitleEn || 'صفقة | Safqah',
                        browserTitleAr: storeConfig.browserTitleAr || 'صفقة | Safqah',
                        defaultPageTitleEn: storeConfig.defaultPageTitleEn || 'Shop Smart Deals',
                        defaultPageTitleAr: storeConfig.defaultPageTitleAr || 'تسوق أفضل العروض',
                        siteDescriptionEn: storeConfig.siteDescriptionEn || '',
                        siteDescriptionAr: storeConfig.siteDescriptionAr || '',
                        logoUrl: storeConfig.logoUrl || '',
                        darkLogoUrl: storeConfig.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL,
                        faviconUrl: storeConfig.faviconUrl || '',
                        primaryColor: storeConfig.primaryColor || DEFAULT_PRIMARY_COLOR,
                        contactEmail: storeConfig.contactEmail || '',
                        contactPhone: storeConfig.contactPhone || '',
                        contactAddress: storeConfig.contactAddress || '',
                        socialLinks: storeConfig.socialLinks || {},
                        homeSections:
                          storeConfig.homeSections && storeConfig.homeSections.length > 0
                            ? storeConfig.homeSections
                            : DEFAULT_HOME_SECTIONS,
                        defaultCountryCode: storeConfig.defaultCountryCode || 'EG',
                        arabicFontName: storeConfig.arabicFontName || 'Cairo',
                        arabicFontUrl: storeConfig.arabicFontUrl || '',
                        englishFontName: storeConfig.englishFontName || 'Outfit',
                        englishFontUrl: storeConfig.englishFontUrl || '',
                        categoriesBtnLabelEn: categoriesBtnLabelEn.trim() || 'Safqah Categories',
                        categoriesBtnLabelAr: categoriesBtnLabelAr.trim() || 'أقسام صفقة',
                        categoriesBtnColor: categoriesBtnColor.trim() || DEFAULT_PRIMARY_COLOR,
                        categoriesBtnStyle,
                        defaultLanguage: storeConfig.defaultLanguage || 'en',
                        allowLanguageSwitch: storeConfig.allowLanguageSwitch !== false,
                        productTypes: productTypesList,
                        defaultProductView,
                        gridColsMobile,
                        gridColsDesktop,
                        paymentMethods: storeConfig.paymentMethods || DEFAULT_PAYMENT_METHODS,
                        merchantCommissionPercent: storeConfig.merchantCommissionPercent ?? 10,
                      });
                      await refreshCatalog();
                      showToast(
                        isAr
                          ? 'تم حفظ اسم وشكل زر الأقسام بنجاح.'
                          : 'Categories button settings saved!',
                        'success'
                      );
                    } catch {
                      showToast(
                        isAr ? 'فشل حفظ إعدادات الزر.' : 'Failed to save button settings.',
                        'error'
                      );
                    } finally {
                      setSavingCatBtn(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingCatBtn
                    ? t.auth.pleaseWait
                    : isAr
                    ? 'حفظ إعدادات الزر'
                    : 'Save Button Settings'}
                </button>
              </div>
            </div>
          )}
            </>
          )}

          {showCatForm && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 bg-[var(--bg-card)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCatForm(false);
                      window.scrollTo(0, 0);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <BackIcon className="w-4 h-4" />
                    <span>{isAr ? 'رجوع للأقسام' : 'Back to Categories'}</span>
                  </button>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
                    {editingCatId
                      ? isAr
                        ? 'تعديل القسم'
                        : 'Edit Category'
                      : isAr
                      ? 'قسم جديد'
                      : 'New Category'}
                  </h3>
                </div>
              </div>
              <form
                onSubmit={handleSaveCategory}
                className="bg-[var(--bg-secondary)] rounded-3xl p-5 sm:p-6 space-y-5 border border-[var(--border-color)]"
              >

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={cNameEn}
                  onChange={(e) => setCNameEn(e.target.value)}
                  placeholder={isAr ? 'اسم القسم (إنجليزي)' : 'Category Name (EN)'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={cNameAr}
                  onChange={(e) => setCNameAr(e.target.value)}
                  placeholder={isAr ? 'اسم القسم (عربي)' : 'Category Name (AR)'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
                <select
                  value={cProdType}
                  onChange={(e) => {
                    const nextType = e.target.value as ProductType;
                    setCProdType(nextType);
                    if (!editingCatId) {
                      setCFieldSchema(getDefaultFieldsForProductType(nextType));
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm font-semibold"
                >
                  {(Object.keys(BASE_PRODUCT_TYPE_LABELS) as ProductType[]).map((bt) => {
                    const builtInDef = productTypesList.find((pt) => pt.id === bt);
                    return (
                      <option key={bt} value={bt}>
                        {isAr
                          ? builtInDef?.nameAr || BASE_PRODUCT_TYPE_LABELS[bt].ar
                          : builtInDef?.nameEn || BASE_PRODUCT_TYPE_LABELS[bt].en}
                      </option>
                    );
                  })}
                </select>
                <div className="flex items-center gap-2 bg-[var(--bg-input)] border border-[var(--border-color)] px-3 py-2 rounded-xl">
                  <input
                    type="color"
                    value={cAccent}
                    onChange={(e) => setCAccent(e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <span className="text-xs font-mono text-[var(--text-secondary)]">{cAccent}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={cDescEn}
                  onChange={(e) => setCDescEn(e.target.value)}
                  placeholder={isAr ? 'وصف مختصر (إنجليزي)' : 'Short Description (EN)'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
                <input
                  type="text"
                  dir="rtl"
                  value={cDescAr}
                  onChange={(e) => setCDescAr(e.target.value)}
                  placeholder={isAr ? 'وصف مختصر (عربي)' : 'Short Description (AR)'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={cSubcategoriesText}
                  onChange={(e) => setCSubcategoriesText(e.target.value)}
                  placeholder={
                    isAr
                      ? 'الأقسام الفرعية (مفصولة بفاصلة)'
                      : 'Subcategories (comma-separated)'
                  }
                  className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={cSortOrder}
                  onChange={(e) => setCSortOrder(e.target.value)}
                  placeholder={isAr ? 'ترتيب العرض' : 'Sort Order'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm tabular-nums"
                />
              </div>

              {/* Per-Subcategory Icon Controls (shown icon-only inside category page) */}
              {(() => {
                const parsedSubs = cSubcategoriesText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                if (parsedSubs.length === 0) return null;
                const rows = [
                  {
                    key: SUBCATEGORY_ALL_ICON_KEY,
                    label: isAr ? 'الكل (زر الكل)' : 'All (All button)',
                  },
                  ...parsedSubs.map((s) => ({ key: s, label: s })),
                ];

                return (
                  <div className="bg-[var(--bg-card)] rounded-2xl p-4 sm:p-5 border border-[var(--border-color)] space-y-3">
                    <div>
                      <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                        {isAr
                          ? 'أيقونات الأقسام الفرعية'
                          : 'Subcategory Icons'}
                      </h4>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {isAr
                          ? 'اختر أيقونة جاهزة أو ارفع صورة مخصصة لكل قسم فرعي.'
                          : 'Pick a built-in icon or upload a custom image for each subcategory.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {rows.map(({ key, label }) => {
                        const cfg = cSubcategoryIcons[key] || {};
                        const selectedIconName =
                          cfg.iconName ||
                          inferSubcategoryIconName(
                            key === SUBCATEGORY_ALL_ICON_KEY ? 'all' : key
                          );
                        const isUploadingThis = uploadingSubIconKey === key;

                        return (
                          <div
                            key={key}
                            className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center gap-2.5"
                          >
                            <div className="w-10 h-10 rounded-xl shrink-0 overflow-hidden bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-primary)]">
                              <CategoryIconBox
                                iconUrl={cfg.iconUrl}
                                iconName={selectedIconName}
                                alt=""
                                boxClassName="w-full h-full flex items-center justify-center overflow-hidden"
                                imgClassName="w-full h-full object-cover"
                                fallbackClassName="w-5 h-5"
                              />
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                                {label}
                              </p>
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={selectedIconName}
                                  onChange={(e) => {
                                    const nextName = e.target.value;
                                    setCSubcategoryIcons((prev) => ({
                                      ...prev,
                                      [key]: {
                                        ...prev[key],
                                        iconName: nextName,
                                      },
                                    }));
                                  }}
                                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-primary)]"
                                >
                                  {CATEGORY_ICON_OPTIONS.map((opt) => (
                                    <option key={opt.name} value={opt.name}>
                                      {isAr ? opt.labelAr : opt.labelEn}
                                    </option>
                                  ))}
                                </select>

                                <label className="px-2.5 py-1 rounded-lg bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-[11px] font-bold cursor-pointer shrink-0 inline-flex items-center gap-1">
                                  <Upload className="w-3 h-3" />
                                  <span>
                                    {isUploadingThis
                                      ? isAr
                                        ? '...'
                                        : '...'
                                      : isAr
                                      ? 'صورة'
                                      : 'Image'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    disabled={isUploadingThis}
                                    className="hidden"
                                    onChange={(e) =>
                                      void handleUploadSubcategoryIconFile(e, key)
                                    }
                                  />
                                </label>

                                {cfg.iconUrl && (
                                  <button
                                    type="button"
                                    aria-label={
                                      isAr ? 'حذف الصورة' : 'Remove custom image'
                                    }
                                    onClick={() => {
                                      setCSubcategoryIcons((prev) => ({
                                        ...prev,
                                        [key]: {
                                          ...prev[key],
                                          iconUrl: '',
                                        },
                                      }));
                                    }}
                                    className="w-6 h-6 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-red-500 flex items-center justify-center shrink-0 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Per-Category Dynamic Fields Builder */}
              <div className="bg-[var(--bg-card)] rounded-2xl p-4 sm:p-5 border border-[var(--border-color)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                      {isAr
                        ? 'حقول منتجات هذا القسم (إضافة / حذف / تخصيص)'
                        : 'Category Product Fields (Add / Remove / Customize)'}
                    </h4>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {isAr
                        ? 'هذه الحقول فقط هي التي ستظهر عند إضافة منتج أو عرضه داخل هذا القسم (بالإضافة للاسم والسعر والخصم والصور والوصف والكمية).'
                        : 'Only these fields will appear when creating or viewing products in this category (plus Name, Price, Discount, Images, Description, Stock).'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCFieldSchema(getDefaultFieldsForProductType(cProdType))}
                    className="px-3 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
                  >
                    {isAr ? 'تطبيق الحقول الافتراضية للنوع' : 'Load Type Preset'}
                  </button>
                </div>

                {/* Active Fields List */}
                {cFieldSchema.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-secondary)] rounded-xl p-3">
                    {isAr
                      ? 'لا توجد حقول إضافية حالياً — ستظهر الحقول الأساسية فقط (الاسم، السعر، الخصم، الصور، الوصف، الكمية).'
                      : 'No extra fields configured — only common fields (Name, Price, Discount, Images, Description, Stock) will appear.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {cFieldSchema.map((field, idx) => (
                      <div
                        key={field.id}
                        className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-xs text-[var(--text-primary)]">
                              {isAr ? field.labelAr : field.labelEn}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-card)] text-[10px] font-semibold text-[var(--text-secondary)] border border-[var(--border-color)]">
                              {field.type}
                            </span>
                            {field.required && (
                              <span className="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-500/15 text-[10px] font-bold text-red-700 dark:text-red-300">
                                {isAr ? 'إلزامي' : 'Required'}
                              </span>
                            )}
                          </div>
                          {(field.type === 'sizes' || field.type === 'select') && (
                            <input
                              type="text"
                              value={(field.options || []).join(', ')}
                              onChange={(e) => {
                                const opts = e.target.value
                                  .split(/[,،]/)
                                  .map((s) => s.trim())
                                  .filter(Boolean);
                                setCFieldSchema((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, options: opts } : f))
                                );
                              }}
                              placeholder={
                                isAr
                                  ? 'الخيارات مفصولة بفاصلة...'
                                  : 'Comma-separated options...'
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                            />
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(field.required)}
                              onChange={(e) =>
                                setCFieldSchema((prev) =>
                                  prev.map((f, i) =>
                                    i === idx ? { ...f, required: e.target.checked } : f
                                  )
                                )
                              }
                              className="accent-[var(--brand-primary)]"
                            />
                            <span>{isAr ? 'إلزامي' : 'Required'}</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setCFieldSchema((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Remove ${field.labelEn}`}
                            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick Add Suggested Fields */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
                    {isAr ? 'إضافة سريعة من الحقول الجاهزة:' : 'Quick-add standard field:'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {FIELD_LIBRARY_SUGGESTIONS.filter(
                      (sug) => !cFieldSchema.some((f) => f.id === sug.id)
                    ).map((sug) => (
                      <button
                        key={sug.id}
                        type="button"
                        onClick={() => setCFieldSchema((prev) => [...prev, { ...sug }])}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--btn-ink-bg)] hover:text-[var(--btn-ink-text)] text-[11px] font-semibold text-[var(--text-secondary)] transition-colors cursor-pointer"
                      >
                        + {isAr ? sug.labelAr : sug.labelEn}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add Custom Field */}
                <div className="pt-2 border-t border-[var(--border-color)] space-y-2">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
                    {isAr ? 'أو أضف حقلاً مخصصاً جديداً:' : 'Or create a custom field:'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <input
                      type="text"
                      dir="rtl"
                      value={newFieldLabelAr}
                      onChange={(e) => setNewFieldLabelAr(e.target.value)}
                      placeholder={isAr ? 'اسم الحقل بالعربي' : 'Field Label (AR)'}
                      className="px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                    />
                    <input
                      type="text"
                      value={newFieldLabelEn}
                      onChange={(e) => setNewFieldLabelEn(e.target.value)}
                      placeholder={isAr ? 'الاسم بالإنجليزي (اختياري)' : 'Field Label (EN)'}
                      className="px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                    />
                    <select
                      value={newFieldType}
                      onChange={(e) => setNewFieldType(e.target.value as CategoryFieldType)}
                      className="px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                    >
                      <option value="text">{isAr ? 'نص (Text)' : 'Text'}</option>
                      <option value="number">{isAr ? 'رقم (Number)' : 'Number'}</option>
                      <option value="select">{isAr ? 'قائمة اختيارات' : 'Dropdown / Select'}</option>
                      <option value="date">{isAr ? 'تاريخ (Date)' : 'Date'}</option>
                      <option value="sizes">{isAr ? 'مقاسات متعددة' : 'Sizes Grid'}</option>
                      <option value="colors">{isAr ? 'ألوان' : 'Colors'}</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddCustomCategoryField}
                      className="px-3 py-2 rounded-xl bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold transition-colors cursor-pointer"
                    >
                      {isAr ? '+ إضافة الحقل' : '+ Add Field'}
                    </button>
                  </div>
                  {(newFieldType === 'select' || newFieldType === 'sizes') && (
                    <input
                      type="text"
                      value={newFieldOptionsText}
                      onChange={(e) => setNewFieldOptionsText(e.target.value)}
                      placeholder={
                        isAr
                          ? 'خيارات القائمة مفصولة بفاصلة (مثال: أحمر, أزرق أو 64GB, 128GB)'
                          : 'Comma-separated choices (e.g. Option A, Option B)'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                    />
                  )}
                  <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newFieldRequired}
                      onChange={(e) => setNewFieldRequired(e.target.checked)}
                      className="accent-[var(--brand-primary)]"
                    />
                    <span>{isAr ? 'حقل إلزامي عند إضافة المنتج' : 'Required on product form'}</span>
                  </label>
                </div>
              </div>

              {/* Icon Picker Grid */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)] block">
                  {isAr ? 'اختر أيقونة القسم' : 'Select Category Icon'}
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const active = cIconName === opt.name;
                    const Icon = opt.Icon;
                    return (
                      <button
                        key={opt.name}
                        type="button"
                        onClick={() => setCIconName(opt.name)}
                        className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent'
                            : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-color)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="truncate max-w-full">
                          {isAr ? opt.labelAr : opt.labelEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Icon Upload & Banner Upload */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Custom Icon Card */}
                <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[var(--text-primary)] min-w-0">
                      {isAr ? 'أيقونة مخصصة (صورة أو رابط)' : 'Custom Icon (Upload or URL)'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {cIconUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => setCIconUrl('')}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-red-400 text-[11px] font-bold text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          {isAr ? 'إزالة' : 'Remove'}
                        </button>
                      )}
                      <label
                        className={`px-3 py-1.5 rounded-xl bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 ${
                          uploadingCatIcon ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingCatIcon
                            ? isAr
                              ? 'جاري الرفع...'
                              : 'Uploading...'
                            : isAr
                            ? 'رفع من جهازي'
                            : 'Upload'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingCatIcon}
                          className="hidden"
                          onChange={(e) => void handleUploadCategoryAssetFile(e, 'icon')}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <CategoryIconBox
                      iconUrl={cIconUrl}
                      iconName={cIconName}
                      alt={cNameAr || cNameEn}
                      boxClassName="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center shrink-0"
                      customBoxClassName=""
                      fallbackBoxClassName="border border-[var(--border-color)]"
                      fallbackBoxStyle={{ backgroundColor: `${cAccent || DEFAULT_PRIMARY_COLOR}18` }}
                      imgClassName="w-full h-full object-cover"
                      fallbackClassName="w-5 h-5"
                      fallbackStyle={{ color: cAccent || DEFAULT_PRIMARY_COLOR }}
                      onStatusChange={setCatIconStatus}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={cIconUrl}
                      onChange={(e) => void handleCategoryAssetUrlChange(e.target.value, 'icon')}
                      placeholder={
                        isAr
                          ? 'https://... الصق رابط أيقونة مباشر أو ارفع صورة'
                          : 'https://... paste direct image URL or upload'
                      }
                      className="flex-1 px-3 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                    />
                  </div>

                  {cIconUrl.trim().length > 1000 && !cIconUrl.trim().startsWith('data:image/') ? (
                    <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                      {isAr
                        ? 'الرابط أطول من 1000 حرف. استخدم رابطاً أقصر أو ارفع الصورة من جهازك.'
                        : 'URL exceeds 1000 chars. Use a shorter link or upload from device.'}
                    </p>
                  ) : cIconUrl.trim() && catIconStatus === 'error' ? (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      {isAr
                        ? 'تعذر تحميل الصورة من هذا الرابط. تأكد أنه رابط صورة مباشر (png/jpg/webp/svg) وليس صفحة ويب، أو ارفع الصورة من جهازك.'
                        : 'Could not load image from this URL. Make sure it is a direct image link or upload from your device.'}
                    </p>
                  ) : cIconUrl.trim() && catIconStatus === 'loaded' ? (
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {isAr
                        ? 'الأيقونة جاهزة ومستقلة عن صورة القسم.'
                        : 'Icon ready — completely separate from the category image.'}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isAr
                        ? 'مستقلة عن صورة القسم — تظهر كأيقونة للقسم في الرئيسية والقوائم.'
                        : 'Separate from the category image — used as the icon on Home and menus.'}
                    </p>
                  )}
                </div>

                {/* Category Image Card */}
                <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[var(--text-primary)] min-w-0">
                      {isAr ? 'صورة القسم الثابتة (منفصلة عن الأيقونة)' : 'Category Banner Image (Separate from Icon)'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {cBannerUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => setCBannerUrl('')}
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-red-400 text-[11px] font-bold text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          {isAr ? 'إزالة' : 'Remove'}
                        </button>
                      )}
                      <label
                        className={`px-3 py-1.5 rounded-xl bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 ${
                          uploadingCatBanner ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingCatBanner
                            ? isAr
                              ? 'جاري الرفع...'
                              : 'Uploading...'
                            : isAr
                            ? 'رفع صورة'
                            : 'Upload'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingCatBanner}
                          className="hidden"
                          onChange={(e) => void handleUploadCategoryAssetFile(e, 'banner')}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-20 h-12 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] flex items-center justify-center shrink-0 overflow-hidden">
                      {resolvedCatBannerPreview && !catBannerFailed ? (
                        <img
                          src={resolvedCatBannerPreview}
                          alt={cNameAr || cNameEn}
                          className="w-full h-full object-cover"
                          onError={() => setCatBannerFailed(true)}
                        />
                      ) : (
                        <ImagePlus className="w-5 h-5 text-[var(--text-muted)]" />
                      )}
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      value={cBannerUrl}
                      onChange={(e) => void handleCategoryAssetUrlChange(e.target.value, 'banner')}
                      placeholder={isAr ? 'https://... رابط صورة القسم...' : 'https://... category image URL...'}
                      className="flex-1 px-3 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                    />
                  </div>

                  {cBannerUrl.trim().length > 1000 && !cBannerUrl.trim().startsWith('data:image/') ? (
                    <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                      {isAr
                        ? 'الرابط أطول من 1000 حرف. استخدم رابطاً أقصر أو ارفع الصورة من جهازك.'
                        : 'URL exceeds 1000 chars. Use a shorter link or upload from device.'}
                    </p>
                  ) : cBannerUrl.trim() && catBannerFailed ? (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      {isAr
                        ? 'تعذر تحميل صورة القسم من هذا الرابط.'
                        : 'Could not load category image from this URL.'}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isAr
                        ? 'مستقلة تماماً عن الأيقونة — تظهر كصورة ثابتة أعلى صفحة القسم بدون سلايدر.'
                        : 'Completely separate from the icon — shown as a static banner at the top of the category page.'}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs font-semibold text-[var(--text-primary)]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cActive}
                    onChange={(e) => setCActive(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'القسم مفعّل' : 'Active Category'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cShowOnHome}
                    onChange={(e) => setCShowOnHome(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'إظهار في الصفحة الرئيسية' : 'Show on Homepage'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingCat || uploadingCatIcon || uploadingCatBanner}
                className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingCat
                  ? t.auth.pleaseWait
                  : editingCatId
                  ? isAr
                    ? 'تحديث القسم'
                    : 'Update Category'
                  : isAr
                  ? 'حفظ القسم'
                  : 'Create Category'}
              </button>
            </form>
            </div>
          )}

          {!showCatForm && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => {
              const fieldsCount = resolveCategoryFields(cat, cat.productType || 'general').length;
              return (
                <div
                  key={cat.id}
                  className="bg-[var(--bg-card)] rounded-3xl p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIconBox
                      iconUrl={cat.iconUrl}
                      iconName={cat.iconName}
                      alt={isAr ? cat.nameAr : cat.nameEn}
                      boxClassName="w-11 h-11 rounded-2xl overflow-hidden flex items-center justify-center shrink-0"
                      fallbackBoxStyle={{ backgroundColor: `${cat.accentColor || DEFAULT_PRIMARY_COLOR}18` }}
                      imgClassName="w-full h-full object-cover"
                      fallbackClassName="w-5 h-5"
                      fallbackStyle={{
                        color: cat.accentColor || DEFAULT_PRIMARY_COLOR,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                          {isAr ? cat.nameAr : cat.nameEn}
                        </h3>
                        {!cat.active && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-[10px] font-semibold">
                            {isAr ? 'مخفي' : 'Disabled'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {isAr ? cat.nameEn : cat.nameAr} · {fieldsCount}{' '}
                        {isAr ? 'حقول' : 'fields'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCategoryForm(cat)}
                      className="p-2 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                      aria-label="Edit category"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCategoryAdmin(cat.id);
                        await refreshCatalog();
                        showToast(isAr ? 'تم حذف القسم.' : 'Category deleted.', 'info');
                      }}
                      className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                      aria-label="Delete category"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* TAB 4: OFFERS (CREATE & EDIT + MULTI-PRODUCT / STANDALONE) */}
      {tab === 'offers' && (
        <div className="space-y-6">
          {!showOfferForm ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                    {isAr ? `العروض الترويجية (${offers.length})` : `Promotional Offers (${offers.length})`}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {isAr
                      ? 'اضغط على «تعديل» لفتح صفحة تعديل العرض، أو أضف عرضاً جديداً.'
                      : 'Tap Edit to open the offer editor page, or create a new offer.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewOfferForm}
                  className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isAr ? 'إضافة عرض جديد' : 'Add Offer'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 bg-[var(--bg-card)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowOfferForm(false);
                      window.scrollTo(0, 0);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <BackIcon className="w-4 h-4" />
                    <span>{isAr ? 'رجوع للعروض' : 'Back to Offers'}</span>
                  </button>
                  <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
                    {editingOfferId
                      ? isAr
                        ? 'تعديل العرض الترويجي'
                        : 'Edit Promotional Offer'
                      : isAr
                      ? 'إنشاء عرض ترويجي جديد'
                      : 'Create Promotional Offer'}
                  </h2>
                </div>
              </div>
              <form
                onSubmit={handleSaveOffer}
                className="bg-[var(--bg-secondary)] rounded-3xl p-5 sm:p-6 space-y-4 border border-[var(--border-color)] max-w-3xl"
              >

              <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)]">
                {(['product', 'standalone'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setOType(tp)}
                    className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      oType === tp
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {tp === 'product'
                      ? isAr
                        ? 'مرتبط بمنتجات'
                        : 'Product Linked'
                      : isAr
                      ? 'عرض مستقل'
                      : 'Standalone Offer'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={oTitle}
                  onChange={(e) => setOTitle(e.target.value)}
                  placeholder={isAr ? 'عنوان العرض' : 'Offer Title'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
                <input
                  type="text"
                  required
                  value={oSubtitle}
                  onChange={(e) => setOSubtitle(e.target.value)}
                  placeholder={isAr ? 'الوصف الفرعي' : 'Subtitle / Description'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  min={0}
                  max={95}
                  value={oDiscount}
                  onChange={(e) => setODiscount(e.target.value)}
                  placeholder={isAr ? 'الخصم %' : 'Discount %'}
                  className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={oSpecialPrice}
                  onChange={(e) => setOSpecialPrice(e.target.value)}
                  placeholder={isAr ? 'سعر العرض' : 'Offer Price'}
                  className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs tabular-nums"
                />
                <select
                  value={oCategory}
                  onChange={(e) => setOCategory(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                >
                  <option value="All">{t.categories.All}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isAr ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'تاريخ البداية' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    value={oStartDate}
                    onChange={(e) => setOStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'تاريخ الانتهاء' : 'End Date'}
                  </label>
                  <input
                    type="date"
                    value={oEndDate}
                    onChange={(e) => setOEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'ترتيب العرض' : 'Sort Order'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={oSortOrder}
                    onChange={(e) => setOSortOrder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs tabular-nums"
                  />
                </div>
              </div>

              {oType === 'product' && (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--text-secondary)] block">
                    {isAr ? 'المنتجات المرتبطة بالعرض' : 'Linked Products'}
                  </span>
                  <div className="max-h-36 overflow-y-auto bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {products.map((p) => {
                      const checked = oProductIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer truncate"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setOProductIds((prev) =>
                                checked ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                              )
                            }
                            className="accent-[var(--brand-primary)]"
                          />
                          <span className="truncate">{p.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <label className="px-3.5 py-2 rounded-xl bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 inline me-1" />
                    <span>{isAr ? 'رفع بانر' : 'Upload Banner'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadStoreAsset(f, 'offers');
                        setOBannerImage(url);
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={oBannerImage}
                    onChange={(e) => setOBannerImage(e.target.value)}
                    placeholder={isAr ? 'رابط صورة البانر...' : 'Banner image URL...'}
                    className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={oActive}
                  onChange={(e) => setOActive(e.target.checked)}
                  className="accent-[var(--brand-primary)]"
                />
                <span>{isAr ? 'تفعيل العرض الآن' : 'Offer Active'}</span>
              </label>

              <button
                type="submit"
                disabled={savingOffer}
                className="px-6 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
              >
                {savingOffer
                  ? t.auth.pleaseWait
                  : editingOfferId
                  ? isAr
                    ? 'حفظ تعديلات العرض'
                    : 'Update Offer'
                  : isAr
                  ? 'نشر العرض'
                  : 'Publish Offer'}
              </button>
            </form>
            </div>
          )}

          {!showOfferForm && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {offers.map((o: Offer) => (
              <div
                key={o.id}
                className="bg-[var(--bg-card)] rounded-3xl p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none flex items-center gap-4"
              >
                <div className="w-20 h-16 rounded-2xl bg-[var(--bg-secondary)] overflow-hidden shrink-0">
                  <SneakerImage
                    src={o.bannerImage || ''}
                    alt={o.title}
                    fallbackLabel={o.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-[var(--text-primary)] truncate">{o.title}</p>
                    {!o.active && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-[10px]">
                        {isAr ? 'متوقف' : 'Paused'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{o.subtitle}</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {o.discountPercent > 0 ? `${o.discountPercent}%` : ''}
                    {o.endDate ? ` · → ${o.endDate}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditOffer(o)}
                    className="p-2 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                    aria-label="Edit offer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteOfferAdmin(o.id);
                      await refreshCatalog();
                      showToast(isAr ? 'تم حذف العرض.' : 'Offer deleted.', 'info');
                    }}
                    className="p-2 rounded-full hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                    aria-label="Delete offer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {/* TAB: BANNERS */}
      {tab === 'banners' && <AdminBannersTab />}

      {/* TAB: PROMO CODES */}
      {tab === 'promo_codes' && <AdminPromoCodesTab />}

      {/* TAB: CATEGORY DESIGN */}
      {tab === 'category_design' && <AdminCategoryDesignTab />}

      {/* TAB: PAYMENT METHODS */}
      {tab === 'payments' && <AdminPaymentsTab />}

      {/* TAB: MERCHANTS & PRODUCT REVIEW */}
      {tab === 'merchants' && (
        <AdminMerchantsTab
          adminUsers={adminUsers}
          adminOrders={adminOrders}
          adminReviews={adminReviews}
          onRefreshUsers={loadAdminRecords}
          onRequestDeleteProduct={(prod) => setDeleteProductTarget(prod)}
        />
      )}

      {/* TAB: PRODUCT REVIEWS & MODERATION */}
      {tab === 'reviews' && (
        <AdminReviewsTab
          reviews={adminReviews}
          loading={loadingAdminData}
          onRefreshReviews={async () => {
            const list = await fetchAllReviewsAdmin();
            setAdminReviews(list);
          }}
        />
      )}

      {/* TAB: CONTENT REPORTS & MODERATION */}
      {tab === 'reports' && (
        <AdminReportsTab
          reports={adminReports}
          adminUsers={adminUsers}
          loading={loadingAdminData}
          onRefresh={loadAdminRecords}
        />
      )}

      {/* TAB 5: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  'All',
                  'AwaitingConfirmation',
                  'Pending',
                  'Confirmed',
                  'Shipped',
                  'Delivered',
                  'Cancelled',
                ] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderFilter(st)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    orderFilter === st
                      ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] font-bold'
                      : 'bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span>{st === 'All' ? t.categories.All : t.statuses[st]}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      orderFilter === st
                        ? 'bg-black/15 text-[#121211]'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    {orderStatusCounts[st]}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="text"
                value={orderSearchQuery}
                onChange={(e) => setOrderSearchQuery(e.target.value)}
                placeholder={
                  isAr
                    ? 'بحث برقم الطلب، العميل، الهاتف، أو المنتج...'
                    : 'Search order #, customer, phone, or item...'
                }
                className="w-full h-10 ps-10 pe-4 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center text-sm text-[var(--text-secondary)]">
              {isAr ? 'لا توجد طلبات مطابقة حتى الآن.' : 'No matching orders yet.'}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredOrders.map((ord) => {
                const totalUnits = ord.items.reduce((sum, i) => sum + (i.quantity || 1), 0);
                const ordTime = formatOrderTimestamp(ord.createdAt);
                const customerContact =
                  ord.customerPhone ||
                  ord.shippingAddress.phone ||
                  (!isSyntheticPhoneEmail(ord.customerEmail) ? ord.customerEmail : '') ||
                  '';

                return (
                  <div
                    key={ord.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedOrderId(ord.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedOrderId(ord.id);
                      }
                    }}
                    className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] hover:border-[var(--brand-primary)] shadow-xs dark:shadow-none hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {/* Item Thumbnail Stack */}
                      <div className="relative flex items-center shrink-0">
                        {ord.items.slice(0, 2).map((item, idx) => (
                          <div
                            key={`${ord.id}-thumb-${idx}`}
                            className={`w-14 h-14 rounded-2xl bg-[var(--bg-secondary)] border-2 border-[var(--bg-card)] overflow-hidden shadow-xs dark:shadow-none ${
                              idx > 0 ? '-ms-5' : ''
                            }`}
                          >
                            <SneakerImage
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                        {ord.items.length > 2 && (
                          <span className="-ms-3 w-7 h-7 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-[10px] font-bold flex items-center justify-center border-2 border-[var(--bg-card)]">
                            +{ord.items.length - 2}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                            {ord.orderNumber}
                          </span>
                          <StatusLabel status={ord.status} />
                          <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-secondary)] text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                            {totalUnits} {isAr ? 'قطعة' : totalUnits === 1 ? 'item' : 'items'}
                          </span>
                          {ordTime && (
                            <span className="text-[11px] text-[var(--text-muted)]">{ordTime}</span>
                          )}
                        </div>

                        <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {ord.customerName}
                          {customerContact ? (
                            <span className="font-normal text-[var(--text-secondary)] text-xs ms-2" dir="ltr">
                              {customerContact}
                            </span>
                          ) : null}
                        </p>

                        <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                          {ord.items
                            .map((i) => {
                              const vp = formatCartItemVariantParts(i, isAr);
                              const opts = [vp.showSize ? vp.sizeText : '', vp.showColor ? vp.colorName : '']
                                .filter(Boolean)
                                .join(' · ');
                              return `${i.name}${opts ? ` (${opts})` : ''} ×${i.quantity}`;
                            })
                            .join(' · ')}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[var(--text-primary)]" />
                            {ord.shippingAddress.city}, {ord.shippingAddress.country}
                          </span>
                          <span>·</span>
                          <span>{ord.paymentSummary}</span>
                          {ord.paymentReceiptUrl && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                              {isAr ? 'إيصال مرفق' : 'Receipt Attached'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[var(--border-color)]">
                      <span className="font-display font-extrabold text-lg text-[var(--text-primary)] tabular-nums">
                        {formatOrderMoney(ord, ord.total)}
                      </span>

                      <div
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(ord.id)}
                          className="px-3.5 py-2 rounded-full bg-[var(--btn-ink-bg)] group-hover:bg-[var(--brand-primary)] text-[var(--btn-ink-text)] group-hover:text-[var(--brand-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isAr ? 'عرض التفاصيل' : 'View'}</span>
                        </button>

                        <select
                          value={ord.status}
                          disabled={updatingOrderId === ord.id}
                          onChange={(e) =>
                            void handleAdminOrderStatusChange(ord, e.target.value as OrderStatus)
                          }
                          aria-label={isAr ? 'حالة الطلب' : 'Order status'}
                          className="px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-60"
                        >
                          <option value="AwaitingConfirmation">{t.statuses.AwaitingConfirmation}</option>
                          <option value="Pending">{t.statuses.Pending}</option>
                          <option value="Confirmed">{t.statuses.Confirmed}</option>
                          <option value="Shipped">{t.statuses.Shipped}</option>
                          <option value="Delivered">{t.statuses.Delivered}</option>
                          <option value="Cancelled">{t.statuses.Cancelled}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: USERS & RBAC PERMISSIONS */}
      {tab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
            <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
              {isAr
                ? `المستخدمون وإدارة الصلاحيات (${adminUsers.length})`
                : `Users & RBAC Permissions (${adminUsers.length})`}
            </h2>

            <div className="divide-y divide-[var(--border-color)]">
              {adminUsers.map((u) => {
                const isRootSuper =
                  u.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL ||
                  isBootstrappedAdminEmail(u.email);
                const canEditRoles = isSuperAdmin || hasPermission('manageAdmins');
                return (
                  <div key={u.uid} className="py-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">{u.displayName}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {[
                            !isSyntheticPhoneEmail(u.email) ? u.email : '',
                            u.phone,
                            u.countryCode,
                            u.selectedZone,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold uppercase ${
                            u.role === 'super_admin' || isRootSuper
                              ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                              : u.role === 'admin'
                              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                              : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {isRootSuper || u.role === 'super_admin'
                            ? isAr
                              ? 'سوبر أدمن'
                              : 'Super Admin'
                            : u.role === 'admin'
                            ? isAr
                              ? 'أدمن'
                              : 'Admin'
                            : isAr
                            ? 'عميل'
                            : 'Customer'}
                        </span>

                        {canEditRoles && !isRootSuper && (
                          <button
                            type="button"
                            onClick={() => {
                              if (editingUserUid === u.uid) {
                                setEditingUserUid(null);
                              } else {
                                setEditingUserUid(u.uid);
                                setEditUserRole(u.role || 'customer');
                                setEditUserPerms(u.permissions || []);
                              }
                            }}
                            className="px-3 py-1 rounded-full border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] cursor-pointer"
                          >
                            {editingUserUid === u.uid
                              ? isAr
                                ? 'إغلاق'
                                : 'Close'
                              : isAr
                              ? 'الصلاحيات'
                              : 'Permissions'}
                          </button>
                        )}
                      </div>
                    </div>

                    {editingUserUid === u.uid && (
                      <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[var(--text-primary)]">
                            {isAr ? 'الدور:' : 'Role:'}
                          </span>
                          {(['customer', 'admin', 'super_admin'] as UserRole[]).map((roleOpt) => (
                            <button
                              key={roleOpt}
                              type="button"
                              onClick={() => {
                                setEditUserRole(roleOpt);
                                if (roleOpt === 'super_admin') {
                                  setEditUserPerms(ALL_ADMIN_PERMISSIONS);
                                }
                              }}
                              className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer ${
                                editUserRole === roleOpt
                                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-color)]'
                              }`}
                            >
                              {roleOpt === 'super_admin'
                                ? isAr
                                  ? 'سوبر أدمن'
                                  : 'Super Admin'
                                : roleOpt === 'admin'
                                ? isAr
                                  ? 'أدمن بصلاحيات محددة'
                                  : 'Admin'
                                : isAr
                                ? 'عميل'
                                : 'Customer'}
                            </button>
                          ))}
                        </div>

                        {editUserRole === 'admin' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {ALL_ADMIN_PERMISSIONS.map((perm) => {
                              const checked = editUserPerms.includes(perm);
                              return (
                                <label
                                  key={perm}
                                  className="flex items-center gap-2 bg-[var(--bg-card)] border border-[var(--border-color)] px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setEditUserPerms((prev) =>
                                        checked
                                          ? prev.filter((x) => x !== perm)
                                          : [...prev, perm]
                                      )
                                    }
                                    className="accent-[var(--brand-primary)]"
                                  />
                                  <span>
                                    {isAr
                                      ? PERMISSION_LABELS[perm].ar
                                      : PERMISSION_LABELS[perm].en}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={savingUserRole}
                          onClick={async () => {
                            setSavingUserRole(true);
                            try {
                              await updateUserRoleAndPermissionsAdmin({
                                targetUser: u,
                                role: editUserRole,
                                permissions: editUserPerms,
                              });
                              await loadAdminRecords();
                              setEditingUserUid(null);
                              showToast(
                                isAr
                                  ? 'تم تحديث دور وصلاحيات المستخدم.'
                                  : 'User role & permissions updated.',
                                'success'
                              );
                            } catch {
                              showToast(
                                isAr
                                  ? 'فشل تحديث الصلاحيات.'
                                  : 'Failed updating permissions.',
                                'error'
                              );
                            } finally {
                              setSavingUserRole(false);
                            }
                          }}
                          className="px-5 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            {savingUserRole
                              ? t.auth.pleaseWait
                              : isAr
                              ? 'حفظ الصلاحيات'
                              : 'Save Role & Permissions'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4 h-fit">
            <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
              {isAr
                ? `تذاكر الدعم الفني (${tickets.length})`
                : `Support Tickets (${tickets.length})`}
            </h2>
            {tickets.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {isAr ? 'لا توجد استفسارات دعم مفتوحة حالياً.' : 'No open support inquiries.'}
              </p>
            ) : (
              <div className="space-y-3">
                {tickets.map((ticket) => (
                  <div key={ticket.id} className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[var(--text-primary)]">
                      <span>{ticket.subject}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
                        {isAr ? (ticket.status === 'Open' ? 'مفتوحة' : 'تم الحل') : ticket.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{ticket.message}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{ticket.email}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: GOVERNORATES, CITIES, VILLAGES & SHIPPING */}
      {tab === 'countries' && (
        <div className="space-y-6">
          {!showCountryForm && (
            <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                {isAr ? 'المحافظات والبلاد والشحن' : 'Governorates, Places & Shipping'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {isAr
                  ? 'أضف المحافظات واضغط + لإضافة البلاد التابعة لكل محافظة ليختار المستخدم بلده ثم مكانه على الخريطة.'
                  : 'Configure governorates and add towns/places with + for customer registration.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={seedingDefaultCountries}
                onClick={() => void handleSeedDefaultGovernorates()}
                className="px-4 py-2.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Database className="w-4 h-4" />
                <span>
                  {seedingDefaultCountries
                    ? t.auth.pleaseWait
                    : isAr
                    ? 'إضافة المحافظات الافتراضية'
                    : 'Seed Default Governorates'}
                </span>
              </button>
              <button
                type="button"
                onClick={openNewCountryForm}
                className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة محافظة جديدة' : 'Add Governorate'}</span>
              </button>
            </div>
          </div>

          {!countriesSeeded && (
            <div className="rounded-3xl p-4 sm:p-5 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  {isAr
                    ? 'قاعدة البيانات الجديدة لا تحتوي على محافظات أو بلاد محفوظة بعد'
                    : 'No governorates or delivery zones saved in Firestore yet'}
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  {isAr
                    ? 'العناصر الظاهرة أدناه مجرد معاينة محلية وليست محفوظة في قاعدة البيانات. اضغط الزر لإضافة المحافظات والبلاد الافتراضية ونطاقات التوصيل مباشرة، أو أضفها يدوياً.'
                    : 'The list below is a local preview only. Click to save the default governorates, towns, and delivery zones into your Firestore database.'}
                </p>
              </div>
              <button
                type="button"
                disabled={seedingDefaultCountries}
                onClick={() => void handleSeedDefaultGovernorates()}
                className="px-4 py-2.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
              >
                {seedingDefaultCountries
                  ? t.auth.pleaseWait
                  : isAr
                  ? 'إضافة المحافظات والبلاد لقاعدة البيانات'
                  : 'Save Default Governorates'}
              </button>
            </div>
          )}

          {countries.some((c) => isLegacyCountrySeedDoc(c)) && (
            <div className="rounded-3xl p-4 sm:p-5 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  {isAr
                    ? 'توجد بيانات دول قديمة في قاعدة البيانات'
                    : 'Legacy country entries detected in database'}
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  {isAr
                    ? 'يمكنك حذف الدول القديمة (مصر/السعودية/الإمارات/الكويت/أمريكا) واستبدالها بالمحافظات والمدن والقرى بضغطة واحدة.'
                    : 'Replace old country records with pre-configured Governorates, Cities, and Villages in one click.'}
                </p>
              </div>
              <button
                type="button"
                disabled={migratingLegacyCountries}
                onClick={async () => {
                  setMigratingLegacyCountries(true);
                  try {
                    const legacyIds = countries
                      .filter((c) => isLegacyCountrySeedDoc(c))
                      .map((c) => c.id);
                    await migrateLegacyCountriesToGovernoratesAdmin(legacyIds);
                    await refreshCatalog();
                    showToast(
                      isAr
                        ? 'تم استبدال الدول القديمة بالمحافظات والمدن والقرى بنجاح.'
                        : 'Migrated to Governorates, Cities & Villages.',
                      'success'
                    );
                  } catch {
                    showToast(
                      isAr ? 'تعذر تحديث البيانات.' : 'Migration failed.',
                      'error'
                    );
                  } finally {
                    setMigratingLegacyCountries(false);
                  }
                }}
                className="px-4 py-2.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
              >
                {migratingLegacyCountries
                  ? t.auth.pleaseWait
                  : isAr
                  ? 'حذف الدول القديمة وتفعيل المحافظات'
                  : 'Migrate to Governorates'}
              </button>
            </div>
          )}
            </>
          )}

          {showCountryForm && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 bg-[var(--bg-card)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCountryForm(false);
                      window.scrollTo(0, 0);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <BackIcon className="w-4 h-4" />
                    <span>{isAr ? 'رجوع للمحافظات' : 'Back to Governorates'}</span>
                  </button>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
                    {editingCountryId
                      ? isAr
                        ? 'تعديل المحافظة والمدن والقرى'
                        : 'Edit Governorate'
                      : isAr
                      ? 'إضافة محافظة جديدة'
                      : 'Add Governorate'}
                  </h3>
                </div>
              </div>
              <form
                onSubmit={handleSaveCountry}
                className="bg-[var(--bg-secondary)] rounded-3xl p-5 sm:p-6 space-y-5 border border-[var(--border-color)]"
              >

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'اسم الدولة / المحافظة *' : 'Country / Governorate Name (AR) *'}
                  </label>
                  <input
                    type="text"
                    required
                    dir="rtl"
                    value={ctNameAr}
                    onChange={(e) => setCtNameAr(e.target.value)}
                    placeholder={isAr ? 'مثال: الدقهلية، الشرقية، الجيزة...' : 'Arabic Name'}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'الاسم بالإنجليزية (اختياري)' : 'Name (EN)'}
                  </label>
                  <input
                    type="text"
                    value={ctNameEn}
                    onChange={(e) => setCtNameEn(e.target.value)}
                    placeholder="Dakahlia (optional)"
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'الكود (اختياري، مثال: CA / EG)' : 'Code (optional, e.g. CA / EG)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={5}
                    value={ctCode}
                    onChange={(e) => setCtCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
                    placeholder="CA"
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-mono uppercase"
                  />
                </div>
              </div>

              {/* Multi-Place + Row Editor */}
              <div className="space-y-3 bg-[var(--bg-card)] rounded-2xl p-4 border border-[var(--border-color)]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-[var(--text-primary)]">
                      {isAr ? 'البلاد داخل المحافظة' : 'Towns / Places in Governorate'}
                    </h4>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isAr
                        ? 'اكتب اسم البلد، واضغط زر + لإضافة بلد جديدة في سطر جديد وهكذا.'
                        : 'Type a place name and press + to add another place row.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPlaceRow}
                    aria-label={isAr ? 'إضافة بلد' : 'Add place'}
                    className="w-9 h-9 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90 transition-opacity shadow-xs"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {ctPlaces.map((placeVal, pIdx) => {
                    const polyPts = ctPlacePolygons[pIdx] || [];
                    const hasPolygon = polyPts.length >= 3;
                    return (
                      <div key={pIdx} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-bold text-[var(--text-secondary)] flex items-center justify-center shrink-0 tabular-nums">
                          {pIdx + 1}
                        </span>
                        <input
                          ref={(el) => {
                            placeInputRefs.current[pIdx] = el;
                          }}
                          type="text"
                          dir="rtl"
                          value={placeVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCtPlaces((prev) =>
                              prev.map((item, idx) => (idx === pIdx ? val : item))
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddPlaceRow();
                            }
                          }}
                          placeholder={
                            isAr
                              ? 'اكتب اسم البلد (مثال: كفر شكر، كفر تصفا...)'
                              : 'Type place name...'
                          }
                          className="flex-1 min-w-[160px] px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => setDrawingPlaceIdx(pIdx)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border shrink-0 cursor-pointer transition-colors ${
                            hasPolygon
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 hover:opacity-90'
                              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <MapPinned className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isAr ? 'رسم حدود البلد' : 'Draw Boundary'}
                            {hasPolygon ? ` (${polyPts.length})` : ''}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (ctPlaces.length <= 1) {
                              setCtPlaces(['']);
                              setCtPlacePolygons([[]]);
                              return;
                            }
                            setCtPlaces((prev) => prev.filter((_, idx) => idx !== pIdx));
                            setCtPlacePolygons((prev) => prev.filter((_, idx) => idx !== pIdx));
                          }}
                          className="p-2 rounded-xl hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500 cursor-pointer shrink-0"
                          aria-label={isAr ? 'حذف البلد' : 'Remove place'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleAddPlaceRow}
                  className="w-full py-2.5 rounded-xl border border-dashed border-[var(--brand-primary)]/60 bg-[var(--brand-primary-soft)]/50 hover:bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4 text-[var(--brand-primary)]" />
                  <span>{isAr ? 'إضافة بلد جديدة (+)' : 'Add Another Place (+)'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'سعر الشحن (ج.م)' : 'Shipping Fee'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ctShippingFee}
                    onChange={(e) => setCtShippingFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'حد الشحن المجاني' : 'Free Shipping ≥'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ctFreeThreshold}
                    onChange={(e) => setCtFreeThreshold(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'الحد الأدنى للطلب' : 'Min Order'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ctMinOrder}
                    onChange={(e) => setCtMinOrder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'الترتيب' : 'Sort Order'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ctSortOrder}
                    onChange={(e) => setCtSortOrder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'خط العرض للمركز (Lat)' : 'Center Latitude (Lat)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={ctLat}
                    onChange={(e) => setCtLat(e.target.value)}
                    placeholder="30.0444"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'خط الطول للمركز (Lng)' : 'Center Longitude (Lng)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={ctLng}
                    onChange={(e) => setCtLng(e.target.value)}
                    placeholder="31.2357"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'نطاق التوصيل (كم)' : 'Delivery Radius (km)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={ctRadiusKm}
                    onChange={(e) => setCtRadiusKm(e.target.value)}
                    placeholder={isAr ? 'مثال: 120' : 'e.g. 120'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs font-semibold text-[var(--text-primary)]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ctActive}
                    onChange={(e) => setCtActive(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'محافظة مفعّلة' : 'Active Governorate'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ctAllowReg}
                    onChange={(e) => setCtAllowReg(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'السماح بالتسجيل' : 'Allow Registration'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ctAllowOrders}
                    onChange={(e) => setCtAllowOrders(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>{isAr ? 'السماح باستقبال الطلبات' : 'Allow Orders'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingCountry}
                className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
              >
                {savingCountry ? t.auth.pleaseWait : isAr ? 'حفظ المحافظة' : 'Save Governorate'}
              </button>
            </form>

            <PlacePolygonDrawerModal
              open={drawingPlaceIdx !== null}
              placeName={
                drawingPlaceIdx !== null ? ctPlaces[drawingPlaceIdx] || '' : ''
              }
              governorateName={ctNameAr || ctNameEn || (isAr ? 'المحافظة' : 'Governorate')}
              initialPoints={
                drawingPlaceIdx !== null
                  ? ctPlacePolygons[drawingPlaceIdx] || EMPTY_POLYGON_POINTS
                  : EMPTY_POLYGON_POINTS
              }
              centerLat={Number(ctLat)}
              centerLng={Number(ctLng)}
              isAr={isAr}
              onClose={() => setDrawingPlaceIdx(null)}
              onSave={(pts) => {
                if (drawingPlaceIdx !== null) {
                  const targetIdx = drawingPlaceIdx;
                  setCtPlacePolygons((prev) => {
                    const next = [...prev];
                    while (next.length <= targetIdx) next.push([]);
                    next[targetIdx] = pts;
                    return next;
                  });
                }
                setDrawingPlaceIdx(null);
              }}
            />
            </div>
          )}

          {!showCountryForm && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {countries.map((c) => {
              const places = parseGovernoratePlaces(c.deliveryZones);
              return (
                <div
                  key={c.id}
                  className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-[var(--brand-primary)]/15 text-[var(--brand-ink)] flex items-center justify-center shrink-0">
                        <MapPin className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                          {isAr ? c.nameAr : c.nameEn}
                        </h3>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {isAr ? `${places.length} بلد` : `${places.length} places`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditCountryForm(c)}
                        className="p-2 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                        aria-label="Edit governorate"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteCountryAdmin(c.id);
                            await refreshCatalog();
                            showToast(isAr ? 'تم حذف المحافظة.' : 'Governorate deleted.', 'info');
                          } catch {
                            showToast(
                              isAr ? 'تعذر حذف المحافظة.' : 'Failed to delete governorate.',
                              'error'
                            );
                          }
                        }}
                        className="p-2 rounded-full hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                        aria-label="Delete governorate"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {places.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 bg-[var(--bg-elevated)] rounded-2xl p-3">
                      {places.slice(0, 6).map((place) => (
                        <span
                          key={place}
                          className="px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-primary)]"
                        >
                          {place}
                        </span>
                      ))}
                      {places.length > 6 && (
                        <span className="px-2.5 py-1 rounded-full bg-[var(--bg-secondary)] text-[11px] font-bold text-[var(--text-muted)]">
                          +{places.length - 6}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-3 space-y-1">
                    <p>
                      {isAr ? 'الشحن:' : 'Shipping:'}{' '}
                      <strong className="text-[var(--text-primary)]">
                        {formatPrice(c.shippingFee)}
                      </strong>{' '}
                      · {isAr ? 'مجاني فوق' : 'Free ≥'}{' '}
                      <strong className="text-[var(--text-primary)]">
                        {formatPrice(c.freeShippingThreshold)}
                      </strong>
                    </p>
                    <p>
                      {isAr ? 'الحد الأدنى:' : 'Min order:'}{' '}
                      <strong className="text-[var(--text-primary)]">
                        {formatPrice(c.minOrderAmount)}
                      </strong>{' '}
                      · {isAr ? 'نطاق التغطية:' : 'Radius:'}{' '}
                      <strong className="text-[var(--text-primary)]">{c.deliveryRadiusKm} km</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        c.active
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                      }`}
                    >
                      {c.active ? (isAr ? 'مفعلة' : 'Active') : isAr ? 'معطلة' : 'Inactive'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        c.allowOrders
                          ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {c.allowOrders
                        ? isAr
                          ? 'تستقبل طلبات'
                          : 'Orders Open'
                        : isAr
                        ? 'الطلبات متوقفة'
                        : 'Orders Paused'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {tab === 'auth_settings' && <AdminAuthSettingsTab />}

      {tab === 'splash_settings' && <AdminSplashTab />}

      {tab === 'push' && <AdminPushTab />}

      {tab === 'demo_data' && <AdminDemoDataTab />}

      {/* TAB 8: WEBSITE SETTINGS, BRANDING, FAVICON, FONTS & HOMEPAGE LAYOUT */}
      {tab === 'website' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Brand Name, Colors, Logo, Favicon & SEO Titles */}
          <div className="lg:col-span-6 bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
            <h2 className="font-display font-bold text-lg text-[var(--text-primary)] flex items-center gap-2">
              <Palette className="w-5 h-5 text-[var(--text-primary)]" />
              <span>
                {isAr
                  ? 'الهوية والألوان، الشعار والأيقونة'
                  : 'Brand Identity, Colors, Logo & Favicon'}
              </span>
            </h2>

            {/* 3-Surface BrandLogo Contrast Preview (Intentional light/primary/dark surfaces) */}
            {(() => {
              const safePrimary = normalizeHexColor(primaryColor, DEFAULT_PRIMARY_COLOR);
              const onSafePrimary = getContrastTextColor(safePrimary);
              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl bg-white border border-neutral-200 p-3 flex flex-col items-center justify-center gap-1.5 min-h-[76px]">
                      {resolvedPreviewLogo ? (
                        <img
                          src={resolvedPreviewLogo}
                          alt={brandNameAr || brandNameEn}
                          className="h-9 max-w-[110px] object-contain"
                        />
                      ) : (
                        <BrandLogo size="sm" />
                      )}
                      <span className="text-[10px] font-semibold text-neutral-500">
                        {isAr ? 'على الأبيض' : 'On White'}
                      </span>
                    </div>

                    <div
                      className="rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 min-h-[76px] border border-black/10"
                      style={{ backgroundColor: safePrimary, color: onSafePrimary }}
                    >
                      {resolvedPreviewLogo ? (
                        <img
                          src={resolvedPreviewLogo}
                          alt={brandNameAr || brandNameEn}
                          className="h-9 max-w-[110px] object-contain"
                        />
                      ) : (
                        <BrandLogo size="sm" />
                      )}
                      <span className="text-[10px] font-bold">
                        {isAr ? 'على الأساسي' : 'On Primary'}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#121211] border border-white/10 p-3 flex flex-col items-center justify-center gap-1.5 min-h-[76px]">
                      {resolvedPreviewDarkLogo ? (
                        <img
                          src={resolvedPreviewDarkLogo}
                          alt={brandNameAr || brandNameEn}
                          data-no-dim="true"
                          className={`h-9 max-w-[110px] object-contain ${
                            darkLogoUrl.trim() === DEFAULT_DARK_BRAND_LOGO_URL
                              ? 'mix-blend-lighten rounded-lg'
                              : ''
                          }`}
                        />
                      ) : resolvedPreviewLogo ? (
                        <img
                          src={resolvedPreviewLogo}
                          alt={brandNameAr || brandNameEn}
                          className="h-9 max-w-[110px] object-contain"
                        />
                      ) : (
                        <BrandLogo size="sm" onDark />
                      )}
                      <span className="text-[10px] font-semibold text-neutral-300">
                        {isAr ? 'على الداكن' : 'On Dark'}
                      </span>
                    </div>
                  </div>

                  {/* Primary Brand Color Controls */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-[var(--text-primary)] block">
                          {isAr ? 'اللون الأساسي للموقع (يتطبق على كل الصفحات)' : 'Primary Brand Color (Global)'}
                        </span>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {isAr
                            ? 'يتم استخراج درجة النص والتباين تلقائياً للوضوح التام.'
                            : 'Text contrast and soft surfaces adapt automatically.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPrimaryColor(DEFAULT_PRIMARY_COLOR)}
                        className="px-3 py-1 rounded-full bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer border border-[var(--border-color)]"
                      >
                        {isAr ? 'أصفر صفقة الافتراضي' : 'Reset (#FEB401)'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={safePrimary}
                          onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                          aria-label={isAr ? 'اختيار اللون الأساسي' : 'Primary brand color picker'}
                          className="w-9 h-9 rounded-xl cursor-pointer border border-[var(--border-color)] bg-[var(--bg-input)] p-0.5 shrink-0"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          maxLength={24}
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          placeholder="#FEB401"
                          className="w-28 px-3 py-2 rounded-xl bg-[var(--bg-input)] text-xs font-mono font-bold text-[var(--text-primary)] border border-[var(--border-color)]"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        {['#FEB401', '#F59E0B', '#EAB308', '#121211'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setPrimaryColor(preset)}
                            aria-label={`Preset ${preset}`}
                            style={{ backgroundColor: preset }}
                            className={`w-6 h-6 rounded-full cursor-pointer border border-black/15 dark:border-white/20 transition-transform ${
                              safePrimary.toLowerCase() === preset.toLowerCase()
                                ? 'ring-2 ring-offset-2 dark:ring-offset-[var(--bg-secondary)] ring-[var(--text-primary)] scale-110'
                                : 'opacity-85 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="px-3 py-1 rounded-full text-[11px] font-bold"
                          style={{ backgroundColor: safePrimary, color: onSafePrimary }}
                        >
                          {isAr ? 'شارة مميزة' : 'Highlight Badge'}
                        </span>
                        <span className="px-3 py-1 rounded-full bg-[#121211] text-white border border-white/15 text-[11px] font-bold">
                          {isAr ? 'زر رئيسي' : 'Primary CTA'}
                        </span>
                      </div>
                      {resolvedPreviewFavicon && (
                        <div className="inline-flex items-center gap-1.5 bg-[var(--bg-card)] px-2.5 py-1 rounded-xl border border-[var(--border-color)]">
                          <img src={resolvedPreviewFavicon} alt="Favicon" className="w-4 h-4 object-contain" />
                          <span className="text-[10px] font-semibold text-[var(--text-secondary)]">Favicon</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isAr ? 'اسم المتجر (EN)' : 'Store Name (EN)'}
                  </label>
                  {brandNameEn && (
                    <button
                      type="button"
                      onClick={() => setBrandNameEn('')}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'حذف' : 'Clear'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={brandNameEn}
                  onChange={(e) => setBrandNameEn(e.target.value)}
                  placeholder={isAr ? 'اتركه فارغاً لإخفاء الاسم النصي' : 'Leave empty to hide text name'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-semibold"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isAr ? 'اسم المتجر (AR)' : 'Store Name (AR)'}
                  </label>
                  {brandNameAr && (
                    <button
                      type="button"
                      onClick={() => setBrandNameAr('')}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'حذف' : 'Clear'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  dir="rtl"
                  value={brandNameAr}
                  onChange={(e) => setBrandNameAr(e.target.value)}
                  placeholder={isAr ? 'اتركه فارغاً لإخفاء الاسم النصي' : 'Leave empty to hide text name'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-semibold"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isAr ? 'عنوان التبويب على المتصفح (EN)' : 'Browser Tab Title (EN)'}
                  </label>
                  {browserTitleEn && (
                    <button
                      type="button"
                      onClick={() => setBrowserTitleEn('')}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'حذف' : 'Clear'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={browserTitleEn}
                  onChange={(e) => setBrowserTitleEn(e.target.value)}
                  placeholder={isAr ? 'اتركه فارغاً لحذف كتابة المتصفح' : 'Leave empty to hide browser tab text'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isAr ? 'عنوان التبويب على المتصفح (AR)' : 'Browser Tab Title (AR)'}
                  </label>
                  {browserTitleAr && (
                    <button
                      type="button"
                      onClick={() => setBrowserTitleAr('')}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'حذف' : 'Clear'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  dir="rtl"
                  value={browserTitleAr}
                  onChange={(e) => setBrowserTitleAr(e.target.value)}
                  placeholder={isAr ? 'اتركه فارغاً لحذف كتابة المتصفح' : 'Leave empty to hide browser tab text'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isAr ? 'عنوان الصفحة الافتراضي (EN)' : 'Default Page Title (EN)'}
                  </label>
                  {defaultPageTitleEn && (
                    <button
                      type="button"
                      onClick={() => setDefaultPageTitleEn('')}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'حذف' : 'Clear'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={defaultPageTitleEn}
                  onChange={(e) => setDefaultPageTitleEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isAr ? 'عنوان الصفحة الافتراضي (AR)' : 'Default Page Title (AR)'}
                  </label>
                  {defaultPageTitleAr && (
                    <button
                      type="button"
                      onClick={() => setDefaultPageTitleAr('')}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'حذف' : 'Clear'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  dir="rtl"
                  value={defaultPageTitleAr}
                  onChange={(e) => setDefaultPageTitleAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                  {isAr ? 'اسم زر الأقسام (EN)' : 'Categories Button Name (EN)'}
                </label>
                <input
                  type="text"
                  value={categoriesBtnLabelEn}
                  onChange={(e) => setCategoriesBtnLabelEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                  {isAr ? 'اسم زر الأقسام (AR)' : 'Categories Button Name (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={categoriesBtnLabelAr}
                  onChange={(e) => setCategoriesBtnLabelAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                value={siteDescriptionEn}
                onChange={(e) => setSiteDescriptionEn(e.target.value)}
                placeholder={isAr ? 'وصف الموقع Meta (EN)' : 'Site Meta Description (EN)'}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
              />
              <textarea
                rows={2}
                dir="rtl"
                value={siteDescriptionAr}
                onChange={(e) => setSiteDescriptionAr(e.target.value)}
                placeholder={isAr ? 'وصف الموقع Meta (AR)' : 'Site Meta Description (AR)'}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
              />
            </div>

            {/* Logo Uploader (Light Mode) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{isAr ? 'شعار الموقع — الوضع الفاتح (Light Logo)' : 'Brand Logo (Light Mode)'}</span>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 cursor-pointer"
                  >
                    {isAr ? 'استعادة الشعار الافتراضي' : 'Reset Default'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 inline me-1" />
                  <span>
                    {assetUploadPct?.startsWith('logo:')
                      ? `${assetUploadPct.split(':')[1]}%`
                      : isAr
                      ? 'رفع الشعار'
                      : 'Upload Logo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setAssetUploadPct('logo:10');
                      try {
                        const url = await uploadStoreAsset(f, 'branding', (pct) =>
                          setAssetUploadPct(`logo:${pct}`)
                        );
                        setLogoUrl(url);
                      } finally {
                        setAssetUploadPct(null);
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder={isAr ? 'رابط الشعار...' : 'Logo URL...'}
                  className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
              </div>
            </div>

            {/* Dark Mode Logo Uploader */}
            <div className="space-y-2 p-3.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                <span>
                  {isAr
                    ? 'شعار الوضع الداكن (Dark Mode Logo)'
                    : 'Dark Mode Logo'}
                </span>
                <div className="flex items-center gap-3">
                  {darkLogoUrl.trim() !== DEFAULT_DARK_BRAND_LOGO_URL && (
                    <button
                      type="button"
                      onClick={() => setDarkLogoUrl(DEFAULT_DARK_BRAND_LOGO_URL)}
                      className="text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 cursor-pointer"
                    >
                      {isAr ? 'استعادة الأيقونة الافتراضية' : 'Restore Default'}
                    </button>
                  )}
                  {darkLogoUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => setDarkLogoUrl('')}
                      className="text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      {isAr ? 'إزالة' : 'Clear'}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {resolvedPreviewDarkLogo && (
                  <div className="w-14 h-10 rounded-xl bg-[#121211] border border-white/10 flex items-center justify-center p-1 shrink-0">
                    <img
                      src={resolvedPreviewDarkLogo}
                      alt={isAr ? 'معاينة شعار الوضع الداكن' : 'Dark logo preview'}
                      data-no-dim="true"
                      className={`max-h-8 w-auto object-contain ${
                        darkLogoUrl.trim() === DEFAULT_DARK_BRAND_LOGO_URL
                          ? 'mix-blend-lighten rounded'
                          : ''
                      }`}
                    />
                  </div>
                )}
                <label className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 inline me-1" />
                  <span>
                    {assetUploadPct?.startsWith('darklogo:')
                      ? `${assetUploadPct.split(':')[1]}%`
                      : isAr
                      ? 'تغيير شعار الدارك مود'
                      : 'Upload Dark Logo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setAssetUploadPct('darklogo:10');
                      try {
                        const url = await uploadStoreAsset(f, 'branding', (pct) =>
                          setAssetUploadPct(`darklogo:${pct}`)
                        );
                        setDarkLogoUrl(url);
                      } finally {
                        setAssetUploadPct(null);
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={darkLogoUrl}
                  onChange={(e) => setDarkLogoUrl(e.target.value)}
                  placeholder={isAr ? 'رابط شعار الوضع الداكن...' : 'Dark mode logo URL...'}
                  className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isAr
                  ? 'يظهر هذا الشعار تلقائياً في الوضع الداكن (الشريط العلوي، القائمة، التذييل، وصفحة الدخول). اضغط "حفظ الهوية والألوان" لتطبيق التغيير.'
                  : 'Shown automatically across headers, menu, footer, and auth in dark mode. Click Save Brand Identity to apply.'}
              </p>
            </div>

            {/* Favicon Uploader */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>{isAr ? 'أيقونة التبويب (Favicon)' : 'Browser Tab Icon (Favicon)'}</span>
                {faviconUrl && (
                  <button
                    type="button"
                    onClick={() => setFaviconUrl('')}
                    className="text-red-600 dark:text-red-400 cursor-pointer"
                  >
                    {isAr ? 'إزالة' : 'Clear'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 inline me-1" />
                  <span>
                    {assetUploadPct?.startsWith('fav:')
                      ? `${assetUploadPct.split(':')[1]}%`
                      : isAr
                      ? 'رفع Favicon'
                      : 'Upload Favicon'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.ico,.png,.svg"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setAssetUploadPct('fav:10');
                      try {
                        const url = await uploadStoreAsset(f, 'branding', (pct) =>
                          setAssetUploadPct(`fav:${pct}`)
                        );
                        setFaviconUrl(url);
                      } finally {
                        setAssetUploadPct(null);
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={faviconUrl}
                  onChange={(e) => setFaviconUrl(e.target.value)}
                  placeholder={isAr ? 'رابط Favicon...' : 'Favicon URL...'}
                  className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
              </div>
            </div>

            {/* Contact & Social */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-color)]">
              <input
                type="text"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder={isAr ? 'بريد التواصل' : 'Contact Email'}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
              />
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder={isAr ? 'هاتف التواصل' : 'Contact Phone'}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
              />
              <input
                type="text"
                value={contactAddress}
                onChange={(e) => setContactAddress(e.target.value)}
                placeholder={isAr ? 'عنوان المتجر' : 'Store Address'}
                className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
              />
              <input
                type="text"
                value={socialInstagram}
                onChange={(e) => setSocialInstagram(e.target.value)}
                placeholder="Instagram URL"
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
              />
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold text-[var(--text-secondary)] block">
                  {isAr
                    ? 'رقم أو رابط واتساب لاستقبال الطلبات'
                    : 'WhatsApp Number or Link for Orders'}
                </label>
                <input
                  type="text"
                  value={socialWhatsapp}
                  onChange={(e) => setSocialWhatsapp(e.target.value)}
                  placeholder={
                    isAr
                      ? '201001234567 أو https://wa.me/201001234567'
                      : '201001234567 or https://wa.me/201001234567'
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={savingBrandIdentity}
              onClick={async () => {
                setSavingBrandIdentity(true);
                try {
                  const normalizedPrimary = normalizeHexColor(
                    primaryColor,
                    DEFAULT_PRIMARY_COLOR
                  );
                  await updateStoreConfigAdmin({
                    ...storeConfig,
                    brandNameEn: brandNameEn.trim(),
                    brandNameAr: brandNameAr.trim(),
                    browserTitleEn: browserTitleEn.trim(),
                    browserTitleAr: browserTitleAr.trim(),
                    defaultPageTitleEn: defaultPageTitleEn.trim(),
                    defaultPageTitleAr: defaultPageTitleAr.trim(),
                    siteDescriptionEn: siteDescriptionEn.trim(),
                    siteDescriptionAr: siteDescriptionAr.trim(),
                    logoUrl: logoUrl.trim(),
                    darkLogoUrl: darkLogoUrl.trim(),
                    faviconUrl: faviconUrl.trim(),
                    primaryColor: normalizedPrimary,
                    categoriesBtnLabelEn: categoriesBtnLabelEn.trim() || 'Safqah Categories',
                    categoriesBtnLabelAr: categoriesBtnLabelAr.trim() || 'أقسام صفقة',
                    categoriesBtnColor: categoriesBtnColor.trim() || normalizedPrimary,
                    categoriesBtnStyle,
                    contactEmail: contactEmail.trim(),
                    contactPhone: contactPhone.trim(),
                    contactAddress: contactAddress.trim(),
                    socialLinks: {
                      instagram: socialInstagram.trim(),
                      whatsapp: socialWhatsapp.trim(),
                      facebook: socialFacebook.trim(),
                    },
                  });
                  await refreshCatalog();
                  showToast(
                    isAr
                      ? 'تم حفظ الهوية والشعار والألوان وتطبيقها على المتجر بالكامل.'
                      : 'Brand identity, logo, and primary color applied site-wide!',
                    'success'
                  );
                } catch (err) {
                  const reason = err instanceof Error ? err.message : '';
                  showToast(
                    isAr
                      ? `فشل حفظ الهوية والألوان.${reason ? ` (${reason})` : ''}`
                      : `Failed saving brand identity.${reason ? ` (${reason})` : ''}`,
                    'error'
                  );
                } finally {
                  setSavingBrandIdentity(false);
                }
              }}
              className="w-full py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingBrandIdentity
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ الهوية والألوان'
                : 'Save Brand Identity & Colors'}
            </button>
          </div>

          {/* Right Column: Language Settings, Typography, Homepage Sections Order & Save */}
          <div className="lg:col-span-6 space-y-6">
            {/* Website Default Language & Switcher Control */}
            <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[var(--text-primary)] flex items-center gap-2">
                    <Globe className="w-5 h-5 text-[var(--text-primary)]" />
                    <span>
                      {isAr ? 'لغة الموقع وتفعيل التبديل' : 'Site Language & Switcher Control'}
                    </span>
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {isAr
                      ? 'تحكم في اللغة الافتراضية للمتجر وإمكانية تغيير اللغة للزوار.'
                      : 'Choose the default store language and whether visitors can switch languages.'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)] block">
                    {isAr ? 'تفعيل زر تغيير لغة الموقع' : 'Enable Language Switching'}
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)] block">
                    {allowLanguageSwitchInput
                      ? isAr
                        ? 'مفعّل: يظهر زر AR/EN للعملاء ويمكنهم التبديل بين اللغتين.'
                        : 'Enabled: AR/EN switcher is visible to all visitors.'
                      : isAr
                      ? 'معطّل: يختفي زر تغيير اللغة ويعمل المتجر باللغة الافتراضية فقط.'
                      : 'Disabled: Language switchers are hidden and only the default language is used.'}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowLanguageSwitchInput}
                  onClick={() => setAllowLanguageSwitchInput((v) => !v)}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                    allowLanguageSwitchInput ? 'bg-[var(--brand-primary)]' : 'bg-neutral-300 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-xs transition-all ${
                      allowLanguageSwitchInput
                        ? isAr
                          ? 'left-1'
                          : 'right-1'
                        : isAr
                        ? 'right-1'
                        : 'left-1'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                  {isAr ? 'اللغة الافتراضية للموقع' : 'Default Website Language'}
                </label>
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => setDefaultLanguageInput('ar')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      defaultLanguageInput === 'ar'
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    العربية (AR · RTL)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultLanguageInput('en')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      defaultLanguageInput === 'en'
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    English (EN · LTR)
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={savingLangSettings}
                onClick={async () => {
                  setSavingLangSettings(true);
                  const prevDefault = storeConfig.defaultLanguage || 'en';
                  try {
                    await updateStoreConfigAdmin({
                      shippingFee: Number(shippingFeeInput) || 20,
                      freeShippingThreshold: Number(freeThresholdInput) || 350,
                      seeded: catalogSeeded,
                      demoSeeded: storeConfig.demoSeeded,
                      brandNameEn: brandNameEn.trim(),
                      brandNameAr: brandNameAr.trim(),
                      browserTitleEn: browserTitleEn.trim(),
                      browserTitleAr: browserTitleAr.trim(),
                      defaultPageTitleEn: defaultPageTitleEn.trim(),
                      defaultPageTitleAr: defaultPageTitleAr.trim(),
                      siteDescriptionEn: siteDescriptionEn.trim(),
                      siteDescriptionAr: siteDescriptionAr.trim(),
                      logoUrl: logoUrl.trim(),
                      darkLogoUrl: darkLogoUrl.trim(),
                      faviconUrl: faviconUrl.trim(),
                      primaryColor: normalizeHexColor(primaryColor, DEFAULT_PRIMARY_COLOR),
                      contactEmail: contactEmail.trim(),
                      contactPhone: contactPhone.trim(),
                      contactAddress: contactAddress.trim(),
                      socialLinks: {
                        instagram: socialInstagram.trim(),
                        whatsapp: socialWhatsapp.trim(),
                        facebook: socialFacebook.trim(),
                      },
                      homeSections,
                      defaultCountryCode: defaultCountryInput,
                      arabicFontName: arabicFontName.trim() || 'Cairo',
                      arabicFontUrl: arabicFontUrl.trim(),
                      englishFontName: englishFontName.trim() || 'Outfit',
                      englishFontUrl: englishFontUrl.trim(),
                      categoriesBtnLabelEn: categoriesBtnLabelEn.trim() || 'Safqah Categories',
                      categoriesBtnLabelAr: categoriesBtnLabelAr.trim() || 'أقسام صفقة',
                      categoriesBtnColor: categoriesBtnColor.trim() || DEFAULT_PRIMARY_COLOR,
                      categoriesBtnStyle,
                      defaultLanguage: defaultLanguageInput,
                      allowLanguageSwitch: allowLanguageSwitchInput,
                      productTypes: productTypesList,
                      defaultProductView,
                      gridColsMobile,
                      gridColsDesktop,
                      paymentMethods: storeConfig.paymentMethods || DEFAULT_PAYMENT_METHODS,
                      merchantCommissionPercent: storeConfig.merchantCommissionPercent ?? 10,
                    });
                    await refreshCatalog();
                    if (allowLanguageSwitchInput && defaultLanguageInput !== prevDefault) {
                      setLang(defaultLanguageInput);
                    }
                    showToast(
                      isAr
                        ? 'تم حفظ إعدادات اللغة الافتراضية والتبديل بنجاح.'
                        : 'Website language settings saved!',
                      'success'
                    );
                  } catch {
                    showToast(
                      isAr ? 'فشل حفظ إعدادات اللغة.' : 'Failed to save language settings.',
                      'error'
                    );
                  } finally {
                    setSavingLangSettings(false);
                  }
                }}
                className="w-full py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingLangSettings
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ إعدادات اللغة'
                  : 'Save Language Settings'}
              </button>
            </div>

            {/* Custom AR/EN Typography */}
            <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
              <h2 className="font-display font-bold text-lg text-[var(--text-primary)] flex items-center gap-2">
                <Type className="w-5 h-5 text-[var(--text-primary)]" />
                <span>{isAr ? 'الخطوط المخصصة (عربي / إنجليزي)' : 'Custom Fonts (AR & EN)'}</span>
              </h2>

              <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-2.5">
                <span className="text-xs font-bold text-[var(--text-primary)] block">
                  {isAr ? 'الخط العربي (.woff2 / .ttf)' : 'Arabic Font (.woff2 / .ttf)'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={arabicFontName}
                    onChange={(e) => setArabicFontName(e.target.value)}
                    placeholder="Cairo"
                    className="px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                  />
                  <label className="px-3 py-2 rounded-xl bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold text-center cursor-pointer">
                    <Upload className="w-3.5 h-3.5 inline me-1" />
                    <span>{isAr ? 'رفع خط عربي' : 'Upload AR Font'}</span>
                    <input
                      type="file"
                      accept=".woff2,.woff,.ttf,.otf,font/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadStoreAsset(f, 'fonts');
                        setArabicFontUrl(url);
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={arabicFontUrl}
                  onChange={(e) => setArabicFontUrl(e.target.value)}
                  placeholder={isAr ? 'رابط الخط العربي...' : 'Arabic font URL...'}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
                <p
                  dir="rtl"
                  style={{
                    fontFamily: resolvedPreviewArFont
                      ? `'SafqaPreviewArabic', '${arabicFontName || 'Cairo'}', sans-serif`
                      : `'${arabicFontName || 'Cairo'}', sans-serif`,
                  }}
                  className="text-xs bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-xl px-3 py-2"
                >
                  معاينة العربية: {brandNameAr || 'صفقة'} — متجر شامل بتصميم عصري
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-2.5">
                <span className="text-xs font-bold text-[var(--text-primary)] block">
                  {isAr ? 'الخط الإنجليزي (.woff2 / .ttf)' : 'English Font (.woff2 / .ttf)'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={englishFontName}
                    onChange={(e) => setEnglishFontName(e.target.value)}
                    placeholder="Outfit"
                    className="px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                  />
                  <label className="px-3 py-2 rounded-xl bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold text-center cursor-pointer">
                    <Upload className="w-3.5 h-3.5 inline me-1" />
                    <span>{isAr ? 'رفع خط إنجليزي' : 'Upload EN Font'}</span>
                    <input
                      type="file"
                      accept=".woff2,.woff,.ttf,.otf,font/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadStoreAsset(f, 'fonts');
                        setEnglishFontUrl(url);
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={englishFontUrl}
                  onChange={(e) => setEnglishFontUrl(e.target.value)}
                  placeholder={isAr ? 'رابط الخط الإنجليزي...' : 'English font URL...'}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
                <p
                  dir="ltr"
                  style={{
                    fontFamily: resolvedPreviewEnFont
                      ? `'SafqaPreviewEnglish', '${englishFontName || 'Outfit'}', sans-serif`
                      : `'${englishFontName || 'Outfit'}', sans-serif`,
                  }}
                  className="text-xs bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-xl px-3 py-2"
                >
                  English Preview: {brandNameEn || 'Safqah'} — Multi-Category Commerce
                </p>
              </div>
            </div>

            {/* Product Display & Grid Columns Settings */}
            <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[var(--text-primary)] flex items-center gap-2">
                    <Grid className="w-5 h-5 text-[var(--text-primary)]" />
                    <span>
                      {isAr ? 'طريقة عرض المنتجات والشبكة' : 'Product Display & Grid Columns'}
                    </span>
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {isAr
                      ? 'حدد العرض الافتراضي للعملاء وعدد المنتجات في صف المربعات على الموبايل والكمبيوتر.'
                      : 'Set default storefront layout and grid columns on mobile and desktop.'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                  {isAr ? 'العرض الافتراضي في المتجر' : 'Default Storefront View'}
                </label>
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => setDefaultProductView('list')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      defaultProductView === 'list'
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <List className="w-4 h-4" />
                    <span>{isAr ? 'قائمة (منتج في الصف)' : 'List (1 per row)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultProductView('grid')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      defaultProductView === 'grid'
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Grid className="w-4 h-4" />
                    <span>{isAr ? 'مربعات (شبكة)' : 'Grid (Cards)'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    {isAr ? 'عدد المنتجات في الصف (موبايل)' : 'Grid Columns (Mobile)'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {([2, 3] as const).map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => setGridColsMobile(cols)}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          gridColsMobile === cols
                            ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-[var(--btn-ink-bg)]'
                            : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {cols} {isAr ? 'في الصف' : 'cols'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                    {isAr ? 'عدد المنتجات في الصف (كمبيوتر)' : 'Grid Columns (Desktop)'}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {([3, 4, 5, 6] as const).map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => setGridColsDesktop(cols)}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          gridColsDesktop === cols
                            ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-[var(--btn-ink-bg)]'
                            : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {cols}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={savingDisplaySettings}
                onClick={async () => {
                  setSavingDisplaySettings(true);
                  try {
                    await updateStoreConfigAdmin({
                      ...storeConfig,
                      shippingFee: Number(shippingFeeInput) || storeConfig.shippingFee,
                      freeShippingThreshold:
                        Number(freeThresholdInput) || storeConfig.freeShippingThreshold,
                      seeded: catalogSeeded,
                      demoSeeded: storeConfig.demoSeeded,
                      darkLogoUrl: storeConfig.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL,
                      primaryColor: normalizeHexColor(primaryColor, DEFAULT_PRIMARY_COLOR),
                      homeSections,
                      productTypes: productTypesList,
                      defaultProductView,
                      gridColsMobile,
                      gridColsDesktop,
                      paymentMethods: storeConfig.paymentMethods || DEFAULT_PAYMENT_METHODS,
                    });
                    await refreshCatalog();
                    showToast(
                      isAr
                        ? 'تم حفظ إعدادات عرض المنتجات أونلاين بنجاح.'
                        : 'Product display settings saved online.',
                      'success'
                    );
                  } catch {
                    showToast(
                      isAr ? 'تعذر حفظ إعدادات العرض.' : 'Failed to save display settings.',
                      'error'
                    );
                  } finally {
                    setSavingDisplaySettings(false);
                  }
                }}
                className="w-full py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingDisplaySettings
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ إعدادات عرض المنتجات'
                  : 'Save Display Settings'}
              </button>
            </div>

            {/* Homepage Sections Visibility & Order */}
            <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
              <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                {isAr
                  ? 'ترتيب وظهور أقسام الصفحة الرئيسية'
                  : 'Homepage Sections Order & Visibility'}
              </h2>
              <div className="space-y-2">
                {homeSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)]"
                  >
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sec.enabled}
                        onChange={(e) =>
                          setHomeSections((prev) =>
                            prev.map((x) =>
                              x.id === sec.id ? { ...x, enabled: e.target.checked } : x
                            )
                          )
                        }
                        className="accent-[var(--brand-primary)]"
                      />
                      <span>
                        {isAr ? SECTION_LABELS[sec.id].ar : SECTION_LABELS[sec.id].en}
                      </span>
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveHomeSection(idx, -1)}
                        className="p-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-secondary)] disabled:opacity-30 cursor-pointer"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === homeSections.length - 1}
                        onClick={() => moveHomeSection(idx, 1)}
                        className="p-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-secondary)] disabled:opacity-30 cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'المحافظة الافتراضية' : 'Default Governorate'}
                  </label>
                  <select
                    value={defaultCountryInput}
                    onChange={(e) => setDefaultCountryInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                  >
                    {countries
                      .filter((c) => !isLegacyForeignSeedDoc(c))
                      .map((c) => (
                        <option key={c.code} value={c.code}>
                          {isAr ? c.nameAr : c.nameEn}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'شحن افتراضي' : 'Default Shipping'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={shippingFeeInput}
                    onChange={(e) => setShippingFeeInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'حد الشحن المجاني' : 'Free Shipping ≥'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={freeThresholdInput}
                    onChange={(e) => setFreeThresholdInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    {isAr ? 'عمولة الموقع (%)' : 'Commission (%)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={commissionPercentInput}
                    onChange={(e) => setCommissionPercentInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-bold tabular-nums"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={savingWebsite}
                onClick={async () => {
                  setSavingWebsite(true);
                  try {
                    const parsedCommission = Math.min(
                      100,
                      Math.max(0, Number(commissionPercentInput) || 0)
                    );
                    await updateStoreConfigAdmin({
                      shippingFee: Number(shippingFeeInput) || 20,
                      freeShippingThreshold: Number(freeThresholdInput) || 350,
                      seeded: catalogSeeded,
                      demoSeeded: storeConfig.demoSeeded,
                      brandNameEn: brandNameEn.trim(),
                      brandNameAr: brandNameAr.trim(),
                      browserTitleEn: browserTitleEn.trim(),
                      browserTitleAr: browserTitleAr.trim(),
                      defaultPageTitleEn: defaultPageTitleEn.trim(),
                      defaultPageTitleAr: defaultPageTitleAr.trim(),
                      siteDescriptionEn: siteDescriptionEn.trim(),
                      siteDescriptionAr: siteDescriptionAr.trim(),
                      logoUrl: logoUrl.trim(),
                      darkLogoUrl: darkLogoUrl.trim(),
                      faviconUrl: faviconUrl.trim(),
                      primaryColor: normalizeHexColor(primaryColor, DEFAULT_PRIMARY_COLOR),
                      contactEmail: contactEmail.trim(),
                      contactPhone: contactPhone.trim(),
                      contactAddress: contactAddress.trim(),
                      socialLinks: {
                        instagram: socialInstagram.trim(),
                        whatsapp: socialWhatsapp.trim(),
                        facebook: socialFacebook.trim(),
                      },
                      homeSections,
                      defaultCountryCode: defaultCountryInput,
                      arabicFontName: arabicFontName.trim() || 'Cairo',
                      arabicFontUrl: arabicFontUrl.trim(),
                      englishFontName: englishFontName.trim() || 'Outfit',
                      englishFontUrl: englishFontUrl.trim(),
                      categoriesBtnLabelEn: categoriesBtnLabelEn.trim() || 'Safqah Categories',
                      categoriesBtnLabelAr: categoriesBtnLabelAr.trim() || 'أقسام صفقة',
                      categoriesBtnColor: categoriesBtnColor.trim() || DEFAULT_PRIMARY_COLOR,
                      categoriesBtnStyle,
                      defaultLanguage: defaultLanguageInput,
                      allowLanguageSwitch: allowLanguageSwitchInput,
                      productTypes: productTypesList,
                      defaultProductView,
                      gridColsMobile,
                      gridColsDesktop,
                      paymentMethods: storeConfig.paymentMethods || DEFAULT_PAYMENT_METHODS,
                      merchantCommissionPercent: parsedCommission,
                    });
                    const prevDefault = storeConfig.defaultLanguage || 'en';
                    await refreshCatalog();
                    if (allowLanguageSwitchInput && defaultLanguageInput !== prevDefault) {
                      setLang(defaultLanguageInput);
                    }
                    showToast(
                      isAr
                        ? 'تم حفظ كافة إعدادات الموقع والهوية والخطوط والأقسام بنجاح.'
                        : 'Website settings, brand identity, favicon & layout saved!',
                      'success'
                    );
                  } catch {
                    showToast(
                      isAr ? 'فشل حفظ إعدادات الموقع.' : 'Failed to save website settings.',
                      'error'
                    );
                  } finally {
                    setSavingWebsite(false);
                  }
                }}
                className="w-full py-3.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingWebsite
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ إعدادات الموقع بالكامل'
                  : 'Save All Website Settings'}
              </button>
            </div>
          </div>
        </div>
      )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* RICH ORDER DETAILS MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedOrderId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-order-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[var(--bg-card)] rounded-3xl shadow-2xl border border-[var(--border-color)]"
          >
            {/* Sticky Modal Header */}
            <div className="sticky top-0 z-10 bg-[var(--bg-card)]/95 backdrop-blur-md px-5 sm:px-7 py-4 border-b border-[var(--border-color)] flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2
                    id="admin-order-modal-title"
                    className="font-mono font-extrabold text-base sm:text-lg text-[var(--text-primary)]"
                  >
                    {selectedOrder.orderNumber}
                  </h2>
                  <StatusLabel status={selectedOrder.status} />
                </div>
                {formatOrderTimestamp(selectedOrder.createdAt) && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {formatOrderTimestamp(selectedOrder.createdAt)}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyOrderSummary(selectedOrder)}
                  className="px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'نسخ الملخص' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-6">
              {selectedOrder.status === 'AwaitingConfirmation' && (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
                    <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      <p className="font-bold">
                        {isAr
                          ? 'الطلب في انتظار تأكيد إيصال التحويل'
                          : 'Order awaiting payment receipt confirmation'}
                      </p>
                      <p className="text-amber-700 dark:text-amber-300">
                        {isAr
                          ? 'راجع صورة الإيصال أدناه ثم اضغط لاعتماد الطلب وتأكيد الدفع.'
                          : 'Review the transfer receipt below then click to confirm this order.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={updatingOrderId === selectedOrder.id}
                    onClick={() => void handleAdminOrderStatusChange(selectedOrder, 'Confirmed')}
                    className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isAr ? 'تأكيد الدفع واعتماد الطلب' : 'Confirm Payment & Order'}</span>
                  </button>
                </div>
              )}

              {/* 1. Quick Status Controls */}
              <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-4 space-y-2.5">
                <span className="text-xs font-bold text-[var(--text-secondary)] block">
                  {isAr ? 'تحديث حالة الطلب سريعاً' : 'Quick Order Status Update'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      'AwaitingConfirmation',
                      'Pending',
                      'Confirmed',
                      'Shipped',
                      'Delivered',
                      'Cancelled',
                    ] as OrderStatus[]
                  ).map((st) => {
                    const active = selectedOrder.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={updatingOrderId === selectedOrder.id || active}
                        onClick={() => void handleAdminOrderStatusChange(selectedOrder, st)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer disabled:cursor-default ${
                          active
                            ? st === 'Cancelled'
                              ? 'bg-red-600 text-white shadow-xs'
                              : 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-xs'
                            : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {t.statuses[st]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Customer Info & Direct Contact */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[var(--border-color)] p-4 space-y-3 bg-[var(--bg-elevated)]">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wide">
                    <User className="w-4 h-4 text-[var(--text-primary)]" />
                    <span>{isAr ? 'بيانات العميل' : 'Customer Details'}</span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-display font-bold text-base text-[var(--text-primary)]">
                      {selectedOrder.customerName}
                    </p>
                    {(selectedOrder.customerPhone || selectedOrder.shippingAddress.phone) && (
                      <p className="text-sm text-[var(--text-secondary)] flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        <span dir="ltr" className="font-mono">
                          {selectedOrder.customerPhone || selectedOrder.shippingAddress.phone}
                        </span>
                      </p>
                    )}
                    {selectedOrder.customerEmail &&
                      !isSyntheticPhoneEmail(selectedOrder.customerEmail) && (
                        <p className="text-xs text-[var(--text-secondary)] flex items-center gap-2 truncate">
                          <Mail className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          <span dir="ltr" className="truncate">
                            {selectedOrder.customerEmail}
                          </span>
                        </p>
                      )}
                  </div>

                  {/* Quick Contact Actions */}
                  {(() => {
                    const rawPhone =
                      selectedOrder.customerPhone || selectedOrder.shippingAddress.phone || '';
                    const waDigits = extractWhatsAppDigits(rawPhone);
                    const waText = encodeURIComponent(
                      isAr
                        ? `مرحباً ${selectedOrder.customerName}، بخصوص طلبك رقم ${selectedOrder.orderNumber} من متجر صفقة (${t.statuses[selectedOrder.status]}).`
                        : `Hello ${selectedOrder.customerName}, regarding your order ${selectedOrder.orderNumber} (${t.statuses[selectedOrder.status]}).`
                    );
                    if (!rawPhone && !waDigits) return null;
                    return (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {rawPhone && (
                          <a
                            href={`tel:${rawPhone}`}
                            className="px-3.5 py-2 rounded-xl bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{isAr ? 'اتصال' : 'Call'}</span>
                          </a>
                        )}
                        {waDigits && (
                          <a
                            href={`https://wa.me/${waDigits}?text=${waText}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{isAr ? 'مراسلة واتساب' : 'WhatsApp'}</span>
                          </a>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* 3. Delivery Address & GPS Pin */}
                <div className="rounded-2xl border border-[var(--border-color)] p-4 space-y-3 bg-[var(--bg-elevated)]">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wide">
                    <MapPin className="w-4 h-4 text-[var(--text-primary)]" />
                    <span>{isAr ? 'عنوان التوصيل' : 'Delivery Address'}</span>
                  </div>

                  <div className="text-sm text-[var(--text-primary)] space-y-1">
                    <p className="font-semibold">
                      {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.country}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {selectedOrder.shippingAddress.street}
                      {selectedOrder.shippingAddress.building
                        ? ` · ${isAr ? 'مبنى' : 'Bldg'} ${selectedOrder.shippingAddress.building}`
                        : ''}
                      {selectedOrder.shippingAddress.apartment
                        ? ` · ${isAr ? 'شقة/دور' : 'Apt/Floor'} ${selectedOrder.shippingAddress.apartment}`
                        : ''}
                    </p>
                    {selectedOrder.shippingAddress.landmark && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        <span className="font-semibold">
                          {isAr ? 'علامة مميزة:' : 'Landmark:'}
                        </span>{' '}
                        {selectedOrder.shippingAddress.landmark}
                      </p>
                    )}
                    {selectedOrder.shippingAddress.postalCode && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        <span className="font-semibold">
                          {isAr ? 'الرمز البريدي:' : 'Postal Code:'}
                        </span>{' '}
                        {selectedOrder.shippingAddress.postalCode}
                      </p>
                    )}
                  </div>

                  {typeof selectedOrder.shippingAddress.lat === 'number' &&
                    typeof selectedOrder.shippingAddress.lng === 'number' && (
                      <a
                        href={`https://www.google.com/maps?q=${selectedOrder.shippingAddress.lat},${selectedOrder.shippingAddress.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary)]/30 text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-semibold"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{isAr ? 'فتح الموقع على الخريطة' : 'Open Pin on Google Maps'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                </div>
              </div>

              {/* 4. Ordered Items Breakdown (What the Customer Wants!) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wide">
                    <Package className="w-4 h-4 text-[var(--text-primary)]" />
                    <span>
                      {isAr
                        ? `المنتجات المطلوبة (${selectedOrder.items.reduce((s, i) => s + (i.quantity || 1), 0)} قطعة)`
                        : `What the Customer Ordered (${selectedOrder.items.reduce((s, i) => s + (i.quantity || 1), 0)} items)`}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-color)] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-elevated)] overflow-hidden">
                  {selectedOrder.items.map((item, idx) => {
                    const catalogProduct = products.find((p) => p.id === item.productId);
                    return (
                      <div
                        key={`${selectedOrder.id}-item-${item.productId}-${idx}`}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-[var(--bg-secondary)] overflow-hidden shrink-0 border border-[var(--border-color)]">
                            <SneakerImage
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="space-y-1.5 min-w-0 flex-1">
                            <p className="font-display font-bold text-sm sm:text-base leading-snug text-[var(--text-primary)] line-clamp-2 break-words">
                              {item.name}
                            </p>
                            {catalogProduct?.sku && (
                              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                                SKU: {catalogProduct.sku}
                              </p>
                            )}
                            {(() => {
                              const vp = formatCartItemVariantParts(item, isAr);
                              return (
                                <div className="flex flex-wrap items-center gap-2">
                                  {vp.showSize && (
                                    <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]">
                                      {isAr ? 'المقاس / الخيار:' : 'Option:'} {vp.sizeText}
                                    </span>
                                  )}
                                  {vp.showColor && (
                                    <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                                      <span
                                        className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                                        style={{ backgroundColor: vp.colorHex }}
                                      />
                                      <span>{vp.colorName}</span>
                                    </span>
                                  )}
                                  <span className="px-2.5 py-1 rounded-lg bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold tabular-nums">
                                    {isAr ? 'الكمية:' : 'Qty:'} ×{item.quantity}
                                  </span>
                                </div>
                              );
                            })()}
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 ps-22 sm:ps-0">
                          <span className="text-xs text-[var(--text-muted)] tabular-nums">
                            {formatOrderMoney(selectedOrder, item.price)} × {item.quantity}
                          </span>
                          <span className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">
                            {formatOrderMoney(selectedOrder, item.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 5. Payment & Financial Summary */}
              <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-color)]">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                    {selectedOrder.paymentMethod === 'cod' ? (
                      <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <CreditCard className="w-4 h-4 text-[var(--text-primary)]" />
                    )}
                    <span>
                      {isAr ? 'طريقة الدفع:' : 'Payment Method:'}{' '}
                      {selectedOrder.paymentMethod === 'cod'
                        ? t.checkout.cod
                        : selectedOrder.paymentMethod === 'paypal'
                        ? t.checkout.paypal
                        : t.checkout.creditCard}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--text-secondary)]">{selectedOrder.paymentSummary}</span>
                    {selectedOrder.promoCode && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] font-mono text-[11px] font-bold">
                        {selectedOrder.promoCode}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span>{t.cart.subtotal}</span>
                    <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatOrderMoney(selectedOrder, selectedOrder.subtotal)}
                    </span>
                  </div>
                  {selectedOrder.discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>{t.checkout.discount}</span>
                      <span className="font-semibold tabular-nums">
                        -{formatOrderMoney(selectedOrder, selectedOrder.discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span>{t.cart.shipping}</span>
                    <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                      {selectedOrder.shippingFee === 0
                        ? t.cart.free
                        : formatOrderMoney(selectedOrder, selectedOrder.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[var(--border-color)] text-base font-extrabold text-[var(--text-primary)]">
                    <span>{t.cart.total}</span>
                    <span className="text-[var(--text-primary)] text-lg tabular-nums">
                      {formatOrderMoney(selectedOrder, selectedOrder.total)}
                    </span>
                  </div>
                </div>

                {selectedOrder.paymentReference && (
                  <p className="text-xs text-[var(--text-secondary)] pt-1">
                    <span className="font-bold">
                      {isAr ? 'المرجع / رقم المحول:' : 'Reference:'}
                    </span>{' '}
                    <span className="font-mono text-[var(--text-primary)]">{selectedOrder.paymentReference}</span>
                  </p>
                )}

                {selectedOrder.paymentReceiptUrl && (
                  <AdminReceiptBlock
                    rawUrl={selectedOrder.paymentReceiptUrl}
                    isAr={isAr}
                    onPreview={(url) => setReceiptPreviewUrl(url)}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE DEMO PRODUCTS MODAL */}
      {confirmDeleteDemo && (
        <div
          className="fixed inset-0 z-[80] bg-black/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingDemo && setConfirmDeleteDemo(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] rounded-3xl p-6 shadow-2xl border border-[var(--border-color)] space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                {isAr ? 'حذف المنتجات التجريبية؟' : 'Delete Demo Products?'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {isAr
                  ? `سيتم حذف ${demoCount} منتجاً مُعلماً كمنتجات تجريبية فقط، ولن يتم المساس بأي منتجات أضفتها أو أضافها التجار، ولن تُعاد إضافتها تلقائياً مرة أخرى.`
                  : `This will permanently delete ${demoCount} demo products only. Your own and merchant products will remain untouched, and demo items won't re-seed automatically.`}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingDemo}
                onClick={() => setConfirmDeleteDemo(false)}
                className="px-4 py-2.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingDemo}
                onClick={async () => {
                  setDeletingDemo(true);
                  try {
                    const count = await deleteDemoProductsAdmin();
                    await refreshCatalog();
                    setConfirmDeleteDemo(false);
                    showToast(
                      isAr
                        ? `تم حذف ${count} منتج تجريبي بنجاح.`
                        : `Deleted ${count} demo products.`,
                      'success'
                    );
                  } catch {
                    showToast(
                      isAr ? 'تعذر حذف المنتجات التجريبية.' : 'Failed to delete demo products.',
                      'error'
                    );
                  } finally {
                    setDeletingDemo(false);
                  }
                }}
                className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deletingDemo
                  ? isAr
                    ? 'جاري الحذف...'
                    : 'Deleting...'
                  : isAr
                  ? 'نعم، احذف التجريبية فقط'
                  : 'Yes, Delete Demo Only'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN RECEIPT PREVIEW MODAL */}
      {receiptPreviewUrl && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 dark:bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReceiptPreviewUrl(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-xl w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
                {isAr ? 'صورة إيصال التحويل' : 'Transfer Receipt Preview'}
              </h3>
              <button
                type="button"
                onClick={() => setReceiptPreviewUrl(null)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="w-8 h-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[78vh] overflow-auto rounded-2xl bg-[var(--bg-secondary)] flex items-center justify-center">
              <img
                src={receiptPreviewUrl}
                alt="Transfer receipt"
                className="w-full h-auto max-h-[75vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
      {/* PRODUCT DELETE CONFIRMATION MODAL */}
      <ProductDeleteConfirmModal
        product={deleteProductTarget}
        overlayId="admin-delete-product-modal"
        deleting={deletingProduct}
        isAr={isAr}
        formatPrice={formatPrice}
        getCategoryLabel={getCategoryLabel}
        onConfirm={handleConfirmDeleteProduct}
        onCancel={() => setDeleteProductTarget(null)}
      />
    </div>
  );
};
