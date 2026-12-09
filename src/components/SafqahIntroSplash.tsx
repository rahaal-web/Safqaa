import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { DEFAULT_DARK_BRAND_LOGO_URL } from '../utils/brandTheme';
import { SafqahHandshakeTagIcon } from './BrandLogo';

/**
 * مدة بقاء الشاشة الافتتاحية بالمللي ثانية (4 ثوانٍ = 4000).
 * يمكنك تعديل هذه القيمة بسهولة لتغيير مدة ظهور الشاشة.
 */
export const SPLASH_DURATION_MS = 4000;

interface SafqahIntroSplashProps {
  /** دالة يتم استدعاؤها عند انتهاء المدة أو عند الضغط على زر التخطي */
  onComplete: () => void;
}

export const SafqahIntroSplash: React.FC<SafqahIntroSplashProps> = ({ onComplete }) => {
  const { isRtl, theme, storeConfig } = useStore();
  const prefersReducedMotion = useReducedMotion();
  const [darkLogoFailed, setDarkLogoFailed] = useState(false);

  const darkLogoRaw = (storeConfig.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL).trim();
  const resolvedDarkLogo = useResolvedAssetUrl(darkLogoRaw);
  const showDarkImageLogo =
    theme === 'dark' && Boolean(darkLogoRaw && resolvedDarkLogo && !darkLogoFailed);

  useEffect(() => {
    setDarkLogoFailed(false);
  }, [resolvedDarkLogo]);

  // مراجع للتحكم في مؤقت الـ 4 ثوانٍ ومنع التنفيذ المكرر عند التخطي
  const timerRef = useRef<number | null>(null);
  const completedRef = useRef<boolean>(false);

  // إنهاء الشاشة الافتتاحية بأمان (مرة واحدة فقط) مع إلغاء المؤقت
  const finishSplash = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onComplete();
  }, [onComplete]);

  // تشغيل مؤقت العرض التلقائي (4000 مللي ثانية افتراضياً) وتنظيفه عند إغلاق المكون
  useEffect(() => {
    timerRef.current = window.setTimeout(() => {
      finishSplash();
    }, SPLASH_DURATION_MS);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [finishSplash]);

  // زر التخطي الفوري
  const handleSkip = () => {
    finishSplash();
  };

  const durationSeconds = SPLASH_DURATION_MS / 1000;

  return (
    <motion.div
      key="safqah-intro-splash-overlay"
      dir={isRtl ? 'rtl' : 'ltr'}
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
      className="fixed inset-0 z-[100] w-full h-full bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden flex flex-col justify-between select-none transition-colors duration-300"
      role="dialog"
      aria-modal="true"
      aria-label={isRtl ? 'الشاشة الافتتاحية لتطبيق صفقة' : 'Safqah splash screen'}
    >
      {/* 1. ربع الدائرة الصفراء الكبيرة (#FFB800) في الركن العلوي الأيمن */}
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
        className="pointer-events-none absolute top-0 right-0 w-36 h-36 sm:w-48 sm:h-48 lg:w-56 lg:h-56 rounded-bl-full bg-[#FFB800]"
      />

      {/* 1. الدائرة الصفراء الكبيرة (#FFB800) في الركن السفلي الأيسر */}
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
        className="pointer-events-none absolute bottom-0 left-0 w-60 h-60 sm:w-80 sm:h-80 lg:w-96 lg:h-96 rounded-tr-full bg-[#FFB800]"
      />

      {/* الشريط العلوي: زر "تخطي" */}
      <div className="relative z-20 flex items-center justify-start px-5 pt-5 sm:px-6 sm:pt-6">
        <button
          type="button"
          onClick={handleSkip}
          className="min-h-[44px] px-4 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] text-xs sm:text-sm font-bold transition-colors cursor-pointer active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
        >
          {isRtl ? 'تخطي' : 'Skip'}
        </button>
      </div>

      {/* المنتصف: أيقونة المصافحة + اسم "صفقة" + "SAFQAH" (أو شعار الوضع الداكن) */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-8">
        {showDarkImageLogo ? (
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.65 }
            }
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              type: 'spring',
              stiffness: 280,
              damping: 16,
              mass: 0.85,
              delay: 0.15,
            }}
          >
            <motion.div
              animate={prefersReducedMotion ? undefined : { scale: [1, 1.05, 1] }}
              transition={{
                duration: 0.45,
                delay: 0.9,
                times: [0, 0.5, 1],
                ease: 'easeInOut',
              }}
            >
              <img
                src={resolvedDarkLogo}
                alt={isRtl ? 'صفقة | Safqah' : 'Safqah | صفقة'}
                referrerPolicy="no-referrer"
                data-no-dim="true"
                onError={() => setDarkLogoFailed(true)}
                className={`w-56 sm:w-68 max-w-[78vw] h-auto object-contain ${
                  darkLogoRaw === DEFAULT_DARK_BRAND_LOGO_URL ? 'mix-blend-lighten rounded-2xl' : ''
                }`}
              />
            </motion.div>
          </motion.div>
        ) : (
          <>
            {/* 2. أيقونة المصافحة مع تاج السعر: ظهور تدريجي + نطّة spring + نبضة واحدة خفيفة */}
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

            {/* 3. كلمة "صفقة" بالعربي بخط Cairo / Tajawal عريض مع علامة الفتحة الصفراء المميزة، تطلع من تحت لفوق */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.5, ease: 'easeOut' }}
              className="relative mt-2 flex flex-col items-center"
            >
              <div className="relative inline-flex items-center justify-center" dir="rtl">
                {/* الشرطة الصفراء المائلة فوق حرف الصاد كما في التصميم */}
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 right-3 w-5 h-1.5 rounded-full bg-[#FFB800] -rotate-[22deg]"
                />
                <span
                  style={{ fontFamily: "'Cairo', 'Tajawal', system-ui, sans-serif" }}
                  className="text-[48px] sm:text-[56px] font-black leading-[1.05] tracking-tight text-[var(--text-primary)]"
                >
                  صفقة
                </span>
              </div>
            </motion.div>

            {/* 3. كلمة "SAFQAH" بحروف صغيرة متباعدة بتأخير بسيط (ظهور متتابع) */}
            <motion.span
              initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.82, ease: 'easeOut' }}
              style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif" }}
              className="mt-2 text-xs sm:text-[13px] font-bold tracking-[0.42em] text-[var(--text-primary)] uppercase ps-[0.42em]"
            >
              SAFQAH
            </motion.span>
          </>
        )}
      </div>

      {/* 4. شريط تقدم أصفر رفيع في أسفل الشاشة يمتلي على مدار الـ 4 ثواني */}
      <div className="relative z-20 px-8 pb-6 sm:pb-8 flex flex-col items-center">
        <div
          className="w-full max-w-[220px] h-1 rounded-full bg-neutral-200/75 dark:bg-white/15 overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={isRtl ? 'جارٍ تحميل التطبيق' : 'Loading application'}
        >
          <motion.div
            initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: durationSeconds, ease: 'linear' }}
            style={{ transformOrigin: isRtl ? 'right center' : 'left center' }}
            className="h-full w-full rounded-full bg-[#FFB800]"
          />
        </div>
      </div>
    </motion.div>
  );
};
