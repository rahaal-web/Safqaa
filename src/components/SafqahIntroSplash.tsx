import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { SplashSettingsConfig } from '../types/store';
import {
  buildSandboxedSplashSrcDoc,
  inferSplashMediaType,
  normalizeSplashSettings,
  sanitizeSplashMediaUrl,
} from '../utils/splashSettings';
import { SafqahHandshakeTagIcon } from './BrandLogo';

/**
 * Default fallback duration (ms). Controlled live from Admin Dashboard -> Splash Screen.
 */
export const SPLASH_DURATION_MS = 3000;

const SILKY_EASE = [0.22, 1, 0.36, 1] as const;

interface SafqahIntroSplashProps {
  /** Called when the configured duration completes or the user clicks Skip */
  onComplete: () => void;
  /** Optional draft settings for live preview inside the Admin Dashboard */
  previewSettings?: SplashSettingsConfig;
  /** When true, always provides a close button even if showSkipButton is off */
  isPreview?: boolean;
}

export const SafqahIntroSplash: React.FC<SafqahIntroSplashProps> = ({
  onComplete,
  previewSettings,
  isPreview = false,
}) => {
  const { isRtl, storeConfig, theme } = useStore();
  const prefersReducedMotion = useReducedMotion();

  const settings = useMemo(
    () => normalizeSplashSettings(previewSettings ?? storeConfig.splashSettings),
    [previewSettings, storeConfig.splashSettings]
  );

  const safeMediaUrl = useMemo(
    () => sanitizeSplashMediaUrl(settings.mediaUrl),
    [settings.mediaUrl]
  );
  const resolvedMediaUrl = useResolvedAssetUrl(safeMediaUrl);
  const effectiveMediaType = inferSplashMediaType(safeMediaUrl, settings.mediaType);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const startedAtRef = useRef<number>(Date.now());
  const timerRef = useRef<number | null>(null);
  const skipDelayTimerRef = useRef<number | null>(null);
  const completedRef = useRef<boolean>(false);

  const [codeReady, setCodeReady] = useState(false);
  const [skipVisible, setSkipVisible] = useState<boolean>(() => {
    if (isPreview && !settings.showSkipButton) return true;
    return settings.showSkipButton && settings.skipDelayMs <= 0;
  });

  const finishSplash = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (skipDelayTimerRef.current !== null) {
      window.clearTimeout(skipDelayTimerRef.current);
      skipDelayTimerRef.current = null;
    }
    onCompleteRef.current();
  }, []);

  // Reset timers only when admin launches a fresh preview snapshot
  useEffect(() => {
    if (!previewSettings) return;
    completedRef.current = false;
    startedAtRef.current = Date.now();
    setCodeReady(false);
  }, [previewSettings]);

  // Keep total splash visible time (including fade-out) accurate to durationMs
  const effectiveFadeOutMs = Math.min(
    settings.fadeOutMs,
    Math.round(settings.durationMs * 0.35)
  );
  const holdDurationMs = Math.max(200, settings.durationMs - effectiveFadeOutMs);
  const holdDurationSeconds = holdDurationMs / 1000;
  const durationSeconds = settings.durationMs / 1000;
  const fadeOutSeconds = effectiveFadeOutMs / 1000;

  // Auto-dismiss timer anchored to startedAtRef so parent re-renders never reset it
  useEffect(() => {
    if (completedRef.current) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    const elapsed = Date.now() - startedAtRef.current;
    const remaining = Math.max(0, holdDurationMs - elapsed);
    timerRef.current = window.setTimeout(() => {
      finishSplash();
    }, remaining);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [finishSplash, holdDurationMs]);

  // Delayed skip button anchored to startedAtRef so it always appears at exact skipDelayMs
  useEffect(() => {
    if (skipDelayTimerRef.current !== null) {
      window.clearTimeout(skipDelayTimerRef.current);
      skipDelayTimerRef.current = null;
    }
    if (!settings.showSkipButton) {
      setSkipVisible(isPreview);
      return;
    }
    if (settings.skipDelayMs <= 0) {
      setSkipVisible(true);
      return;
    }
    const elapsed = Date.now() - startedAtRef.current;
    const remaining = settings.skipDelayMs - elapsed;
    if (remaining <= 0) {
      setSkipVisible(true);
      return;
    }
    setSkipVisible(false);
    skipDelayTimerRef.current = window.setTimeout(() => {
      setSkipVisible(true);
    }, remaining);

    return () => {
      if (skipDelayTimerRef.current !== null) {
        window.clearTimeout(skipDelayTimerRef.current);
        skipDelayTimerRef.current = null;
      }
    };
  }, [isPreview, settings.showSkipButton, settings.skipDelayMs]);

  // Smooth fade-in safety timer for sandboxed custom HTML/CSS iframe
  useEffect(() => {
    if (settings.mode !== 'code') return;
    const id = window.setTimeout(() => setCodeReady(true), 180);
    return () => window.clearTimeout(id);
  }, [settings.mode, settings.customHtml]);

  const progressColor = settings.progressBarColor || '#FFB800';

  const mediaTitle = isRtl ? settings.mediaTitleAr : settings.mediaTitleEn;
  const mediaSubtitle = isRtl ? settings.mediaSubtitleAr : settings.mediaSubtitleEn;

  const isDark = theme === 'dark';
  const imageBgColor = isDark ? settings.mediaBgDarkColor : settings.mediaBgColor;

  const customSrcDoc = useMemo(() => {
    if (settings.mode !== 'code') return '';
    return buildSandboxedSplashSrcDoc(settings.customHtml, {
      bgColor: settings.customBgColor,
      dir: isRtl ? 'rtl' : 'ltr',
    });
  }, [isRtl, settings.customBgColor, settings.customHtml, settings.mode]);

  const activeMode =
    settings.mode === 'image' && safeMediaUrl
      ? 'image'
      : settings.mode === 'code' && settings.customHtml.trim()
      ? 'code'
      : 'default';

  const containerStyle =
    activeMode === 'image'
      ? { backgroundColor: imageBgColor }
      : activeMode === 'code'
      ? { backgroundColor: settings.customBgColor }
      : undefined;

  return (
    <motion.div
      key="safqah-intro-splash-overlay"
      dir={isRtl ? 'rtl' : 'ltr'}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.28, ease: SILKY_EASE } }}
      exit={{ opacity: 0, transition: { duration: fadeOutSeconds, ease: SILKY_EASE } }}
      style={containerStyle}
      className={`fixed inset-0 z-[100] w-full h-full overflow-hidden flex flex-col justify-between select-none transition-colors duration-300 ${
        activeMode === 'default'
          ? 'bg-[var(--bg-primary)] text-[var(--text-primary)]'
          : 'text-white'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={isRtl ? 'الشاشة الافتتاحية لتطبيق صفقة' : 'Safqah splash screen'}
    >
      {/* ==================== DEFAULT BUILT-IN SPLASH ==================== */}
      {activeMode === 'default' && (
        <>
          <motion.div
            aria-hidden="true"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.72, x: 24, y: -24 }
            }
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            transition={{ duration: 0.75, ease: SILKY_EASE }}
            style={{ transformOrigin: 'top right' }}
            className="pointer-events-none will-change-transform absolute top-0 right-0 w-32 h-32 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-bl-full bg-[#FFB800]"
          />

          <motion.div
            aria-hidden="true"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.72, x: -28, y: 28 }
            }
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            transition={{ duration: 0.75, ease: SILKY_EASE }}
            style={{ transformOrigin: 'bottom left' }}
            className="pointer-events-none will-change-transform absolute bottom-0 left-0 w-36 h-36 sm:w-56 sm:h-56 lg:w-72 lg:h-72 rounded-tr-full bg-[#FFB800]"
          />

          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-14 sm:pb-12 order-2">
            <motion.div
              initial={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.86, y: 12 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.06, ease: SILKY_EASE }}
              className="will-change-transform"
            >
              <SafqahHandshakeTagIcon className="w-36 sm:w-40 h-auto" />
            </motion.div>

            <motion.div
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.58, delay: 0.16, ease: SILKY_EASE }}
              className="relative mt-2 flex flex-col items-center will-change-transform"
            >
              <div className="relative inline-flex items-center justify-center" dir="rtl">
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 right-3 w-5 h-1.5 rounded-full bg-[#FFB800] -rotate-[22deg]"
                />
                <span
                  style={{ fontFamily: "'Cairo', 'Tajawal', system-ui, sans-serif" }}
                  className="text-[48px] sm:text-[56px] font-black leading-[1.05] tracking-tight text-[var(--text-primary)]"
                >
                  {(storeConfig.brandNameAr || 'صفقة').trim()}
                </span>
              </div>
            </motion.div>

            <motion.span
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.54, delay: 0.26, ease: SILKY_EASE }}
              style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              className="mt-2 text-xs sm:text-[13px] font-bold tracking-[0.42em] text-[var(--text-primary)] uppercase ps-[0.42em] will-change-transform"
            >
              {(storeConfig.brandNameEn || 'SAFQAH').trim()}
            </motion.span>

            <motion.div
              dir="rtl"
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.54, delay: 0.36, ease: SILKY_EASE }}
              className="mt-4 flex flex-col items-center gap-2 will-change-transform"
            >
              <p
                style={{ fontFamily: "'Tajawal', 'Cairo', system-ui, sans-serif" }}
                className="text-[17px] sm:text-xl font-extrabold text-[var(--text-primary)] tracking-normal drop-shadow-xs"
              >
                {isRtl ? 'تشتري وانت كسبان' : 'Shop Smart, Save More'}
              </p>
              <span
                aria-hidden="true"
                className="w-12 h-[3px] rounded-full bg-[#FFB800]"
              />
            </motion.div>
          </div>
        </>
      )}

      {/* ==================== ANIMATED IMAGE / VIDEO SPLASH ==================== */}
      {activeMode === 'image' && (
        <div
          className={`absolute inset-0 z-0 flex flex-col items-center justify-center ${
            settings.mediaFit === 'cover' ? '' : 'px-6 py-16'
          }`}
        >
          {resolvedMediaUrl ? (
            effectiveMediaType === 'video' ? (
              <motion.video
                src={resolvedMediaUrl}
                autoPlay
                muted
                loop
                playsInline
                initial={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.97 }
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, ease: SILKY_EASE }}
                style={
                  settings.mediaFit === 'cover'
                    ? undefined
                    : { width: `${settings.mediaWidthPercent}%` }
                }
                className={`will-change-transform ${
                  settings.mediaFit === 'cover'
                    ? 'w-full h-full object-cover'
                    : settings.mediaFit === 'auto'
                    ? 'max-w-full max-h-[72dvh] w-auto h-auto object-contain'
                    : 'max-h-[70dvh] object-contain rounded-2xl'
                }`}
              />
            ) : (
              <motion.img
                src={resolvedMediaUrl}
                alt={mediaTitle || (isRtl ? 'شاشة الدخول' : 'Splash media')}
                data-no-dim="true"
                initial={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.97 }
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, ease: SILKY_EASE }}
                style={
                  settings.mediaFit === 'cover'
                    ? undefined
                    : { width: `${settings.mediaWidthPercent}%` }
                }
                className={`will-change-transform ${
                  settings.mediaFit === 'cover'
                    ? 'w-full h-full object-cover'
                    : settings.mediaFit === 'auto'
                    ? 'max-w-full max-h-[72dvh] w-auto h-auto object-contain'
                    : 'max-h-[70dvh] object-contain rounded-2xl'
                }`}
              />
            )
          ) : (
            <div className="w-8 h-8 rounded-full border-2 border-black/15 border-t-[#FFB800] animate-spin" />
          )}

          {(mediaTitle || mediaSubtitle) && (
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.14, ease: SILKY_EASE }}
              className={`z-10 text-center space-y-1.5 px-6 will-change-transform ${
                settings.mediaFit === 'cover'
                  ? 'absolute inset-x-0 bottom-20 drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)] text-white'
                  : 'mt-5 text-[var(--text-primary)]'
              }`}
            >
              {mediaTitle && (
                <p
                  className="font-display text-2xl sm:text-3xl font-black leading-tight"
                  style={
                    settings.mediaFit === 'cover'
                      ? undefined
                      : { color: isDark ? '#F5F5F7' : '#121211' }
                  }
                >
                  {mediaTitle}
                </p>
              )}
              {mediaSubtitle && (
                <p
                  className="text-sm sm:text-base font-semibold opacity-80 max-w-md mx-auto"
                  style={
                    settings.mediaFit === 'cover'
                      ? undefined
                      : { color: isDark ? '#C4C4CC' : '#52525B' }
                  }
                >
                  {mediaSubtitle}
                </p>
              )}
            </motion.div>
          )}
        </div>
      )}

      {/* ==================== SANDBOXED CUSTOM HTML/CSS CODE SPLASH ==================== */}
      {activeMode === 'code' && (
        <motion.iframe
          sandbox=""
          srcDoc={customSrcDoc}
          title={isRtl ? 'معاينة كود شاشة الدخول' : 'Custom splash screen'}
          onLoad={() => setCodeReady(true)}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.99 }}
          animate={{ opacity: codeReady ? 1 : 0, scale: codeReady ? 1 : 0.99 }}
          transition={{ duration: 0.45, ease: SILKY_EASE }}
          className="absolute inset-0 z-0 w-full h-full border-0 pointer-events-none will-change-transform"
        />
      )}

      {/* ==================== TOP BAR: SKIP / PREVIEW CONTROLS ==================== */}
      <div className="relative z-20 flex items-center justify-between px-5 pt-5 sm:px-6 sm:pt-6 order-1 pointer-events-none">
        <div>
          {skipVisible && (
            <motion.button
              type="button"
              initial={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.96 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, ease: SILKY_EASE }}
              onClick={finishSplash}
              className={`pointer-events-auto min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] border will-change-transform ${
                activeMode === 'default'
                  ? 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border-[var(--border-color)]'
                  : 'bg-black/45 hover:bg-black/65 text-white border-white/20 backdrop-blur-md'
              }`}
            >
              {isPreview && !settings.showSkipButton
                ? isRtl
                  ? 'إغلاق المعاينة'
                  : 'Close Preview'
                : isRtl
                ? 'تخطي'
                : 'Skip'}
            </motion.button>
          )}
        </div>

        {isPreview && (
          <span className="px-3 py-1 rounded-full bg-black/65 text-white text-[11px] font-bold backdrop-blur-md border border-white/15">
            {isRtl
              ? `معاينة · ${durationSeconds.toFixed(1)} ثانية`
              : `Preview · ${durationSeconds.toFixed(1)}s`}
          </span>
        )}
      </div>

      {/* ==================== BOTTOM PROGRESS BAR ==================== */}
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.1, ease: SILKY_EASE }}
        className="relative z-20 px-8 pb-6 sm:pb-8 flex flex-col items-center order-3 pointer-events-none"
      >
        {settings.showProgressBar && (
          <div
            className={`w-full max-w-[220px] h-1 rounded-full overflow-hidden ${
              activeMode === 'default'
                ? 'bg-neutral-200/75 dark:bg-white/15'
                : 'bg-black/25 backdrop-blur-xs'
            }`}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={isRtl ? 'جارٍ تحميل التطبيق' : 'Loading application'}
          >
            <motion.div
              key="splash-progress-fill"
              initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: holdDurationSeconds, ease: 'linear' }}
              style={{
                transformOrigin: isRtl ? 'right center' : 'left center',
                backgroundColor: progressColor,
              }}
              className="h-full w-full rounded-full will-change-transform"
            />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
