import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useHistoryOverlay, useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { SneakerImage } from './SneakerImage';

export interface ImageLightboxProps {
  isOpen: boolean;
  images: string[];
  initialIndex?: number;
  alt?: string;
  onClose: () => void;
  onIndexChange?: (index: number) => void;
}

const LightboxSlideImage: React.FC<{
  src: string;
  alt: string;
}> = ({ src, alt }) => {
  const isVirtualVisual = src.startsWith('safqa-visual://');
  const resolvedSrc = useResolvedAssetUrl(isVirtualVisual ? '' : src);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const showFallback = isVirtualVisual || !resolvedSrc || imgFailed;

  if (showFallback) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[min(85vw,420px)] aspect-square rounded-3xl overflow-hidden bg-white"
      >
        <SneakerImage
          src={src}
          alt={alt}
          fallbackLabel={alt}
          loading="eager"
          noDim
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      data-no-dim="true"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      onClick={(e) => e.stopPropagation()}
      style={{
        maxWidth: '100vw',
        maxHeight: '100dvh',
      }}
      className="max-w-[100vw] max-h-[100dvh] w-auto h-auto object-contain select-none"
    />
  );
};

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  isOpen,
  images,
  initialIndex = 0,
  alt = '',
  onClose,
  onIndexChange,
}) => {
  const { isRtl } = useStore();
  const rawId = useId();
  const overlayId = `image-lightbox-${rawId}`;

  const displayImages = useMemo(() => {
    const filtered = images.filter((src) => typeof src === 'string' && src.trim().length > 0);
    return filtered.length > 0 ? filtered : [''];
  }, [images]);

  const total = displayImages.length;

  const clampIndex = useCallback(
    (idx: number) => {
      if (total <= 1) return 0;
      return Math.max(0, Math.min(total - 1, idx));
    },
    [total]
  );

  const [activeIndex, setActiveIndex] = useState(() => clampIndex(initialIndex));
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const gestureStartXRef = useRef<number | null>(null);
  const gestureStartYRef = useRef<number | null>(null);
  const gestureStartTimeRef = useRef<number>(0);
  const gestureLockRef = useRef<'x' | 'y' | null>(null);
  const pointerActiveRef = useRef(false);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(clampIndex(initialIndex));
    setDragOffsetX(0);
    setIsDragging(false);
  }, [clampIndex, initialIndex, isOpen]);

  // Close on mobile back button / browser popstate without navigating underlying route
  useHistoryOverlay(overlayId, isOpen, onClose);

  const goTo = useCallback(
    (nextIdx: number, wrap = false) => {
      if (total <= 1) return;
      const target = wrap ? ((nextIdx % total) + total) % total : clampIndex(nextIdx);
      setActiveIndex(target);
      onIndexChange?.(target);
    },
    [clampIndex, onIndexChange, total]
  );

  const goPrev = useCallback(() => {
    goTo(activeIndex - 1, true);
  }, [activeIndex, goTo]);

  const goNext = useCallback(() => {
    goTo(activeIndex + 1, true);
  }, [activeIndex, goTo]);

  // Prevent background scrolling and support Escape / Arrow keys while open
  useEffect(() => {
    if (!isOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (total > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (isRtl) goNext();
          else goPrev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (isRtl) goPrev();
          else goNext();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [goNext, goPrev, isOpen, isRtl, onClose, total]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  const beginGesture = (x: number, y: number) => {
    gestureStartXRef.current = x;
    gestureStartYRef.current = y;
    gestureStartTimeRef.current = performance.now();
    gestureLockRef.current = null;
    didSwipeRef.current = false;
  };

  const moveGesture = (x: number, y: number) => {
    if (
      total <= 1 ||
      gestureStartXRef.current === null ||
      gestureStartYRef.current === null
    ) {
      return;
    }

    const rawDx = x - gestureStartXRef.current;
    const rawDy = y - gestureStartYRef.current;

    if (!gestureLockRef.current) {
      if (Math.abs(rawDx) < 7 && Math.abs(rawDy) < 7) return;
      if (Math.abs(rawDx) > Math.abs(rawDy)) {
        gestureLockRef.current = 'x';
        setIsDragging(true);
        didSwipeRef.current = true;
      } else {
        gestureLockRef.current = 'y';
        return;
      }
    }

    if (gestureLockRef.current !== 'x') return;

    const movingPastStart = activeIndex === 0 && (isRtl ? rawDx < 0 : rawDx > 0);
    const movingPastEnd = activeIndex === total - 1 && (isRtl ? rawDx > 0 : rawDx < 0);
    const dampedDx = movingPastStart || movingPastEnd ? rawDx * 0.25 : rawDx;
    setDragOffsetX(dampedDx);
  };

  const endGesture = (x: number) => {
    const startX = gestureStartXRef.current;
    const lockedAxis = gestureLockRef.current;
    gestureStartXRef.current = null;
    gestureStartYRef.current = null;
    gestureLockRef.current = null;
    pointerActiveRef.current = false;

    setIsDragging(false);
    setDragOffsetX(0);

    if (startX === null || lockedAxis !== 'x' || total <= 1) {
      return;
    }

    const rawDx = x - startX;
    const elapsed = Math.max(16, performance.now() - gestureStartTimeRef.current);
    const velocity = rawDx / elapsed;
    const width = stageRef.current?.clientWidth || window.innerWidth || 360;
    const distanceThreshold = Math.min(72, width * 0.18);
    const isFastFlick = Math.abs(velocity) > 0.32 && Math.abs(rawDx) > 18;

    if (Math.abs(rawDx) > distanceThreshold || isFastFlick) {
      const deltaIdx = isRtl ? (rawDx > 0 ? 1 : -1) : rawDx < 0 ? 1 : -1;
      goTo(activeIndex + deltaIdx, false);
    }

    window.setTimeout(() => {
      didSwipeRef.current = false;
    }, 140);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    beginGesture(e.touches[0].clientX, e.touches[0].clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    moveGesture(e.touches[0].clientX, e.touches[0].clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const endX = e.changedTouches[0]?.clientX ?? gestureStartXRef.current ?? 0;
    endGesture(endX);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || total <= 1) return;
    pointerActiveRef.current = true;
    beginGesture(e.clientX, e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pointerActiveRef.current) return;
    moveGesture(e.clientX, e.clientY);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pointerActiveRef.current) return;
    endGesture(e.clientX);
  };

  const safeIdx = clampIndex(activeIndex);
  const basePct = (isRtl ? 1 : -1) * safeIdx * 100;

  return createPortal(
    <div
      ref={stageRef}
      role="dialog"
      aria-modal="true"
      aria-label={alt || (isRtl ? 'معاينة الصورة' : 'Image preview')}
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={(e) => {
        e.stopPropagation();
        if (didSwipeRef.current) return;
        onClose();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={(e) => {
        if (pointerActiveRef.current) endGesture(e.clientX);
      }}
      className="fixed inset-0 z-[9999] bg-black overflow-hidden select-none touch-none overscroll-contain"
    >
      {/* Image counter */}
      {total > 1 && (
        <div
          dir="ltr"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-[max(1.25rem,env(safe-area-inset-top))] start-4 z-20 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-bold tabular-nums backdrop-blur-xs"
        >
          {safeIdx + 1} / {total}
        </div>
      )}

      {/* Close (X) button */}
      <button
        ref={closeBtnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label={isRtl ? 'إغلاق' : 'Close'}
        className="absolute top-[max(1rem,env(safe-area-inset-top))] end-4 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Previous / Next arrows */}
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label={isRtl ? 'الصورة السابقة' : 'Previous image'}
            className="absolute start-3 sm:start-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <PrevIcon className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label={isRtl ? 'الصورة التالية' : 'Next image'}
            className="absolute end-3 sm:end-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <NextIcon className="w-6 h-6" />
          </button>
        </>
      )}

      {/* Smooth Sliding Track */}
      <div
        style={{
          transform: `translate3d(calc(${basePct}% + ${dragOffsetX}px), 0, 0)`,
          transition: isDragging
            ? 'none'
            : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
        className="flex w-full h-full"
      >
        {displayImages.map((imgSrc, idx) => (
          <div
            key={`${imgSrc}-${idx}`}
            className="w-full h-full shrink-0 flex items-center justify-center"
          >
            <LightboxSlideImage src={imgSrc} alt={alt} />
          </div>
        ))}
      </div>

      {/* Subtle Progress Dots */}
      {total > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] inset-x-0 z-20 flex items-center justify-center gap-1.5 pointer-events-none"
        >
          <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-xs">
            {displayImages.map((_, idx) => {
              const isActive = idx === safeIdx;
              return (
                <button
                  key={`lb-dot-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goTo(idx, false);
                  }}
                  aria-label={
                    isRtl ? `الصورة ${idx + 1}` : `Image ${idx + 1}`
                  }
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'w-5 bg-white'
                      : 'w-1.5 bg-white/40 hover:bg-white/70'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
