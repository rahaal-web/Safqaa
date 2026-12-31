import React, { useState } from 'react';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product, ProductDisplayMode } from '../types/store';
import {
  getDefaultCartVariant,
  getMeaningfulProductColors,
  getVisibleSpecsForProduct,
  resolveCategoryForProduct,
} from '../utils/categoryFields';
import { QuickAddButton } from './QuickAddButton';
import { SneakerImage } from './SneakerImage';

interface ProductCardProps {
  product: Product;
  originId?: string;
  viewMode?: ProductDisplayMode;
  dense?: boolean;
  imageLoading?: 'lazy' | 'eager';
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  originId = 'grid',
  viewMode = 'grid',
  dense = false,
  imageLoading = 'lazy',
}) => {
  const {
    navigate,
    categories,
    wishlistIds,
    toggleWishlist,
    getCategoryLabel,
    formatPrice,
    t,
    isRtl,
  } = useStore();
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const isWishlisted = wishlistIds.includes(product.id);
  const category = resolveCategoryForProduct(product, categories);
  const meaningfulColors = getMeaningfulProductColors(product, category);
  const defaultVariant = getDefaultCartVariant(product, category);
  const activeColor = meaningfulColors[selectedColorIdx] || defaultVariant.color;
  const defaultSize = defaultVariant.size;
  const specSummary = getVisibleSpecsForProduct(product, category, isRtl)
    .slice(0, dense ? 1 : 2)
    .map((r) => r.value)
    .join(' · ');

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const handleWishlist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await toggleWishlist(product.id);
  };

  if (viewMode === 'list') {
    return (
      <article
        onClick={() =>
          navigate('product', {
            productId: product.id,
            layoutOrigin: originId,
          })
        }
        className="group bg-[var(--bg-card)] rounded-2xl sm:rounded-3xl p-3 sm:p-4 border border-[var(--border-color)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-elevated)] active:scale-[0.992] transition-[transform,box-shadow] duration-150 cursor-pointer flex items-center gap-3.5 sm:gap-5 overflow-hidden"
      >
        {/* Thumbnail */}
        <div
          className="w-24 sm:w-28 aspect-square bg-white rounded-2xl overflow-hidden shrink-0 relative flex items-center justify-center"
        >
          {discountPct > 0 && (
            <span className="absolute top-1.5 start-1.5 z-10 px-1.5 py-0.5 rounded-md bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
              -{discountPct}%
            </span>
          )}
          <div className="w-full h-full">
            <SneakerImage
              src={product.images[0] || ''}
              alt={product.name}
              fallbackLabel={product.name}
              loading={imageLoading}
              noDim
              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
            />
          </div>
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <h3
              className="flex-1 min-w-0 font-display font-bold text-sm sm:text-base leading-snug text-[var(--text-primary)] line-clamp-2 break-words group-hover:underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 transition-colors"
            >
              {product.name}
            </h3>
            <button
              type="button"
              onClick={handleWishlist}
              aria-label={
                isWishlisted
                  ? `Remove ${product.name} from wishlist`
                  : `Save ${product.name} to wishlist`
              }
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] transition-colors shrink-0 cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 transition-colors ${
                  isWishlisted
                    ? 'text-[var(--text-primary)] fill-[var(--brand-primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              />
            </button>
          </div>

          <p className="text-[11px] sm:text-xs text-[var(--text-muted)] truncate">
            {product.brand ? `${product.brand} · ` : ''}
            {getCategoryLabel(product.categoryId || product.category)}
            <span aria-hidden="true"> · </span>
            {product.stock > 0 ? `${product.stock} ${t.card.inStock}` : t.card.outOfStock}
          </p>

          {specSummary && (
            <p className="text-[11px] font-medium text-[var(--text-secondary)] truncate">{specSummary}</p>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 flex-wrap min-w-0">
              <div className="flex items-baseline gap-2">
                <span
                  className="font-display font-extrabold text-sm sm:text-lg text-[var(--text-primary)] tabular-nums"
                >
                  {formatPrice(product.price)}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="text-[11px] sm:text-xs text-[var(--text-muted)] line-through tabular-nums">
                    {formatPrice(product.compareAtPrice)}
                  </span>
                )}
              </div>

              {meaningfulColors.length > 0 && (
                <div className="hidden sm:flex items-center gap-1.5">
                  {meaningfulColors.slice(0, 4).map((col, idx) => (
                    <button
                      key={`${col.name}-${idx}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedColorIdx(idx);
                      }}
                      aria-label={`Select color ${col.name}`}
                      title={col.name}
                      className={`w-2.5 h-2.5 rounded-full transition-transform cursor-pointer ${
                        idx === selectedColorIdx
                          ? 'ring-2 ring-offset-1 ring-[var(--text-primary)] dark:ring-offset-[#1D1D26] scale-110'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col.hex }}
                    />
                  ))}
                </div>
              )}
            </div>

            <QuickAddButton
              product={product}
              size={defaultSize}
              color={activeColor}
              variant="dark"
            />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={() =>
        navigate('product', {
          productId: product.id,
          layoutOrigin: originId,
        })
      }
      className={`group bg-[var(--bg-card)] rounded-2xl sm:rounded-3xl border border-[var(--border-color)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-elevated)] hover:-translate-y-[3px] active:scale-[0.985] transition-[transform,box-shadow] duration-150 cursor-pointer flex flex-col justify-between overflow-hidden ${
        dense ? 'p-2.5 sm:p-3.5' : 'p-3.5 sm:p-5'
      }`}
    >
      {/* Top Row: Name + Heart */}
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-1.5 min-w-0">
          <div className="flex-1 min-w-0">
            <h3
              className={`font-display font-bold text-[var(--text-primary)] leading-snug ${
                dense ? 'text-xs sm:text-sm truncate' : 'text-sm sm:text-base line-clamp-2 break-words'
              }`}
            >
              {product.name}
            </h3>
            <p className="text-[10px] sm:text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
              {product.brand ? `${product.brand} · ` : ''}
              {getCategoryLabel(product.categoryId || product.category)}
              {!dense && (
                <>
                  <span aria-hidden="true"> · </span>
                  {product.stock > 0 ? `${product.stock} ${t.card.inStock}` : t.card.outOfStock}
                </>
              )}
            </p>
            {specSummary && !dense && (
              <p className="text-[11px] font-medium text-[var(--text-secondary)] mt-0.5 truncate">
                {specSummary}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={
              isWishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            className={`${
              dense ? 'w-7 h-7' : 'w-8 h-8'
            } rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] transition-colors shrink-0 cursor-pointer`}
          >
            <Heart
              className={`${dense ? 'w-3.5 h-3.5' : 'w-4 h-4'} transition-colors ${
                isWishlisted
                  ? 'text-[var(--text-primary)] fill-[var(--brand-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            />
          </button>
        </div>

        {/* Color Swatches */}
        {meaningfulColors.length > 0 && (
          <div className="flex items-center gap-1.5 mt-1.5 min-h-[10px]">
            {meaningfulColors.slice(0, dense ? 3 : 5).map((col, idx) => (
              <button
                key={`${col.name}-${idx}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedColorIdx(idx);
                }}
                aria-label={`Select color ${col.name}`}
                title={col.name}
                className={`w-2.5 h-2.5 rounded-full transition-transform cursor-pointer ${
                  idx === selectedColorIdx
                    ? 'ring-2 ring-offset-1 ring-[var(--text-primary)] dark:ring-offset-[#1D1D26] scale-110'
                    : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: col.hex }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Product Studio Visual */}
      <div
        className={`${
          dense ? 'my-2' : 'my-3'
        } bg-white rounded-2xl overflow-hidden aspect-square flex items-center justify-center relative`}
      >
        {discountPct > 0 && (
          <span className="absolute top-1.5 start-1.5 z-10 px-1.5 py-0.5 rounded-md bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
            -{discountPct}%
          </span>
        )}
        <div className="w-full h-full">
          <SneakerImage
            src={product.images[0] || ''}
            alt={product.name}
            fallbackLabel={product.name}
            loading={imageLoading}
            noDim
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      </div>

      {/* Bottom Row: Price + Quick Add (+) */}
      <div className="flex items-end justify-between gap-1.5 pt-1">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span
              className={`font-display font-extrabold text-[var(--text-primary)] tabular-nums ${
                dense ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
              }`}
            >
              {formatPrice(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && !dense && (
              <span className="text-[11px] text-[var(--text-muted)] line-through tabular-nums">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>
          {!dense && (
            <span className="text-[10px] sm:text-[11px] text-[var(--text-muted)] block leading-none mt-0.5">
              {t.card.price}
            </span>
          )}
        </div>

        <QuickAddButton
          product={product}
          size={defaultSize}
          color={activeColor}
          variant="light"
        />
      </div>
    </article>
  );
};
