import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  BarChart3,
  Check,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  Globe,
  ImagePlus,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Palette,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Type,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PRODUCT_TYPES,
  STUDIO_SNEAKER_IMAGES,
} from '../data/catalogSeed';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import {
  ALL_ADMIN_PERMISSIONS,
  deleteCategoryAdmin,
  deleteCountryAdmin,
  deleteOfferAdmin,
  deleteProductAdmin,
  fetchAllOrdersAdmin,
  fetchAllUsersAdmin,
  fetchSupportTicketsAdmin,
  saveCategoryAdmin,
  saveCountryAdmin,
  saveOfferAdmin,
  saveProductAdmin,
  seedCategoriesAndCountriesAdmin,
  updateOrderStatusAdmin,
  updateStoreConfigAdmin,
  updateUserRoleAndPermissionsAdmin,
  uploadCompressedCategoryBackground,
  uploadProductImage,
  uploadStoreAsset,
} from '../services/firestoreService';
import {
  AdminPermissionKey,
  CategoriesButtonStyle,
  Category,
  CategoryBackgroundMode,
  CategoryDesignVariant,
  CountrySetting,
  HomeSectionConfig,
  HomeSectionId,
  Offer,
  Order,
  OrderStatus,
  Product,
  ProductAttributes,
  ProductColor,
  ProductType,
  ProductTypeDefinition,
  ProductTypeFields,
  SupportTicket,
  UserProfile,
  UserRole,
} from '../types/store';
import {
  CURATED_BACKGROUND_COLORS,
  getBackgroundPresetsForType,
  resolveCategoryBackgroundBlur,
  resolveCategoryBackgroundOpacity,
  resolvePresetForCategory,
} from '../utils/categoryBackgrounds';
import { getDesignOptionsForType } from '../utils/categoryDesigns';
import { CATEGORY_ICON_OPTIONS, renderCategoryIcon } from '../utils/categoryIcons';
import { extractWhatsAppDigits, isSyntheticPhoneEmail } from '../utils/whatsapp';
import { BrandLogo } from './BrandLogo';
import { DepartmentBackgroundLayer } from './DepartmentBackgroundLayer';
import { DepartmentStorefront } from './DepartmentStorefront';
import { StatusLabel } from './OrdersPage';
import { SafqaCategoriesButton } from './SafqaCategoriesButton';
import { SneakerImage } from './SneakerImage';

type AdminTab =
  | 'analytics'
  | 'products'
  | 'categories'
  | 'categoryDesigns'
  | 'offers'
  | 'orders'
  | 'customers'
  | 'countries'
  | 'website';

const LayoutMiniWireframe: React.FC<{
  productType: ProductType;
  variant: CategoryDesignVariant;
  accent: string;
}> = ({ productType, variant, accent }) => {
  if (variant === 'layout_2') {
    if (productType === 'electronics') {
      return (
        <div className="h-24 rounded-2xl bg-[#0F172A] p-2.5 flex flex-col gap-1.5 border border-slate-800">
          <div className="flex gap-1.5 items-center">
            <div className="w-6 h-2 rounded bg-slate-600" />
            <div className="flex-1 h-2.5 rounded bg-slate-700" />
            <div className="flex-1 h-2.5 rounded bg-slate-700" />
          </div>
          <div className="grid grid-cols-3 gap-1 flex-1">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="rounded bg-white/10" />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5 h-4">
            <div className="rounded bg-white/20" />
            <div className="rounded bg-white/20" />
            <div className="rounded bg-white/20" />
          </div>
        </div>
      );
    }
    if (productType === 'clothing') {
      return (
        <div className="h-24 rounded-2xl bg-[#FAF7FB] p-2.5 grid grid-cols-12 gap-1.5 border border-neutral-200/70">
          <div className="col-span-7 rounded-xl relative overflow-hidden" style={{ backgroundColor: `${accent}30` }}>
            <div className="absolute bottom-1.5 inset-x-1.5 h-2.5 rounded bg-black/55" />
          </div>
          <div className="col-span-5 flex flex-col gap-1.5">
            <div className="flex-1 rounded-lg bg-white border border-neutral-200/70" />
            <div className="flex-1 rounded-lg bg-white border border-neutral-200/70" />
          </div>
        </div>
      );
    }
    if (productType === 'shoes') {
      return (
        <div className="h-24 rounded-2xl bg-[#F5F5F7] p-2.5 grid grid-cols-2 gap-2 border border-neutral-200/70">
          {[1, 2].map((n) => (
            <div key={n} className="rounded-xl bg-white p-1.5 flex flex-col justify-between">
              <div className="h-9 rounded-lg" style={{ backgroundColor: `${accent}22` }} />
              <div className="grid grid-cols-4 gap-0.5">
                {[1, 2, 3, 4].map((s) => (
                  <div key={s} className="h-2 rounded-xs bg-neutral-200" />
                ))}
              </div>
              <div className="h-2.5 rounded-full" style={{ backgroundColor: accent }} />
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="h-24 rounded-2xl bg-[#F5F5F7] p-2.5 flex flex-col gap-1.5 border border-neutral-200/70">
        <div className="h-4 rounded-lg" style={{ backgroundColor: `${accent}30` }} />
        {[1, 2].map((row) => (
          <div key={row} className="flex-1 grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((c) => (
              <div key={c} className="rounded-lg bg-white border border-neutral-200/70" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'layout_3') {
    if (productType === 'shoes') {
      return (
        <div className="h-24 rounded-2xl bg-[#111114] p-2.5 flex flex-col gap-1.5 border border-neutral-800">
          <div className="flex items-center justify-between">
            <div className="w-16 h-2 rounded-full" style={{ backgroundColor: accent }} />
            <div className="w-6 h-2 rounded-full bg-amber-400/70" />
          </div>
          <div className="flex-1 grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="rounded-xl bg-white/10 p-1 flex flex-col justify-between">
                <div className="flex-1 rounded-lg bg-white/15" />
                <div className="h-2 mt-1 rounded bg-white/30" />
              </div>
            ))}
          </div>
        </div>
      );
    }
    if (productType === 'clothing') {
      return (
        <div className="h-24 rounded-2xl bg-white p-2.5 grid grid-cols-3 gap-2 border border-neutral-200/70">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex flex-col gap-1">
              <div className="flex-1 rounded-lg" style={{ backgroundColor: `${accent}20` }} />
              <div className="flex gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
                <span className="w-2 h-2 rounded-full bg-neutral-900" />
                <span className="w-2 h-2 rounded-full bg-neutral-300" />
              </div>
              <div className="h-1.5 w-3/4 rounded bg-neutral-200" />
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="h-24 rounded-2xl bg-[#F5F5F7] p-2.5 flex flex-col justify-between gap-1.5 border border-neutral-200/70">
        {[1, 2, 3].map((row) => (
          <div key={row} className="flex-1 rounded-xl bg-white px-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded-md" style={{ backgroundColor: `${accent}28` }} />
              <div className="w-16 h-2 rounded bg-neutral-300" />
            </div>
            <div className="w-8 h-3 rounded-full" style={{ backgroundColor: accent }} />
          </div>
        ))}
      </div>
    );
  }

  // layout_1 default wireframes per type
  if (productType === 'supermarket') {
    return (
      <div className="h-24 rounded-2xl bg-[#F2FAF4] p-2 flex flex-col gap-1.5 border border-emerald-200/60">
        <div className="flex gap-1">
          {[1, 2, 3, 4].map((p) => (
            <div key={p} className="h-2.5 flex-1 rounded-full bg-white border border-emerald-200" />
          ))}
        </div>
        <div className="flex-1 grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((c) => (
            <div key={c} className="rounded-lg bg-white p-1 flex flex-col justify-between">
              <div className="h-7 rounded bg-emerald-50" />
              <div className="w-3 h-3 rounded-full ms-auto" style={{ backgroundColor: accent }} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (productType === 'clothing') {
    return (
      <div className="h-24 rounded-2xl bg-[#FAF7FB] p-2.5 grid grid-cols-4 gap-1.5 border border-neutral-200/70">
        {[1, 2, 3, 4].map((c) => (
          <div key={c} className="rounded-xl bg-white p-1 flex flex-col gap-1 border border-neutral-100">
            <div className="flex-1 rounded-lg" style={{ backgroundColor: `${accent}24` }} />
            <div className="h-1.5 rounded bg-neutral-300" />
          </div>
        ))}
      </div>
    );
  }
  if (productType === 'shoes') {
    return (
      <div className="h-24 rounded-2xl bg-[#F5F5F7] p-2.5 flex flex-col gap-1.5 border border-neutral-200/70">
        <div className="h-10 rounded-xl p-1.5 flex items-center justify-between" style={{ backgroundColor: accent }}>
          <div className="w-12 h-2.5 rounded bg-white/80" />
          <div className="w-8 h-6 rounded-lg bg-white/30" />
        </div>
        <div className="flex-1 grid grid-cols-3 gap-1.5">
          {[1, 2, 3].map((c) => (
            <div key={c} className="rounded-lg bg-white" />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="h-24 rounded-2xl bg-[#F5F5F7] p-2.5 flex flex-col gap-1.5 border border-neutral-200/70">
      <div className="h-5 rounded-lg" style={{ backgroundColor: accent }} />
      <div className="flex-1 grid grid-cols-3 gap-1.5">
        {[1, 2, 3].map((c) => (
          <div key={c} className="rounded-lg bg-white border border-neutral-200/70 p-1 flex flex-col justify-between">
            <div className="h-5 rounded bg-neutral-100" />
            <div className="h-1.5 w-2/3 rounded bg-neutral-300" />
          </div>
        ))}
      </div>
    </div>
  );
};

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
  viewAnalytics: { en: 'View Analytics', ar: 'عرض الإحصائيات' },
  manageAdmins: { en: 'Manage Admins & Roles', ar: 'إدارة المديرين والصلاحيات' },
};

const SECTION_LABELS: Record<HomeSectionId, { en: string; ar: string }> = {
  hero_offers: { en: 'Hero Offer Slider', ar: 'سلايدر العروض الرئيسي' },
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
    categories,
    countries,
    offers,
    storeConfig,
    catalogSeeded,
    publishLaunchCatalog,
    refreshCatalog,
    getCategoryLabel,
    productMatchesCategory,
    formatPrice,
    showToast,
    navigate,
    lang,
    setLang,
    t,
  } = useStore();

  const isAr = lang === 'ar';

  const availableTabs = useMemo(
    () =>
      [
        {
          id: 'analytics' as const,
          label: t.admin.tabAnalytics,
          icon: BarChart3,
          allowed: hasPermission('viewAnalytics'),
        },
        {
          id: 'products' as const,
          label: `${t.admin.tabProducts} (${products.length})`,
          icon: Package,
          allowed: hasPermission('manageProducts'),
        },
        {
          id: 'categories' as const,
          label: `${t.admin.tabCategories} (${categories.length})`,
          icon: LayoutGrid,
          allowed: hasPermission('manageCategories'),
        },
        {
          id: 'categoryDesigns' as const,
          label: t.admin.tabCategoryDesigns,
          icon: Sparkles,
          allowed: hasPermission('manageCategories'),
        },
        {
          id: 'offers' as const,
          label: `${t.admin.tabOffers} (${offers.length})`,
          icon: Tag,
          allowed: hasPermission('manageOffers'),
        },
        {
          id: 'orders' as const,
          label: t.admin.tabOrders,
          icon: Check,
          allowed: hasPermission('manageOrders'),
        },
        {
          id: 'customers' as const,
          label: t.admin.tabCustomers,
          icon: Users,
          allowed: hasPermission('manageCustomers') || hasPermission('manageAdmins'),
        },
        {
          id: 'countries' as const,
          label: `${t.admin.tabCountries} (${countries.length})`,
          icon: Globe,
          allowed: hasPermission('manageCountries'),
        },
        {
          id: 'website' as const,
          label: t.admin.tabWebsite,
          icon: Palette,
          allowed: hasPermission('manageWebsiteSettings'),
        },
      ].filter((x) => x.allowed),
    [categories.length, countries.length, hasPermission, offers.length, products.length, t.admin]
  );

  const [tab, setTab] = useState<AdminTab>(() => availableTabs[0]?.id || 'analytics');
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  // Keep active tab valid when permissions change
  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((a) => a.id === tab)) {
      setTab(availableTabs[0].id);
    }
  }, [availableTabs, tab]);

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
  const [pSizes, setPSizes] = useState<string[]>(['9', '9.5', '10', '10.5']);
  const [customOptionInput, setCustomOptionInput] = useState('');
  const [pColors, setPColors] = useState<ProductColor[]>([
    { name: 'Red', hex: '#DF1B33' },
    { name: 'Black', hex: '#111114' },
  ]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#2563EB');
  const [pImages, setPImages] = useState<string[]>([STUDIO_SNEAKER_IMAGES[0].url]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [pStatus, setPStatus] = useState<'published' | 'draft'>('published');
  const [pAvailability, setPAvailability] = useState<'in_stock' | 'out_of_stock' | 'preorder'>(
    'in_stock'
  );
  const [pSortOrder, setPSortOrder] = useState('10');
  const [pAttrMaterial, setPAttrMaterial] = useState('');
  const [pAttrWeight, setPAttrWeight] = useState('');
  const [pAttrVolume, setPAttrVolume] = useState('');
  const [pAttrExpiry, setPAttrExpiry] = useState('');
  const [pAttrModel, setPAttrModel] = useState('');
  const [pAttrWarranty, setPAttrWarranty] = useState('');
  const [pAttrSpecs, setPAttrSpecs] = useState('');
  const [pSeoTitle, setPSeoTitle] = useState('');
  const [pSeoDescription, setPSeoDescription] = useState('');
  const [pSeoKeywords, setPSeoKeywords] = useState('');
  const [pFeatured, setPFeatured] = useState(true);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pActive, setPActive] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  // -------------------------------------------------------------------------
  // Category Editor State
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
  const [cAccent, setCAccent] = useState('#DF1B33');
  const [cProdType, setCProdType] = useState<ProductType>('general');
  const [cSubcategoriesText, setCSubcategoriesText] = useState('');
  const [cSortOrder, setCSortOrder] = useState('1');
  const [cDesignVariant, setCDesignVariant] = useState<CategoryDesignVariant>('layout_1');
  const [cActive, setCActive] = useState(true);
  const [cShowOnHome, setCShowOnHome] = useState(true);
  const [savingCat, setSavingCat] = useState(false);
  const [seedingTaxonomy, setSeedingTaxonomy] = useState(false);

  // Category Designs Studio State
  const [designCatId, setDesignCatId] = useState<string>(() => categories[0]?.id || '');
  const [draftDesignVariant, setDraftDesignVariant] = useState<CategoryDesignVariant>('layout_1');
  const [draftDesignAccent, setDraftDesignAccent] = useState('#DF1B33');
  const [draftDesignBanner, setDraftDesignBanner] = useState('');
  const [draftBgMode, setDraftBgMode] = useState<CategoryBackgroundMode>('preset');
  const [draftBgPreset, setDraftBgPreset] = useState<string>('auto');
  const [draftBgValue, setDraftBgValue] = useState<string>('');
  const [draftBgOpacity, setDraftBgOpacity] = useState<number>(88);
  const [draftBgBlur, setDraftBgBlur] = useState<number>(0);
  const [bgUploadPct, setBgUploadPct] = useState<number | null>(null);
  const [bgCompressNote, setBgCompressNote] = useState<string | null>(null);
  const [savingCategoryDesign, setSavingCategoryDesign] = useState(false);
  const [designPreviewOpen, setDesignPreviewOpen] = useState(false);

  // -------------------------------------------------------------------------
  // Offer Editor State (Create + Edit)
  // -------------------------------------------------------------------------
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [oTitle, setOTitle] = useState('');
  const [oSubtitle, setOSubtitle] = useState('');
  const [oType, setOType] = useState<'product' | 'standalone'>('product');
  const [oCode, setOCode] = useState('');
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
  // Country Editor State
  // -------------------------------------------------------------------------
  const [editingCountryId, setEditingCountryId] = useState<string | null>(null);
  const [showCountryForm, setShowCountryForm] = useState(false);
  const [ctCode, setCtCode] = useState('EG');
  const [ctNameEn, setCtNameEn] = useState('');
  const [ctNameAr, setCtNameAr] = useState('');
  const [ctFlag, setCtFlag] = useState('🇪🇬');
  const [ctDialCode, setCtDialCode] = useState('+20');
  const [ctCurrCode, setCtCurrCode] = useState('EGP');
  const [ctCurrSymbol, setCtCurrSymbol] = useState('EGP');
  const [ctShippingFee, setCtShippingFee] = useState('25');
  const [ctFreeThreshold, setCtFreeThreshold] = useState('350');
  const [ctMinOrder, setCtMinOrder] = useState('20');
  const [ctLat, setCtLat] = useState('30.0444');
  const [ctLng, setCtLng] = useState('31.2357');
  const [ctRadiusKm, setCtRadiusKm] = useState('500');
  const [ctZonesText, setCtZonesText] = useState('Cairo, Giza, Alexandria');
  const [ctAllowReg, setCtAllowReg] = useState(true);
  const [ctAllowOrders, setCtAllowOrders] = useState(true);
  const [ctActive, setCtActive] = useState(true);
  const [ctSortOrder, setCtSortOrder] = useState('1');
  const [savingCountry, setSavingCountry] = useState(false);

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
  const [defaultCountryInput, setDefaultCountryInput] = useState(
    storeConfig.defaultCountryCode || 'EG'
  );
  const [brandNameEn, setBrandNameEn] = useState(storeConfig.brandNameEn || 'Safqa');
  const [brandNameAr, setBrandNameAr] = useState(storeConfig.brandNameAr || 'صفقة');
  const [browserTitleEn, setBrowserTitleEn] = useState(
    storeConfig.browserTitleEn || 'Safqa · Multi-Category Store'
  );
  const [browserTitleAr, setBrowserTitleAr] = useState(
    storeConfig.browserTitleAr || 'صفقة · متجر صفقة الشامل'
  );
  const [defaultPageTitleEn, setDefaultPageTitleEn] = useState(
    storeConfig.defaultPageTitleEn || 'Shop Smart Deals'
  );
  const [defaultPageTitleAr, setDefaultPageTitleAr] = useState(
    storeConfig.defaultPageTitleAr || 'تسوق أفضل العروض'
  );
  const [siteDescriptionEn, setSiteDescriptionEn] = useState(
    storeConfig.siteDescriptionEn || ''
  );
  const [siteDescriptionAr, setSiteDescriptionAr] = useState(
    storeConfig.siteDescriptionAr || ''
  );
  const [logoUrl, setLogoUrl] = useState(storeConfig.logoUrl || '');
  const [faviconUrl, setFaviconUrl] = useState(storeConfig.faviconUrl || '');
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
    storeConfig.categoriesBtnLabelEn || 'Safqa Categories'
  );
  const [categoriesBtnLabelAr, setCategoriesBtnLabelAr] = useState(
    storeConfig.categoriesBtnLabelAr || 'أقسام صفقة'
  );
  const [categoriesBtnColor, setCategoriesBtnColor] = useState(
    storeConfig.categoriesBtnColor || '#DF1B33'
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
  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>(
    storeConfig.homeSections && storeConfig.homeSections.length > 0
      ? storeConfig.homeSections
      : DEFAULT_HOME_SECTIONS
  );
  const [assetUploadPct, setAssetUploadPct] = useState<string | null>(null);
  const [savingWebsite, setSavingWebsite] = useState(false);

  const resolvedPreviewLogo = useResolvedAssetUrl(logoUrl);
  const resolvedPreviewFavicon = useResolvedAssetUrl(faviconUrl);
  const resolvedPreviewArFont = useResolvedAssetUrl(arabicFontUrl);
  const resolvedPreviewEnFont = useResolvedAssetUrl(englishFontUrl);

  const loadAdminRecords = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdminData(true);
    try {
      const promises: Promise<unknown>[] = [];
      if (hasPermission('manageOrders') || hasPermission('viewAnalytics')) {
        promises.push(fetchAllOrdersAdmin().then(setAdminOrders));
      }
      if (hasPermission('manageCustomers') || hasPermission('manageAdmins')) {
        promises.push(fetchAllUsersAdmin().then(setAdminUsers));
        promises.push(fetchSupportTicketsAdmin().then(setTickets));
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

  useEffect(() => {
    void loadAdminRecords();
  }, [loadAdminRecords]);

  useEffect(() => {
    setShippingFeeInput(String(storeConfig.shippingFee));
    setFreeThresholdInput(String(storeConfig.freeShippingThreshold));
    setDefaultCountryInput(storeConfig.defaultCountryCode || 'EG');
    setBrandNameEn(storeConfig.brandNameEn || 'Safqa');
    setBrandNameAr(storeConfig.brandNameAr || 'صفقة');
    setBrowserTitleEn(storeConfig.browserTitleEn || 'Safqa · Multi-Category Store');
    setBrowserTitleAr(storeConfig.browserTitleAr || 'صفقة · متجر صفقة الشامل');
    setDefaultPageTitleEn(storeConfig.defaultPageTitleEn || 'Shop Smart Deals');
    setDefaultPageTitleAr(storeConfig.defaultPageTitleAr || 'تسوق أفضل العروض');
    setSiteDescriptionEn(storeConfig.siteDescriptionEn || '');
    setSiteDescriptionAr(storeConfig.siteDescriptionAr || '');
    setLogoUrl(storeConfig.logoUrl || '');
    setFaviconUrl(storeConfig.faviconUrl || '');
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
    setCategoriesBtnLabelEn(storeConfig.categoriesBtnLabelEn || 'Safqa Categories');
    setCategoriesBtnLabelAr(storeConfig.categoriesBtnLabelAr || 'أقسام صفقة');
    setCategoriesBtnColor(storeConfig.categoriesBtnColor || '#DF1B33');
    setCategoriesBtnStyle(storeConfig.categoriesBtnStyle || 'accent');
    setDefaultLanguageInput(storeConfig.defaultLanguage === 'ar' ? 'ar' : 'en');
    setAllowLanguageSwitchInput(storeConfig.allowLanguageSwitch !== false);
    setHomeSections(
      storeConfig.homeSections && storeConfig.homeSections.length > 0
        ? [...storeConfig.homeSections].sort((a, b) => a.sortOrder - b.sortOrder)
        : DEFAULT_HOME_SECTIONS
    );
  }, [storeConfig]);

  useEffect(() => {
    if (categories.length === 0) return;
    const match = categories.find((c) => c.id === designCatId) || categories[0];
    if (match.id !== designCatId) {
      setDesignCatId(match.id);
    }
    setDraftDesignVariant(match.designVariant || 'layout_1');
    setDraftDesignAccent(match.accentColor || '#DF1B33');
    setDraftDesignBanner(match.bannerImage || '');
    setDraftBgMode(match.backgroundMode || 'preset');
    setDraftBgPreset(match.backgroundPreset || 'auto');
    setDraftBgValue(match.backgroundValue || '');
    setDraftBgOpacity(resolveCategoryBackgroundOpacity(match));
    setDraftBgBlur(resolveCategoryBackgroundBlur(match));
    setBgCompressNote(null);
  }, [categories, designCatId]);

  const analytics = useMemo(() => {
    const validOrders = adminOrders.filter((o) => o.status !== 'Cancelled');
    const totalRevenue = validOrders.reduce((s, o) => s + (o.total || 0), 0);
    const avgOrder = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
    const lowStock = products.filter((p) => p.stock <= 5);

    const catMap: Record<string, { label: string; amount: number }> = {};
    categories.forEach((c) => {
      catMap[c.id] = { label: isAr ? c.nameAr : c.nameEn, amount: 0 };
    });

    validOrders.forEach((order) => {
      order.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) return;
        const matchedCat = categories.find((c) => productMatchesCategory(prod, c.id));
        const key = matchedCat ? matchedCat.id : prod.category || 'General';
        if (!catMap[key]) {
          catMap[key] = { label: getCategoryLabel(key), amount: 0 };
        }
        catMap[key].amount += item.price * item.quantity;
      });
    });

    const categoryRows = Object.entries(catMap)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.amount - a.amount);
    const maxCatSale = Math.max(1, ...categoryRows.map((r) => r.amount));

    return {
      totalRevenue,
      totalOrders: adminOrders.length,
      pendingOrders: adminOrders.filter((o) => o.status === 'Pending').length,
      avgOrder,
      lowStock,
      categoryRows,
      maxCatSale,
    };
  }, [adminOrders, categories, getCategoryLabel, isAr, productMatchesCategory, products]);

  if (!isAdmin || availableTabs.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-red-50 text-[#DF1B33] mx-auto flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-2xl text-[#111114]">
          {isAr ? 'صلاحية الإدارة مطلوبة' : 'Admin Access Required'}
        </h1>
        <p className="text-sm text-neutral-500">
          {isAr
            ? 'هذه اللوحة مخصصة لمديري متجر صفقة (Safqa) الموثقين فقط.'
            : 'This studio is restricted to verified Safqa · صفقة administrators.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="px-6 py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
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
        brandNameEn: storeConfig.brandNameEn || 'Safqa',
        brandNameAr: storeConfig.brandNameAr || 'صفقة',
        browserTitleEn: storeConfig.browserTitleEn || 'Safqa · Multi-Category Store',
        browserTitleAr: storeConfig.browserTitleAr || 'صفقة · متجر صفقة الشامل',
        defaultPageTitleEn: storeConfig.defaultPageTitleEn || 'Shop Smart Deals',
        defaultPageTitleAr: storeConfig.defaultPageTitleAr || 'تسوق أفضل العروض',
        siteDescriptionEn: storeConfig.siteDescriptionEn || '',
        siteDescriptionAr: storeConfig.siteDescriptionAr || '',
        logoUrl: storeConfig.logoUrl || '',
        faviconUrl: storeConfig.faviconUrl || '',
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
        categoriesBtnLabelEn: storeConfig.categoriesBtnLabelEn || 'Safqa Categories',
        categoriesBtnLabelAr: storeConfig.categoriesBtnLabelAr || 'أقسام صفقة',
        categoriesBtnColor: storeConfig.categoriesBtnColor || '#DF1B33',
        categoriesBtnStyle: storeConfig.categoriesBtnStyle || 'accent',
        defaultLanguage: storeConfig.defaultLanguage || 'en',
        allowLanguageSwitch: storeConfig.allowLanguageSwitch !== false,
        productTypes: nextTypes,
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
  const openNewProductForm = () => {
    const defaultCat = categories[0];
    const defaultBaseType = defaultCat?.productType || 'general';
    const matchedTypeDef =
      activeProductTypes.find(
        (pt) => pt.id === defaultBaseType || pt.baseType === defaultBaseType
      ) ||
      activeProductTypes[0] ||
      DEFAULT_PRODUCT_TYPES[0];
    setEditingProductId(null);
    setPName('');
    setPSubtitle('');
    setPDescription('');
    setPBrand('');
    setPSku('');
    setPProductTypeId(matchedTypeDef.id);
    setPCategoryId(defaultCat?.id || '');
    setPSubcategory(defaultCat?.subcategories?.[0] || '');
    setPPrice('100');
    setPComparePrice('120');
    setPStock('25');
    setPSizes((matchedTypeDef.optionPresets || ['Standard']).slice(0, 4));
    setPColors([
      { name: 'Black', hex: '#111114' },
      { name: 'Red', hex: '#DF1B33' },
    ]);
    setPImages([STUDIO_SNEAKER_IMAGES[0].url]);
    setPStatus('published');
    setPAvailability('in_stock');
    setPSortOrder(String(products.length + 1));
    setPAttrMaterial('');
    setPAttrWeight('');
    setPAttrVolume('');
    setPAttrExpiry('');
    setPAttrModel('');
    setPAttrWarranty('');
    setPAttrSpecs('');
    setPSeoTitle('');
    setPSeoDescription('');
    setPSeoKeywords('');
    setPFeatured(true);
    setPBestSeller(false);
    setPActive(true);
    setShowProductForm(true);
  };

  const openEditProductForm = (p: Product) => {
    const resolvedTypeId = p.attributes?.customTypeId || p.productType || 'shoes';
    setEditingProductId(p.id);
    setPName(p.name);
    setPSubtitle(p.subtitle);
    setPDescription(p.description);
    setPBrand(p.brand || '');
    setPSku(p.sku || '');
    setPProductTypeId(resolvedTypeId);
    setPCategoryId(p.categoryId || p.category);
    setPSubcategory(p.subcategory || p.category || '');
    setPPrice(String(p.price));
    setPComparePrice(String(p.compareAtPrice || 0));
    setPStock(String(p.stock));
    setPSizes(p.sizes || []);
    setPColors(p.colors || []);
    setPImages(p.images || []);
    setPStatus(p.status || (p.active ? 'published' : 'draft'));
    setPAvailability(p.availability || (p.stock > 0 ? 'in_stock' : 'out_of_stock'));
    setPSortOrder(String(p.sortOrder ?? 10));
    setPAttrMaterial(p.attributes?.material || '');
    setPAttrWeight(p.attributes?.weight || '');
    setPAttrVolume(p.attributes?.volume || '');
    setPAttrExpiry(p.attributes?.expiryDate || '');
    setPAttrModel(p.attributes?.model || '');
    setPAttrWarranty(p.attributes?.warranty || '');
    setPAttrSpecs(p.attributes?.specs || '');
    setPSeoTitle(p.seoTitle || '');
    setPSeoDescription(p.seoDescription || '');
    setPSeoKeywords(p.seoKeywords || '');
    setPFeatured(p.featured);
    setPBestSeller(p.bestSeller);
    setPActive(p.active);
    setShowProductForm(true);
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

    const isNew = !editingProductId;
    const id =
      editingProductId ||
      `safqa-${pName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'prod'}-${Date.now().toString().slice(-4)}`;

    const existingProd = products.find((p) => p.id === id);
    const matchedCat = categories.find(
      (c) => c.id === pCategoryId || c.nameEn === pCategoryId
    );
    const cleanAttributes: ProductAttributes = {};
    if (pAttrMaterial.trim()) cleanAttributes.material = pAttrMaterial.trim();
    if (pAttrWeight.trim()) cleanAttributes.weight = pAttrWeight.trim();
    if (pAttrVolume.trim()) cleanAttributes.volume = pAttrVolume.trim();
    if (pAttrExpiry.trim()) cleanAttributes.expiryDate = pAttrExpiry.trim();
    if (pAttrModel.trim()) cleanAttributes.model = pAttrModel.trim();
    if (pAttrWarranty.trim()) cleanAttributes.warranty = pAttrWarranty.trim();
    if (pAttrSpecs.trim()) cleanAttributes.specs = pAttrSpecs.trim();
    cleanAttributes.customTypeId = selectedProductTypeDef.id;

    setSavingProduct(true);
    try {
      await saveProductAdmin(
        {
          id,
          name: pName.trim(),
          subtitle: pSubtitle.trim() || matchedCat?.nameEn || 'Safqa Product',
          description: pDescription.trim(),
          category: pSubcategory.trim() || matchedCat?.nameEn || pCategoryId || 'General',
          categoryId: matchedCat?.id || pCategoryId,
          subcategory: pSubcategory.trim(),
          brand: pBrand.trim(),
          sku: pSku.trim(),
          productType: selectedProductTypeDef.baseType,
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
          colors:
            pColors.length > 0 ? pColors : [{ name: 'Default', hex: '#111114' }],
          sizes: pSizes.length > 0 ? pSizes : ['Standard'],
          featured: pFeatured,
          bestSeller: pBestSeller,
          active: pStatus === 'published' && pActive,
          rating: existingProd?.rating ?? 4.8,
          soldCount: existingProd?.soldCount ?? 0,
        },
        isNew
      );
      await refreshCatalog();
      setShowProductForm(false);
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
  // Category Handlers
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
    setCAccent('#DF1B33');
    setCProdType('general');
    setCSubcategoriesText('');
    setCSortOrder(String(categories.length + 1));
    setCDesignVariant('layout_1');
    setCActive(true);
    setCShowOnHome(true);
    setShowCatForm(true);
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
    setCAccent(cat.accentColor || '#DF1B33');
    setCProdType(cat.productType || 'general');
    setCSubcategoriesText((cat.subcategories || []).join(', '));
    setCSortOrder(String(cat.sortOrder ?? 1));
    setCDesignVariant(cat.designVariant || 'layout_1');
    setCActive(cat.active);
    setCShowOnHome(cat.showOnHome);
    setShowCatForm(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cNameEn.trim() || !cNameAr.trim()) return;
    setSavingCat(true);
    const isNew = !editingCatId;
    const id =
      editingCatId ||
      `cat-${cNameEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'dept'}-${Date.now().toString().slice(-4)}`;
    try {
      const existingCat = editingCatId
        ? categories.find((c) => c.id === editingCatId)
        : undefined;
      await saveCategoryAdmin(
        {
          id,
          nameEn: cNameEn.trim(),
          nameAr: cNameAr.trim(),
          descriptionEn: cDescEn.trim(),
          descriptionAr: cDescAr.trim(),
          iconName: cIconName,
          iconUrl: cIconUrl.trim(),
          bannerImage: cBannerUrl.trim(),
          accentColor: cAccent,
          productType: cProdType,
          designVariant: cDesignVariant,
          backgroundMode: existingCat?.backgroundMode || 'preset',
          backgroundPreset: existingCat?.backgroundPreset || 'auto',
          backgroundValue: existingCat?.backgroundValue || '',
          backgroundOpacity: existingCat?.backgroundOpacity ?? 88,
          backgroundBlur: existingCat?.backgroundBlur ?? 0,
          subcategories: cSubcategoriesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          sortOrder: Math.max(0, Number(cSortOrder) || 1),
          active: cActive,
          showOnHome: cShowOnHome,
        },
        isNew
      );
      await refreshCatalog();
      setShowCatForm(false);
      showToast(isAr ? 'تم حفظ القسم بنجاح.' : 'Category saved.', 'success');
    } catch {
      showToast(isAr ? 'تعذر حفظ القسم.' : 'Failed to save category.', 'error');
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
    setOCode('');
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

  const openEditOffer = (offer: Offer) => {
    setEditingOfferId(offer.id);
    setOTitle(offer.title);
    setOSubtitle(offer.subtitle);
    setOType(offer.offerType || (offer.productId ? 'product' : 'standalone'));
    setOCode(offer.code || '');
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
          code: oCode.trim().toUpperCase(),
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
  // Country Handlers
  // -------------------------------------------------------------------------
  const openNewCountryForm = () => {
    setEditingCountryId(null);
    setCtCode('');
    setCtNameEn('');
    setCtNameAr('');
    setCtFlag('🌍');
    setCtDialCode('+');
    setCtCurrCode('USD');
    setCtCurrSymbol('$');
    setCtShippingFee('20');
    setCtFreeThreshold('300');
    setCtMinOrder('20');
    setCtLat('30.0444');
    setCtLng('31.2357');
    setCtRadiusKm('400');
    setCtZonesText('');
    setCtAllowReg(true);
    setCtAllowOrders(true);
    setCtActive(true);
    setCtSortOrder(String(countries.length + 1));
    setShowCountryForm(true);
  };

  const openEditCountryForm = (c: CountrySetting) => {
    setEditingCountryId(c.id);
    setCtCode(c.code);
    setCtNameEn(c.nameEn);
    setCtNameAr(c.nameAr);
    setCtFlag(c.flag);
    setCtDialCode(c.dialCode);
    setCtCurrCode(c.currencyCode);
    setCtCurrSymbol(c.currencySymbol);
    setCtShippingFee(String(c.shippingFee));
    setCtFreeThreshold(String(c.freeShippingThreshold));
    setCtMinOrder(String(c.minOrderAmount));
    setCtLat(String(c.centerLat));
    setCtLng(String(c.centerLng));
    setCtRadiusKm(String(c.deliveryRadiusKm));
    setCtZonesText((c.deliveryZones || []).join(', '));
    setCtAllowReg(c.allowRegistration);
    setCtAllowOrders(c.allowOrders);
    setCtActive(c.active);
    setCtSortOrder(String(c.sortOrder ?? 1));
    setShowCountryForm(true);
  };

  const handleSaveCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = ctCode.trim().toUpperCase();
    const cleanNameEn = ctNameEn.trim();
    const cleanNameAr = ctNameAr.trim();

    if (!cleanCode || !cleanNameEn || !cleanNameAr) {
      showToast(
        isAr
          ? 'يرجى إدخال رمز الدولة والاسم بالعربية والإنجليزية.'
          : 'Please enter country ISO code and both Arabic & English names.',
        'error'
      );
      return;
    }

    if (!/^[A-Z0-9]{2,5}$/.test(cleanCode)) {
      showToast(
        isAr
          ? 'رمز الدولة (ISO) يجب أن يكون من 2 إلى 5 أحرف إنجليزية مثل EG أو SA أو JO.'
          : 'Country ISO code must be 2–5 Latin letters/digits (e.g., EG, SA, JO).',
        'error'
      );
      return;
    }

    const cleanDial = ctDialCode.trim();
    if (!cleanDial || cleanDial === '+') {
      showToast(
        isAr
          ? 'يرجى إدخال كود الهاتف الدولي مثل +20 أو +966.'
          : 'Please enter the international dial code (e.g., +20 or +966).',
        'error'
      );
      return;
    }

    setSavingCountry(true);
    const isNew = !editingCountryId;
    const baseId = `country-${cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
    const id =
      editingCountryId ||
      (countries.some((c) => c.id === baseId)
        ? `${baseId}-${Date.now().toString(36)}`
        : baseId);

    const parsedLat = Number(ctLat);
    const parsedLng = Number(ctLng);

    try {
      await saveCountryAdmin(
        {
          id,
          code: cleanCode,
          nameEn: cleanNameEn,
          nameAr: cleanNameAr,
          flag: ctFlag.trim() || '🌍',
          dialCode: cleanDial.startsWith('+') ? cleanDial : `+${cleanDial}`,
          currencyCode: ctCurrCode.trim().toUpperCase() || 'USD',
          currencySymbol: ctCurrSymbol.trim() || '$',
          shippingFee: Math.max(0, Number(ctShippingFee) || 0),
          freeShippingThreshold: Math.max(0, Number(ctFreeThreshold) || 0),
          minOrderAmount: Math.max(0, Number(ctMinOrder) || 0),
          centerLat: Number.isFinite(parsedLat) ? parsedLat : 30.0444,
          centerLng: Number.isFinite(parsedLng) ? parsedLng : 31.2357,
          deliveryRadiusKm: Math.max(1, Number(ctRadiusKm) || 400),
          deliveryZones: ctZonesText
            .split(',')
            .map((z) => z.trim())
            .filter(Boolean),
          allowRegistration: ctAllowReg,
          allowOrders: ctAllowOrders,
          active: ctActive,
          sortOrder: Math.max(0, Math.floor(Number(ctSortOrder) || 1)),
        },
        isNew
      );
      await refreshCatalog();
      setShowCountryForm(false);
      showToast(isAr ? 'تم حفظ إعدادات الدولة.' : 'Country settings saved.', 'success');
    } catch (err) {
      console.error('Save country error:', err);
      const rawMsg = err instanceof Error ? err.message : '';
      const isPerm = rawMsg.includes('Missing or insufficient permissions') || rawMsg.includes('permission-denied');
      showToast(
        isPerm
          ? isAr
            ? 'تعذر حفظ الدولة بسبب صلاحيات قاعدة البيانات أو عدم تطابق الحقول. تأكد من إدخال كافة الحقول بشكل صحيح.'
            : 'Permission or validation error while saving country. Verify your admin access and field values.'
          : isAr
          ? 'تعذر حفظ الدولة. يرجى مراجعة البيانات والمحاولة مرة أخرى.'
          : 'Failed to save country. Please check the fields and try again.',
        'error'
      );
    } finally {
      setSavingCountry(false);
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
    (ord: Order, amount: number) => {
      if (ord.currencySymbol) {
        return `${ord.currencySymbol} ${Number(amount || 0).toLocaleString(isAr ? 'ar-EG' : 'en-US')}`;
      }
      return formatPrice(amount);
    },
    [formatPrice, isAr]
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
        await updateOrderStatusAdmin(ord.id, nextStatus);
        setAdminOrders((prev) =>
          prev.map((item) => (item.id === ord.id ? { ...item, status: nextStatus } : item))
        );
        showToast(
          isAr
            ? `تم تحديث حالة الطلب ${ord.orderNumber} إلى ${t.statuses[nextStatus]}.`
            : `Order ${ord.orderNumber} updated to ${t.statuses[nextStatus]}.`,
          'success'
        );
      } catch {
        showToast(
          isAr ? 'تعذر تحديث حالة الطلب.' : 'Failed to update order status.',
          'error'
        );
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [isAr, showToast, t.statuses]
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
        ...(ord.items || []).map(
          (i, idx) =>
            `${idx + 1}. ${i.name} | ${i.size} | ${i.colorName} | ×${i.quantity} = ${formatOrderMoney(ord, i.price * i.quantity)}`
        ),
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {(resolvedPreviewArFont || resolvedPreviewEnFont) && (
        <style>{`
          ${
            resolvedPreviewArFont
              ? `@font-face { font-family: 'SafqaPreviewArabic'; src: url('${resolvedPreviewArFont}'); font-display: swap; }`
              : ''
          }
          ${
            resolvedPreviewEnFont
              ? `@font-face { font-family: 'SafqaPreviewEnglish'; src: url('${resolvedPreviewEnFont}'); font-display: swap; }`
              : ''
          }
        `}</style>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
            {t.admin.title}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">{t.admin.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => void Promise.all([refreshCatalog(), loadAdminRecords()])}
            className="px-4 py-2 rounded-full border border-neutral-200 text-xs font-semibold text-[#111114] inline-flex items-center gap-1.5 hover:bg-[#F5F5F7] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAdminData ? 'animate-spin' : ''}`} />
            <span>{t.admin.sync}</span>
          </button>

          {!catalogSeeded && hasPermission('manageProducts') && (
            <button
              type="button"
              onClick={() => void publishLaunchCatalog()}
              className="px-4 py-2 rounded-full bg-[#DF1B33] text-white text-xs font-semibold cursor-pointer"
            >
              {t.admin.publishCatalog}
            </button>
          )}
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {availableTabs.map((tabItem) => {
          const Icon = tabItem.icon;
          const active = tab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setTab(tabItem.id)}
              className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#111114] text-white'
                  : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tabItem.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">
                {isAr ? 'إجمالي المبيعات' : 'Total Revenue'}
              </span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] mt-1 tabular-nums">
                {formatPrice(analytics.totalRevenue)}
              </p>
              <span className="text-[11px] text-neutral-400">
                {isAr ? 'باستثناء الطلبات الملغاة' : 'Excludes cancelled'}
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">{isAr ? 'الطلبات' : 'Orders'}</span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] mt-1 tabular-nums">
                {analytics.totalOrders}
              </p>
              <span className="text-[11px] text-[#DF1B33] font-medium tabular-nums">
                {analytics.pendingOrders}{' '}
                {isAr ? 'بانتظار التجهيز' : 'awaiting fulfillment'}
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">
                {isAr ? 'متوسط قيمة الطلب' : 'Avg. Order Value'}
              </span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] mt-1 tabular-nums">
                {formatPrice(analytics.avgOrder)}
              </p>
              <span className="text-[11px] text-neutral-400">
                {isAr ? 'لكل طلب مكتمل' : 'Per completed order'}
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">
                {isAr ? 'تنبيهات انخفاض المخزون' : 'Low Stock Alerts'}
              </span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#DF1B33] mt-1 tabular-nums">
                {analytics.lowStock.length}
              </p>
              <span className="text-[11px] text-neutral-400">
                {isAr ? 'منتجات بمخزون ≤ 5 قطع' : 'Products with ≤ 5 units'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
              <h2 className="font-display font-bold text-lg text-[#111114]">
                {isAr ? 'المبيعات حسب القسم' : 'Revenue by Category'}
              </h2>
              <div className="space-y-4">
                {analytics.categoryRows.map((row) => {
                  const widthPct = Math.max(
                    4,
                    Math.round((row.amount / analytics.maxCatSale) * 100)
                  );
                  return (
                    <div key={row.id} className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold text-[#111114]">{row.label}</span>
                        <span className="font-mono font-bold tabular-nums text-[#111114]">
                          {formatPrice(row.amount)}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#F5F5F7] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#DF1B33] transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
              <h2 className="font-display font-bold text-lg text-[#111114]">
                {isAr ? 'أداء الكتالوج والمخزون' : 'Catalog Performance'}
              </h2>
              <div className="divide-y divide-neutral-100">
                {products.slice(0, 6).map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111114] truncate">{p.name}</p>
                      <p className="text-xs text-neutral-500">
                        {getCategoryLabel(p.categoryId || p.category)} ·{' '}
                        {isAr ? 'المخزون:' : 'Stock:'} {p.stock}
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="font-bold tabular-nums text-[#111114]">
                        {p.soldCount} {isAr ? 'مباع' : 'sold'}
                      </p>
                      <p className="text-xs text-neutral-500 tabular-nums">
                        {formatPrice(p.price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-[#111114]">
              {isAr ? 'كتالوج المنتجات' : 'Products Catalog'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTypesManager((prev) => !prev)}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                  showTypesManager
                    ? 'bg-[#111114] text-white border-[#111114]'
                    : 'bg-white text-[#111114] border-neutral-200 hover:bg-[#F5F5F7]'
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
                className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة منتج جديد' : 'Add Product'}</span>
              </button>
            </div>
          </div>

          {showTypesManager && (
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-200 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#DF1B33]" />
                    <span>
                      {isAr ? 'إدارة أنواع المنتجات وإضافة نوع جديد' : 'Manage & Add Product Types'}
                    </span>
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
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
                    className="px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openNewProductTypeForm}
                    className="px-4 py-2 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة نوع منتج' : 'Add Type'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTypesManager(false)}
                    className="p-2 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-neutral-600 cursor-pointer"
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showTypeForm && (
                <form
                  onSubmit={handleSaveProductType}
                  className="bg-[#F5F5F7] rounded-2xl p-4 sm:p-5 space-y-4 border border-neutral-200"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-display font-bold text-sm sm:text-base text-[#111114]">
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
                      className="text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                        {isAr ? 'اسم النوع (بالإنجليزية)' : 'Type Name (EN)'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={ptNameEn}
                        onChange={(e) => setPtNameEn(e.target.value)}
                        placeholder="e.g. Perfumes, Books, Auto Parts"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                        {isAr ? 'القالب الأساسي (للمتجر)' : 'Base Template'}
                      </label>
                      <select
                        value={ptBaseType}
                        disabled={Boolean(
                          editingTypeId &&
                            productTypesList.find((x) => x.id === editingTypeId)?.isBuiltIn
                        )}
                        onChange={(e) => setPtBaseType(e.target.value as ProductType)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm font-semibold disabled:opacity-60"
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
                      <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                        {isAr ? 'عنوان الخيار للعميل (عربي)' : 'Option Label (AR)'}
                      </label>
                      <input
                        type="text"
                        dir="rtl"
                        maxLength={40}
                        value={ptOptionLabelAr}
                        onChange={(e) => setPtOptionLabelAr(e.target.value)}
                        placeholder="مثال: السعة / المقاس / الوزن"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                        {isAr ? 'عنوان الخيار للعميل (إنجليزي)' : 'Option Label (EN)'}
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={ptOptionLabelEn}
                        onChange={(e) => setPtOptionLabelEn(e.target.value)}
                        placeholder="e.g. Bottle Size, Edition"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                        {isAr
                          ? 'الخيارات الافتراضية (مفصولة بفاصلة)'
                          : 'Preset Options (comma separated)'}
                      </label>
                      <input
                        type="text"
                        value={ptOptionPresetsText}
                        onChange={(e) => setPtOptionPresetsText(e.target.value)}
                        placeholder="50ml, 100ml, 200ml"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-semibold text-neutral-500 block">
                      {isAr
                        ? 'الحقول الإضافية الظاهرة عند إضافة منتج من هذا النوع:'
                        : 'Specification Fields Enabled for This Type:'}
                    </span>
                    <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#111114]">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(ptFields.material)}
                          onChange={(e) =>
                            setPtFields((prev) => ({ ...prev, material: e.target.checked }))
                          }
                          className="accent-[#DF1B33]"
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
                          className="accent-[#DF1B33]"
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
                          className="accent-[#DF1B33]"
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
                          className="accent-[#DF1B33]"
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
                      className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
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
                          ? 'bg-[#F5F5F7] border-neutral-200'
                          : 'bg-neutral-50 border-neutral-100 opacity-65'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-display font-bold text-sm text-[#111114]">
                              {isAr ? pt.nameAr : pt.nameEn}
                            </h4>
                            <p className="text-[11px] text-neutral-500">
                              {isAr ? pt.nameEn : pt.nameAr}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-neutral-200 text-neutral-600'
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
                            <span className="px-2 py-0.5 rounded-full bg-white text-[10px] font-semibold text-neutral-600">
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
                              className="px-2 py-0.5 rounded-lg bg-white text-[10px] font-semibold text-neutral-700"
                            >
                              {opt}
                            </span>
                          ))}
                          {(pt.optionPresets || []).length > 6 && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold text-neutral-400">
                              +{(pt.optionPresets || []).length - 6}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[10px] text-neutral-500">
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

                      <div className="flex items-center justify-between pt-2 border-t border-neutral-200/70">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProductTypeForm(pt)}
                            className="text-xs font-semibold text-[#111114] hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تعديل' : 'Edit'}</span>
                          </button>
                          {!pt.isBuiltIn && (
                            <button
                              type="button"
                              disabled={savingProductTypes}
                              onClick={() => handleDeleteProductType(pt.id)}
                              className="text-xs font-semibold text-neutral-400 hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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
                              ? 'bg-white hover:bg-neutral-200 text-neutral-700'
                              : 'bg-[#111114] text-white'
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

          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-[#F5F5F7] rounded-3xl p-6 space-y-5 border border-neutral-200"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-[#111114]">
                  {editingProductId
                    ? isAr
                      ? 'تعديل بيانات المنتج'
                      : 'Edit Product'
                    : isAr
                    ? 'إضافة منتج جديد'
                    : 'New Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder={isAr ? 'اسم المنتج' : 'Product Name'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  placeholder={isAr ? 'العنوان الفرعي للمنتج' : 'Short Subtitle'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={selectedProductTypeDef.id}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPProductTypeId(nextId);
                      const nextDef = productTypesList.find((pt) => pt.id === nextId);
                      if (!editingProductId && nextDef) {
                        setPSizes((nextDef.optionPresets || ['Standard']).slice(0, 4));
                      }
                    }}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-white text-sm font-semibold"
                  >
                    {productTypesList
                      .filter((pt) => pt.active !== false || pt.id === selectedProductTypeDef.id)
                      .map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {isAr ? `نوع المنتج: ${pt.nameAr}` : `Type: ${pt.nameEn}`}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTypesManager(true);
                      openNewProductTypeForm();
                    }}
                    title={isAr ? 'إضافة نوع منتج جديد' : 'Add Product Type'}
                    className="px-3 py-2.5 rounded-xl bg-white hover:bg-[#111114] hover:text-white text-[#111114] text-xs font-bold transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'القسم الرئيسي' : 'Main Category'}
                  </label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPCategoryId(val);
                      const cat = categories.find((c) => c.id === val);
                      if (cat?.subcategories?.length) {
                        setPSubcategory(cat.subcategories[0]);
                      }
                      if (cat?.productType && !editingProductId) {
                        const matchedType =
                          activeProductTypes.find(
                            (pt) => pt.id === cat.productType || pt.baseType === cat.productType
                          ) || activeProductTypes[0];
                        if (matchedType) {
                          setPProductTypeId(matchedType.id);
                          setPSizes((matchedType.optionPresets || ['Standard']).slice(0, 4));
                        }
                      }
                    }}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm font-semibold"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {isAr ? cat.nameAr : cat.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'القسم الفرعي' : 'Subcategory'}
                  </label>
                  <input
                    type="text"
                    list="safqa-subcat-list"
                    value={pSubcategory}
                    onChange={(e) => setPSubcategory(e.target.value)}
                    placeholder={isAr ? 'مثال: جري، هواتف، مشروبات' : 'e.g. Running, Smartphones'}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm"
                  />
                  <datalist id="safqa-subcat-list">
                    {(selectedCatObjForProduct?.subcategories || []).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'العلامة التجارية (Brand)' : 'Brand'}
                  </label>
                  <input
                    type="text"
                    value={pBrand}
                    onChange={(e) => setPBrand(e.target.value)}
                    placeholder={isAr ? 'مثال: Safqa / Apple / Nike' : 'e.g. Safqa, Sony...'}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'رمز المنتج SKU' : 'Product SKU'}
                  </label>
                  <input
                    type="text"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="SAF-001"
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'السعر الحالي' : 'Sale Price'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'السعر قبل الخصم' : 'Compare-At Price'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pComparePrice}
                    onChange={(e) => setPComparePrice(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'الكمية بالمخزون' : 'Stock Quantity'}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'حالة النشر' : 'Status'}
                  </label>
                  <select
                    value={pStatus}
                    onChange={(e) => setPStatus(e.target.value as 'published' | 'draft')}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm font-semibold"
                  >
                    <option value="published">{isAr ? 'منشور' : 'Published'}</option>
                    <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'حالة التوفر' : 'Availability'}
                  </label>
                  <select
                    value={pAvailability}
                    onChange={(e) =>
                      setPAvailability(
                        e.target.value as 'in_stock' | 'out_of_stock' | 'preorder'
                      )
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm font-semibold"
                  >
                    <option value="in_stock">{isAr ? 'متوفر للشحن' : 'In Stock'}</option>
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
                  isAr ? 'الوصف الكامل للمنتج ومواصفاته...' : 'Detailed product description...'
                }
                className="w-full px-4 py-3 rounded-xl bg-white text-sm"
              />

              {/* Dynamic Attributes Based on Product Type */}
              <div className="p-4 rounded-2xl bg-white/80 space-y-3">
                <span className="text-xs font-bold text-[#111114] block">
                  {isAr ? 'الخصائص والمواصفات الديناميكية' : 'Dynamic Product Attributes'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {selectedProductTypeDef.fields?.material && (
                    <input
                      type="text"
                      value={pAttrMaterial}
                      onChange={(e) => setPAttrMaterial(e.target.value)}
                      placeholder={t.product.material}
                      className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                    />
                  )}
                  {selectedProductTypeDef.fields?.weightVolume && (
                    <>
                      <input
                        type="text"
                        value={pAttrWeight}
                        onChange={(e) => setPAttrWeight(e.target.value)}
                        placeholder={`${t.product.weight} (e.g. 500g)`}
                        className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                      />
                      <input
                        type="text"
                        value={pAttrVolume}
                        onChange={(e) => setPAttrVolume(e.target.value)}
                        placeholder={`${t.product.volume} (e.g. 1L / 100ml)`}
                        className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                      />
                    </>
                  )}
                  {selectedProductTypeDef.fields?.expiryDate && (
                    <input
                      type="text"
                      value={pAttrExpiry}
                      onChange={(e) => setPAttrExpiry(e.target.value)}
                      placeholder={`${t.product.expiryDate} (e.g. 12/2026)`}
                      className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                    />
                  )}
                  {selectedProductTypeDef.fields?.modelWarranty && (
                    <>
                      <input
                        type="text"
                        value={pAttrModel}
                        onChange={(e) => setPAttrModel(e.target.value)}
                        placeholder={t.product.model}
                        className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                      />
                      <input
                        type="text"
                        value={pAttrWarranty}
                        onChange={(e) => setPAttrWarranty(e.target.value)}
                        placeholder={`${t.product.warranty} (e.g. 2 Years)`}
                        className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                      />
                    </>
                  )}
                  <input
                    type="text"
                    value={pAttrSpecs}
                    onChange={(e) => setPAttrSpecs(e.target.value)}
                    placeholder={isAr ? 'مواصفات إضافية' : 'Additional specs summary'}
                    className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                  />
                </div>
              </div>

              {/* Sizes / Variant Options */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-500 block">
                  {isAr
                    ? `الخيارات المتوفرة (${selectedProductTypeDef.optionLabelAr || 'المقاسات / الأحجام'})`
                    : `Available Options (${selectedProductTypeDef.optionLabelEn || 'Sizes / Variants'})`}
                </span>
                <div className="flex flex-wrap gap-2">
                  {Array.from(
                    new Set([...(selectedProductTypeDef.optionPresets || []), ...pSizes])
                  ).map((sz) => {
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
                          selected ? 'bg-[#111114] text-white' : 'bg-white text-neutral-600'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                  <div className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl">
                    <input
                      type="text"
                      value={customOptionInput}
                      onChange={(e) => setCustomOptionInput(e.target.value)}
                      placeholder={isAr ? 'خيار مخصص' : 'Custom option'}
                      className="text-xs w-24 focus:outline-none"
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
                      className="text-xs font-bold text-[#DF1B33] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Colors */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-500 block">
                  {isAr ? 'الألوان المتوفرة' : 'Color Variants'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {pColors.map((col, idx) => (
                    <span
                      key={`${col.name}-${idx}`}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white text-xs font-semibold"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/10"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span>{col.name}</span>
                      <button
                        type="button"
                        onClick={() => setPColors((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-neutral-400 hover:text-[#DF1B33] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}

                  <div className="inline-flex items-center gap-2 bg-white px-2.5 py-1 rounded-xl">
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0"
                    />
                    <input
                      type="text"
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      placeholder={isAr ? 'اسم اللون' : 'Color name'}
                      className="text-xs w-24 focus:outline-none"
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
                      className="text-xs font-bold text-[#DF1B33] cursor-pointer"
                    >
                      {isAr ? '+ إضافة' : '+ Add'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Images */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-neutral-500">
                    {isAr
                      ? `صور المنتج (${pImages.length}/8)`
                      : `Product Images (${pImages.length}/8)`}
                  </span>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer hover:bg-neutral-800">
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
                      className="relative w-20 h-16 rounded-xl bg-white overflow-hidden border border-neutral-200"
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
                    className="px-3 py-2 rounded-xl bg-white text-xs font-medium"
                  >
                    <option value="">
                      {isAr ? '+ اختر من مكتبة استوديو صفقة' : '+ Add from Safqa Studio Library'}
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
                      className="flex-1 px-3 py-2 rounded-xl bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (imageUrlInput.trim() && pImages.length < 8) {
                          setPImages((prev) => [...prev, imageUrlInput.trim()]);
                          setImageUrlInput('');
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-white text-xs font-semibold cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* SEO Metadata & Sort */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
                <input
                  type="text"
                  value={pSeoTitle}
                  onChange={(e) => setPSeoTitle(e.target.value)}
                  placeholder={isAr ? 'عنوان SEO (اختياري)' : 'SEO Title (Optional)'}
                  className="px-3.5 py-2 rounded-xl bg-white text-xs"
                />
                <input
                  type="text"
                  value={pSeoDescription}
                  onChange={(e) => setPSeoDescription(e.target.value)}
                  placeholder={isAr ? 'وصف SEO (اختياري)' : 'SEO Description (Optional)'}
                  className="px-3.5 py-2 rounded-xl bg-white text-xs md:col-span-2"
                />
                <input
                  type="number"
                  min={0}
                  value={pSortOrder}
                  onChange={(e) => setPSortOrder(e.target.value)}
                  placeholder={isAr ? 'ترتيب الظهور' : 'Sort Order'}
                  className="px-3.5 py-2 rounded-xl bg-white text-xs tabular-nums"
                />
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-5 text-xs font-semibold text-[#111114]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pFeatured}
                    onChange={(e) => setPFeatured(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'منتج مميز' : 'Featured'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pBestSeller}
                    onChange={(e) => setPBestSeller(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'الأكثر مبيعاً' : 'Best Seller'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pActive}
                    onChange={(e) => setPActive(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'مفعّل في المتجر' : 'Active on Storefront'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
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
          )}

          {/* Product Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="bg-white rounded-3xl p-4 border border-neutral-100 shadow-xs flex gap-4 items-center"
              >
                <div className="w-20 h-16 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
                  <SneakerImage
                    src={prod.images[0] || ''}
                    alt={prod.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display font-bold text-sm text-[#111114] truncate">
                      {prod.name}
                    </h3>
                    {prod.status === 'draft' && (
                      <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-[10px] font-semibold text-neutral-600">
                        {isAr ? 'مسودة' : 'Draft'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 tabular-nums truncate">
                    {getCategoryLabel(prod.categoryId || prod.category)} · {formatPrice(prod.price)} ·{' '}
                    {isAr ? 'المخزون:' : 'Stock:'} {prod.stock}
                  </p>
                  <div className="flex items-center gap-3 mt-2">
                    <button
                      type="button"
                      onClick={() => openEditProductForm(prod)}
                      className="text-xs font-semibold text-[#111114] hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteProductAdmin(prod.id);
                        await refreshCatalog();
                        showToast(isAr ? 'تم حذف المنتج.' : 'Product deleted.', 'info');
                      }}
                      className="text-xs font-semibold text-neutral-400 hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف' : 'Delete'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DYNAMIC CATEGORIES */}
      {tab === 'categories' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-[#111114]">
              {isAr ? 'إدارة الأقسام وزر «أقسام صفقة»' : 'Dynamic Categories & Button Settings'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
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
                className="px-4 py-2 rounded-full border border-neutral-200 text-xs font-semibold text-[#111114] hover:bg-[#F5F5F7] cursor-pointer disabled:opacity-50"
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
                className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة قسم جديد' : 'Add Category'}</span>
              </button>
            </div>
          </div>

          {hasPermission('manageWebsiteSettings') && (
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[#111114] flex items-center gap-2">
                    <Palette className="w-4 h-4 text-[#DF1B33]" />
                    <span>
                      {isAr
                        ? 'تخصيص زر الأقسام واسمه وشكله'
                        : 'Customize Categories Button Name & Style'}
                    </span>
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {isAr
                      ? 'غيّر اسم الزر ولونه وشكله كما يظهر للعملاء في المتجر.'
                      : 'Edit the button label, color, and style displayed in the storefront.'}
                  </p>
                </div>

                <div className="flex items-center gap-3 bg-[#F5F5F7] px-4 py-2.5 rounded-2xl">
                  <span className="text-[11px] font-semibold text-neutral-500">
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
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'اسم الزر (عربي)' : 'Button Name (AR)'}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={60}
                    value={categoriesBtnLabelAr}
                    onChange={(e) => setCategoriesBtnLabelAr(e.target.value)}
                    placeholder="أقسام صفقة"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'اسم الزر (إنجليزي)' : 'Button Name (EN)'}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={categoriesBtnLabelEn}
                    onChange={(e) => setCategoriesBtnLabelEn(e.target.value)}
                    placeholder="Safqa Categories"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'نمط الزر' : 'Button Style'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-[#F5F5F7] p-1 rounded-xl">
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
                            ? 'bg-white text-[#111114] shadow-xs'
                            : 'text-neutral-500 hover:text-[#111114]'
                        }`}
                      >
                        {isAr ? opt.ar : opt.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'لون الزر' : 'Button Color'}
                  </label>
                  <div className="flex items-center justify-between gap-2 bg-[#F5F5F7] px-3 py-2 rounded-xl">
                    <div className="flex items-center gap-1.5">
                      {['#DF1B33', '#111114', '#2563EB', '#059669', '#D97706', '#7C3AED'].map(
                        (sw) => (
                          <button
                            key={sw}
                            type="button"
                            onClick={() => setCategoriesBtnColor(sw)}
                            aria-label={`Color ${sw}`}
                            style={{ backgroundColor: sw }}
                            className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                              categoriesBtnColor.toLowerCase() === sw.toLowerCase()
                                ? 'ring-2 ring-offset-2 ring-[#111114] scale-110'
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
                    setCategoriesBtnLabelEn('Safqa Categories');
                    setCategoriesBtnColor('#DF1B33');
                    setCategoriesBtnStyle('accent');
                  }}
                  className="px-4 py-2 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-xs font-semibold text-neutral-700 cursor-pointer"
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
                        brandNameEn: storeConfig.brandNameEn || 'Safqa',
                        brandNameAr: storeConfig.brandNameAr || 'صفقة',
                        browserTitleEn: storeConfig.browserTitleEn || 'Safqa · Multi-Category Store',
                        browserTitleAr: storeConfig.browserTitleAr || 'صفقة · متجر صفقة الشامل',
                        defaultPageTitleEn: storeConfig.defaultPageTitleEn || 'Shop Smart Deals',
                        defaultPageTitleAr: storeConfig.defaultPageTitleAr || 'تسوق أفضل العروض',
                        siteDescriptionEn: storeConfig.siteDescriptionEn || '',
                        siteDescriptionAr: storeConfig.siteDescriptionAr || '',
                        logoUrl: storeConfig.logoUrl || '',
                        faviconUrl: storeConfig.faviconUrl || '',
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
                        categoriesBtnLabelEn: categoriesBtnLabelEn.trim() || 'Safqa Categories',
                        categoriesBtnLabelAr: categoriesBtnLabelAr.trim() || 'أقسام صفقة',
                        categoriesBtnColor: categoriesBtnColor.trim() || '#DF1B33',
                        categoriesBtnStyle,
                        defaultLanguage: storeConfig.defaultLanguage || 'en',
                        allowLanguageSwitch: storeConfig.allowLanguageSwitch !== false,
                        productTypes: productTypesList,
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
                  className="px-5 py-2.5 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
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

          {showCatForm && (
            <form
              onSubmit={handleSaveCategory}
              className="bg-[#F5F5F7] rounded-3xl p-6 space-y-5 border border-neutral-200"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-[#111114]">
                  {editingCatId
                    ? isAr
                      ? 'تعديل القسم'
                      : 'Edit Category'
                    : isAr
                    ? 'قسم جديد'
                    : 'New Category'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCatForm(false)}
                  className="text-xs font-semibold text-neutral-500 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={cNameEn}
                  onChange={(e) => setCNameEn(e.target.value)}
                  placeholder={isAr ? 'اسم القسم (إنجليزي)' : 'Category Name (EN)'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={cNameAr}
                  onChange={(e) => setCNameAr(e.target.value)}
                  placeholder={isAr ? 'اسم القسم (عربي)' : 'Category Name (AR)'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <select
                  value={cProdType}
                  onChange={(e) => setCProdType(e.target.value as ProductType)}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm font-semibold"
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
                <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl">
                  <input
                    type="color"
                    value={cAccent}
                    onChange={(e) => setCAccent(e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer border-0"
                  />
                  <span className="text-xs font-mono text-neutral-600">{cAccent}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={cDescEn}
                  onChange={(e) => setCDescEn(e.target.value)}
                  placeholder={isAr ? 'وصف مختصر (إنجليزي)' : 'Short Description (EN)'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  dir="rtl"
                  value={cDescAr}
                  onChange={(e) => setCDescAr(e.target.value)}
                  placeholder={isAr ? 'وصف مختصر (عربي)' : 'Short Description (AR)'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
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
                  className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={cSortOrder}
                  onChange={(e) => setCSortOrder(e.target.value)}
                  placeholder={isAr ? 'ترتيب العرض' : 'Sort Order'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                />
              </div>

              {/* Icon Picker Grid */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-500 block">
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
                            ? 'bg-[#111114] text-white border-[#111114]'
                            : 'bg-white text-neutral-700 border-neutral-200'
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
                <div className="flex items-center gap-2">
                  <label className="px-3.5 py-2.5 rounded-xl bg-[#111114] text-white text-xs font-semibold cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 inline me-1.5" />
                    <span>{isAr ? 'أيقونة مخصصة' : 'Custom Icon'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadStoreAsset(f, 'categories');
                        setCIconUrl(url);
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={cIconUrl}
                    onChange={(e) => setCIconUrl(e.target.value)}
                    placeholder={isAr ? 'رابط أيقونة مخصصة...' : 'Custom icon URL...'}
                    className="flex-1 px-3 py-2.5 rounded-xl bg-white text-xs"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="px-3.5 py-2.5 rounded-xl bg-[#111114] text-white text-xs font-semibold cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 inline me-1.5" />
                    <span>{isAr ? 'صورة البانر' : 'Category Banner'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadStoreAsset(f, 'categories');
                        setCBannerUrl(url);
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={cBannerUrl}
                    onChange={(e) => setCBannerUrl(e.target.value)}
                    placeholder={isAr ? 'رابط صورة القسم...' : 'Banner image URL...'}
                    className="flex-1 px-3 py-2.5 rounded-xl bg-white text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs font-semibold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cActive}
                    onChange={(e) => setCActive(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'القسم مفعّل' : 'Active Category'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cShowOnHome}
                    onChange={(e) => setCShowOnHome(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'إظهار في الصفحة الرئيسية' : 'Show on Homepage'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingCat}
                className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer"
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
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="bg-white rounded-3xl p-4 border border-neutral-100 shadow-xs flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${cat.accentColor || '#DF1B33'}18` }}
                  >
                    {renderCategoryIcon(cat.iconName, 'w-5 h-5', {
                      color: cat.accentColor || '#DF1B33',
                    })}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-bold text-sm text-[#111114] truncate">
                        {isAr ? cat.nameAr : cat.nameEn}
                      </h3>
                      {!cat.active && (
                        <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-[10px] font-semibold">
                          {isAr ? 'مخفي' : 'Disabled'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {isAr ? cat.nameEn : cat.nameAr} · #{cat.sortOrder}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditCategoryForm(cat)}
                    className="p-2 rounded-full hover:bg-neutral-100 text-neutral-700 cursor-pointer"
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
                    className="p-2 rounded-full hover:bg-red-50 text-neutral-400 hover:text-[#DF1B33] cursor-pointer"
                    aria-label="Delete category"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3B: CATEGORY DESIGNS STUDIO ("تصميم الأقسام") */}
      {tab === 'categoryDesigns' &&
        (() => {
          const selectedDesignCat =
            categories.find((c) => c.id === designCatId) || categories[0];
          if (!selectedDesignCat) {
            return (
              <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center text-sm text-neutral-500">
                {isAr ? 'أضف قسماً أولاً لتخصيص تصميمه.' : 'Add a category first to customize its layout.'}
              </div>
            );
          }

          const layoutOptions = getDesignOptionsForType(selectedDesignCat.productType);
          const bgPresets = getBackgroundPresetsForType(selectedDesignCat.productType);
          const draftPreviewCategory: Category = {
            ...selectedDesignCat,
            designVariant: draftDesignVariant,
            accentColor: draftDesignAccent || '#DF1B33',
            bannerImage: draftDesignBanner.trim(),
            backgroundMode: draftBgMode,
            backgroundPreset: draftBgPreset || 'auto',
            backgroundValue: draftBgValue.trim(),
            backgroundOpacity: draftBgOpacity,
            backgroundBlur: draftBgBlur,
          };
          const resolvedAutoPreset = resolvePresetForCategory({
            productType: selectedDesignCat.productType,
            designVariant: draftDesignVariant,
            backgroundPreset: 'auto',
          });
          const hasUnsavedChanges =
            draftDesignVariant !== (selectedDesignCat.designVariant || 'layout_1') ||
            draftDesignAccent.toLowerCase() !== (selectedDesignCat.accentColor || '#DF1B33').toLowerCase() ||
            draftDesignBanner.trim() !== (selectedDesignCat.bannerImage || '').trim() ||
            draftBgMode !== (selectedDesignCat.backgroundMode || 'preset') ||
            draftBgPreset !== (selectedDesignCat.backgroundPreset || 'auto') ||
            draftBgValue.trim() !== (selectedDesignCat.backgroundValue || '').trim() ||
            draftBgOpacity !== resolveCategoryBackgroundOpacity(selectedDesignCat) ||
            draftBgBlur !== resolveCategoryBackgroundBlur(selectedDesignCat);

          const handleResetBackground = () => {
            setDraftBgMode('preset');
            setDraftBgPreset('auto');
            setDraftBgValue('');
            setDraftBgOpacity(88);
            setDraftBgBlur(0);
            setBgCompressNote(null);
            showToast(
              isAr
                ? 'تمت استعادة الخلفية الأصلية للقسم. اضغط «حفظ التصميم» لتطبيقها.'
                : 'Reset to default layout background. Click Save Design to publish.',
              'info'
            );
          };

          const handleBgFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBgUploadPct(5);
            setBgCompressNote(null);
            try {
              const { url, originalBytes, compressedBytes } =
                await uploadCompressedCategoryBackground(f, (pct) => setBgUploadPct(pct));
              const origKb = Math.max(1, Math.round(originalBytes / 1024));
              const compKb = Math.max(1, Math.round(compressedBytes / 1024));
              setDraftBgMode('image');
              setDraftBgValue(url);
              if (draftBgOpacity > 70) {
                setDraftBgOpacity(40);
              }
              setBgCompressNote(
                isAr
                  ? `تم ضغط الصورة تلقائياً: ${origKb} KB ← ${compKb} KB وحفظها في قاعدة البيانات`
                  : `Auto-compressed: ${origKb} KB → ${compKb} KB (saved to Firestore)`
              );
              showToast(
                isAr ? 'تم ضغط ورفع صورة الخلفية بنجاح.' : 'Background image compressed & uploaded.',
                'success'
              );
            } catch (err) {
              console.error('Background upload error:', err);
              showToast(
                isAr
                  ? 'تعذر رفع صورة الخلفية. جرب صورة أصغر أو رابطاً مباشراً.'
                  : 'Failed to upload background image.',
                'error'
              );
            } finally {
              setBgUploadPct(null);
              e.target.value = '';
            }
          };

          const handleSaveDesign = async () => {
            setSavingCategoryDesign(true);
            try {
              await saveCategoryAdmin(
                {
                  ...selectedDesignCat,
                  designVariant: draftDesignVariant,
                  accentColor: draftDesignAccent.trim() || '#DF1B33',
                  bannerImage: draftDesignBanner.trim(),
                  backgroundMode: draftBgMode,
                  backgroundPreset: draftBgPreset || 'auto',
                  backgroundValue: draftBgValue.trim(),
                  backgroundOpacity: draftBgOpacity,
                  backgroundBlur: draftBgBlur,
                },
                false
              );
              await refreshCatalog();
              showToast(
                isAr
                  ? `تم حفظ تصميم وخلفية قسم «${selectedDesignCat.nameAr}» أونلاين بنجاح.`
                  : `Saved "${selectedDesignCat.nameEn}" design & background online in Firestore.`,
                'success'
              );
            } catch (err) {
              console.error('Failed saving category design:', err);
              showToast(
                isAr
                  ? 'تعذر حفظ التصميم. تأكد من صلاحية إدارة الأقسام في Firestore.'
                  : 'Failed to save design. Verify admin Firestore permissions.',
                'error'
              );
            } finally {
              setSavingCategoryDesign(false);
            }
          };

          return (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#111114] flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#DF1B33]" />
                    <span>{t.admin.tabCategoryDesigns}</span>
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {isAr
                      ? 'اختر القالب الهيكلي واللون الأساسي والبانر لكل قسم واحفظه أونلاين ليظهر لجميع العملاء فوراً.'
                      : 'Choose the structural layout, accent color & banner for each category and save live to Firestore.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDesignPreviewOpen(true)}
                    className="px-4 py-2.5 rounded-full bg-white border border-neutral-200 hover:border-[#111114] text-[#111114] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>{isAr ? 'معاينة قبل الحفظ' : 'Live Preview'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingCategoryDesign}
                    onClick={() => void handleSaveDesign()}
                    className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {savingCategoryDesign
                        ? isAr
                          ? 'جاري الحفظ...'
                          : 'Saving...'
                        : isAr
                        ? 'حفظ التصميم'
                        : 'Save Design'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Category Selector Row */}
              <div className="bg-white rounded-3xl p-4 border border-neutral-100 shadow-xs space-y-3">
                <span className="text-xs font-bold text-neutral-500 block">
                  {isAr ? 'اختر القسم المطلوب تخصيصه:' : 'Select Department to Customize:'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const selected = cat.id === selectedDesignCat.id;
                    const catAccent = cat.accentColor || '#DF1B33';
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setDesignCatId(cat.id);
                          setDraftDesignVariant(cat.designVariant || 'layout_1');
                          setDraftDesignAccent(cat.accentColor || '#DF1B33');
                          setDraftDesignBanner(cat.bannerImage || '');
                          setDraftBgMode(cat.backgroundMode || 'preset');
                          setDraftBgPreset(cat.backgroundPreset || 'auto');
                          setDraftBgValue(cat.backgroundValue || '');
                          setDraftBgOpacity(resolveCategoryBackgroundOpacity(cat));
                          setDraftBgBlur(resolveCategoryBackgroundBlur(cat));
                          setBgCompressNote(null);
                        }}
                        style={{
                          backgroundColor: selected ? '#111114' : '#F5F5F7',
                          color: selected ? '#FFFFFF' : '#111114',
                          borderColor: selected ? catAccent : 'transparent',
                        }}
                        className="px-4 py-2.5 rounded-2xl border-2 text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: catAccent }}
                        />
                        <span>{isAr ? cat.nameAr : cat.nameEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Distinct Structural Design Cards with Wireframes */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-base sm:text-lg text-[#111114]">
                      {isAr
                        ? `التصميمات المتاحة لقسم «${selectedDesignCat.nameAr}»`
                        : `3 Structural Layouts for ${selectedDesignCat.nameEn}`}
                    </h3>
                    <p className="text-xs text-neutral-500">
                      {isAr
                        ? 'كل تصميم يغيّر شكل الكروت وترتيب الصفحة وتجربة العميل بالكامل.'
                        : 'Each layout changes product card anatomy, shelf structure & buyer flow.'}
                    </p>
                  </div>
                  {hasUnsavedChanges && (
                    <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
                      {isAr ? 'تغييرات غير محفوظة — اضغط معاينة أو حفظ' : 'Unsaved draft'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {layoutOptions.map((opt) => {
                    const isPicked = draftDesignVariant === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraftDesignVariant(opt.id)}
                        style={{
                          borderColor: isPicked ? draftDesignAccent : undefined,
                          backgroundColor: isPicked ? `${draftDesignAccent}08` : undefined,
                        }}
                        className={`text-start rounded-3xl border-2 p-4 transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                          isPicked
                            ? 'shadow-sm'
                            : 'border-neutral-100 bg-[#FAFAFB] hover:bg-white hover:border-neutral-300'
                        }`}
                      >
                        <div className="space-y-3">
                          <LayoutMiniWireframe
                            productType={selectedDesignCat.productType || 'general'}
                            variant={opt.id}
                            accent={draftDesignAccent}
                          />

                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span
                                style={{
                                  backgroundColor: isPicked ? draftDesignAccent : '#E5E7EB',
                                  color: isPicked ? '#FFFFFF' : '#374151',
                                }}
                                className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mb-1"
                              >
                                {isAr ? opt.badgeAr : opt.badgeEn}
                              </span>
                              <h4 className="font-display font-extrabold text-sm text-[#111114]">
                                {isAr ? opt.nameAr : opt.nameEn}
                              </h4>
                            </div>
                            <span
                              style={{
                                borderColor: isPicked ? draftDesignAccent : '#D1D5DB',
                                backgroundColor: isPicked ? draftDesignAccent : '#FFFFFF',
                              }}
                              className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-1"
                            >
                              {isPicked && <Check className="w-3 h-3 text-white stroke-[3]" />}
                            </span>
                          </div>

                          <p className="text-xs text-neutral-600 leading-relaxed">
                            {isAr ? opt.descAr : opt.descEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Accent & Banner Customization */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs space-y-3">
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#111114] flex items-center gap-2">
                    <Palette className="w-4 h-4 text-[#DF1B33]" />
                    <span>{isAr ? 'اللون الأساسي للقسم' : 'Department Accent Color'}</span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-2.5 bg-[#F5F5F7] p-3 rounded-2xl">
                    {[
                      '#DF1B33',
                      '#16A34A',
                      '#9333EA',
                      '#2563EB',
                      '#EA580C',
                      '#DB2777',
                      '#0F172A',
                      '#0D9488',
                    ].map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() => setDraftDesignAccent(sw)}
                        style={{ backgroundColor: sw }}
                        aria-label={sw}
                        className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                          draftDesignAccent.toLowerCase() === sw.toLowerCase()
                            ? 'ring-2 ring-offset-2 ring-[#111114] scale-110'
                            : 'opacity-85 hover:opacity-100'
                        }`}
                      />
                    ))}
                    <div className="flex items-center gap-2 ms-auto bg-white px-2.5 py-1 rounded-xl border border-neutral-200">
                      <input
                        type="color"
                        value={draftDesignAccent}
                        onChange={(e) => setDraftDesignAccent(e.target.value)}
                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                      />
                      <span className="text-xs font-mono text-neutral-600">{draftDesignAccent}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs space-y-3">
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#111114] flex items-center gap-2">
                    <ImagePlus className="w-4 h-4 text-[#DF1B33]" />
                    <span>{isAr ? 'صورة بانر القسم' : 'Department Hero Banner'}</span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3.5 py-2.5 rounded-xl bg-[#111114] text-white text-xs font-semibold cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5 inline me-1.5" />
                      <span>{isAr ? 'رفع صورة' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await uploadStoreAsset(f, 'categories');
                          setDraftDesignBanner(url);
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={draftDesignBanner}
                      onChange={(e) => setDraftDesignBanner(e.target.value)}
                      placeholder={isAr ? 'رابط صورة البانر أو safqa-visual://...' : 'Banner URL or safqa-visual://...'}
                      className="flex-1 min-w-[180px] px-3 py-2.5 rounded-xl bg-[#F5F5F7] text-xs"
                    />
                    {draftDesignBanner && (
                      <div className="w-16 h-10 rounded-xl overflow-hidden bg-[#F5F5F7] border border-neutral-200 shrink-0">
                        <SneakerImage src={draftDesignBanner} alt="Banner" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Department Background Studio */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-base sm:text-lg text-[#111114] flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#DF1B33]" />
                      <span>{isAr ? 'خلفية القسم' : 'Department Storefront Background'}</span>
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {isAr
                        ? 'اختر خلفية خفيفة من SVG/CSS أو ارفع صورة مضغوطة أو رابطاً أو لوناً سادة مع ضبط الشفافية والتمويه.'
                        : 'Choose a lightweight SVG/CSS pattern, compressed image upload, image URL, or solid color with live opacity & blur.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetBackground}
                    className="px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-xs font-bold text-[#111114] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'رجوع للخلفية الأصلية' : 'Reset to Default'}</span>
                  </button>
                </div>

                {/* Source Mode Switcher */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F5F5F7]">
                  {(
                    [
                      {
                        id: 'preset',
                        ar: 'خلفيات جاهزة (SVG/CSS)',
                        en: 'Built-in SVG/CSS',
                      },
                      {
                        id: 'image',
                        ar: 'صورة مخصصة (رفع/رابط)',
                        en: 'Custom Image',
                      },
                      {
                        id: 'color',
                        ar: 'لون سادة',
                        en: 'Solid Color',
                      },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setDraftBgMode(m.id);
                        if (m.id === 'image' && draftBgOpacity > 70) {
                          setDraftBgOpacity(38);
                        } else if (m.id === 'preset' && draftBgOpacity < 50) {
                          setDraftBgOpacity(88);
                        } else if (m.id === 'color') {
                          if (!draftBgValue || !draftBgValue.startsWith('#')) {
                            setDraftBgValue(CURATED_BACKGROUND_COLORS[0].hex);
                          }
                          if (draftBgOpacity < 50) setDraftBgOpacity(80);
                        }
                      }}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
                        draftBgMode === m.id
                          ? 'bg-[#111114] text-white shadow-2xs'
                          : 'text-neutral-600 hover:text-[#111114]'
                      }`}
                    >
                      {isAr ? m.ar : m.en}
                    </button>
                  ))}
                </div>

                {/* Main Editor Split: Source Options (Left) + Live Mini Preview & Sliders (Right) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 space-y-4">
                    {draftBgMode === 'preset' && (
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => setDraftBgPreset('auto')}
                          style={{
                            borderColor: draftBgPreset === 'auto' ? draftDesignAccent : undefined,
                          }}
                          className={`w-full rounded-2xl border-2 p-3 flex items-center justify-between gap-3 text-start transition-all cursor-pointer ${
                            draftBgPreset === 'auto'
                              ? 'bg-[#FAFAFB] shadow-2xs'
                              : 'border-neutral-100 hover:border-neutral-300'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-12 h-12 rounded-xl border border-neutral-200/80 shrink-0"
                              style={resolvedAutoPreset.buildStyle(draftDesignAccent)}
                            />
                            <div className="min-w-0">
                              <p className="font-display font-bold text-xs sm:text-sm text-[#111114]">
                                {isAr
                                  ? `تلقائي حسب التصميم المختار (${resolvedAutoPreset.nameAr})`
                                  : `Auto-Match Selected Layout (${resolvedAutoPreset.nameEn})`}
                              </p>
                              <p className="text-[11px] text-neutral-500 truncate">
                                {isAr
                                  ? 'تتغير الخلفية تلقائياً عند التبديل بين التصميمات الثلاثة.'
                                  : 'Automatically switches background to fit layout 1, 2, or 3.'}
                              </p>
                            </div>
                          </div>
                          {draftBgPreset === 'auto' && (
                            <span
                              style={{ backgroundColor: draftDesignAccent }}
                              className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {bgPresets.map((bp) => {
                            const picked = draftBgPreset === bp.id;
                            return (
                              <button
                                key={bp.id}
                                type="button"
                                onClick={() => setDraftBgPreset(bp.id)}
                                style={{
                                  borderColor: picked ? draftDesignAccent : undefined,
                                }}
                                className={`rounded-2xl border-2 p-2.5 text-start transition-all flex flex-col gap-2 cursor-pointer ${
                                  picked
                                    ? 'bg-[#FAFAFB] shadow-2xs'
                                    : 'border-neutral-100 hover:border-neutral-300'
                                }`}
                              >
                                <div
                                  className="h-20 rounded-xl border border-neutral-200/70 relative overflow-hidden"
                                  style={bp.buildStyle(draftDesignAccent)}
                                >
                                  {picked && (
                                    <span
                                      style={{ backgroundColor: draftDesignAccent }}
                                      className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full text-white flex items-center justify-center"
                                    >
                                      <Check className="w-3 h-3 stroke-[3]" />
                                    </span>
                                  )}
                                </div>
                                <div>
                                  <p className="font-display font-bold text-xs text-[#111114] truncate">
                                    {isAr ? bp.nameAr : bp.nameEn}
                                  </p>
                                  <p className="text-[10px] text-neutral-500 line-clamp-2 mt-0.5">
                                    {isAr ? bp.descAr : bp.descEn}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {draftBgMode === 'image' && (
                      <div className="space-y-3 bg-[#F5F5F7] rounded-2xl p-4">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <label className="px-4 py-2.5 rounded-xl bg-[#111114] hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {bgUploadPct !== null
                                ? `${isAr ? 'جاري الضغط والرفع' : 'Uploading'} ${bgUploadPct}%`
                                : isAr
                                ? 'رفع صورة من الجهاز (ضغط تلقائي)'
                                : 'Upload Image (Auto-Compressed)'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={bgUploadPct !== null}
                              onChange={handleBgFileUpload}
                            />
                          </label>

                          {draftBgValue && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftBgValue('');
                                setBgCompressNote(null);
                              }}
                              className="px-3 py-2 rounded-xl bg-white text-xs font-semibold text-neutral-700 hover:text-[#DF1B33] border border-neutral-200 cursor-pointer"
                            >
                              {isAr ? 'مسح الصورة' : 'Clear Image'}
                            </button>
                          )}
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-neutral-600 block">
                            {isAr ? 'أو ضع رابط صورة الخلفية:' : 'Or paste image URL:'}
                          </label>
                          <input
                            type="text"
                            value={draftBgValue}
                            onChange={(e) => setDraftBgValue(e.target.value)}
                            placeholder={
                              isAr
                                ? 'https://example.com/bg.jpg أو رابط صورة...'
                                : 'https://example.com/bg.jpg...'
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-neutral-200 text-xs focus:outline-none focus:border-[#111114]"
                          />
                        </div>

                        {bgCompressNote && (
                          <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 rounded-xl px-3 py-2">
                            {bgCompressNote}
                          </p>
                        )}

                        <p className="text-[11px] text-neutral-500 leading-relaxed">
                          {isAr
                            ? 'يتم ضغط الصورة المرفوعة تلقائياً على جهازك (WebP بحجم خفيف) وحفظها أونلاين داخل قاعدة بيانات Firestore الحالية مجاناً بدون خدمة تخزين مدفوعة.'
                            : 'Uploaded images are compressed client-side (lightweight WebP) and saved in existing Firestore without needing any paid Storage bucket.'}
                        </p>
                      </div>
                    )}

                    {draftBgMode === 'color' && (
                      <div className="space-y-3 bg-[#F5F5F7] rounded-2xl p-4">
                        <span className="text-xs font-bold text-neutral-600 block">
                          {isAr ? 'اختر لوناً سادة للخلفية:' : 'Select Solid Background Color:'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2.5">
                          {CURATED_BACKGROUND_COLORS.map((swatch) => {
                            const active =
                              (draftBgValue || '').toLowerCase() === swatch.hex.toLowerCase();
                            return (
                              <button
                                key={swatch.hex}
                                type="button"
                                title={isAr ? swatch.labelAr : swatch.labelEn}
                                onClick={() => setDraftBgValue(swatch.hex)}
                                style={{ backgroundColor: swatch.hex }}
                                className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                                  swatch.hex === '#14171F' ? 'text-white' : 'text-[#111114]'
                                } ${
                                  active
                                    ? 'border-[#DF1B33] ring-2 ring-[#DF1B33]/30 scale-105'
                                    : 'border-neutral-300/80'
                                }`}
                              >
                                <span>{isAr ? swatch.labelAr : swatch.labelEn}</span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-2.5 pt-1">
                          <label className="inline-flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-neutral-200 cursor-pointer">
                            <input
                              type="color"
                              value={
                                /^#[0-9a-fA-F]{6}$/.test(draftBgValue)
                                  ? draftBgValue
                                  : '#F6FAF7'
                              }
                              onChange={(e) => setDraftBgValue(e.target.value)}
                              className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                            />
                            <span className="text-xs font-mono text-neutral-700">
                              {draftBgValue || '#F6FAF7'}
                            </span>
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Opacity & Blur Sliders */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F5F5F7] rounded-2xl p-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-[#111114]">
                          <span>{isAr ? 'شفافية الخلفية' : 'Background Opacity'}</span>
                          <span className="font-mono tabular-nums text-[#DF1B33]">
                            {draftBgOpacity}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={draftBgOpacity}
                          onChange={(e) => setDraftBgOpacity(Number(e.target.value))}
                          className="w-full accent-[#DF1B33] cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-[#111114]">
                          <span>{isAr ? 'درجة التمويه (Blur)' : 'Background Blur'}</span>
                          <span className="font-mono tabular-nums text-[#DF1B33]">
                            {draftBgBlur} px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={24}
                          step={1}
                          value={draftBgBlur}
                          onChange={(e) => setDraftBgBlur(Number(e.target.value))}
                          className="w-full accent-[#DF1B33] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Instant Live Swatch & Contrast Preview Box */}
                  <div className="lg:col-span-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-neutral-600">
                        {isAr ? 'معاينة فورية للخلفية ووضوح النصوص' : 'Instant Contrast & Background Preview'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDesignPreviewOpen(true)}
                        className="text-[11px] font-bold text-[#DF1B33] hover:underline cursor-pointer"
                      >
                        {isAr ? 'فتح المعاينة الكاملة' : 'Full Preview'}
                      </button>
                    </div>

                    <div className="relative h-56 rounded-3xl border border-neutral-200/80 overflow-hidden p-4 flex flex-col justify-between">
                      <DepartmentBackgroundLayer
                        category={draftPreviewCategory}
                        variant="contained"
                      />
                      <div className="relative z-10 flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-white/95 text-[10px] font-bold text-[#111114] shadow-2xs">
                          {isAr ? selectedDesignCat.nameAr : selectedDesignCat.nameEn}
                        </span>
                        <span
                          style={{ backgroundColor: draftDesignAccent }}
                          className="px-2.5 py-1 rounded-full text-[10px] font-bold text-white"
                        >
                          {draftBgOpacity}% · {draftBgBlur}px
                        </span>
                      </div>

                      <div className="relative z-10 grid grid-cols-2 gap-2.5">
                        {[1, 2].map((cardIdx) => (
                          <div
                            key={cardIdx}
                            className="bg-white/95 rounded-2xl p-2.5 border border-neutral-100 shadow-xs space-y-1.5"
                          >
                            <div
                              className="h-12 rounded-xl"
                              style={{ backgroundColor: `${draftDesignAccent}1A` }}
                            />
                            <div className="h-2 w-3/4 rounded bg-[#111114]/80" />
                            <div className="flex items-center justify-between">
                              <div className="h-2 w-8 rounded bg-neutral-400" />
                              <span
                                style={{ backgroundColor: draftDesignAccent }}
                                className="w-4 h-4 rounded-full block"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pre-Save Live Preview Modal */}
              {designPreviewOpen && (
                <div
                  className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
                  onClick={() => setDesignPreviewOpen(false)}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-6xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-neutral-100"
                  >
                    <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-5 py-3.5 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          style={{ backgroundColor: draftDesignAccent }}
                          className="w-3 h-3 rounded-full"
                        />
                        <h3 className="font-display font-extrabold text-sm sm:text-base text-[#111114]">
                          {isAr
                            ? `معاينة حية قبل الحفظ — ${selectedDesignCat.nameAr}`
                            : `Pre-Save Live Preview — ${selectedDesignCat.nameEn}`}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingCategoryDesign}
                          onClick={async () => {
                            await handleSaveDesign();
                            setDesignPreviewOpen(false);
                          }}
                          className="px-4 py-2 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {savingCategoryDesign
                            ? isAr
                              ? 'جاري الحفظ...'
                              : 'Saving...'
                            : isAr
                            ? 'اعتماد وحفظ التصميم'
                            : 'Save & Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDesignPreviewOpen(false)}
                          aria-label={isAr ? 'إغلاق' : 'Close'}
                          className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 sm:p-6">
                      <DepartmentStorefront category={draftPreviewCategory} isPreview />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

      {/* TAB 4: OFFERS (CREATE & EDIT + MULTI-PRODUCT / STANDALONE) */}
      {tab === 'offers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6">
            <form
              onSubmit={handleSaveOffer}
              className="bg-[#F5F5F7] rounded-3xl p-6 space-y-4 border border-neutral-200"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-[#111114]">
                  {editingOfferId
                    ? isAr
                      ? 'تعديل العرض الترويجي'
                      : 'Edit Promotional Offer'
                    : isAr
                    ? 'إنشاء عرض ترويجي جديد'
                    : 'Create Promotional Offer'}
                </h2>
                {editingOfferId && (
                  <button
                    type="button"
                    onClick={resetOfferForm}
                    className="text-xs font-semibold text-[#DF1B33] cursor-pointer"
                  >
                    {isAr ? 'عرض جديد' : 'New Offer'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 p-1 rounded-xl bg-white">
                {(['product', 'standalone'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setOType(tp)}
                    className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      oType === tp ? 'bg-[#111114] text-white' : 'text-neutral-600'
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
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  value={oSubtitle}
                  onChange={(e) => setOSubtitle(e.target.value)}
                  placeholder={isAr ? 'الوصف الفرعي' : 'Subtitle / Description'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={oCode}
                  onChange={(e) => setOCode(e.target.value)}
                  placeholder={isAr ? 'كود الخصم' : 'Promo Code'}
                  className="px-3.5 py-2.5 rounded-xl bg-white text-xs uppercase"
                />
                <input
                  type="number"
                  min={0}
                  max={95}
                  value={oDiscount}
                  onChange={(e) => setODiscount(e.target.value)}
                  placeholder={isAr ? 'الخصم %' : 'Discount %'}
                  className="px-3.5 py-2.5 rounded-xl bg-white text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={oSpecialPrice}
                  onChange={(e) => setOSpecialPrice(e.target.value)}
                  placeholder={isAr ? 'سعر العرض' : 'Offer Price'}
                  className="px-3.5 py-2.5 rounded-xl bg-white text-xs tabular-nums"
                />
                <select
                  value={oCategory}
                  onChange={(e) => setOCategory(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-white text-xs font-semibold"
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
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'تاريخ البداية' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    value={oStartDate}
                    onChange={(e) => setOStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'تاريخ الانتهاء' : 'End Date'}
                  </label>
                  <input
                    type="date"
                    value={oEndDate}
                    onChange={(e) => setOEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'ترتيب العرض' : 'Sort Order'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={oSortOrder}
                    onChange={(e) => setOSortOrder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs tabular-nums"
                  />
                </div>
              </div>

              {oType === 'product' && (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-neutral-500 block">
                    {isAr ? 'المنتجات المرتبطة بالعرض' : 'Linked Products'}
                  </span>
                  <div className="max-h-36 overflow-y-auto bg-white rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {products.map((p) => {
                      const checked = oProductIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex items-center gap-2 text-xs cursor-pointer truncate"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setOProductIds((prev) =>
                                checked ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                              )
                            }
                            className="accent-[#DF1B33]"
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
                  <label className="px-3.5 py-2 rounded-xl bg-[#111114] text-white text-xs font-semibold cursor-pointer shrink-0">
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
                    className="flex-1 px-3 py-2 rounded-xl bg-white text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={oActive}
                  onChange={(e) => setOActive(e.target.checked)}
                  className="accent-[#DF1B33]"
                />
                <span>{isAr ? 'تفعيل العرض الآن' : 'Offer Active'}</span>
              </label>

              <button
                type="submit"
                disabled={savingOffer}
                className="px-6 py-2.5 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer"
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

          <div className="lg:col-span-6 space-y-3">
            {offers.map((o: Offer) => (
              <div
                key={o.id}
                className="bg-white rounded-3xl p-4 border border-neutral-100 shadow-xs flex items-center gap-4"
              >
                <div className="w-20 h-16 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
                  <SneakerImage
                    src={o.bannerImage || ''}
                    alt={o.title}
                    fallbackLabel={o.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-[#111114] truncate">{o.title}</p>
                    {!o.active && (
                      <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-[10px]">
                        {isAr ? 'متوقف' : 'Paused'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 truncate">{o.subtitle}</p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    {o.code ? `${o.code} · ` : ''}
                    {o.discountPercent > 0 ? `${o.discountPercent}%` : ''}
                    {o.endDate ? ` · → ${o.endDate}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditOffer(o)}
                    className="p-2 rounded-full hover:bg-neutral-100 text-neutral-700 cursor-pointer"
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
                    className="p-2 rounded-full hover:bg-red-50 text-neutral-400 hover:text-[#DF1B33] cursor-pointer"
                    aria-label="Delete offer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', 'Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderFilter(st)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                      orderFilter === st
                        ? 'bg-[#DF1B33] text-white'
                        : 'bg-[#F5F5F7] text-neutral-600 hover:bg-neutral-200'
                    }`}
                  >
                    <span>{st === 'All' ? t.categories.All : t.statuses[st]}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                        orderFilter === st
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-neutral-700'
                      }`}
                    >
                      {orderStatusCounts[st]}
                    </span>
                  </button>
                )
              )}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="text"
                value={orderSearchQuery}
                onChange={(e) => setOrderSearchQuery(e.target.value)}
                placeholder={
                  isAr
                    ? 'بحث برقم الطلب، العميل، الهاتف، أو المنتج...'
                    : 'Search order #, customer, phone, or item...'
                }
                className="w-full h-10 ps-10 pe-4 rounded-full bg-[#F5F5F7] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center text-sm text-neutral-500">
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
                    className="bg-white rounded-3xl p-4 sm:p-5 border border-neutral-100 hover:border-[#DF1B33]/40 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {/* Item Thumbnail Stack */}
                      <div className="relative flex items-center shrink-0">
                        {ord.items.slice(0, 2).map((item, idx) => (
                          <div
                            key={`${ord.id}-thumb-${idx}`}
                            className={`w-14 h-14 rounded-2xl bg-[#F5F5F7] border-2 border-white overflow-hidden shadow-xs ${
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
                          <span className="-ms-3 w-7 h-7 rounded-full bg-[#111114] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                            +{ord.items.length - 2}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#111114]">
                            {ord.orderNumber}
                          </span>
                          <StatusLabel status={ord.status} />
                          <span className="px-2 py-0.5 rounded-lg bg-[#F5F5F7] text-[11px] font-semibold text-neutral-700 tabular-nums">
                            {totalUnits} {isAr ? 'قطعة' : totalUnits === 1 ? 'item' : 'items'}
                          </span>
                          {ordTime && (
                            <span className="text-[11px] text-neutral-400">{ordTime}</span>
                          )}
                        </div>

                        <p className="text-sm font-bold text-[#111114] truncate">
                          {ord.customerName}
                          {customerContact ? (
                            <span className="font-normal text-neutral-500 text-xs ms-2" dir="ltr">
                              {customerContact}
                            </span>
                          ) : null}
                        </p>

                        <p className="text-xs text-neutral-600 line-clamp-1">
                          {ord.items
                            .map((i) => `${i.name} (${i.size} · ${i.colorName}) ×${i.quantity}`)
                            .join(' · ')}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#DF1B33]" />
                            {ord.shippingAddress.city}, {ord.shippingAddress.country}
                          </span>
                          <span>·</span>
                          <span>{ord.paymentSummary}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-neutral-100">
                      <span className="font-display font-extrabold text-lg text-[#DF1B33] tabular-nums">
                        {formatOrderMoney(ord, ord.total)}
                      </span>

                      <div
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(ord.id)}
                          className="px-3.5 py-2 rounded-full bg-[#111114] group-hover:bg-[#DF1B33] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
                          className="px-3.5 py-2 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#111114] cursor-pointer disabled:opacity-60"
                        >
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
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
            <h2 className="font-display font-bold text-lg text-[#111114]">
              {isAr
                ? `المستخدمون وإدارة الصلاحيات (${adminUsers.length})`
                : `Users & RBAC Permissions (${adminUsers.length})`}
            </h2>

            <div className="divide-y divide-neutral-100">
              {adminUsers.map((u) => {
                const isRootSuper = u.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                const canEditRoles = isSuperAdmin || hasPermission('manageAdmins');
                return (
                  <div key={u.uid} className="py-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-semibold text-[#111114]">{u.displayName}</p>
                        <p className="text-xs text-neutral-500">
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
                              ? 'bg-[#DF1B33] text-white'
                              : u.role === 'admin'
                              ? 'bg-[#111114] text-white'
                              : 'bg-[#F5F5F7] text-neutral-600'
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
                            className="px-3 py-1 rounded-full border border-neutral-200 text-[11px] font-semibold text-[#111114] hover:border-[#DF1B33] cursor-pointer"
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
                      <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#111114]">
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
                                  ? 'bg-[#111114] text-white'
                                  : 'bg-white text-neutral-600'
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
                                  className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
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
                                    className="accent-[#DF1B33]"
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
                          className="px-5 py-2 rounded-full bg-[#DF1B33] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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

          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4 h-fit">
            <h2 className="font-display font-bold text-lg text-[#111114]">
              {isAr
                ? `تذاكر الدعم الفني (${tickets.length})`
                : `Support Tickets (${tickets.length})`}
            </h2>
            {tickets.length === 0 ? (
              <p className="text-sm text-neutral-500">
                {isAr ? 'لا توجد استفسارات دعم مفتوحة حالياً.' : 'No open support inquiries.'}
              </p>
            ) : (
              <div className="space-y-3">
                {tickets.map((ticket) => (
                  <div key={ticket.id} className="p-4 rounded-2xl bg-[#F5F5F7] space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{ticket.subject}</span>
                      <span className="text-[#DF1B33]">
                        {isAr ? (ticket.status === 'Open' ? 'مفتوحة' : 'تم الحل') : ticket.status}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">{ticket.message}</p>
                    <p className="text-[11px] text-neutral-400">{ticket.email}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: COUNTRIES & SHIPPING */}
      {tab === 'countries' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-[#111114]">
              {isAr ? 'الدول ومناطق التوصيل والعملات' : 'Countries, Currencies & Delivery Zones'}
            </h2>
            <button
              type="button"
              onClick={openNewCountryForm}
              className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة دولة جديدة' : 'Add Country'}</span>
            </button>
          </div>

          {showCountryForm && (
            <form
              onSubmit={handleSaveCountry}
              className="bg-[#F5F5F7] rounded-3xl p-6 space-y-4 border border-neutral-200"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-[#111114]">
                  {editingCountryId
                    ? isAr
                      ? 'تعديل إعدادات الدولة'
                      : 'Edit Country'
                    : isAr
                    ? 'إضافة دولة جديدة'
                    : 'Add Country'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCountryForm(false)}
                  className="text-xs font-semibold text-neutral-500 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={ctCode}
                  onChange={(e) => setCtCode(e.target.value)}
                  placeholder="ISO (EG, SA)"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm uppercase font-mono"
                />
                <input
                  type="text"
                  required
                  value={ctFlag}
                  onChange={(e) => setCtFlag(e.target.value)}
                  placeholder="Flag (🇪🇬)"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  value={ctNameEn}
                  onChange={(e) => setCtNameEn(e.target.value)}
                  placeholder={isAr ? 'الاسم بالإنجليزية' : 'Name (EN)'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={ctNameAr}
                  onChange={(e) => setCtNameAr(e.target.value)}
                  placeholder={isAr ? 'الاسم بالعربية' : 'Name (AR)'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'كود الهاتف' : 'Dial Code'}
                  </label>
                  <input
                    type="text"
                    required
                    value={ctDialCode}
                    onChange={(e) => setCtDialCode(e.target.value)}
                    placeholder="+20"
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'كود العملة' : 'Currency Code'}
                  </label>
                  <input
                    type="text"
                    required
                    value={ctCurrCode}
                    onChange={(e) => setCtCurrCode(e.target.value)}
                    placeholder="EGP"
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'رمز العملة' : 'Currency Symbol'}
                  </label>
                  <input
                    type="text"
                    required
                    value={ctCurrSymbol}
                    onChange={(e) => setCtCurrSymbol(e.target.value)}
                    placeholder="EGP / $"
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'سعر الشحن' : 'Shipping Fee'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ctShippingFee}
                    onChange={(e) => setCtShippingFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'حد الشحن المجاني' : 'Free Shipping ≥'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ctFreeThreshold}
                    onChange={(e) => setCtFreeThreshold(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'الحد الأدنى للطلب' : 'Min Order'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ctMinOrder}
                    onChange={(e) => setCtMinOrder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="number"
                  step="any"
                  value={ctLat}
                  onChange={(e) => setCtLat(e.target.value)}
                  placeholder="Center Lat"
                  className="px-3.5 py-2.5 rounded-xl bg-white text-xs font-mono"
                />
                <input
                  type="number"
                  step="any"
                  value={ctLng}
                  onChange={(e) => setCtLng(e.target.value)}
                  placeholder="Center Lng"
                  className="px-3.5 py-2.5 rounded-xl bg-white text-xs font-mono"
                />
                <input
                  type="number"
                  min={10}
                  value={ctRadiusKm}
                  onChange={(e) => setCtRadiusKm(e.target.value)}
                  placeholder={isAr ? 'نطاق التغطية (كم)' : 'Delivery Radius (km)'}
                  className="px-3.5 py-2.5 rounded-xl bg-white text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={ctSortOrder}
                  onChange={(e) => setCtSortOrder(e.target.value)}
                  placeholder={isAr ? 'الترتيب' : 'Sort Order'}
                  className="px-3.5 py-2.5 rounded-xl bg-white text-xs tabular-nums"
                />
              </div>

              <input
                type="text"
                value={ctZonesText}
                onChange={(e) => setCtZonesText(e.target.value)}
                placeholder={
                  isAr
                    ? 'مناطق التوصيل / المدن المدعومة (مفصولة بفاصلة)'
                    : 'Supported Cities / Delivery Zones (comma-separated)'
                }
                className="w-full px-4 py-2.5 rounded-xl bg-white text-sm"
              />

              <div className="flex flex-wrap gap-5 text-xs font-semibold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ctActive}
                    onChange={(e) => setCtActive(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'دولة مفعّلة' : 'Active Country'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ctAllowReg}
                    onChange={(e) => setCtAllowReg(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'السماح بالتسجيل' : 'Allow Registration'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ctAllowOrders}
                    onChange={(e) => setCtAllowOrders(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>{isAr ? 'السماح باستقبال الطلبات' : 'Allow Orders'}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingCountry}
                className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer"
              >
                {savingCountry ? t.auth.pleaseWait : isAr ? 'حفظ الدولة' : 'Save Country'}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {countries.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{c.flag}</span>
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#111114]">
                        {isAr ? c.nameAr : c.nameEn} ({c.code})
                      </h3>
                      <p className="text-[11px] text-neutral-500">
                        {c.dialCode} · {c.currencySymbol} ({c.currencyCode})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCountryForm(c)}
                      className="p-2 rounded-full hover:bg-neutral-100 cursor-pointer"
                      aria-label="Edit country"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteCountryAdmin(c.id);
                          await refreshCatalog();
                          showToast(isAr ? 'تم حذف الدولة.' : 'Country deleted.', 'info');
                        } catch {
                          showToast(
                            isAr ? 'تعذر حذف الدولة.' : 'Failed to delete country.',
                            'error'
                          );
                        }
                      }}
                      className="p-2 rounded-full hover:bg-red-50 text-neutral-400 hover:text-[#DF1B33] cursor-pointer"
                      aria-label="Delete country"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-xs text-neutral-600 bg-[#F5F5F7] rounded-2xl p-3 space-y-1">
                  <p>
                    {isAr ? 'الشحن:' : 'Shipping:'}{' '}
                    <strong>
                      {c.currencySymbol} {c.shippingFee}
                    </strong>{' '}
                    · {isAr ? 'مجاني فوق' : 'Free ≥'}{' '}
                    <strong>{c.freeShippingThreshold}</strong>
                  </p>
                  <p>
                    {isAr ? 'الحد الأدنى:' : 'Min order:'}{' '}
                    <strong>{c.minOrderAmount}</strong> ·{' '}
                    {isAr ? 'نطاق التغطية:' : 'Radius:'}{' '}
                    <strong>{c.deliveryRadiusKm} km</strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span
                    className={`px-2 py-0.5 rounded-md ${
                      c.active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-neutral-100 text-neutral-500'
                    }`}
                  >
                    {c.active ? (isAr ? 'مفعلة' : 'Active') : isAr ? 'معطلة' : 'Inactive'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md ${
                      c.allowOrders
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-amber-50 text-amber-700'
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
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: WEBSITE SETTINGS, BRANDING, FAVICON, FONTS & HOMEPAGE LAYOUT */}
      {tab === 'website' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Brand Name, Logo, Favicon & SEO Titles */}
          <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-5">
            <h2 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
              <Palette className="w-5 h-5 text-[#DF1B33]" />
              <span>
                {isAr
                  ? 'هوية الموقع، الأيقونة والشعار'
                  : 'Site Identity, Titles, Logo & Favicon'}
              </span>
            </h2>

            <div className="p-4 rounded-2xl bg-[#F5F5F7] flex flex-wrap items-center justify-between gap-4">
              {resolvedPreviewLogo ? (
                <div className="inline-flex items-center gap-2">
                  <img
                    src={resolvedPreviewLogo}
                    alt={brandNameAr || brandNameEn}
                    className="h-9 max-w-[140px] object-contain"
                  />
                  <span className="font-display font-extrabold text-xl text-[#111114]">
                    {isAr ? brandNameAr : brandNameEn}
                  </span>
                </div>
              ) : (
                <BrandLogo size="md" />
              )}

              {resolvedPreviewFavicon && (
                <div className="inline-flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-neutral-200">
                  <img src={resolvedPreviewFavicon} alt="Favicon" className="w-5 h-5 object-contain" />
                  <span className="text-[11px] font-semibold text-neutral-600">Favicon</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'اسم المتجر (EN)' : 'Store Name (EN)'}
                </label>
                <input
                  type="text"
                  value={brandNameEn}
                  onChange={(e) => setBrandNameEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'اسم المتجر (AR)' : 'Store Name (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={brandNameAr}
                  onChange={(e) => setBrandNameAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'عنوان التبويب (EN)' : 'Browser Tab Title (EN)'}
                </label>
                <input
                  type="text"
                  value={browserTitleEn}
                  onChange={(e) => setBrowserTitleEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'عنوان التبويب (AR)' : 'Browser Tab Title (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={browserTitleAr}
                  onChange={(e) => setBrowserTitleAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'عنوان الصفحة الافتراضي (EN)' : 'Default Page Title (EN)'}
                </label>
                <input
                  type="text"
                  value={defaultPageTitleEn}
                  onChange={(e) => setDefaultPageTitleEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'عنوان الصفحة الافتراضي (AR)' : 'Default Page Title (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={defaultPageTitleAr}
                  onChange={(e) => setDefaultPageTitleAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'اسم زر الأقسام (EN)' : 'Categories Button Name (EN)'}
                </label>
                <input
                  type="text"
                  value={categoriesBtnLabelEn}
                  onChange={(e) => setCategoriesBtnLabelEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isAr ? 'اسم زر الأقسام (AR)' : 'Categories Button Name (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={categoriesBtnLabelAr}
                  onChange={(e) => setCategoriesBtnLabelAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                value={siteDescriptionEn}
                onChange={(e) => setSiteDescriptionEn(e.target.value)}
                placeholder={isAr ? 'وصف الموقع Meta (EN)' : 'Site Meta Description (EN)'}
                className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
              />
              <textarea
                rows={2}
                dir="rtl"
                value={siteDescriptionAr}
                onChange={(e) => setSiteDescriptionAr(e.target.value)}
                placeholder={isAr ? 'وصف الموقع Meta (AR)' : 'Site Meta Description (AR)'}
                className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
              />
            </div>

            {/* Logo Uploader */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
                <span>{isAr ? 'شعار الموقع (Logo)' : 'Brand Logo'}</span>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="text-[#DF1B33] cursor-pointer"
                  >
                    {isAr ? 'استعادة الافتراضي' : 'Reset'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer">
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
                  className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
            </div>

            {/* Favicon Uploader */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
                <span>{isAr ? 'أيقونة التبويب (Favicon)' : 'Browser Tab Icon (Favicon)'}</span>
                {faviconUrl && (
                  <button
                    type="button"
                    onClick={() => setFaviconUrl('')}
                    className="text-[#DF1B33] cursor-pointer"
                  >
                    {isAr ? 'إزالة' : 'Clear'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer">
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
                  className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
            </div>

            {/* Contact & Social */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-100">
              <input
                type="text"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder={isAr ? 'بريد التواصل' : 'Contact Email'}
                className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
              />
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder={isAr ? 'هاتف التواصل' : 'Contact Phone'}
                className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
              />
              <input
                type="text"
                value={contactAddress}
                onChange={(e) => setContactAddress(e.target.value)}
                placeholder={isAr ? 'عنوان المتجر' : 'Store Address'}
                className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
              />
              <input
                type="text"
                value={socialInstagram}
                onChange={(e) => setSocialInstagram(e.target.value)}
                placeholder="Instagram URL"
                className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
              />
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 block">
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
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Language Settings, Typography, Homepage Sections Order & Save */}
          <div className="lg:col-span-6 space-y-6">
            {/* Website Default Language & Switcher Control */}
            <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
                    <Globe className="w-5 h-5 text-[#DF1B33]" />
                    <span>
                      {isAr ? 'لغة الموقع وتفعيل التبديل' : 'Site Language & Switcher Control'}
                    </span>
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {isAr
                      ? 'تحكم في اللغة الافتراضية للمتجر وإمكانية تغيير اللغة للزوار.'
                      : 'Choose the default store language and whether visitors can switch languages.'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F5F5F7] flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-xs sm:text-sm font-bold text-[#111114] block">
                    {isAr ? 'تفعيل زر تغيير لغة الموقع' : 'Enable Language Switching'}
                  </span>
                  <span className="text-[11px] text-neutral-500 block">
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
                    allowLanguageSwitchInput ? 'bg-[#DF1B33]' : 'bg-neutral-300'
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
                <label className="text-xs font-semibold text-neutral-600 block">
                  {isAr ? 'اللغة الافتراضية للموقع' : 'Default Website Language'}
                </label>
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F5F5F7]">
                  <button
                    type="button"
                    onClick={() => setDefaultLanguageInput('ar')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      defaultLanguageInput === 'ar'
                        ? 'bg-[#DF1B33] text-white shadow-xs'
                        : 'text-neutral-600 hover:text-[#111114]'
                    }`}
                  >
                    العربية (AR · RTL)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultLanguageInput('en')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      defaultLanguageInput === 'en'
                        ? 'bg-[#111114] text-white shadow-xs'
                        : 'text-neutral-600 hover:text-[#111114]'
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
                      brandNameEn: brandNameEn.trim() || 'Safqa',
                      brandNameAr: brandNameAr.trim() || 'صفقة',
                      browserTitleEn: browserTitleEn.trim() || 'Safqa',
                      browserTitleAr: browserTitleAr.trim() || 'صفقة',
                      defaultPageTitleEn: defaultPageTitleEn.trim() || 'Shop Smart Deals',
                      defaultPageTitleAr: defaultPageTitleAr.trim() || 'تسوق أفضل العروض',
                      siteDescriptionEn: siteDescriptionEn.trim(),
                      siteDescriptionAr: siteDescriptionAr.trim(),
                      logoUrl: logoUrl.trim(),
                      faviconUrl: faviconUrl.trim(),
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
                      categoriesBtnLabelEn: categoriesBtnLabelEn.trim() || 'Safqa Categories',
                      categoriesBtnLabelAr: categoriesBtnLabelAr.trim() || 'أقسام صفقة',
                      categoriesBtnColor: categoriesBtnColor.trim() || '#DF1B33',
                      categoriesBtnStyle,
                      defaultLanguage: defaultLanguageInput,
                      allowLanguageSwitch: allowLanguageSwitchInput,
                      productTypes: productTypesList,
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
                className="w-full py-2.5 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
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
            <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
              <h2 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
                <Type className="w-5 h-5 text-[#DF1B33]" />
                <span>{isAr ? 'الخطوط المخصصة (عربي / إنجليزي)' : 'Custom Fonts (AR & EN)'}</span>
              </h2>

              <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2.5">
                <span className="text-xs font-bold text-[#111114] block">
                  {isAr ? 'الخط العربي (.woff2 / .ttf)' : 'Arabic Font (.woff2 / .ttf)'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={arabicFontName}
                    onChange={(e) => setArabicFontName(e.target.value)}
                    placeholder="Cairo"
                    className="px-3 py-2 rounded-xl bg-white text-xs font-semibold"
                  />
                  <label className="px-3 py-2 rounded-xl bg-[#111114] text-white text-xs font-semibold text-center cursor-pointer">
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
                  className="w-full px-3 py-2 rounded-xl bg-white text-xs"
                />
                <p
                  dir="rtl"
                  style={{
                    fontFamily: resolvedPreviewArFont
                      ? `'SafqaPreviewArabic', '${arabicFontName || 'Cairo'}', sans-serif`
                      : `'${arabicFontName || 'Cairo'}', sans-serif`,
                  }}
                  className="text-xs bg-white/80 rounded-xl px-3 py-2"
                >
                  معاينة العربية: {brandNameAr || 'صفقة'} — متجر شامل بتصميم عصري
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2.5">
                <span className="text-xs font-bold text-[#111114] block">
                  {isAr ? 'الخط الإنجليزي (.woff2 / .ttf)' : 'English Font (.woff2 / .ttf)'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={englishFontName}
                    onChange={(e) => setEnglishFontName(e.target.value)}
                    placeholder="Outfit"
                    className="px-3 py-2 rounded-xl bg-white text-xs font-semibold"
                  />
                  <label className="px-3 py-2 rounded-xl bg-[#111114] text-white text-xs font-semibold text-center cursor-pointer">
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
                  className="w-full px-3 py-2 rounded-xl bg-white text-xs"
                />
                <p
                  dir="ltr"
                  style={{
                    fontFamily: resolvedPreviewEnFont
                      ? `'SafqaPreviewEnglish', '${englishFontName || 'Outfit'}', sans-serif`
                      : `'${englishFontName || 'Outfit'}', sans-serif`,
                  }}
                  className="text-xs bg-white/80 rounded-xl px-3 py-2"
                >
                  English Preview: {brandNameEn || 'Safqa'} — Multi-Category Commerce
                </p>
              </div>
            </div>

            {/* Homepage Sections Visibility & Order */}
            <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
              <h2 className="font-display font-bold text-lg text-[#111114]">
                {isAr
                  ? 'ترتيب وظهور أقسام الصفحة الرئيسية'
                  : 'Homepage Sections Order & Visibility'}
              </h2>
              <div className="space-y-2">
                {homeSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#F5F5F7]"
                  >
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-[#111114] cursor-pointer">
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
                        className="accent-[#DF1B33]"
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
                        className="p-1.5 rounded-lg bg-white text-neutral-700 disabled:opacity-30 cursor-pointer"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === homeSections.length - 1}
                        onClick={() => moveHomeSection(idx, 1)}
                        className="p-1.5 rounded-lg bg-white text-neutral-700 disabled:opacity-30 cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'الدولة الافتراضية' : 'Default Country'}
                  </label>
                  <select
                    value={defaultCountryInput}
                    onChange={(e) => setDefaultCountryInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs font-semibold"
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'شحن افتراضي' : 'Default Shipping'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={shippingFeeInput}
                    onChange={(e) => setShippingFeeInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                    {isAr ? 'حد الشحن المجاني' : 'Free Shipping ≥'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={freeThresholdInput}
                    onChange={(e) => setFreeThresholdInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs tabular-nums"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={savingWebsite}
                onClick={async () => {
                  setSavingWebsite(true);
                  try {
                    await updateStoreConfigAdmin({
                      shippingFee: Number(shippingFeeInput) || 20,
                      freeShippingThreshold: Number(freeThresholdInput) || 350,
                      seeded: catalogSeeded,
                      brandNameEn: brandNameEn.trim() || 'Safqa',
                      brandNameAr: brandNameAr.trim() || 'صفقة',
                      browserTitleEn: browserTitleEn.trim() || 'Safqa',
                      browserTitleAr: browserTitleAr.trim() || 'صفقة',
                      defaultPageTitleEn: defaultPageTitleEn.trim() || 'Shop Smart Deals',
                      defaultPageTitleAr: defaultPageTitleAr.trim() || 'تسوق أفضل العروض',
                      siteDescriptionEn: siteDescriptionEn.trim(),
                      siteDescriptionAr: siteDescriptionAr.trim(),
                      logoUrl: logoUrl.trim(),
                      faviconUrl: faviconUrl.trim(),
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
                      categoriesBtnLabelEn: categoriesBtnLabelEn.trim() || 'Safqa Categories',
                      categoriesBtnLabelAr: categoriesBtnLabelAr.trim() || 'أقسام صفقة',
                      categoriesBtnColor: categoriesBtnColor.trim() || '#DF1B33',
                      categoriesBtnStyle,
                      defaultLanguage: defaultLanguageInput,
                      allowLanguageSwitch: allowLanguageSwitchInput,
                      productTypes: productTypesList,
                    });
                    const prevDefault = storeConfig.defaultLanguage || 'en';
                    await refreshCatalog();
                    if (allowLanguageSwitchInput && defaultLanguageInput !== prevDefault) {
                      setLang(defaultLanguageInput);
                    }
                    showToast(
                      isAr
                        ? 'تم حفظ كافة إعدادات الموقع والخطوط والأقسام بنجاح.'
                        : 'Website settings, branding, favicon & layout saved!',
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
                className="w-full py-3.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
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

      {/* RICH ORDER DETAILS MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedOrderId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-order-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-neutral-100"
          >
            {/* Sticky Modal Header */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 sm:px-7 py-4 border-b border-neutral-100 flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2
                    id="admin-order-modal-title"
                    className="font-mono font-extrabold text-base sm:text-lg text-[#111114]"
                  >
                    {selectedOrder.orderNumber}
                  </h2>
                  <StatusLabel status={selectedOrder.status} />
                </div>
                {formatOrderTimestamp(selectedOrder.createdAt) && (
                  <p className="text-xs text-neutral-500">
                    {formatOrderTimestamp(selectedOrder.createdAt)}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyOrderSummary(selectedOrder)}
                  className="px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-[#111114] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'نسخ الملخص' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-[#111114] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-6">
              {/* 1. Quick Status Controls */}
              <div className="bg-[#F5F5F7] rounded-2xl p-4 space-y-2.5">
                <span className="text-xs font-bold text-neutral-600 block">
                  {isAr ? 'تحديث حالة الطلب سريعاً' : 'Quick Order Status Update'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {(['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as OrderStatus[]).map(
                    (st) => {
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
                                ? 'bg-[#DF1B33] text-white shadow-xs'
                                : 'bg-[#111114] text-white shadow-xs'
                              : 'bg-white text-neutral-700 hover:bg-neutral-200'
                          }`}
                        >
                          {t.statuses[st]}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* 2. Customer Info & Direct Contact */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-neutral-100 p-4 space-y-3 bg-white">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-500 uppercase tracking-wide">
                    <User className="w-4 h-4 text-[#DF1B33]" />
                    <span>{isAr ? 'بيانات العميل' : 'Customer Details'}</span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-display font-bold text-base text-[#111114]">
                      {selectedOrder.customerName}
                    </p>
                    {(selectedOrder.customerPhone || selectedOrder.shippingAddress.phone) && (
                      <p className="text-sm text-neutral-700 flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <span dir="ltr" className="font-mono">
                          {selectedOrder.customerPhone || selectedOrder.shippingAddress.phone}
                        </span>
                      </p>
                    )}
                    {selectedOrder.customerEmail &&
                      !isSyntheticPhoneEmail(selectedOrder.customerEmail) && (
                        <p className="text-xs text-neutral-500 flex items-center gap-2 truncate">
                          <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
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
                            className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] hover:bg-neutral-200 text-[#111114] text-xs font-semibold inline-flex items-center gap-1.5"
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
                <div className="rounded-2xl border border-neutral-100 p-4 space-y-3 bg-white">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-500 uppercase tracking-wide">
                    <MapPin className="w-4 h-4 text-[#DF1B33]" />
                    <span>{isAr ? 'عنوان التوصيل' : 'Delivery Address'}</span>
                  </div>

                  <div className="text-sm text-[#111114] space-y-1">
                    <p className="font-semibold">
                      {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.country}
                    </p>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      {selectedOrder.shippingAddress.street}
                      {selectedOrder.shippingAddress.building
                        ? ` · ${isAr ? 'مبنى' : 'Bldg'} ${selectedOrder.shippingAddress.building}`
                        : ''}
                      {selectedOrder.shippingAddress.apartment
                        ? ` · ${isAr ? 'شقة/دور' : 'Apt/Floor'} ${selectedOrder.shippingAddress.apartment}`
                        : ''}
                    </p>
                    {selectedOrder.shippingAddress.landmark && (
                      <p className="text-xs text-neutral-500">
                        <span className="font-semibold">
                          {isAr ? 'علامة مميزة:' : 'Landmark:'}
                        </span>{' '}
                        {selectedOrder.shippingAddress.landmark}
                      </p>
                    )}
                    {selectedOrder.shippingAddress.postalCode && (
                      <p className="text-xs text-neutral-500">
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
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-[#DF1B33] text-xs font-semibold"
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
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-500 uppercase tracking-wide">
                    <Package className="w-4 h-4 text-[#DF1B33]" />
                    <span>
                      {isAr
                        ? `المنتجات المطلوبة (${selectedOrder.items.reduce((s, i) => s + (i.quantity || 1), 0)} قطعة)`
                        : `What the Customer Ordered (${selectedOrder.items.reduce((s, i) => s + (i.quantity || 1), 0)} items)`}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-100 bg-white overflow-hidden">
                  {selectedOrder.items.map((item, idx) => {
                    const catalogProduct = products.find((p) => p.id === item.productId);
                    return (
                      <div
                        key={`${selectedOrder.id}-item-${item.productId}-${idx}`}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0 border border-neutral-100">
                            <SneakerImage
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="space-y-1.5 min-w-0">
                            <p className="font-display font-bold text-sm sm:text-base text-[#111114]">
                              {item.name}
                            </p>
                            {catalogProduct?.sku && (
                              <p className="font-mono text-[11px] text-neutral-400">
                                SKU: {catalogProduct.sku}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-1 rounded-lg bg-[#F5F5F7] text-xs font-semibold text-[#111114]">
                                {isAr ? 'المقاس / الخيار:' : 'Option:'} {item.size}
                              </span>
                              <span className="px-2.5 py-1 rounded-lg bg-[#F5F5F7] text-xs font-semibold text-[#111114] inline-flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                                  style={{ backgroundColor: item.colorHex || '#111114' }}
                                />
                                <span>{item.colorName}</span>
                              </span>
                              <span className="px-2.5 py-1 rounded-lg bg-red-50 text-[#DF1B33] text-xs font-bold tabular-nums">
                                {isAr ? 'الكمية:' : 'Qty:'} ×{item.quantity}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 ps-22 sm:ps-0">
                          <span className="text-xs text-neutral-400 tabular-nums">
                            {formatOrderMoney(selectedOrder, item.price)} × {item.quantity}
                          </span>
                          <span className="font-display font-extrabold text-base text-[#111114] tabular-nums">
                            {formatOrderMoney(selectedOrder, item.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 5. Payment & Financial Summary */}
              <div className="rounded-2xl bg-[#F5F5F7] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-200/80">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#111114]">
                    {selectedOrder.paymentMethod === 'cod' ? (
                      <Banknote className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <CreditCard className="w-4 h-4 text-[#DF1B33]" />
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
                    <span className="text-xs text-neutral-500">{selectedOrder.paymentSummary}</span>
                    {selectedOrder.promoCode && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#111114] text-white font-mono text-[11px] font-bold">
                        {selectedOrder.promoCode}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-neutral-600">
                    <span>{t.cart.subtotal}</span>
                    <span className="font-semibold tabular-nums">
                      {formatOrderMoney(selectedOrder, selectedOrder.subtotal)}
                    </span>
                  </div>
                  {selectedOrder.discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>{t.checkout.discount}</span>
                      <span className="font-semibold tabular-nums">
                        -{formatOrderMoney(selectedOrder, selectedOrder.discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-600">
                    <span>{t.cart.shipping}</span>
                    <span className="font-semibold tabular-nums">
                      {selectedOrder.shippingFee === 0
                        ? t.cart.free
                        : formatOrderMoney(selectedOrder, selectedOrder.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-neutral-200/80 text-base font-extrabold text-[#111114]">
                    <span>{t.cart.total}</span>
                    <span className="text-[#DF1B33] text-lg tabular-nums">
                      {formatOrderMoney(selectedOrder, selectedOrder.total)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
