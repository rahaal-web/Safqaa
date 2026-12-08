import React, { useEffect, useState } from 'react';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { getSneakerCutoutUrl } from '../utils/sneakerCutout';

interface SneakerImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  cutout?: boolean;
  style?: React.CSSProperties;
}

export const SneakerImage: React.FC<SneakerImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  cutout = false,
  style,
}) => {
  const resolvedSrc = useResolvedAssetUrl(src);
  const [displaySrc, setDisplaySrc] = useState(resolvedSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setDisplaySrc(resolvedSrc);

    if (!cutout || !resolvedSrc) return;
    let active = true;
    void getSneakerCutoutUrl(resolvedSrc).then((cutUrl) => {
      if (active && cutUrl) {
        setDisplaySrc(cutUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [cutout, resolvedSrc]);

  if (!displaySrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F5F5F7] to-[#EAEAEF] text-neutral-500 p-4 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          viewBox="0 0 80 48"
          fill="none"
          className="w-16 h-10 text-neutral-300 mb-2"
          aria-hidden="true"
        >
          <path
            d="M8 34C10 25 18 18 28 16L38 10L47 18C54 22 63 23 71 26C74 27 75 31 73 34C71 37 64 38 56 38H14C9 38 7 36 8 34Z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M12 34H72" stroke="#DF1B33" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <span className="text-xs font-medium text-neutral-500 text-center truncate max-w-full">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={displaySrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
      loading="lazy"
    />
  );
};
