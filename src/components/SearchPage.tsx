import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  LayoutList,
  Search as SearchIcon,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getResponsiveProductGridClass } from '../utils/categoryDesign';
import {
  categoryHasSizesField,
  getMeaningfulProductSizes,
  resolveCategoryForProduct,
} from '../utils/categoryFields';
import { ProductCard } from './ProductCard';

export const SearchPage: React.FC = () => {
  const {
    products,
    categories,
    activeCategories,
    searchQuery,
    setSearchQuery,
    searchCategory,
    setSearchCategory,
    searchSizeFilter,
    setSearchSizeFilter,
    searchMaxPrice,
    setSearchMaxPrice,
    searchSortBy,
    setSearchSortBy,
    productMatchesCategory,
    storeConfig,
    productDisplayMode,
    setProductDisplayMode,
    formatPrice,
    goBack,
    t,
    isRtl,
  } = useStore();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const selectedCatObj = useMemo(
    () =>
      searchCategory === 'All'
        ? undefined
        : activeCategories.find(
            (c) =>
              c.id === searchCategory ||
              c.nameEn.toLowerCase() === searchCategory.toLowerCase() ||
              c.nameAr === searchCategory
          ),
    [activeCategories, searchCategory]
  );

  const availableSizes = useMemo(() => {
    if (selectedCatObj && !categoryHasSizesField(selectedCatObj, selectedCatObj.productType)) {
      return [];
    }
    const sizeSet = new Set<string>();
    const active = products.filter((p) => p.active && p.status !== 'draft');
    const scoped =
      searchCategory === 'All'
        ? active
        : active.filter((p) => productMatchesCategory(p, searchCategory));
    scoped.forEach((p) => {
      const cat = resolveCategoryForProduct(p, categories);
      getMeaningfulProductSizes(p, cat).forEach((s) => sizeSet.add(s));
    });
    return Array.from(sizeSet).sort((a, b) => {
      const na = parseFloat(a);
      const nb = parseFloat(b);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
  }, [categories, productMatchesCategory, products, searchCategory, selectedCatObj]);

  const showSizeFilter = availableSizes.length > 0;
  const effectiveSizeFilter =
    showSizeFilter && (searchSizeFilter === 'All' || availableSizes.includes(searchSizeFilter))
      ? searchSizeFilter
      : 'All';

  const priceCeiling = useMemo(
    () =>
      Math.max(
        500,
        ...products.map((p) => Math.ceil((p.price || 0) / 500) * 500)
      ),
    [products]
  );

  const effectiveMaxLimit =
    searchMaxPrice >= 25000 && priceCeiling > 25000
      ? priceCeiling
      : Math.min(searchMaxPrice, priceCeiling);

  const results = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.active || p.status === 'draft') return false;
      if (searchCategory !== 'All' && !productMatchesCategory(p, searchCategory)) return false;
      if (effectiveSizeFilter !== 'All') {
        const cat = resolveCategoryForProduct(p, categories);
        if (!getMeaningfulProductSizes(p, cat).includes(effectiveSizeFilter)) return false;
      }
      if (p.price > effectiveMaxLimit) return false;
      if (!q) return true;
      const attrMatch = p.attributes
        ? Object.values(p.attributes).some(
            (v) => typeof v === 'string' && v.toLowerCase().includes(q)
          )
        : false;
      return (
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.subcategory || '').toLowerCase().includes(q) ||
        attrMatch ||
        p.colors.some((c) => c.name.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (searchSortBy === 'price-asc') return a.price - b.price;
      if (searchSortBy === 'price-desc') return b.price - a.price;
      return (b.soldCount || 0) - (a.soldCount || 0);
    });
  }, [
    categories,
    effectiveMaxLimit,
    effectiveSizeFilter,
    productMatchesCategory,
    products,
    searchCategory,
    searchQuery,
    searchSortBy,
  ]);

  const handleSelectSearchCategory = (catId: string) => {
    setSearchCategory(catId);
    setSearchSizeFilter('All');
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSearchCategory('All');
    setSearchSizeFilter('All');
    setSearchMaxPrice(priceCeiling);
    setSearchSortBy('relevance');
  };

  const mobileCols = storeConfig.gridColsMobile === 3 ? 3 : 2;
  const desktopCols = storeConfig.gridColsDesktop || 4;
  const gridClass = getResponsiveProductGridClass(productDisplayMode, mobileCols, desktopCols);
  const isDense = productDisplayMode === 'grid' && (mobileCols === 3 || desktopCols >= 5);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="hidden md:flex items-center">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{t.product.back}</span>
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <SearchIcon className="w-5 h-5 text-[var(--text-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.search.placeholder}
            aria-label={t.nav.search}
            className="w-full h-12 ps-12 pe-10 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-card)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute end-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          className={`h-12 px-5 rounded-full border text-sm font-semibold inline-flex items-center gap-2 transition-colors shrink-0 cursor-pointer ${
            filtersOpen
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent'
              : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--text-muted)]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="hidden sm:inline">{t.search.filters}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => handleSelectSearchCategory('All')}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
              searchCategory === 'All'
                ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            {t.categories.All}
          </button>

          {activeCategories.map((cat) => {
            const active = searchCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectSearchCategory(cat.id)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {isRtl ? cat.nameAr : cat.nameEn}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center bg-[var(--bg-elevated)] rounded-full p-1 border border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => setProductDisplayMode('list')}
              aria-label={t.collections.listView}
              className={`p-1.5 rounded-full transition-all cursor-pointer ${
                productDisplayMode === 'list'
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setProductDisplayMode('grid')}
              aria-label={t.collections.gridView}
              className={`p-1.5 rounded-full transition-all cursor-pointer ${
                productDisplayMode === 'grid'
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>

          <select
            value={searchSortBy}
            onChange={(e) =>
              setSearchSortBy(e.target.value as 'relevance' | 'price-asc' | 'price-desc')
            }
            aria-label="Sort results"
            className="text-xs sm:text-sm font-medium bg-[var(--bg-elevated)] border border-[var(--border-color)] rounded-full px-4 py-2 text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            <option value="relevance">{t.search.sortPopular}</option>
            <option value="price-asc">{t.collections.priceAsc}</option>
            <option value="price-desc">{t.collections.priceDesc}</option>
          </select>
        </div>
      </div>

      {filtersOpen && (
        <div
          className={`bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-5 grid grid-cols-1 ${
            showSizeFilter ? 'md:grid-cols-2' : ''
          } gap-6`}
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
              <span>{t.search.maxPrice}</span>
              <span className="tabular-nums text-[var(--text-primary)]">
                {formatPrice(effectiveMaxLimit)}
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={priceCeiling}
              step={50}
              value={effectiveMaxLimit}
              onChange={(e) => setSearchMaxPrice(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)] cursor-pointer"
            />
          </div>

          {showSizeFilter && (
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-[var(--text-secondary)] block">
                {t.search.usSize}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {['All', ...availableSizes].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSearchSizeFilter(sz)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold tabular-nums cursor-pointer ${
                      effectiveSizeFilter === sz
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-color)]'
                    }`}
                  >
                    {sz === 'All' ? t.categories.All : sz}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span className="tabular-nums">
          {results.length} {t.search.matching}
        </span>
        {(searchQuery ||
          searchCategory !== 'All' ||
          searchSizeFilter !== 'All' ||
          effectiveMaxLimit < priceCeiling) && (
          <button
            type="button"
            onClick={resetFilters}
            className="font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 hover:opacity-80 cursor-pointer"
          >
            {t.search.reset}
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-12 text-center space-y-3">
          <p className="font-display font-bold text-lg text-[var(--text-primary)]">
            {t.search.emptyTitle}
          </p>
          <p className="text-sm text-[var(--text-muted)]">{t.search.emptyDesc}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
          >
            {t.search.clearFilters}
          </button>
        </div>
      ) : (
        <div className={gridClass}>
          {results.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              originId="search"
              viewMode={productDisplayMode}
              dense={isDense}
            />
          ))}
        </div>
      )}
    </div>
  );
};
