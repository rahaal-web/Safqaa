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
  | 'viewAnalytics'
  | 'manageAdmins';

export type UserRole = 'customer' | 'admin' | 'super_admin';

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
  colors: ProductColor[];
  sizes: string[];
  featured: boolean;
  bestSeller: boolean;
  active: boolean;
  rating?: number;
  soldCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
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
  subcategories?: string[];
  sortOrder: number;
  active: boolean;
  showOnHome: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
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

export type PaymentMethod = 'card' | 'paypal' | 'cod';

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
  preferredPayment?: PaymentMethod;
  savedCardHint?: string;
  notificationsEnabled?: boolean;
  addresses?: Address[];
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

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  size: string;
  colorName: string;
  colorHex: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  countryCode?: string;
  currencySymbol?: string;
  shippingAddress: Omit<Address, 'id' | 'label' | 'isDefault'>;
  paymentMethod: PaymentMethod;
  paymentSummary: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  promoCode?: string;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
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

export type AppLanguage = 'en' | 'ar';

export type HomeSectionId =
  | 'hero_offers'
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
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  twitter?: string;
  whatsapp?: string;
}

export type CategoriesButtonStyle = 'accent' | 'dark' | 'soft';

export interface StoreConfig {
  shippingFee: number;
  freeShippingThreshold: number;
  seeded: boolean;
  brandNameEn?: string;
  brandNameAr?: string;
  browserTitleEn?: string;
  browserTitleAr?: string;
  defaultPageTitleEn?: string;
  defaultPageTitleAr?: string;
  siteDescriptionEn?: string;
  siteDescriptionAr?: string;
  logoUrl?: string;
  faviconUrl?: string;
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
  | 'auth';

export type ProfileSubView =
  | 'menu'
  | 'addresses'
  | 'payments'
  | 'settings'
  | 'support';
