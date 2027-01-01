import React, { useState } from 'react';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product, ProductDisplayMode } from '../types/store';
import {
  getDefaultCartVariant,
  getMeaningfulProductColors,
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
    formatPrice,
    isRtl,
  } = useStore();
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const isWishlisted = wishlistIds.includes(product.id);
  const category = resolveCategoryForProduct(product, categories);
  const meaningfulColors = getMeaningfulProductColors(product, category);
  const defaultVariant = getDefaultCartVariant(product, category);
  const activeColor = meaningfulColors[selectedColorIdx] || defaultVariant.color;
  const defaultSize = defaultVariant.size;

  const formatDigits = (num: number) =>
    num.toLocaleString(isRtl ? 'ar-EG' : 'en-US');

  const compareAtPrice =
    typeof product.compareAtPrice === 'number' && Number.isFinite(product.compareAtPrice)
      ? product.compareAtPrice
      : 0;
  const hasDiscount = compareAtPrice > product.price;
  const discountPct = hasDiscount
    ? Math.round(((compareAtPrice - product.price) / compareAtPrice) * 100)
    : 0;
  const showDiscountBadge = hasDiscount && discountPct > 0;

  const visibleColors = meaningfulColors.slice(0, 4);
  const remainingColors = Math.max(0, meaningfulColors.length - 4);
  const brandLabel = (product.brand || '').trim();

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
        className="group bg-[var(--bg-card)] rounded-[16px] p-2.5 sm:p-3 border border-[var(--border-color)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-elevated)] active:scale-[0.992] transition-[transform,box-shadow] duration-150 cursor-pointer flex items-stretch gap-3 sm:gap-4 overflow-hidden"
      >
        {/* Square Thumbnail */}
        <div className="w-24 sm:w-28 aspect-square bg-white rounded-[12px] overflow-hidden shrink-0 relative flex items-center justify-center">
          {showDiscountBadge && (
            <span
              className={`absolute top-1.5 ${
                isRtl ? 'right-1.5' : 'left-1.5'
              } z-10 max-w-[calc(100%-2.75rem)] truncate px-1.5 py-0.5 rounded-md bg-[#FEB401] text-[#121211] text-[10px] font-extrabold leading-tight tabular-nums shadow-xs`}
            >
              <span dir="ltr">-{formatDigits(discountPct)}%</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={
              isWishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            className={`absolute top-1.5 ${
              isRtl ? 'left-1.5' : 'right-1.5'
            } z-10 w-7 h-7 rounded-full bg-white border border-black/8 shadow-xs flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer`}
          >
            <Heart
              className={`w-3.5 h-3.5 transition-colors ${
                isWishlisted
                  ? 'text-[#121211] fill-[#FEB401]'
                  : 'text-[#121211]'
              }`}
            />
          </button>
          <SneakerImage
            src={product.images[0] || ''}
            alt={product.name}
            fallbackLabel=""
            hideBadge
            loading={imageLoading}
            noDim
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <h3 className="font-display font-bold text-sm sm:text-[15px] leading-snug text-[var(--text-primary)] line-clamp-2 break-words">
            {product.name}
          </h3>

          {brandLabel.length > 0 && (
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {brandLabel}
            </p>
          )}

          {visibleColors.length > 0 && (
            <div className="flex items-center gap-1.5 pt-0.5">
              {visibleColors.map((col, idx) => (
                <button
                  key={`${col.name}-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedColorIdx(idx);
                  }}
                  aria-label={`Select color ${col.name}`}
                  title={col.name}
                  className={`w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25 transition-transform cursor-pointer ${
                    idx === selectedColorIdx
                      ? 'ring-2 ring-offset-1 ring-[var(--text-primary)] dark:ring-offset-[#1D1D26] scale-110'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: col.hex }}
                />
              ))}
              {remainingColors > 0 && (
                <span
                  dir="ltr"
                  className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums leading-none"
                >
                  +{formatDigits(remainingColors)}
                </span>
              )}
            </div>
          )}

          <div className="mt-auto pt-1 flex items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5 flex-wrap min-w-0">
              <span className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] tabular-nums leading-tight">
                {formatPrice(product.price)}
              </span>
              {hasDiscount && (
                <span className="text-[11px] text-[var(--text-muted)] line-through tabular-nums leading-tight">
                  {formatPrice(compareAtPrice)}
                </span>
              )}
            </div>

            <QuickAddButton
              product={product}
              size={defaultSize}
              color={activeColor}
              variant="brand"
              className="w-8 h-8 sm:w-9 sm:h-9"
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
      className="group h-full bg-[var(--bg-card)] rounded-[16px] border border-[var(--border-color)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-elevated)] active:scale-[0.985] transition-[transform,box-shadow] duration-150 cursor-pointer flex flex-col overflow-hidden"
    >
      {/* 1. Square Image filling full card width */}
      <div className="w-full aspect-square bg-white relative overflow-hidden shrink-0">
        {showDiscountBadge && (
          <span
            className={`absolute top-2 ${
              isRtl ? 'right-2' : 'left-2'
            } z-10 max-w-[calc(100%-3rem)] truncate px-2 py-0.5 rounded-full bg-[#FEB401] text-[#121211] text-[11px] font-extrabold leading-tight tabular-nums shadow-xs`}
          >
            <span dir="ltr">-{formatDigits(discountPct)}%</span>
          </span>
        )}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className={`absolute top-2 ${
            isRtl ? 'left-2' : 'right-2'
          } z-10 w-8 h-8 rounded-full bg-white border border-black/8 shadow-xs flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer`}
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isWishlisted
                ? 'text-[#121211] fill-[#FEB401]'
                : 'text-[#121211]'
            }`}
          />
        </button>
        <SneakerImage
          src={product.images[0] || ''}
          alt={product.name}
          fallbackLabel=""
          hideBadge
          loading={imageLoading}
          noDim
          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
        />
      </div>

      {/* Card Body */}
      <div
        className={`flex flex-col flex-1 min-w-0 ${
          dense ? 'p-2 sm:p-2.5 gap-1' : 'p-2.5 sm:p-3 gap-1.5'
        }`}
      >
        {/* 2. Product Name (max 2 lines) */}
        <h3
          className={`font-display font-bold text-[var(--text-primary)] leading-snug line-clamp-2 break-words ${
            dense ? 'text-xs sm:text-[13px]' : 'text-[13px] sm:text-sm'
          }`}
        >
          {product.name}
        </h3>

        {/* 3. Brand (small gray text, 1 line) */}
        {brandLabel.length > 0 && (
          <p className="text-[11px] text-[var(--text-muted)] truncate leading-tight">
            {brandLabel}
          </p>
        )}

        {/* 4. Color Dots (only if product has colors, max 4 then +N) */}
        {visibleColors.length > 0 && (
          <div className="flex items-center gap-1.5 pt-0.5">
            {visibleColors.map((col, idx) => (
              <button
                key={`${col.name}-${idx}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedColorIdx(idx);
                }}
                aria-label={`Select color ${col.name}`}
                title={col.name}
                className={`w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25 transition-transform cursor-pointer ${
                  idx === selectedColorIdx
                    ? 'ring-2 ring-offset-1 ring-[var(--text-primary)] dark:ring-offset-[#1D1D26] scale-110'
                    : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: col.hex }}
              />
            ))}
            {remainingColors > 0 && (
              <span
                dir="ltr"
                className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums leading-none"
              >
                +{formatDigits(remainingColors)}
              </span>
            )}
          </div>
        )}

        {/* 5. Price Row: Current price + optional old price + round #FEB401 add-to-cart button */}
        <div className="mt-auto pt-1.5 flex items-end justify-between gap-1.5">
          <div className="flex flex-col min-w-0">
            <span
              className={`font-display font-extrabold text-[var(--text-primary)] tabular-nums leading-tight ${
                dense ? 'text-sm sm:text-[15px]' : 'text-[15px] sm:text-[17px]'
              }`}
            >
              {formatPrice(product.price)}
            </span>
            {hasDiscount && (
              <span className="text-[11px] text-[var(--text-muted)] line-through tabular-nums leading-tight mt-0.5">
                {formatPrice(compareAtPrice)}
              </span>
            )}
          </div>

          <QuickAddButton
            product={product}
            size={defaultSize}
            color={activeColor}
            variant="brand"
            className={dense ? 'w-8 h-8' : 'w-8 h-8 sm:w-9 sm:h-9'}
          />
        </div>
      </div>
    </article>
  );
};
