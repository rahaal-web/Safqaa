import React, { useCallback, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';

/**
 * مدة بقاء الشاشة الافتتاحية بالمللي ثانية (4 ثوانٍ = 4000).
 * يمكنك تعديل هذه القيمة بسهولة لتغيير مدة ظهور الشاشة.
 */
export const SPLASH_DURATION_MS = 4000;

interface SafqahIntroSplashProps {
  /** دالة يتم استدعاؤها عند انتهاء المدة أو عند الضغط على زر التخطي */
  onComplete: () => void;
}

/**
 * أيقونة المصافحة مع بطاقة السعر (SVG) مطابقة لهوية وشعار "صفقة"
 */
const SafqahHandshakeTagIcon: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 160 124"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* اليد اليمنى على شكل بطاقة السعر الصفراء (#FFB800) */}
    <path
      d="M72 44.5L96.5 23.5C99.5 20.9 103.5 19.6 107.4 19.9L122.2 21.1C126.1 21.4 129.2 24.5 129.5 28.4L130.7 43.2C131 47.1 129.7 51.1 127.1 54.1L97.5 88.2C94.3 91.9 88.7 92.2 85.1 88.9L66.5 71.8"
      fill="#FFB800"
      stroke="#1C1C1B"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* اليد اليسرى البيضاء المتصلة بالمصافحة */}
    <path
      d="M47.5 28.5L31.5 44.5C28.8 47.2 28.7 51.6 31.2 54.5L47.5 73.2L73.5 96.2C76.7 99 81.6 98.7 84.4 95.5C86.6 93 86.8 89.4 85 86.7L90.2 91.1C93.3 93.7 98 93.3 100.6 90.2C102.9 87.5 102.8 83.5 100.4 80.9L105.4 85.2C108.4 87.8 112.9 87.4 115.5 84.4C118.1 81.4 117.7 76.9 114.7 74.3L86.8 50.2L61.5 34.5C57.1 31.8 52.3 29.8 47.5 28.5Z"
      fill="#FFFFFF"
      stroke="#1C1C1B"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* إصبع الإبهام المتداخل من البطاقة الصفراء فوق اليد البيضاء */}
    <path
      d="M97 23.2L71.2 44.8C67.4 48 63.4 47.6 60.8 44.7C58.3 41.9 58.9 37.5 62.1 34.8L79.5 20.5"
      fill="#FFB800"
    />
    <path
      d="M101 22.8L72.8 46.2C69.1 49.3 63.7 48.9 60.5 45.3C57.6 42 58 36.9 61.5 34L81 18.2"
      stroke="#1C1C1B"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* خط التداخل في المنتصف لتوضيح قبضة المصافحة */}
    <path
      d="M72.5 46.4L97.5 26.2"
      stroke="#FFB800"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      d="M99 24.5L72.8 46.2C69.1 49.3 63.7 48.9 60.5 45.3"
      stroke="#1C1C1B"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* خطوط أصابع اليد البيضاء */}
    <path
      d="M76.5 72.5L91.5 85.8"
      stroke="#1C1C1B"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    <path
      d="M84.5 65.5L100.5 79.8"
      stroke="#1C1C1B"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    <path
      d="M92.5 58.8L109.5 73.8"
      stroke="#1C1C1B"
      strokeWidth="4.2"
      strokeLinecap="round"
    />

    {/* رؤوس الأصابع الأربعة الصفراء في أسفل اليسار */}
    <rect
      x="43"
      y="70"
      width="9.5"
      height="15.5"
      rx="4.75"
      transform="rotate(38 43 70)"
      fill="#FFB800"
      stroke="#1C1C1B"
      strokeWidth="4"
    />
    <rect
      x="50"
      y="76.5"
      width="9.5"
      height="15.5"
      rx="4.75"
      transform="rotate(38 50 76.5)"
      fill="#FFB800"
      stroke="#1C1C1B"
      strokeWidth="4"
    />
    <rect
      x="57.5"
      y="83"
      width="9.5"
      height="15.5"
      rx="4.75"
      transform="rotate(38 57.5 83)"
      fill="#FFB800"
      stroke="#1C1C1B"
      strokeWidth="4"
    />
    <rect
      x="65"
      y="89"
      width="9"
      height="14.5"
      rx="4.5"
      transform="rotate(38 65 89)"
      fill="#FFB800"
      stroke="#1C1C1B"
      strokeWidth="4"
    />

    {/* ثقب بطاقة السعر وحلقة التعليق في الركن العلوي الأيمن للأيقونة */}
    <circle
      cx="114.5"
      cy="35.5"
      r="4.5"
      fill="#FFFFFF"
      stroke="#1C1C1B"
      strokeWidth="3.8"
    />
    <ellipse
      cx="124.5"
      cy="25.5"
      rx="9.5"
      ry="5.2"
      transform="rotate(-42 124.5 25.5)"
      stroke="#1C1C1B"
      strokeWidth="3.8"
    />
  </svg>
);

export const SafqahIntroSplash: React.FC<SafqahIntroSplashProps> = ({ onComplete }) => {
  const { isRtl } = useStore();
  const prefersReducedMotion = useReducedMotion();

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
      className="fixed inset-0 z-[100] bg-[#FFF5D6] flex items-center justify-center p-2.5 sm:p-6 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isRtl ? 'الشاشة الافتتاحية لتطبيق صفقة' : 'Safqah splash screen'}
    >
      {/* الإطار الأبيض بحواف مستديرة مطابق للتصميم */}
      <div className="relative w-full h-full max-w-[440px] sm:max-h-[860px] bg-white rounded-[30px] sm:rounded-[38px] shadow-[0_24px_70px_rgba(18,18,17,0.12)] overflow-hidden flex flex-col justify-between">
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
          className="pointer-events-none absolute top-0 right-0 w-36 h-36 sm:w-44 sm:h-44 rounded-bl-full bg-[#FFB800]"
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
          className="pointer-events-none absolute bottom-0 left-0 w-60 h-60 sm:w-72 sm:h-72 rounded-tr-full bg-[#FFB800]"
        />

        {/* الشريط العلوي: زر "تخطي" */}
        <div className="relative z-20 flex items-center justify-start px-5 pt-5 sm:px-6 sm:pt-6">
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[44px] px-4 rounded-full bg-neutral-100/90 hover:bg-neutral-200/80 text-[#1C1C1B] text-xs sm:text-sm font-bold transition-colors cursor-pointer active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1C1B]"
          >
            {isRtl ? 'تخطي' : 'Skip'}
          </button>
        </div>

        {/* المنتصف: أيقونة المصافحة + اسم "صفقة" + "SAFQAH" */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-8">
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
              <SafqahHandshakeTagIcon className="w-32 h-24 sm:w-36 sm:h-28 drop-shadow-[0_6px_14px_rgba(0,0,0,0.06)]" />
            </motion.div>
          </motion.div>

          {/* 3. كلمة "صفقة" بالعربي بخط Cairo عريض مع علامة الفتحة الصفراء المميزة، تطلع من تحت لفوق */}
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
                style={{ fontFamily: "'Cairo', system-ui, sans-serif" }}
                className="text-[48px] sm:text-[56px] font-black leading-[1.05] tracking-tight text-[#1C1C1B]"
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
            className="mt-2 text-xs sm:text-[13px] font-bold tracking-[0.42em] text-[#1C1C1B] uppercase ps-[0.42em]"
          >
            SAFQAH
          </motion.span>
        </div>

        {/* 4. شريط تقدم أصفر رفيع في أسفل الشاشة يمتلي على مدار الـ 4 ثواني */}
        <div className="relative z-20 px-8 pb-6 sm:pb-8 flex flex-col items-center">
          <div
            className="w-full max-w-[220px] h-1 rounded-full bg-neutral-200/70 overflow-hidden"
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
      </div>
    </motion.div>
  );
};
