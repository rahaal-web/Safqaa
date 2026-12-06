import React, { useMemo, useState } from 'react';
import { Search as SearchIcon, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SneakerCategory } from '../types/store';
import { ProductCard } from './ProductCard';

const CATEGORIES: ('All' | SneakerCategory)[] = ['All', 'Running', 'Lifestyle', 'Gym'];
const ALL_SIZES = ['All', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12'];

export const SearchPage: React.FC = () => {
  const { products, searchQuery, setSearchQuery, t } = useStore();
  const [category, setCategory] = useState<'All' | SneakerCategory>('All');
  const [sizeFilter, setSizeFilter] = useState('All');
  const [maxPrice, setMaxPrice] = useState(350);
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc'>('relevance');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const results = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.active) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (sizeFilter !== 'All' && !p.sizes.includes(sizeFilter)) return false;
      if (p.price > maxPrice) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.colors.some((c) => c.name.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      return (b.soldCount || 0) - (a.soldCount || 0);
    });
  }, [category, maxPrice, products, searchQuery, sizeFilter, sortBy]);

  const resetFilters = () => {
    setSearchQuery('');
    setCategory('All');
    setSizeFilter('All');
    setMaxPrice(350);
    setSortBy('relevance');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <SearchIcon className="w-5 h-5 text-neutral-400 absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.search.placeholder}
            aria-label={t.nav.search}
            className="w-full h-12 ps-12 pe-10 rounded-full bg-[#F5F5F7] border border-transparent focus:border-[#DF1B33] focus:bg-white text-sm text-[#111114] placeholder:text-neutral-400 focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute end-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-neutral-200 text-neutral-500 cursor-pointer"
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
              ? 'bg-[#111114] text-white border-[#111114]'
              : 'bg-white text-[#111114] border-neutral-200 hover:border-neutral-400'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="hidden sm:inline">{t.search.filters}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-[#DF1B33] text-white'
                  : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {t.categories[cat]}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'relevance' | 'price-asc' | 'price-desc')}
          aria-label="Sort results"
          className="text-xs sm:text-sm font-medium bg-[#F5F5F7] rounded-full px-4 py-2 text-[#111114] focus:outline-none cursor-pointer"
        >
          <option value="relevance">{t.search.sortPopular}</option>
          <option value="price-asc">{t.collections.priceAsc}</option>
          <option value="price-desc">{t.collections.priceDesc}</option>
        </select>
      </div>

      {filtersOpen && (
        <div className="bg-[#F5F5F7] rounded-3xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-neutral-600">
              <span>{t.search.maxPrice}</span>
              <span className="tabular-nums text-[#111114]">$ {maxPrice}</span>
            </div>
            <input
              type="range"
              min={100}
              max={400}
              step={10}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#DF1B33] cursor-pointer"
            />
          </div>

          <div className="space-y-2.5">
            <span className="text-xs font-semibold text-neutral-600 block">
              {t.search.usSize}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSizeFilter(sz)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold tabular-nums cursor-pointer ${
                    sizeFilter === sz
                      ? 'bg-[#111114] text-white'
                      : 'bg-white text-neutral-700 border border-neutral-200'
                  }`}
                >
                  {sz === 'All' ? t.categories.All : sz}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-neutral-500">
        <span className="tabular-nums">
          {results.length} {t.search.matching}
        </span>
        {(searchQuery || category !== 'All' || sizeFilter !== 'All' || maxPrice < 350) && (
          <button
            type="button"
            onClick={resetFilters}
            className="font-semibold text-[#DF1B33] hover:underline cursor-pointer"
          >
            {t.search.reset}
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <div className="bg-[#F5F5F7] rounded-3xl p-12 text-center space-y-3">
          <p className="font-display font-bold text-lg text-[#111114]">
            {t.search.emptyTitle}
          </p>
          <p className="text-sm text-neutral-500">{t.search.emptyDesc}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-2.5 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
          >
            {t.search.clearFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {results.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
