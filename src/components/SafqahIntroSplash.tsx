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
export const SPLASH_DURATION_MS = 1000;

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

  const timerRef = useRef<number | null>(null);
  const skipDelayTimerRef = useRef<number | null>(null);
  const completedRef = useRef<boolean>(false);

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
    onComplete();
  }, [onComplete]);

  // Reset completion guard when previewing again
  useEffect(() => {
    completedRef.current = false;
  }, [previewSettings]);

  // Auto-dismiss timer controlled by admin durationMs
  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      finishSplash();
    }, settings.durationMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [finishSplash, settings.durationMs]);

  // Delayed skip button visibility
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
    setSkipVisible(false);
    skipDelayTimerRef.current = window.setTimeout(() => {
      setSkipVisible(true);
    }, settings.skipDelayMs);

    return () => {
      if (skipDelayTimerRef.current !== null) {
        window.clearTimeout(skipDelayTimerRef.current);
        skipDelayTimerRef.current = null;
      }
    };
  }, [isPreview, settings.showSkipButton, settings.skipDelayMs]);

  const durationSeconds = settings.durationMs / 1000;
  const fadeOutSeconds = settings.fadeOutMs / 1000;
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
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: fadeOutSeconds, ease: 'easeOut' } }}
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
                : { opacity: 0, scale: 0.35, x: 44, y: -44 }
            }
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            style={{ transformOrigin: 'top right' }}
            className="pointer-events-none absolute top-0 right-0 w-32 h-32 sm:w-44 sm:h-44 lg:w-52 lg:h-52 rounded-bl-full bg-[#FFB800]"
          />

          <motion.div
            aria-hidden="true"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.35, x: -64, y: 64 }
            }
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            style={{ transformOrigin: 'bottom left' }}
            className="pointer-events-none absolute bottom-0 left-0 w-36 h-36 sm:w-56 sm:h-56 lg:w-72 lg:h-72 rounded-tr-full bg-[#FFB800]"
          />

          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-14 sm:pb-12 order-2">
            <motion.div
              initial={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 0.55 }
              }
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                type: 'spring',
                stiffness: 300,
                damping: 15,
                mass: 0.85,
                delay: 0.18,
              }}
            >
              <motion.div
                animate={prefersReducedMotion ? undefined : { scale: [1, 1.08, 1] }}
                transition={{
                  duration: 0.45,
                  delay: 0.92,
                  times: [0, 0.5, 1],
                  ease: 'easeInOut',
                }}
              >
                <SafqahHandshakeTagIcon className="w-36 sm:w-40 h-auto" />
              </motion.div>
            </motion.div>

            <motion.div
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.5, ease: 'easeOut' }}
              className="relative mt-2 flex flex-col items-center"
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
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.82, ease: 'easeOut' }}
              style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              className="mt-2 text-xs sm:text-[13px] font-bold tracking-[0.42em] text-[var(--text-primary)] uppercase ps-[0.42em]"
            >
              {(storeConfig.brandNameEn || 'SAFQAH').trim()}
            </motion.span>

            <motion.div
              dir="rtl"
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 1.05, ease: 'easeOut' }}
              className="mt-4 flex flex-col items-center gap-2"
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
              <video
                src={resolvedMediaUrl}
                autoPlay
                muted
                loop
                playsInline
                style={
                  settings.mediaFit === 'cover'
                    ? undefined
                    : { width: `${settings.mediaWidthPercent}%` }
                }
                className={
                  settings.mediaFit === 'cover'
                    ? 'w-full h-full object-cover'
                    : settings.mediaFit === 'auto'
                    ? 'max-w-full max-h-[72dvh] w-auto h-auto object-contain'
                    : 'max-h-[70dvh] object-contain rounded-2xl'
                }
              />
            ) : (
              <motion.img
                src={resolvedMediaUrl}
                alt={mediaTitle || (isRtl ? 'شاشة الدخول' : 'Splash media')}
                data-no-dim="true"
                initial={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                style={
                  settings.mediaFit === 'cover'
                    ? undefined
                    : { width: `${settings.mediaWidthPercent}%` }
                }
                className={
                  settings.mediaFit === 'cover'
                    ? 'w-full h-full object-cover'
                    : settings.mediaFit === 'auto'
                    ? 'max-w-full max-h-[72dvh] w-auto h-auto object-contain'
                    : 'max-h-[70dvh] object-contain rounded-2xl'
                }
              />
            )
          ) : (
            <div className="w-8 h-8 rounded-full border-2 border-black/15 border-t-[#FFB800] animate-spin" />
          )}

          {(mediaTitle || mediaSubtitle) && (
            <div
              className={`z-10 text-center space-y-1.5 px-6 ${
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
            </div>
          )}
        </div>
      )}

      {/* ==================== SANDBOXED CUSTOM HTML/CSS CODE SPLASH ==================== */}
      {activeMode === 'code' && (
        <iframe
          sandbox=""
          srcDoc={customSrcDoc}
          title={isRtl ? 'معاينة كود شاشة الدخول' : 'Custom splash screen'}
          className="absolute inset-0 z-0 w-full h-full border-0 pointer-events-none"
        />
      )}

      {/* ==================== TOP BAR: SKIP / PREVIEW CONTROLS ==================== */}
      <div className="relative z-20 flex items-center justify-between px-5 pt-5 sm:px-6 sm:pt-6 order-1 pointer-events-none">
        <div>
          {skipVisible && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              onClick={finishSplash}
              className={`pointer-events-auto min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] border ${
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
      <div className="relative z-20 px-8 pb-6 sm:pb-8 flex flex-col items-center order-3 pointer-events-none">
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
              key={`progress-${settings.durationMs}-${settings.mode}`}
              initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: durationSeconds, ease: 'linear' }}
              style={{
                transformOrigin: isRtl ? 'right center' : 'left center',
                backgroundColor: progressColor,
              }}
              className="h-full w-full rounded-full"
            />
          </div>
        )}
      </div>
    </motion.div>
  );
};
