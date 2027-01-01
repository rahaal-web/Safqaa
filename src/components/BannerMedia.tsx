import React, { useEffect, useRef, useState } from 'react';
import { useResolvedAssetMedia, useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { SneakerImage } from './SneakerImage';

interface BannerMediaProps {
  src?: string;
  posterSrc?: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
  /** Whether this slide is currently selected/active in its carousel. */
  isActive?: boolean;
  /** Optional carousel scroll container used as IntersectionObserver root for videos. */
  scrollRootRef?: React.RefObject<Element | null>;
  onMediaDimensions?: (dims: { width: number; height: number } | null) => void;
  onMediaError?: () => void;
}

/**
 * Shared renderer for all banner media (JPG, PNG, WebP, GIF, animated WebP, and short MP4).
 * - Images (including GIF & animated WebP) render as native <img> so animations stay intact.
 * - MP4 videos render muted, looped, inline, without controls, with optional poster image.
 * - Videos play ONLY when active, visible on screen, and the browser tab is visible; paused otherwise.
 */
export const BannerMedia: React.FC<BannerMediaProps> = ({
  src,
  posterSrc,
  alt,
  className = '',
  style,
  loading = 'lazy',
  draggable = false,
  isActive = true,
  scrollRootRef,
  onMediaDimensions,
  onMediaError,
}) => {
  const media = useResolvedAssetMedia(src);
  const resolvedPoster = useResolvedAssetUrl(media.isVideo ? posterSrc : undefined);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isInView, setIsInView] = useState<boolean>(isActive);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );

  // Track browser tab visibility so hidden tabs pause background video decoding
  useEffect(() => {
    if (!media.isVideo || typeof document === 'undefined') return;
    const handleVisibility = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [media.isVideo]);

  // Track viewport / carousel visibility for videos
  useEffect(() => {
    if (!media.isVideo) return;
    const el = videoRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const rootEl = scrollRootRef?.current ?? null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInView(entry.isIntersecting && entry.intersectionRatio >= 0.35);
      },
      {
        root: rootEl,
        threshold: [0, 0.35, 0.7],
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [media.isVideo, media.url, scrollRootRef]);

  // Play only the visible active slide, pause everything else
  useEffect(() => {
    if (!media.isVideo) return;
    const el = videoRef.current;
    if (!el) return;

    // Ensure muted properties are set directly on the DOM node for mobile Safari autoplay
    el.muted = true;
    el.defaultMuted = true;

    const shouldPlay = isActive && isInView && !isTabHidden && Boolean(media.url);
    if (shouldPlay) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay might be blocked by low-power mode or browser policy; keep poster visible
        });
      }
    } else {
      el.pause();
    }
  }, [isActive, isInView, isTabHidden, media.isVideo, media.url]);

  if (!media.url) return null;

  if (media.url.startsWith('safqa-visual://')) {
    return (
      <SneakerImage
        src={media.url}
        alt={alt}
        loading={loading}
        className={className}
        style={style}
      />
    );
  }

  if (media.isVideo) {
    return (
      <video
        ref={videoRef}
        src={media.url}
        poster={resolvedPoster || undefined}
        muted
        loop
        playsInline
        autoPlay={isActive && isInView && !isTabHidden}
        preload="metadata"
        disableRemotePlayback
        draggable={draggable}
        aria-label={alt}
        onLoadedMetadata={(e) => {
          if (onMediaDimensions) {
            const v = e.currentTarget;
            if (v.videoWidth > 0 && v.videoHeight > 0) {
              onMediaDimensions({ width: v.videoWidth, height: v.videoHeight });
            } else {
              onMediaDimensions(null);
            }
          }
        }}
        onError={() => onMediaError?.()}
        className={className}
        style={style}
      />
    );
  }

  return (
    <img
      src={media.url}
      alt={alt}
      loading={loading}
      decoding="async"
      draggable={draggable}
      onLoad={(e) => {
        if (onMediaDimensions) {
          const img = e.currentTarget;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            onMediaDimensions({ width: img.naturalWidth, height: img.naturalHeight });
          } else {
            onMediaDimensions(null);
          }
        }
      }}
      onError={() => onMediaError?.()}
      className={className}
      style={style}
    />
  );
};
