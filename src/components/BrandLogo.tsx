import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { DEFAULT_BRAND_LOGO_URL } from '../utils/brandTheme';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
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
  const { storeConfig, lang } = useStore();
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const sizes = {
    sm: {
      img: 'h-9 sm:h-10 max-w-[140px]',
      fallback: 'text-xl',
      sub: 'text-[10px] tracking-[0.18em]',
    },
    md: {
      img: 'h-11 sm:h-12 max-w-[170px]',
      fallback: 'text-2xl',
      sub: 'text-[11px] tracking-[0.22em]',
    },
    lg: {
      img: 'h-24 sm:h-28 max-w-[260px]',
      fallback: 'text-4xl',
      sub: 'text-xs tracking-[0.22em]',
    },
    xl: {
      img: 'h-32 sm:h-40 max-w-[320px]',
      fallback: 'text-4xl sm:text-5xl',
      sub: 'text-xs sm:text-sm tracking-[0.24em]',
    },
  }[size];

  const brandEn = storeConfig.brandNameEn?.trim() || 'Safqah';
  const brandAr = storeConfig.brandNameAr?.trim() || 'صفقة';
  const rawLogo = storeConfig.logoUrl?.trim() || DEFAULT_BRAND_LOGO_URL;
  const resolvedLogo = useResolvedAssetUrl(rawLogo);

  useEffect(() => {
    setLogoImgFailed(false);
  }, [resolvedLogo]);

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      {resolvedLogo && !logoImgFailed ? (
        <img
          src={resolvedLogo}
          alt={lang === 'ar' ? `${brandAr} | ${brandEn}` : `${brandEn} | ${brandAr}`}
          referrerPolicy="no-referrer"
          onError={() => setLogoImgFailed(true)}
          className={`${sizes.img} w-auto object-contain shrink-0`}
        />
      ) : (
        <span
          className={`font-display font-extrabold tracking-tight leading-none ${sizes.fallback} ${
            onDark ? 'text-white' : 'text-[var(--brand-ink)]'
          }`}
        >
          {brandAr} <span className="text-[var(--brand-primary)]">|</span> {brandEn}
        </span>
      )}

      {showSubtitle && (
        <span
          className={`mt-1.5 font-semibold uppercase ${sizes.sub} ${
            onDark ? 'text-white/80' : 'text-neutral-600'
          }`}
        >
          {lang === 'ar' ? `${brandAr} | ${brandEn}` : `${brandEn} | ${brandAr}`}
        </span>
      )}
    </div>
  );
};
