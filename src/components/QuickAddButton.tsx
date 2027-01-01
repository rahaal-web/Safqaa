import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product, ProductColor } from '../types/store';
import { getDefaultCartVariant, resolveCategoryForProduct } from '../utils/categoryFields';

interface QuickAddButtonProps {
  product: Product;
  size?: string;
  color?: ProductColor;
  variant?: 'dark' | 'light' | 'card' | 'brand';
  className?: string;
}

export const QuickAddButton: React.FC<QuickAddButtonProps> = ({
  product,
  size,
  color,
  variant = 'dark',
  className = '',
}) => {
  const { addToCart, categories } = useStore();
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1400);
    return () => clearTimeout(timer);
  }, [added]);

  const category = resolveCategoryForProduct(product, categories);
  const defaultVariant = getDefaultCartVariant(product, category);
  const resolvedColor = color || defaultVariant.color;
  const resolvedSize = size || defaultVariant.size;

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.stock <= 0) return;
    setAdded(true);
    await addToCart(product, resolvedSize, resolvedColor, 1);
  };

  const disabled = product.stock <= 0;

  const baseStyles =
    variant === 'brand'
      ? 'bg-[#FEB401] text-[#121211] border-[#FEB401] hover:bg-[#E5A100] hover:border-[#E5A100] shadow-xs'
      : variant === 'dark'
      ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-[var(--btn-ink-bg)] hover:bg-[var(--brand-primary)] hover:text-[var(--brand-on-primary)] hover:border-[var(--brand-primary)]'
      : variant === 'card'
      ? 'bg-white/95 text-[#121211] border-white/60 shadow-md hover:bg-[var(--brand-primary)] hover:text-[var(--brand-on-primary)]'
      : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-strong)] hover:bg-[var(--brand-primary)] hover:text-[var(--brand-on-primary)] hover:border-[var(--brand-primary)]';

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.84 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      aria-label={`Add ${product.name} to cart`}
      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
        disabled
          ? 'border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-muted)] opacity-50 cursor-not-allowed'
          : added
          ? 'bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-500/30'
          : baseStyles
      } ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {added ? (
          <motion.span
            key="check"
            initial={{ scale: 0.4, rotate: -30, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
            className="flex items-center justify-center"
          >
            <Check className="w-4 h-4 stroke-[2.75]" />
          </motion.span>
        ) : (
          <motion.span
            key="plus"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="flex items-center justify-center"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};
