import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/store';
import {
  getDefaultCartVariant,
  getMeaningfulProductColors,
  resolveCategoryForProduct,
} from '../utils/categoryFields';
import { ImageLightbox } from './ImageLightbox';
import { QuickAddButton } from './QuickAddButton';
import { SneakerImage } from './SneakerImage';

export const WishlistPage: React.FC = () => {
  const {
    products,
    categories,
    wishlistIds,
    toggleWishlist,
    formatPrice,
    navigate,
    goBack,
    t,
    isRtl,
  } = useStore();
  const [lightboxProduct, setLightboxProduct] = useState<Product | null>(null);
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
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{t.product.back}</span>
        </button>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)]">
            {t.wishlist.title}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5 tabular-nums">
            {savedProducts.length} {t.wishlist.saved}
          </p>
        </div>
        {savedProducts.length > 0 && (
          <button
            type="button"
            onClick={clearWishlist}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:border-red-500 hover:text-red-500 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.wishlist.clearAll}</span>
          </button>
        )}
      </div>

      {savedProducts.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-[var(--brand-primary)] mx-auto flex items-center justify-center text-[var(--brand-on-primary)] shadow-xs">
            <Heart className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
            {t.wishlist.emptyTitle}
          </h2>
          <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto">
            {t.wishlist.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => navigate('collections')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-sm font-semibold hover:bg-[var(--btn-ink-hover)] transition-colors cursor-pointer"
          >
            <span>{t.wishlist.explore}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {savedProducts.map((product) => {
            const category = resolveCategoryForProduct(product, categories);
            const meaningfulColors = getMeaningfulProductColors(product, category);
            const { size: defaultSize, color: defaultColor } = getDefaultCartVariant(
              product,
              category
            );
            return (
              <div
                key={product.id}
                onClick={() => navigate('product', { productId: product.id })}
                className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-[var(--shadow-card)] flex items-center gap-3.5 sm:gap-6 cursor-pointer hover:border-[var(--border-strong)] transition-all overflow-hidden"
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={isRtl ? `عرض صورة ${product.name}` : `View ${product.name} image`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxProduct(product);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      setLightboxProduct(product);
                    }
                  }}
                  className="w-20 h-20 sm:w-24 sm:h-24 aspect-square rounded-2xl bg-white overflow-hidden shrink-0 cursor-zoom-in"
                >
                  <SneakerImage
                    src={product.images[0] || ''}
                    alt={product.name}
                    noDim
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display font-bold text-sm sm:text-base leading-snug text-[var(--text-primary)] line-clamp-2 break-words">
                        {product.name}
                      </h3>
                      {meaningfulColors.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-1">
                          {meaningfulColors.slice(0, 4).map((c, idx) => (
                            <span
                              key={`${c.name}-${idx}`}
                              className="w-2.5 h-2.5 rounded-full border border-black/10 dark:border-white/20"
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleWishlist(product.id);
                      }}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="p-2 rounded-full hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
                    >
                      <Heart className="w-5 h-5 text-[var(--brand-primary)] fill-[var(--brand-primary)]" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] tabular-nums">
                      {formatPrice(product.price)}
                    </span>
                    <QuickAddButton
                      product={product}
                      size={defaultSize}
                      color={defaultColor}
                      variant="light"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ImageLightbox
        isOpen={Boolean(lightboxProduct)}
        images={lightboxProduct ? lightboxProduct.images.filter(Boolean) : []}
        initialIndex={0}
        alt={lightboxProduct?.name || ''}
        onClose={() => setLightboxProduct(null)}
      />
    </div>
  );
};
