import { Category, ProductDisplayMode } from '../types/store';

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
    cssGradient: 'linear-gradient(135deg, #F4F4F6 0%, #FFFFFF 65%, #FFF7DC 100%)',
    isDark: false,
  },
  {
    id: 'crimson_pulse',
    labelAr: 'ذهبي وأسود صفقة',
    labelEn: 'Safqah Gold & Ink',
    cssGradient: 'linear-gradient(135deg, #121211 0%, #2B2410 55%, #FEB401 100%)',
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
