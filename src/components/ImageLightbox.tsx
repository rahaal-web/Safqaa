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
      return ((idx % total) + total) % total;
    },
    [total]
  );

  const [activeIndex, setActiveIndex] = useState(() => clampIndex(initialIndex));
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(clampIndex(initialIndex));
    setDragOffsetX(0);
    setImgFailed(false);
  }, [clampIndex, initialIndex, isOpen]);

  const currentSrc = displayImages[clampIndex(activeIndex)] || '';
  const isVirtualVisual = currentSrc.startsWith('safqa-visual://');
  const resolvedSrc = useResolvedAssetUrl(isVirtualVisual ? '' : currentSrc);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  // Close on mobile back button / browser popstate without navigating underlying route
  useHistoryOverlay(overlayId, isOpen, onClose);

  const goTo = useCallback(
    (nextIdx: number) => {
      if (total <= 1) return;
      const normalized = clampIndex(nextIdx);
      setActiveIndex(normalized);
      onIndexChange?.(normalized);
    },
    [clampIndex, onIndexChange, total]
  );

  const goPrev = useCallback(() => {
    goTo(activeIndex - 1);
  }, [activeIndex, goTo]);

  const goNext = useCallback(() => {
    goTo(activeIndex + 1);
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

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    didSwipeRef.current = false;
    setDragOffsetX(0);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      total <= 1 ||
      touchStartXRef.current === null ||
      touchStartYRef.current === null ||
      e.touches.length !== 1
    ) {
      return;
    }
    const dx = e.touches[0].clientX - touchStartXRef.current;
    const dy = e.touches[0].clientY - touchStartYRef.current;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      didSwipeRef.current = true;
      setDragOffsetX(dx);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) {
      setDragOffsetX(0);
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const dx = endX - touchStartXRef.current;
    const dy = endY - touchStartYRef.current;

    touchStartXRef.current = null;
    touchStartYRef.current = null;
    setDragOffsetX(0);

    if (total > 1 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      didSwipeRef.current = true;
      if (isRtl) {
        if (dx > 0) goNext();
        else goPrev();
      } else {
        if (dx < 0) goNext();
        else goPrev();
      }
      window.setTimeout(() => {
        didSwipeRef.current = false;
      }, 120);
      return;
    }

    if (didSwipeRef.current) {
      window.setTimeout(() => {
        didSwipeRef.current = false;
      }, 120);
    }
  };

  const showFallback = isVirtualVisual || !resolvedSrc || imgFailed;

  return createPortal(
    <div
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
      className="fixed inset-0 z-[9999] bg-black flex items-center justify-center select-none touch-none overscroll-contain"
    >
      {/* Image counter */}
      {total > 1 && (
        <div
          dir="ltr"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-[max(1.25rem,env(safe-area-inset-top))] start-4 z-20 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-bold tabular-nums backdrop-blur-xs"
        >
          {clampIndex(activeIndex) + 1} / {total}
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

      {/* Fullscreen Image */}
      {showFallback ? (
        <div
          onClick={(e) => e.stopPropagation()}
          style={dragOffsetX ? { transform: `translateX(${dragOffsetX}px)` } : undefined}
          className="w-[min(85vw,420px)] aspect-square rounded-3xl overflow-hidden bg-white transition-transform duration-150 ease-out"
        >
          <SneakerImage
            src={currentSrc}
            alt={alt}
            fallbackLabel={alt}
            loading="eager"
            noDim
            className="w-full h-full object-contain"
          />
        </div>
      ) : (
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
            ...(dragOffsetX ? { transform: `translateX(${dragOffsetX}px)` } : {}),
          }}
          className="max-w-[100vw] max-h-[100dvh] w-auto h-auto object-contain select-none transition-transform duration-150 ease-out"
        />
      )}
    </div>,
    document.body
  );
};
