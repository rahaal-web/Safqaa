import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';

const VIDEO_SPLASH_FADE_MS = 300;
const VIDEO_SPLASH_MAX_MS = 5000;
const VIDEO_SPLASH_SKIP_DELAY_MS = 1000;

// Capture the initial URL before StoreContext's history.replaceState adds ?p=home
const INITIAL_URL_HAS_PAGE_PARAM = (() => {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).has('p');
  } catch {
    return false;
  }
})();

export function shouldShowVideoIntroSplash(): boolean {
  if (typeof window === 'undefined') return false;
  if (INITIAL_URL_HAS_PAGE_PARAM) return false;
  return true;
}

export function markVideoIntroSplashSeen(): void {
  // No-op: splash is configured to show on every visit
}

interface VideoIntroSplashProps {
  onComplete: () => void;
}

export const VideoIntroSplash: React.FC<VideoIntroSplashProps> = ({ onComplete }) => {
  const { isRtl } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const doneRef = useRef(false);
  const unmountedRef = useRef(false);
  const maxTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const skipTimerRef = useRef<number | null>(null);

  const [fadingOut, setFadingOut] = useState(false);
  const [showSkip, setShowSkip] = useState(false);

  const finish = useCallback((immediate: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    markVideoIntroSplashSeen();

    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }

    if (immediate) {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      onCompleteRef.current();
      return;
    }

    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      fadeTimerRef.current = null;
      if (!unmountedRef.current) {
        onCompleteRef.current();
      }
    }, VIDEO_SPLASH_FADE_MS);
  }, []);

  useEffect(() => {
    unmountedRef.current = false;

    maxTimerRef.current = window.setTimeout(() => {
      finish(false);
    }, VIDEO_SPLASH_MAX_MS);

    skipTimerRef.current = window.setTimeout(() => {
      if (!unmountedRef.current && !doneRef.current) {
        setShowSkip(true);
      }
    }, VIDEO_SPLASH_SKIP_DELAY_MS);

    const videoEl = videoRef.current;
    if (videoEl) {
      // Ensure DOM muted/playsInline flags are set before play() for reliable autoplay
      videoEl.muted = true;
      videoEl.defaultMuted = true;
      videoEl.playsInline = true;
      const playPromise = videoEl.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (unmountedRef.current || doneRef.current) return;
          // Ignore AbortError caused by StrictMode remount or rapid interruption
          if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
            return;
          }
          finish(true);
        });
      }
    }

    return () => {
      unmountedRef.current = true;
      if (maxTimerRef.current !== null) {
        window.clearTimeout(maxTimerRef.current);
        maxTimerRef.current = null;
      }
      if (skipTimerRef.current !== null) {
        window.clearTimeout(skipTimerRef.current);
        skipTimerRef.current = null;
      }
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };
  }, [finish]);

  const videoSrc = `${import.meta.env.BASE_URL}assets/aistudio/safqah-splash-v5_a08586ec.mp4`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Safqah intro"
      onClick={() => finish(false)}
      className={`fixed inset-0 z-[9999] bg-[#F6A905] flex items-center justify-center overflow-hidden select-none cursor-pointer transition-opacity duration-300 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          finish(false);
        }}
        className={`fixed top-[max(1rem,env(safe-area-inset-top))] end-4 z-[10000] min-h-[40px] px-4 rounded-full bg-black/45 hover:bg-black/65 text-white border border-white/20 backdrop-blur-md text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer active:scale-95 ${
          showSkip ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        {isRtl ? 'تخطي' : 'Skip'}
      </button>

      <video
        ref={videoRef}
        src={videoSrc}
        autoPlay
        muted
        playsInline
        preload="auto"
        onPlaying={() => markVideoIntroSplashSeen()}
        onEnded={() => finish(false)}
        onError={() => finish(true)}
        className="w-full h-full object-cover md:object-contain"
      />
    </div>
  );
};
