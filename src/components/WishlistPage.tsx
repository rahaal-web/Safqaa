import React from 'react';
import { ArrowLeft, ArrowRight, Heart, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SneakerImage } from './SneakerImage';

export const WishlistPage: React.FC = () => {
  const {
    products,
    wishlistIds,
    toggleWishlist,
    addToCart,
    formatPrice,
    navigate,
    goBack,
    t,
    isRtl,
  } = useStore();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  const clearWishlist = async () => {
    for (const id of [...wishlistIds]) {
      await toggleWishlist(id);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="hidden md:flex items-center">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{t.product.back}</span>
        </button>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
            {t.wishlist.title}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5 tabular-nums">
            {savedProducts.length} {t.wishlist.saved}
          </p>
        </div>
        {savedProducts.length > 0 && (
          <button
            type="button"
            onClick={clearWishlist}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-[#DF1B33] hover:text-[#DF1B33] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.wishlist.clearAll}</span>
          </button>
        )}
      </div>

      {savedProducts.length === 0 ? (
        <div className="bg-[#F5F5F7] rounded-3xl p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-white mx-auto flex items-center justify-center text-[#DF1B33] shadow-xs">
            <Heart className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-xl text-[#111114]">
            {t.wishlist.emptyTitle}
          </h2>
          <p className="text-sm text-neutral-500 max-w-sm mx-auto">
            {t.wishlist.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => navigate('collections')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold hover:bg-[#C21429] transition-colors cursor-pointer"
          >
            <span>{t.wishlist.explore}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {savedProducts.map((product) => {
            const defaultColor = product.colors[0] || { name: 'Default', hex: '#111114' };
            const defaultSize = product.sizes.includes('10')
              ? '10'
              : product.sizes[0] || 'Standard';
            return (
              <div
                key={product.id}
                onClick={() => navigate('product', { productId: product.id })}
                className="bg-white rounded-3xl p-4 sm:p-5 border border-neutral-100 shadow-[0_6px_24px_rgba(0,0,0,0.04)] flex items-center gap-4 sm:gap-6 cursor-pointer hover:shadow-[0_12px_30px_rgba(0,0,0,0.07)] transition-all"
              >
                <div className="w-24 h-20 sm:w-32 sm:h-24 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
                  <SneakerImage
                    src={product.images[0] || ''}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base sm:text-lg text-[#111114] truncate">
                        {product.name}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1">
                        {product.colors.slice(0, 4).map((c, idx) => (
                          <span
                            key={`${c.name}-${idx}`}
                            className="w-2.5 h-2.5 rounded-full border border-black/10"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleWishlist(product.id);
                      }}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="p-2 rounded-full hover:bg-red-50 cursor-pointer shrink-0"
                    >
                      <Heart className="w-5 h-5 text-[#DF1B33] fill-[#DF1B33]" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-display font-extrabold text-base sm:text-lg text-[#111114] tabular-nums">
                      {formatPrice(product.price)}
                    </span>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        void addToCart(product, defaultSize, defaultColor, 1);
                      }}
                      aria-label={`Add ${product.name} to cart`}
                      className="w-9 h-9 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] hover:bg-[#DF1B33] hover:text-white hover:border-[#DF1B33] transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
