import React, { useCallback, useMemo } from 'react';
import { ArrowUpLeft, ArrowUpRight, ImagePlus, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Banner, Product } from '../types/store';
import { useBannerCutoutUrl } from '../utils/bannerImage';
import { SneakerImage } from './SneakerImage';

interface CategoryBannerRowProps {
  categoryId?: string;
  banners?: Banner[];
  exactCategoryOnly?: boolean;
  includeGlobal?: boolean;
  forceViewport?: 'mobile' | 'desktop';
  isPreview?: boolean;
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
  if (!trimmed) return '#';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return '#';
}

const CategoryProductTile: React.FC<{
  product: Product;
  isPreview: boolean;
  isDarkCard: boolean;
  formatPrice: (amount: number) => string;
  onOpenProduct: (productId: string) => void;
}> = ({ product, isPreview, isDarkCard, formatPrice, onOpenProduct }) => {
  const rawImg = product.images?.[0] || '';
  const resolvedImg = useResolvedAssetUrl(rawImg || undefined);
  const name = product.name || '';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (!isPreview) onOpenProduct(product.id);
      }}
      className={`group flex flex-col w-full h-full min-h-0 min-w-0 rounded-[12px] overflow-hidden text-start transition-transform active:scale-[0.98] ${
        isDarkCard
          ? 'bg-white/95 text-[#121211] shadow-sm'
          : 'bg-white text-[#121211] border border-black/[0.06] shadow-xs'
      } ${isPreview ? 'cursor-default' : 'cursor-pointer'}`}
    >
      <div className="relative flex-1 min-h-0 w-full bg-[#f5f5f4] overflow-hidden">
        {resolvedImg ? (
          resolvedImg.startsWith('safqa-visual://') ? (
            <SneakerImage
              src={resolvedImg}
              alt={name}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <img
              src={resolvedImg}
              alt={name}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )
        ) : (
          <div className="w-full h-full flex items-center justify-center text-neutral-400">
            <ShoppingBag className="w-5 h-5 opacity-45" />
          </div>
        )}
      </div>
      <div className="px-2 py-1.5 shrink-0 bg-white">
        <p className="text-[11px] font-bold text-[#121211] leading-tight line-clamp-1">
          {name}
        </p>
        <p className="text-[11px] font-extrabold text-[#0b7f73] mt-0.5 tabular-nums line-clamp-1">
          {formatPrice(product.price)}
        </p>
      </div>
    </button>
  );
};

const ProductsBannerCard: React.FC<{
  banner: Banner;
  products: Product[];
  isRtl: boolean;
  isPreview: boolean;
  formatPrice: (amount: number) => string;
  onCtaClick: (banner: Banner) => void;
  onOpenProduct: (productId: string) => void;
}> = ({ banner, products, isRtl, isPreview, formatPrice, onCtaClick, onOpenProduct }) => {
  const bgUrl = (
    banner.mobileImageUrl ||
    banner.fullImageUrl ||
    ''
  ).trim();
  const resolvedBg = useResolvedAssetUrl(bgUrl || undefined);
  const hasBgImage = Boolean(resolvedBg);

  const bgColor = banner.bgColor || '#121211';
  const darkSurface = hasBgImage || isDarkHex(bgColor);
  const textColor =
    hasBgImage
      ? '#FFFFFF'
      : banner.textColor || (darkSurface ? '#FFFFFF' : '#121211');

  const showText = banner.showText !== false;
  const showCta = banner.showCta !== false;
  const badge = (isRtl ? banner.badgeAr : banner.badgeEn) || banner.badgeAr || banner.badgeEn;
  const title = (isRtl ? banner.titleAr : banner.titleEn) || banner.titleAr || banner.titleEn;
  const ctaText = (isRtl ? banner.ctaAr : banner.ctaEn) || (isRtl ? 'عرض الكل' : 'View All');
  const ArrowIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const isExternalUrl = banner.destinationType === 'url';
  const bannerHref = isExternalUrl ? sanitizeExternalUrl(banner.destinationValue) : '';
  const isInternalRelative = bannerHref.startsWith('/');

  const renderHeaderAction = () => {
    if (!showCta) return null;
    const cls = `inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition-transform active:scale-95 ${
      darkSurface
        ? 'bg-white text-[#121211] hover:bg-neutral-100'
        : 'bg-[#121211] text-white hover:bg-neutral-800'
    }`;
    if (isExternalUrl && bannerHref !== '#') {
      return (
        <a
          href={bannerHref}
          target={isInternalRelative ? '_self' : '_blank'}
          rel={isInternalRelative ? undefined : 'noopener noreferrer'}
          onClick={(e) => {
            e.stopPropagation();
            if (isPreview) e.preventDefault();
          }}
          className={cls}
        >
          <span>{ctaText}</span>
          <ArrowIcon className="w-3 h-3" />
        </a>
      );
    }
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (!isPreview) onCtaClick(banner);
        }}
        className={`${cls} ${isPreview ? 'cursor-default' : 'cursor-pointer'}`}
      >
        <span>{ctaText}</span>
        <ArrowIcon className="w-3 h-3" />
      </button>
    );
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{ backgroundColor: bgColor }}
      onClick={() => {
        if (isPreview) return;
        if (isExternalUrl && bannerHref !== '#') return;
        onCtaClick(banner);
      }}
      className={`relative w-full aspect-[4/5] rounded-[16px] overflow-hidden flex flex-col p-3.5 sm:p-4 shadow-sm border border-black/[0.06] dark:border-white/[0.08] ${
        isPreview ? 'cursor-default' : 'cursor-pointer'
      }`}
    >
      {hasBgImage && resolvedBg && (
        <>
          {resolvedBg.startsWith('safqa-visual://') ? (
            <SneakerImage
              src={resolvedBg}
              alt={title || ''}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
          ) : (
            <img
              src={resolvedBg}
              alt={title || ''}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
          )}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(to bottom, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.34) 45%, rgba(0,0,0,0.48) 100%)',
            }}
          />
        </>
      )}

      {/* Top Title Header */}
      {(showText || showCta) && (
        <div className="relative z-10 flex items-start justify-between gap-2.5 mb-3 shrink-0">
          <div className="min-w-0 flex-1 space-y-1">
            {showText && badge && (
              <span
                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  darkSurface
                    ? 'bg-white/20 text-white'
                    : 'bg-[#121211]/10 text-[#121211]'
                }`}
              >
                {badge}
              </span>
            )}
            {showText && title && (
              <h3
                style={{ color: textColor }}
                className="font-display font-extrabold text-[17px] sm:text-[19px] leading-snug line-clamp-2"
              >
                {title}
              </h3>
            )}
          </div>
          {renderHeaderAction()}
        </div>
      )}

      {/* 2x2 Products Grid */}
      <div className="relative z-10 flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-2.5">
        {products.length > 0 ? (
          products.slice(0, 4).map((product) => (
            <CategoryProductTile
              key={product.id}
              product={product}
              isPreview={isPreview}
              isDarkCard={darkSurface}
              formatPrice={formatPrice}
              onOpenProduct={onOpenProduct}
            />
          ))
        ) : (
          <div className="col-span-2 row-span-2 rounded-xl bg-black/10 flex flex-col items-center justify-center gap-1.5 text-center p-4">
            <ShoppingBag
              className="w-6 h-6 opacity-60"
              style={{ color: textColor }}
            />
            <span
              className="text-xs font-bold opacity-80"
              style={{ color: textColor }}
            >
              {isRtl
                ? 'لا توجد منتجات متاحة حالياً لهذا البانر'
                : 'No products available for this banner yet'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const PortraitImageBannerCard: React.FC<{
  banner: Banner;
  isRtl: boolean;
  isPreview: boolean;
  onCtaClick: (banner: Banner) => void;
}> = ({ banner, isRtl, isPreview, onCtaClick }) => {
  const isFullImage = banner.bannerType === 'full_image';
  const portraitUrl = (banner.mobileImageUrl || '').trim();
  const fullUrl = (banner.fullImageUrl || '').trim();
  const rawImgUrl = portraitUrl || (isFullImage ? fullUrl || banner.imageUrl : banner.imageUrl);
  const useCoverFull = Boolean(portraitUrl) || isFullImage;

  const resolvedDirect = useResolvedAssetUrl(useCoverFull ? rawImgUrl || undefined : undefined);
  const resolvedCutout = useBannerCutoutUrl(useCoverFull ? undefined : rawImgUrl || undefined);
  const resolvedImg = useCoverFull ? resolvedDirect : resolvedCutout;

  const bgColor = banner.bgColor || '#FEB401';
  const isDarkBg = useCoverFull || isDarkHex(bgColor);
  const textColor = useCoverFull
    ? '#FFFFFF'
    : banner.textColor || (isDarkBg ? '#FFFFFF' : '#121211');

  const showText = banner.showText !== false;
  const showCta = banner.showCta !== false;
  const badge = (isRtl ? banner.badgeAr : banner.badgeEn) || banner.badgeAr || banner.badgeEn;
  const title = (isRtl ? banner.titleAr : banner.titleEn) || banner.titleAr || banner.titleEn;
  const subtitle =
    (isRtl ? banner.subtitleAr : banner.subtitleEn) || banner.subtitleAr || banner.subtitleEn;
  const ctaText = (isRtl ? banner.ctaAr : banner.ctaEn) || (isRtl ? 'تسوق الآن' : 'Shop Now');
  const ArrowIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const isExternalUrl = banner.destinationType === 'url';
  const bannerHref = isExternalUrl ? sanitizeExternalUrl(banner.destinationValue) : '';
  const isInternalRelative = bannerHref.startsWith('/');
  const hasOverlayContent = (showText && (badge || title || subtitle)) || showCta;

  const cardInner = (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{ backgroundColor: bgColor }}
      className="relative w-full aspect-[4/5] rounded-[16px] overflow-hidden shadow-sm border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between"
    >
      {useCoverFull ? (
        resolvedImg ? (
          resolvedImg.startsWith('safqa-visual://') ? (
            <SneakerImage
              src={resolvedImg}
              alt={title || ''}
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />
          ) : (
            <img
              src={resolvedImg}
              alt={title || ''}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />
          )
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[var(--text-muted)]">
            <ImagePlus className="w-8 h-8 opacity-40" />
          </div>
        )
      ) : (
        <div className="flex-1 min-h-0 flex items-center justify-center p-5 pb-2 relative z-10">
          {resolvedImg ? (
            resolvedImg.startsWith('safqa-visual://') ? (
              <SneakerImage
                src={resolvedImg}
                alt={title || ''}
                className="w-full h-full object-contain drop-shadow-md select-none pointer-events-none"
              />
            ) : (
              <img
                src={resolvedImg}
                alt={title || ''}
                loading="lazy"
                className="w-full h-full object-contain drop-shadow-md select-none pointer-events-none"
              />
            )
          ) : (
            <ImagePlus className="w-8 h-8 opacity-40" style={{ color: textColor }} />
          )}
        </div>
      )}

      {/* Bottom Scrim when full-bleed image has text/CTA */}
      {useCoverFull && hasOverlayContent && (
        <div
          className="absolute inset-x-0 bottom-0 h-[55%] pointer-events-none z-[1]"
          style={{
            background:
              'linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.38) 55%, rgba(0,0,0,0) 100%)',
          }}
        />
      )}

      {hasOverlayContent && (
        <div
          className={`relative z-10 p-4 space-y-2 ${
            useCoverFull ? 'mt-auto' : 'pt-2'
          }`}
        >
          {showText && badge && (
            <span
              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                isDarkBg
                  ? 'bg-white/20 text-white backdrop-blur-xs'
                  : 'bg-[#121211]/10 text-[#121211]'
              }`}
            >
              {badge}
            </span>
          )}
          {showText && title && (
            <h3
              style={{ color: textColor }}
              className="font-display font-extrabold text-[19px] sm:text-[22px] leading-tight line-clamp-2"
            >
              {title}
            </h3>
          )}
          {showText && subtitle && (
            <p
              style={{ color: textColor }}
              className="text-xs opacity-90 leading-snug line-clamp-2"
            >
              {subtitle}
            </p>
          )}
          {showCta && (
            <div className="pt-1">
              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold shadow-xs ${
                  useCoverFull
                    ? 'bg-white text-[#121211]'
                    : 'bg-[#121211] text-white'
                }`}
              >
                <span>{ctaText}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (isExternalUrl && bannerHref !== '#') {
    return (
      <a
        href={bannerHref}
        target={isInternalRelative ? '_self' : '_blank'}
        rel={isInternalRelative ? undefined : 'noopener noreferrer'}
        aria-label={title || ctaText || (isRtl ? 'عرض البانر' : 'View banner')}
        onClick={(e) => {
          if (isPreview) e.preventDefault();
        }}
        className={`block w-full focus:outline-none ${isPreview ? 'cursor-default' : 'cursor-pointer'}`}
      >
        {cardInner}
      </a>
    );
  }

  return (
    <button
      type="button"
      aria-label={title || ctaText || (isRtl ? 'عرض البانر' : 'View banner')}
      onClick={() => {
        if (!isPreview) onCtaClick(banner);
      }}
      className={`block w-full text-start focus:outline-none ${isPreview ? 'cursor-default' : 'cursor-pointer'}`}
    >
      {cardInner}
    </button>
  );
};

export const CategoryBannerRow: React.FC<CategoryBannerRowProps> = ({
  categoryId = 'all',
  banners: bannersOverride,
  exactCategoryOnly = false,
  includeGlobal = false,
  forceViewport,
  isPreview = false,
  className = '',
}) => {
  const {
    banners: storeBanners,
    products,
    productMatchesCategory,
    formatPrice,
    navigate,
    selectDepartment,
    isRtl,
  } = useStore();

  const todayIso = useMemo(() => getLocalTodayIso(), []);

  const visibleBanners = useMemo(() => {
    if (bannersOverride) {
      return bannersOverride.slice(0, 12);
    }
    const target = (categoryId || 'all').trim();
    return [...storeBanners]
      .filter((b) => {
        if (!b.active) return false;
        if (!isBannerWithinSchedule(b, todayIso)) return false;
        const bCat = (b.categoryId || 'all').trim();
        if (exactCategoryOnly) {
          return bCat === target;
        }
        if (target === 'all') {
          return bCat === 'all';
        }
        return bCat === target || (includeGlobal && bCat === 'all');
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }, [bannersOverride, categoryId, exactCategoryOnly, includeGlobal, storeBanners, todayIso]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.active && p.status !== 'draft'),
    [products]
  );

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    activeProducts.forEach((p) => map.set(p.id, p));
    return map;
  }, [activeProducts]);

  const resolveBannerProducts = useCallback(
    (banner: Banner): Product[] => {
      const result: Product[] = [];
      const seen = new Set<string>();

      // 1) Chosen products first
      if (Array.isArray(banner.productIds)) {
        for (const pid of banner.productIds) {
          const found = productById.get(pid);
          if (found && !seen.has(found.id)) {
            seen.add(found.id);
            result.push(found);
          }
          if (result.length >= 4) return result;
        }
      }

      // 2) Auto-fill from banner's category (or row's categoryId)
      const catTarget =
        (banner.categoryId && banner.categoryId !== 'all'
          ? banner.categoryId
          : categoryId) || 'all';
      const pool =
        catTarget && catTarget !== 'all'
          ? activeProducts.filter((p) => productMatchesCategory(p, catTarget))
          : activeProducts;

      const sortedPool = [...pool].sort(
        (a, b) =>
          Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
          (b.soldCount || 0) - (a.soldCount || 0)
      );

      for (const p of sortedPool) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          result.push(p);
        }
        if (result.length >= 4) return result;
      }

      return result;
    },
    [activeProducts, categoryId, productById, productMatchesCategory]
  );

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
      const fallbackCat =
        banner.categoryId && banner.categoryId !== 'all'
          ? banner.categoryId
          : categoryId && categoryId !== 'all'
          ? categoryId
          : 'All';
      selectDepartment(fallbackCat, { navigateTo: 'collections' });
    },
    [categoryId, navigate, selectDepartment]
  );

  const handleOpenProduct = useCallback(
    (productId: string) => {
      navigate('product', { productId });
    },
    [navigate]
  );

  if (visibleBanners.length === 0) return null;

  const isSingle = visibleBanners.length === 1;
  const count = visibleBanners.length;
  const isForcedMobile = forceViewport === 'mobile';
  const isForcedDesktop = forceViewport === 'desktop';

  const singleWrapperClass = isForcedMobile
    ? 'w-full'
    : isForcedDesktop
    ? 'w-full max-w-[380px] mx-auto'
    : 'w-full md:max-w-[420px]';

  const slideWidthClass = isForcedMobile
    ? 'w-[86%] shrink-0 snap-start'
    : isForcedDesktop
    ? count === 2
      ? 'w-[calc((100%-12px)/2)] shrink-0 snap-start'
      : 'w-[calc((100%-24px)/3)] shrink-0 snap-start'
    : count === 2
    ? 'w-[86%] md:w-[calc((100%-12px)/2)] shrink-0 snap-start'
    : 'w-[86%] md:w-[calc((100%-12px)/2)] lg:w-[calc((100%-24px)/3)] shrink-0 snap-start';

  const renderCard = (banner: Banner) => {
    if (banner.bannerType === 'products') {
      return (
        <ProductsBannerCard
          banner={banner}
          products={resolveBannerProducts(banner)}
          isRtl={isRtl}
          isPreview={isPreview}
          formatPrice={formatPrice}
          onCtaClick={handleCtaClick}
          onOpenProduct={handleOpenProduct}
        />
      );
    }
    return (
      <PortraitImageBannerCard
        banner={banner}
        isRtl={isRtl}
        isPreview={isPreview}
        onCtaClick={handleCtaClick}
      />
    );
  };

  if (isSingle) {
    return (
      <div className={`w-full overflow-x-clip ${className}`}>
        <div className={singleWrapperClass}>{renderCard(visibleBanners[0])}</div>
      </div>
    );
  }

  return (
    <div className={`w-full overflow-x-clip ${className}`}>
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden touch-pan-x"
      >
        {visibleBanners.map((banner) => (
          <div key={banner.id} className={slideWidthClass}>
            {renderCard(banner)}
          </div>
        ))}
      </div>
    </div>
  );
};
