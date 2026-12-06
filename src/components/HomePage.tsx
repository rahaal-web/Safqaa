import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SneakerCategory } from '../types/store';
import { ProductCard } from './ProductCard';
import { SneakerImage } from './SneakerImage';

export const HomePage: React.FC = () => {
  const {
    products,
    offers,
    catalogLoading,
    catalogSeeded,
    isAdmin,
    publishLaunchCatalog,
    navigate,
    t,
    isRtl,
  } = useStore();

  const [offerIdx, setOfferIdx] = useState(0);
  const [publishing, setPublishing] = useState(false);

  const activeOffers = offers.filter((o) => o.active);
  const currentOffer = activeOffers[offerIdx] || activeOffers[0];
  const heroProduct =
    products.find((p) => p.id === currentOffer?.productId) || products[0];

  const activeProducts = products.filter((p) => p.active);
  const runningSneakers = activeProducts
    .filter((p) => p.category === 'Running')
    .slice(0, 4);
  const bestSellers = [...activeProducts]
    .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
    .slice(0, 4);

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await publishLaunchCatalog();
    } finally {
      setPublishing(false);
    }
  };

  const categories: { name: SneakerCategory; count: number }[] = [
    {
      name: 'Running',
      count: activeProducts.filter((p) => p.category === 'Running').length,
    },
    {
      name: 'Lifestyle',
      count: activeProducts.filter((p) => p.category === 'Lifestyle').length,
    },
    {
      name: 'Gym',
      count: activeProducts.filter((p) => p.category === 'Gym').length,
    },
  ];

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      {/* Admin One-Time Catalog Publish Prompt */}
      {isAdmin && !catalogSeeded && (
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

      {/* Section 1: New Collection Hero Slider */}
      <section aria-label={t.home.newCollection}>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[#111114] tracking-tight text-balance">
              {t.home.newCollection}
            </h1>
            <p className="text-sm text-neutral-500 mt-0.5">{t.home.originalDrop}</p>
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

        {/* Hero Banner Card with Smooth Offer Swap */}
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
                    : t.home.featuredDrop}
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-[#111114] tracking-tight text-balance">
                  {currentOffer?.title || heroProduct?.name || 'JMDA Max Lift 001'}
                </h2>
                <p className="text-sm sm:text-base text-neutral-600 max-w-md">
                  {currentOffer?.subtitle || heroProduct?.subtitle}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (heroProduct) {
                        navigate('product', { productId: heroProduct.id });
                      } else {
                        navigate('collections');
                      }
                    }}
                    className="px-6 py-3 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>{t.home.shopNow}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('collections', {
                        category: currentOffer?.category || 'All',
                      })
                    }
                    className="px-5 py-3 rounded-full bg-white text-[#111114] text-sm font-semibold border border-neutral-200 hover:border-neutral-400 transition-colors cursor-pointer"
                  >
                    {t.home.viewCat} {t.categories[currentOffer?.category || 'All']}
                  </button>
                </div>
              </div>

              <div
                onClick={() =>
                  heroProduct && navigate('product', { productId: heroProduct.id })
                }
                className="flex items-center justify-center cursor-pointer"
              >
                <div className="w-full max-w-md aspect-[4/3] flex items-center justify-center">
                  <SneakerImage
                    src={currentOffer?.bannerImage || heroProduct?.images[0] || ''}
                    alt={currentOffer?.title || 'Safqa Featured Sneaker'}
                    className="w-full h-full object-contain -rotate-6 hover:rotate-0 transition-transform duration-300"
                  />
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Offer Slider Dots */}
        {activeOffers.length > 1 && (
          <div className="flex items-center justify-center gap-2 mt-4">
            {activeOffers.map((offer, idx) => (
              <button
                key={offer.id}
                type="button"
                onClick={() => setOfferIdx(idx)}
                aria-label={`View offer ${offer.title}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === offerIdx ? 'w-5 bg-[#DF1B33]' : 'w-2 bg-neutral-300 hover:bg-neutral-400'
                }`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Category Quick Strip */}
      <section aria-label={t.collections.title} className="grid grid-cols-3 gap-3 sm:gap-5">
        {categories.map((cat) => (
          <button
            key={cat.name}
            type="button"
            onClick={() => navigate('collections', { category: cat.name })}
            className="bg-white border border-neutral-200/80 hover:border-[#DF1B33] rounded-2xl p-4 sm:p-5 text-start transition-all hover:shadow-sm cursor-pointer flex items-center justify-between gap-2"
          >
            <div>
              <span className="font-display font-bold text-sm sm:text-base text-[#111114] block">
                {t.categories[cat.name]}
              </span>
              <span className="text-xs text-neutral-500 tabular-nums">
                {cat.count} {t.home.itemsCount}
              </span>
            </div>
            <ArrowIcon className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>
        ))}
      </section>

      {/* Section 3: Running Collection */}
      <section aria-label={t.categories.Running}>
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111114]">
              {t.categories.Running}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
              {runningSneakers.length} {t.home.itemsCount}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('collections', { category: 'Running' })}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#111114] hover:text-[#DF1B33] transition-colors cursor-pointer"
          >
            <span>{t.home.seeAll}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>

        {catalogLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-72 rounded-3xl bg-[#F5F5F7] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {runningSneakers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Best Sellers */}
      <section aria-label={t.home.bestSellers}>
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

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </div>
  );
};
