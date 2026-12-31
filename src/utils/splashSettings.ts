import {
  SplashFrequency,
  SplashMediaFit,
  SplashMode,
  SplashSettingsConfig,
} from '../types/store';

export const SPLASH_SEEN_SESSION_KEY = 'safqa_intro_splash_seen_session_v1';
export const SPLASH_SEEN_DAILY_KEY = 'safqa_intro_splash_seen_daily_v1';

export const SPLASH_DURATION_MIN_MS = 500;
export const SPLASH_DURATION_MAX_MS = 15000;
export const SPLASH_FADE_MIN_MS = 150;
export const SPLASH_FADE_MAX_MS = 1500;
export const SPLASH_CUSTOM_HTML_MAX_LEN = 20000;

export const DEFAULT_SPLASH_CODE_TEMPLATE = `<div class="stage">
  <div class="ring ring-1"></div>
  <div class="ring ring-2"></div>
  <div class="brand-badge">
    <span class="dot"></span>
    <span class="ar">صفقة</span>
    <span class="en">SAFQAH</span>
    <span class="tagline">تشتري وانت كسبان</span>
  </div>
</div>

<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: radial-gradient(circle at 50% 45%, #1f1f2b 0%, #101016 70%);
    font-family: 'Cairo', 'Tajawal', system-ui, sans-serif;
    color: #fff;
  }
  .stage {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .ring {
    position: absolute;
    border-radius: 999px;
    border: 2px solid rgba(254, 180, 1, 0.35);
    animation: pulse 2.2s ease-out infinite;
  }
  .ring-1 { width: 180px; height: 180px; }
  .ring-2 { width: 260px; height: 260px; animation-delay: 0.7s; }
  .brand-badge {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    animation: rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .dot {
    width: 16px;
    height: 16px;
    border-radius: 999px;
    background: #FEB401;
    box-shadow: 0 0 28px rgba(254, 180, 1, 0.9);
  }
  .ar {
    font-size: clamp(42px, 10vw, 64px);
    font-weight: 900;
    line-height: 1;
    letter-spacing: -0.02em;
  }
  .en {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.42em;
    color: #FEB401;
    padding-left: 0.42em;
  }
  .tagline {
    margin-top: 6px;
    font-size: 15px;
    font-weight: 700;
    color: rgba(255, 255, 255, 0.78);
  }
  @keyframes pulse {
    0% { transform: scale(0.75); opacity: 0.9; }
    100% { transform: scale(1.45); opacity: 0; }
  }
  @keyframes rise {
    from { opacity: 0; transform: translateY(18px) scale(0.95); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
</style>`;

export const SPLASH_CODE_PRESETS: Array<{
  id: string;
  labelAr: string;
  labelEn: string;
  bgColor: string;
  html: string;
}> = [
  {
    id: 'pulse_gold',
    labelAr: 'نبض ذهبي',
    labelEn: 'Gold Pulse',
    bgColor: '#101016',
    html: DEFAULT_SPLASH_CODE_TEMPLATE,
  },
  {
    id: 'wave_yellow',
    labelAr: 'تدرج صفقة',
    labelEn: 'Safqah Wave',
    bgColor: '#FEB401',
    html: `<div class="wrap">
  <div class="blob"></div>
  <div class="card">
    <div class="logo-text">صفقة</div>
    <div class="sub">كل اللي تحتاجه في مكان واحد</div>
    <div class="loader"><span></span><span></span><span></span></div>
  </div>
</div>

<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: linear-gradient(135deg, #FEB401 0%, #FFD54F 50%, #F59E0B 100%);
    font-family: 'Cairo', 'Tajawal', system-ui, sans-serif;
  }
  .wrap {
    width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: center;
    position: relative;
  }
  .blob {
    position: absolute;
    width: 340px; height: 340px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.25);
    filter: blur(42px);
    animation: drift 4s ease-in-out infinite alternate;
  }
  .card {
    position: relative;
    text-align: center;
    color: #121211;
    animation: pop 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .logo-text {
    font-size: clamp(50px, 12vw, 72px);
    font-weight: 900;
    line-height: 1.05;
  }
  .sub {
    margin-top: 8px;
    font-size: 16px;
    font-weight: 700;
    opacity: 0.85;
  }
  .loader {
    margin-top: 26px;
    display: inline-flex;
    gap: 8px;
  }
  .loader span {
    width: 10px; height: 10px;
    border-radius: 999px;
    background: #121211;
    animation: bounce 1s ease-in-out infinite;
  }
  .loader span:nth-child(2) { animation-delay: 0.16s; }
  .loader span:nth-child(3) { animation-delay: 0.32s; }
  @keyframes drift {
    from { transform: translate(-24px, -16px) scale(0.95); }
    to { transform: translate(24px, 16px) scale(1.1); }
  }
  @keyframes pop {
    from { opacity: 0; transform: scale(0.85); }
    to { opacity: 1; transform: scale(1); }
  }
  @keyframes bounce {
    0%, 80%, 100% { transform: translateY(0); opacity: 0.45; }
    40% { transform: translateY(-9px); opacity: 1; }
  }
</style>`,
  },
  {
    id: 'minimal_spinner',
    labelAr: 'دائرة تحميل عصرية',
    labelEn: 'Modern Spinner',
    bgColor: '#FFFFFF',
    html: `<div class="center">
  <svg class="spinner" viewBox="0 0 80 80" aria-hidden="true">
    <circle class="track" cx="40" cy="40" r="32" />
    <circle class="arc" cx="40" cy="40" r="32" />
  </svg>
  <h1>صفقة</h1>
  <p>جاري تجهيز المتجر...</p>
</div>

<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: #FFFFFF;
    color: #121211;
    font-family: 'Cairo', system-ui, sans-serif;
  }
  .center {
    width: 100%; height: 100%;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    gap: 14px;
  }
  .spinner {
    width: 72px; height: 72px;
    animation: rotate 1.2s linear infinite;
  }
  .track {
    fill: none;
    stroke: #F1F1F4;
    stroke-width: 6;
  }
  .arc {
    fill: none;
    stroke: #FEB401;
    stroke-width: 6;
    stroke-linecap: round;
    stroke-dasharray: 120 200;
  }
  h1 {
    font-size: 32px;
    font-weight: 900;
  }
  p {
    font-size: 13px;
    font-weight: 600;
    color: #71717A;
  }
  @keyframes rotate {
    to { transform: rotate(360deg); }
  }
</style>`,
  },
];

export const DEFAULT_SPLASH_SETTINGS: SplashSettingsConfig = {
  enabled: true,
  mode: 'default',
  durationMs: 3000,
  fadeOutMs: 450,
  showSkipButton: true,
  skipDelayMs: 1000,
  showProgressBar: true,
  progressBarColor: '#FFB800',
  frequency: 'session',
  mediaUrl: '',
  mediaType: 'image',
  mediaFit: 'contain',
  mediaWidthPercent: 68,
  mediaBgColor: '#FFFFFF',
  mediaBgDarkColor: '#121217',
  mediaTitleAr: '',
  mediaTitleEn: '',
  mediaSubtitleAr: '',
  mediaSubtitleEn: '',
  customHtml: DEFAULT_SPLASH_CODE_TEMPLATE,
  customBgColor: '#101016',
};

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().toUpperCase();
  if (/^#[0-9A-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  if (/^#[0-9A-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeSplashMediaUrl(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 1000);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('firestore-asset://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:video/')
  ) {
    return trimmed;
  }
  return '';
}

export function inferSplashMediaType(
  url?: string,
  explicitType?: unknown
): 'image' | 'video' {
  if (explicitType === 'video' || explicitType === 'image') {
    return explicitType;
  }
  const clean = (url || '').split('?')[0].split('#')[0].toLowerCase();
  if (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.mov') ||
    clean.startsWith('data:video/')
  ) {
    return 'video';
  }
  return 'image';
}

export function normalizeSplashSettings(
  raw?: Partial<SplashSettingsConfig> | null
): SplashSettingsConfig {
  const enabled =
    typeof raw?.enabled === 'boolean' ? raw.enabled : DEFAULT_SPLASH_SETTINGS.enabled;

  const mode: SplashMode =
    raw?.mode === 'image' || raw?.mode === 'code' || raw?.mode === 'default'
      ? raw.mode
      : 'default';

  const durationMs = clampInt(
    raw?.durationMs,
    SPLASH_DURATION_MIN_MS,
    SPLASH_DURATION_MAX_MS,
    DEFAULT_SPLASH_SETTINGS.durationMs
  );

  const fadeOutMs = clampInt(
    raw?.fadeOutMs,
    SPLASH_FADE_MIN_MS,
    SPLASH_FADE_MAX_MS,
    DEFAULT_SPLASH_SETTINGS.fadeOutMs
  );

  const showSkipButton =
    typeof raw?.showSkipButton === 'boolean'
      ? raw.showSkipButton
      : DEFAULT_SPLASH_SETTINGS.showSkipButton;

  const skipDelayMs = clampInt(
    raw?.skipDelayMs,
    0,
    Math.min(durationMs, 10000),
    Math.min(durationMs, DEFAULT_SPLASH_SETTINGS.skipDelayMs)
  );

  const showProgressBar =
    typeof raw?.showProgressBar === 'boolean'
      ? raw.showProgressBar
      : DEFAULT_SPLASH_SETTINGS.showProgressBar;

  const progressBarColor = sanitizeHexColor(
    raw?.progressBarColor,
    DEFAULT_SPLASH_SETTINGS.progressBarColor
  );

  const frequency: SplashFrequency =
    raw?.frequency === 'session' || raw?.frequency === 'daily' || raw?.frequency === 'always'
      ? raw.frequency
      : 'session';

  const mediaUrl = sanitizeSplashMediaUrl(raw?.mediaUrl);
  const mediaType = inferSplashMediaType(mediaUrl, raw?.mediaType);

  const mediaFit: SplashMediaFit =
    raw?.mediaFit === 'cover' || raw?.mediaFit === 'contain' || raw?.mediaFit === 'auto'
      ? raw.mediaFit
      : 'contain';

  const mediaWidthPercent = clampInt(
    raw?.mediaWidthPercent,
    20,
    100,
    DEFAULT_SPLASH_SETTINGS.mediaWidthPercent
  );

  const mediaBgColor = sanitizeHexColor(
    raw?.mediaBgColor,
    DEFAULT_SPLASH_SETTINGS.mediaBgColor
  );
  const mediaBgDarkColor = sanitizeHexColor(
    raw?.mediaBgDarkColor,
    DEFAULT_SPLASH_SETTINGS.mediaBgDarkColor
  );

  const customHtml =
    typeof raw?.customHtml === 'string'
      ? raw.customHtml.slice(0, SPLASH_CUSTOM_HTML_MAX_LEN)
      : DEFAULT_SPLASH_SETTINGS.customHtml;

  const customBgColor = sanitizeHexColor(
    raw?.customBgColor,
    DEFAULT_SPLASH_SETTINGS.customBgColor
  );

  return {
    enabled,
    mode,
    durationMs,
    fadeOutMs,
    showSkipButton,
    skipDelayMs,
    showProgressBar,
    progressBarColor,
    frequency,
    mediaUrl,
    mediaType,
    mediaFit,
    mediaWidthPercent,
    mediaBgColor,
    mediaBgDarkColor,
    mediaTitleAr: clampText(raw?.mediaTitleAr, 100),
    mediaTitleEn: clampText(raw?.mediaTitleEn, 100),
    mediaSubtitleAr: clampText(raw?.mediaSubtitleAr, 180),
    mediaSubtitleEn: clampText(raw?.mediaSubtitleEn, 180),
    customHtml,
    customBgColor,
  };
}

/**
 * Checks whether the intro splash screen should be shown on initial app load
 * based on the admin's enabled toggle and frequency setting.
 */
export function shouldShowIntroSplash(
  rawSettings?: Partial<SplashSettingsConfig> | null
): boolean {
  const settings = normalizeSplashSettings(rawSettings);
  if (!settings.enabled) return false;
  if (typeof window === 'undefined') return true;
  if (settings.frequency === 'always') return true;

  try {
    if (settings.frequency === 'session') {
      return window.sessionStorage.getItem(SPLASH_SEEN_SESSION_KEY) !== '1';
    }
    if (settings.frequency === 'daily') {
      const rawTs = window.localStorage.getItem(SPLASH_SEEN_DAILY_KEY);
      if (!rawTs) return true;
      const lastSeen = Number(rawTs);
      if (!Number.isFinite(lastSeen)) return true;
      return Date.now() - lastSeen >= 24 * 60 * 60 * 1000;
    }
  } catch {
    return true;
  }
  return true;
}

export function markIntroSplashSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SPLASH_SEEN_SESSION_KEY, '1');
    window.localStorage.setItem(SPLASH_SEEN_DAILY_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

/**
 * Wraps admin-supplied HTML/CSS/SVG splash markup in an isolated HTML document
 * with a strict Content-Security-Policy blocking scripts, objects, and form submission.
 * Always render this inside `<iframe sandbox="" srcDoc={...} />`.
 */
export function buildSandboxedSplashSrcDoc(
  customHtml: string,
  options?: { bgColor?: string; dir?: 'rtl' | 'ltr' }
): string {
  const bg = sanitizeHexColor(options?.bgColor, '#101016');
  const dir = options?.dir === 'ltr' ? 'ltr' : 'rtl';
  const lang = dir === 'rtl' ? 'ar' : 'en';
  const bodyContent = (customHtml || '').slice(0, SPLASH_CUSTOM_HTML_MAX_LEN);
  const csp =
    "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src https: data: blob:; media-src https: blob:;";

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;700;800;900&family=Tajawal:wght@500;700;800;900&family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: ${bg};
    }
  </style>
</head>
<body>
${bodyContent}
</body>
</html>`;
}
