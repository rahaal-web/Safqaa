import { Address, CartItem, CountrySetting, Order, Product, ProductColor, StoreConfig } from '../types/store';
import {
  formatCartItemVariantParts,
  isHiddenColorName,
  isHiddenOptionValue,
} from './categoryFields';

export const SYNTHETIC_PHONE_EMAIL_DOMAIN = '@phone.safqa.local';

export function isSyntheticPhoneEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(SYNTHETIC_PHONE_EMAIL_DOMAIN);
}

export function extractWhatsAppDigits(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const waMatch = trimmed.match(/(?:wa\.me\/|phone=)(\d{7,16})/i);
  if (waMatch && waMatch[1]) {
    return waMatch[1];
  }

  let digits = trimmed.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  return digits.length >= 7 ? digits : '';
}

export function buildWhatsAppUrl(
  storeConfig: Pick<StoreConfig, 'socialLinks' | 'contactPhone'>,
  message: string
): string | null {
  const digits =
    extractWhatsAppDigits(storeConfig.socialLinks?.whatsapp) ||
    extractWhatsAppDigits(storeConfig.contactPhone);

  const encoded = encodeURIComponent(message);
  if (digits) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function formatProductWhatsAppMessage(params: {
  isRtl: boolean;
  brandName: string;
  product: Product;
  size: string;
  color: ProductColor;
  quantity?: number;
  formattedPrice: string;
  country: CountrySetting;
  zone: string;
  customerName?: string;
  customerPhone?: string;
  addressSummary?: string;
  lat?: number;
  lng?: number;
  pageUrl?: string;
}): string {
  const {
    isRtl,
    brandName,
    product,
    size,
    color,
    quantity = 1,
    formattedPrice,
    country,
    zone,
    customerName,
    customerPhone,
    addressSummary,
    lat,
    lng,
    pageUrl,
  } = params;

  const showSize = !isHiddenOptionValue(size);
  const showColor = !isHiddenColorName(color?.name);
  const mapPin =
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    typeof lng === 'number' &&
    Number.isFinite(lng)
      ? `https://www.google.com/maps?q=${lat},${lng}`
      : '';

  if (isRtl) {
    return [
      `مرحباً ${brandName}، أرغب في طلب المنتج التالي:`,
      `• المنتج: ${product.name}`,
      product.sku ? `• الكود (SKU): ${product.sku}` : '',
      showSize ? `• المقاس / الخيار: ${size}` : '',
      showColor ? `• اللون: ${color.name}` : '',
      `• الكمية: ${quantity}`,
      `• السعر: ${formattedPrice}`,
      `• المحافظة: ${country.nameAr}`,
      zone ? `• المدينة / القرية: ${zone}` : '',
      customerName ? `• الاسم: ${customerName}` : '',
      customerPhone ? `• الهاتف: ${customerPhone}` : '',
      addressSummary ? `• العنوان: ${addressSummary}` : '',
      mapPin ? `• رابط الموقع: ${mapPin}` : '',
      pageUrl ? `• رابط المنتج: ${pageUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `Hello ${brandName}, I would like to order:`,
    `• Product: ${product.name}`,
    product.sku ? `• SKU: ${product.sku}` : '',
    showSize ? `• Option / Size: ${size}` : '',
    showColor ? `• Color: ${color.name}` : '',
    `• Quantity: ${quantity}`,
    `• Price: ${formattedPrice}`,
    `• Governorate: ${country.nameEn}`,
    zone ? `• City / Village: ${zone}` : '',
    customerName ? `• Customer: ${customerName}` : '',
    customerPhone ? `• Phone: ${customerPhone}` : '',
    addressSummary ? `• Address: ${addressSummary}` : '',
    mapPin ? `• Google Maps Pin: ${mapPin}` : '',
    pageUrl ? `• Product Link: ${pageUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatCartWhatsAppMessage(params: {
  isRtl: boolean;
  brandName: string;
  items: CartItem[];
  formatPrice: (n: number) => string;
  subtotal: number;
  discount?: number;
  promoCode?: string;
  shippingFee: number;
  total: number;
  country: CountrySetting;
  zone: string;
  customerName?: string;
  customerPhone?: string;
  address?: Partial<Omit<Address, 'id' | 'label' | 'isDefault'>>;
}): string {
  const {
    isRtl,
    brandName,
    items,
    formatPrice,
    subtotal,
    discount = 0,
    promoCode,
    shippingFee,
    total,
    country,
    zone,
    customerName,
    customerPhone,
    address,
  } = params;

  const lines = items.map((item, idx) => {
    const v = formatCartItemVariantParts(item, isRtl);
    const details = [v.showSize ? v.sizeText : '', v.showColor ? v.colorName : '']
      .filter(Boolean)
      .join(' · ');
    const detailsSuffix = details ? ` (${details})` : '';
    return isRtl
      ? `${idx + 1}. ${item.name}${detailsSuffix} × ${item.quantity} = ${formatPrice(
          item.price * item.quantity
        )}`
      : `${idx + 1}. ${item.name}${detailsSuffix} x${item.quantity} = ${formatPrice(
          item.price * item.quantity
        )}`;
  });

  const addrParts = [
    address?.street,
    address?.building,
    address?.apartment,
    address?.city || zone,
    address?.country || (isRtl ? country.nameAr : country.nameEn),
  ]
    .filter(Boolean)
    .join(', ');

  const mapPin =
    typeof address?.lat === 'number' && typeof address?.lng === 'number'
      ? `https://www.google.com/maps?q=${address.lat},${address.lng}`
      : '';

  if (isRtl) {
    return [
      `مرحباً ${brandName}، أرغب في تأكيد الطلب التالي عبر واتساب:`,
      '',
      ...lines,
      '',
      `• المجموع الفرعي: ${formatPrice(subtotal)}`,
      discount > 0 ? `• الخصم (${promoCode || ''}): -${formatPrice(discount)}` : '',
      `• الشحن: ${shippingFee === 0 ? 'مجاني' : formatPrice(shippingFee)}`,
      `• الإجمالي: ${formatPrice(total)}`,
      `• المحافظة والقرية: ${country.nameAr}${zone ? ` - ${zone}` : ''}`,
      customerName ? `• الاسم: ${customerName}` : '',
      customerPhone ? `• الهاتف: ${customerPhone}` : '',
      addrParts ? `• العنوان: ${addrParts}` : '',
      address?.landmark ? `• أقرب علامة مميزة: ${address.landmark}` : '',
      mapPin ? `• رابط الموقع: ${mapPin}` : '',
    ]
      .filter((l, i, arr) => l !== '' || (arr[i - 1] !== '' && i > 0))
      .join('\n');
  }

  return [
    `Hello ${brandName}, I would like to place the following order via WhatsApp:`,
    '',
    ...lines,
    '',
    `• Subtotal: ${formatPrice(subtotal)}`,
    discount > 0 ? `• Discount (${promoCode || ''}): -${formatPrice(discount)}` : '',
    `• Shipping: ${shippingFee === 0 ? 'Free' : formatPrice(shippingFee)}`,
    `• Total: ${formatPrice(total)}`,
    `• Governorate & Village: ${country.nameEn}${zone ? ` - ${zone}` : ''}`,
    customerName ? `• Customer: ${customerName}` : '',
    customerPhone ? `• Phone: ${customerPhone}` : '',
    addrParts ? `• Address: ${addrParts}` : '',
    address?.landmark ? `• Nearest Landmark: ${address.landmark}` : '',
    mapPin ? `• Google Maps Pin: ${mapPin}` : '',
  ]
    .filter((l, i, arr) => l !== '' || (arr[i - 1] !== '' && i > 0))
    .join('\n');
}

export function formatConfirmedOrderWhatsAppMessage(params: {
  isRtl: boolean;
  brandName: string;
  order: Order;
  zone?: string;
}): string {
  const { isRtl, brandName, order, zone } = params;
  const symbol = isRtl ? 'ج.م' : 'EGP';
  const itemsText = order.items
    .map((item, idx) => {
      const v = formatCartItemVariantParts(item, isRtl);
      const details = [v.showSize ? v.sizeText : '', v.showColor ? v.colorName : '']
        .filter(Boolean)
        .join(' · ');
      return `${idx + 1}. ${item.name}${details ? ` (${details})` : ''} x${item.quantity}`;
    })
    .join('\n');
  const mapPin =
    typeof order.shippingAddress.lat === 'number' && typeof order.shippingAddress.lng === 'number'
      ? `https://www.google.com/maps?q=${order.shippingAddress.lat},${order.shippingAddress.lng}`
      : '';

  if (isRtl) {
    return [
      `تأكيد طلب من ${brandName}`,
      `• رقم الطلب: ${order.orderNumber}`,
      `• العميل: ${order.customerName}`,
      order.customerPhone ? `• الهاتف: ${order.customerPhone}` : '',
      zone ? `• المدينة / القرية: ${zone}` : '',
      `• العنوان: ${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.country}`,
      mapPin ? `• الخريطة: ${mapPin}` : '',
      `• الدفع: ${order.paymentSummary}`,
      `• الإجمالي: ${order.total} ${symbol}`,
      '',
      itemsText,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `Order Confirmation — ${brandName}`,
    `• Order #: ${order.orderNumber}`,
    `• Customer: ${order.customerName}`,
    order.customerPhone ? `• Phone: ${order.customerPhone}` : '',
    zone ? `• City / Village: ${zone}` : '',
    `• Address: ${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.country}`,
    mapPin ? `• Maps Pin: ${mapPin}` : '',
    `• Payment: ${order.paymentSummary}`,
    `• Total: ${order.total} ${symbol}`,
    '',
    itemsText,
  ]
    .filter(Boolean)
    .join('\n');
}
