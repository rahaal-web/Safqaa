import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/store';
import { getProductCardTheme } from '../utils/sneakerCutout';
import { QuickAddButton } from './QuickAddButton';
import { SneakerImage } from './SneakerImage';

interface SneakerCarouselShowcaseProps {
  products: Product[];
  originId?: string;
}

export const SneakerCarouselShowcase: React.FC<SneakerCarouselShowcaseProps> = ({
  products,
  originId = 'carousel',
}) => {
  const {
    navigate,
    formatPrice,
    wishlistIds,
    toggleWishlist,
    isRtl,
  } = useStore();

  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragScrollLeftRef = useRef(0);
  const movedDuringDragRef = useRef(false);

  const updateActiveCardFromScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || products.length === 0) return;

    const trackRect = track.getBoundingClientRect();
    // Snap focus point slightly toward the start side so the first card centers naturally with right-side peek
    const focusX = isRtl
      ? trackRect.right - trackRect.width * 0.42
      : trackRect.left + trackRect.width * 0.42;

    let closestIdx = 0;
    let closestDist = Infinity;

    cardRefs.current.forEach((el, idx) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const d = Math.abs(center - focusX);
      if (d < closestDist) {
        closestDist = d;
        closestIdx = idx;
      }
    });

    setActiveIdx(closestIdx);
  }, [isRtl, products.length]);

  useEffect(() => {
    setActiveIdx(0);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [products.length]);

  const scrollToIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(products.length - 1, idx));
    const el = cardRefs.current[clamped];
    if (el) {
      el.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
      setActiveIdx(clamped);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const track = trackRef.current;
    if (!track) return;
    isDraggingRef.current = true;
    movedDuringDragRef.current = false;
    dragStartXRef.current = e.pageX - track.offsetLeft;
    dragScrollLeftRef.current = track.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !trackRef.current) return;
    const x = e.pageX - trackRef.current.offsetLeft;
    const walk = (x - dragStartXRef.current) * 1.2;
    if (Math.abs(walk) > 6) {
      movedDuringDragRef.current = true;
    }
    trackRef.current.scrollLeft = dragScrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    isDraggingRef.current = false;
  };

  if (products.length === 0) return null;

  return (
    <div className="relative group/carousel">
      {/* Desktop Carousel Controls */}
      {products.length > 1 && (
        <div className="hidden md:flex items-center gap-2 absolute -top-12 end-0 z-10">
          <button
            type="button"
            onClick={() => scrollToIndex(activeIdx - 1)}
            disabled={activeIdx === 0}
            aria-label="Previous product"
            className="w-9 h-9 rounded-full border border-neutral-200 bg-white text-[#111114] flex items-center justify-center hover:border-[#111114] disabled:opacity-35 transition-colors cursor-pointer"
          >
            {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(activeIdx + 1)}
            disabled={activeIdx >= products.length - 1}
            aria-label="Next product"
            className="w-9 h-9 rounded-full border border-neutral-200 bg-white text-[#111114] flex items-center justify-center hover:border-[#111114] disabled:opacity-35 transition-colors cursor-pointer"
          >
            {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Horizontal Snap Track */}
      <div
        ref={trackRef}
        onScroll={updateActiveCardFromScroll}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        className="flex items-stretch gap-5 sm:gap-7 overflow-x-auto snap-x snap-mandatory pt-3 pb-7 px-1 sm:px-2 -mx-1 sm:-mx-2 cursor-grab active:cursor-grabbing no-scrollbar"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        {products.map((product, idx) => {
          const isActive = idx === activeIdx;
          const theme = getProductCardTheme(product, idx);
          const isWishlisted = wishlistIds.includes(product.id);

          const cardBgLayoutId = `${originId}-bg-${product.id}`;
          const cardImgLayoutId = `${originId}-img-${product.id}`;
          const cardTitleLayoutId = `${originId}-title-${product.id}`;
          const cardPriceLayoutId = `${originId}-price-${product.id}`;

          return (
            <motion.div
              key={product.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              onClick={() => {
                if (movedDuringDragRef.current) return;
                navigate('product', {
                  productId: product.id,
                  layoutOrigin: originId,
                });
              }}
              animate={{
                scale: isActive ? 1 : 0.93,
                opacity: isActive ? 1 : 0.9,
                y: isActive ? 0 : 6,
              }}
              transition={{
                type: 'spring',
                stiffness: 280,
                damping: 26,
              }}
              className="relative w-[76vw] max-w-[300px] sm:w-[296px] md:w-[310px] h-[335px] sm:h-[360px] shrink-0 snap-center select-none cursor-pointer"
            >
              {/* Colored Card Surface (Morphs into Curved Hero) */}
              <motion.div
                layoutId={cardBgLayoutId}
                style={{
                  background: theme.bgGradient,
                  boxShadow: isActive
                    ? `0 22px 44px -12px ${theme.ring}`
                    : '0 12px 26px -10px rgba(0,0,0,0.14)',
                }}
                transition={{
                  type: 'spring',
                  stiffness: 220,
                  damping: 26,
                  mass: 0.9,
                }}
                className="absolute inset-0 rounded-[28px] overflow-hidden"
              >
                {/* Subtle studio highlight sheen */}
                <div
                  className="absolute -top-16 -end-16 w-48 h-48 rounded-full bg-white/15 blur-2xl pointer-events-none"
                  aria-hidden="true"
                />
                <div
                  className="absolute -bottom-16 -start-12 w-44 h-44 rounded-full bg-black/10 blur-2xl pointer-events-none"
                  aria-hidden="true"
                />
              </motion.div>

              {/* Upper-Left Title & Price + Upper-Right Wishlist */}
              <div className="relative z-10 p-5 sm:p-6 flex items-start justify-between gap-2">
                <motion.div
                  animate={{
                    opacity: isActive ? 1 : 0.78,
                    y: isActive ? 0 : 3,
                  }}
                  transition={{ duration: 0.28 }}
                  className="min-w-0 text-start"
                >
                  <motion.h3
                    layoutId={cardTitleLayoutId}
                    className="font-display font-extrabold text-xl sm:text-2xl text-white tracking-tight leading-tight truncate drop-shadow-xs"
                  >
                    {product.name}
                  </motion.h3>
                  <motion.p
                    layoutId={cardPriceLayoutId}
                    className="font-display font-bold text-base sm:text-lg text-white/95 mt-0.5 tabular-nums"
                  >
                    {formatPrice(product.price)}
                  </motion.p>
                </motion.div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleWishlist(product.id);
                  }}
                  aria-label="Toggle wishlist"
                  className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-xs flex items-center justify-center text-white hover:bg-white/25 transition-colors shrink-0 cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${isWishlisted ? 'fill-white text-white' : 'text-white'}`}
                  />
                </button>
              </div>

              {/* Floating Oversized Sneaker Overlapping Card Boundaries */}
              <motion.div
                layoutId={cardImgLayoutId}
                animate={{
                  rotate: isActive ? -13 : -4,
                  scale: isActive ? 1.07 : 0.92,
                  y: isActive ? -6 : 8,
                  x: isActive ? 4 : 0,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 220,
                  damping: 22,
                  mass: 0.9,
                }}
                className="relative z-20 pointer-events-none flex items-center justify-center w-[114%] -ms-[7%] h-[205px] sm:h-[225px] mt-1"
              >
                {/* Soft grounded floor shadow ellipse */}
                <div
                  className="absolute bottom-3 w-[72%] h-6 bg-black/35 blur-lg rounded-full"
                  aria-hidden="true"
                />
                <SneakerImage
                  src={product.images[0] || ''}
                  alt={product.name}
                  fallbackLabel={product.name}
                  cutout
                  className="w-full h-full object-contain select-none"
                  style={{
                    filter: 'drop-shadow(0 22px 20px rgba(0, 0, 0, 0.36))',
                  }}
                />
              </motion.div>

              {/* Quick Add (+) Pill in Bottom-End Corner */}
              <div className="absolute bottom-4 end-4 z-30">
                <QuickAddButton product={product} variant="card" />
              </div>
            </motion.div>
          );
        })}

        {/* Trailing spacer so last card snaps cleanly */}
        <div className="w-4 sm:w-8 shrink-0" aria-hidden="true" />
      </div>

      {/* Subtle Carousel Dots */}
      {products.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 -mt-2">
          {products.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => scrollToIndex(idx)}
              aria-label={`Focus ${p.name}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                idx === activeIdx ? 'w-6 bg-[#111114]' : 'w-1.5 bg-neutral-300 hover:bg-neutral-400'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
