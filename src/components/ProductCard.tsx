import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/store';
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
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, originId = 'grid' }) => {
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
    .slice(0, 2)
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

  return (
    <motion.article
      onClick={() =>
        navigate('product', {
          productId: product.id,
          layoutOrigin: originId,
        })
      }
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 360, damping: 26 }}
      className="group bg-white rounded-3xl p-4 sm:p-5 border border-neutral-100 shadow-[0_6px_24px_rgba(0,0,0,0.04)] hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)] transition-shadow duration-200 cursor-pointer flex flex-col justify-between"
    >
      {/* Top Row: Name + Heart */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <motion.h3
              layoutId={`${originId}-title-${product.id}`}
              className="font-display font-bold text-sm sm:text-base text-[#111114] truncate"
            >
              {product.name}
            </motion.h3>
            <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
              {product.brand ? `${product.brand} · ` : ''}
              {getCategoryLabel(product.categoryId || product.category)}
              <span aria-hidden="true"> · </span>
              {product.stock > 0 ? `${product.stock} ${t.card.inStock}` : t.card.outOfStock}
            </p>
            {specSummary && (
              <p className="text-[11px] font-medium text-neutral-600 mt-0.5 truncate">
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
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-100 transition-colors shrink-0 cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                isWishlisted ? 'text-[#DF1B33] fill-[#DF1B33]' : 'text-neutral-700'
              }`}
            />
          </button>
        </div>

        {/* Color Swatches (only rendered when category/product supports colors) */}
        {meaningfulColors.length > 0 && (
          <div className="flex items-center gap-1.5 mt-2 min-h-[12px]">
            {meaningfulColors.slice(0, 5).map((col, idx) => (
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
                    ? 'ring-2 ring-offset-1 ring-[#111114] scale-110'
                    : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: col.hex }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Product Studio Visual */}
      <motion.div
        layoutId={`${originId}-bg-${product.id}`}
        className="my-3 bg-[#F5F5F7] rounded-2xl overflow-hidden aspect-[4/3] flex items-center justify-center relative"
      >
        {discountPct > 0 && (
          <span className="absolute top-2 start-2 z-10 px-2 py-0.5 rounded-lg bg-[#DF1B33] text-white text-[10px] font-bold">
            -{discountPct}%
          </span>
        )}
        <motion.div
          layoutId={`${originId}-img-${product.id}`}
          className="w-full h-full"
        >
          <SneakerImage
            src={product.images[0] || ''}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </motion.div>
      </motion.div>

      {/* Bottom Row: Price + Quick Add (+) */}
      <div className="flex items-end justify-between gap-2 pt-1">
        <div>
          <div className="flex items-baseline gap-2 flex-wrap">
            <motion.span
              layoutId={`${originId}-price-${product.id}`}
              className="font-display font-extrabold text-base sm:text-lg text-[#111114] tabular-nums"
            >
              {formatPrice(product.price)}
            </motion.span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-xs text-neutral-400 line-through tabular-nums">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>
          <span className="text-[11px] text-neutral-400 block leading-none mt-0.5">
            {t.card.price}
          </span>
        </div>

        <QuickAddButton
          product={product}
          size={defaultSize}
          color={activeColor}
          variant="light"
        />
      </div>
    </motion.article>
  );
};
