import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { DEFAULT_DARK_BRAND_LOGO_URL } from '../utils/brandTheme';

/**
 * أيقونة المصافحة مع بطاقة السعر بصيغة SVG شفافة تماماً (بدون خلفية بيضاء)
 * تحافظ على ألوان الهوية الأصلية (الأصفر والأسود)، وفي الوضع الداكن
 * تُضاف هالة خفيفة حول الحدود لتظل ملامح اليد السوداء واضحة على الخلفية الداكنة.
 */
export const SafqahHandshakeTagIcon: React.FC<{
  className?: string;
  onDark?: boolean;
}> = ({ className = '', onDark = false }) => (
  <svg
    viewBox="0 0 152 108"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`${
      onDark
        ? 'drop-shadow-[0_0_2px_rgba(255,255,255,0.65)]'
        : 'dark:drop-shadow-[0_0_2px_rgba(255,255,255,0.55)] drop-shadow-[0_4px_10px_rgba(0,0,0,0.06)]'
    } ${className}`}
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

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'header' | 'hero' | 'lg' | 'xl';
  showSubtitle?: boolean;
  onDark?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showSubtitle = false,
  onDark = false,
  className = '',
}) => {
  const { storeConfig, lang, theme } = useStore();
  const [failedLogoUrls, setFailedLogoUrls] = useState<Record<string, boolean>>({});

  const sizes = {
    sm: {
      img: 'h-11 sm:h-12 max-w-[160px]',
      icon: 'w-9',
      arText: 'text-xl leading-[0.95]',
      dash: 'w-2.5 h-[3px] -top-1 right-1',
      enText: 'text-[7px] tracking-[0.28em] mt-0.5 ps-[0.28em]',
      sub: 'text-[10px] tracking-[0.18em]',
    },
    md: {
      img: 'h-12 sm:h-14 max-w-[190px]',
      icon: 'w-10',
      arText: 'text-[22px] leading-[0.95]',
      dash: 'w-3 h-[3px] -top-1 right-1',
      enText: 'text-[8px] tracking-[0.3em] mt-0.5 ps-[0.3em]',
      sub: 'text-[11px] tracking-[0.22em]',
    },
    header: {
      img: 'h-[54px] sm:h-[60px] max-w-[210px]',
      icon: 'w-9 sm:w-10',
      arText: 'text-[20px] sm:text-[22px] leading-[0.92]',
      dash: 'w-2.5 h-[3px] -top-1 right-1',
      enText: 'text-[7.5px] sm:text-[8px] tracking-[0.34em] mt-0.5 ps-[0.34em]',
      sub: 'text-[11px] tracking-[0.22em]',
    },
    hero: {
      img: 'h-[46px] sm:h-[50px] max-w-[100px] sm:max-w-[130px]',
      icon: 'w-7',
      arText: 'text-[17px] leading-[0.9]',
      dash: 'w-2 h-[2.5px] -top-0.5 right-0.5',
      enText: 'text-[6.5px] tracking-[0.26em] mt-0.5 ps-[0.26em]',
      sub: 'text-[10px] tracking-[0.2em]',
    },
    lg: {
      img: 'h-24 sm:h-28 max-w-[260px]',
      icon: 'w-24 sm:w-28',
      arText: 'text-4xl sm:text-[40px] leading-[1.02]',
      dash: 'w-4 h-1 -top-1 right-2.5',
      enText: 'text-[11px] tracking-[0.38em] mt-1 ps-[0.38em]',
      sub: 'text-xs tracking-[0.22em]',
    },
    xl: {
      img: 'h-32 sm:h-40 max-w-[320px]',
      icon: 'w-32 sm:w-36',
      arText: 'text-[44px] sm:text-[52px] leading-[1.02]',
      dash: 'w-5 h-1.5 -top-0.5 right-3',
      enText: 'text-xs sm:text-[13px] tracking-[0.42em] mt-1.5 ps-[0.42em]',
      sub: 'text-xs sm:text-sm tracking-[0.24em]',
    },
  }[size];

  const brandEn = (storeConfig.brandNameEn ?? 'Safqah').trim() || 'Safqah';
  const brandAr = (storeConfig.brandNameAr ?? 'صفقة').trim() || 'صفقة';
  const isDarkSurface = onDark || theme === 'dark';

  const lightLogoRaw = storeConfig.logoUrl?.trim() || '';
  const darkLogoRaw = (storeConfig.darkLogoUrl ?? DEFAULT_DARK_BRAND_LOGO_URL).trim();

  const resolvedLightLogo = useResolvedAssetUrl(lightLogoRaw);
  const resolvedDarkLogo = useResolvedAssetUrl(darkLogoRaw);

  const canUseDarkLogo =
    isDarkSurface && Boolean(darkLogoRaw && resolvedDarkLogo && !failedLogoUrls[resolvedDarkLogo]);
  const canUseLightLogo =
    Boolean(lightLogoRaw && resolvedLightLogo && !failedLogoUrls[resolvedLightLogo]);

  const activeLogoRaw = canUseDarkLogo ? darkLogoRaw : canUseLightLogo ? lightLogoRaw : '';
  const activeResolvedLogo = canUseDarkLogo
    ? resolvedDarkLogo
    : canUseLightLogo
    ? resolvedLightLogo
    : '';
  const isDefaultBlackBgDarkAsset =
    canUseDarkLogo && activeLogoRaw === DEFAULT_DARK_BRAND_LOGO_URL;

  const textColorClass = onDark
    ? 'text-[#EDEDED]'
    : 'text-[var(--text-primary)]';
  const isDefaultSafqahAr = brandAr === 'صفقة';

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      {activeResolvedLogo ? (
        <div
          className={`inline-flex items-center justify-center transition-all duration-300 ${
            canUseDarkLogo
              ? ''
              : onDark
              ? 'drop-shadow-[0_0_2px_rgba(255,255,255,0.65)]'
              : 'dark:drop-shadow-[0_0_2px_rgba(255,255,255,0.55)]'
          }`}
        >
          <img
            src={activeResolvedLogo}
            alt={lang === 'ar' ? `${brandAr} | ${brandEn}` : `${brandEn} | ${brandAr}`}
            referrerPolicy="no-referrer"
            data-no-dim="true"
            onError={() =>
              setFailedLogoUrls((prev) => ({ ...prev, [activeResolvedLogo]: true }))
            }
            className={`${sizes.img} w-auto object-contain shrink-0 ${
              isDefaultBlackBgDarkAsset ? 'mix-blend-lighten rounded-lg' : ''
            }`}
          />
        </div>
      ) : (
        <div className="inline-flex flex-col items-center">
          <SafqahHandshakeTagIcon className={`${sizes.icon} h-auto`} onDark={onDark} />

          <div className="relative inline-flex items-center justify-center" dir="rtl">
            {isDefaultSafqahAr && (
              <span
                aria-hidden="true"
                className={`absolute rounded-full bg-[var(--brand-primary)] -rotate-[22deg] ${sizes.dash}`}
              />
            )}
            <span
              style={{ fontFamily: "'Cairo', 'Tajawal', system-ui, sans-serif" }}
              className={`font-black tracking-tight transition-colors duration-300 ${sizes.arText} ${textColorClass}`}
            >
              {brandAr}
            </span>
          </div>

          <span
            style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif" }}
            className={`font-extrabold uppercase transition-colors duration-300 ${sizes.enText} ${textColorClass}`}
          >
            {brandEn.toUpperCase()}
          </span>
        </div>
      )}

      {showSubtitle && (
        <span
          className={`mt-1.5 font-semibold uppercase ${sizes.sub} ${
            onDark ? 'text-white/80' : 'text-[var(--text-secondary)]'
          }`}
        >
          {lang === 'ar' ? `${brandAr} | ${brandEn}` : `${brandEn} | ${brandAr}`}
        </span>
      )}
    </div>
  );
};
