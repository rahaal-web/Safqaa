import React from 'react';
import { Category, CategoryDesignVariant, ProductType } from '../types/store';

export interface BackgroundPresetMeta {
  id: string;
  variant: CategoryDesignVariant;
  productType: ProductType;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  baseColor: string;
  buildStyle: (accent: string) => React.CSSProperties;
}

export const CURATED_BACKGROUND_COLORS: Array<{ hex: string; labelAr: string; labelEn: string }> = [
  { hex: '#F6FAF7', labelAr: 'نعناع ناعم', labelEn: 'Soft Mint' },
  { hex: '#FAF7FB', labelAr: 'ليلك ستوديو', labelEn: 'Studio Lilac' },
  { hex: '#FFF7F7', labelAr: 'أحمر دافئ', labelEn: 'Warm Blush' },
  { hex: '#F4F8FF', labelAr: 'أزرق تقني', labelEn: 'Tech Ice' },
  { hex: '#FFFBEB', labelAr: 'كريمي دافئ', labelEn: 'Warm Cream' },
  { hex: '#F4F4F6', labelAr: 'رمادي محايد', labelEn: 'Neutral Mist' },
  { hex: '#ECFDF5', labelAr: 'أخضر طازج', labelEn: 'Fresh Sage' },
  { hex: '#F8FAFC', labelAr: 'أبيض ثلجي', labelEn: 'Crisp Slate' },
  { hex: '#EEF2FF', labelAr: 'نيلي هادئ', labelEn: 'Soft Indigo' },
  { hex: '#14171F', labelAr: 'داكن فاخر', labelEn: 'Vault Dark' },
];

function normalizeHex(hex: string | undefined, fallback = '#DF1B33'): string {
  const raw = (hex || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
  }
  return fallback;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function svgPatternDataUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}")`;
}

const buildSupermarketPresets = (): BackgroundPresetMeta[] => [
  {
    id: 'supermarket_1',
    variant: 'layout_1',
    productType: 'supermarket',
    nameAr: 'خضار وفواكه خفيفة',
    nameEn: 'Fresh Produce Botanicals',
    descAr: 'نقوش خفيفة للتفاح والورقيات والحمضيات تناسب شبكة البقالة السريعة.',
    descEn: 'Light fruit, citrus & leafy produce outlines for fast grocery grids.',
    baseColor: '#F5FBF6',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#16A34A');
      const leaf = '#15803D';
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'>
        <g fill='none' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'>
          <path d='M28 32c-7 0-12 6-12 13 0 9 6 15 12 15 3 0 4-1 5-1s2 1 5 1c6 0 12-6 12-15 0-7-5-13-12-13-3 0-4 2-5 2s-2-2-5-2z' stroke='${stroke}' stroke-opacity='0.16'/>
          <path d='M33 27c1-4 4-6 8-6-1 4-4 6-8 6z' stroke='${leaf}' stroke-opacity='0.18'/>
          <circle cx='90' cy='34' r='11' stroke='${stroke}' stroke-opacity='0.14'/>
          <path d='M90 23v22M79 34h22M82 26l16 16M98 26L82 42' stroke='${stroke}' stroke-opacity='0.10'/>
          <path d='M26 96c8-14 20-18 28-14-2 10-12 18-28 14z' stroke='${leaf}' stroke-opacity='0.17'/>
          <path d='M26 96l16-8' stroke='${leaf}' stroke-opacity='0.14'/>
          <path d='M84 78l12 22-20-6z' stroke='${stroke}' stroke-opacity='0.14'/>
          <path d='M88 73c1-3 4-4 6-3M93 76c3-2 5-1 5 2' stroke='${leaf}' stroke-opacity='0.15'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F5FBF6',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 12% 14%, ${hexToRgba(stroke, 0.14)} 0%, transparent 45%), radial-gradient(circle at 88% 82%, rgba(22,163,74,0.10) 0%, transparent 48%)`,
        backgroundSize: '120px 120px, 100% 100%, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat, no-repeat',
      };
    },
  },
  {
    id: 'supermarket_2',
    variant: 'layout_2',
    productType: 'supermarket',
    nameAr: 'ممرات السوق الطازجة',
    nameEn: 'Market Aisle Herbs',
    descAr: 'شبكة سلال سوق طبيعية وأوراق نعناع ناعمة تناسب تصفح الممرات.',
    descEn: 'Woven market basket & mint sprig lines crafted for aisle shelves.',
    baseColor: '#F7FAF5',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#16A34A');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'>
        <g fill='none' stroke='${stroke}' stroke-width='1.3'>
          <path d='M0 24h96M0 72h96M24 0v96M72 0v96' stroke-opacity='0.06'/>
          <path d='M48 32c-5 6-5 14 0 20 5-6 5-14 0-20z' stroke-opacity='0.16'/>
          <path d='M36 44c6 2 10 6 12 12-6-2-10-6-12-12z' stroke-opacity='0.13'/>
          <path d='M60 44c-6 2-10 6-12 12 6-2 10-6 12-12z' stroke-opacity='0.13'/>
          <circle cx='12' cy='12' r='2.5' fill='${stroke}' fill-opacity='0.10' stroke='none'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F7FAF5',
        backgroundImage: `${svgPatternDataUrl(svg)}, linear-gradient(150deg, ${hexToRgba(stroke, 0.08)} 0%, rgba(255,255,255,0.6) 50%, rgba(16,185,129,0.08) 100%)`,
        backgroundSize: '96px 96px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'supermarket_3',
    variant: 'layout_3',
    productType: 'supermarket',
    nameAr: 'حمضيات وإيقاع سريع',
    nameEn: 'Citrus Express Matrix',
    descAr: 'دوائر حمضيات هندسية ونقاط خفيفة لقائمة الطلب السريع.',
    descEn: 'Minimal citrus dots and crisp market geometry for express lists.',
    baseColor: '#F9FCF7',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#16A34A');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'>
        <g fill='none'>
          <circle cx='24' cy='24' r='10' stroke='${stroke}' stroke-opacity='0.13' stroke-width='1.4'/>
          <circle cx='24' cy='24' r='3' fill='${stroke}' fill-opacity='0.10'/>
          <path d='M58 50c4-4 10-4 14 0-4 4-10 4-14 0z' stroke='#059669' stroke-opacity='0.15' stroke-width='1.3'/>
          <circle cx='62' cy='18' r='1.8' fill='${stroke}' fill-opacity='0.15'/>
          <circle cx='18' cy='62' r='1.8' fill='#059669' fill-opacity='0.15'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F9FCF7',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 85% 15%, ${hexToRgba(stroke, 0.13)} 0%, transparent 42%)`,
        backgroundSize: '80px 80px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

const buildClothingPresets = (): BackgroundPresetMeta[] => [
  {
    id: 'clothing_1',
    variant: 'layout_1',
    productType: 'clothing',
    nameAr: 'نسيج الكتان والأزياء',
    nameEn: 'Atelier Woven Linen',
    descAr: 'ملمس قماش كتان منسوج بخطوط متقاطعة ناعمة مع إضاءة ستوديو هادئة.',
    descEn: 'Fine woven linen cross-hatch texture with soft editorial lighting.',
    baseColor: '#FAF7FB',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#9333EA');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'>
        <g stroke='${stroke}' stroke-width='0.9'>
          <path d='M0 12h48M0 24h48M0 36h48M0 48h48' stroke-opacity='0.06'/>
          <path d='M12 0v48M24 0v48M36 0v48M48 0v48' stroke-opacity='0.06'/>
          <path d='M8 8l8 8M28 28l8 8' stroke-opacity='0.09' stroke-dasharray='2 3'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#FAF7FB',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(ellipse at 18% 12%, ${hexToRgba(stroke, 0.12)} 0%, transparent 52%), radial-gradient(ellipse at 88% 85%, ${hexToRgba(stroke, 0.08)} 0%, transparent 50%)`,
        backgroundSize: '48px 48px, 100% 100%, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat, no-repeat',
      };
    },
  },
  {
    id: 'clothing_2',
    variant: 'layout_2',
    productType: 'clothing',
    nameAr: 'ستوديو منصة العرض',
    nameEn: 'Runway Studio Beams',
    descAr: 'أشعة إضاءة ستوديو مائلة وخطوط تفصيل أنيقة لعرض المنصة.',
    descEn: 'Tailored studio pinstripe & subtle angled runway spotlight wash.',
    baseColor: '#F8F6FA',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#9333EA');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>
        <g fill='none' stroke='${stroke}' stroke-width='1'>
          <path d='M-16 64L64 -16M0 80L80 0' stroke-opacity='0.08'/>
          <path d='M16 16h12M36 48h12' stroke-opacity='0.12' stroke-dasharray='3 3'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F8F6FA',
        backgroundImage: `${svgPatternDataUrl(svg)}, conic-gradient(from 215deg at 50% -10%, ${hexToRgba(stroke, 0.14)} 0deg, transparent 55deg, transparent 305deg, ${hexToRgba(stroke, 0.10)} 360deg)`,
        backgroundSize: '64px 64px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'clothing_3',
    variant: 'layout_3',
    productType: 'clothing',
    nameAr: 'تفصيل البوتيك الفاخر',
    nameEn: 'Boutique Stitch Motif',
    descAr: 'نقشة تطريز معينية رفيعة تعبر عن خامات البوتيك والأقمشة الراقية.',
    descEn: 'Delicate couture diamond-stitch pattern tailored for luxury racks.',
    baseColor: '#FCF9FB',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#9333EA');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'>
        <g fill='none' stroke='${stroke}' stroke-width='1'>
          <path d='M36 6L66 36 36 66 6 36Z' stroke-opacity='0.11' stroke-dasharray='4 4'/>
          <circle cx='36' cy='36' r='3' stroke-opacity='0.16'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#FCF9FB',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 80% 20%, ${hexToRgba(stroke, 0.10)} 0%, transparent 45%)`,
        backgroundSize: '72px 72px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

const buildShoesPresets = (): BackgroundPresetMeta[] => [
  {
    id: 'shoes_1',
    variant: 'layout_1',
    productType: 'shoes',
    nameAr: 'خطوط حركة رياضية',
    nameEn: 'Kinetic Speed Lines',
    descAr: 'خطوط سرعة رياضية مائلة وتدرج ديناميكي لإبراز الأحذية.',
    descEn: 'High-velocity diagonal athletic tracks & kinetic motion sweep.',
    baseColor: '#F9F8FA',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DF1B33');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'>
        <g fill='none' stroke='${stroke}' stroke-linecap='round'>
          <path d='M-10 85L85 -10' stroke-width='2.2' stroke-opacity='0.12'/>
          <path d='M15 100L100 15' stroke-width='1.2' stroke-opacity='0.10'/>
          <path d='M45 100L100 45' stroke-width='3' stroke-opacity='0.07'/>
          <path d='M0 30L30 0' stroke-width='1.5' stroke-opacity='0.09'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F9F8FA',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 90% 10%, ${hexToRgba(stroke, 0.14)} 0%, transparent 45%)`,
        backgroundSize: '100px 100px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'shoes_2',
    variant: 'layout_2',
    productType: 'shoes',
    nameAr: 'هندسة نعل الاحتكاك',
    nameEn: 'Outsole Grip Mesh',
    descAr: 'شبكة سداسية مستوحاة من تصميم نعل الأحذية الرياضية الحديثة.',
    descEn: 'Hexagonal sneaker outsole traction geometry for performance cards.',
    baseColor: '#F6F7F9',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DF1B33');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='52' viewBox='0 0 60 52'>
        <path d='M15 0h30l15 26-15 26H15L0 26z' fill='none' stroke='${stroke}' stroke-opacity='0.11' stroke-width='1.2'/>
        <circle cx='30' cy='26' r='2' fill='#111114' fill-opacity='0.07'/>
      </svg>`;
      return {
        backgroundColor: '#F6F7F9',
        backgroundImage: `${svgPatternDataUrl(svg)}, linear-gradient(135deg, ${hexToRgba(stroke, 0.08)} 0%, transparent 55%)`,
        backgroundSize: '60px 52px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'shoes_3',
    variant: 'layout_3',
    productType: 'shoes',
    nameAr: 'ألياف كربون ومسارات',
    nameEn: 'Vault Carbon Arcs',
    descAr: 'خطوط كربونية وانحناءات رياضية سريعة لمعرض المقتنين.',
    descEn: 'Sleek micro-carbon chevrons & sport vector arcs for vault showcase.',
    baseColor: '#F4F5F8',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DF1B33');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'>
        <g fill='none'>
          <path d='M0 28L28 0l28 28' stroke='#111114' stroke-opacity='0.08' stroke-width='1.4'/>
          <path d='M0 56L28 28l28 28' stroke='${stroke}' stroke-opacity='0.12' stroke-width='1.4'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F4F5F8',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 15% 85%, ${hexToRgba(stroke, 0.13)} 0%, transparent 48%)`,
        backgroundSize: '56px 56px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

const buildElectronicsPresets = (): BackgroundPresetMeta[] => [
  {
    id: 'electronics_1',
    variant: 'layout_1',
    productType: 'electronics',
    nameAr: 'إضاءة تقنية ودوائر ذكية',
    nameEn: 'Tech Circuit Glow',
    descAr: 'مسارات دوائر إلكترونية دقيقة مع توهج تقني هادئ للموبايلات والأجهزة.',
    descEn: 'Micro-circuit traces & ambient cyber halo tailored for smart devices.',
    baseColor: '#F3F7FC',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#2563EB');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'>
        <g fill='none' stroke='${stroke}' stroke-width='1.2'>
          <path d='M12 24h28l12 12h36' stroke-opacity='0.14'/>
          <path d='M24 96h34l14-14h32' stroke-opacity='0.12'/>
          <path d='M72 12v24l18 18v44' stroke-opacity='0.10'/>
          <circle cx='12' cy='24' r='3' fill='${stroke}' fill-opacity='0.18'/>
          <circle cx='88' cy='36' r='3' fill='${stroke}' fill-opacity='0.16'/>
          <circle cx='24' cy='96' r='2.5' fill='#0EA5E9' fill-opacity='0.22'/>
          <rect x='46' y='54' width='16' height='16' rx='3' stroke-opacity='0.15'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F3F7FC',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 15% 12%, ${hexToRgba(stroke, 0.16)} 0%, transparent 45%), radial-gradient(circle at 88% 78%, rgba(14,165,233,0.14) 0%, transparent 46%)`,
        backgroundSize: '120px 120px, 100% 100%, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat, no-repeat',
      };
    },
  },
  {
    id: 'electronics_2',
    variant: 'layout_2',
    productType: 'electronics',
    nameAr: 'شبكة هندسية للمقارنة',
    nameEn: 'Blueprint Spec Grid',
    descAr: 'شبكة قياس هندسية دقيقة وتوهج حديث لجدول مقارنة الموبايلات.',
    descEn: 'Precision millimeter coordinate grid with clean optical tech glow.',
    baseColor: '#F4F6FA',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#2563EB');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>
        <g fill='none'>
          <path d='M0 16h64M0 32h64M0 48h64M16 0v64M32 0v64M48 0v64' stroke='${stroke}' stroke-opacity='0.06' stroke-width='0.8'/>
          <path d='M0 64h64M64 0v64' stroke='${stroke}' stroke-opacity='0.14' stroke-width='1'/>
          <path d='M30 32h4M32 30v4' stroke='${stroke}' stroke-opacity='0.24' stroke-width='1.2'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#F4F6FA',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 80% 18%, ${hexToRgba(stroke, 0.15)} 0%, transparent 50%)`,
        backgroundSize: '64px 64px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'electronics_3',
    variant: 'layout_3',
    productType: 'electronics',
    nameAr: 'أشعة ألياف ضوئية',
    nameEn: 'Fiber-Optic Spectrum',
    descAr: 'مصفوفة نقاط مستشعرات مع أشعة ضوئية مائلة لصفوف المواصفات.',
    descEn: 'Micro-dot sensor matrix with sleek fiber-optic ambient light rays.',
    baseColor: '#F5F7FC',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#2563EB');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'>
        <circle cx='8' cy='8' r='1.4' fill='${stroke}' fill-opacity='0.18'/>
        <circle cx='28' cy='28' r='1.4' fill='#06B6D4' fill-opacity='0.18'/>
        <path d='M0 40L40 0' stroke='${stroke}' stroke-opacity='0.07' stroke-width='1'/>
      </svg>`;
      return {
        backgroundColor: '#F5F7FC',
        backgroundImage: `${svgPatternDataUrl(svg)}, linear-gradient(125deg, ${hexToRgba(stroke, 0.11)} 0%, transparent 45%, rgba(6,182,212,0.10) 100%)`,
        backgroundSize: '40px 40px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

const buildHomePresets = (): BackgroundPresetMeta[] => [
  {
    id: 'home_1',
    variant: 'layout_1',
    productType: 'home',
    nameAr: 'أقواس معمارية دافئة',
    nameEn: 'Warm Architectural Arches',
    descAr: 'أقواس منزلية هادئة وتدرج دافئ يناسب الأثاث والمطبخ.',
    descEn: 'Warm minimalist interior arch contours for home & kitchen collections.',
    baseColor: '#FCF9F5',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#EA580C');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'>
        <path d='M16 76V40a24 24 0 0 1 48 0v36' fill='none' stroke='${stroke}' stroke-opacity='0.12' stroke-width='1.5'/>
        <path d='M28 76V44a12 12 0 0 1 24 0v32' fill='none' stroke='${stroke}' stroke-opacity='0.09' stroke-width='1.1'/>
      </svg>`;
      return {
        backgroundColor: '#FCF9F5',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 85% 15%, ${hexToRgba(stroke, 0.11)} 0%, transparent 46%)`,
        backgroundSize: '80px 80px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'home_2',
    variant: 'layout_2',
    productType: 'home',
    nameAr: 'نسيج خشبي متعرج',
    nameEn: 'Herringbone Living Texture',
    descAr: 'خطوط متعرجة كلاسيكية مستوحاة من الأرضيات والديكور المنزلي.',
    descEn: 'Subtle Scandinavian herringbone weave for curated room shelves.',
    baseColor: '#FAF8F5',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#EA580C');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'>
        <path d='M0 24L24 0l24 24M0 48L24 24l24 24' fill='none' stroke='${stroke}' stroke-opacity='0.10' stroke-width='1.2'/>
      </svg>`;
      return {
        backgroundColor: '#FAF8F5',
        backgroundImage: `${svgPatternDataUrl(svg)}, linear-gradient(160deg, ${hexToRgba(stroke, 0.08)} 0%, transparent 55%)`,
        backgroundSize: '48px 48px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'home_3',
    variant: 'layout_3',
    productType: 'home',
    nameAr: 'تيرازو حجري أنيق',
    nameEn: 'Modern Terrazzo Flecks',
    descAr: 'رقائق تيرازو ناعمة تمنح خلفية عصرية خفيفة للقوائم المدمجة.',
    descEn: 'Clean stone terrazzo flecks for compact home & kitchen catalogs.',
    baseColor: '#FBF9F7',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#EA580C');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'>
        <polygon points='14,10 22,14 16,22' fill='${stroke}' fill-opacity='0.12'/>
        <polygon points='52,18 60,24 50,30' fill='#78716C' fill-opacity='0.10'/>
        <polygon points='28,48 38,44 35,56' fill='${stroke}' fill-opacity='0.09'/>
        <circle cx='58' cy='58' r='3' fill='#78716C' fill-opacity='0.11'/>
      </svg>`;
      return {
        backgroundColor: '#FBF9F7',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 12% 85%, ${hexToRgba(stroke, 0.10)} 0%, transparent 45%)`,
        backgroundSize: '72px 72px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

const buildBeautyPresets = (): BackgroundPresetMeta[] => [
  {
    id: 'beauty_1',
    variant: 'layout_1',
    productType: 'beauty',
    nameAr: 'بتلات وحرير ناعم',
    nameEn: 'Silk Petals & Rosewater',
    descAr: 'خطوط بتلات وزهور ناعمة مع وهج وردي رقيق لقسم الجمال.',
    descEn: 'Soft botanical petal contours with luminous rosewater glow.',
    baseColor: '#FDF7FA',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DB2777');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'>
        <g fill='none' stroke='${stroke}' stroke-width='1.2'>
          <path d='M48 18c10 10 10 26 0 36-10-10-10-26 0-36z' stroke-opacity='0.13'/>
          <path d='M22 48c10-10 26-10 36 0-10 10-26 10-36 0z' stroke-opacity='0.10'/>
          <circle cx='74' cy='74' r='8' stroke-opacity='0.11'/>
        </g>
      </svg>`;
      return {
        backgroundColor: '#FDF7FA',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 20% 15%, ${hexToRgba(stroke, 0.13)} 0%, transparent 50%)`,
        backgroundSize: '96px 96px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'beauty_2',
    variant: 'layout_2',
    productType: 'beauty',
    nameAr: 'تموجات عطرية هادئة',
    nameEn: 'Fragrance Mist Ripples',
    descAr: 'دوائر تموج خفيفة مستوحاة من رذاذ العطور ومنتجات العناية.',
    descEn: 'Concentric mist ripples tailored for fragrance & ritual shelves.',
    baseColor: '#FCF6F9',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DB2777');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'>
        <circle cx='50' cy='50' r='16' fill='none' stroke='${stroke}' stroke-opacity='0.12' stroke-width='1.1'/>
        <circle cx='50' cy='50' r='32' fill='none' stroke='${stroke}' stroke-opacity='0.07' stroke-width='1'/>
      </svg>`;
      return {
        backgroundColor: '#FCF6F9',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 82% 80%, ${hexToRgba(stroke, 0.12)} 0%, transparent 48%)`,
        backgroundSize: '100px 100px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'beauty_3',
    variant: 'layout_3',
    productType: 'beauty',
    nameAr: 'أوجه زجاجية مصقولة',
    nameEn: 'Glass Prism Facets',
    descAr: 'خطوط زجاجية أنيقة تعكس تصميم زجاجات العطور الفاخرة.',
    descEn: 'Refined glass prism geometry for boutique beauty quick lists.',
    baseColor: '#FEF9FB',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DB2777');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>
        <polygon points='32,6 58,32 32,58 6,32' fill='none' stroke='${stroke}' stroke-opacity='0.11' stroke-width='1'/>
        <path d='M32 6v52M6 32h52' stroke='${stroke}' stroke-opacity='0.06' stroke-width='0.8'/>
      </svg>`;
      return {
        backgroundColor: '#FEF9FB',
        backgroundImage: `${svgPatternDataUrl(svg)}, linear-gradient(145deg, ${hexToRgba(stroke, 0.09)} 0%, transparent 55%)`,
        backgroundSize: '64px 64px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

const buildAccessoriesPresets = (): BackgroundPresetMeta[] => [
  {
    id: 'accessories_1',
    variant: 'layout_1',
    productType: 'accessories',
    nameAr: 'قطع هندسية لامعة',
    nameEn: 'Faceted Geo Motif',
    descAr: 'أشكال معينية وهندسية رفيعة تناسب الساعات والنظارات والحقائب.',
    descEn: 'Sharp watch-dial & jewel facets for signature accessories.',
    baseColor: '#F6F7F9',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#0D9488');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>
        <polygon points='32,4 56,20 56,44 32,60 8,44 8,20' fill='none' stroke='${stroke}' stroke-opacity='0.12' stroke-width='1.1'/>
        <circle cx='32' cy='32' r='4' fill='none' stroke='#111114' stroke-opacity='0.12' stroke-width='1'/>
      </svg>`;
      return {
        backgroundColor: '#F6F7F9',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 86% 14%, ${hexToRgba(stroke, 0.12)} 0%, transparent 45%)`,
        backgroundSize: '64px 64px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'accessories_2',
    variant: 'layout_2',
    productType: 'accessories',
    nameAr: 'أقواس ساعات كلاسيكية',
    nameEn: 'Guilloché Dial Arcs',
    descAr: 'خطوط شعاعية مستوحاة من ميناء الساعات الكلاسيكية الراقية.',
    descEn: 'Fine horology dial curves tailored for curated accessory shelves.',
    baseColor: '#F5F8F8',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#0D9488');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'>
        <circle cx='40' cy='40' r='26' fill='none' stroke='${stroke}' stroke-opacity='0.11' stroke-width='1' stroke-dasharray='3 4'/>
        <path d='M40 8v8M40 64v8M8 40h8M64 40h8' stroke='#111114' stroke-opacity='0.12' stroke-width='1.2'/>
      </svg>`;
      return {
        backgroundColor: '#F5F8F8',
        backgroundImage: `${svgPatternDataUrl(svg)}, linear-gradient(135deg, ${hexToRgba(stroke, 0.09)} 0%, transparent 55%)`,
        backgroundSize: '80px 80px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'accessories_3',
    variant: 'layout_3',
    productType: 'accessories',
    nameAr: 'غرز جلدية دقيقة',
    nameEn: 'Leather Craft Stitch',
    descAr: 'نسيج نقاط وغرز معدنية خفيفة لقوائم الإكسسوارات السريعة.',
    descEn: 'Subtle stitched leather grain lines for compact gear catalogs.',
    baseColor: '#F8F9FA',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#0D9488');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'>
        <path d='M6 12h12M30 36h12M12 30v12M36 6v12' stroke='${stroke}' stroke-opacity='0.15' stroke-width='1.3' stroke-linecap='round' stroke-dasharray='3 4'/>
      </svg>`;
      return {
        backgroundColor: '#F8F9FA',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 18% 82%, ${hexToRgba(stroke, 0.10)} 0%, transparent 45%)`,
        backgroundSize: '48px 48px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

const buildGeneralPresets = (): BackgroundPresetMeta[] => [
  {
    id: 'general_1',
    variant: 'layout_1',
    productType: 'general',
    nameAr: 'شبكة ستوديو عصرية',
    nameEn: 'Modern Studio Dots',
    descAr: 'نمط نقاط ناعم مع هالة لونية متدرجة حسب لون القسم.',
    descEn: 'Clean geometric studio dot matrix tinted to department accent.',
    baseColor: '#F8F8FA',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DF1B33');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'>
        <circle cx='18' cy='18' r='1.5' fill='${stroke}' fill-opacity='0.16'/>
      </svg>`;
      return {
        backgroundColor: '#F8F8FA',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 14% 14%, ${hexToRgba(stroke, 0.12)} 0%, transparent 45%)`,
        backgroundSize: '36px 36px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'general_2',
    variant: 'layout_2',
    productType: 'general',
    nameAr: 'أمواج معمارية ناعمة',
    nameEn: 'Flowing Ribbon Waves',
    descAr: 'خطوط متموجة رفيعة تبرز الأقسام والرفوف المتعددة.',
    descEn: 'Flowing subtle topographic waves crafted for shelf layouts.',
    baseColor: '#F7F8FA',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DF1B33');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60' viewBox='0 0 120 60'>
        <path d='M0 30 Q30 10 60 30 T120 30' fill='none' stroke='${stroke}' stroke-opacity='0.13' stroke-width='1.4'/>
        <path d='M0 50 Q30 30 60 50 T120 50' fill='none' stroke='#111114' stroke-opacity='0.06' stroke-width='1'/>
      </svg>`;
      return {
        backgroundColor: '#F7F8FA',
        backgroundImage: `${svgPatternDataUrl(svg)}, linear-gradient(145deg, ${hexToRgba(stroke, 0.09)} 0%, transparent 55%)`,
        backgroundSize: '120px 60px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
  {
    id: 'general_3',
    variant: 'layout_3',
    productType: 'general',
    nameAr: 'مصفوفة علامات منظمة',
    nameEn: 'Minimal Plus Matrix',
    descAr: 'علامات هندسية دقيقة وخلفية متوازنة للكتالوج السريع.',
    descEn: 'Minimal precision crosshair matrix for express catalog lists.',
    baseColor: '#F9FAFB',
    buildStyle: (accent) => {
      const stroke = normalizeHex(accent, '#DF1B33');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'>
        <path d='M21 24h6M24 21v6' stroke='${stroke}' stroke-opacity='0.18' stroke-width='1.2' stroke-linecap='round'/>
      </svg>`;
      return {
        backgroundColor: '#F9FAFB',
        backgroundImage: `${svgPatternDataUrl(svg)}, radial-gradient(circle at 86% 84%, ${hexToRgba(stroke, 0.11)} 0%, transparent 45%)`,
        backgroundSize: '48px 48px, 100% 100%',
        backgroundRepeat: 'repeat, no-repeat',
      };
    },
  },
];

export const CATEGORY_BACKGROUND_CATALOG: Record<ProductType, BackgroundPresetMeta[]> = {
  supermarket: buildSupermarketPresets(),
  clothing: buildClothingPresets(),
  shoes: buildShoesPresets(),
  electronics: buildElectronicsPresets(),
  home: buildHomePresets(),
  beauty: buildBeautyPresets(),
  accessories: buildAccessoriesPresets(),
  general: buildGeneralPresets(),
};

const ALL_PRESETS_LIST: BackgroundPresetMeta[] = Object.values(CATEGORY_BACKGROUND_CATALOG).flat();

export function getBackgroundPresetsForType(productType?: ProductType): BackgroundPresetMeta[] {
  if (productType && CATEGORY_BACKGROUND_CATALOG[productType]) {
    return CATEGORY_BACKGROUND_CATALOG[productType];
  }
  return CATEGORY_BACKGROUND_CATALOG.general;
}

export function resolvePresetForCategory(
  category: Pick<Category, 'productType' | 'designVariant' | 'backgroundPreset'>
): BackgroundPresetMeta {
  const presetKey = (category.backgroundPreset || 'auto').trim();
  if (presetKey && presetKey !== 'auto') {
    const explicit = ALL_PRESETS_LIST.find((p) => p.id === presetKey);
    if (explicit) return explicit;
  }
  const typePresets = getBackgroundPresetsForType(category.productType);
  const variant = category.designVariant || 'layout_1';
  return typePresets.find((p) => p.variant === variant) || typePresets[0];
}

export function resolveCategoryBackgroundOpacity(category: Partial<Category>): number {
  if (typeof category.backgroundOpacity === 'number' && Number.isFinite(category.backgroundOpacity)) {
    return Math.min(100, Math.max(0, Math.round(category.backgroundOpacity)));
  }
  if (category.backgroundMode === 'image') return 35;
  if (category.backgroundMode === 'color') return 75;
  return 88;
}

export function resolveCategoryBackgroundBlur(category: Partial<Category>): number {
  if (typeof category.backgroundBlur === 'number' && Number.isFinite(category.backgroundBlur)) {
    return Math.min(24, Math.max(0, Math.round(category.backgroundBlur)));
  }
  return 0;
}
