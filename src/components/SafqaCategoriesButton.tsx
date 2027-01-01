import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  LayoutGrid,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CategoriesButtonStyle, Category } from '../types/store';
import { DEFAULT_PRIMARY_COLOR, getContrastTextColor } from '../utils/brandTheme';
import { CategoryIconBox } from './CategoryIconVisual';

interface SafqaCategoriesButtonProps {
  variant?: 'header' | 'bar' | 'hero' | 'preview';
  previewOverride?: {
    labelEn?: string;
    labelAr?: string;
    color?: string;
    style?: CategoriesButtonStyle;
  };
  onAfterSelect?: () => void;
  className?: string;
}

const CategoryMenuThumb: React.FC<{ cat: Category; accentColor: string }> = ({
  cat,
  accentColor,
}) => {
  const fallbackAccent =
    cat.accentColor && cat.accentColor.toUpperCase() !== '#DF1B33'
      ? cat.accentColor
      : 'var(--text-primary)';
  return (
    <CategoryIconBox
      iconUrl={cat.iconUrl}
      iconName={cat.iconName}
      alt={cat.nameEn}
      boxClassName="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0"
      fallbackBoxStyle={{ backgroundColor: `${accentColor}22` }}
      imgClassName="w-full h-full object-cover"
      fallbackClassName="w-4 h-4"
      fallbackStyle={{ color: fallbackAccent }}
    />
  );
};

export const SafqaCategoriesButton: React.FC<SafqaCategoriesButtonProps> = ({
  variant = 'header',
  previewOverride,
  onAfterSelect,
  className = '',
}) => {
  const {
    activeCategories,
    products,
    productMatchesCategory,
    storeConfig,
    currentPage,
    selectedCategory,
    selectDepartment,
    navigate,
    isAdmin,
    hasPermission,
    isRtl,
    t,
  } = useStore();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const label = isRtl
    ? (previewOverride?.labelAr ?? storeConfig.categoriesBtnLabelAr)?.trim() || 'أقسام صفقة'
    : (previewOverride?.labelEn ?? storeConfig.categoriesBtnLabelEn)?.trim() || 'Safqah Categories';

  const rawBtnColor = (previewOverride?.color ?? storeConfig.categoriesBtnColor)?.trim();
  const brandPrimary = storeConfig.primaryColor?.trim() || DEFAULT_PRIMARY_COLOR;
  const color =
    rawBtnColor && rawBtnColor.toUpperCase() !== '#DF1B33'
      ? rawBtnColor
      : brandPrimary;
  const onAccentColor = getContrastTextColor(color);
  const styleMode: CategoriesButtonStyle =
    previewOverride?.style ?? storeConfig.categoriesBtnStyle ?? 'accent';

  const activeProducts = useMemo(
    () => products.filter((p) => p.active && p.status !== 'draft'),
    [products]
  );

  useEffect(() => {
    if (!open || variant === 'preview') return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, variant]);

  const handleSelectCategory = (categoryId: string, subcategory = 'All') => {
    setOpen(false);
    onAfterSelect?.();
    selectDepartment(categoryId, { navigateTo: 'collections', subcategory });
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const isCollectionsActive = currentPage === 'collections';
  const isHeroVariant = variant === 'hero';

  const buttonInlineStyle: React.CSSProperties | undefined = isHeroVariant
    ? undefined
    : styleMode === 'accent'
    ? {
        backgroundColor: color,
        color: onAccentColor,
        boxShadow: `0 6px 18px -6px ${color}88`,
      }
    : styleMode === 'dark'
    ? {
        backgroundColor: '#121211',
        color: '#FFFFFF',
        borderColor: 'var(--border-strong)',
        boxShadow: '0 6px 18px -6px rgba(18,18,17,0.35)',
      }
    : {
        backgroundColor: `${color}22`,
        color: 'var(--text-primary)',
        borderColor: `${color}66`,
      };

  const iconBadgeStyle: React.CSSProperties | undefined = isHeroVariant
    ? undefined
    : styleMode === 'accent'
    ? {
        backgroundColor:
          onAccentColor === '#121211' ? 'rgba(18,18,17,0.12)' : 'rgba(255,255,255,0.2)',
        color: onAccentColor,
      }
    : styleMode === 'dark'
    ? { backgroundColor: `${color}2E`, color }
    : { backgroundColor: color, color: onAccentColor };

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="true"
        style={buttonInlineStyle}
        className={`group inline-flex items-center justify-between gap-2.5 font-display font-bold transition-all duration-200 cursor-pointer select-none border ${
          isHeroVariant
            ? 'h-[50px] px-5 rounded-[16px] bg-[#111111] hover:bg-[#1E1E1E] text-[#FFB400] border-transparent dark:border-[#FFB400]/45 shadow-[0_12px_26px_-8px_rgba(17,17,17,0.45)] dark:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.65)] text-sm font-extrabold active:scale-[0.98]'
            : `rounded-full ${styleMode === 'soft' ? '' : 'border-transparent'} ${
                variant === 'header'
                  ? 'px-3.5 py-1.5 text-xs sm:text-[13px] hover:brightness-105 active:scale-[0.98]'
                  : 'px-4 py-2.5 text-xs sm:text-sm h-11 hover:brightness-105 active:scale-[0.98]'
              }`
        } ${
          isCollectionsActive && variant !== 'preview'
            ? 'ring-2 ring-offset-2 ring-[var(--brand-primary)]/60'
            : ''
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          {isHeroVariant ? (
            <LayoutGrid className="w-5 h-5 stroke-[1.85] text-[#FFB400] shrink-0" />
          ) : (
            <span
              style={iconBadgeStyle}
              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </span>
          )}
          <span className="truncate whitespace-nowrap">{label}</span>
        </span>
        <ChevronDown
          className={`shrink-0 transition-transform duration-200 ${
            isHeroVariant
              ? 'w-4 h-4 stroke-[1.85] text-[#FFB400]'
              : 'w-3.5 h-3.5 opacity-85'
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Interactive Dropdown / Mobile Sheet */}
      <AnimatePresence>
        {open && (
          <>
            {/* Mobile Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] md:hidden"
            />

            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-3 bottom-20 z-50 md:absolute md:inset-x-auto md:bottom-auto md:top-full md:mt-2.5 md:start-0 md:w-[460px] lg:w-[540px] max-h-[72vh] overflow-y-auto bg-[var(--bg-card)] rounded-3xl border border-[var(--border-color)] shadow-[var(--shadow-elevated)] p-4 sm:p-5 space-y-4"
            >
              {/* Popover Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-color)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: color, color: onAccentColor }}
                  >
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-extrabold text-sm sm:text-base text-[var(--text-primary)] truncate">
                      {label}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isRtl
                        ? `${activeCategories.length} قسم متاح للتصفح`
                        : `${activeCategories.length} active departments`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isAdmin &&
                    variant !== 'preview' &&
                    (hasPermission('manageCategories') ||
                      hasPermission('manageWebsiteSettings')) && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate('admin');
                        }}
                        className="px-2.5 py-1.5 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3 text-[var(--text-primary)]" />
                        <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={isRtl ? 'إغلاق' : 'Close'}
                    className="w-8 h-8 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick "All Categories" Action */}
              <button
                type="button"
                onClick={() => handleSelectCategory('All')}
                className={`w-full px-4 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  currentPage === 'collections' && selectedCategory === 'All'
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                    : 'bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                }`}
              >
                <span>{isRtl ? 'عرض جميع المنتجات والأقسام' : 'Browse All Categories & Products'}</span>
                <span className="inline-flex items-center gap-1.5 text-xs opacity-80 tabular-nums">
                  <span>{activeProducts.length}</span>
                  <ArrowIcon className="w-4 h-4" />
                </span>
              </button>

              {/* Categories Grid */}
              {activeCategories.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  {isRtl ? 'لا توجد أقسام مفعلة حالياً.' : 'No active categories available.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeCategories.map((cat) => {
                    const count = activeProducts.filter((p) =>
                      productMatchesCategory(p, cat.id)
                    ).length;
                    const isSelected =
                      currentPage === 'collections' &&
                      (selectedCategory === cat.id ||
                        selectedCategory === cat.nameEn ||
                        selectedCategory === cat.nameAr);
                    const catAccent =
                      cat.accentColor && cat.accentColor.toUpperCase() !== '#DF1B33'
                        ? cat.accentColor
                        : brandPrimary;

                    return (
                      <div
                        key={cat.id}
                        className={`rounded-2xl border p-3 transition-all ${
                          isSelected
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]'
                            : 'border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectCategory(cat.id)}
                          className="w-full flex items-center justify-between gap-2.5 text-start cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CategoryMenuThumb cat={cat} accentColor={catAccent} />
                            <div className="min-w-0">
                              <span className="font-display font-bold text-xs sm:text-sm text-[var(--text-primary)] block truncate">
                                {isRtl ? cat.nameAr : cat.nameEn}
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                {count} {t.home.itemsCount}
                              </span>
                            </div>
                          </div>
                          <ArrowIcon className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        </button>

                        {cat.subcategories && cat.subcategories.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-[var(--border-color)] flex flex-wrap gap-1.5">
                            {cat.subcategories.slice(0, 3).map((sub) => (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => handleSelectCategory(cat.id, sub)}
                                className="px-2 py-0.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--text-primary)] text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                              >
                                {t.categories[sub] || sub}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
