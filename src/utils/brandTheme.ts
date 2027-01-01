export const DEFAULT_BRAND_LOGO_URL =
  '/assets/aistudio/________________________e153c3f1.webp';
export const DEFAULT_DARK_BRAND_LOGO_URL =
  '/assets/aistudio/file_00000000b4ac82108fec42b02c074ca4_b679b7e2.webp';

export const DEFAULT_PRIMARY_COLOR = '#FEB401';
export const DEFAULT_PRIMARY_HOVER = '#E5A100';
export const DEFAULT_PRIMARY_SOFT = '#FFF7DC';
export const BRAND_INK = '#121211';
export const BRAND_INK_HOVER = '#262624';
export const BRAND_SURFACE = '#FFFFFF';
export const BRAND_INPUT_BG = '#F4F4F6';

export const STORE_CONFIG_CACHE_KEY = 'safqa_store_config_cache_v1';
export const RESOLVED_FONT_CACHE_KEY = 'safqa_resolved_fonts_cache_v1';
export const THEME_STORAGE_KEY = 'safqa_theme_v1';

export type AppTheme = 'light' | 'dark';

export interface BrandThemeTokens {
  primary: string;
  primaryHover: string;
  primarySoft: string;
  onPrimary: string;
  ink: string;
  inkHover: string;
  surface: string;
  inputBg: string;
}

export interface CachedResolvedFontAssets {
  arSource?: string;
  arResolved?: string;
  enSource?: string;
  enResolved?: string;
  faviconSource?: string;
  faviconResolved?: string;
}

export function getSavedThemePreference(): AppTheme | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return null;
}

export function getInitialTheme(): AppTheme {
  const saved = getSavedThemePreference();
  if (saved) return saved;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

let themeTransitionTimer: number | null = null;

export function applyThemeToDocument(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prevTheme = root.getAttribute('data-theme');
  const shouldAnimate = prevTheme !== null && prevTheme !== theme;

  if (shouldAnimate) {
    root.classList.add('theme-transitioning');
    if (themeTransitionTimer !== null) {
      window.clearTimeout(themeTransitionTimer);
    }
    themeTransitionTimer = window.setTimeout(() => {
      root.classList.remove('theme-transitioning');
      themeTransitionTimer = null;
    }, 320);
  }

  root.setAttribute('data-theme', theme);
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

export function normalizeHexColor(
  raw?: string,
  fallback: string = DEFAULT_PRIMARY_COLOR
): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return fallback;
  const withHash = cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) {
    return withHash.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const chars = withHash.slice(1).split('');
    return `#${chars.map((c) => `${c}${c}`).join('')}`.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHexColor(hex);
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase();
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a.r * (1 - w) + b.r * w,
    a.g * (1 - w) + b.g * w,
    a.b * (1 - w) + b.b * w
  );
}

/**
 * Computes accessible foreground text color (#121211 or #FFFFFF)
 * on any background color using WCAG relative luminance.
 */
export function getContrastTextColor(bgHex: string): string {
  const { r, g, b } = hexToRgb(bgHex);
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.42 ? BRAND_INK : '#FFFFFF';
}

export function computeBrandThemeTokens(
  rawPrimary?: string,
  theme: AppTheme = 'light'
): BrandThemeTokens {
  const primary = normalizeHexColor(rawPrimary, DEFAULT_PRIMARY_COLOR);
  const onPrimary = getContrastTextColor(primary);
  const primaryHover =
    onPrimary === BRAND_INK
      ? mixHex(primary, '#000000', 0.12)
      : mixHex(primary, '#FFFFFF', 0.14);
  const { r, g, b } = hexToRgb(primary);
  const primarySoft =
    theme === 'dark'
      ? `rgba(${r}, ${g}, ${b}, 0.16)`
      : mixHex(primary, '#FFFFFF', 0.88);

  return {
    primary,
    primaryHover,
    primarySoft,
    onPrimary,
    ink: theme === 'dark' ? '#EDEDED' : BRAND_INK,
    inkHover: theme === 'dark' ? '#FFFFFF' : BRAND_INK_HOVER,
    surface: theme === 'dark' ? '#121217' : BRAND_SURFACE,
    inputBg: theme === 'dark' ? '#252531' : BRAND_INPUT_BG,
  };
}

export function applyBrandThemeToDocument(
  rawPrimary?: string,
  theme: AppTheme = 'light'
): BrandThemeTokens {
  const tokens = computeBrandThemeTokens(rawPrimary, theme);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    // تطبيق متغيرات لون الهوية فقط حتى لا تطغى على متغيرات :root و [data-theme="dark"]
    root.style.setProperty('--brand-primary', tokens.primary);
    root.style.setProperty('--brand-primary-hover', tokens.primaryHover);
    root.style.setProperty('--brand-primary-soft', tokens.primarySoft);
    root.style.setProperty('--brand-on-primary', tokens.onPrimary);
    const themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    if (themeMeta) {
      themeMeta.content = theme === 'dark' ? '#121217' : tokens.primary;
    }
  }
  return tokens;
}

const BUILTIN_FONTS = new Set([
  'cairo',
  'tajawal',
  'outfit',
  'plus jakarta sans',
  'jetbrains mono',
  'system-ui',
  'sans-serif',
  'serif',
  'monospace',
  'arial',
  'helvetica',
]);

export function ensureGoogleFontStylesheet(linkId: string, rawFontName?: string): void {
  if (typeof document === 'undefined') return;
  const fontName = (rawFontName ?? '').trim().replace(/['"]/g, '');
  const existing = document.getElementById(linkId) as HTMLLinkElement | null;
  if (!fontName || BUILTIN_FONTS.has(fontName.toLowerCase())) {
    if (existing) existing.remove();
    return;
  }
  // Allow clean Google Font family names (letters, digits, spaces, hyphens)
  if (!/^[a-zA-Z0-9\s-]+$/.test(fontName)) return;

  const encoded = encodeURIComponent(fontName).replace(/%20/g, '+');
  const href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700;800;900&display=swap`;
  if (existing && existing.href === href) return;

  const link = existing || document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = href;
  if (!existing) {
    document.head.appendChild(link);
  }
}

export function sanitizeHttpUrl(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch {
      return '';
    }
  }
  return '';
}

export function sanitizeFontName(raw?: string | null, fallback = 'Cairo'): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned || !/^[a-zA-Z0-9\s\-_]+$/.test(cleaned)) return fallback;
  return cleaned;
}

export function sanitizeFontUrl(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/['"\\()<>`\r\n;]/.test(trimmed)) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//')) ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:font/') ||
    trimmed.startsWith('data:application/font-') ||
    trimmed.startsWith('data:application/x-font-') ||
    trimmed.startsWith('data:application/octet-stream')
  ) {
    return trimmed;
  }
  return '';
}

export function applyDynamicFontStylesToDocument(params: {
  isRtl: boolean;
  arFontName?: string;
  enFontName?: string;
  resolvedArUrl?: string;
  resolvedEnUrl?: string;
}): void {
  if (typeof document === 'undefined') return;
  const arFontName = sanitizeFontName(params.arFontName, 'Cairo');
  const enFontName = sanitizeFontName(params.enFontName, 'Outfit');
  const safeArUrl = sanitizeFontUrl(params.resolvedArUrl);
  const safeEnUrl = sanitizeFontUrl(params.resolvedEnUrl);

  ensureGoogleFontStylesheet('safqa-google-font-ar', arFontName);
  ensureGoogleFontStylesheet('safqa-google-font-en', enFontName);

  const rules: string[] = [];
  if (safeArUrl) {
    rules.push(`
      @font-face {
        font-family: 'SafqaCustomArabic';
        src: url('${safeArUrl}');
        font-display: swap;
      }
    `);
  }
  if (safeEnUrl) {
    rules.push(`
      @font-face {
        font-family: 'SafqaCustomEnglish';
        src: url('${safeEnUrl}');
        font-display: swap;
      }
    `);
  }

  const activeArFamily = safeArUrl
    ? `'SafqaCustomArabic', '${arFontName}', 'Cairo', 'Tajawal', system-ui, sans-serif`
    : `'${arFontName}', 'Cairo', 'Tajawal', system-ui, sans-serif`;

  const activeEnFamily = safeEnUrl
    ? `'SafqaCustomEnglish', '${enFontName}', 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`
    : `'${enFontName}', 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`;

  const chosenFamily = params.isRtl ? activeArFamily : activeEnFamily;

  rules.push(`
    :root {
      --font-display: ${chosenFamily};
      --font-sans: ${chosenFamily};
    }
    body {
      font-family: ${chosenFamily};
    }
  `);

  let styleEl = document.getElementById('safqa-dynamic-fonts') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'safqa-dynamic-fonts';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = rules.join('\n');
}

export function readCachedStoreConfig<T = Record<string, unknown>>(): Partial<T> | null {
  try {
    const raw = localStorage.getItem(STORE_CONFIG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<T>) : null;
  } catch {
    return null;
  }
}

export function writeCachedStoreConfig(config: Record<string, unknown>): void {
  try {
    const compact: Record<string, unknown> = {
      primaryColor: config.primaryColor,
      brandNameEn: config.brandNameEn,
      brandNameAr: config.brandNameAr,
      browserTitleEn: config.browserTitleEn,
      browserTitleAr: config.browserTitleAr,
      arabicFontName: config.arabicFontName,
      arabicFontUrl: config.arabicFontUrl,
      englishFontName: config.englishFontName,
      englishFontUrl: config.englishFontUrl,
      faviconUrl: config.faviconUrl,
      logoUrl: config.logoUrl,
      darkLogoUrl: config.darkLogoUrl,
      defaultLanguage: config.defaultLanguage,
      allowLanguageSwitch: config.allowLanguageSwitch,
      categoriesBtnLabelEn: config.categoriesBtnLabelEn,
      categoriesBtnLabelAr: config.categoriesBtnLabelAr,
      categoriesBtnColor: config.categoriesBtnColor,
      categoriesBtnStyle: config.categoriesBtnStyle,
      defaultProductView: config.defaultProductView,
      gridColsMobile: config.gridColsMobile,
      gridColsDesktop: config.gridColsDesktop,
      defaultCountryCode: config.defaultCountryCode,
    };
    localStorage.setItem(STORE_CONFIG_CACHE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota errors
  }
}

export function readCachedResolvedFontUrls(): CachedResolvedFontAssets {
  try {
    const raw = localStorage.getItem(RESOLVED_FONT_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CachedResolvedFontAssets) : {};
  } catch {
    return {};
  }
}

export function writeCachedResolvedFontUrls(assets: CachedResolvedFontAssets): void {
  try {
    const safeVal = (val?: string) => (val && val.length <= 1_200_000 ? val : '');
    const payload: CachedResolvedFontAssets = {
      arSource: assets.arSource || '',
      arResolved: safeVal(assets.arResolved),
      enSource: assets.enSource || '',
      enResolved: safeVal(assets.enResolved),
      faviconSource: assets.faviconSource || '',
      faviconResolved: safeVal(assets.faviconResolved),
    };
    localStorage.setItem(RESOLVED_FONT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}
