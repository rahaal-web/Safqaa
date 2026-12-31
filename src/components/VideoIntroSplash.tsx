import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { SPLASH_SEEN_SESSION_KEY } from '../utils/splashSettings';

const SPLASH_SRC = './assets/aistudio/splash_6fb33268.html';
const SPLASH_FADE_MS = 700;
const SPLASH_DURATION_MS = 4200;
const SPLASH_MAX_MS = 5500;
const SPLASH_SKIP_DELAY_MS = 1000;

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
  try {
    return window.sessionStorage.getItem(SPLASH_SEEN_SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

export function markVideoIntroSplashSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SPLASH_SEEN_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

interface VideoIntroSplashProps {
  onComplete: () => void;
}

export const VideoIntroSplash: React.FC<VideoIntroSplashProps> = ({ onComplete }) => {
  const { isRtl } = useStore();
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const doneRef = useRef(false);
  const unmountedRef = useRef(false);
  const endTimerRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const skipTimerRef = useRef<number | null>(null);

  const [fadingOut, setFadingOut] = useState(false);
  const [showSkip, setShowSkip] = useState(false);

  const clearTimers = useCallback(() => {
    [endTimerRef, maxTimerRef, skipTimerRef].forEach((ref) => {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    });
  }, []);

  const finish = useCallback(
    (immediate = false) => {
      if (doneRef.current) return;
      doneRef.current = true;
      clearTimers();

      if (immediate) {
        if (fadeTimerRef.current !== null) {
          window.clearTimeout(fadeTimerRef.current);
          fadeTimerRef.current = null;
        }
        onCompleteRef.current();
        return;
      }

      // حركة الخروج: اللوجو يتلم في نقطة والموقع يبان من وراه
      const frame = iframeRef.current?.contentWindow as (Window & { exit?: () => void }) | null | undefined;
      frame?.exit?.();
      setFadingOut(true);
      fadeTimerRef.current = window.setTimeout(() => {
        fadeTimerRef.current = null;
        if (!unmountedRef.current) {
          onCompleteRef.current();
        }
      }, SPLASH_FADE_MS);
    },
    [clearTimers]
  );

  const handleLoad = useCallback(() => {
    if (doneRef.current || unmountedRef.current) return;
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
    }
    endTimerRef.current = window.setTimeout(() => {
      finish(false);
    }, SPLASH_DURATION_MS);
  }, [finish]);

  useEffect(() => {
    unmountedRef.current = false;
    markVideoIntroSplashSeen();

    skipTimerRef.current = window.setTimeout(() => {
      if (!unmountedRef.current && !doneRef.current) {
        setShowSkip(true);
      }
    }, SPLASH_SKIP_DELAY_MS);

    maxTimerRef.current = window.setTimeout(() => {
      finish(false);
    }, SPLASH_MAX_MS);

    return () => {
      unmountedRef.current = true;
      clearTimers();
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };
  }, [clearTimers, finish]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isRtl ? 'مقدمة صفقة' : 'Safqah intro'}
      onClick={() => finish(false)}
      className={`fixed inset-0 z-[9999] overflow-hidden select-none cursor-pointer ${
        fadingOut ? 'pointer-events-none' : 'bg-white dark:bg-[#121217]'
      }`}
    >
      {/* Top-right Skip button appearing after 1 second */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          finish(false);
        }}
        className={`fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-[10000] min-h-[40px] px-4 rounded-full bg-[#151513]/80 hover:bg-[#151513] text-white border border-black/10 backdrop-blur-md text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer active:scale-95 ${
          showSkip && !fadingOut
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        {isRtl ? 'تخطي' : 'Skip'}
      </button>

      {/* Self-contained HTML/Canvas splash animation */}
      <iframe
        ref={iframeRef}
        src={SPLASH_SRC}
        title={isRtl ? 'شاشة بداية صفقة' : 'Safqah splash animation'}
        tabIndex={-1}
        aria-hidden="true"
        onLoad={handleLoad}
        onError={() => finish(true)}
        className="w-full h-full border-0 pointer-events-none"
      />
    </div>
  );
};
