import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  MapPin,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { DEFAULT_HOME_SECTIONS } from '../data/catalogSeed';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Category, HomeSectionId } from '../types/store';
import {
  getPresetConfig,
  getResponsiveProductGridClass,
  isCategoryHeaderDark,
} from '../utils/categoryDesign';
import { renderCategoryIcon } from '../utils/categoryIcons';
import { OfferBannerCarousel } from './OfferBannerCarousel';
import { ProductCard } from './ProductCard';
import { SafqaCategoriesButton } from './SafqaCategoriesButton';
import { SneakerImage } from './SneakerImage';

const isBrandAccentHex = (hex?: string) => {
  const clean = (hex || '').trim().toUpperCase();
  return !clean || clean === '#DF1B33' || clean === '#FEB401';
};

const CategoryCardVisual: React.FC<{ cat: Category; forceLightIcon?: boolean }> = ({
  cat,
  forceLightIcon = false,
}) => {
  const resolvedIconUrl = useResolvedAssetUrl(cat.iconUrl);
  if (resolvedIconUrl) {
    return (
      <img
        src={resolvedIconUrl}
        alt={cat.nameEn}
        className="w-6 h-6 object-contain shrink-0"
      />
    );
  }
  const iconColor = forceLightIcon
    ? '#FFFFFF'
    : isBrandAccentHex(cat.accentColor)
    ? 'var(--brand-on-primary)'
    : cat.accentColor;
  return (
    <>
      {renderCategoryIcon(cat.iconName, 'w-5 h-5', {
        color: iconColor,
      })}
    </>
  );
};

const HomeCategoryTile: React.FC<{
  cat: Category;
  count: number;
  isRtl: boolean;
  itemsLabel: string;
  onSelect: () => void;
}> = ({ cat, count, isRtl, itemsLabel, onSelect }) => {
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const resolvedBgImg = useResolvedAssetUrl(
    cat.backgroundMode === 'image' ? cat.backgroundValue || cat.bannerImage : undefined
  );
  const preset = getPresetConfig(cat.backgroundPreset);
  const dark = isCategoryHeaderDark(cat);
  const rawColor = (cat.backgroundValue || '').trim().toUpperCase();
  const isCustomColor =
    cat.backgroundMode === 'color' && rawColor && rawColor !== '#FFFFFF' && rawColor !== '#FFF';

  const bgStyle: React.CSSProperties = isCustomColor
    ? { backgroundColor: cat.backgroundValue }
    : cat.backgroundMode === 'preset'
    ? { backgroundImage: preset.cssGradient }
    : {};

  const usesLightCardSurface = !dark && !isCustomColor && cat.backgroundMode !== 'preset';

  return (
    <button
      type="button"
      onClick={onSelect}
      style={bgStyle}
      className={`relative overflow-hidden border border-[var(--border-color)] hover:border-[var(--brand-primary)] rounded-2xl p-4 text-start transition-all hover:shadow-sm cursor-pointer flex items-center justify-between gap-3 ${
        usesLightCardSurface ? 'bg-[var(--bg-card)]' : ''
      }`}
    >
      {cat.backgroundMode === 'image' && resolvedBgImg && (
        <>
          <img
            src={resolvedBgImg}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            style={{
              opacity: Math.min(1, Math.max(0.2, (cat.backgroundOpacity ?? 80) / 100)),
              filter: cat.backgroundBlur ? `blur(${cat.backgroundBlur}px)` : undefined,
            }}
          />
          <div className="absolute inset-0 bg-black/50" />
        </>
      )}

      <div className="relative z-10 flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: dark
              ? 'rgba(255,255,255,0.16)'
              : isBrandAccentHex(cat.accentColor)
              ? 'var(--brand-primary)'
              : `${cat.accentColor}18`,
          }}
        >
          <CategoryCardVisual cat={cat} forceLightIcon={dark} />
        </div>
        <div className="min-w-0">
          <span
            className={`font-display font-bold text-sm block truncate ${
              dark
                ? 'text-white'
                : usesLightCardSurface
                ? 'text-[var(--text-primary)]'
                : 'text-[#111114]'
            }`}
          >
            {isRtl ? cat.nameAr : cat.nameEn}
          </span>
          <span
            className={`text-xs tabular-nums ${
              dark
                ? 'text-white/80'
                : usesLightCardSurface
                ? 'text-[var(--text-muted)]'
                : 'text-neutral-600'
            }`}
          >
            {count} {itemsLabel}
          </span>
        </div>
      </div>
      <ArrowIcon
        className={`relative z-10 w-4 h-4 shrink-0 ${
          dark
            ? 'text-white/80'
            : usesLightCardSurface
            ? 'text-[var(--text-muted)]'
            : 'text-neutral-500'
        }`}
      />
    </button>
  );
};

export const HomePage: React.FC = () => {
  const {
    products,
    offers,
    activeCategories,
    selectedCountry,
    userProfile,
    storeConfig,
    productDisplayMode,
    catalogLoading,
    catalogSeeded,
    hasPermission,
    publishLaunchCatalog,
    productMatchesCategory,
    selectDepartment,
    navigate,
    t,
    isRtl,
  } = useStore();

  const [publishing, setPublishing] = useState(false);
  const [homeQuery, setHomeQuery] = useState('');

  const activeOffers = useMemo(
    () =>
      offers
        .filter((o) => o.active)
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)),
    [offers]
  );

  const activeProducts = useMemo(
    () =>
      products
        .filter((p) => p.active && p.status !== 'draft')
        .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)),
    [products]
  );

  const desktopCols = storeConfig.gridColsDesktop || 4;
  const mobileCols = storeConfig.gridColsMobile === 3 ? 3 : 2;
  const gridClass = getResponsiveProductGridClass(productDisplayMode, mobileCols, desktopCols);
  const isDense = productDisplayMode === 'grid' && (mobileCols === 3 || desktopCols >= 5);
  const shelfCap = Math.max(4, desktopCols);

  const bestSellers = useMemo(
    () =>
      [...activeProducts]
        .sort((a, b) => {
          const bs = Number(b.bestSeller) - Number(a.bestSeller);
          if (bs !== 0) return bs;
          return (b.soldCount || 0) - (a.soldCount || 0);
        })
        .slice(0, shelfCap),
    [activeProducts, shelfCap]
  );

  const latestProducts = useMemo(
    () => [...activeProducts].reverse().slice(0, shelfCap),
    [activeProducts, shelfCap]
  );

  const featuredProducts = useMemo(
    () => activeProducts.filter((p) => p.featured).slice(0, shelfCap),
    [activeProducts, shelfCap]
  );

  const homeCategories = useMemo(
    () => activeCategories.filter((c) => c.showOnHome),
    [activeCategories]
  );

  const orderedSections = useMemo(() => {
    const raw =
      storeConfig.homeSections && storeConfig.homeSections.length > 0
        ? storeConfig.homeSections.filter((s) => (s.id as string) !== 'hero_offers')
        : DEFAULT_HOME_SECTIONS;
    return [...raw]
      .filter((s) => s.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [storeConfig.homeSections]);

  const defaultAddr =
    userProfile?.addresses?.find((a) => a.isDefault) || userProfile?.addresses?.[0];

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await publishLaunchCatalog();
    } finally {
      setPublishing(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('search', { search: homeQuery });
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const renderSection = (sectionId: HomeSectionId) => {
    switch (sectionId) {
      case 'categories':
        if (homeCategories.length === 0) return null;
        return (
          <section key="categories" aria-label={t.home.shopByCategory} className="space-y-4">
            <div className="flex items-end justify-between">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)]">
                {t.home.shopByCategory}
              </h2>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--brand-primary-soft)] px-2.5 py-1 rounded-full transition-colors cursor-pointer"
              >
                <span>{t.home.seeAll}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {homeCategories.map((cat) => {
                const count = activeProducts.filter((p) =>
                  productMatchesCategory(p, cat.id)
                ).length;
                return (
                  <HomeCategoryTile
                    key={cat.id}
                    cat={cat}
                    count={count}
                    isRtl={isRtl}
                    itemsLabel={t.home.itemsCount}
                    onSelect={() => selectDepartment(cat.id, { navigateTo: 'collections' })}
                  />
                );
              })}
            </div>
          </section>
        );

      case 'todays_deals':
        if (activeOffers.length === 0) return null;
        return (
          <section key="todays_deals" aria-label={t.home.todaysDeals} className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)]">
                  {t.home.todaysDeals}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{t.home.todaysDealsSub}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeOffers.map((offer) => (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => navigate('offer', { offerId: offer.id })}
                  className="group bg-[var(--bg-card)] rounded-3xl p-4 border border-[var(--border-color)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-elevated)] transition-all text-start flex items-center gap-4 cursor-pointer"
                >
                  <div className="w-24 h-20 rounded-2xl bg-[var(--bg-elevated)] overflow-hidden shrink-0">
                    <SneakerImage
                      src={offer.bannerImage || ''}
                      alt={offer.title}
                      fallbackLabel={offer.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      {offer.discountPercent > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
                          -{offer.discountPercent}%
                        </span>
                      )}
                      {offer.code && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-input)] text-[var(--text-primary)] text-[10px] font-mono font-bold">
                          <Tag className="w-2.5 h-2.5 text-[var(--text-primary)]" />
                          {offer.code}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                      {offer.title}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] line-clamp-1">{offer.subtitle}</p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-primary)] bg-[var(--brand-primary-soft)] px-2 py-0.5 rounded-full">
                      <span>{t.home.viewOffer}</span>
                      <ChevronRight className={`w-3 h-3 ${isRtl ? 'rotate-180' : ''}`} />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        );

      case 'latest_products':
        return (
          <section key="latest_products" aria-label={t.home.latestProducts}>
            <div className="flex items-end justify-between mb-5">
              <div>
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)]">
                  {t.home.latestProducts}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{t.home.latestProductsSub}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--brand-primary-soft)] px-2.5 py-1 rounded-full transition-colors cursor-pointer"
              >
                <span>{t.home.seeAll}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>

            {catalogLoading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-72 rounded-3xl bg-[var(--bg-elevated)] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className={gridClass}>
                {latestProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    originId="home-latest"
                    viewMode={productDisplayMode}
                    dense={isDense}
                  />
                ))}
              </div>
            )}
          </section>
        );

      case 'best_sellers':
        return (
          <section key="best_sellers" aria-label={t.home.bestSellers}>
            <div className="flex items-end justify-between mb-5">
              <div>
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)]">
                  {t.home.bestSellers}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{t.home.bestSellersSub}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--brand-primary-soft)] px-2.5 py-1 rounded-full transition-colors cursor-pointer"
              >
                <span>{t.home.seeAll}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>

            <div className={gridClass}>
              {bestSellers.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  originId="home-bestsellers"
                  viewMode={productDisplayMode}
                  dense={isDense}
                />
              ))}
            </div>
          </section>
        );

      case 'featured_products':
        if (featuredProducts.length === 0) return null;
        return (
          <section key="featured_products" aria-label={t.home.featuredProducts}>
            <div className="flex items-end justify-between mb-5">
              <div>
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)]">
                  {t.home.featuredProducts}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{t.home.featuredProductsSub}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--brand-primary-soft)] px-2.5 py-1 rounded-full transition-colors cursor-pointer"
              >
                <span>{t.home.seeAll}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>
            <div className={gridClass}>
              {featuredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  originId="home-featured"
                  viewMode={productDisplayMode}
                  dense={isDense}
                />
              ))}
            </div>
          </section>
        );

      case 'category_shelves':
        return (
          <div key="category_shelves" className="space-y-10">
            {activeCategories.map((cat) => {
              const catProducts = activeProducts
                .filter((p) => productMatchesCategory(p, cat.id))
                .slice(0, shelfCap);
              if (catProducts.length === 0) return null;
              return (
                <section key={cat.id} aria-label={isRtl ? cat.nameAr : cat.nameEn}>
                  <div className="flex items-end justify-between mb-5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: isBrandAccentHex(cat.accentColor)
                            ? 'var(--brand-primary)'
                            : `${cat.accentColor}14`,
                        }}
                      >
                        <CategoryCardVisual cat={cat} />
                      </div>
                      <div>
                        <h2 className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)]">
                          {isRtl ? cat.nameAr : cat.nameEn}
                        </h2>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          {isRtl ? cat.descriptionAr : cat.descriptionEn}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectDepartment(cat.id, { navigateTo: 'collections' })}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--brand-primary-soft)] px-2.5 py-1 rounded-full transition-colors cursor-pointer shrink-0"
                    >
                      <span>{t.home.seeAll}</span>
                      <ArrowIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className={gridClass}>
                    {catProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        originId={`home-shelf-${cat.id}`}
                        viewMode={productDisplayMode}
                        dense={isDense}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-8">
      {/* Top Bar: Delivery Location + Safqa Categories Button + Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('location')}
            className="flex-1 sm:flex-initial inline-flex items-center justify-between sm:justify-start gap-2 px-4 py-2.5 h-11 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] transition-colors text-xs font-semibold text-[var(--text-primary)] shrink-0 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </span>
              <span className="text-[var(--text-muted)] hidden lg:inline">{t.nav.deliverTo}:</span>
              <span className="truncate max-w-[140px]">
                {selectedCountry.flag}{' '}
                {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
                {defaultAddr?.city ? ` · ${defaultAddr.city}` : ''}
              </span>
            </span>
          </button>

          <SafqaCategoriesButton variant="bar" className="shrink-0" />
        </div>

        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={homeQuery}
            onChange={(e) => setHomeQuery(e.target.value)}
            placeholder={t.home.searchPlaceholder}
            className="w-full h-11 ps-11 pe-4 rounded-full bg-[var(--bg-input)] border border-transparent focus:border-[var(--brand-primary)] focus:bg-[var(--bg-card)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all"
          />
        </form>
      </div>

      {/* Storefront Offer Banners Carousel */}
      <OfferBannerCarousel categoryId="home" />

      {/* Admin One-Time Catalog Publish Prompt */}
      {hasPermission('manageProducts') && !catalogSeeded && (
        <div className="bg-[#18181F] text-white border border-[var(--border-color)] rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--brand-primary)]" />
              {t.home.publishTitle}
            </h2>
            <p className="text-xs text-neutral-300">{t.home.publishDesc}</p>
          </div>
          <button
            type="button"
            disabled={publishing}
            onClick={handlePublish}
            className="px-5 py-2.5 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {publishing ? t.home.publishing : t.home.publishBtn}
          </button>
        </div>
      )}

      {/* Unified Multi-Category Home Storefront */}
      <div className="space-y-8">
        {orderedSections.map((sec) => renderSection(sec.id))}
      </div>
    </div>
  );
};
