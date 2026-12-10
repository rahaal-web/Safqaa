import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpLeft, ArrowUpRight, ImagePlus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Banner } from '../types/store';
import { useBannerCutoutUrl } from '../utils/bannerImage';
import { SneakerImage } from './SneakerImage';

interface OfferBannerCarouselProps {
  categoryId?: string;
  previewBanners?: Banner[];
  forceViewport?: 'mobile' | 'desktop';
  className?: string;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isBannerWithinSchedule(banner: Banner, todayIso: string): boolean {
  const start = (banner.startDate || '').trim();
  const end = (banner.endDate || '').trim();
  if (start && todayIso < start) return false;
  if (end && todayIso > end) return false;
  return true;
}

function isDarkHex(hex: string): boolean {
  const clean = (hex || '').replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (normalized.length !== 6) return false;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.48;
}

function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return '#';
}

const BannerSlideCard: React.FC<{
  banner: Banner;
  isRtl: boolean;
  forceViewport?: 'mobile' | 'desktop';
  isInteractiveDisabled?: boolean;
  onCtaClick: (banner: Banner) => void;
}> = ({ banner, isRtl, forceViewport, isInteractiveDisabled, onCtaClick }) => {
  const bannerType = banner.bannerType === 'full_image' ? 'full_image' : 'designed';
  const showText = banner.showText !== false;
  const showCta = banner.showCta !== false;

  const resolvedCutout = useBannerCutoutUrl(
    bannerType === 'designed' ? banner.imageUrl : undefined
  );
  const resolvedFullImage = useResolvedAssetUrl(
    bannerType === 'full_image' ? banner.fullImageUrl || banner.imageUrl : undefined
  );

  const badgeText = isRtl ? banner.badgeAr?.trim() : banner.badgeEn?.trim();
  const titleText =
    (isRtl ? banner.titleAr : banner.titleEn) || banner.titleAr || banner.titleEn;
  const subtitleText =
    (isRtl ? banner.subtitleAr : banner.subtitleEn) ||
    banner.subtitleAr ||
    banner.subtitleEn;
  const ctaText =
    (isRtl ? banner.ctaAr : banner.ctaEn) || (isRtl ? 'تسوق الآن' : 'Shop Now');
  const bgColor = banner.bgColor || '#FEB401';
  const textColor = banner.textColor || (bannerType === 'full_image' ? '#FFFFFF' : '#121211');
  const darkSurface = bannerType === 'full_image' ? !isDarkHex(textColor) : isDarkHex(bgColor);
  const isLightWhite =
    bannerType === 'designed' &&
    (bgColor.toLowerCase() === '#ffffff' || bgColor.toLowerCase() === '#fff');
  const isForcedMobile = forceViewport === 'mobile';
  const ArrowIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const ctaContent = (
    <>
      <span>{ctaText}</span>
      <span
        className={`rounded-full bg-white text-[#121211] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
          isForcedMobile ? 'w-6 h-6' : 'w-6 h-6 sm:w-8 sm:h-8'
        }`}
      >
        <ArrowIcon className={isForcedMobile ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} />
      </span>
    </>
  );

  const ctaClassName = `group inline-flex items-center gap-2.5 sm:gap-3 rounded-full bg-[#121211] text-white font-bold shadow-md hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer ${
    darkSurface ? 'border border-white/20' : ''
  } ${
    isForcedMobile
      ? 'ps-3.5 pe-1.5 py-1.5 text-xs'
      : 'ps-4 sm:ps-5 pe-1.5 py-1.5 text-xs sm:text-sm'
  }`;

  const hasOverlayUi = showText || showCta;

  const renderCopyBlock = (withShadow = false) => (
    <div
      className={`${isForcedMobile ? 'space-y-2 z-20' : 'space-y-2 sm:space-y-3 z-20'} ${
        withShadow && !isDarkHex(textColor)
          ? 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
          : ''
      }`}
    >
      {showText && badgeText && (
        <span
          className={`inline-flex items-center px-3 py-1 rounded-full font-bold tracking-tight bg-[#121211] text-white ${
            darkSurface ? 'border border-white/20' : ''
          } ${isForcedMobile ? 'text-[10px]' : 'text-[10px] sm:text-xs'}`}
        >
          {badgeText}
        </span>
      )}

      {showText && titleText && (
        <h2
          className={`font-display font-extrabold leading-[1.18] tracking-tight line-clamp-2 ${
            isForcedMobile ? 'text-base' : 'text-base sm:text-2xl lg:text-[29px]'
          }`}
        >
          {titleText}
        </h2>
      )}

      {showText && subtitleText && (
        <p
          className={`opacity-90 font-medium leading-snug line-clamp-2 sm:line-clamp-1 ${
            isForcedMobile ? 'text-[11px]' : 'text-[11px] sm:text-sm lg:text-[15px]'
          }`}
        >
          {subtitleText}
        </p>
      )}

      {showCta && (
        <div className={isForcedMobile ? 'pt-0.5' : 'pt-1 sm:pt-1.5'}>
          {banner.destinationType === 'url' && !isInteractiveDisabled ? (
            (() => {
              const bannerHref = sanitizeExternalUrl(banner.destinationValue);
              const isInternalRelative = bannerHref.startsWith('/');
              return (
                <a
                  href={bannerHref}
                  target={isInternalRelative ? '_self' : '_blank'}
                  rel={isInternalRelative ? undefined : 'noopener noreferrer'}
                  className={ctaClassName}
                >
                  {ctaContent}
                </a>
              );
            })()
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!isInteractiveDisabled) onCtaClick(banner);
              }}
              className={ctaClassName}
            >
              {ctaContent}
            </button>
          )}
        </div>
      )}
    </div>
  );

  const wrapWholeCardClickable = (cardNode: React.ReactNode) => {
    if (showCta || isInteractiveDisabled) {
      return cardNode;
    }
    const label = titleText || (isRtl ? 'بانر عرض ترويجي' : 'Promotional Banner');
    if (banner.destinationType === 'url') {
      const bannerHref = sanitizeExternalUrl(banner.destinationValue);
      const isInternalRelative = bannerHref.startsWith('/');
      return (
        <a
          href={bannerHref}
          target={isInternalRelative ? '_self' : '_blank'}
          rel={isInternalRelative ? undefined : 'noopener noreferrer'}
          aria-label={label}
          className="block w-full rounded-[26px] sm:rounded-[30px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] transition-transform active:scale-[0.995]"
        >
          {cardNode}
        </a>
      );
    }
    return (
      <button
        type="button"
        onClick={() => onCtaClick(banner)}
        aria-label={label}
        className="block w-full text-start rounded-[26px] sm:rounded-[30px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] transition-transform active:scale-[0.995]"
      >
        {cardNode}
      </button>
    );
  };

  if (bannerType === 'full_image') {
    const isDarkText = isDarkHex(textColor);
    const scrimDirection = isRtl ? 'bg-gradient-to-l' : 'bg-gradient-to-r';

    const fullCard = (
      <div
        className={`relative overflow-hidden rounded-[26px] sm:rounded-[30px] shadow-[0_12px_34px_-12px_rgba(17,17,20,0.16)] bg-[var(--bg-secondary)] ${
          isForcedMobile
            ? 'h-[168px]'
            : 'h-[172px] sm:h-[214px] lg:h-[234px]'
        }`}
        style={{ color: textColor }}
      >
        {resolvedFullImage ? (
          resolvedFullImage.startsWith('safqa-visual://') ? (
            <SneakerImage
              src={resolvedFullImage}
              alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <img
              src={resolvedFullImage}
              alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
              loading="eager"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-[var(--text-muted)]">
            <ImagePlus className="w-7 h-7 opacity-60" />
            <span className="text-xs font-semibold">
              {isRtl ? 'ارفع صورة البانر الكاملة' : 'Upload full banner image'}
            </span>
          </div>
        )}

        {showText && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 pointer-events-none ${scrimDirection} ${
              isDarkText
                ? 'from-white/85 via-white/60 to-white/15'
                : 'from-black/70 via-black/40 to-black/15'
            }`}
          />
        )}

        {hasOverlayUi && (
          <div
            className={`relative z-10 h-full flex ${
              showText ? 'items-center' : 'items-end'
            } ${
              isForcedMobile ? 'px-4 py-4' : 'px-4 py-4 sm:px-9 sm:py-6 lg:px-12 lg:py-7'
            }`}
          >
            <div className={isForcedMobile ? 'max-w-[88%]' : 'max-w-[85%] sm:max-w-[66%]'}>
              {renderCopyBlock(showText)}
            </div>
          </div>
        )}
      </div>
    );

    return (
      <div className={isForcedMobile ? 'pt-4 pb-1' : 'pt-4 sm:pt-6 pb-1'}>
        {wrapWholeCardClickable(fullCard)}
      </div>
    );
  }

  const designedCard = (
    <div
      className={`relative overflow-visible rounded-[26px] sm:rounded-[30px] shadow-[0_12px_34px_-12px_rgba(17,17,20,0.16)] ${
        isLightWhite ? 'border border-neutral-200/90 dark:border-white/15' : ''
      }`}
      style={{ backgroundColor: bgColor, color: textColor }}
    >
      {/* Soft flowing organic background curves (inspired layout, pure Safqa geometry) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden rounded-[26px] sm:rounded-[30px] pointer-events-none"
      >
        <svg
          viewBox="0 0 800 320"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          <path
            d="M-40,220 C120,120 260,310 460,180 C610,85 710,20 840,60 L840,340 L-40,340 Z"
            fill={
              darkSurface
                ? 'rgba(254, 180, 1, 0.16)'
                : isLightWhite
                ? 'rgba(254, 180, 1, 0.24)'
                : 'rgba(255, 255, 255, 0.24)'
            }
          />
          <path
            d="M120,-30 C260,90 420,-10 560,120 C670,220 770,170 840,210 L840,-30 Z"
            fill={
              darkSurface
                ? 'rgba(255, 255, 255, 0.06)'
                : isLightWhite
                ? 'rgba(18, 18, 17, 0.04)'
                : 'rgba(18, 18, 17, 0.06)'
            }
          />
          <circle
            cx={hasOverlayUi ? (isRtl ? '130' : '670') : '400'}
            cy="165"
            r="118"
            fill={
              darkSurface
                ? 'rgba(254, 180, 1, 0.18)'
                : isLightWhite
                ? 'rgba(254, 180, 1, 0.28)'
                : 'rgba(255, 255, 255, 0.28)'
            }
          />
        </svg>
      </div>

      {/* Main Banner Grid */}
      {hasOverlayUi ? (
        <div
          className={`relative z-10 grid items-center ${
            isForcedMobile
              ? 'grid-cols-[1.22fr_0.9fr] gap-2 px-4 py-4 min-h-[168px]'
              : 'grid-cols-[1.22fr_0.88fr] sm:grid-cols-[1.25fr_0.9fr] gap-2 sm:gap-6 px-4 py-4 sm:px-9 sm:py-6 lg:px-12 lg:py-7 min-h-[172px] sm:min-h-[214px] lg:min-h-[234px]'
          }`}
        >
          {/* Copy & CTA */}
          {renderCopyBlock(false)}

          {/* Transparent Cutout Visual protruding smoothly beyond card edges */}
          <div
            className={`relative flex items-end justify-center pointer-events-none select-none ${
              isForcedMobile
                ? 'h-[152px] -mt-7 -mb-4'
                : 'h-[156px] sm:h-[214px] lg:h-[244px] -mt-7 sm:-mt-11 -mb-4 sm:-mb-6'
            }`}
          >
            {resolvedCutout.startsWith('safqa-visual://') ? (
              <SneakerImage
                src={resolvedCutout}
                alt={titleText}
                className="w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]"
              />
            ) : resolvedCutout ? (
              <img
                src={resolvedCutout}
                alt={titleText}
                loading="eager"
                className="w-full h-full object-contain object-bottom drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)] scale-[1.06]"
              />
            ) : null}
          </div>
        </div>
      ) : (
        <div
          className={`relative z-10 flex items-end justify-center ${
            isForcedMobile
              ? 'px-4 py-4 min-h-[168px]'
              : 'px-4 py-4 sm:px-9 sm:py-6 lg:px-12 lg:py-7 min-h-[172px] sm:min-h-[214px] lg:min-h-[234px]'
          }`}
        >
          <div
            className={`relative flex items-end justify-center pointer-events-none select-none ${
              isForcedMobile
                ? 'h-[164px] w-[220px] -mt-7 -mb-4'
                : 'h-[168px] w-[230px] sm:h-[224px] sm:w-[320px] lg:h-[252px] lg:w-[380px] -mt-7 sm:-mt-11 -mb-4 sm:-mb-6'
            }`}
          >
            {resolvedCutout.startsWith('safqa-visual://') ? (
              <SneakerImage
                src={resolvedCutout}
                alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
                className="w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]"
              />
            ) : resolvedCutout ? (
              <img
                src={resolvedCutout}
                alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
                loading="eager"
                className="w-full h-full object-contain object-bottom drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)] scale-[1.06]"
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className={isForcedMobile ? 'pt-4 pb-1' : 'pt-4 sm:pt-6 pb-1'}>
      {wrapWholeCardClickable(designedCard)}
    </div>
  );
};

export const OfferBannerCarousel: React.FC<OfferBannerCarouselProps> = ({
  categoryId = 'home',
  previewBanners,
  forceViewport,
  className = '',
}) => {
  const {
    banners,
    storeConfig,
    isRtl,
    navigate,
    selectDepartment,
  } = useStore();

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const visibleBanners = useMemo(() => {
    if (previewBanners) {
      return previewBanners;
    }

    const todayIso = getLocalTodayIso();
    const limitCount = Math.min(20, Math.max(1, storeConfig.bannerCarouselLimit ?? 5));

    const eligible = banners
      .filter((b) => {
        if (!b.active) return false;
        if (!isBannerWithinSchedule(b, todayIso)) return false;
        if (categoryId === 'home' || categoryId === 'all' || categoryId === 'All') {
          return true;
        }
        return b.categoryId === 'all' || b.categoryId === categoryId;
      })
      .sort((a, b) => {
        // When viewing a specific category, prioritize banners dedicated to that category over 'all'
        if (categoryId && categoryId !== 'home' && categoryId !== 'all' && categoryId !== 'All') {
          const aExact = a.categoryId === categoryId ? 0 : 1;
          const bExact = b.categoryId === categoryId ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
        }
        return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
      });

    return eligible.slice(0, limitCount);
  }, [banners, categoryId, previewBanners, storeConfig.bannerCarouselLimit]);

  const safeIndex =
    visibleBanners.length > 0 ? activeIndex % visibleBanners.length : 0;

  useEffect(() => {
    setActiveIndex(0);
  }, [categoryId, visibleBanners.length]);

  const autoIntervalMs =
    Math.min(30, Math.max(2, storeConfig.bannerAutoSlideSeconds ?? 5)) * 1000;

  useEffect(() => {
    if (visibleBanners.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % visibleBanners.length);
    }, autoIntervalMs);
    return () => window.clearInterval(timer);
  }, [autoIntervalMs, isPaused, visibleBanners.length]);

  const goNext = useCallback(() => {
    if (visibleBanners.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % visibleBanners.length);
  }, [visibleBanners.length]);

  const goPrev = useCallback(() => {
    if (visibleBanners.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + visibleBanners.length) % visibleBanners.length);
  }, [visibleBanners.length]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    setIsPaused(true);
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    const startY = touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    setIsPaused(false);

    if (startX === null || startY === null || visibleBanners.length <= 1) return;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const deltaX = endX - startX;
    const deltaY = endY - startY;

    if (Math.abs(deltaX) > 36 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (isRtl) {
        if (deltaX > 0) goNext();
        else goPrev();
      } else {
        if (deltaX < 0) goNext();
        else goPrev();
      }
    }
  };

  const handleCtaClick = useCallback(
    (banner: Banner) => {
      const dest = (banner.destinationValue || '').trim();
      if (banner.destinationType === 'product' && dest) {
        navigate('product', { productId: dest });
        return;
      }
      if (banner.destinationType === 'offer' && dest) {
        navigate('offer', { offerId: dest });
        return;
      }
      if (banner.destinationType === 'category') {
        if (!dest || dest === 'all' || dest === 'All') {
          selectDepartment('All', { navigateTo: 'collections' });
        } else {
          selectDepartment(dest, { navigateTo: 'collections' });
        }
        return;
      }
      selectDepartment('All', { navigateTo: 'collections' });
    },
    [navigate, selectDepartment]
  );

  if (visibleBanners.length === 0) return null;

  const activeBanner = visibleBanners[safeIndex] || visibleBanners[0];

  return (
    <section
      aria-label={isRtl ? 'بانرات العروض' : 'Offer Banners'}
      className={`select-none ${className}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => setIsPaused(false)}
    >
      <div className="relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeBanner.id}
            initial={{ opacity: 0.65, x: isRtl ? -16 : 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0.65, x: isRtl ? 16 : -16 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            <BannerSlideCard
              banner={activeBanner}
              isRtl={isRtl}
              forceViewport={forceViewport}
              isInteractiveDisabled={Boolean(previewBanners)}
              onCtaClick={handleCtaClick}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Indicator Dots (Active elongated pill) */}
      {visibleBanners.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-3">
          {visibleBanners.map((b, idx) => {
            const isCurrent = idx === safeIndex;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={
                  isRtl
                    ? `عرض البانر رقم ${idx + 1}`
                    : `Show banner ${idx + 1}`
                }
                aria-current={isCurrent ? 'true' : undefined}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  isCurrent
                    ? 'w-7 bg-[var(--text-primary)]'
                    : 'w-2 bg-neutral-300 dark:bg-white/25 hover:bg-neutral-400 dark:hover:bg-white/40'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
