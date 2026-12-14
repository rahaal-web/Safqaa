import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/store';
import { getContrastTextColor } from '../utils/brandTheme';
import { getProductCardTheme } from '../utils/sneakerCutout';
import { ImageLightbox } from './ImageLightbox';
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
  const [lightboxProduct, setLightboxProduct] = useState<Product | null>(null);
  const activeIdxRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragScrollLeftRef = useRef(0);
  const movedDuringDragRef = useRef(false);

  const measureActiveCard = useCallback(() => {
    const track = trackRef.current;
    if (!track || products.length === 0) return;

    const trackRect = track.getBoundingClientRect();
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

    if (closestIdx !== activeIdxRef.current) {
      activeIdxRef.current = closestIdx;
      setActiveIdx(closestIdx);
    }
  }, [isRtl, products.length]);

  const handleScroll = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      measureActiveCard();
    });
  }, [measureActiveCard]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  useEffect(() => {
    activeIdxRef.current = 0;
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
      activeIdxRef.current = clamped;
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
            className="w-9 h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] flex items-center justify-center hover:border-[var(--text-primary)] disabled:opacity-35 transition-colors cursor-pointer"
          >
            {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(activeIdx + 1)}
            disabled={activeIdx >= products.length - 1}
            aria-label="Next product"
            className="w-9 h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] flex items-center justify-center hover:border-[var(--text-primary)] disabled:opacity-35 transition-colors cursor-pointer"
          >
            {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Horizontal Snap Track */}
      <div
        ref={trackRef}
        onScroll={handleScroll}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        className="flex items-stretch gap-5 sm:gap-7 overflow-x-auto snap-x snap-mandatory pt-2 pb-7 px-2 -mx-2 cursor-grab active:cursor-grabbing no-scrollbar"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        {products.map((product, idx) => {
          const isActive = idx === activeIdx;
          const theme = getProductCardTheme(product, idx);
          const isLightCard = getContrastTextColor(theme.bg) === '#121211';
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
                scale: isActive ? 1 : 0.94,
                opacity: isActive ? 1 : 0.9,
              }}
              transition={{
                type: 'spring',
                stiffness: 340,
                damping: 30,
              }}
              className="relative w-[78vw] max-w-[300px] sm:w-[296px] md:w-[310px] min-h-[332px] sm:min-h-[352px] shrink-0 snap-center select-none cursor-pointer flex flex-col justify-between"
            >
              {/* Colored Card Surface (Morphs into Curved Hero) */}
              <motion.div
                layoutId={cardBgLayoutId}
                style={{
                  background: theme.bgGradient,
                  boxShadow: isActive
                    ? `0 20px 38px -12px ${theme.ring}`
                    : '0 10px 22px -10px rgba(0,0,0,0.14)',
                }}
                transition={{
                  type: 'spring',
                  stiffness: 300,
                  damping: 28,
                  mass: 0.85,
                }}
                className="absolute inset-0 rounded-[28px] overflow-hidden"
              >
                <div
                  className="absolute -top-14 -end-14 w-44 h-44 rounded-full bg-white/10 pointer-events-none"
                  aria-hidden="true"
                />
              </motion.div>

              {/* Upper-Left Title & Price + Upper-Right Wishlist */}
              <div className="relative z-10 p-5 pb-2 flex items-start justify-between gap-2 min-w-0">
                <div className="flex-1 min-w-0 text-start">
                  <motion.h3
                    layoutId={cardTitleLayoutId}
                    className={`font-display font-extrabold text-lg sm:text-xl tracking-tight leading-snug line-clamp-2 break-words ${
                      isLightCard ? 'text-[#121211]' : 'text-white'
                    }`}
                  >
                    {product.name}
                  </motion.h3>
                  <motion.p
                    layoutId={cardPriceLayoutId}
                    className={`font-display font-bold text-base sm:text-lg mt-0.5 tabular-nums ${
                      isLightCard ? 'text-[#121211]/85' : 'text-white/95'
                    }`}
                  >
                    {formatPrice(product.price)}
                  </motion.p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleWishlist(product.id);
                  }}
                  aria-label="Toggle wishlist"
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    isLightCard
                      ? 'bg-black/10 text-[#121211] hover:bg-black/20'
                      : 'bg-white/18 text-white hover:bg-white/28'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isWishlisted
                        ? isLightCard
                          ? 'fill-[#121211] text-[#121211]'
                          : 'fill-white text-white'
                        : isLightCard
                        ? 'text-[#121211]'
                        : 'text-white'
                    }`}
                  />
                </button>
              </div>

              {/* Clean Studio Sneaker Window Overlapping Card Edges */}
              <div className="relative z-20 px-2.5 pb-4 mt-auto">
                <motion.div
                  layoutId={cardImgLayoutId}
                  animate={{
                    scale: isActive ? 1.03 : 0.96,
                    y: isActive ? -3 : 3,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 300,
                    damping: 26,
                    mass: 0.85,
                  }}
                  onClick={(e) => {
                    if (movedDuringDragRef.current) return;
                    e.stopPropagation();
                    setLightboxProduct(product);
                  }}
                  className="relative w-[106%] -ms-[3%] aspect-square rounded-[22px] bg-white overflow-hidden shadow-[0_16px_32px_rgba(0,0,0,0.22)] ring-2 ring-white/40 dark:ring-white/20 cursor-zoom-in"
                >
                  <SneakerImage
                    src={product.images[0] || ''}
                    alt={product.name}
                    fallbackLabel={product.name}
                    noDim
                    className="w-full h-full object-contain select-none"
                  />
                </motion.div>
              </div>

              {/* Quick Add (+) Pill in Bottom-End Corner */}
              <div className="absolute bottom-6 end-4 z-30">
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
                idx === activeIdx
                  ? 'w-6 bg-[var(--text-primary)]'
                  : 'w-1.5 bg-neutral-300 dark:bg-white/25 hover:bg-neutral-400 dark:hover:bg-white/40'
              }`}
            />
          ))}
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
