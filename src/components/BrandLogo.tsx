import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showSubtitle = false,
  className = '',
}) => {
  const { storeConfig, lang } = useStore();
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const sizes = {
    sm: { text: 'text-xl', wing: 'w-6 h-4', img: 'h-7 max-w-[120px]', sub: 'text-[9px] tracking-[0.28em]' },
    md: { text: 'text-2xl', wing: 'w-7 h-5', img: 'h-9 max-w-[150px]', sub: 'text-[10px] tracking-[0.34em]' },
    lg: { text: 'text-4xl sm:text-5xl', wing: 'w-11 h-7', img: 'h-14 max-w-[220px]', sub: 'text-xs sm:text-sm tracking-[0.38em]' },
  }[size];

  const brandEn = storeConfig.brandNameEn?.trim() || 'Safqa';
  const brandAr = storeConfig.brandNameAr?.trim() || 'صفقة';
  const customLogo = useResolvedAssetUrl(storeConfig.logoUrl);

  useEffect(() => {
    setLogoImgFailed(false);
  }, [customLogo]);

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {customLogo && !logoImgFailed ? (
          <img
            src={customLogo}
            alt={lang === 'ar' ? brandAr : brandEn}
            referrerPolicy="no-referrer"
            onError={() => setLogoImgFailed(true)}
            className={`${sizes.img} object-contain shrink-0`}
          />
        ) : null}

        <span
          className={`font-display font-extrabold tracking-tight text-[#111114] leading-none ${sizes.text}`}
        >
          {lang === 'ar' ? (
            <>
              <span className="text-[#111114]">{brandAr}</span>{' '}
              <span className="italic font-bold text-[#DF1B33] text-[0.76em]">{brandEn}</span>
            </>
          ) : (
            <>
              <span className="italic">{brandEn}</span>{' '}
              <span className="font-bold text-[#DF1B33] text-[0.76em]">{brandAr}</span>
            </>
          )}
        </span>

        {!customLogo || logoImgFailed ? (
          <svg
            viewBox="0 0 36 24"
            fill="none"
            aria-hidden="true"
            className={`${sizes.wing} -ml-0.5 -mt-1 shrink-0`}
          >
            <path
              d="M4 18L19 5L14 11L29 3L21 12L33 8L19 19L23 14L9 21L13 15L4 18Z"
              fill="#DF1B33"
            />
          </svg>
        ) : null}
      </div>

      {showSubtitle && (
        <span className={`mt-1.5 font-semibold text-[#111114] uppercase ${sizes.sub}`}>
          {lang === 'ar' ? 'أحذية رياضية · SNEAKERS' : 'SNEAKERS · صفقة'}
        </span>
      )}
    </div>
  );
};
