import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Heart,
  MapPin,
  Search,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DEFAULT_HOME_SECTIONS } from '../data/catalogSeed';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Category, HomeSectionId } from '../types/store';
import {
  getPresetConfig,
  getResponsiveProductGridClass,
  isCategoryHeaderDark,
  resolveCategoryHeroConfig,
} from '../utils/categoryDesign';
import { getDefaultCartVariant, getMeaningfulProductColors } from '../utils/categoryFields';
import { renderCategoryIcon } from '../utils/categoryIcons';
import { ProductCard } from './ProductCard';
import { QuickAddButton } from './QuickAddButton';
import { SafqaCategoriesButton } from './SafqaCategoriesButton';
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

const HeroRecProductCard: React.FC<{
  product: ReturnType<typeof useStore>['products'][number];
  category?: Category;
  originId: string;
}> = ({ product, category, originId }) => {
  const {
    wishlistIds,
    toggleWishlist,
    formatPrice,
    navigate,
  } = useStore();
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const isWishlisted = wishlistIds.includes(product.id);
  const meaningfulColors = getMeaningfulProductColors(product, category);
  const defaultVariant = getDefaultCartVariant(product, category);
  const activeColor = meaningfulColors[selectedColorIdx] || defaultVariant.color;
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <motion.article
      onClick={() =>
        navigate('product', {
          productId: product.id,
          layoutOrigin: originId,
        })
      }
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="group cursor-pointer flex flex-col w-[31.2%] sm:w-auto shrink-0 snap-start"
    >
      <div className="relative aspect-square rounded-2xl sm:rounded-3xl bg-[#F5F5F7] overflow-hidden border border-neutral-200/60 shadow-[0_4px_16px_rgba(17,17,20,0.03)] group-hover:shadow-[0_12px_28px_rgba(17,17,20,0.08)] transition-shadow duration-200">
        {discountPct > 0 && (
          <span className="absolute top-2 start-2 z-10 px-1.5 py-0.5 rounded-md bg-[#DF1B33] text-white text-[10px] font-bold tabular-nums">
            -{discountPct}%
          </span>
        )}
        <SneakerImage
          src={product.images[0] || ''}
          alt={product.name}
          fallbackLabel={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleWishlist(product.id);
          }}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className="absolute top-2 end-2 z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 shadow-xs flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
        >
          <Heart
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
              isWishlisted ? 'text-[#DF1B33] fill-[#DF1B33]' : 'text-[#111114]'
            }`}
          />
        </button>

        <div className="absolute bottom-1.5 end-1.5 sm:bottom-2 sm:end-2 z-10">
          <QuickAddButton
            product={product}
            size={defaultVariant.size}
            color={activeColor}
            variant="card"
            className="!w-7 !h-7 sm:!w-8 sm:!h-8"
          />
        </div>
      </div>

      <div className="pt-2 px-0.5 space-y-1">
        {meaningfulColors.length > 0 && (
          <div className="flex items-center gap-1">
            {meaningfulColors.slice(0, 3).map((col, idx) => (
              <button
                key={`${col.name}-${idx}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedColorIdx(idx);
                }}
                aria-label={`Select color ${col.name}`}
                title={col.name}
                className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-transform cursor-pointer ${
                  idx === selectedColorIdx
                    ? 'ring-1 ring-offset-1 ring-[#111114] scale-110'
                    : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: col.hex }}
              />
            ))}
          </div>
        )}

        <h3 className="font-display font-bold text-[11px] sm:text-xs text-[#111114] truncate group-hover:text-[#DF1B33] transition-colors">
          {product.name}
        </h3>

        <div className="flex items-center justify-between gap-1">
          <div className="flex items-baseline gap-1 min-w-0">
            <span className="font-display font-extrabold text-[11px] sm:text-sm text-[#111114] tabular-nums truncate">
              {formatPrice(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="hidden sm:inline text-[10px] text-neutral-400 line-through tabular-nums">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>
          {typeof product.rating === 'number' && product.rating > 0 && (
            <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-semibold text-neutral-500 tabular-nums shrink-0">
              <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </motion.article>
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

  const shouldReduceMotion = useReducedMotion();
  const [publishing, setPublishing] = useState(false);
  const [homeQuery, setHomeQuery] = useState('');
  const [isHeroHovered, setIsHeroHovered] = useState(false);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [recSort, setRecSort] = useState<'featured' | 'popular' | 'price-asc'>('featured');
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const heroSwitchCategories = useMemo(() => {
    const priorityOrder = ['cat-fashion', 'cat-supermarket', 'cat-shoes', 'cat-electronics'];
    const pool = activeCategories.filter((c) => c.showOnHome);
    const list = pool.length > 0 ? pool : activeCategories;
    return [...list].sort((a, b) => {
      const idxA = priorityOrder.indexOf(a.id);
      const idxB = priorityOrder.indexOf(b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return (a.sortOrder ?? 99) - (b.sortOrder ?? 99);
    });
  }, [activeCategories]);

  const [selectedHeroCatId, setSelectedHeroCatId] = useState<string>(
    () => heroSwitchCategories[0]?.id || 'cat-fashion'
  );

  useEffect(() => {
    if (
      heroSwitchCategories.length > 0 &&
      !heroSwitchCategories.some((c) => c.id === selectedHeroCatId)
    ) {
      setSelectedHeroCatId(heroSwitchCategories[0].id);
    }
  }, [heroSwitchCategories, selectedHeroCatId]);

  const activeHeroIdx = Math.max(
    0,
    heroSwitchCategories.findIndex((c) => c.id === selectedHeroCatId)
  );

  const stepHeroCategory = useCallback(
    (delta: 1 | -1) => {
      if (heroSwitchCategories.length <= 1) return;
      const nextIdx =
        (activeHeroIdx + delta + heroSwitchCategories.length) %
        heroSwitchCategories.length;
      setSlideDir(delta);
      setSelectedHeroCatId(heroSwitchCategories[nextIdx].id);
    },
    [activeHeroIdx, heroSwitchCategories]
  );

  useEffect(() => {
    if (
      isHeroHovered ||
      shouldReduceMotion ||
      heroSwitchCategories.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      stepHeroCategory(1);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isHeroHovered, shouldReduceMotion, heroSwitchCategories.length, stepHeroCategory]);

  const activeHeroCat = useMemo(
    () =>
      heroSwitchCategories.find((c) => c.id === selectedHeroCatId) ||
      heroSwitchCategories[0],
    [heroSwitchCategories, selectedHeroCatId]
  );

  const activeHeroConfig = useMemo(
    () => resolveCategoryHeroConfig(activeHeroCat),
    [activeHeroCat]
  );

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

  const categoryProductCounts = useMemo(() => {
    const map: Record<string, number> = {};
    heroSwitchCategories.forEach((c) => {
      map[c.id] = activeProducts.filter((p) => productMatchesCategory(p, c.id)).length;
    });
    return map;
  }, [activeProducts, heroSwitchCategories, productMatchesCategory]);

  const heroCategoryProducts = useMemo(() => {
    if (!activeHeroCat) return [];
    return activeProducts
      .filter((p) => productMatchesCategory(p, activeHeroCat.id))
      .sort((a, b) => {
        if (recSort === 'popular') return (b.soldCount || 0) - (a.soldCount || 0);
        if (recSort === 'price-asc') return a.price - b.price;
        return Number(b.featured) - Number(a.featured) || (b.soldCount || 0) - (a.soldCount || 0);
      })
      .slice(0, 6);
  }, [activeHeroCat, activeProducts, productMatchesCategory, recSort]);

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
      case 'hero_offers': {
        if (!activeHeroCat) return null;
        const heroTitle = isRtl ? activeHeroConfig.titleAr : activeHeroConfig.titleEn;
        const heroSubtitle = isRtl
          ? activeHeroConfig.subtitleAr
          : activeHeroConfig.subtitleEn;
        const heroCta = isRtl ? activeHeroConfig.ctaAr : activeHeroConfig.ctaEn;
        const heroCatName = isRtl ? activeHeroCat.nameAr : activeHeroCat.nameEn;
        const activeCatCount = categoryProductCounts[activeHeroCat.id] ?? 0;
        const motionXOffset = shouldReduceMotion ? 0 : (isRtl ? -1 : 1) * slideDir * 22;
        const visibleHeroFeatures = activeHeroConfig.showFeatures
          ? activeHeroConfig.features.filter((f) => f.visible !== false)
          : [];
        const hasVisibleFeatures = visibleHeroFeatures.length > 0;
        const featuresGridClass =
          visibleHeroFeatures.length === 1
            ? 'grid-cols-1 max-w-[200px] sm:max-w-xs mx-auto'
            : visibleHeroFeatures.length === 2
            ? 'grid-cols-2 max-w-2xl mx-auto'
            : 'grid-cols-3';

        return (
          <section
            key="hero_offers"
            aria-label={heroCatName}
            className="space-y-4 sm:space-y-5"
            onMouseEnter={() => setIsHeroHovered(true)}
            onMouseLeave={() => setIsHeroHovered(false)}
          >
            {/* Banner + 3 Overlapping Cards Wrapper */}
            <div>
              {/* Full-Width Swipeable Hero Banner */}
              <div
                onPointerDown={(e) => {
                  pointerStartRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  const start = pointerStartRef.current;
                  pointerStartRef.current = null;
                  if (!start) return;
                  const dx = e.clientX - start.x;
                  const dy = e.clientY - start.y;
                  if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy)) return;
                  const moveNext = isRtl ? dx > 0 : dx < 0;
                  stepHeroCategory(moveNext ? 1 : -1);
                }}
                onPointerCancel={() => {
                  pointerStartRef.current = null;
                }}
                className={`relative -mx-4 sm:mx-0 overflow-hidden sm:rounded-[32px] transition-colors duration-500 touch-pan-y select-none ${
                  activeHeroConfig.isDark ? 'text-white' : 'text-[#111114]'
                }`}
                style={{ backgroundColor: activeHeroConfig.bgColor }}
              >
                {/* Thin Top Auto-Advance Progress Line */}
                {heroSwitchCategories.length > 1 &&
                  !isHeroHovered &&
                  !shouldReduceMotion && (
                    <motion.div
                      key={`progress-${activeHeroCat.id}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 6.5, ease: 'linear' }}
                      style={{ transformOrigin: isRtl ? 'right' : 'left' }}
                      className={`absolute top-0 inset-x-0 h-[2.5px] z-30 ${
                        activeHeroConfig.isDark ? 'bg-white/45' : 'bg-black/20'
                      }`}
                    />
                  )}

                {/* Subtle Ambient Depth Glow */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: isRtl
                      ? 'radial-gradient(circle at 22% 45%, rgba(255,255,255,0.16), transparent 58%)'
                      : 'radial-gradient(circle at 78% 45%, rgba(255,255,255,0.16), transparent 58%)',
                  }}
                />

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeHeroCat.id}
                    initial={
                      shouldReduceMotion
                        ? { opacity: 1 }
                        : { opacity: 0, x: motionXOffset }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 1 }
                        : { opacity: 0, x: -motionXOffset }
                    }
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.3,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="grid grid-cols-12 items-stretch min-h-[275px] sm:min-h-[355px] lg:min-h-[415px]"
                  >
                    {/* Text + Description + CTA Column (Right in RTL, Left in LTR) */}
                    <div
                      className={`col-span-7 sm:col-span-6 lg:col-span-6 relative z-10 flex flex-col justify-center items-start px-5 sm:px-10 lg:px-14 ${
                        hasVisibleFeatures ? 'pt-7 pb-14 sm:pt-10 sm:pb-16' : 'py-8 sm:py-12'
                      }`}
                    >
                      {/* Unboxed Editorial Kicker (Zero Static Pill Clutter) */}
                      <div
                        className={`flex items-center gap-2 text-[11px] sm:text-xs font-semibold mb-2 sm:mb-3 ${
                          activeHeroConfig.isDark ? 'text-white/80' : 'text-neutral-700'
                        }`}
                      >
                        {renderCategoryIcon(activeHeroCat.iconName, 'w-3.5 h-3.5')}
                        <span>{heroCatName}</span>
                        {activeCatCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {activeCatCount} {t.home.itemsCount}
                            </span>
                          </>
                        )}
                      </div>

                      <h1 className="font-display font-extrabold text-2xl sm:text-4xl lg:text-5xl leading-[1.12] tracking-tight text-balance max-w-lg">
                        {heroTitle}
                      </h1>

                      <p
                        className={`mt-2 sm:mt-3 text-xs sm:text-base max-w-md leading-relaxed line-clamp-2 ${
                          activeHeroConfig.isDark ? 'text-white/85' : 'text-neutral-700'
                        }`}
                      >
                        {heroSubtitle}
                      </p>

                      <div className="mt-4 sm:mt-6 flex items-center gap-3 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            selectDepartment(activeHeroCat.id, { navigateTo: 'collections' })
                          }
                          className={`group/cta inline-flex items-center gap-2 px-5 sm:px-7 py-2.5 sm:py-3.5 rounded-full text-xs sm:text-sm font-extrabold shadow-sm transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                            activeHeroConfig.isDark
                              ? 'bg-[#F7D7B5] hover:bg-[#FBE5CE] text-[#111114]'
                              : 'bg-[#111114] hover:bg-neutral-800 text-white'
                          }`}
                        >
                          <span>{heroCta}</span>
                          <ArrowIcon
                            className={`w-4 h-4 transition-transform ${
                              isRtl
                                ? 'group-hover/cta:-translate-x-0.5'
                                : 'group-hover/cta:translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Hero Visual Column (Left in RTL, Right in LTR) */}
                    <div className="col-span-5 sm:col-span-6 lg:col-span-6 relative min-h-[260px] sm:min-h-[355px] lg:min-h-[415px] overflow-hidden">
                      <motion.div
                        initial={shouldReduceMotion ? { scale: 1 } : { scale: 1.06 }}
                        animate={{ scale: 1 }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.7,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="w-full h-full"
                      >
                        <SneakerImage
                          src={activeHeroConfig.bannerImage}
                          alt={heroCatName}
                          fallbackLabel={heroCatName}
                          className="w-full h-full object-cover object-top sm:object-center"
                        />
                      </motion.div>
                      {/* Seamless edge blend into banner background color */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 start-0 w-10 sm:w-24 pointer-events-none"
                        style={{
                          background: isRtl
                            ? `linear-gradient(to left, ${activeHeroConfig.bgColor}, transparent)`
                            : `linear-gradient(to right, ${activeHeroConfig.bgColor}, transparent)`,
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-12 pointer-events-none"
                        style={{
                          background: `linear-gradient(to top, ${activeHeroConfig.bgColor}7A, transparent)`,
                        }}
                      />
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Non-Clickable Overlapping Feature Cards Straddling the Banner Bottom Edge */}
              {hasVisibleFeatures && (
                <div className="relative z-20 -mt-8 sm:-mt-10 px-1 sm:px-6 lg:px-10 max-w-4xl mx-auto">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`features-${activeHeroCat.id}-${visibleHeroFeatures.length}`}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.22 }}
                      className={`grid gap-2 sm:gap-4 ${featuresGridClass}`}
                    >
                      {visibleHeroFeatures.map((feat, idx) => (
                        <motion.div
                          key={`${activeHeroCat.id}-feat-${idx}-${feat.labelAr}`}
                          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.24,
                            delay: shouldReduceMotion ? 0 : idx * 0.04,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="bg-white rounded-2xl sm:rounded-3xl px-2 py-3 sm:px-4 sm:py-4 shadow-[0_12px_32px_rgba(17,17,20,0.09)] border border-neutral-100 flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 select-none"
                        >
                          <div
                            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${activeHeroCat.accentColor || '#111114'}12`,
                            }}
                          >
                            {renderCategoryIcon(feat.icon, 'w-4 h-4 sm:w-5 sm:h-5', {
                              color: activeHeroCat.accentColor || '#111114',
                            })}
                          </div>
                          <span className="text-[11px] sm:text-xs font-bold text-[#111114] leading-snug line-clamp-2">
                            {isRtl ? feat.labelAr : feat.labelEn}
                          </span>
                        </motion.div>
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* "ممكن يعجبك كمان" ("You May Also Like") Interactive Shelf from the Same Category */}
            <div className="pt-2 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h2 className="font-display font-extrabold text-lg sm:text-2xl text-[#111114]">
                    {t.home.youMayAlsoLike}
                  </h2>
                  <span className="text-xs font-medium text-neutral-500">
                    {heroCatName}
                  </span>
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                  {/* Inline Quick Filter Tabs */}
                  <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#F5F5F7]">
                    {(
                      [
                        { id: 'featured', ar: 'المميز', en: 'Featured' },
                        { id: 'popular', ar: 'الأكثر مبيعاً', en: 'Popular' },
                        { id: 'price-asc', ar: 'الأقل سعراً', en: 'Lowest Price' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRecSort(opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          recSort === opt.id
                            ? 'bg-white text-[#111114] shadow-xs'
                            : 'text-neutral-500 hover:text-[#111114]'
                        }`}
                      >
                        {isRtl ? opt.ar : opt.en}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      selectDepartment(activeHeroCat.id, { navigateTo: 'collections' })
                    }
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <span>{t.home.viewAll}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {catalogLoading ? (
                <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-4">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="aspect-[3/4] rounded-2xl bg-[#F5F5F7] animate-pulse"
                    />
                  ))}
                </div>
              ) : heroCategoryProducts.length > 0 ? (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`recs-${activeHeroCat.id}-${recSort}`}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.22 }}
                    className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 sm:grid sm:grid-cols-3 lg:grid-cols-6 sm:gap-4 sm:overflow-visible"
                  >
                    {heroCategoryProducts.map((product) => (
                      <HeroRecProductCard
                        key={product.id}
                        product={product}
                        category={activeHeroCat}
                        originId={`hero-rec-${activeHeroCat.id}`}
                      />
                    ))}
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="rounded-2xl bg-[#F5F5F7] p-5 flex items-center justify-between gap-3">
                  <span className="text-xs sm:text-sm text-neutral-600">
                    {t.collections.emptyTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      selectDepartment(activeHeroCat.id, { navigateTo: 'collections' })
                    }
                    className="px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {t.home.viewAll}
                  </button>
                </div>
              )}
            </div>
          </section>
        );
      }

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
