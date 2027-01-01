import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpLeft, ArrowUpRight, ImagePlus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetMedia } from '../hooks/useResolvedAssetUrl';
import { Banner } from '../types/store';
import { useBannerCutoutUrl } from '../utils/bannerImage';
import { BannerMedia } from './BannerMedia';

interface OfferBannerCarouselProps {
  categoryId?: string;
  previewBanners?: Banner[];
  forceViewport?: 'mobile' | 'desktop';
  portraitMode?: boolean;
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
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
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
  isActive?: boolean;
  scrollRootRef?: React.RefObject<Element | null>;
  imageLoading?: 'lazy' | 'eager';
  onCtaClick: (banner: Banner) => void;
}> = ({
  banner,
  isRtl,
  forceViewport,
  isInteractiveDisabled,
  isActive = true,
  scrollRootRef,
  imageLoading = 'lazy',
  onCtaClick,
}) => {
  const bannerType = banner.bannerType === 'full_image' ? 'full_image' : 'designed';
  const showText = banner.showText !== false;
  const showCta = banner.showCta !== false;
  const bannerHeight = banner.bannerHeight || 'medium';
  const imageFit = banner.imageFit || (bannerType === 'full_image' ? 'cover' : 'contain');
  const fullScale =
    typeof banner.imageScale === 'number' && Number.isFinite(banner.imageScale)
      ? Math.min(200, Math.max(50, banner.imageScale))
      : 100;
  const designedScale =
    typeof banner.imageScale === 'number' && Number.isFinite(banner.imageScale)
      ? Math.min(200, Math.max(50, banner.imageScale))
      : 106;
  const imagePosX =
    typeof banner.imagePosX === 'number' && Number.isFinite(banner.imagePosX)
      ? Math.min(100, Math.max(0, banner.imagePosX))
      : 50;
  const imagePosY =
    typeof banner.imagePosY === 'number' && Number.isFinite(banner.imagePosY)
      ? Math.min(100, Math.max(0, banner.imagePosY))
      : 50;

  const designedMedia = useResolvedAssetMedia(
    bannerType === 'designed' ? banner.imageUrl : undefined
  );
  const skipDesignedCutout =
    bannerType !== 'designed' || designedMedia.isVideo || designedMedia.isGif;
  const resolvedCutout = useBannerCutoutUrl(
    skipDesignedCutout ? undefined : banner.imageUrl
  );
  const rawFullImage =
    bannerType === 'full_image' ? (banner.fullImageUrl || banner.imageUrl || '').trim() : '';
  const fullMedia = useResolvedAssetMedia(rawFullImage || undefined);
  const resolvedFullImage = fullMedia.url;
  const posterSrc = (banner.posterImageUrl || '').trim() || undefined;
  const activeDesignedSrc =
    designedMedia.isVideo || designedMedia.isGif
      ? banner.imageUrl
      : resolvedCutout || banner.imageUrl;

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
    const isAutoNaturalHeight =
      bannerHeight === 'auto' &&
      Boolean(resolvedFullImage) &&
      !resolvedFullImage.startsWith('safqa-visual://');

    const fullHeightClass = isAutoNaturalHeight
      ? ''
      : bannerHeight === 'compact'
      ? isForcedMobile
        ? 'h-[136px]'
        : 'h-[140px] sm:h-[176px] lg:h-[196px]'
      : bannerHeight === 'tall'
      ? isForcedMobile
        ? 'h-[212px]'
        : 'h-[216px] sm:h-[280px] lg:h-[330px]'
      : isForcedMobile
      ? 'h-[168px]'
      : 'h-[172px] sm:h-[214px] lg:h-[240px]';

    const fullFitClass =
      imageFit === 'contain'
        ? 'object-contain'
        : imageFit === 'fill'
        ? 'object-fill'
        : 'object-cover';

    const fullImageStyle: React.CSSProperties = {
      objectPosition: isAutoNaturalHeight ? undefined : `${imagePosX}% ${imagePosY}%`,
      transform: fullScale !== 100 ? `scale(${fullScale / 100})` : undefined,
      transformOrigin: `${imagePosX}% ${imagePosY}%`,
    };

    const usesBackdropColor = imageFit === 'contain' || fullScale < 100;

    const fullCard = (
      <div
        className={`relative overflow-hidden rounded-[26px] sm:rounded-[30px] shadow-[0_12px_34px_-12px_rgba(17,17,20,0.16)] bg-[var(--bg-secondary)] ${fullHeightClass}`}
        style={{
          color: textColor,
          backgroundColor: usesBackdropColor ? bgColor : undefined,
        }}
      >
        {resolvedFullImage ? (
          isAutoNaturalHeight && !resolvedFullImage.startsWith('safqa-visual://') ? (
            <BannerMedia
              src={rawFullImage}
              posterSrc={posterSrc}
              alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
              loading={imageLoading}
              isActive={isActive}
              scrollRootRef={scrollRootRef}
              className="relative w-full h-auto block"
              style={fullImageStyle}
            />
          ) : (
            <BannerMedia
              src={rawFullImage}
              posterSrc={posterSrc}
              alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
              loading={imageLoading}
              isActive={isActive}
              scrollRootRef={scrollRootRef}
              className={`absolute inset-0 w-full h-full ${fullFitClass}`}
              style={fullImageStyle}
            />
          )
        ) : isInteractiveDisabled && !rawFullImage ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-[var(--text-muted)]">
            <ImagePlus className="w-7 h-7 opacity-60" />
            <span className="text-xs font-semibold">
              {isRtl ? 'ارفع صورة البانر الكاملة' : 'Upload full banner image'}
            </span>
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 animate-pulse bg-gradient-to-r from-[var(--bg-secondary)] via-[var(--bg-hover)] to-[var(--bg-secondary)]"
          />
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
            className={`${
              isAutoNaturalHeight ? 'absolute inset-0' : 'relative h-full'
            } z-10 flex ${showText ? 'items-center' : 'items-end'} ${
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

  const designedMinHeightClass =
    bannerHeight === 'compact'
      ? isForcedMobile
        ? 'min-h-[140px]'
        : 'min-h-[144px] sm:min-h-[176px] lg:min-h-[196px]'
      : bannerHeight === 'tall'
      ? isForcedMobile
        ? 'min-h-[212px]'
        : 'min-h-[216px] sm:min-h-[270px] lg:min-h-[320px]'
      : isForcedMobile
      ? 'min-h-[168px]'
      : 'min-h-[172px] sm:min-h-[214px] lg:min-h-[234px]';

  const cutoutOverlayBoxClass =
    bannerHeight === 'compact'
      ? isForcedMobile
        ? 'h-[124px] -mt-5 -mb-3'
        : 'h-[128px] sm:h-[174px] lg:h-[196px] -mt-5 sm:-mt-8 -mb-3 sm:-mb-5'
      : bannerHeight === 'tall'
      ? isForcedMobile
        ? 'h-[192px] -mt-8 -mb-4'
        : 'h-[196px] sm:h-[264px] lg:h-[312px] -mt-8 sm:-mt-12 -mb-4 sm:-mb-7'
      : isForcedMobile
      ? 'h-[152px] -mt-7 -mb-4'
      : 'h-[156px] sm:h-[214px] lg:h-[244px] -mt-7 sm:-mt-11 -mb-4 sm:-mb-6';

  const cutoutStandaloneBoxClass =
    bannerHeight === 'compact'
      ? isForcedMobile
        ? 'h-[136px] w-[200px] -mt-5 -mb-3'
        : 'h-[140px] w-[210px] sm:h-[184px] sm:w-[290px] lg:h-[208px] lg:w-[340px] -mt-5 sm:-mt-8 -mb-3 sm:-mb-5'
      : bannerHeight === 'tall'
      ? isForcedMobile
        ? 'h-[204px] w-[260px] -mt-8 -mb-4'
        : 'h-[208px] w-[270px] sm:h-[272px] sm:w-[380px] lg:h-[316px] lg:w-[460px] -mt-8 sm:-mt-12 -mb-4 sm:-mb-7'
      : isForcedMobile
      ? 'h-[164px] w-[220px] -mt-7 -mb-4'
      : 'h-[168px] w-[230px] sm:h-[224px] sm:w-[320px] lg:h-[252px] lg:w-[380px] -mt-7 sm:-mt-11 -mb-4 sm:-mb-6';

  const cutoutFitClass =
    imageFit === 'cover'
      ? 'object-cover'
      : imageFit === 'fill'
      ? 'object-fill'
      : 'object-contain object-bottom';

  const cutoutStyle: React.CSSProperties = {
    objectPosition: `${imagePosX}% ${imagePosY}%`,
    transform: `scale(${designedScale / 100})`,
    transformOrigin: `${imagePosX}% ${imagePosY}%`,
  };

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
              ? `grid-cols-[1.22fr_0.9fr] gap-2 px-4 py-4 ${designedMinHeightClass}`
              : `grid-cols-[1.22fr_0.88fr] sm:grid-cols-[1.25fr_0.9fr] gap-2 sm:gap-6 px-4 py-4 sm:px-9 sm:py-6 lg:px-12 lg:py-7 ${designedMinHeightClass}`
          }`}
        >
          {/* Copy & CTA */}
          {renderCopyBlock(false)}

          {/* Transparent Cutout / Animated / Video Visual protruding smoothly beyond card edges */}
          <div
            className={`relative flex items-end justify-center pointer-events-none select-none ${cutoutOverlayBoxClass}`}
          >
            {activeDesignedSrc ? (
              <BannerMedia
                src={activeDesignedSrc}
                posterSrc={posterSrc}
                alt={titleText}
                loading={imageLoading}
                isActive={isActive}
                scrollRootRef={scrollRootRef}
                className={`w-full h-full ${cutoutFitClass} drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]`}
                style={cutoutStyle}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <div
          className={`relative z-10 flex items-end justify-center ${
            isForcedMobile
              ? `px-4 py-4 ${designedMinHeightClass}`
              : `px-4 py-4 sm:px-9 sm:py-6 lg:px-12 lg:py-7 ${designedMinHeightClass}`
          }`}
        >
          <div
            className={`relative flex items-end justify-center pointer-events-none select-none ${cutoutStandaloneBoxClass}`}
          >
            {activeDesignedSrc ? (
              <BannerMedia
                src={activeDesignedSrc}
                posterSrc={posterSrc}
                alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
                loading={imageLoading}
                isActive={isActive}
                scrollRootRef={scrollRootRef}
                className={`w-full h-full ${cutoutFitClass} drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]`}
                style={cutoutStyle}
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

const HomePortraitSlideCard: React.FC<{
  banner: Banner;
  isRtl: boolean;
  forceViewport?: 'mobile' | 'desktop';
  mobileCentered?: boolean;
  isInteractiveDisabled?: boolean;
  isActive?: boolean;
  scrollRootRef?: React.RefObject<Element | null>;
  imageLoading?: 'lazy' | 'eager';
  onCtaClick: (banner: Banner) => void;
}> = ({
  banner,
  isRtl,
  forceViewport,
  mobileCentered = false,
  isInteractiveDisabled,
  isActive = true,
  scrollRootRef,
  imageLoading = 'lazy',
  onCtaClick,
}) => {
  const bannerType = banner.bannerType === 'full_image' ? 'full_image' : 'designed';
  const rawMobilePortrait = (banner.mobileImageUrl || '').trim();
  const hasPortrait = Boolean(rawMobilePortrait);
  const rawLandscapeFallback =
    bannerType === 'full_image'
      ? (banner.fullImageUrl || banner.imageUrl || '').trim()
      : '';

  const portraitMedia = useResolvedAssetMedia(hasPortrait ? rawMobilePortrait : undefined);
  const landscapeMedia = useResolvedAssetMedia(
    !hasPortrait && rawLandscapeFallback ? rawLandscapeFallback : undefined
  );
  const fallbackPosterRaw =
    (banner.posterImageUrl || '').trim() ||
    (hasPortrait && rawLandscapeFallback && !landscapeMedia.isVideo ? rawLandscapeFallback : '') ||
    undefined;

  const showText = banner.showText !== false;
  const showCta = banner.showCta !== false;
  const badgeText = isRtl ? banner.badgeAr?.trim() : banner.badgeEn?.trim();
  const titleText =
    (isRtl ? banner.titleAr : banner.titleEn) || banner.titleAr || banner.titleEn;
  const subtitleText =
    (isRtl ? banner.subtitleAr : banner.subtitleEn) ||
    banner.subtitleAr ||
    banner.subtitleEn;
  const ctaText =
    (isRtl ? banner.ctaAr : banner.ctaEn) || (isRtl ? 'تسوق الآن' : 'Shop Now');
  const textColor = banner.textColor || '#FFFFFF';
  const isDarkText = isDarkHex(textColor);
  const ArrowIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const radiusClass = mobileCentered ? 'rounded-[16px]' : 'rounded-[20px]';

  const wrapClickable = (node: React.ReactNode) => {
    if (showCta || isInteractiveDisabled) {
      return node;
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
          className={`block w-full ${radiusClass} cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] transition-transform active:scale-[0.99]`}
        >
          {node}
        </a>
      );
    }
    return (
      <button
        type="button"
        onClick={() => onCtaClick(banner)}
        aria-label={label}
        className={`block w-full text-start ${radiusClass} cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] transition-transform active:scale-[0.99]`}
      >
        {node}
      </button>
    );
  };

  // Fallback for designed banner without a portrait image: show existing designed card cleanly
  if (!hasPortrait && bannerType === 'designed') {
    return (
      <BannerSlideCard
        banner={banner}
        isRtl={isRtl}
        forceViewport={forceViewport}
        isInteractiveDisabled={isInteractiveDisabled}
        isActive={isActive}
        scrollRootRef={scrollRootRef}
        imageLoading={imageLoading}
        onCtaClick={onCtaClick}
      />
    );
  }

  const activeRawSrc = hasPortrait ? rawMobilePortrait : rawLandscapeFallback;
  const activeImageUrl = hasPortrait ? portraitMedia.url : landscapeMedia.url;
  const hasOverlayUi = showText || showCta;
  const ctaClassName =
    'group inline-flex items-center gap-2 rounded-full bg-[#FEB401] hover:bg-[#E5A100] text-[#121211] font-extrabold text-xs ps-3.5 pe-1.5 py-1.5 shadow-md active:scale-95 transition-all cursor-pointer';

  const usePortraitFrame = mobileCentered || hasPortrait;

  const cardNode = (
    <div
      className={`relative w-full overflow-hidden ${radiusClass} ${
        mobileCentered
          ? 'aspect-[2/3] bg-transparent shadow-none'
          : `bg-[var(--bg-secondary)] shadow-[0_12px_30px_-14px_rgba(17,17,20,0.22)] dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.5)] ${
              hasPortrait ? 'aspect-[9/14]' : ''
            }`
      }`}
      style={{ color: textColor }}
    >
      {activeImageUrl ? (
        activeImageUrl.startsWith('safqa-visual://') ? (
          <BannerMedia
            src={activeRawSrc}
            posterSrc={fallbackPosterRaw}
            alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
            loading={imageLoading}
            isActive={isActive}
            scrollRootRef={scrollRootRef}
            className={
              usePortraitFrame
                ? 'absolute inset-0 w-full h-full object-cover'
                : 'relative w-full aspect-[16/9] object-contain block'
            }
          />
        ) : usePortraitFrame ? (
          <BannerMedia
            src={activeRawSrc}
            posterSrc={fallbackPosterRaw}
            alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
            loading={imageLoading}
            draggable={false}
            isActive={isActive}
            scrollRootRef={scrollRootRef}
            className="absolute inset-0 w-full h-full object-cover block select-none"
          />
        ) : (
          <BannerMedia
            src={activeRawSrc}
            posterSrc={fallbackPosterRaw}
            alt={titleText || (isRtl ? 'بانر عرض' : 'Offer Banner')}
            loading={imageLoading}
            draggable={false}
            isActive={isActive}
            scrollRootRef={scrollRootRef}
            className="relative w-full h-auto block select-none"
          />
        )
      ) : isInteractiveDisabled ? (
        <div
          className={`${
            usePortraitFrame ? 'absolute inset-0' : 'aspect-[16/9]'
          } flex flex-col items-center justify-center gap-1.5 text-[var(--text-muted)]`}
        >
          <ImagePlus className="w-7 h-7 opacity-60" />
          <span className="text-xs font-semibold">
            {isRtl ? 'ارفع صورة البانر' : 'Upload banner image'}
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className={`${
            usePortraitFrame ? 'absolute inset-0' : 'aspect-[16/9]'
          } animate-pulse bg-gradient-to-r from-[var(--bg-secondary)] via-[var(--bg-hover)] to-[var(--bg-secondary)]`}
        />
      )}

      {showText && (
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-0 pointer-events-none ${
            hasPortrait ? 'h-1/2' : 'h-3/4'
          } bg-gradient-to-t ${
            isDarkText
              ? 'from-white/90 via-white/55 to-transparent'
              : 'from-black/80 via-black/40 to-transparent'
          }`}
        />
      )}

      {hasOverlayUi && (
        <div className="absolute inset-0 z-10 flex flex-col justify-end p-4 sm:p-5">
          <div className="space-y-1.5 max-w-[92%]">
            {showText && badgeText && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#121211] text-white">
                {badgeText}
              </span>
            )}
            {showText && titleText && (
              <h2 className="font-display font-extrabold text-base sm:text-lg leading-snug line-clamp-2 drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)]">
                {titleText}
              </h2>
            )}
            {showText && subtitleText && (
              <p className="text-[11px] sm:text-xs font-medium opacity-90 line-clamp-2 leading-snug">
                {subtitleText}
              </p>
            )}
            {showCta && (
              <div className="pt-1">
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
                        <span>{ctaText}</span>
                        <span className="w-6 h-6 rounded-full bg-[#121211] text-white flex items-center justify-center shrink-0">
                          <ArrowIcon className="w-3.5 h-3.5" />
                        </span>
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
                    <span>{ctaText}</span>
                    <span className="w-6 h-6 rounded-full bg-[#121211] text-white flex items-center justify-center shrink-0">
                      <ArrowIcon className="w-3.5 h-3.5" />
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return wrapClickable(cardNode);
};

const MobileCenteredHomeCarousel: React.FC<{
  banners: Banner[];
  isRtl: boolean;
  forceViewport?: 'mobile' | 'desktop';
  isInteractiveDisabled: boolean;
  onCtaClick: (banner: Banner) => void;
}> = ({ banners, isRtl, forceViewport, isInteractiveDisabled, onCtaClick }) => {
  const count = banners.length;
  const isScrollable = count >= 2;

  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const activeIdxRef = useRef(0);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const hasPositionedInitialRef = useRef(false);
  const isTouchingRef = useRef(false);
  const isHoveredRef = useRef(false);
  const isAutoScrollingRef = useRef(false);
  const pauseUntilRef = useRef(0);
  const autoTimerRef = useRef<number | null>(null);
  const autoScrollClearRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const countRef = useRef(count);
  countRef.current = count;

  const clearAutoTimer = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const clearAutoScrollFlag = useCallback(() => {
    isAutoScrollingRef.current = false;
    if (trackRef.current) {
      trackRef.current.style.scrollSnapType = '';
    }
    if (autoScrollClearRef.current !== null) {
      window.clearTimeout(autoScrollClearRef.current);
      autoScrollClearRef.current = null;
    }
  }, []);

  const getClosestIndex = useCallback((): number => {
    const container = trackRef.current;
    const total = countRef.current;
    if (!container || total <= 0) return 0;

    const cRect = container.getBoundingClientRect();
    const cCenter = cRect.left + cRect.width / 2;
    let closestIdx = Math.min(activeIdxRef.current, total - 1);
    let minDist = Infinity;

    for (let i = 0; i < total; i += 1) {
      const el = slideRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const sCenter = rect.left + rect.width / 2;
      const dist = Math.abs(sCenter - cCenter);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    return closestIdx;
  }, []);

  const scheduleAutoAdvance = useCallback(
    (delayMs: number) => {
      clearAutoTimer();
      if (countRef.current < 2) return;

      autoTimerRef.current = window.setTimeout(() => {
        autoTimerRef.current = null;
        const container = trackRef.current;
        const total = countRef.current;
        if (total < 2) return;

        // Wait while hidden (desktop viewport), touching, or hovered
        if (
          !container ||
          container.clientWidth === 0 ||
          isTouchingRef.current ||
          isHoveredRef.current
        ) {
          scheduleAutoAdvance(4000);
          return;
        }

        const remainingPause = pauseUntilRef.current - Date.now();
        if (remainingPause > 50) {
          scheduleAutoAdvance(remainingPause);
          return;
        }

        const currentIdx = getClosestIndex();
        const nextIdx = (currentIdx + 1) % total;
        const target = slideRefs.current[nextIdx];
        if (!target) {
          scheduleAutoAdvance(4000);
          return;
        }

        const cRect = container.getBoundingClientRect();
        const sRect = target.getBoundingClientRect();
        const delta = sRect.left + sRect.width / 2 - (cRect.left + cRect.width / 2);

        const isMultiSlideJump = Math.abs(nextIdx - currentIdx) > 1;
        isAutoScrollingRef.current = true;
        if (isMultiSlideJump) {
          // Prevent scroll-snap from intercepting the smooth wrap back to the first banner
          container.style.scrollSnapType = 'none';
        }
        if (autoScrollClearRef.current !== null) {
          window.clearTimeout(autoScrollClearRef.current);
        }
        const finishDelay = isMultiSlideJump ? 1500 : 1000;
        autoScrollClearRef.current = window.setTimeout(() => {
          clearAutoScrollFlag();
        }, finishDelay);

        activeIdxRef.current = nextIdx;
        setActiveSlideIdx((prev) => (prev === nextIdx ? prev : nextIdx));
        container.scrollBy({ left: delta, behavior: 'smooth' });
        scheduleAutoAdvance(4000);
      }, delayMs);
    },
    [clearAutoScrollFlag, clearAutoTimer, getClosestIndex]
  );

  // Trim stale refs if banner count shrinks (never alters scroll position)
  useEffect(() => {
    slideRefs.current.length = count;
    if (activeIdxRef.current >= count) {
      const clamped = Math.max(0, count - 1);
      activeIdxRef.current = clamped;
      setActiveSlideIdx((prev) => (prev === clamped ? prev : clamped));
    }
  }, [count]);

  // Center the second banner (index 1) strictly once when >= 2 banners are visible
  useEffect(() => {
    if (hasPositionedInitialRef.current || !isScrollable) return;
    const container = trackRef.current;
    const target = slideRefs.current[1];
    if (!container || !target || container.clientWidth === 0) return;

    hasPositionedInitialRef.current = true;
    const cRect = container.getBoundingClientRect();
    const sRect = target.getBoundingClientRect();
    const delta = sRect.left + sRect.width / 2 - (cRect.left + cRect.width / 2);

    isAutoScrollingRef.current = true;
    if (autoScrollClearRef.current !== null) {
      window.clearTimeout(autoScrollClearRef.current);
    }
    autoScrollClearRef.current = window.setTimeout(() => {
      isAutoScrollingRef.current = false;
      autoScrollClearRef.current = null;
    }, 300);

    activeIdxRef.current = 1;
    setActiveSlideIdx(1);
    container.scrollBy({ left: delta, behavior: 'auto' });
  }, [isScrollable]);

  // Restore scroll-snap & clear auto-scroll guard immediately when native smooth scroll finishes
  useEffect(() => {
    const container = trackRef.current;
    if (!container || !isScrollable) return;
    const handleScrollEnd = () => {
      if (isAutoScrollingRef.current) {
        clearAutoScrollFlag();
      }
      const nextClosest = getClosestIndex();
      activeIdxRef.current = nextClosest;
      setActiveSlideIdx((prev) => (prev === nextClosest ? prev : nextClosest));
    };
    container.addEventListener('scrollend', handleScrollEnd);
    return () => container.removeEventListener('scrollend', handleScrollEnd);
  }, [clearAutoScrollFlag, getClosestIndex, isScrollable]);

  // Start / stop auto-advance timer solely based on whether there are >= 2 slides
  useEffect(() => {
    if (!isScrollable) {
      clearAutoTimer();
      return;
    }
    scheduleAutoAdvance(4000);
    return () => {
      clearAutoTimer();
      clearAutoScrollFlag();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [clearAutoScrollFlag, clearAutoTimer, isScrollable, scheduleAutoAdvance]);

  const handleScroll = useCallback(() => {
    if (!isScrollable) return;
    if (rafIdRef.current === null) {
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        const nextClosest = getClosestIndex();
        activeIdxRef.current = nextClosest;
        setActiveSlideIdx((prev) => (prev === nextClosest ? prev : nextClosest));
      });
    }
    // User-initiated swipe/scroll: pause auto-advance for 5 seconds
    if (!isAutoScrollingRef.current) {
      hasPositionedInitialRef.current = true;
      pauseUntilRef.current = Date.now() + 5000;
      if (!isTouchingRef.current) {
        scheduleAutoAdvance(5000);
      }
    }
  }, [getClosestIndex, isScrollable, scheduleAutoAdvance]);

  const handleInteractionStart = useCallback(() => {
    hasPositionedInitialRef.current = true;
    isTouchingRef.current = true;
    clearAutoScrollFlag();
    clearAutoTimer();
  }, [clearAutoScrollFlag, clearAutoTimer]);

  const handleInteractionEnd = useCallback(() => {
    isTouchingRef.current = false;
    pauseUntilRef.current = Date.now() + 5000;
    scheduleAutoAdvance(5000);
  }, [scheduleAutoAdvance]);

  return (
    <div
      ref={trackRef}
      dir={isRtl ? 'rtl' : 'ltr'}
      onScroll={handleScroll}
      onTouchStart={handleInteractionStart}
      onTouchEnd={handleInteractionEnd}
      onTouchCancel={handleInteractionEnd}
      onPointerDown={handleInteractionStart}
      onPointerUp={handleInteractionEnd}
      onPointerCancel={handleInteractionEnd}
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
      className={`w-full flex items-center gap-3 bg-transparent [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
        isScrollable
          ? 'overflow-x-auto snap-x snap-mandatory'
          : 'overflow-x-hidden justify-center'
      }`}
    >
      {isScrollable && (
        <div aria-hidden="true" className="w-[calc(16%-12px)] shrink-0" />
      )}
      {banners.map((banner, idx) => (
        <div
          key={banner.id}
          ref={(el) => {
            slideRefs.current[idx] = el;
          }}
          className="w-[68%] shrink-0 snap-center"
        >
          <HomePortraitSlideCard
            banner={banner}
            isRtl={isRtl}
            forceViewport={forceViewport}
            mobileCentered
            isInteractiveDisabled={isInteractiveDisabled}
            isActive={!isScrollable || idx === activeSlideIdx}
            scrollRootRef={trackRef}
            imageLoading={idx <= 2 ? 'eager' : 'lazy'}
            onCtaClick={onCtaClick}
          />
        </div>
      ))}
      {isScrollable && (
        <div aria-hidden="true" className="w-[calc(16%-12px)] shrink-0" />
      )}
    </div>
  );
};

export const OfferBannerCarousel: React.FC<OfferBannerCarouselProps> = ({
  categoryId = 'home',
  previewBanners,
  forceViewport,
  portraitMode,
  className = '',
}) => {
  const isPortraitSlider = portraitMode ?? categoryId === 'home';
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
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticTimerRef = useRef<number | null>(null);
  const scrollRafRef = useRef<number | null>(null);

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
    if (scrollTrackRef.current) {
      scrollTrackRef.current.scrollLeft = 0;
    }
  }, [categoryId, visibleBanners.length]);

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const scrollToSlide = useCallback(
    (index: number) => {
      const container = scrollTrackRef.current;
      const target = slideRefs.current[index];
      setActiveIndex(index);
      if (!container || !target) return;

      const cRect = container.getBoundingClientRect();
      const sRect = target.getBoundingClientRect();
      const delta = isRtl ? sRect.right - cRect.right : sRect.left - cRect.left;

      isProgrammaticScrollRef.current = true;
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
      container.scrollBy({ left: delta, behavior: 'smooth' });
      programmaticTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 500);
    },
    [isRtl]
  );

  const handleTrackScroll = useCallback(() => {
    if (!isPortraitSlider || isProgrammaticScrollRef.current) return;
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const container = scrollTrackRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      const leadingEdge = isRtl ? cRect.right : cRect.left;

      let closestIdx = 0;
      let minDist = Infinity;
      slideRefs.current.forEach((el, idx) => {
        if (!el || idx >= visibleBanners.length) return;
        const rect = el.getBoundingClientRect();
        const slideLeading = isRtl ? rect.right : rect.left;
        const dist = Math.abs(slideLeading - leadingEdge);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });
      setActiveIndex(closestIdx);
    });
  }, [isPortraitSlider, isRtl, visibleBanners.length]);

  const autoIntervalMs = isPortraitSlider
    ? 4000
    : Math.min(30, Math.max(2, storeConfig.bannerAutoSlideSeconds ?? 5)) * 1000;

  useEffect(() => {
    if (visibleBanners.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      if (isPortraitSlider) {
        const container = scrollTrackRef.current;
        // Skip auto-advance if hidden on mobile or all slides already fit visibly (e.g. 2-3 slides on desktop)
        if (!container || container.clientWidth === 0 || container.scrollWidth <= container.clientWidth + 4) {
          return;
        }
        const nextIdx = (activeIndex + 1) % visibleBanners.length;
        scrollToSlide(nextIdx);
      } else {
        setActiveIndex((prev) => (prev + 1) % visibleBanners.length);
      }
    }, autoIntervalMs);
    return () => window.clearInterval(timer);
  }, [
    activeIndex,
    autoIntervalMs,
    isPaused,
    isPortraitSlider,
    scrollToSlide,
    visibleBanners.length,
  ]);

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

  if (isPortraitSlider) {
    const count = visibleBanners.length;
    const isSingle = count === 1;
    const isForcedDesktop = forceViewport === 'desktop';
    const isForcedMobile = forceViewport === 'mobile';
    const singleHasPortrait =
      isSingle && Boolean((visibleBanners[0]?.mobileImageUrl || '').trim());

    const slideWidthClass = isForcedMobile
      ? isSingle
        ? 'w-full'
        : 'w-[84%] shrink-0 snap-start'
      : isForcedDesktop
      ? isSingle
        ? singleHasPortrait
          ? 'w-full max-w-[340px] mx-auto'
          : 'w-full'
        : count === 2
        ? 'w-[calc((100%-16px)/2)] shrink-0 snap-start'
        : 'w-[calc((100%-24px)/3)] shrink-0 snap-start'
      : isSingle
      ? singleHasPortrait
        ? 'w-full md:max-w-[360px] md:mx-auto'
        : 'w-full'
      : count === 2
      ? 'w-[84%] md:w-[calc((100%-12px)/2)] lg:w-[calc((100%-16px)/2)] shrink-0 snap-start'
      : 'w-[84%] md:w-[calc((100%-12px)/2)] lg:w-[calc((100%-24px)/3)] shrink-0 snap-start';

    const dotsVisibilityClass =
      count <= 1
        ? 'hidden'
        : isForcedMobile
        ? 'flex'
        : isForcedDesktop
        ? count > 3
          ? 'flex'
          : 'hidden'
        : count === 2
        ? 'flex md:hidden'
        : count === 3
        ? 'flex lg:hidden'
        : 'flex';

    const desktopSliderBlock = (
      <>
        <div
          ref={scrollTrackRef}
          dir={isRtl ? 'rtl' : 'ltr'}
          onScroll={handleTrackScroll}
          className={`flex items-center gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
            isSingle ? 'overflow-x-visible' : ''
          }`}
        >
          {visibleBanners.map((banner, idx) => (
            <div
              key={banner.id}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              className={slideWidthClass}
            >
              <HomePortraitSlideCard
                banner={banner}
                isRtl={isRtl}
                forceViewport={forceViewport}
                isInteractiveDisabled={Boolean(previewBanners)}
                isActive={isSingle ? true : idx === safeIndex}
                scrollRootRef={scrollTrackRef}
                imageLoading={idx === 0 ? 'eager' : 'lazy'}
                onCtaClick={handleCtaClick}
              />
            </div>
          ))}
        </div>

        {/* Indicator Dots (tablet/desktop only; hidden on phones) */}
        <div className={`${dotsVisibilityClass} items-center justify-center gap-1.5 mt-3`}>
          {visibleBanners.map((b, idx) => {
            const isCurrent = idx === safeIndex;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => scrollToSlide(idx)}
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
      </>
    );

    if (isForcedMobile) {
      return (
        <section
          aria-label={isRtl ? 'بانرات العروض' : 'Offer Banners'}
          className={`select-none bg-transparent ${className}`}
        >
          <MobileCenteredHomeCarousel
            banners={visibleBanners}
            isRtl={isRtl}
            forceViewport={forceViewport}
            isInteractiveDisabled={Boolean(previewBanners)}
            onCtaClick={handleCtaClick}
          />
        </section>
      );
    }

    if (isForcedDesktop) {
      return (
        <section
          aria-label={isRtl ? 'بانرات العروض' : 'Offer Banners'}
          className={`select-none ${className}`}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          onTouchCancel={() => setIsPaused(false)}
          onPointerDown={() => setIsPaused(true)}
          onPointerUp={() => setIsPaused(false)}
          onPointerCancel={() => setIsPaused(false)}
        >
          {desktopSliderBlock}
        </section>
      );
    }

    return (
      <section
        aria-label={isRtl ? 'بانرات العروض' : 'Offer Banners'}
        className={`select-none bg-transparent ${className}`}
      >
        {/* Phones: centered carousel bleeding edge to edge, no clones, no dots */}
        <div className="md:hidden bg-transparent overflow-x-clip">
          <MobileCenteredHomeCarousel
            banners={visibleBanners}
            isRtl={isRtl}
            forceViewport={forceViewport}
            isInteractiveDisabled={Boolean(previewBanners)}
            onCtaClick={handleCtaClick}
          />
        </div>

        {/* Tablet & Desktop: unchanged portrait slider */}
        <div
          className="hidden md:block"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          onTouchCancel={() => setIsPaused(false)}
          onPointerDown={() => setIsPaused(true)}
          onPointerUp={() => setIsPaused(false)}
          onPointerCancel={() => setIsPaused(false)}
        >
          {desktopSliderBlock}
        </div>
      </section>
    );
  }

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
              imageLoading={safeIndex === 0 ? 'eager' : 'lazy'}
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
