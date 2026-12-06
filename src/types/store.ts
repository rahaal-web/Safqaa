export type SneakerCategory = 'Running' | 'Lifestyle' | 'Gym';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  category: SneakerCategory;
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

export interface Offer {
  id: string;
  title: string;
  subtitle: string;
  code?: string;
  discountPercent: number;
  productId?: string;
  bannerImage?: string;
  category: 'All' | SneakerCategory;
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
  city: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export type PaymentMethod = 'card' | 'paypal' | 'cod';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'customer' | 'admin';
  preferredPayment?: PaymentMethod;
  savedCardHint?: string;
  notificationsEnabled?: boolean;
  addresses?: Address[];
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
  customerEmail: string;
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

export interface StoreConfig {
  shippingFee: number;
  freeShippingThreshold: number;
  seeded: boolean;
  brandNameEn?: string;
  brandNameAr?: string;
  logoUrl?: string;
  arabicFontName?: string;
  arabicFontUrl?: string;
  englishFontName?: string;
  englishFontUrl?: string;
  updatedAt?: unknown;
}

export type AppPage =
  | 'splash'
  | 'home'
  | 'collections'
  | 'product'
  | 'search'
  | 'wishlist'
  | 'cart'
  | 'checkout'
  | 'orders'
  | 'profile'
  | 'admin'
  | 'auth';

export type ProfileSubView =
  | 'menu'
  | 'addresses'
  | 'payments'
  | 'settings'
  | 'support';
