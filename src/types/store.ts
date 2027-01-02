export type SneakerCategory = string;

export type ProductType =
  | 'shoes'
  | 'clothing'
  | 'supermarket'
  | 'electronics'
  | 'home'
  | 'beauty'
  | 'accessories'
  | 'general';

export type AdminPermissionKey =
  | 'manageProducts'
  | 'manageCategories'
  | 'manageOffers'
  | 'manageOrders'
  | 'manageCustomers'
  | 'manageCountries'
  | 'manageWebsiteSettings'
  | 'manageMerchants'
  | 'managePayments'
  | 'viewAnalytics'
  | 'manageAdmins';

export type UserRole = 'customer' | 'admin' | 'super_admin';

export type ProductDisplayMode = 'list' | 'grid';

export type ProductApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface ProductAttributes {
  gender?: string;
  material?: string;
  weight?: string;
  volume?: string;
  unit?: string;
  expiryDate?: string;
  ram?: string;
  storage?: string;
  condition?: string;
  model?: string;
  specs?: string;
  warranty?: string;
  customTypeId?: string;
  [key: string]: string | undefined;
}

export type CategoryFieldType =
  | 'sizes'
  | 'colors'
  | 'brand'
  | 'text'
  | 'number'
  | 'select'
  | 'date';

export interface CategoryFieldDefinition {
  id: string;
  labelEn: string;
  labelAr: string;
  type: CategoryFieldType;
  options?: string[];
  required?: boolean;
  placeholderEn?: string;
  placeholderAr?: string;
  isBuiltIn?: boolean;
}

export interface ProductTypeFields {
  material?: boolean;
  weightVolume?: boolean;
  expiryDate?: boolean;
  modelWarranty?: boolean;
}

export interface ProductTypeDefinition {
  id: string;
  baseType: ProductType;
  nameEn: string;
  nameAr: string;
  optionPresets: string[];
  optionLabelEn?: string;
  optionLabelAr?: string;
  fields: ProductTypeFields;
  active: boolean;
  isBuiltIn?: boolean;
}

export interface ProductPendingEdit {
  name?: string;
  subtitle?: string;
  description?: string;
  category?: string;
  categoryId?: string;
  subcategory?: string;
  brand?: string;
  sku?: string;
  productType?: ProductType;
  attributes?: ProductAttributes;
  price?: number;
  compareAtPrice?: number;
  stock?: number;
  images?: string[];
  colors?: ProductColor[];
  sizes?: string[];
  youtube_url?: string;
  youtubeVideoId?: string;
  submittedAt?: string;
}

export interface ProductPendingEditRecord {
  productId: string;
  merchantId: string;
  pendingEdit: ProductPendingEdit;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  categoryId?: string;
  subcategory?: string;
  brand?: string;
  sku?: string;
  productType?: ProductType;
  attributes?: ProductAttributes;
  status?: 'published' | 'draft';
  availability?: 'in_stock' | 'out_of_stock' | 'preorder';
  sortOrder?: number;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  images: string[];
  youtube_url?: string;
  youtubeVideoId?: string;
  colors: ProductColor[];
  sizes: string[];
  featured: boolean;
  bestSeller: boolean;
  active: boolean;
  rating?: number;
  soldCount: number;
  isDemo?: boolean;
  merchantId?: string;
  merchantName?: string;
  merchantActive?: boolean;
  approvalStatus?: ProductApprovalStatus;
  rejectionReason?: string;
  hasPendingEdit?: boolean;
  pendingEdit?: ProductPendingEdit;
  lastOrderId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const MAX_ORDER_ITEMS = 5;

export type CategoryDesignVariant = 'layout_1' | 'layout_2' | 'layout_3';
export type CategoryBackgroundMode = 'preset' | 'image' | 'color';

export interface CategoryHeroFeature {
  icon: string;
  labelAr: string;
  labelEn: string;
  visible?: boolean;
}

export interface SubcategoryIconConfig {
  iconName?: string;
  iconUrl?: string;
}

export interface Category {
  id: string;
  nameEn: string;
  nameAr: string;
  descriptionEn?: string;
  descriptionAr?: string;
  iconName: string;
  iconUrl?: string;
  bannerImage?: string;
  accentColor: string;
  productType?: ProductType;
  fieldSchema?: CategoryFieldDefinition[];
  designVariant?: CategoryDesignVariant;
  backgroundMode?: CategoryBackgroundMode;
  backgroundPreset?: string;
  backgroundValue?: string;
  backgroundOpacity?: number;
  backgroundBlur?: number;
  heroTitleAr?: string;
  heroTitleEn?: string;
  heroSubtitleAr?: string;
  heroSubtitleEn?: string;
  heroCtaAr?: string;
  heroCtaEn?: string;
  heroBgColor?: string;
  heroShowFeatures?: boolean;
  heroFeatures?: CategoryHeroFeature[];
  subcategories?: string[];
  subcategoryIcons?: Record<string, SubcategoryIconConfig>;
  sortOrder: number;
  active: boolean;
  showOnHome: boolean;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GeoLatLng {
  lat: number;
  lng: number;
}

export interface CountrySetting {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  flag: string;
  dialCode: string;
  currencyCode: string;
  currencySymbol: string;
  shippingFee: number;
  freeShippingThreshold: number;
  minOrderAmount: number;
  centerLat: number;
  centerLng: number;
  deliveryRadiusKm: number;
  deliveryZones?: string[];
  zonePolygons?: Record<string, GeoLatLng[]>;
  allowRegistration: boolean;
  allowOrders: boolean;
  active: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Offer {
  id: string;
  title: string;
  subtitle: string;
  offerType?: 'product' | 'standalone';
  code?: string;
  discountPercent: number;
  specialPrice?: number;
  productId?: string;
  productIds?: string[];
  bannerImage?: string;
  category: string;
  startDate?: string;
  endDate?: string;
  sortOrder?: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PromoDiscountType = 'percent' | 'fixed';

export interface PromoCode {
  id: string;
  code: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount?: number;
  startDate?: string;
  endDate?: string;
  totalUsageLimit?: number;
  perUserUsageLimit?: number;
  categoryIds?: string[];
  productIds?: string[];
  active: boolean;
  usedCount: number;
  totalDiscountGiven: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BannerDestinationType = 'category' | 'product' | 'offer' | 'url';

export type BannerType = 'designed' | 'full_image';

export type BannerHeightMode = 'compact' | 'medium' | 'tall' | 'auto';

export type BannerImageFit = 'cover' | 'contain' | 'fill';

export interface Banner {
  id: string;
  categoryId: string;
  bannerType?: BannerType;
  imageUrl: string;
  fullImageUrl?: string;
  mobileImageUrl?: string;
  posterImageUrl?: string;
  bannerHeight?: BannerHeightMode;
  imageFit?: BannerImageFit;
  imageScale?: number;
  imagePosX?: number;
  imagePosY?: number;
  showText?: boolean;
  showCta?: boolean;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  ctaAr: string;
  ctaEn: string;
  bgColor: string;
  textColor: string;
  destinationType: BannerDestinationType;
  destinationValue: string;
  startDate?: string;
  endDate?: string;
  sortOrder: number;
  active: boolean;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  building?: string;
  apartment?: string;
  landmark?: string;
  city: string;
  postalCode: string;
  country: string;
  countryCode?: string;
  lat?: number;
  lng?: number;
  isDefault: boolean;
}

export type PaymentMethodType = 'cod' | 'manual_transfer' | 'online';

export interface PaymentMethodConfig {
  id: string;
  nameEn: string;
  nameAr: string;
  iconName: string;
  type: PaymentMethodType;
  accountNumber?: string;
  instructionsEn?: string;
  instructionsAr?: string;
  requiresReceipt: boolean;
  enabled: boolean;
  sortOrder: number;
  isBuiltIn?: boolean;
}

export type PaymentMethod = string;

export type MerchantStatus = 'active' | 'suspended' | 'revoked';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  countryCode?: string;
  countryName?: string;
  selectedZone?: string;
  photoURL?: string;
  role: UserRole;
  permissions?: AdminPermissionKey[];
  isMerchant?: boolean;
  merchantStatus?: 'pending' | MerchantStatus;
  preferredPayment?: PaymentMethod;
  savedCardHint?: string;
  notificationsEnabled?: boolean;
  addresses?: Address[];
  blocked?: boolean;
  blockedReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminGrant {
  uid: string;
  email?: string;
  displayName?: string;
  role: 'admin' | 'super_admin';
  permissions?: AdminPermissionKey[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchantApplication {
  userId: string;
  storeName: string;
  ownerName: string;
  phone: string;
  address: string;
  requestedCategoryIds: string[];
  bio?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  approvedCategoryIds?: string[];
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchantAccount {
  userId: string;
  storeName: string;
  ownerName: string;
  phone?: string;
  address?: string;
  bio?: string;
  allowedCategoryIds: string[];
  status: MerchantStatus;
  suspendedReason?: string;
  approvedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  id: string;
  userId: string;
  productId: string;
  name: string;
  image: string;
  price: number;
  size: string;
  colorName: string;
  colorHex: string;
  quantity: number;
  updatedAt?: unknown;
}

export interface WishlistItem {
  userId: string;
  productId: string;
  createdAt?: unknown;
}

export type OrderStatus =
  | 'AwaitingConfirmation'
  | 'Pending'
  | 'Confirmed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  size: string;
  colorName: string;
  colorHex: string;
  price: number;
  quantity: number;
  merchantId?: string;
  merchantName?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  countryCode?: string;
  countryDocId?: string;
  currencySymbol?: string;
  shippingAddress: Omit<Address, 'id' | 'label' | 'isDefault'>;
  paymentMethod: PaymentMethod;
  paymentMethodId?: string;
  paymentSummary: string;
  paymentReceiptUrl?: string;
  paymentReference?: string;
  merchantIds?: string[];
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  promoCode?: string;
  promoCodeId?: string;
  promoOfferId?: string;
  promoUsageRestored?: boolean;
  stockRestored?: boolean;
  cancelledBy?: string;
  cancelReason?: string;
  cancelledAt?: unknown;
  expiresAt?: unknown;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchantOrder {
  id: string;
  orderId: string;
  orderNumber: string;
  merchantId: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  street?: string;
  building?: string;
  apartment?: string;
  landmark?: string;
  city?: string;
  country?: string;
  lat?: number;
  lng?: number;
  items: OrderItem[];
  subtotal: number;
  currencySymbol?: string;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserNotification {
  id: string;
  userId: string;
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  type:
    | 'product_approved'
    | 'product_rejected'
    | 'edit_approved'
    | 'edit_rejected'
    | 'merchant_approved'
    | 'merchant_rejected'
    | 'merchant_suspended'
    | 'order_update'
    | 'info';
  relatedId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface SupportTicket {
  id: string;
  userId: string;
  email: string;
  subject: string;
  message: string;
  status: 'Open' | 'Resolved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReviewStatus = 'pending' | 'approved' | 'hidden';

export interface ProductReview {
  id: string;
  productId: string;
  productName?: string;
  productImage?: string;
  merchantId?: string;
  orderId: string;
  orderNumber?: string;
  userId: string;
  customerName: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  adminReply?: string;
  repliedBy?: string;
  repliedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReportTargetType = 'review' | 'product' | 'merchant';
export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'inappropriate'
  | 'fraud'
  | 'counterfeit'
  | 'other';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface ContentReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  targetOwnerId?: string;
  productId?: string;
  reason: ReportReason;
  details?: string;
  reporterId: string;
  status: ReportStatus;
  actionTaken?: string;
  resolvedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppLanguage = 'en' | 'ar';

export type HomeSectionId =
  | 'categories'
  | 'todays_deals'
  | 'latest_products'
  | 'best_sellers'
  | 'featured_products'
  | 'category_shelves';

export interface HomeSectionConfig {
  id: HomeSectionId;
  enabled: boolean;
  sortOrder: number;
  buttonLabelEn?: string;
  buttonLabelAr?: string;
  buttonColor?: string;
  buttonStyle?: CategoriesButtonStyle;
  defaultLanguage?: AppLanguage;
  allowLanguageSwitch?: boolean;
  productTypes?: ProductTypeDefinition[];
  splashSettings?: SplashSettingsConfig;
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  twitter?: string;
  whatsapp?: string;
}

export type CategoriesButtonStyle = 'accent' | 'dark' | 'soft';

export type AuthMethodId = 'phone' | 'email' | 'google';
export type RegistrationStepId = 'gps' | 'country' | 'region' | 'location';

export interface RegistrationStepConfig {
  id: RegistrationStepId;
  enabled: boolean;
  sortOrder: number;
}

export interface AuthSettingsConfig {
  allowLogin: boolean;
  allowRegistration: boolean;
  allowGuestBrowsing: boolean;
  defaultMode: 'login' | 'register';
  loginMethods: Record<AuthMethodId, boolean>;
  registerMethods: Record<AuthMethodId, boolean>;
  registrationSteps: RegistrationStepConfig[];
}

export type SplashMode = 'default' | 'image' | 'code';
export type SplashMediaFit = 'cover' | 'contain' | 'auto';
export type SplashFrequency = 'always' | 'session' | 'daily';

export interface SplashSettingsConfig {
  enabled: boolean;
  mode: SplashMode;
  durationMs: number;
  fadeOutMs: number;
  showSkipButton: boolean;
  skipDelayMs: number;
  showProgressBar: boolean;
  progressBarColor: string;
  frequency: SplashFrequency;
  mediaUrl: string;
  mediaType?: 'image' | 'video';
  mediaFit: SplashMediaFit;
  mediaWidthPercent: number;
  mediaBgColor: string;
  mediaBgDarkColor: string;
  mediaTitleAr?: string;
  mediaTitleEn?: string;
  mediaSubtitleAr?: string;
  mediaSubtitleEn?: string;
  customHtml: string;
  customBgColor: string;
}

export interface StoreConfig {
  shippingFee: number;
  freeShippingThreshold: number;
  seeded: boolean;
  demoSeeded?: boolean;
  brandNameEn?: string;
  brandNameAr?: string;
  browserTitleEn?: string;
  browserTitleAr?: string;
  defaultPageTitleEn?: string;
  defaultPageTitleAr?: string;
  siteDescriptionEn?: string;
  siteDescriptionAr?: string;
  logoUrl?: string;
  darkLogoUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
  socialLinks?: SocialLinks;
  homeSections?: HomeSectionConfig[];
  defaultCountryCode?: string;
  arabicFontName?: string;
  arabicFontUrl?: string;
  englishFontName?: string;
  englishFontUrl?: string;
  categoriesBtnLabelEn?: string;
  categoriesBtnLabelAr?: string;
  categoriesBtnColor?: string;
  categoriesBtnStyle?: CategoriesButtonStyle;
  defaultLanguage?: AppLanguage;
  allowLanguageSwitch?: boolean;
  productTypes?: ProductTypeDefinition[];
  defaultProductView?: ProductDisplayMode;
  gridColsMobile?: 2 | 3;
  gridColsDesktop?: 3 | 4 | 5 | 6;
  paymentMethods?: PaymentMethodConfig[];
  merchantCommissionPercent?: number;
  bannerCarouselLimit?: number;
  bannerAutoSlideSeconds?: number;
  authSettings?: AuthSettingsConfig;
  splashSettings?: SplashSettingsConfig;
  updatedAt?: unknown;
}

export type AppPage =
  | 'splash'
  | 'home'
  | 'collections'
  | 'product'
  | 'offer'
  | 'search'
  | 'wishlist'
  | 'cart'
  | 'checkout'
  | 'orders'
  | 'profile'
  | 'location'
  | 'admin'
  | 'sell'
  | 'merchant'
  | 'auth'
  | 'privacy'
  | 'terms'
  | 'returns'
  | 'contact'
  | 'delete-account';

export type ProfileSubView =
  | 'menu'
  | 'addresses'
  | 'payments'
  | 'settings'
  | 'support';
