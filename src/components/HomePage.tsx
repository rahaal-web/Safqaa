import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  LayoutGrid,
  LayoutList,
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
import { ProductCard } from './ProductCard';
import { SafqaCategoriesButton } from './SafqaCategoriesButton';
import { SneakerCarouselShowcase } from './SneakerCarouselShowcase';
import { SneakerImage } from './SneakerImage';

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
  return (
    <>
      {renderCategoryIcon(cat.iconName, 'w-5 h-5', {
        color: forceLightIcon ? '#FFFFFF' : cat.accentColor || '#DF1B33',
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

  const bgStyle: React.CSSProperties =
    cat.backgroundMode === 'color'
      ? { backgroundColor: cat.backgroundValue || '#FFFFFF' }
      : cat.backgroundMode === 'preset'
      ? { backgroundImage: preset.cssGradient }
      : {};

  return (
    <button
      type="button"
      onClick={onSelect}
      style={bgStyle}
      className="relative overflow-hidden border border-neutral-200/80 hover:border-[#DF1B33] rounded-2xl p-4 text-start transition-all hover:shadow-sm cursor-pointer flex items-center justify-between gap-3"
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
              : `${cat.accentColor || '#DF1B33'}18`,
          }}
        >
          <CategoryCardVisual cat={cat} forceLightIcon={dark} />
        </div>
        <div className="min-w-0">
          <span
            className={`font-display font-bold text-sm block truncate ${
              dark ? 'text-white' : 'text-[#111114]'
            }`}
          >
            {isRtl ? cat.nameAr : cat.nameEn}
          </span>
          <span
            className={`text-xs tabular-nums ${
              dark ? 'text-white/80' : 'text-neutral-500'
            }`}
          >
            {count} {itemsLabel}
          </span>
        </div>
      </div>
      <ArrowIcon
        className={`relative z-10 w-4 h-4 shrink-0 ${
          dark ? 'text-white/80' : 'text-neutral-400'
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
    setProductDisplayMode,
    catalogLoading,
    catalogSeeded,
    hasPermission,
    publishLaunchCatalog,
    getCategoryLabel,
    productMatchesCategory,
    selectDepartment,
    formatPrice,
    navigate,
    t,
    isRtl,
  } = useStore();

  const [offerIdx, setOfferIdx] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [homeQuery, setHomeQuery] = useState('');

  const activeOffers = useMemo(
    () =>
      offers
        .filter((o) => o.active)
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)),
    [offers]
  );

  const currentOffer = activeOffers[offerIdx] || activeOffers[0];
  const heroProduct = useMemo(() => {
    if (!currentOffer) return products[0];
    if (currentOffer.productId) {
      const match = products.find((p) => p.id === currentOffer.productId);
      if (match) return match;
    }
    if (currentOffer.productIds && currentOffer.productIds.length > 0) {
      const match = products.find((p) => currentOffer.productIds?.includes(p.id));
      if (match) return match;
    }
    return currentOffer.offerType === 'standalone' ? undefined : products[0];
  }, [currentOffer, products]);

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
        ? storeConfig.homeSections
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
      case 'hero_offers':
        return (
          <section key="hero_offers" aria-label={t.home.newCollection}>
            <div className="mb-4 flex items-end justify-between gap-3 flex-wrap">
              <div>
                <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[#111114] tracking-tight text-balance">
                  {t.home.newCollection}
                </h1>
                <p className="text-sm text-neutral-500 mt-0.5">{t.home.originalDrop}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="inline-flex items-center bg-[#F5F5F7] rounded-full p-1 border border-neutral-200">
                  <button
                    type="button"
                    onClick={() => setProductDisplayMode('list')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      productDisplayMode === 'list'
                        ? 'bg-[#111114] text-white'
                        : 'text-neutral-600'
                    }`}
                  >
                    <LayoutList className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.collections.listView}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductDisplayMode('grid')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      productDisplayMode === 'grid'
                        ? 'bg-[#111114] text-white'
                        : 'text-neutral-600'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.collections.gridView}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('collections', { category: 'All' })}
                  className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer"
                >
                  <span>{t.home.exploreAll}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activeProducts.length > 0 && (
              <div className="mb-6">
                <SneakerCarouselShowcase
                  products={activeProducts.slice(0, 8)}
                  originId="home-carousel"
                />
              </div>
            )}

            <div className="bg-[#F5F5F7] rounded-3xl p-6 sm:p-10 relative overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentOffer?.id || 'default-hero'}
                  initial={{ opacity: 0, x: isRtl ? -18 : 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: isRtl ? 18 : -18 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center"
                >
                  <div className="space-y-4 z-10">
                    <p className="text-xs font-medium text-neutral-500">
                      {currentOffer?.code
                        ? `${t.home.featuredDrop} · ${t.home.code} ${currentOffer.code} (${currentOffer.discountPercent}% ${t.home.off})`
                        : currentOffer?.discountPercent
                        ? `${t.home.featuredDrop} · ${currentOffer.discountPercent}% ${t.home.off}`
                        : t.home.featuredDrop}
                    </p>
                    <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-[#111114] tracking-tight text-balance">
                      {currentOffer?.title || heroProduct?.name || 'Safqa Featured'}
                    </h2>
                    <p className="text-sm sm:text-base text-neutral-600 max-w-md">
                      {currentOffer?.subtitle || heroProduct?.subtitle}
                    </p>
                    {currentOffer?.specialPrice ? (
                      <p className="font-display font-extrabold text-lg text-[#DF1B33] tabular-nums">
                        {t.offer.specialPrice}: {formatPrice(currentOffer.specialPrice)}
                      </p>
                    ) : null}

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (heroProduct) {
                            navigate('product', {
                              productId: heroProduct.id,
                              layoutOrigin: 'home-carousel',
                            });
                          } else if (currentOffer) {
                            navigate('offer', { offerId: currentOffer.id });
                          } else {
                            navigate('collections');
                          }
                        }}
                        className="px-6 py-3 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>{t.home.shopNow}</span>
                        <ArrowIcon className="w-4 h-4" />
                      </button>

                      {currentOffer && (
                        <button
                          type="button"
                          onClick={() => navigate('offer', { offerId: currentOffer.id })}
                          className="px-5 py-3 rounded-full bg-white text-[#111114] text-sm font-semibold border border-neutral-200 hover:border-[#DF1B33] hover:text-[#DF1B33] transition-colors cursor-pointer"
                        >
                          {t.home.viewOffer}
                        </button>
                      )}

                      {currentOffer?.category && currentOffer.category !== 'All' && (
                        <button
                          type="button"
                          onClick={() =>
                            selectDepartment(currentOffer.category!, {
                              navigateTo: 'collections',
                            })
                          }
                          className="px-4 py-3 rounded-full bg-white/70 text-neutral-700 text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
                        >
                          {t.home.viewCat} {getCategoryLabel(currentOffer.category)}
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    onClick={() => {
                      if (currentOffer) {
                        navigate('offer', { offerId: currentOffer.id });
                      } else if (heroProduct) {
                        navigate('product', {
                          productId: heroProduct.id,
                          layoutOrigin: 'home-carousel',
                        });
                      }
                    }}
                    className="flex items-center justify-center cursor-pointer"
                  >
                    <div className="w-full max-w-md aspect-[4/3] rounded-3xl overflow-hidden bg-[#EAECEF] shadow-sm">
                      <SneakerImage
                        src={currentOffer?.bannerImage || heroProduct?.images[0] || ''}
                        alt={currentOffer?.title || 'Safqa Featured Offer'}
                        fallbackLabel={currentOffer?.title || 'Safqa'}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {activeOffers.length > 1 && (
              <div className="flex items-center justify-center gap-2 mt-4">
                {activeOffers.map((offer, idx) => (
                  <button
                    key={offer.id}
                    type="button"
                    onClick={() => setOfferIdx(idx)}
                    aria-label={`View offer ${offer.title}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === offerIdx
                        ? 'w-5 bg-[#DF1B33]'
                        : 'w-2 bg-neutral-300 hover:bg-neutral-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </section>
        );

      case 'categories':
        if (homeCategories.length === 0) return null;
        return (
          <section key="categories" aria-label={t.home.shopByCategory} className="space-y-4">
            <div className="flex items-end justify-between">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111114]">
                {t.home.shopByCategory}
              </h2>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer"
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
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111114]">
                  {t.home.todaysDeals}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">{t.home.todaysDealsSub}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeOffers.map((offer) => (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => navigate('offer', { offerId: offer.id })}
                  className="group bg-white rounded-3xl p-4 border border-neutral-100 shadow-[0_6px_24px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(0,0,0,0.08)] transition-all text-start flex items-center gap-4 cursor-pointer"
                >
                  <div className="w-24 h-20 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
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
                        <span className="px-2 py-0.5 rounded-md bg-[#DF1B33] text-white text-[10px] font-bold">
                          -{offer.discountPercent}%
                        </span>
                      )}
                      {offer.code && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F5F7] text-[#111114] text-[10px] font-mono font-bold">
                          <Tag className="w-2.5 h-2.5 text-[#DF1B33]" />
                          {offer.code}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-sm text-[#111114] truncate">
                      {offer.title}
                    </h3>
                    <p className="text-xs text-neutral-500 line-clamp-1">{offer.subtitle}</p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DF1B33]">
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
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111114]">
                  {t.home.latestProducts}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">{t.home.latestProductsSub}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer"
              >
                <span>{t.home.seeAll}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>

            {catalogLoading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-72 rounded-3xl bg-[#F5F5F7] animate-pulse" />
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
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111114]">
                  {t.home.bestSellers}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">{t.home.bestSellersSub}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer"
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
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111114]">
                  {t.home.featuredProducts}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">{t.home.featuredProductsSub}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('collections', { category: 'All' })}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer"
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
                          backgroundColor: `${cat.accentColor || '#DF1B33'}14`,
                        }}
                      >
                        <CategoryCardVisual cat={cat} />
                      </div>
                      <div>
                        <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111114]">
                          {isRtl ? cat.nameAr : cat.nameEn}
                        </h2>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {isRtl ? cat.descriptionAr : cat.descriptionEn}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectDepartment(cat.id, { navigateTo: 'collections' })}
                      className="inline-flex items-center gap-1 text-sm font-medium text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer shrink-0"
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
            className="flex-1 sm:flex-initial inline-flex items-center justify-between sm:justify-start gap-2 px-4 py-2.5 h-11 rounded-full bg-[#F5F5F7] hover:bg-neutral-200/80 transition-colors text-xs font-semibold text-[#111114] shrink-0 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-[#DF1B33] shrink-0" />
              <span className="text-neutral-500 hidden lg:inline">{t.nav.deliverTo}:</span>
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
          <Search className="w-4 h-4 text-neutral-400 absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={homeQuery}
            onChange={(e) => setHomeQuery(e.target.value)}
            placeholder={t.home.searchPlaceholder}
            className="w-full h-11 ps-11 pe-4 rounded-full bg-[#F5F5F7] border border-transparent focus:border-[#DF1B33] focus:bg-white text-xs sm:text-sm text-[#111114] placeholder:text-neutral-400 focus:outline-none transition-all"
          />
        </form>
      </div>

      {/* Admin One-Time Catalog Publish Prompt */}
      {hasPermission('manageProducts') && !catalogSeeded && (
        <div className="bg-[#111114] text-white rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#DF1B33]" />
              {t.home.publishTitle}
            </h2>
            <p className="text-xs text-neutral-300">{t.home.publishDesc}</p>
          </div>
          <button
            type="button"
            disabled={publishing}
            onClick={handlePublish}
            className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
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
