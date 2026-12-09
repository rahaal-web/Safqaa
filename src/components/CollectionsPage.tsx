import React, { useMemo } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpDown, LayoutGrid, LayoutList } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Category } from '../types/store';
import {
  getPresetConfig,
  getResponsiveProductGridClass,
  isCategoryHeaderDark,
} from '../utils/categoryDesign';
import { renderCategoryIcon } from '../utils/categoryIcons';
import { OfferBannerCarousel } from './OfferBannerCarousel';
import { ProductCard } from './ProductCard';
import { SneakerCarouselShowcase } from './SneakerCarouselShowcase';

const CategoryBanner: React.FC<{ category: Category; count: number }> = ({
  category,
  count,
}) => {
  const { isRtl, t } = useStore();
  const rawBgImg =
    category.backgroundMode === 'image'
      ? category.backgroundValue || category.bannerImage
      : category.bannerImage;
  const resolvedBg = useResolvedAssetUrl(rawBgImg);
  const preset = getPresetConfig(category.backgroundPreset);
  const dark = isCategoryHeaderDark(category);
  const variant = category.designVariant || 'layout_1';
  const opacityRatio = Math.min(1, Math.max(0.15, (category.backgroundOpacity ?? 85) / 100));
  const blurPx = Math.min(24, Math.max(0, category.backgroundBlur ?? 0));

  const isDefaultLightColor =
    !category.backgroundValue ||
    category.backgroundValue.toUpperCase() === '#F5F5F7' ||
    category.backgroundValue.toUpperCase() === '#FFFFFF';

  const bgStyle: React.CSSProperties =
    category.backgroundMode === 'color'
      ? isDefaultLightColor
        ? {}
        : { backgroundColor: category.backgroundValue }
      : category.backgroundMode === 'preset' || !resolvedBg
      ? { backgroundImage: preset.cssGradient }
      : {};

  return (
    <div
      className={`relative rounded-3xl overflow-hidden border border-[var(--border-color)] shadow-sm ${
        category.backgroundMode === 'color' && isDefaultLightColor ? 'bg-[var(--bg-card)]' : ''
      } ${variant === 'layout_3' ? 'p-7 sm:p-10 text-center' : 'p-5 sm:p-7'}`}
      style={bgStyle}
    >
      {category.backgroundMode === 'image' && resolvedBg && (
        <>
          <img
            src={resolvedBg}
            alt={isRtl ? category.nameAr : category.nameEn}
            className="absolute inset-0 w-full h-full object-cover"
            style={{
              opacity: opacityRatio,
              filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/45 to-black/25" />
        </>
      )}

      <div
        className={`relative z-10 flex ${
          variant === 'layout_3'
            ? 'flex-col items-center gap-3'
            : variant === 'layout_2'
            ? 'flex-row-reverse items-center justify-between gap-4'
            : 'items-center gap-4'
        }`}
      >
        <div
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
          style={{
            backgroundColor: dark
              ? 'rgba(255,255,255,0.16)'
              : !category.accentColor ||
                category.accentColor.toUpperCase() === '#DF1B33' ||
                category.accentColor.toUpperCase() === '#FEB401'
              ? 'var(--brand-primary)'
              : `${category.accentColor}18`,
          }}
        >
          {renderCategoryIcon(category.iconName, 'w-6 h-6', {
            color: dark
              ? '#FFFFFF'
              : !category.accentColor ||
                category.accentColor.toUpperCase() === '#DF1B33' ||
                category.accentColor.toUpperCase() === '#FEB401'
              ? 'var(--brand-on-primary)'
              : category.accentColor,
          })}
        </div>

        <div className={variant === 'layout_3' ? 'max-w-xl space-y-1' : 'flex-1 min-w-0 space-y-1'}>
          <div className="flex items-center gap-2 flex-wrap justify-start">
            <h2
              className={`font-display font-extrabold text-xl sm:text-2xl ${
                dark ? 'text-white' : 'text-[var(--text-primary)]'
              }`}
            >
              {isRtl ? category.nameAr : category.nameEn}
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                dark
                  ? 'bg-white/20 text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-color)]'
              }`}
            >
              {count} {t.collections.available}
            </span>
          </div>
          {(isRtl ? category.descriptionAr : category.descriptionEn) && (
            <p className={`text-xs sm:text-sm ${dark ? 'text-white/85' : 'text-[var(--text-secondary)]'}`}>
              {isRtl ? category.descriptionAr : category.descriptionEn}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export const CollectionsPage: React.FC = () => {
  const {
    products,
    activeCategories,
    selectedCategory,
    setSelectedCategory,
    selectedSubcategory,
    setSelectedSubcategory,
    collectionsSort,
    setCollectionsSort,
    productMatchesCategory,
    getCategoryLabel,
    storeConfig,
    productDisplayMode,
    setProductDisplayMode,
    goBack,
    t,
    isRtl,
  } = useStore();

  const categoriesTitle = isRtl
    ? storeConfig.categoriesBtnLabelAr?.trim() || 'أقسام صفقة'
    : storeConfig.categoriesBtnLabelEn?.trim() || 'Categories';

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const currentCatObj = useMemo(
    () =>
      activeCategories.find(
        (c) =>
          c.id === selectedCategory ||
          c.nameEn.toLowerCase() === selectedCategory.toLowerCase() ||
          c.nameAr === selectedCategory
      ),
    [activeCategories, selectedCategory]
  );

  const availableSubcategories = useMemo(() => {
    if (selectedCategory === 'All') return [];
    if (currentCatObj?.subcategories && currentCatObj.subcategories.length > 0) {
      return currentCatObj.subcategories;
    }
    return [];
  }, [currentCatObj, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const active = products.filter((p) => p.active && p.status !== 'draft');
    const byCat =
      selectedCategory === 'All'
        ? active
        : active.filter((p) => productMatchesCategory(p, selectedCategory));

    const bySub =
      selectedSubcategory === 'All'
        ? byCat
        : byCat.filter(
            (p) =>
              p.subcategory === selectedSubcategory || p.category === selectedSubcategory
          );

    return [...bySub].sort((a, b) => {
      if (collectionsSort === 'price-asc') return a.price - b.price;
      if (collectionsSort === 'price-desc') return b.price - a.price;
      if (collectionsSort === 'popular') return (b.soldCount || 0) - (a.soldCount || 0);
      return Number(b.featured) - Number(a.featured);
    });
  }, [
    collectionsSort,
    productMatchesCategory,
    products,
    selectedCategory,
    selectedSubcategory,
  ]);

  const mobileCols = storeConfig.gridColsMobile === 3 ? 3 : 2;
  const desktopCols = storeConfig.gridColsDesktop || 4;
  const gridClass = getResponsiveProductGridClass(productDisplayMode, mobileCols, desktopCols);
  const isDense = productDisplayMode === 'grid' && (mobileCols === 3 || desktopCols >= 5);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-5 sm:space-y-7">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={goBack}
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.product.back}</span>
          </button>
          <div className="flex items-baseline gap-3">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)]">
              {selectedCategory === 'All'
                ? categoriesTitle
                : getCategoryLabel(selectedCategory)}
            </h1>
            <span className="text-xs sm:text-sm text-[var(--text-muted)] tabular-nums">
              {filteredProducts.length} {t.collections.available}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {/* Customer Display Mode Switcher */}
          <div className="inline-flex items-center bg-[var(--bg-elevated)] rounded-full p-1 border border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => setProductDisplayMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                productDisplayMode === 'list'
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>{t.collections.listView}</span>
            </button>
            <button
              type="button"
              onClick={() => setProductDisplayMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                productDisplayMode === 'grid'
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{t.collections.gridView}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-4 h-4 text-[var(--text-muted)]" />
            <select
              value={collectionsSort}
              onChange={(e) =>
                setCollectionsSort(
                  e.target.value as 'featured' | 'price-asc' | 'price-desc' | 'popular'
                )
              }
              aria-label="Sort products"
              className="text-xs sm:text-sm font-medium bg-[var(--bg-elevated)] border border-[var(--border-color)] rounded-full px-4 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)] cursor-pointer"
            >
              <option value="featured">{t.collections.featured}</option>
              <option value="popular">{t.collections.popular}</option>
              <option value="price-asc">{t.collections.priceAsc}</option>
              <option value="price-desc">{t.collections.priceDesc}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('All');
            setSelectedSubcategory('All');
          }}
          className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            selectedCategory === 'All'
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-sm'
              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)]'
          }`}
        >
          {t.categories.All}
        </button>

        {activeCategories.map((cat) => {
          const isActive =
            selectedCategory === cat.id ||
            selectedCategory === cat.nameEn ||
            selectedCategory === cat.nameAr;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setSelectedSubcategory('All');
              }}
              className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-sm'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)]'
              }`}
            >
              {isRtl ? cat.nameAr : cat.nameEn}
            </button>
          );
        })}
      </div>

      {/* Category Offer Banners Carousel */}
      <OfferBannerCarousel
        categoryId={
          currentCatObj?.id || (selectedCategory === 'All' ? 'all' : selectedCategory)
        }
      />

      {/* Category Design Hero Header when inspecting a specific category */}
      {currentCatObj && (
        <CategoryBanner category={currentCatObj} count={filteredProducts.length} />
      )}

      {/* Subcategory Chips */}
      {availableSubcategories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedSubcategory('All')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
              selectedSubcategory === 'All'
                ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-xs'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            {t.collections.allSubcategories}
          </button>
          {availableSubcategories.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSelectedSubcategory(sub)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                selectedSubcategory === sub
                  ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-xs'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {t.categories[sub] || sub}
            </button>
          ))}
        </div>
      )}

      {filteredProducts.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-12 text-center space-y-3">
          <p className="font-display font-bold text-lg text-[var(--text-primary)]">
            {t.collections.emptyTitle}
          </p>
          <p className="text-sm text-[var(--text-muted)]">{t.collections.emptyDesc}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSelectedSubcategory('All');
            }}
            className="mt-2 px-6 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
          >
            {t.collections.showAll}
          </button>
        </div>
      ) : (
        <>
          <SneakerCarouselShowcase
            products={filteredProducts}
            originId="collections-carousel"
          />

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] tabular-nums">
                {filteredProducts.length} {isRtl ? 'نتيجة' : 'Results'}
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                {productDisplayMode === 'list' ? t.collections.listView : t.collections.gridView}
              </span>
            </div>

            <div className={gridClass}>
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  originId={`collections-${productDisplayMode}`}
                  viewMode={productDisplayMode}
                  dense={isDense}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
