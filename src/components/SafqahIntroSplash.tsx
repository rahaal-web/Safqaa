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
    viewBox="0 0 152 108"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* الطبقة الخلفية: اليد اليسرى البيضاء مع المعصم والأصابع الأربعة */}
    <path
      d="M50 20L25 46C23.2 47.9 23.4 50.9 25.4 52.6L36.5 62.5L65 90.5L71.5 96C74.2 98.4 78.4 98.1 80.7 95.3C82.7 93 82.6 89.6 80.7 87.3L84.8 90.8C87.6 93.2 91.8 92.9 94.1 90.1C96.2 87.6 96 84 93.8 81.7L97.5 84.8C100.2 87.1 104.3 86.7 106.5 83.9C108.5 81.3 108.2 77.6 105.8 75.3L108.2 77.3C110.9 79.5 114.9 79 117 76.2C119 73.5 118.5 69.7 116 67.5L105 57.5L78 24C74.5 22.8 68.5 23.8 63.5 25.5C58.8 27 55 24.5 50 20Z"
      fill="#FFFFFF"
      stroke="#181817"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* خطوط الفصل بين أصابع اليد البيضاء */}
    <path
      d="M72 78.5L81.5 87.5"
      stroke="#181817"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    <path
      d="M79 69.5L94 82.5"
      stroke="#181817"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    <path
      d="M87 60.5L105.5 76"
      stroke="#181817"
      strokeWidth="4.2"
      strokeLinecap="round"
    />

    {/* الطبقة الوسطى (كاملة وواضحة): اليد اليمنى الصفراء على شكل بطاقة السعر */}
    <path
      d="M88 12H106C114.5 12 121 18.5 121 27V42.5C121 46.5 119.4 50.3 116.5 53.1L105.5 63.5L79.5 37.5C73.5 47 61 51.5 53.5 45.2C49.5 41.8 50.4 36.2 55 32.3L79.5 15.2C82 13.1 84.9 12 88 12Z"
      fill="#FFB800"
      stroke="#181817"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* لمسة ظل وإضاءة ناعمة داخل البطاقة الصفراء لإبراز الشكل */}
    <path
      d="M87 16.5H105.5C110.5 16.5 114.5 19.5 116 24"
      stroke="#FFD54F"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M116.5 42C116.5 45.2 115.2 48.2 112.9 50.4L105 58"
      stroke="#F59E0B"
      strokeWidth="3"
      strokeLinecap="round"
    />

    {/* ثقب البطاقة وحلقة التعليق في الركن العلوي الأيمن */}
    <circle
      cx="107.5"
      cy="25"
      r="4.8"
      fill="#FFFFFF"
      stroke="#181817"
      strokeWidth="3.8"
    />
    <ellipse
      cx="119"
      cy="14.5"
      rx="10"
      ry="4.6"
      transform="rotate(-42 119 14.5)"
      stroke="#181817"
      strokeWidth="3.8"
    />

    {/* الطبقة الأمامية: رؤوس الأصابع الأربعة الصفراء في أسفل اليسار */}
    <rect
      x="39"
      y="56.5"
      width="9.5"
      height="15.5"
      rx="4.75"
      transform="rotate(42 39 56.5)"
      fill="#FFB800"
      stroke="#181817"
      strokeWidth="4"
    />
    <rect
      x="46"
      y="63.5"
      width="9.5"
      height="15.5"
      rx="4.75"
      transform="rotate(42 46 63.5)"
      fill="#FFB800"
      stroke="#181817"
      strokeWidth="4"
    />
    <rect
      x="53"
      y="70.5"
      width="9.5"
      height="15.5"
      rx="4.75"
      transform="rotate(42 53 70.5)"
      fill="#FFB800"
      stroke="#181817"
      strokeWidth="4"
    />
    <rect
      x="60"
      y="77"
      width="9"
      height="14.5"
      rx="4.5"
      transform="rotate(42 60 77)"
      fill="#FFB800"
      stroke="#181817"
      strokeWidth="4"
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
              <SafqahHandshakeTagIcon className="w-36 sm:w-40 h-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.06)]" />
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
