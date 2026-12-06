import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Heart,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SneakerImage } from './SneakerImage';

export const ProductDetailsPage: React.FC = () => {
  const {
    products,
    selectedProductId,
    wishlistIds,
    toggleWishlist,
    addToCart,
    navigate,
    goBack,
    cartCount,
    t,
    isRtl,
  } = useStore();

  const product =
    products.find((p) => p.id === selectedProductId) || products[0];

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(
    product?.sizes.includes('10') ? '10' : product?.sizes[0] || '10'
  );
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [swipeProgress, setSwipeProgress] = useState(0);
  const [adding, setAdding] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setSelectedSize(
      product.sizes.includes('10') ? '10' : product.sizes[0] || '10'
    );
    setSelectedColorIdx(0);
  }, [product?.id]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="font-display font-bold text-xl">{t.product.notFound}</p>
        <button
          type="button"
          onClick={() => navigate('collections')}
          className="px-6 py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
        >
          {t.product.backToCollections}
        </button>
      </div>
    );
  }

  const isWishlisted = wishlistIds.includes(product.id);
  const activeColor = product.colors[selectedColorIdx] || product.colors[0];

  const triggerAddToCart = async (goToCart = false) => {
    if (adding || product.stock <= 0) return;
    setAdding(true);
    try {
      await addToCart(product, selectedSize, activeColor, 1);
      if (goToCart) {
        navigate('cart');
      }
    } finally {
      setAdding(false);
      setSwipeProgress(0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const pct = Math.min(1, Math.max(0, (e.clientX - rect.left - 24) / (rect.width - 56)));
    setSwipeProgress(pct);
    if (pct >= 0.85) {
      draggingRef.current = false;
      void triggerAddToCart(false);
    }
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
    setSwipeProgress(0);
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
      <div className="hidden md:flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-[#111114] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.product.back}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('cart')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F5F5F7] text-sm font-semibold text-[#111114] cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          <span className="tabular-nums">
            {t.product.bag} ({cartCount})
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Mobile Title */}
        <div className="lg:hidden flex items-center justify-between">
          <div>
            <h1 className="font-display font-extrabold text-2xl text-[#111114]">
              {product.name}
            </h1>
            <p className="text-xs text-neutral-500">{product.subtitle}</p>
          </div>
          <div className="flex items-center gap-1 text-xs font-semibold text-neutral-700">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span className="tabular-nums">{product.rating || 4.8}</span>
          </div>
        </div>

        {/* Left/Center Visual Stage */}
        <div className="lg:col-span-7 bg-[#F5F5F7] rounded-3xl p-4 sm:p-6 relative">
          <div className="grid grid-cols-[auto_1fr_auto] gap-3 sm:gap-5 items-center">
            <div className="flex flex-col items-center gap-2 z-10">
              <span className="text-xs font-semibold text-neutral-500 mb-1">
                {t.product.size}
              </span>
              {product.sizes.slice(0, 6).map((sz) => {
                const active = selectedSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`w-10 h-9 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                      active
                        ? 'bg-[#111114] text-white shadow-md scale-105'
                        : 'bg-white text-[#111114] border border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>

            <div className="aspect-[4/3] w-full flex items-center justify-center overflow-hidden rounded-2xl">
              <SneakerImage
                src={product.images[selectedImageIdx] || product.images[0] || ''}
                alt={`${product.name} — ${activeColor?.name}`}
                fallbackLabel={product.name}
                className="w-full h-full object-contain -rotate-6 hover:rotate-0 transition-transform duration-300"
              />
            </div>

            <div className="flex flex-col items-center justify-between self-stretch py-2 z-10">
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs font-semibold text-neutral-500">
                  {t.product.fav}
                </span>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className="w-10 h-10 rounded-xl bg-white border border-neutral-200 flex items-center justify-center shadow-xs hover:border-[#DF1B33] cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isWishlisted
                        ? 'text-[#DF1B33] fill-[#DF1B33]'
                        : 'text-[#111114]'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-col items-center gap-2 mt-6">
                {product.colors.map((col, idx) => {
                  const active = idx === selectedColorIdx;
                  return (
                    <button
                      key={col.name}
                      type="button"
                      onClick={() => setSelectedColorIdx(idx)}
                      title={col.name}
                      aria-label={`Color ${col.name}`}
                      className={`w-8 h-8 rounded-xl bg-white border flex items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'border-[#111114] ring-2 ring-[#111114]/20 scale-105'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/10"
                        style={{ backgroundColor: col.hex }}
                      />
                    </button>
                  );
                })}
                <span className="text-[11px] font-medium text-neutral-500 mt-0.5">
                  {t.product.color}
                </span>
              </div>
            </div>
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center justify-center gap-3 mt-5 pt-4 border-t border-neutral-200/70">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-16 h-12 rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-white ${
                    idx === selectedImageIdx
                      ? 'border-[#DF1B33] shadow-sm'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <SneakerImage
                    src={img}
                    alt={`${product.name} angle ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase Module */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-neutral-100 shadow-[0_10px_30px_rgba(0,0,0,0.04)] space-y-6">
          <div className="hidden lg:block space-y-1.5">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>
                {t.categories[product.category]} ·{' '}
                {product.stock > 0 ? `${product.stock} ${t.product.inStock}` : t.product.soldOut}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-neutral-700">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {product.rating || 4.8}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-3xl text-[#111114] tracking-tight">
              {product.name}
            </h1>
            <p className="text-sm text-neutral-500">{product.subtitle}</p>
          </div>

          <div className="flex items-center justify-between bg-[#F5F5F7] rounded-2xl px-4 py-3 text-sm">
            <div>
              <span className="text-xs text-neutral-500 block">
                {t.product.selectedVariant}
              </span>
              <span className="font-semibold text-[#111114]">
                US {selectedSize} · {activeColor?.name}
              </span>
            </div>
            <div className="text-end">
              <span className="text-xs text-neutral-500 block">
                {t.product.availability}
              </span>
              <span
                className={`text-xs font-semibold ${
                  product.stock > 0 ? 'text-emerald-700' : 'text-[#DF1B33]'
                }`}
              >
                {product.stock > 0 ? t.product.readyToShip : t.product.soldOut}
              </span>
            </div>
          </div>

          {product.sizes.length > 6 && (
            <div className="space-y-2">
              <span className="text-xs font-semibold text-neutral-500">
                {t.product.allSizes}
              </span>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                      selectedSize === sz
                        ? 'bg-[#111114] text-white'
                        : 'bg-[#F5F5F7] text-[#111114]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-sm text-neutral-600 leading-relaxed">
            {product.description}
          </p>

          <div className="pt-2 space-y-4">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display font-extrabold text-3xl text-[#111114] tabular-nums">
                    $ {product.price}
                  </span>
                  {product.compareAtPrice && product.compareAtPrice > product.price && (
                    <span className="text-base text-neutral-400 line-through tabular-nums">
                      $ {product.compareAtPrice}
                    </span>
                  )}
                </div>
                <span className="text-xs text-neutral-400">{t.product.price}</span>
              </div>
              <button
                type="button"
                disabled={product.stock <= 0 || adding}
                onClick={() => triggerAddToCart(true)}
                className="text-xs font-semibold text-[#DF1B33] hover:underline cursor-pointer disabled:opacity-40"
              >
                {t.product.buyNow}
              </button>
            </div>

            <div
              ref={trackRef}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onClick={() => triggerAddToCart(false)}
              role="button"
              tabIndex={0}
              dir="ltr"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  void triggerAddToCart(false);
                }
              }}
              aria-label={t.product.addToCart}
              className={`relative h-14 rounded-full bg-[#111114] text-white flex items-center justify-center px-4 select-none overflow-hidden cursor-pointer transition-colors hover:bg-[#1C1C22] ${
                product.stock <= 0 ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  draggingRef.current = true;
                }}
                style={{
                  transform: `translateX(${swipeProgress * 180}px)`,
                }}
                className="absolute left-2 w-10 h-10 rounded-full bg-[#DF1B33] flex items-center justify-center text-white shadow-md transition-transform duration-75"
              >
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="font-semibold text-sm flex items-center gap-1.5 pl-8">
                <span>
                  {product.stock <= 0
                    ? t.product.outOfStockBtn
                    : adding
                    ? t.product.adding
                    : t.product.addToCart}
                </span>
                <ChevronRight className="w-4 h-4 opacity-70" />
                <ChevronRight className="w-4 h-4 -ml-3 opacity-85" />
                <ChevronRight className="w-4 h-4 -ml-3" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
