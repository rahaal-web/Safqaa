import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { DEFAULT_HOME_SECTIONS } from '../data/storeDefaults';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { useSearchPlaceholder } from '../lib/useSearchPlaceholder';
import { Category, HomeSectionId } from '../types/store';
import {
  getPresetConfig,
  getResponsiveProductGridClass,
  isCategoryHeaderDark,
} from '../utils/categoryDesign';
import { CATEGORY_ICON_OPTIONS } from '../utils/categoryIcons';
import { CategoryIconBox } from './CategoryIconVisual';
import { BannerMedia } from './BannerMedia';
import { OfferBannerCarousel } from './OfferBannerCarousel';
import { ProductCard } from './ProductCard';
import { SneakerImage } from './SneakerImage';

const MOBILE_CATEGORY_TINTS = [
  {
    circle: 'bg-[#0b7f73]/[0.10] dark:bg-[#1E252C]',
    icon: 'text-[#0b7f73] dark:text-[#2dd4bf]',
  },
  {
    circle: 'bg-[#ffb400]/[0.16] dark:bg-[#24232B]',
    icon: 'text-[#9a6700] dark:text-[#ffb400]',
  },
  {
    circle: 'bg-[#0d9488]/[0.13] dark:bg-[#1C242B]',
    icon: 'text-[#0f766e] dark:text-[#5eead4]',
  },
  {
    circle: 'bg-[#f59e0b]/[0.15] dark:bg-[#252229]',
    icon: 'text-[#b45309] dark:text-[#fcd34d]',
  },
  {
    circle: 'bg-[#09655b]/[0.11] dark:bg-[#1B2329]',
    icon: 'text-[#09655b] dark:text-[#34d399]',
  },
  {
    circle: 'bg-[#eab308]/[0.16] dark:bg-[#23232A]',
    icon: 'text-[#854d0e] dark:text-[#fde047]',
  },
  {
    circle: 'bg-[#14b8a6]/[0.14] dark:bg-[#1D252C]',
    icon: 'text-[#0b7f73] dark:text-[#2dd4bf]',
  },
  {
    circle: 'bg-[#d97706]/[0.12] dark:bg-[#252128]',
    icon: 'text-[#92400e] dark:text-[#fbbf24]',
  },
] as const;

const inferCategoryIconCandidates = (cat: Category): string[] => {
  const haystack = `${cat.id} ${cat.productType || ''} ${cat.nameEn} ${cat.nameAr}`.toLowerCase();
  const candidates: string[] = [];
  if (cat.iconName && CATEGORY_ICON_OPTIONS.some((o) => o.name === cat.iconName)) {
    candidates.push(cat.iconName);
  }
  if (/shoe|foot|sneaker|حذاء|أحذية/.test(haystack)) candidates.push('Footprints');
  if (/super|market|grocery|food|سوبر|ماركت|غذاء/.test(haystack)) candidates.push('ShoppingBasket');
  if (/cloth|fashion|shirt|wear|ملابس|أزياء/.test(haystack)) candidates.push('Shirt');
  if (/electr|phone|mobile|tech|جوال|موبايل|هاتف|تقنية/.test(haystack)) candidates.push('Smartphone');
  if (/home|kitchen|living|منزل|مطبخ|أدوات/.test(haystack)) candidates.push('Home');
  if (/beauty|care|skin|perfume|عناية|تجميل|عطور/.test(haystack)) candidates.push('Sparkles');
  if (/access|watch|bag|إكسسوار|ساعات|شنط/.test(haystack)) candidates.push('Watch');
  if (/sport|gym|fitness|رياضة|جيم/.test(haystack)) candidates.push('Dumbbell');
  if (/laptop|comput|كمبيوتر|لابتوب/.test(haystack)) candidates.push('Laptop');
  if (/audio|head|سماعات|صوت/.test(haystack)) candidates.push('Headphones');
  if (/tv|appliance|أجهزة/.test(haystack)) candidates.push('Tv');
  if (/gift|هدية|هدايا/.test(haystack)) candidates.push('Gift');
  if (/deal|offer|عرض|عروض|صفقة/.test(haystack)) candidates.push('Tag', 'ShoppingBag', 'Percent');
  return [...candidates, ...CATEGORY_ICON_OPTIONS.map((o) => o.name)];
};

const isBrandAccentHex = (hex?: string) => {
  const clean = (hex || '').trim().toUpperCase();
  return !clean || clean === '#DF1B33' || clean === '#FEB401';
};

const CategoryCardVisual: React.FC<{
  cat: Category;
  forceLightIcon?: boolean;
  sizeClass?: string;
  loading?: 'lazy' | 'eager';
}> = ({ cat, forceLightIcon = false, sizeClass = 'w-10 h-10', loading = 'lazy' }) => {
  const iconColor = forceLightIcon
    ? '#FFFFFF'
    : isBrandAccentHex(cat.accentColor)
    ? 'var(--brand-on-primary)'
    : cat.accentColor;
  const fallbackBg = forceLightIcon
    ? 'rgba(255,255,255,0.16)'
    : isBrandAccentHex(cat.accentColor)
    ? 'var(--brand-primary)'
    : `${cat.accentColor}18`;
  return (
    <CategoryIconBox
      iconUrl={cat.iconUrl}
      iconName={cat.iconName}
      alt={cat.nameEn}
      boxClassName={`${sizeClass} rounded-xl overflow-hidden flex items-center justify-center shrink-0`}
      fallbackBoxStyle={{ backgroundColor: fallbackBg }}
      imgClassName="w-full h-full object-cover"
      fallbackClassName="w-5 h-5"
      fallbackStyle={{ color: iconColor }}
      loading={loading}
    />
  );
};

const HomeCategoryTile: React.FC<{
  cat: Category;
  count: number;
  isRtl: boolean;
  itemsLabel: string;
  loading?: 'lazy' | 'eager';
  onSelect: () => void;
}> = ({ cat, count, isRtl, itemsLabel, loading = 'lazy', onSelect }) => {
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
            loading={loading}
            decoding="async"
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
        <CategoryCardVisual cat={cat} forceLightIcon={dark} sizeClass="w-11 h-11" loading={loading} />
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
    banners,
    activeCategories,
    selectedCountry,
    selectedZone,
    userProfile,
    storeConfig,
    productDisplayMode,
    catalogLoading,
    catalogSeeded,
    hasPermission,
    publishLaunchCatalog,
    productMatchesCategory,
    selectDepartment,
    selectedCategory,
    navigate,
    t,
    isRtl,
  } = useStore();

  const prefersReducedMotion = useReducedMotion();
  const [publishing, setPublishing] = useState(false);
  const [homeQuery, setHomeQuery] = useState('');
  const mobileCategoriesScrollRef = useRef<HTMLDivElement | null>(null);
  const [mobileCatScrollState, setMobileCatScrollState] = useState({
    canLeft: false,
    canRight: false,
  });

  const updateMobileCatScrollState = useCallback(() => {
    const el = mobileCategoriesScrollRef.current;
    if (!el || el.clientWidth === 0) {
      setMobileCatScrollState((prev) =>
        prev.canLeft || prev.canRight ? { canLeft: false, canRight: false } : prev
      );
      return;
    }
    const firstEl = el.firstElementChild;
    const lastEl = el.lastElementChild;
    if (!firstEl || !lastEl) {
      setMobileCatScrollState((prev) =>
        prev.canLeft || prev.canRight ? { canLeft: false, canRight: false } : prev
      );
      return;
    }
    const cRect = el.getBoundingClientRect();
    const firstRect = firstEl.getBoundingClientRect();
    const lastRect = lastEl.getBoundingClientRect();

    const canLeft = isRtl
      ? lastRect.left < cRect.left + 8
      : firstRect.left < cRect.left + 8;
    const canRight = isRtl
      ? firstRect.right > cRect.right - 8
      : lastRect.right > cRect.right - 8;

    setMobileCatScrollState((prev) =>
      prev.canLeft === canLeft && prev.canRight === canRight
        ? prev
        : { canLeft, canRight }
    );
  }, [isRtl]);

  const scrollMobileCategories = (dir: 'left' | 'right') => {
    mobileCategoriesScrollRef.current?.scrollBy({
      left: dir === 'left' ? -180 : 180,
      behavior: 'smooth',
    });
  };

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

  const mobileHomeCategories = useMemo(() => {
    const usedIcons = new Set<string>();
    return homeCategories.map((cat, idx) => {
      const candidates = inferCategoryIconCandidates(cat);
      const chosenIcon = candidates.find((name) => !usedIcons.has(name)) || candidates[0] || 'Package';
      usedIcons.add(chosenIcon);
      const count = activeProducts.filter((p) => productMatchesCategory(p, cat.id)).length;
      return {
        cat,
        count,
        iconName: chosenIcon,
        tint: MOBILE_CATEGORY_TINTS[idx % MOBILE_CATEGORY_TINTS.length],
      };
    });
  }, [activeProducts, homeCategories, productMatchesCategory]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(updateMobileCatScrollState);
    const el = mobileCategoriesScrollRef.current;
    let ro: ResizeObserver | undefined;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateMobileCatScrollState);
      ro.observe(el);
    }
    window.addEventListener('resize', updateMobileCatScrollState);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', updateMobileCatScrollState);
    };
  }, [mobileHomeCategories.length, updateMobileCatScrollState]);

  const orderedSections = useMemo(() => {
    const raw =
      storeConfig.homeSections && storeConfig.homeSections.length > 0
        ? storeConfig.homeSections.filter((s) => (s.id as string) !== 'hero_offers')
        : DEFAULT_HOME_SECTIONS;
    return [...raw]
      .filter((s) => s.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [storeConfig.homeSections]);

  const hasVisibleHomeBanner = useMemo(() => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    return banners.some((b) => {
      if (!b.active) return false;
      const start = (b.startDate || '').trim();
      const end = (b.endDate || '').trim();
      if (start && todayIso < start) return false;
      if (end && todayIso > end) return false;
      return true;
    });
  }, [banners]);

  const eagerFallbackSectionId = useMemo<HomeSectionId | null>(() => {
    if (hasVisibleHomeBanner) return null;
    for (const sec of orderedSections) {
      if (sec.id === 'categories' && homeCategories.some((c) => Boolean(c.iconUrl || c.backgroundMode === 'image'))) {
        return 'categories';
      }
      if (sec.id === 'todays_deals' && activeOffers.length > 0) return 'todays_deals';
      if (sec.id === 'latest_products' && latestProducts.length > 0) return 'latest_products';
      if (sec.id === 'best_sellers' && bestSellers.length > 0) return 'best_sellers';
      if (sec.id === 'featured_products' && featuredProducts.length > 0) return 'featured_products';
      if (sec.id === 'category_shelves' && activeProducts.length > 0) return 'category_shelves';
    }
    return null;
  }, [
    activeOffers.length,
    activeProducts.length,
    bestSellers.length,
    featuredProducts.length,
    hasVisibleHomeBanner,
    homeCategories,
    latestProducts.length,
    orderedSections,
  ]);

  const defaultAddr =
    userProfile?.addresses?.find((a) => a.isDefault) || userProfile?.addresses?.[0];
  const activeZoneLabel = selectedZone || defaultAddr?.city || '';

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await publishLaunchCatalog();
    } finally {
      setPublishing(false);
    }
  };

  const searchPlaceholder = useSearchPlaceholder();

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
          <section
            key="categories"
            aria-label={t.home.shopByCategory}
            className="space-y-3 md:space-y-4 -mt-4 md:mt-0"
          >
            {/* Desktop Section Header */}
            <div className="hidden md:flex items-end justify-between">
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

            {/* Mobile Horizontal Swipeable Category Row with Floating Left/Right Arrows */}
            <div dir="ltr" className="relative md:hidden -mx-4">
              <div
                ref={mobileCategoriesScrollRef}
                onScroll={updateMobileCatScrollState}
                dir={isRtl ? 'rtl' : 'ltr'}
                className="px-4 pt-1.5 pb-1 flex items-start gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
              >
                {mobileHomeCategories.map(({ cat, count, iconName, tint }, idx) => {
                  const catLabel = isRtl ? cat.nameAr : cat.nameEn;
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <a
                      key={`mob-cat-${cat.id}`}
                      href={`?p=collections&category=${encodeURIComponent(cat.id)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        selectDepartment(cat.id, { navigateTo: 'collections' });
                      }}
                      aria-label={catLabel}
                      aria-current={isSelected ? 'page' : undefined}
                      className="w-[76px] shrink-0 snap-start flex flex-col items-center gap-2 py-0.5 text-center cursor-pointer group"
                    >
                      <span className="relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-150 group-active:scale-95">
                        <CategoryIconBox
                          iconUrl={cat.iconUrl}
                          iconName={iconName}
                          boxClassName="w-full h-full rounded-full overflow-hidden flex items-center justify-center"
                          customBoxClassName={
                            isSelected ? 'ring-2 ring-[#0b7f73] dark:ring-[#2dd4bf]' : ''
                          }
                          fallbackBoxClassName={`${tint.circle} ${
                            isSelected
                              ? 'border-2 border-[#0b7f73] dark:border-[#2dd4bf]'
                              : 'border border-black/[0.06] dark:border-white/[0.10]'
                          }`}
                          imgClassName="w-full h-full object-cover"
                          fallbackClassName={`w-6 h-6 ${tint.icon}`}
                          loading={
                            idx === 0 && eagerFallbackSectionId === 'categories' ? 'eager' : 'lazy'
                          }
                        />

                        {count > 0 && (
                          <span
                            aria-hidden="true"
                            className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--bg-card)] dark:bg-[#2A2C38] border border-black/[0.08] dark:border-white/[0.12] text-[10px] font-bold text-[var(--text-muted)] flex items-center justify-center tabular-nums leading-none"
                          >
                            {count.toLocaleString('en-US')}
                          </span>
                        )}
                      </span>

                      <span className="w-full text-[13px] font-semibold leading-[1.35] text-center text-[var(--text-primary)] break-words">
                        {catLabel}
                      </span>
                    </a>
                  );
                })}
              </div>

              <AnimatePresence>
                {mobileCatScrollState.canLeft && (
                  <motion.button
                    key="mob-cat-arrow-left"
                    type="button"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    whileTap={{ scale: 0.88 }}
                    onClick={() => scrollMobileCategories('left')}
                    aria-label={isRtl ? 'التمرير لليسار' : 'Scroll categories left'}
                    className="absolute left-0.5 top-[16px] z-10 w-8 h-11 flex items-center justify-center cursor-pointer group"
                  >
                    <motion.span
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : {
                              boxShadow: [
                                '0 2px 10px rgba(254,180,1,0.22)',
                                '0 4px 16px rgba(254,180,1,0.42)',
                                '0 2px 10px rgba(254,180,1,0.22)',
                              ],
                            }
                      }
                      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-7 h-7 rounded-full bg-[var(--brand-primary)] group-hover:bg-[var(--brand-primary-hover)] border border-black/10 flex items-center justify-center text-[var(--brand-on-primary)] transition-colors"
                    >
                      <motion.span
                        animate={prefersReducedMotion ? undefined : { x: [0, -2.5, 0] }}
                        transition={{
                          duration: 1.8,
                          repeat: Infinity,
                          repeatDelay: 0.6,
                          ease: 'easeInOut',
                        }}
                        className="inline-flex items-center justify-center"
                      >
                        <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                      </motion.span>
                    </motion.span>
                  </motion.button>
                )}

                {mobileCatScrollState.canRight && (
                  <motion.button
                    key="mob-cat-arrow-right"
                    type="button"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    whileTap={{ scale: 0.88 }}
                    onClick={() => scrollMobileCategories('right')}
                    aria-label={isRtl ? 'التمرير لليمين' : 'Scroll categories right'}
                    className="absolute right-0.5 top-[16px] z-10 w-8 h-11 flex items-center justify-center cursor-pointer group"
                  >
                    <motion.span
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : {
                              boxShadow: [
                                '0 2px 10px rgba(254,180,1,0.22)',
                                '0 4px 16px rgba(254,180,1,0.42)',
                                '0 2px 10px rgba(254,180,1,0.22)',
                              ],
                            }
                      }
                      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-7 h-7 rounded-full bg-[var(--brand-primary)] group-hover:bg-[var(--brand-primary-hover)] border border-black/10 flex items-center justify-center text-[var(--brand-on-primary)] transition-colors"
                    >
                      <motion.span
                        animate={prefersReducedMotion ? undefined : { x: [0, 2.5, 0] }}
                        transition={{
                          duration: 1.8,
                          repeat: Infinity,
                          repeatDelay: 0.6,
                          ease: 'easeInOut',
                        }}
                        className="inline-flex items-center justify-center"
                      >
                        <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                      </motion.span>
                    </motion.span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* Desktop Category Grid */}
            <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-4 gap-4">
              {homeCategories.map((cat, idx) => {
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
                    loading={
                      idx === 0 && eagerFallbackSectionId === 'categories' ? 'eager' : 'lazy'
                    }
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
          <section
            key="todays_deals"
            aria-label={t.home.todaysDeals}
            className="space-y-4 pt-3 sm:pt-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-[var(--brand-primary-soft)] border border-[#ffb400]/30 dark:border-[#ffb400]/25 flex items-center justify-center text-[#9a6700] dark:text-[#ffb400] shrink-0 shadow-xs">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[var(--text-primary)] tracking-tight leading-tight">
                      {t.home.todaysDeals}
                    </h2>
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-6 rounded-full bg-gradient-to-r from-[#ffb400] to-[#0b7f73] shrink-0"
                    />
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                    {t.home.todaysDealsSub}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeOffers.map((offer, idx) => (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => navigate('offer', { offerId: offer.id })}
                  className="group bg-[var(--bg-card)] rounded-3xl p-4 border border-[var(--border-color)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-elevated)] transition-all text-start flex items-center gap-4 cursor-pointer"
                >
                  <div className="w-24 h-20 rounded-2xl bg-[var(--bg-elevated)] overflow-hidden shrink-0">
                    {offer.bannerImage ? (
                      <BannerMedia
                        src={offer.bannerImage}
                        alt={offer.title}
                        loading={
                          idx === 0 && eagerFallbackSectionId === 'todays_deals' ? 'eager' : 'lazy'
                        }
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <SneakerImage
                        src=""
                        alt={offer.title}
                        fallbackLabel={offer.title}
                        loading={
                          idx === 0 && eagerFallbackSectionId === 'todays_deals' ? 'eager' : 'lazy'
                        }
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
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
                {latestProducts.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    originId="home-latest"
                    viewMode={productDisplayMode}
                    dense={isDense}
                    imageLoading={
                      idx === 0 && eagerFallbackSectionId === 'latest_products' ? 'eager' : 'lazy'
                    }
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
              {bestSellers.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  originId="home-bestsellers"
                  viewMode={productDisplayMode}
                  dense={isDense}
                  imageLoading={
                    idx === 0 && eagerFallbackSectionId === 'best_sellers' ? 'eager' : 'lazy'
                  }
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
              {featuredProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  originId="home-featured"
                  viewMode={productDisplayMode}
                  dense={isDense}
                  imageLoading={
                    idx === 0 && eagerFallbackSectionId === 'featured_products' ? 'eager' : 'lazy'
                  }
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
                      <CategoryCardVisual cat={cat} sizeClass="w-10 h-10" />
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
                    {catProducts.map((product, idx) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        originId={`home-shelf-${cat.id}`}
                        viewMode={productDisplayMode}
                        dense={isDense}
                        imageLoading={
                          idx === 0 &&
                          eagerFallbackSectionId === 'category_shelves' &&
                          cat.id === activeCategories.find((c) => activeProducts.some((p) => productMatchesCategory(p, c.id)))?.id
                            ? 'eager'
                            : 'lazy'
                        }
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-5 md:pb-8 flex flex-col gap-6 md:gap-8">
      {/* Desktop Top Bar: Yellow Curved Surface matching Mobile Hero */}
      <div className="hidden md:block relative">
        <div className="relative z-10 rounded-b-[36px] px-6 pt-5 pb-6 bg-[linear-gradient(180deg,#FFB400_0%,#FFD147_58%,#FFE08A_100%)] dark:bg-[linear-gradient(180deg,#3A2B0A_0%,#2A200B_58%,#1F1B14_100%)] border-b border-transparent dark:border-[#FFB400]/25 shadow-[0_14px_30px_-14px_rgba(255,180,0,0.42)] dark:shadow-[0_16px_34px_-14px_rgba(0,0,0,0.55)]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('location')}
              className="inline-flex items-center justify-between gap-2.5 px-4 h-[50px] rounded-[16px] bg-white hover:bg-neutral-50 border border-black/[0.06] shadow-[0_6px_18px_-10px_rgba(17,17,17,0.2)] dark:bg-[#1D1D26] dark:hover:bg-[#252531] dark:border-white/[0.12] transition-colors text-sm font-bold text-[#111111] dark:text-[#EDEDED] shrink-0 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <MapPin className="w-5 h-5 stroke-[1.85] text-[#111111] dark:text-[#FFB400] shrink-0" />
                <span className="text-[11px] font-semibold text-[#52525B] dark:text-[#A1A1AA] hidden lg:inline">
                  {t.nav.deliverTo}:
                </span>
                <span className="truncate max-w-[180px]">
                  {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
                  {activeZoneLabel ? ` · ${activeZoneLabel}` : ''}
                </span>
              </span>
              <ChevronDown className="w-4 h-4 stroke-[1.85] text-[#111111] dark:text-[#EDEDED] shrink-0" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative flex-1">
              <Search className="w-5 h-5 stroke-[1.85] text-[#111111] dark:text-[#FFB400] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              <input
                type="search"
                value={homeQuery}
                onChange={(e) => setHomeQuery(e.target.value)}
                aria-label={searchPlaceholder}
                className="w-full h-[50px] ps-12 pe-4 rounded-[16px] bg-white border border-black/[0.06] shadow-[0_6px_18px_-10px_rgba(17,17,17,0.2)] text-sm font-medium text-[#111111] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#111111]/15 dark:bg-[#1D1D26] dark:border-white/[0.12] dark:text-[#EDEDED] dark:focus:ring-[#FFB400]/45 transition-all"
              />
              {!homeQuery && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 start-12 end-4 flex items-center overflow-hidden"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={searchPlaceholder}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="block w-full truncate text-sm text-[#71717A] dark:text-[#848494]"
                    >
                      {searchPlaceholder}
                    </motion.span>
                  </AnimatePresence>
                </div>
              )}
            </form>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="relative z-0 h-[56px] -mt-[36px] pointer-events-none bg-[linear-gradient(180deg,rgba(255,224,138,0.72)_0%,rgba(255,224,138,0.32)_52%,rgba(255,224,138,0)_100%)] dark:bg-[linear-gradient(180deg,rgba(255,180,0,0.16)_0%,rgba(255,180,0,0.06)_52%,rgba(18,18,23,0)_100%)]"
        />
      </div>

      {/* Storefront Offer Banners Carousel */}
      <div className="-mx-4 sm:-mx-6 md:mx-0 overflow-x-clip">
        <OfferBannerCarousel categoryId="home" />
      </div>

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
