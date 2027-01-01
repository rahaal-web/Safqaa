import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpDown, LayoutGrid, LayoutList } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { getResponsiveProductGridClass } from '../utils/categoryDesign';
import {
  inferSubcategoryIconName,
  SUBCATEGORY_ALL_ICON_KEY,
} from '../utils/categoryIcons';
import { CategoryIconBox } from './CategoryIconVisual';
import { ProductCard } from './ProductCard';
import { SneakerCarouselShowcase } from './SneakerCarouselShowcase';

const StaticCategoryBanner: React.FC<{ imageUrl?: string; alt: string }> = ({
  imageUrl,
  alt,
}) => {
  const rawUrl = (imageUrl || '').trim();
  const resolvedUrl = useResolvedAssetUrl(rawUrl || undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [rawUrl, resolvedUrl]);

  if (!rawUrl || !resolvedUrl || failed) return null;

  return (
    <div className="w-full overflow-hidden rounded-[26px] sm:rounded-[30px] shadow-[0_12px_34px_-12px_rgba(17,17,20,0.16)] bg-[var(--bg-secondary)] border border-[var(--border-color)]">
      <img
        src={resolvedUrl}
        alt={alt}
        loading="eager"
        decoding="async"
        onError={() => setFailed(true)}
        className="w-full h-[185px] sm:h-[250px] lg:h-[300px] object-cover block"
      />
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

      {/* Static Category Image */}
      {currentCatObj && (
        <StaticCategoryBanner
          imageUrl={
            currentCatObj.bannerImage?.trim() ||
            (currentCatObj.backgroundMode === 'image'
              ? currentCatObj.backgroundValue?.trim()
              : '')
          }
          alt={isRtl ? currentCatObj.nameAr : currentCatObj.nameEn}
        />
      )}

      {/* Subcategory Selector */}
      {availableSubcategories.length > 0 && (() => {
        const subIcons = currentCatObj?.subcategoryIcons || {};
        const allIconCfg = subIcons[SUBCATEGORY_ALL_ICON_KEY] || subIcons['__all__'];
        const allLabel = t.collections.allSubcategories;
        const isAllActive = selectedSubcategory === 'All';

        return (
          <div
            role="tablist"
            aria-label={isRtl ? 'الأقسام الفرعية' : 'Subcategories'}
            className="flex items-start gap-3 sm:gap-3.5 overflow-x-auto py-1.5 px-0.5 no-scrollbar"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isAllActive}
              aria-label={allLabel}
              title={allLabel}
              onClick={() => setSelectedSubcategory('All')}
              className="w-16 sm:w-20 shrink-0 flex flex-col items-center gap-1.5 text-center transition-transform cursor-pointer active:scale-95 group"
            >
              <span
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-[22px] overflow-hidden flex items-center justify-center transition-all ${
                  isAllActive
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-sm ring-2 ring-[var(--brand-primary)]/45'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] group-hover:bg-[var(--bg-hover)] border border-[var(--border-color)]'
                }`}
              >
                <CategoryIconBox
                  iconUrl={allIconCfg?.iconUrl}
                  iconName={allIconCfg?.iconName || inferSubcategoryIconName('all')}
                  alt=""
                  boxClassName="w-full h-full flex items-center justify-center overflow-hidden"
                  imgClassName="w-full h-full object-cover"
                  fallbackClassName="w-7 h-7 sm:w-8 sm:h-8"
                />
              </span>
              <span
                className={`w-full text-[11px] sm:text-xs leading-tight text-center line-clamp-2 break-words transition-colors ${
                  isAllActive
                    ? 'font-bold text-[var(--text-primary)]'
                    : 'font-semibold text-[var(--text-secondary)]'
                }`}
              >
                {allLabel}
              </span>
            </button>

            {availableSubcategories.map((sub) => {
              const isActive = selectedSubcategory === sub;
              const subLabel = t.categories[sub] || sub;
              const cfg = subIcons[sub];
              return (
                <button
                  key={sub}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={subLabel}
                  title={subLabel}
                  onClick={() => setSelectedSubcategory(sub)}
                  className="w-16 sm:w-20 shrink-0 flex flex-col items-center gap-1.5 text-center transition-transform cursor-pointer active:scale-95 group"
                >
                  <span
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-[22px] overflow-hidden flex items-center justify-center transition-all ${
                      isActive
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-sm ring-2 ring-[var(--brand-primary)]/45'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] group-hover:bg-[var(--bg-hover)] border border-[var(--border-color)]'
                    }`}
                  >
                    <CategoryIconBox
                      iconUrl={cfg?.iconUrl}
                      iconName={cfg?.iconName || inferSubcategoryIconName(sub)}
                      alt=""
                      boxClassName="w-full h-full flex items-center justify-center overflow-hidden"
                      imgClassName="w-full h-full object-cover"
                      fallbackClassName="w-7 h-7 sm:w-8 sm:h-8"
                    />
                  </span>
                  <span
                    className={`w-full text-[11px] sm:text-xs leading-tight text-center line-clamp-2 break-words transition-colors ${
                      isActive
                        ? 'font-bold text-[var(--text-primary)]'
                        : 'font-semibold text-[var(--text-secondary)]'
                    }`}
                  >
                    {subLabel}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })()}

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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] tabular-nums">
                {filteredProducts.length} {isRtl ? 'نتيجة' : 'Results'}
              </h2>

              <div className="flex items-center gap-2 flex-wrap">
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
