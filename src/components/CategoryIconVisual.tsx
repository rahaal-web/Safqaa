import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  loading?: 'lazy' | 'eager';
  onStatusChange?: (status: CategoryIconLoadStatus) => void;
}

export const CategoryIconVisual: React.FC<CategoryIconVisualProps> = ({
  iconUrl,
  iconName,
  alt = '',
  imgClassName = 'w-full h-full object-cover',
  fallbackClassName = 'w-5 h-5',
  fallbackStyle,
  loading = 'lazy',
  onStatusChange,
}) => {
  const rawUrl = (iconUrl || '').trim();
  const resolvedUrl = useResolvedAssetUrl(rawUrl || undefined);
  const [imgFailed, setImgFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  useEffect(() => {
    setImgFailed(false);
    if (!rawUrl) {
      onStatusChangeRef.current?.('empty');
      return;
    }
    if (!resolvedUrl) {
      onStatusChangeRef.current?.(rawUrl.startsWith('firestore-asset://') ? 'loading' : 'error');
      return;
    }
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        onStatusChangeRef.current?.('loaded');
      } else {
        setImgFailed(true);
        onStatusChangeRef.current?.('error');
      }
      return;
    }
    onStatusChangeRef.current?.('loading');
  }, [rawUrl, resolvedUrl]);

  if (resolvedUrl && !imgFailed) {
    return (
      <img
        ref={imgRef}
        src={resolvedUrl}
        alt={alt}
        aria-hidden={alt ? undefined : true}
        className={imgClassName}
        loading={loading}
        decoding="async"
        onLoad={() => onStatusChangeRef.current?.('loaded')}
        onError={() => {
          setImgFailed(true);
          onStatusChangeRef.current?.('error');
        }}
      />
    );
  }

  return <>{renderCategoryIcon(iconName, fallbackClassName, fallbackStyle)}</>;
};

interface CategoryIconBoxProps {
  iconUrl?: string;
  iconName?: string;
  alt?: string;
  boxClassName?: string;
  customBoxClassName?: string;
  fallbackBoxClassName?: string;
  fallbackBoxStyle?: React.CSSProperties;
  imgClassName?: string;
  fallbackClassName?: string;
  fallbackStyle?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  onStatusChange?: (status: CategoryIconLoadStatus) => void;
}

export const CategoryIconBox: React.FC<CategoryIconBoxProps> = ({
  iconUrl,
  iconName,
  alt = '',
  boxClassName = 'w-11 h-11 rounded-2xl overflow-hidden flex items-center justify-center shrink-0',
  customBoxClassName = '',
  fallbackBoxClassName = '',
  fallbackBoxStyle,
  imgClassName = 'w-full h-full object-cover',
  fallbackClassName = 'w-5 h-5',
  fallbackStyle,
  loading = 'lazy',
  onStatusChange,
}) => {
  const [status, setStatus] = useState<CategoryIconLoadStatus>('empty');
  const isCustomLoaded = status === 'loaded';

  const handleStatus = useCallback(
    (next: CategoryIconLoadStatus) => {
      setStatus(next);
      onStatusChange?.(next);
    },
    [onStatusChange]
  );

  return (
    <span
      className={`${boxClassName} ${isCustomLoaded ? customBoxClassName : fallbackBoxClassName}`.trim()}
      style={isCustomLoaded ? undefined : fallbackBoxStyle}
    >
      <CategoryIconVisual
        iconUrl={iconUrl}
        iconName={iconName}
        alt={alt}
        imgClassName={imgClassName}
        fallbackClassName={fallbackClassName}
        fallbackStyle={fallbackStyle}
        loading={loading}
        onStatusChange={handleStatus}
      />
    </span>
  );
};
