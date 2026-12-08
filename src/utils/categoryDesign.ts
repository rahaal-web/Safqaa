import { Category, CategoryHeroFeature, ProductDisplayMode } from '../types/store';

export const CATEGORY_HERO_IMAGES = {
  fashion: '/src/assets/images/hero_fashion_model_1796741708118.jpg',
  supermarket: '/src/assets/images/hero_supermarket_basket_1796741707911.jpg',
  shoes: '/src/assets/images/hero_athletic_sneaker_1796741708899.jpg',
  electronics: '/src/assets/images/hero_modern_smartphones_1796741708569.jpg',
} as const;

export const CATEGORY_BACKGROUND_PRESETS: Array<{
  id: string;
  labelAr: string;
  labelEn: string;
  cssGradient: string;
  isDark?: boolean;
}> = [
  {
    id: 'gradient_soft',
    labelAr: 'ناعم فاتح',
    labelEn: 'Soft Pearl',
    cssGradient: 'linear-gradient(135deg, #F5F5F7 0%, #FFFFFF 65%, #FCE7EA 100%)',
    isDark: false,
  },
  {
    id: 'crimson_pulse',
    labelAr: 'أحمر صفقة',
    labelEn: 'Safqa Crimson',
    cssGradient: 'linear-gradient(135deg, #1E1B24 0%, #6D1020 55%, #DF1B33 100%)',
    isDark: true,
  },
  {
    id: 'obsidian_studio',
    labelAr: 'أوبسيديان داكن',
    labelEn: 'Obsidian Studio',
    cssGradient: 'linear-gradient(135deg, #111114 0%, #27272A 60%, #3F3F46 100%)',
    isDark: true,
  },
  {
    id: 'emerald_fresh',
    labelAr: 'زمردي طازج',
    labelEn: 'Fresh Emerald',
    cssGradient: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 60%, #A7F3D0 100%)',
    isDark: false,
  },
  {
    id: 'royal_indigo',
    labelAr: 'أزرق تقني',
    labelEn: 'Tech Indigo',
    cssGradient: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 60%, #2563EB 100%)',
    isDark: true,
  },
  {
    id: 'warm_sand',
    labelAr: 'رملي دافئ',
    labelEn: 'Warm Sand',
    cssGradient: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 60%, #FDE68A 100%)',
    isDark: false,
  },
];

export function getPresetConfig(presetId?: string) {
  return (
    CATEGORY_BACKGROUND_PRESETS.find((p) => p.id === presetId) ||
    CATEGORY_BACKGROUND_PRESETS[0]
  );
}

export function getResponsiveProductGridClass(
  mode: ProductDisplayMode,
  mobileCols: 2 | 3 = 2,
  desktopCols: 3 | 4 | 5 | 6 = 4
): string {
  if (mode === 'list') {
    return 'grid grid-cols-1 gap-3';
  }
  const mob =
    mobileCols === 3 ? 'grid-cols-3 gap-2.5 sm:gap-4' : 'grid-cols-2 gap-3.5 sm:gap-5';
  const deskMap: Record<3 | 4 | 5 | 6, string> = {
    3: 'lg:grid-cols-3',
    4: 'lg:grid-cols-4',
    5: 'lg:grid-cols-5',
    6: 'lg:grid-cols-6',
  };
  return `grid ${mob} md:grid-cols-3 ${deskMap[desktopCols] || 'lg:grid-cols-4'}`;
}

export function isHexColorDark(rawHex?: string): boolean {
  if (!rawHex) return true;
  const hex = rawHex.replace('#', '').trim();
  const normalized =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => `${c}${c}`)
          .join('')
      : hex;
  if (normalized.length !== 6) return true;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return true;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.58;
}

export function isCategoryHeaderDark(cat?: Category): boolean {
  if (!cat) return false;
  if (cat.backgroundMode === 'image') return true;
  if (cat.backgroundMode === 'color') {
    return isHexColorDark(cat.backgroundValue || '#F5F5F7');
  }
  return Boolean(getPresetConfig(cat.backgroundPreset).isDark);
}

export interface ResolvedCategoryHeroConfig {
  bannerImage: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  ctaAr: string;
  ctaEn: string;
  bgColor: string;
  isDark: boolean;
  showFeatures: boolean;
  features: [CategoryHeroFeature, CategoryHeroFeature, CategoryHeroFeature];
}

interface HeroPresetTemplate {
  bannerImage: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  ctaAr: string;
  ctaEn: string;
  bgColor: string;
  features: [CategoryHeroFeature, CategoryHeroFeature, CategoryHeroFeature];
}

const HERO_TEMPLATES: Record<string, HeroPresetTemplate> = {
  fashion: {
    bannerImage: CATEGORY_HERO_IMAGES.fashion,
    titleAr: 'جديد الموسم',
    titleEn: 'New Season Drop',
    subtitleAr: 'راحة وأناقة تناسب إطلالتك كل يوم',
    subtitleEn: 'Comfort, style, and modern everyday fits',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Shop Now',
    bgColor: '#2E4057',
    features: [
      { icon: 'Leaf', labelAr: 'خامات فاخرة', labelEn: 'Premium Materials' },
      { icon: 'Layers', labelAr: 'قصّات عصرية', labelEn: 'Modern Fits' },
      { icon: 'Truck', labelAr: 'توصيل سريع', labelEn: 'Fast Shipping' },
    ],
  },
  supermarket: {
    bannerImage: CATEGORY_HERO_IMAGES.supermarket,
    titleAr: 'طلبات بيتك لحد بابك',
    titleEn: 'Fresh To Your Door',
    subtitleAr: 'خضار وفواكه ومنتجات طازجة كل يوم',
    subtitleEn: 'Fresh groceries, fruits, and daily pantry',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Shop Now',
    bgColor: '#14532D',
    features: [
      { icon: 'Leaf', labelAr: 'طازج يومياً', labelEn: 'Daily Fresh' },
      { icon: 'ShieldCheck', labelAr: 'جودة مضمونة', labelEn: 'Quality Assured' },
      { icon: 'Truck', labelAr: 'توصيل لبابك', labelEn: 'Doorstep Delivery' },
    ],
  },
  shoes: {
    bannerImage: CATEGORY_HERO_IMAGES.shoes,
    titleAr: 'خطوتك الجاية',
    titleEn: 'Your Next Step',
    subtitleAr: 'أداء رياضي وتصميم خفيف لكل طريق',
    subtitleEn: 'Athletic precision and all-day cushioning',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Shop Now',
    bgColor: '#1C191E',
    features: [
      { icon: 'Zap', labelAr: 'خفة وثبات', labelEn: 'Light & Stable' },
      { icon: 'Award', labelAr: 'أصلي 100%', labelEn: '100% Authentic' },
      { icon: 'RefreshCw', labelAr: 'استبدال مرن', labelEn: 'Easy Exchange' },
    ],
  },
  electronics: {
    bannerImage: CATEGORY_HERO_IMAGES.electronics,
    titleAr: 'أحدث الأجهزة',
    titleEn: 'Latest Devices',
    subtitleAr: 'موبايلات حديثة وأقوى تقنيات الأداء',
    subtitleEn: 'Modern smartphones and flagship tech',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Shop Now',
    bgColor: '#1E3A8A',
    features: [
      { icon: 'ShieldCheck', labelAr: 'ضمان رسمي', labelEn: 'Official Warranty' },
      { icon: 'Cpu', labelAr: 'أحدث إصدار', labelEn: 'Latest Specs' },
      { icon: 'Truck', labelAr: 'شحن مؤمّن', labelEn: 'Insured Delivery' },
    ],
  },
};

function getTemplateForCategory(cat?: Category): HeroPresetTemplate {
  if (!cat) return HERO_TEMPLATES.fashion;
  if (cat.id === 'cat-fashion' || cat.productType === 'clothing') return HERO_TEMPLATES.fashion;
  if (cat.id === 'cat-supermarket' || cat.productType === 'supermarket') {
    return HERO_TEMPLATES.supermarket;
  }
  if (cat.id === 'cat-shoes' || cat.productType === 'shoes') return HERO_TEMPLATES.shoes;
  if (cat.id === 'cat-electronics' || cat.productType === 'electronics') {
    return HERO_TEMPLATES.electronics;
  }
  return {
    bannerImage: cat.bannerImage || CATEGORY_HERO_IMAGES.fashion,
    titleAr: cat.nameAr || 'مختارات صفقة',
    titleEn: cat.nameEn || 'Safqa Curated',
    subtitleAr: cat.descriptionAr || 'منتجات منتقاة بعناية وتوصيل سريع لبابك',
    subtitleEn: cat.descriptionEn || 'Curated essentials with fast delivery',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Shop Now',
    bgColor: cat.accentColor || '#1E293B',
    features: [
      { icon: 'ShieldCheck', labelAr: 'جودة مضمونة', labelEn: 'Quality Assured' },
      { icon: 'Sparkles', labelAr: 'مختارات مميزة', labelEn: 'Curated Picks' },
      { icon: 'Truck', labelAr: 'توصيل سريع', labelEn: 'Fast Shipping' },
    ],
  };
}

export function resolveCategoryHeroConfig(cat?: Category): ResolvedCategoryHeroConfig {
  const tpl = getTemplateForCategory(cat);
  const rawBanner = (cat?.bannerImage || '').trim();
  const isLegacyBanner =
    !rawBanner ||
    rawBanner.startsWith('safqa-visual://banner/') ||
    (cat?.id === 'cat-shoes' &&
      rawBanner === '/src/assets/images/jmda_max_lift_001_1796546386172.jpg');

  const bannerImage = isLegacyBanner ? tpl.bannerImage : rawBanner;
  const bgColor = (cat?.heroBgColor || '').trim() || tpl.bgColor;

  const incomingFeatures = Array.isArray(cat?.heroFeatures) ? cat.heroFeatures : [];
  const normalizeFeature = (idx: number): CategoryHeroFeature => {
    const f = incomingFeatures[idx];
    const fallback = tpl.features[idx];
    if (!f) return { ...fallback, visible: true };
    return {
      icon: (f.icon || '').trim() || fallback.icon,
      labelAr: (f.labelAr || '').trim() || fallback.labelAr,
      labelEn: (f.labelEn || '').trim() || fallback.labelEn,
      visible: f.visible !== false,
    };
  };

  return {
    bannerImage,
    titleAr: (cat?.heroTitleAr || '').trim() || tpl.titleAr,
    titleEn: (cat?.heroTitleEn || '').trim() || tpl.titleEn,
    subtitleAr: (cat?.heroSubtitleAr || '').trim() || tpl.subtitleAr,
    subtitleEn: (cat?.heroSubtitleEn || '').trim() || tpl.subtitleEn,
    ctaAr: (cat?.heroCtaAr || '').trim() || tpl.ctaAr,
    ctaEn: (cat?.heroCtaEn || '').trim() || tpl.ctaEn,
    bgColor,
    isDark: isHexColorDark(bgColor),
    showFeatures: cat?.heroShowFeatures !== false,
    features: [normalizeFeature(0), normalizeFeature(1), normalizeFeature(2)],
  };
}
