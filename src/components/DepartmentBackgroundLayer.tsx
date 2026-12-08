import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Category } from '../types/store';
import {
  resolveCategoryBackgroundBlur,
  resolveCategoryBackgroundOpacity,
  resolvePresetForCategory,
} from '../utils/categoryBackgrounds';

interface DepartmentBackgroundLayerProps {
  category: Category | null | undefined;
  variant?: 'viewport' | 'contained';
  className?: string;
}

export const DepartmentBackgroundLayer: React.FC<DepartmentBackgroundLayerProps> = ({
  category,
  variant = 'viewport',
  className = '',
}) => {
  const mode = category?.backgroundMode || 'preset';
  const rawValue = category?.backgroundValue || '';
  const resolvedImageUrl = useResolvedAssetUrl(mode === 'image' ? rawValue : undefined);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [rawValue, resolvedImageUrl, mode]);

  const positionClass = variant === 'viewport' ? 'fixed inset-0 z-0' : 'absolute inset-0 z-0';

  if (!category) return null;

  const preset = resolvePresetForCategory(category);
  const opacityPct = resolveCategoryBackgroundOpacity(category);
  const blurPx = resolveCategoryBackgroundBlur(category);
  const effectiveImage = mode === 'image' && resolvedImageUrl && !imageFailed ? resolvedImageUrl : '';
  const effectiveMode =
    mode === 'image' && !effectiveImage
      ? rawValue
        ? 'preset'
        : 'preset'
      : mode;

  const layerKey = `${category.id}-${category.designVariant || 'layout_1'}-${effectiveMode}-${preset.id}-${
    effectiveMode === 'image' ? effectiveImage : effectiveMode === 'color' ? rawValue : category.accentColor
  }`;

  const scaleTransform = blurPx > 0 ? `scale(${(1 + blurPx * 0.006).toFixed(3)})` : undefined;

  return (
    <div
      aria-hidden="true"
      className={`${positionClass} pointer-events-none overflow-hidden ${className}`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={layerKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0"
        >
          {/* Guaranteed clean neutral canvas beneath adjustable opacity */}
          <div className="absolute inset-0 bg-white" />

          {effectiveMode === 'image' && effectiveImage ? (
            <div
              className="absolute inset-0 transition-[opacity,filter] duration-200"
              style={{
                opacity: opacityPct / 100,
                filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                transform: scaleTransform,
              }}
            >
              <img
                src={effectiveImage}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover object-center select-none"
              />
            </div>
          ) : effectiveMode === 'color' ? (
            <div
              className="absolute inset-0 transition-[opacity,filter,background-color] duration-200"
              style={{
                backgroundColor: rawValue || preset.baseColor,
                opacity: opacityPct / 100,
                filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                transform: scaleTransform,
              }}
            />
          ) : (
            <div
              className="absolute inset-0 transition-[opacity,filter] duration-200"
              style={{
                ...preset.buildStyle(category.accentColor || '#DF1B33'),
                opacity: opacityPct / 100,
                filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                transform: scaleTransform,
              }}
            />
          )}

          {/* Soft readability veil for high-opacity dark colors or busy photos */}
          {(effectiveMode === 'image' || effectiveMode === 'color') && opacityPct > 55 && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.16) 45%, rgba(255,255,255,0.24) 100%)',
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
