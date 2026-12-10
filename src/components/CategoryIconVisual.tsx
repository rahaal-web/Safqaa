import React, { useEffect, useRef, useState } from 'react';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { renderCategoryIcon } from '../utils/categoryIcons';

export type CategoryIconLoadStatus = 'empty' | 'loading' | 'loaded' | 'error';

interface CategoryIconVisualProps {
  iconUrl?: string;
  iconName?: string;
  alt?: string;
  imgClassName?: string;
  fallbackClassName?: string;
  fallbackStyle?: React.CSSProperties;
  onStatusChange?: (status: CategoryIconLoadStatus) => void;
}

export const CategoryIconVisual: React.FC<CategoryIconVisualProps> = ({
  iconUrl,
  iconName,
  alt = '',
  imgClassName = 'w-6 h-6 object-contain shrink-0',
  fallbackClassName = 'w-5 h-5',
  fallbackStyle,
  onStatusChange,
}) => {
  const rawUrl = (iconUrl || '').trim();
  const resolvedUrl = useResolvedAssetUrl(rawUrl || undefined);
  const [imgFailed, setImgFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
    if (!rawUrl) {
      onStatusChange?.('empty');
      return;
    }
    if (!resolvedUrl) {
      onStatusChange?.(rawUrl.startsWith('firestore-asset://') ? 'loading' : 'error');
      return;
    }
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        onStatusChange?.('loaded');
      } else {
        setImgFailed(true);
        onStatusChange?.('error');
      }
      return;
    }
    onStatusChange?.('loading');
  }, [rawUrl, resolvedUrl, onStatusChange]);

  if (resolvedUrl && !imgFailed) {
    return (
      <img
        ref={imgRef}
        src={resolvedUrl}
        alt={alt}
        aria-hidden={alt ? undefined : true}
        className={imgClassName}
        onLoad={() => onStatusChange?.('loaded')}
        onError={() => {
          setImgFailed(true);
          onStatusChange?.('error');
        }}
      />
    );
  }

  return <>{renderCategoryIcon(iconName, fallbackClassName, fallbackStyle)}</>;
};
