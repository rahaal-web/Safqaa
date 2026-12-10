import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, LayoutGrid, Sparkles, X } from 'lucide-react';
import { useHistoryOverlay, useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Category } from '../types/store';
import { DEFAULT_PRIMARY_COLOR, getContrastTextColor } from '../utils/brandTheme';
import { renderCategoryIcon } from '../utils/categoryIcons';
import { SneakerImage } from './SneakerImage';

const CategoryTileVisual: React.FC<{ cat: Category; defaultPrimary: string }> = ({
  cat,
  defaultPrimary,
}) => {
  const resolvedIcon = useResolvedAssetUrl(cat.iconUrl);
  const [iconFailed, setIconFailed] = React.useState(false);

  React.useEffect(() => {
    setIconFailed(false);
  }, [resolvedIcon]);

  const accent =
    cat.accentColor && cat.accentColor.toUpperCase() !== '#DF1B33'
      ? cat.accentColor
      : defaultPrimary;

  if (resolvedIcon && !iconFailed) {
    return (
      <div
        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden"
        style={{ backgroundColor: `${accent}20` }}
      >
        <img
          src={resolvedIcon}
          alt={cat.nameEn}
          className="w-7 h-7 object-contain rounded-lg"
          onError={() => setIconFailed(true)}
        />
      </div>
    );
  }

  if (cat.bannerImage) {
    return (
      <div className="w-11 h-11 rounded-2xl overflow-hidden shrink-0 ring-1 ring-black/5 dark:ring-white/10 bg-[var(--bg-elevated)]">
        <SneakerImage
          src={cat.bannerImage}
          alt={cat.nameEn}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
      style={{ backgroundColor: `${accent}22` }}
    >
      {renderCategoryIcon(cat.iconName, 'w-5 h-5', { color: accent })}
    </div>
  );
};

export const SafqaCategoriesSheet: React.FC = () => {
  const {
    categoriesSheetOpen,
    setCategoriesSheetOpen,
    activeCategories,
    products,
    productMatchesCategory,
    currentPage,
    selectedCategory,
    selectDepartment,
    storeConfig,
    isRtl,
    t,
  } = useStore();

  const currentSelectionId =
    currentPage === 'collections' ? selectedCategory : 'All';
  const brandPrimary = storeConfig.primaryColor?.trim() || DEFAULT_PRIMARY_COLOR;

  const activeProducts = useMemo(
    () => products.filter((p) => p.active && p.status !== 'draft'),
    [products]
  );

  useHistoryOverlay('categories-sheet', categoriesSheetOpen, () => setCategoriesSheetOpen(false));

  useEffect(() => {
    if (!categoriesSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCategoriesSheetOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [categoriesSheetOpen, setCategoriesSheetOpen]);

  const titleLabel = isRtl
    ? storeConfig.categoriesBtnLabelAr?.trim() || 'أقسام صفقة'
    : storeConfig.categoriesBtnLabelEn?.trim() || 'Safqah Categories';

  return (
    <AnimatePresence>
      {categoriesSheetOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={titleLabel}
        >
          {/* Dim Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setCategoriesSheetOpen(false)}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          {/* Bottom Drawer Sheet (Always above Bottom Nav, full scroll to bottom item) */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.9 }}
            className="relative z-10 w-full max-w-lg bg-[var(--bg-card)] border-t border-[var(--border-color)] rounded-t-[32px] shadow-[0_-20px_60px_rgba(18,18,17,0.22)] dark:shadow-[0_-20px_60px_rgba(0,0,0,0.65)] flex flex-col max-h-[82dvh] overflow-hidden"
          >
            {/* Drag Handle & Sticky Sheet Header */}
            <div className="px-5 pt-3 pb-3.5 border-b border-[var(--border-color)] shrink-0 bg-[var(--bg-card)]">
              <div className="w-10 h-1.5 rounded-full bg-neutral-200 dark:bg-white/20 mx-auto mb-3" />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                    <LayoutGrid className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] truncate">
                      {titleLabel}
                    </h2>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isRtl
                        ? `${activeCategories.length} أقسام متاحة للتصفح`
                        : `${activeCategories.length} active departments`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCategoriesSheetOpen(false)}
                  aria-label={isRtl ? 'إغلاق' : 'Close'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-8 space-y-3.5">
              {/* All Departments Card */}
              <button
                type="button"
                onClick={() => selectDepartment('All', { navigateTo: 'collections' })}
                className={`w-full rounded-2xl p-3.5 border-2 transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  currentSelectionId === 'All' && currentPage === 'collections'
                    ? 'border-[var(--btn-ink-bg)] bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-md'
                    : 'border-[var(--border-color)] bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      currentSelectionId === 'All' && currentPage === 'collections'
                        ? 'bg-black/15 dark:bg-black/20 text-[var(--btn-ink-text)]'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="text-start min-w-0">
                    <span className="font-display font-bold text-sm block truncate">
                      {isRtl ? 'عرض جميع المنتجات والأقسام' : 'Browse All Categories & Products'}
                    </span>
                    <span
                      className={`text-[11px] block ${
                        currentSelectionId === 'All' && currentPage === 'collections'
                          ? 'opacity-80'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {isRtl
                        ? 'استعرض كل المنتجات المتاحة في المتجر'
                        : 'Explore all products across all departments'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums ${
                      currentSelectionId === 'All' && currentPage === 'collections'
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] dark:bg-[#121211] dark:text-[#FEB401]'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    {activeProducts.length}
                  </span>
                  {currentSelectionId === 'All' && currentPage === 'collections' && (
                    <Check className="w-4 h-4" />
                  )}
                </div>
              </button>

              {/* 2-Column Category Grid */}
              {activeCategories.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                  {isRtl ? 'لا توجد أقسام متاحة حالياً.' : 'No active departments yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {activeCategories.map((cat) => {
                    const count = activeProducts.filter((p) =>
                      productMatchesCategory(p, cat.id)
                    ).length;
                    const isSelected =
                      currentSelectionId === cat.id ||
                      currentSelectionId === cat.nameEn ||
                      currentSelectionId === cat.nameAr;
                    const accent =
                      cat.accentColor && cat.accentColor.toUpperCase() !== '#DF1B33'
                        ? cat.accentColor
                        : brandPrimary;
                    const accentOnText = getContrastTextColor(accent);

                    return (
                      <div
                        key={cat.id}
                        style={{
                          borderColor: isSelected ? accent : undefined,
                          backgroundColor: isSelected ? `${accent}14` : undefined,
                        }}
                        className={`rounded-3xl border-2 p-3 transition-all flex flex-col justify-between gap-2.5 ${
                          isSelected
                            ? 'shadow-sm'
                            : 'border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectDepartment(cat.id, { navigateTo: 'collections' })}
                          className="w-full text-start space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <CategoryTileVisual cat={cat} defaultPrimary={brandPrimary} />

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                style={{
                                  backgroundColor: isSelected ? accent : `${accent}20`,
                                  color: isSelected ? accentOnText : 'var(--text-primary)',
                                }}
                                className="px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums inline-flex items-center gap-1"
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                <span>
                                  {count} {t.home.itemsCount}
                                </span>
                              </span>
                              {isSelected && (
                                <span className="text-[10px] font-extrabold text-[var(--text-primary)]">
                                  {isRtl ? 'المختار' : 'Active'}
                                </span>
                              )}
                            </div>
                          </div>

                          <div>
                            <h3 className="font-display font-extrabold text-xs sm:text-sm text-[var(--text-primary)] leading-snug line-clamp-1">
                              {isRtl ? cat.nameAr : cat.nameEn}
                            </h3>
                            <p className="text-[10px] text-[var(--text-muted)] mt-0.5 line-clamp-1">
                              {isRtl ? cat.descriptionAr : cat.descriptionEn}
                            </p>
                          </div>
                        </button>

                        {/* Dynamic Subcategories from Firestore/Seed */}
                        {cat.subcategories && cat.subcategories.length > 0 && (
                          <div className="pt-2 border-t border-[var(--border-color)] flex flex-wrap gap-1">
                            {cat.subcategories.slice(0, 3).map((sub) => (
                              <button
                                key={sub}
                                type="button"
                                onClick={() =>
                                  selectDepartment(cat.id, {
                                    navigateTo: 'collections',
                                    subcategory: sub,
                                  })
                                }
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
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
