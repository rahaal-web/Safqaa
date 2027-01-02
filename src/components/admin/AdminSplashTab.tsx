import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Clock,
  Code2,
  Copy,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Play,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCT_TYPES,
} from '../../data/storeDefaults';
import { useResolvedAssetUrl } from '../../hooks/useResolvedAssetUrl';
import { extractFirebaseErrorDetails } from '../../lib/firebase';
import {
  diagnoseStoreConfigWriteFailure,
  formatFirestoreRealError,
  updateSplashSettingsAdmin,
  uploadStoreAsset,
} from '../../services/firestoreService';
import {
  SplashFrequency,
  SplashMediaFit,
  SplashMode,
  SplashSettingsConfig,
} from '../../types/store';
import {
  buildSandboxedSplashSrcDoc,
  DEFAULT_SPLASH_SETTINGS,
  inferSplashMediaType,
  normalizeSplashSettings,
  sanitizeSplashMediaUrl,
  SPLASH_CODE_PRESETS,
  SPLASH_CUSTOM_HTML_MAX_LEN,
  SPLASH_DURATION_MAX_MS,
  SPLASH_DURATION_MIN_MS,
  SPLASH_FADE_MAX_MS,
  SPLASH_FADE_MIN_MS,
} from '../../utils/splashSettings';
import { SafqahIntroSplash } from '../SafqahIntroSplash';

const ToggleSwitch: React.FC<{
  checked: boolean;
  onToggle: () => void;
  isAr: boolean;
  ariaLabel: string;
}> = ({ checked, onToggle, isAr, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={onToggle}
    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
      checked ? 'bg-[var(--brand-primary)]' : 'bg-neutral-300 dark:bg-white/20'
    }`}
  >
    <span
      className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-xs transition-all ${
        checked ? (isAr ? 'left-1' : 'right-1') : isAr ? 'right-1' : 'left-1'
      }`}
    />
  </button>
);

export const AdminSplashTab: React.FC = () => {
  const { storeConfig, catalogSeeded, isSuperAdmin, refreshCatalog, showToast, lang, theme } = useStore();
  const isAr = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [draft, setDraft] = useState<SplashSettingsConfig>(() =>
    normalizeSplashSettings(storeConfig.splashSettings)
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [saveDiagnostic, setSaveDiagnostic] = useState<{
    causeAr: string;
    causeEn: string;
    details: string;
  } | null>(null);
  const [copiedDetails, setCopiedDetails] = useState(false);

  useEffect(() => {
    setDraft(normalizeSplashSettings(storeConfig.splashSettings));
  }, [storeConfig.splashSettings]);

  const safeMediaUrl = useMemo(() => sanitizeSplashMediaUrl(draft.mediaUrl), [draft.mediaUrl]);
  const resolvedMediaUrl = useResolvedAssetUrl(safeMediaUrl);
  const effectiveMediaType = inferSplashMediaType(safeMediaUrl, draft.mediaType);

  const codePreviewSrcDoc = useMemo(() => {
    if (draft.mode !== 'code') return '';
    return buildSandboxedSplashSrcDoc(draft.customHtml, {
      bgColor: draft.customBgColor,
      dir: isAr ? 'rtl' : 'ltr',
    });
  }, [draft.customBgColor, draft.customHtml, draft.mode, isAr]);

  const updateDraft = <K extends keyof SplashSettingsConfig>(
    key: K,
    value: SplashSettingsConfig[K]
  ) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'durationMs') {
        const dur = Number(value);
        if (next.skipDelayMs > dur) {
          next.skipDelayMs = dur;
        }
      }
      return next;
    });
  };

  const handleUploadMedia = async (file: File) => {
    const lower = file.name.toLowerCase();
    const isVideo =
      file.type.startsWith('video/') || lower.endsWith('.mp4') || lower.endsWith('.webm');
    const isImage =
      file.type.startsWith('image/') ||
      lower.endsWith('.gif') ||
      lower.endsWith('.webp') ||
      lower.endsWith('.apng') ||
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.svg');

    if (!isImage && !isVideo) {
      showToast(
        isAr
          ? 'يرجى اختيار صورة (GIF / WebP / PNG / SVG) أو فيديو قصير (MP4 / WebM).'
          : 'Please select an image (GIF / WebP / PNG / SVG) or short video (MP4 / WebM).',
        'error'
      );
      return;
    }

    if (file.size > 7 * 1024 * 1024) {
      showToast(
        isAr
          ? 'حجم الملف كبير جداً. الحد الأقصى 7 ميجابايت.'
          : 'File is too large. Maximum size is 7 MB.',
        'error'
      );
      return;
    }

    setUploading(true);
    setUploadPct(5);
    try {
      const url = await uploadStoreAsset(file, 'splash', (pct) => setUploadPct(pct));
      setDraft((prev) => ({
        ...prev,
        mode: 'image',
        mediaUrl: url,
        mediaType: isVideo ? 'video' : 'image',
      }));
      showToast(
        isAr
          ? 'تم رفع الوسائط بنجاح. اضغط "حفظ الإعدادات" لتطبيقها.'
          : 'Media uploaded. Click Save Settings to apply.',
        'success'
      );
    } catch (err) {
      showToast(formatFirestoreRealError(err, isAr), 'error');
    } finally {
      setUploading(false);
      setUploadPct(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveDiagnostic(null);
    setCopiedDetails(false);
    const rawClean = normalizeSplashSettings(draft);
    const existingCustomHtml = normalizeSplashSettings(storeConfig.splashSettings).customHtml;
    const clean: SplashSettingsConfig = isSuperAdmin
      ? rawClean
      : { ...rawClean, customHtml: existingCustomHtml };
    try {
      if (clean.mode === 'image' && draft.mediaUrl.trim() && !clean.mediaUrl) {
        showToast(
          isAr
            ? 'رابط الصورة غير صالح. استخدم رابط https:// أو ارفع الملف مباشرة.'
            : 'Invalid media URL. Use https:// or upload a file directly.',
          'error'
        );
        setSaving(false);
        return;
      }
      setDraft(clean);
      await updateSplashSettingsAdmin(clean, {
        ...storeConfig,
        shippingFee: storeConfig.shippingFee,
        freeShippingThreshold: storeConfig.freeShippingThreshold,
        seeded: catalogSeeded,
        homeSections:
          storeConfig.homeSections && storeConfig.homeSections.length > 0
            ? storeConfig.homeSections
            : DEFAULT_HOME_SECTIONS,
        productTypes:
          storeConfig.productTypes && storeConfig.productTypes.length > 0
            ? storeConfig.productTypes
            : DEFAULT_PRODUCT_TYPES,
        paymentMethods:
          storeConfig.paymentMethods && storeConfig.paymentMethods.length > 0
            ? storeConfig.paymentMethods
            : DEFAULT_PAYMENT_METHODS,
        splashSettings: clean,
      });
      await refreshCatalog();
      showToast(
        isAr
          ? 'تم حفظ إعدادات شاشة الدخول (Splash) بنجاح.'
          : 'Splash screen settings saved successfully.',
        'success'
      );
    } catch (err) {
      const { code } = extractFirebaseErrorDetails(err);
      if (code.toLowerCase().includes('permission-denied')) {
        const diag = await diagnoseStoreConfigWriteFailure(clean);
        setSaveDiagnostic(diag);
        showToast(isAr ? diag.causeAr : diag.causeEn, 'error');
      } else {
        showToast(formatFirestoreRealError(err, isAr), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopyDiagnostic = async () => {
    if (!saveDiagnostic) return;
    const text = `${isAr ? saveDiagnostic.causeAr : saveDiagnostic.causeEn}\n${saveDiagnostic.details}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDetails(true);
      window.setTimeout(() => setCopiedDetails(false), 2000);
    } catch {
      showToast(isAr ? 'تعذر النسخ التلقائي.' : 'Could not copy automatically.', 'error');
    }
  };

  const handleResetDefaults = () => {
    setDraft(normalizeSplashSettings(DEFAULT_SPLASH_SETTINGS));
    showToast(
      isAr
        ? 'تمت استعادة الإعدادات الافتراضية في المعاينة. اضغط "حفظ الإعدادات" لتطبيقها.'
        : 'Default splash settings loaded. Click Save to apply.',
      'info'
    );
  };

  const handleOpenPreview = () => {
    setPreviewKey((k) => k + 1);
    setShowLivePreview(true);
  };

  const modes: Array<{
    id: SplashMode;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'default',
      titleAr: 'التصميم الافتراضي',
      titleEn: 'Default Built-in',
      descAr: 'شاشة صفقة المتحركة مع الشعار واسم المتجر وشريط التقدم.',
      descEn: 'Built-in animated Safqah brand splash screen.',
      Icon: Sparkles,
    },
    {
      id: 'image',
      titleAr: 'صورة متحركة / فيديو',
      titleEn: 'Animated Image / Video',
      descAr: 'ارفع GIF أو WebP متحرك أو SVG أو فيديو قصير MP4 / WebM.',
      descEn: 'Upload animated GIF, WebP, SVG, or short MP4 / WebM video.',
      Icon: ImageIcon,
    },
    {
      id: 'code',
      titleAr: 'كود HTML / CSS مخصص',
      titleEn: 'Custom HTML / CSS',
      descAr: 'اكتب أو الصق كود HTML وCSS وSVG بأنيميشن احترافي معزول وآمن.',
      descEn: 'Write custom HTML, CSS keyframes, and SVG animations safely.',
      Icon: Code2,
    },
  ];

  const frequencies: Array<{ id: SplashFrequency; labelAr: string; labelEn: string }> = [
    { id: 'always', labelAr: 'كل مرة يُفتح فيها التطبيق', labelEn: 'Every launch' },
    { id: 'session', labelAr: 'مرة واحدة في كل جلسة', labelEn: 'Once per session' },
    { id: 'daily', labelAr: 'مرة واحدة كل 24 ساعة', labelEn: 'Once per day' },
  ];

  const durationSeconds = draft.durationMs / 1000;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
            <Film className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display font-bold text-lg sm:text-xl text-[var(--text-primary)]">
              {isAr
                ? 'إدارة شاشة الدخول المؤقتة (Splash Screen)'
                : 'Intro Splash Screen Control'}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {isAr
                ? 'تحكم كامل في الشاشة التي تظهر عند فتح التطبيق: صورة متحركة، فيديو قصير، أو كود HTML/CSS مخصص مع التحكم الكامل في المدة والتخطي والتكرار.'
                : 'Control the app entry splash screen: animated image, short video, or custom HTML/CSS code with full timing, skip, and frequency control.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleOpenPreview}
            className="min-h-[42px] px-4 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isAr ? 'معاينة حية' : 'Live Preview'}</span>
          </button>
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="min-h-[42px] px-4 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'الافتراضي' : 'Reset'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="min-h-[42px] px-5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ الإعدادات'
                : 'Save Settings'}
            </span>
          </button>
        </div>
      </div>

      {saveDiagnostic && (
        <div className="rounded-3xl p-4 sm:p-5 bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-bold text-red-900 dark:text-red-100 leading-relaxed">
                  {isAr ? saveDiagnostic.causeAr : saveDiagnostic.causeEn}
                </p>
                <p
                  dir="ltr"
                  className="text-[11px] font-mono text-red-800/90 dark:text-red-200/90 break-all leading-relaxed select-all"
                >
                  {saveDiagnostic.details}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label={isAr ? 'إغلاق' : 'Close'}
              onClick={() => setSaveDiagnostic(null)}
              className="p-1.5 rounded-full text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleCopyDiagnostic()}
              className="min-h-[36px] px-3.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedDetails ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تم النسخ' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isAr ? 'نسخ التفاصيل' : 'Copy details'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Master Enable & Mode Picker */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
        <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)]">
              {isAr ? 'تفعيل شاشة الدخول (Splash Screen)' : 'Enable Intro Splash Screen'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {draft.enabled
                ? isAr
                  ? 'مفعّلة: تظهر للمستخدمين عند فتح التطبيق حسب الإعدادات أدناه.'
                  : 'Enabled: shown on app launch using the configuration below.'
                : isAr
                ? 'معطّلة: يدخل المستخدم مباشرة إلى التطبيق بدون شاشة مؤقتة.'
                : 'Disabled: users enter the app immediately with no splash overlay.'}
            </p>
          </div>
          <ToggleSwitch
            checked={draft.enabled}
            onToggle={() => updateDraft('enabled', !draft.enabled)}
            isAr={isAr}
            ariaLabel={isAr ? 'تفعيل شاشة الدخول' : 'Enable splash screen'}
          />
        </div>

        <div className={draft.enabled ? 'space-y-3' : 'space-y-3 opacity-60'}>
          <h3 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)] flex items-center gap-2">
            <Layers className="w-4 h-4" />
            <span>{isAr ? 'نوع شاشة الدخول' : 'Splash Screen Type'}</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {modes.map((m) => {
              const Icon = m.Icon;
              const active = draft.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateDraft('mode', m.id)}
                  className={`text-start p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    active
                      ? 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)] shadow-xs'
                      : 'bg-[var(--bg-secondary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        active
                          ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                          : 'bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    {active && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
                        {isAr ? 'مُختار' : 'Active'}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? m.titleAr : m.titleEn}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {isAr ? m.descAr : m.descEn}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mode-Specific Content Editor */}
      {draft.mode === 'image' && (
        <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
              <ImageIcon className="w-5 h-5" />
              <span>
                {isAr
                  ? 'إعدادات الصورة المتحركة أو الفيديو'
                  : 'Animated Image / Video Settings'}
              </span>
            </h3>
            {draft.mediaUrl && (
              <button
                type="button"
                onClick={() => updateDraft('mediaUrl', '')}
                className="px-3 py-1.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-red-500/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'إزالة الوسائط' : 'Remove Media'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Upload & Options */}
            <div className="lg:col-span-7 space-y-4">
              {/* Upload Zone */}
              <div className="p-4 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)] space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/gif,image/webp,image/apng,image/png,image/jpeg,image/svg+xml,video/mp4,video/webm,.gif,.webp,.svg,.png,.jpg,.jpeg,.mp4,.webm"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadMedia(file);
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                      {isAr
                        ? 'رفع ملف من جهازك (حتى 7 ميجابايت)'
                        : 'Upload from device (up to 7 MB)'}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {isAr
                        ? 'يدعم الصور المتحركة GIF / WebP / APNG / SVG أو فيديو قصير MP4 / WebM بدون فقدان الحركة.'
                        : 'Supports animated GIF, WebP, APNG, SVG, or short MP4 / WebM without losing animation.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-4 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Upload className="w-4 h-4" />
                    <span>
                      {uploading
                        ? isAr
                          ? `جاري الرفع ${uploadPct}%`
                          : `Uploading ${uploadPct}%`
                        : isAr
                        ? 'اختر ملفاً'
                        : 'Choose File'}
                    </span>
                  </button>
                </div>

                {uploading && (
                  <div className="w-full h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      style={{ width: `${uploadPct}%` }}
                      className="h-full bg-[var(--brand-primary)] transition-all"
                    />
                  </div>
                )}
              </div>

              {/* Direct URL */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-secondary)] block">
                  {isAr ? 'أو رابط مباشر للصورة المتحركة / الفيديو' : 'Or Direct Media URL'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    dir="ltr"
                    value={draft.mediaUrl}
                    onChange={(e) => {
                      const nextUrl = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        mediaUrl: nextUrl,
                        mediaType: inferSplashMediaType(nextUrl),
                      }));
                    }}
                    placeholder="https://example.com/splash.gif"
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs sm:text-sm text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                  />
                  <select
                    value={draft.mediaType || effectiveMediaType}
                    onChange={(e) =>
                      updateDraft('mediaType', e.target.value === 'video' ? 'video' : 'image')
                    }
                    className="min-h-[42px] px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] outline-none cursor-pointer"
                  >
                    <option value="image">{isAr ? 'صورة / GIF' : 'Image / GIF'}</option>
                    <option value="video">{isAr ? 'فيديو' : 'Video'}</option>
                  </select>
                </div>
              </div>

              {/* Fit & Scale */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[var(--text-secondary)] block">
                    {isAr ? 'طريقة العرض' : 'Display Fit'}
                  </label>
                  <div className="grid grid-cols-3 p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                    {(
                      [
                        { id: 'contain', ar: 'متناسب', en: 'Contain' },
                        { id: 'cover', ar: 'ملء الشاشة', en: 'Cover' },
                        { id: 'auto', ar: 'طبيعي', en: 'Auto' },
                      ] as Array<{ id: SplashMediaFit; ar: string; en: string }>
                    ).map((fit) => (
                      <button
                        key={fit.id}
                        type="button"
                        onClick={() => updateDraft('mediaFit', fit.id)}
                        className={`py-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          draft.mediaFit === fit.id
                            ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isAr ? fit.ar : fit.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
                    <span>{isAr ? 'حجم العرض' : 'Display Size'}</span>
                    <span className="tabular-nums text-[var(--text-primary)]">
                      {draft.mediaWidthPercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={2}
                    disabled={draft.mediaFit === 'cover'}
                    value={draft.mediaWidthPercent}
                    onChange={(e) =>
                      updateDraft('mediaWidthPercent', Number(e.target.value))
                    }
                    className="w-full accent-[var(--brand-primary)] disabled:opacity-40 cursor-pointer"
                  />
                </div>
              </div>

              {/* Background Colors (Light & Dark) */}
              <div className="grid grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-[var(--text-secondary)] block">
                    {isAr ? 'لون الخلفية (فاتح)' : 'Background (Light)'}
                  </span>
                  <div className="flex items-center gap-2 p-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)]">
                    <input
                      type="color"
                      value={draft.mediaBgColor}
                      onChange={(e) => updateDraft('mediaBgColor', e.target.value)}
                      className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.mediaBgColor}
                      onChange={(e) => updateDraft('mediaBgColor', e.target.value)}
                      className="flex-1 min-w-0 bg-transparent text-xs font-mono font-bold text-[var(--text-primary)] outline-none"
                    />
                  </div>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-[var(--text-secondary)] block">
                    {isAr ? 'لون الخلفية (داكن)' : 'Background (Dark)'}
                  </span>
                  <div className="flex items-center gap-2 p-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)]">
                    <input
                      type="color"
                      value={draft.mediaBgDarkColor}
                      onChange={(e) => updateDraft('mediaBgDarkColor', e.target.value)}
                      className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.mediaBgDarkColor}
                      onChange={(e) => updateDraft('mediaBgDarkColor', e.target.value)}
                      className="flex-1 min-w-0 bg-transparent text-xs font-mono font-bold text-[var(--text-primary)] outline-none"
                    />
                  </div>
                </label>
              </div>

              {/* Optional Texts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input
                  type="text"
                  maxLength={100}
                  value={draft.mediaTitleAr || ''}
                  onChange={(e) => updateDraft('mediaTitleAr', e.target.value)}
                  placeholder={isAr ? 'عنوان اختياري (عربي)' : 'Optional title (AR)'}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={100}
                  value={draft.mediaTitleEn || ''}
                  onChange={(e) => updateDraft('mediaTitleEn', e.target.value)}
                  placeholder={isAr ? 'عنوان اختياري (إنجليزي)' : 'Optional title (EN)'}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                />
                <input
                  type="text"
                  maxLength={180}
                  value={draft.mediaSubtitleAr || ''}
                  onChange={(e) => updateDraft('mediaSubtitleAr', e.target.value)}
                  placeholder={isAr ? 'نص فرعي اختياري (عربي)' : 'Optional subtitle (AR)'}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={180}
                  value={draft.mediaSubtitleEn || ''}
                  onChange={(e) => updateDraft('mediaSubtitleEn', e.target.value)}
                  placeholder={isAr ? 'نص فرعي اختياري (إنجليزي)' : 'Optional subtitle (EN)'}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                />
              </div>
            </div>

            {/* Embedded Compact Preview */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div
                style={{
                  backgroundColor:
                    theme === 'dark' ? draft.mediaBgDarkColor : draft.mediaBgColor,
                }}
                className="relative w-full max-w-[290px] aspect-[9/16] rounded-[32px] border-[6px] border-neutral-900 shadow-lg overflow-hidden flex flex-col items-center justify-center"
              >
                {resolvedMediaUrl ? (
                  effectiveMediaType === 'video' ? (
                    <video
                      src={resolvedMediaUrl}
                      autoPlay
                      muted
                      loop
                      playsInline
                      style={
                        draft.mediaFit === 'cover'
                          ? undefined
                          : { width: `${draft.mediaWidthPercent}%` }
                      }
                      className={
                        draft.mediaFit === 'cover'
                          ? 'w-full h-full object-cover'
                          : 'max-h-[68%] object-contain rounded-xl'
                      }
                    />
                  ) : (
                    <img
                      src={resolvedMediaUrl}
                      alt="Splash preview"
                      data-no-dim="true"
                      style={
                        draft.mediaFit === 'cover'
                          ? undefined
                          : { width: `${draft.mediaWidthPercent}%` }
                      }
                      className={
                        draft.mediaFit === 'cover'
                          ? 'w-full h-full object-cover'
                          : 'max-h-[68%] object-contain rounded-xl'
                      }
                    />
                  )
                ) : (
                  <div className="text-center px-6 space-y-2 text-[var(--text-muted)]">
                    <ImageIcon className="w-8 h-8 mx-auto opacity-50" />
                    <p className="text-xs font-bold">
                      {isAr
                        ? 'ارفع صورة متحركة أو أضف رابطاً للمعاينة هنا'
                        : 'Upload animated media or paste a URL to preview'}
                    </p>
                  </div>
                )}

                {draft.showSkipButton && (
                  <span className="absolute top-4 start-4 px-3 py-1 rounded-full bg-black/50 text-white text-[10px] font-bold backdrop-blur-xs">
                    {isAr ? 'تخطي' : 'Skip'}
                  </span>
                )}
                {draft.showProgressBar && (
                  <div className="absolute bottom-5 inset-x-10 h-1 rounded-full bg-black/20 overflow-hidden">
                    <div
                      style={{ backgroundColor: draft.progressBarColor }}
                      className="h-full w-2/3 rounded-full"
                    />
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
                {isAr ? 'معاينة تقريبية لشكل الموبايل' : 'Approximate mobile preview'}
              </p>
            </div>
          </div>
        </div>
      )}

      {draft.mode === 'code' && (
        <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
                <Code2 className="w-5 h-5" />
                <span>{isAr ? 'محرر كود شاشة الدخول (HTML / CSS / SVG)' : 'Custom Splash Code Editor'}</span>
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {isAr
                    ? 'يُعرض الكود بأمان داخل إطار معزول يدعم HTML وCSS Keyframes وSVG والخطوط (بدون تنفيذ JavaScript).'
                    : 'Rendered safely in an isolated sandbox supporting HTML, CSS keyframes, SVG, and fonts (scripts disabled).'}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {SPLASH_CODE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!isSuperAdmin}
                  onClick={() => {
                    if (!isSuperAdmin) return;
                    setDraft((prev) => ({
                      ...prev,
                      customHtml: preset.html,
                      customBgColor: preset.bgColor,
                    }));
                  }}
                  className="px-3 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-[11px] font-bold text-[var(--text-primary)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isAr ? preset.labelAr : preset.labelEn}
                </button>
              ))}
            </div>
          </div>

          {!isSuperAdmin && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
              {isAr
                ? 'تعديل كود HTML المخصص متاح فقط للمدير الأعلى (Super Admin). يمكنك تعديل باقي إعدادات شاشة الدخول.'
                : 'Editing custom HTML is restricted to Super Admin. You can still update other splash settings.'}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Code Editor */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? 'الكود (HTML + <style> + SVG)' : 'Markup (HTML + <style> + SVG)'}
                </label>
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                  {draft.customHtml.length.toLocaleString()} / {SPLASH_CUSTOM_HTML_MAX_LEN.toLocaleString()}
                </span>
              </div>

              <textarea
                dir="ltr"
                spellCheck={false}
                readOnly={!isSuperAdmin}
                maxLength={SPLASH_CUSTOM_HTML_MAX_LEN}
                value={draft.customHtml}
                onChange={(e) => {
                  if (!isSuperAdmin) return;
                  updateDraft('customHtml', e.target.value);
                }}
                rows={16}
                className="w-full p-4 rounded-2xl bg-[#121218] text-[#E4E4EC] border border-[var(--border-strong)] font-mono text-xs leading-relaxed outline-none focus:border-[var(--brand-primary)] resize-y read-only:opacity-65"
                placeholder="<div>...</div><style>...</style>"
              />

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? 'لون خلفية الإطار' : 'Frame Background'}
                </span>
                <div className="flex items-center gap-2 p-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] w-40">
                  <input
                    type="color"
                    value={draft.customBgColor}
                    onChange={(e) => updateDraft('customBgColor', e.target.value)}
                    className="w-7 h-7 rounded-lg border-0 bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.customBgColor}
                    onChange={(e) => updateDraft('customBgColor', e.target.value)}
                    className="flex-1 min-w-0 bg-transparent text-xs font-mono font-bold text-[var(--text-primary)] outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Live Sandboxed Preview */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="relative w-full max-w-[290px] aspect-[9/16] rounded-[32px] border-[6px] border-neutral-900 shadow-lg overflow-hidden">
                <iframe
                  sandbox=""
                  srcDoc={codePreviewSrcDoc}
                  title={isAr ? 'معاينة الكود المباشرة' : 'Live code preview'}
                  className="w-full h-full border-0 pointer-events-none"
                />
                {draft.showSkipButton && (
                  <span className="absolute top-4 start-4 px-3 py-1 rounded-full bg-black/50 text-white text-[10px] font-bold backdrop-blur-xs">
                    {isAr ? 'تخطي' : 'Skip'}
                  </span>
                )}
                {draft.showProgressBar && (
                  <div className="absolute bottom-5 inset-x-10 h-1 rounded-full bg-black/25 overflow-hidden">
                    <div
                      style={{ backgroundColor: draft.progressBarColor }}
                      className="h-full w-2/3 rounded-full"
                    />
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-[11px] font-semibold text-[var(--text-muted)] inline-flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {isAr ? 'تحديث مباشر ومعزول' : 'Live sandboxed preview'}
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Full Timing & Behavior Controls */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
        <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
          <Clock className="w-5 h-5" />
          <span>{isAr ? 'التحكم الكامل في الوقت والسلوك' : 'Timing & Behavior Controls'}</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Duration */}
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                {isAr ? 'مدة عرض الشاشة' : 'Splash Duration'}
              </label>
              <span className="px-2.5 py-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-xs font-bold tabular-nums">
                {isAr
                  ? `${durationSeconds.toFixed(1)} ثانية (${draft.durationMs}ms)`
                  : `${durationSeconds.toFixed(1)}s (${draft.durationMs}ms)`}
              </span>
            </div>
            <input
              type="range"
              min={SPLASH_DURATION_MIN_MS}
              max={SPLASH_DURATION_MAX_MS}
              step={250}
              value={draft.durationMs}
              onChange={(e) => updateDraft('durationMs', Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)] cursor-pointer"
            />
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>0.5s</span>
              <div className="flex items-center gap-1.5">
                {[1000, 2000, 3000, 5000].map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => updateDraft('durationMs', ms)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer border ${
                      draft.durationMs === ms
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent'
                        : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-color)]'
                    }`}
                  >
                    {ms / 1000}s
                  </button>
                ))}
              </div>
              <span>15s</span>
            </div>
          </div>

          {/* Fade Out Duration */}
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                {isAr ? 'سرعة الاختفاء التدريجي (Fade Out)' : 'Fade-Out Transition'}
              </label>
              <span className="px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] tabular-nums">
                {draft.fadeOutMs}ms
              </span>
            </div>
            <input
              type="range"
              min={SPLASH_FADE_MIN_MS}
              max={SPLASH_FADE_MAX_MS}
              step={50}
              value={draft.fadeOutMs}
              onChange={(e) => updateDraft('fadeOutMs', Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>{isAr ? 'سريع (150ms)' : 'Fast (150ms)'}</span>
              <span>{isAr ? 'ناعم (1500ms)' : 'Slow (1500ms)'}</span>
            </div>
          </div>

          {/* Skip Button */}
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                  {isAr ? 'إظهار زر التخطي (Skip)' : 'Show Skip Button'}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isAr
                    ? 'يسمح للعميل بإغلاق شاشة الدخول فوراً.'
                    : 'Lets users dismiss the splash screen early.'}
                </p>
              </div>
              <ToggleSwitch
                checked={draft.showSkipButton}
                onToggle={() => updateDraft('showSkipButton', !draft.showSkipButton)}
                isAr={isAr}
                ariaLabel={isAr ? 'إظهار زر التخطي' : 'Show skip button'}
              />
            </div>

            {draft.showSkipButton && (
              <div className="pt-2 border-t border-[var(--border-color)] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                  <span>{isAr ? 'تأخير ظهور زر التخطي' : 'Delay Before Skip Appears'}</span>
                  <span className="tabular-nums text-[var(--text-primary)]">
                    {(draft.skipDelayMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={draft.durationMs}
                  step={250}
                  value={Math.min(draft.skipDelayMs, draft.durationMs)}
                  onChange={(e) => updateDraft('skipDelayMs', Number(e.target.value))}
                  className="w-full accent-[var(--brand-primary)] cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Progress Bar */}
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                  {isAr ? 'شريط التقدم السفلي' : 'Bottom Progress Bar'}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isAr
                    ? 'شريط يمتلئ تلقائياً بالتزامن مع مدة العرض.'
                    : 'Fills smoothly across the full splash duration.'}
                </p>
              </div>
              <ToggleSwitch
                checked={draft.showProgressBar}
                onToggle={() => updateDraft('showProgressBar', !draft.showProgressBar)}
                isAr={isAr}
                ariaLabel={isAr ? 'شريط التقدم السفلي' : 'Bottom progress bar'}
              />
            </div>

            {draft.showProgressBar && (
              <div className="pt-2 border-t border-[var(--border-color)] flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {isAr ? 'لون شريط التقدم' : 'Progress Bar Color'}
                </span>
                <div className="flex items-center gap-2 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <input
                    type="color"
                    value={draft.progressBarColor}
                    onChange={(e) => updateDraft('progressBarColor', e.target.value)}
                    className="w-7 h-7 rounded-md border-0 bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.progressBarColor}
                    onChange={(e) => updateDraft('progressBarColor', e.target.value)}
                    className="w-20 bg-transparent text-xs font-mono font-bold text-[var(--text-primary)] outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Display Frequency */}
        <div className="space-y-2.5">
          <label className="text-xs sm:text-sm font-bold text-[var(--text-primary)] block">
            {isAr ? 'معدل تكرار الظهور للعميل' : 'Display Frequency'}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {frequencies.map((freq) => {
              const active = draft.frequency === freq.id;
              return (
                <button
                  key={freq.id}
                  type="button"
                  onClick={() => updateDraft('frequency', freq.id)}
                  className={`min-h-[44px] px-4 rounded-2xl text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent shadow-xs'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isAr ? freq.labelAr : freq.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleOpenPreview}
            className="flex-1 min-h-[48px] px-5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{isAr ? 'تشغيل معاينة كاملة للشاشة' : 'Run Fullscreen Preview'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex-1 min-h-[48px] px-5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? isAr
                  ? 'جاري حفظ الإعدادات...'
                  : 'Saving Settings...'
                : isAr
                ? 'حفظ إعدادات شاشة الدخول'
                : 'Save Splash Screen Settings'}
            </span>
          </button>
        </div>
      </div>

      {/* Fullscreen Interactive Preview */}
      <AnimatePresence>
        {showLivePreview && (
          <SafqahIntroSplash
            key={`admin-splash-preview-${previewKey}`}
            previewSettings={draft}
            isPreview
            onComplete={() => setShowLivePreview(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
