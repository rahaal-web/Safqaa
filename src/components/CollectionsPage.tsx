import React, { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SneakerCategory } from '../types/store';
import { ProductCard } from './ProductCard';

const CATEGORIES: ('All' | SneakerCategory)[] = ['All', 'Running', 'Lifestyle', 'Gym'];

export const CollectionsPage: React.FC = () => {
  const { products, selectedCategory, setSelectedCategory, t } = useStore();
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'popular'>('featured');

  const filteredProducts = useMemo(() => {
    const active = products.filter((p) => p.active);
    const byCat =
      selectedCategory === 'All'
        ? active
        : active.filter((p) => p.category === selectedCategory);

    return [...byCat].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'popular') return (b.soldCount || 0) - (a.soldCount || 0);
      return Number(b.featured) - Number(a.featured);
    });
  }, [products, selectedCategory, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
            {t.collections.title}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5 tabular-nums">
            {filteredProducts.length} {t.collections.available}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <ArrowUpDown className="w-4 h-4 text-neutral-500" />
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc' | 'popular')
            }
            aria-label="Sort sneakers"
            className="text-sm font-medium bg-[#F5F5F7] border border-neutral-200 rounded-full px-4 py-2 text-[#111114] focus:outline-none focus:border-[#DF1B33] cursor-pointer"
          >
            <option value="featured">{t.collections.featured}</option>
            <option value="popular">{t.collections.popular}</option>
            <option value="price-asc">{t.collections.priceAsc}</option>
            <option value="price-desc">{t.collections.priceDesc}</option>
          </select>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-5 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#DF1B33] text-white shadow-sm'
                  : 'bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-400'
              }`}
            >
              {t.categories[cat]}
            </button>
          );
        })}
      </div>

      {filteredProducts.length === 0 ? (
        <div className="bg-[#F5F5F7] rounded-3xl p-12 text-center space-y-3">
          <p className="font-display font-bold text-lg text-[#111114]">
            {t.collections.emptyTitle}
          </p>
          <p className="text-sm text-neutral-500">{t.collections.emptyDesc}</p>
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className="mt-2 px-6 py-2.5 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
          >
            {t.collections.showAll}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
