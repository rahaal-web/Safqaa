import React, { useMemo } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from './ProductCard';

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
    goBack,
    t,
    isRtl,
  } = useStore();

  const categoriesTitle = isRtl
    ? storeConfig.categoriesBtnLabelAr?.trim() || 'أقسام صفقة'
    : storeConfig.categoriesBtnLabelEn?.trim() || 'Safqa Categories';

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={goBack}
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.product.back}</span>
          </button>
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
              {selectedCategory === 'All'
                ? categoriesTitle
                : getCategoryLabel(selectedCategory)}
            </h1>
            <p className="text-sm text-neutral-500 mt-0.5 tabular-nums">
              {filteredProducts.length} {t.collections.available}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <ArrowUpDown className="w-4 h-4 text-neutral-500" />
          <select
            value={collectionsSort}
            onChange={(e) =>
              setCollectionsSort(
                e.target.value as 'featured' | 'price-asc' | 'price-desc' | 'popular'
              )
            }
            aria-label="Sort products"
            className="text-sm font-medium bg-[#F5F5F7] border border-neutral-200 rounded-full px-4 py-2 text-[#111114] focus:outline-none focus:border-[#DF1B33] cursor-pointer"
          >
            <option value="featured">{t.collections.featured}</option>
            <option value="popular">{t.collections.popular}</option>
            <option value="price-asc">{t.collections.priceAsc}</option>
            <option value="price-desc">{t.collections.priceDesc}</option>
          </select>
        </div>
      </div>

      {/* Dynamic Category Filter Tabs */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('All');
            setSelectedSubcategory('All');
          }}
          className={`px-5 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategory === 'All'
              ? 'bg-[#DF1B33] text-white shadow-sm'
              : 'bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-400'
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
              className={`px-5 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#DF1B33] text-white shadow-sm'
                  : 'bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-400'
              }`}
            >
              {isRtl ? cat.nameAr : cat.nameEn}
            </button>
          );
        })}
      </div>

      {/* Subcategory Chips (if applicable) */}
      {availableSubcategories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedSubcategory('All')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              selectedSubcategory === 'All'
                ? 'bg-[#111114] text-white'
                : 'bg-[#F5F5F7] text-neutral-600 hover:bg-neutral-200'
            }`}
          >
            {t.collections.allSubcategories}
          </button>
          {availableSubcategories.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSelectedSubcategory(sub)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                selectedSubcategory === sub
                  ? 'bg-[#111114] text-white'
                  : 'bg-[#F5F5F7] text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              {t.categories[sub] || sub}
            </button>
          ))}
        </div>
      )}

      {filteredProducts.length === 0 ? (
        <div className="bg-[#F5F5F7] rounded-3xl p-12 text-center space-y-3">
          <p className="font-display font-bold text-lg text-[#111114]">
            {t.collections.emptyTitle}
          </p>
          <p className="text-sm text-neutral-500">{t.collections.emptyDesc}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSelectedSubcategory('All');
            }}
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
