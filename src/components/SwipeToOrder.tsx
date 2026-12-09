import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ShoppingCart,
} from 'lucide-react';

interface SwipeToOrderProps {
  label: string;
  hint?: string;
  confirmingLabel: string;
  confirmedLabel: string;
  disabled?: boolean;
  submitting?: boolean;
  onValidateBeforeConfirm?: () => boolean;
  onConfirm: () => Promise<boolean>;
}

export const SwipeToOrder: React.FC<SwipeToOrderProps> = ({
  label,
  hint,
  confirmingLabel,
  confirmedLabel,
  disabled = false,
  submitting = false,
  onValidateBeforeConfirm,
  onConfirm,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const startClientXRef = useRef<number>(0);
  const activePointerIdRef = useRef<number | null>(null);
  const lockedRef = useRef<boolean>(false);

  const [isDragging, setIsDragging] = useState(false);
  const [offsetPx, setOffsetPx] = useState(0); // negative = left, positive = right
  const [maxTravelPx, setMaxTravelPx] = useState(120);
  const [confirmed, setConfirmed] = useState(false);

  const measureTravel = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 120;
    const width = track.clientWidth;
    // Handle size is 48px + 6px edge padding on each side => half-travel from center to edge
    const half = Math.max(48, Math.floor((width - 60) / 2));
    setMaxTravelPx(half);
    return half;
  }, []);

  useEffect(() => {
    measureTravel();
    window.addEventListener('resize', measureTravel);
    return () => window.removeEventListener('resize', measureTravel);
  }, [measureTravel]);

  const progress = Math.min(1, Math.abs(offsetPx) / Math.max(1, maxTravelPx));
  const dragDirection = offsetPx > 4 ? 'right' : offsetPx < -4 ? 'left' : 'idle';

  const triggerOrderConfirm = useCallback(async () => {
    if (lockedRef.current || submitting || confirmed || disabled) return;

    if (onValidateBeforeConfirm && !onValidateBeforeConfirm()) {
      setOffsetPx(0);
      return;
    }

    lockedRef.current = true;
    try {
      const ok = await onConfirm();
      if (ok) {
        setConfirmed(true);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate([35, 25, 65]);
          } catch {
            // ignore vibration errors on unsupported browsers
          }
        }
      } else {
        lockedRef.current = false;
        setOffsetPx(0);
      }
    } catch {
      lockedRef.current = false;
      setOffsetPx(0);
    }
  }, [confirmed, disabled, onConfirm, onValidateBeforeConfirm, submitting]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || submitting || confirmed || lockedRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const travel = measureTravel();
    setMaxTravelPx(travel);
    startClientXRef.current = e.clientX;
    activePointerIdRef.current = e.pointerId;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic pointer
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerIdRef.current !== e.pointerId) return;
    if (lockedRef.current || submitting || confirmed) return;

    const delta = e.clientX - startClientXRef.current;
    const clamped = Math.max(-maxTravelPx, Math.min(maxTravelPx, delta));
    setOffsetPx(clamped);

    const pct = Math.abs(clamped) / Math.max(1, maxTravelPx);
    if (pct >= 0.85) {
      setIsDragging(false);
      activePointerIdRef.current = null;
      setOffsetPx(clamped >= 0 ? maxTravelPx : -maxTravelPx);
      void triggerOrderConfirm();
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    setIsDragging(false);
    if (!lockedRef.current && !submitting && !confirmed) {
      setOffsetPx(0);
    }
  };

  return (
    <div className="space-y-2">
      <div
        ref={trackRef}
        dir="ltr"
        role="slider"
        tabIndex={disabled || submitting ? -1 : 0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled && !submitting && !confirmed) {
            e.preventDefault();
            void triggerOrderConfirm();
          }
        }}
        className={`relative h-16 rounded-2xl bg-[#111114] dark:bg-[#1D1D26] text-white select-none overflow-hidden shadow-lg border border-neutral-800 dark:border-[var(--border-strong)] flex items-center justify-center transition-opacity ${
          disabled ? 'opacity-50 pointer-events-none' : ''
        }`}
        style={{ touchAction: 'none' }}
      >
        {/* Directional Progress Indicator Fill */}
        {dragDirection !== 'idle' && (
          <div
            className="absolute inset-y-0 bg-[var(--brand-primary)]/30 transition-none pointer-events-none"
            style={
              dragDirection === 'right'
                ? {
                    left: '50%',
                    width: `${progress * 50}%`,
                  }
                : {
                    right: '50%',
                    width: `${progress * 50}%`,
                  }
            }
          />
        )}

        {/* Confirmed Full Emerald Fill */}
        {confirmed && (
          <div className="absolute inset-0 bg-emerald-600 transition-colors pointer-events-none" />
        )}

        {/* Left Side Chevrons & Label */}
        <div
          className={`absolute left-4 flex items-center gap-1 text-xs font-semibold transition-opacity pointer-events-none ${
            isDragging || submitting || confirmed ? 'opacity-30' : 'opacity-80'
          }`}
        >
          <ChevronLeft className="w-4 h-4 text-[var(--brand-primary)] animate-pulse" />
          <ChevronLeft className="w-4 h-4 -ml-2.5 text-white/70" />
        </div>

        {/* Right Side Chevrons */}
        <div
          className={`absolute right-4 flex items-center gap-1 text-xs font-semibold transition-opacity pointer-events-none ${
            isDragging || submitting || confirmed ? 'opacity-30' : 'opacity-80'
          }`}
        >
          <ChevronRight className="w-4 h-4 text-white/70" />
          <ChevronRight className="w-4 h-4 -ml-2.5 text-[var(--brand-primary)] animate-pulse" />
        </div>

        {/* Center Background Status Prompt */}
        <div className="pointer-events-none flex items-center justify-center px-14 text-center z-0">
          {submitting ? (
            <span className="text-xs sm:text-sm font-bold flex items-center gap-2 text-white">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--brand-primary)]" />
              <span>{confirmingLabel}</span>
            </span>
          ) : confirmed ? (
            <span className="text-xs sm:text-sm font-bold flex items-center gap-2 text-white">
              <CheckCircle2 className="w-4 h-4" />
              <span>{confirmedLabel}</span>
            </span>
          ) : (
            <span className="text-xs sm:text-sm font-bold text-white/90 truncate">
              {progress > 0.08 ? `${Math.round(progress * 100)}% · ${label}` : label}
            </span>
          )}
        </div>

        {/* Draggable Circle Handle with Shopping Cart Icon */}
        {!confirmed && (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            style={{
              transform: `translateX(${offsetPx}px)`,
              transition: isDragging
                ? 'none'
                : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              touchAction: 'none',
            }}
            className={`relative z-10 w-12 h-12 rounded-full flex items-center justify-center shadow-lg cursor-grab active:cursor-grabbing ${
              progress > 0.6
                ? 'bg-emerald-500 text-white scale-105'
                : 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]'
            }`}
            aria-hidden="true"
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ShoppingCart className="w-5 h-5" />
            )}
          </div>
        )}
      </div>

      {/* Live Progress Bar & Bidirectional Hint */}
      <div className="space-y-1">
        <div className="h-1 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
          <div
            className="h-full bg-[var(--brand-primary)] transition-all duration-75"
            style={{ width: `${confirmed ? 100 : Math.round(progress * 100)}%` }}
          />
        </div>
        {hint && (
          <p className="text-[11px] text-center text-[var(--text-muted)] font-medium">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
};
