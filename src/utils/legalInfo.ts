import { AppPage, StoreConfig } from '../types/store';
import { extractWhatsAppDigits } from './whatsapp';

export const PUBLIC_LEGAL_PAGES: AppPage[] = [
  'privacy',
  'terms',
  'returns',
  'contact',
  'delete-account',
];

export const LEGAL_LAST_UPDATED_AR = '31 ديسمبر 2026';
export const LEGAL_LAST_UPDATED_EN = 'December 31, 2026';

export interface LegalNavItem {
  page: AppPage;
  labelAr: string;
  labelEn: string;
  href: string;
}

export const LEGAL_NAV_ITEMS: LegalNavItem[] = [
  { page: 'privacy', labelAr: 'سياسة الخصوصية', labelEn: 'Privacy Policy', href: '?p=privacy' },
  { page: 'terms', labelAr: 'شروط الاستخدام', labelEn: 'Terms of Use', href: '?p=terms' },
  { page: 'returns', labelAr: 'الاستبدال والاسترجاع', labelEn: 'Returns & Refunds', href: '?p=returns' },
  { page: 'contact', labelAr: 'عن المتجر والتواصل', labelEn: 'About & Contact', href: '?p=contact' },
  { page: 'delete-account', labelAr: 'حذف الحساب', labelEn: 'Delete Account', href: '?p=delete-account' },
];

export function isPublicLegalPage(page: AppPage): boolean {
  return PUBLIC_LEGAL_PAGES.includes(page);
}

export interface BusinessContactInfo {
  appNameAr: string;
  appNameEn: string;
  appDisplayName: string;
  developerNameAr: string;
  developerNameEn: string;
  supportEmail: string;
  phone: string;
  whatsappHref: string;
  address: string;
}

export function resolveBusinessInfo(
  storeConfig: Pick<
    StoreConfig,
    'brandNameAr' | 'brandNameEn' | 'contactEmail' | 'contactPhone' | 'contactAddress' | 'socialLinks'
  >
): BusinessContactInfo {
  const appNameAr = (storeConfig.brandNameAr || 'صفقة').trim() || 'صفقة';
  const appNameEn = (storeConfig.brandNameEn || 'Safqah').trim() || 'Safqah';
  const supportEmail = (storeConfig.contactEmail || 'support@safqah.store').trim();
  const phone = (storeConfig.contactPhone || '').trim();
  const rawWa = (storeConfig.socialLinks?.whatsapp || phone).trim();
  const waDigits = extractWhatsAppDigits(rawWa);
  const whatsappHref = /^https?:\/\//i.test(rawWa)
    ? rawWa
    : waDigits
    ? `https://wa.me/${waDigits}`
    : '';
  const address = (storeConfig.contactAddress || '').trim();

  return {
    appNameAr,
    appNameEn,
    appDisplayName: 'صفقة | Safqah',
    developerNameAr: `${appNameAr} (${appNameEn})`,
    developerNameEn: `${appNameEn} (${appNameAr})`,
    supportEmail,
    phone,
    whatsappHref,
    address,
  };
}
