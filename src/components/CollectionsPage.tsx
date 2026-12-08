import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DepartmentStorefront } from './DepartmentStorefront';
import { ProductCard } from './ProductCard';
import { QuickAddButton } from './QuickAddButton';
import { SneakerCarouselShowcase } from './SneakerCarouselShowcase';
import { SneakerImage } from './SneakerImage';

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
    formatPrice,
    navigate,
    goBack,
    t,
    isRtl,
  } = useStore();

  const [showAllGrid, setShowAllGrid] = useState(false);

  const categoriesTitle = isRtl
    ? storeConfig.categoriesBtnLabelAr?.trim() || 'أقسام صفقة'
    : storeConfig.categoriesBtnLabelEn?.trim() || 'Shoes & Drops';

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-5 sm:space-y-7">
      {/* Desktop Top Header */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          currentCatObj
            ? 'bg-white/90 backdrop-blur-xs rounded-2xl px-4 py-3 border border-neutral-100/90 shadow-2xs'
            : ''
        }`}
      >
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={goBack}
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.product.back}</span>
          </button>
          <div className="flex items-baseline gap-3">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
              {selectedCategory === 'All'
                ? categoriesTitle
                : getCategoryLabel(selectedCategory)}
            </h1>
            <span className="text-xs sm:text-sm text-neutral-500 tabular-nums">
              {filteredProducts.length} {t.collections.available}
            </span>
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
            className="text-xs sm:text-sm font-medium bg-[#F5F5F7] border border-neutral-200 rounded-full px-4 py-2 text-[#111114] focus:outline-none focus:border-[#111114] cursor-pointer"
          >
            <option value="featured">{t.collections.featured}</option>
            <option value="popular">{t.collections.popular}</option>
            <option value="price-asc">{t.collections.priceAsc}</option>
            <option value="price-desc">{t.collections.priceDesc}</option>
          </select>
        </div>
      </div>

      {/* Category Filter Pills (Reference Style: Black active pill, soft gray inactive pills) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('All');
            setSelectedSubcategory('All');
          }}
          className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            selectedCategory === 'All'
              ? 'bg-[#111114] text-white shadow-sm'
              : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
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
                  ? 'bg-[#111114] text-white shadow-sm'
                  : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {isRtl ? cat.nameAr : cat.nameEn}
            </button>
          );
        })}
      </div>

      {/* Subcategory Chips (if viewing All or no DepartmentStorefront active) */}
      {!currentCatObj && availableSubcategories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedSubcategory('All')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              selectedSubcategory === 'All'
                ? 'bg-[#DF1B33] text-white'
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
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                selectedSubcategory === sub
                  ? 'bg-[#DF1B33] text-white'
                  : 'bg-[#F5F5F7] text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              {t.categories[sub] || sub}
            </button>
          ))}
        </div>
      )}

      {currentCatObj ? (
        <AnimatePresence mode="wait">
          <DepartmentStorefront key={currentCatObj.id} category={currentCatObj} hideExitBar />
        </AnimatePresence>
      ) : null}

      {currentCatObj ? null : filteredProducts.length === 0 ? (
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
        <>
          {/* Hero Horizontal Product Carousel matching the Reference Design */}
          <SneakerCarouselShowcase products={filteredProducts} originId="collections-carousel" />

          {/* Results Header + See All Toggle */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base sm:text-lg text-[#111114] tabular-nums">
                {filteredProducts.length}{' '}
                {isRtl ? 'نتيجة' : 'Results'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAllGrid((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer"
              >
                <span>{showAllGrid ? (isRtl ? 'عرض القائمة' : 'List view') : t.home.seeAll}</span>
                <ForwardIcon className="w-4 h-4" />
              </button>
            </div>

            {showAllGrid ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} originId="collections-grid" />
                ))}
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 bg-white rounded-3xl border border-neutral-100 px-3 sm:px-5 shadow-[0_6px_24px_rgba(0,0,0,0.03)]">
                {filteredProducts.map((product) => {
                  const defaultColor = product.colors[0] || {
                    name: 'Default',
                    hex: '#111114',
                  };
                  const defaultSize = product.sizes.includes('10')
                    ? '10'
                    : product.sizes[0] || 'Standard';

                  return (
                    <motion.div
                      key={product.id}
                      onClick={() =>
                        navigate('product', {
                          productId: product.id,
                          layoutOrigin: 'collections-list',
                        })
                      }
                      whileTap={{ scale: 0.99 }}
                      className="py-3.5 flex items-center justify-between gap-4 cursor-pointer group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <motion.div
                          layoutId={`collections-list-bg-${product.id}`}
                          className="w-20 h-16 sm:w-24 sm:h-18 rounded-2xl bg-[#F5F5F7] shrink-0 overflow-hidden"
                        >
                          <motion.div
                            layoutId={`collections-list-img-${product.id}`}
                            className="w-full h-full"
                          >
                            <SneakerImage
                              src={product.images[0] || ''}
                              alt={product.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          </motion.div>
                        </motion.div>

                        <div className="min-w-0">
                          <motion.h3
                            layoutId={`collections-list-title-${product.id}`}
                            className="font-display font-bold text-sm sm:text-base text-[#111114] truncate group-hover:text-[#DF1B33] transition-colors"
                          >
                            {product.name}
                          </motion.h3>
                          <motion.p
                            layoutId={`collections-list-price-${product.id}`}
                            className="font-display font-bold text-sm text-neutral-700 mt-0.5 tabular-nums"
                          >
                            {formatPrice(product.price)}
                          </motion.p>
                        </div>
                      </div>

                      <QuickAddButton
                        product={product}
                        size={defaultSize}
                        color={defaultColor}
                        variant="dark"
                      />
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
