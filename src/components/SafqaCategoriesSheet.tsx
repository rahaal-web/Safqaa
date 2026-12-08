import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, LayoutGrid, Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Category } from '../types/store';
import { renderCategoryIcon } from '../utils/categoryIcons';
import { getDesignOptionsForType } from '../utils/categoryDesigns';
import { SneakerImage } from './SneakerImage';

const CategoryTileVisual: React.FC<{ cat: Category }> = ({ cat }) => {
  const resolvedIcon = useResolvedAssetUrl(cat.iconUrl);
  const accent = cat.accentColor || '#DF1B33';

  if (cat.bannerImage) {
    return (
      <div className="w-11 h-11 rounded-2xl overflow-hidden shrink-0 ring-1 ring-black/5 bg-white">
        <SneakerImage
          src={cat.bannerImage}
          alt={cat.nameEn}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (resolvedIcon) {
    return (
      <div
        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${accent}18` }}
      >
        <img src={resolvedIcon} alt={cat.nameEn} className="w-6 h-6 object-contain" />
      </div>
    );
  }

  return (
    <div
      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
      style={{ backgroundColor: `${accent}1A` }}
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
    activeDepartmentId,
    selectDepartment,
    storeConfig,
    isRtl,
    t,
  } = useStore();

  const activeProducts = useMemo(
    () => products.filter((p) => p.active && p.status !== 'draft'),
    [products]
  );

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
    : storeConfig.categoriesBtnLabelEn?.trim() || 'Safqa Categories';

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
            className="relative z-10 w-full max-w-lg bg-white rounded-t-[32px] shadow-[0_-20px_60px_rgba(17,17,20,0.22)] flex flex-col max-h-[82dvh] overflow-hidden"
          >
            {/* Drag Handle & Sticky Sheet Header */}
            <div className="px-5 pt-3 pb-3.5 border-b border-neutral-100 shrink-0 bg-white">
              <div className="w-10 h-1.5 rounded-full bg-neutral-200 mx-auto mb-3" />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[#DF1B33]/10 text-[#DF1B33] flex items-center justify-center shrink-0">
                    <LayoutGrid className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display font-extrabold text-base sm:text-lg text-[#111114] truncate">
                      {titleLabel}
                    </h2>
                    <p className="text-[11px] text-neutral-500">
                      {isRtl
                        ? `${activeCategories.length} أقسام متاحة · اختر القسم لتتحول واجهة المتجر`
                        : `${activeCategories.length} departments · pick a store theme`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCategoriesSheetOpen(false)}
                  aria-label={isRtl ? 'إغلاق' : 'Close'}
                  className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-neutral-700 flex items-center justify-center shrink-0 cursor-pointer"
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
                onClick={() => selectDepartment('All', { navigateTo: 'home' })}
                className={`w-full rounded-2xl p-3.5 border-2 transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  activeDepartmentId === 'All'
                    ? 'border-[#111114] bg-[#111114] text-white shadow-md'
                    : 'border-neutral-100 bg-[#F5F5F7] hover:bg-neutral-200/70 text-[#111114]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      activeDepartmentId === 'All'
                        ? 'bg-white/15 text-white'
                        : 'bg-white text-[#DF1B33]'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="text-start min-w-0">
                    <span className="font-display font-bold text-sm block truncate">
                      {isRtl ? 'المتجر الشامل — جميع الأقسام' : 'Safqa All Departments'}
                    </span>
                    <span
                      className={`text-[11px] block ${
                        activeDepartmentId === 'All' ? 'text-white/75' : 'text-neutral-500'
                      }`}
                    >
                      {isRtl
                        ? 'الواجهة الرئيسية المجمعة لكل العروض والمنتجات'
                        : 'Unified storefront with all departments'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums ${
                      activeDepartmentId === 'All'
                        ? 'bg-[#DF1B33] text-white'
                        : 'bg-white text-[#111114]'
                    }`}
                  >
                    {activeProducts.length}
                  </span>
                  {activeDepartmentId === 'All' && <Check className="w-4 h-4 text-white" />}
                </div>
              </button>

              {/* 2-Column Category Grid */}
              {activeCategories.length === 0 ? (
                <div className="py-10 text-center text-xs text-neutral-500">
                  {isRtl ? 'لا توجد أقسام متاحة حالياً.' : 'No active departments yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {activeCategories.map((cat) => {
                    const count = activeProducts.filter((p) =>
                      productMatchesCategory(p, cat.id)
                    ).length;
                    const isSelected =
                      activeDepartmentId === cat.id ||
                      activeDepartmentId === cat.nameEn ||
                      activeDepartmentId === cat.nameAr;
                    const accent = cat.accentColor || '#DF1B33';
                    const designPreset = getDesignOptionsForType(cat.productType).find(
                      (d) => d.id === (cat.designVariant || 'layout_1')
                    );

                    return (
                      <div
                        key={cat.id}
                        style={{
                          borderColor: isSelected ? accent : undefined,
                          backgroundColor: isSelected ? `${accent}0D` : undefined,
                        }}
                        className={`rounded-3xl border-2 p-3 transition-all flex flex-col justify-between gap-2.5 ${
                          isSelected
                            ? 'shadow-sm'
                            : 'border-neutral-100 bg-[#FAFAFB] hover:bg-white hover:border-neutral-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectDepartment(cat.id, { navigateTo: 'home' })}
                          className="w-full text-start space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <CategoryTileVisual cat={cat} />

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                style={{
                                  backgroundColor: isSelected ? accent : `${accent}16`,
                                  color: isSelected ? '#FFFFFF' : accent,
                                }}
                                className="px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums inline-flex items-center gap-1"
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                <span>
                                  {count} {t.home.itemsCount}
                                </span>
                              </span>
                              {isSelected && (
                                <span
                                  style={{ color: accent }}
                                  className="text-[10px] font-extrabold"
                                >
                                  {isRtl ? 'المختار' : 'Active'}
                                </span>
                              )}
                            </div>
                          </div>

                          <div>
                            <h3 className="font-display font-extrabold text-xs sm:text-sm text-[#111114] leading-snug line-clamp-1">
                              {isRtl ? cat.nameAr : cat.nameEn}
                            </h3>
                            <p className="text-[10px] text-neutral-500 mt-0.5 line-clamp-1">
                              {designPreset
                                ? isRtl
                                  ? designPreset.nameAr
                                  : designPreset.nameEn
                                : isRtl
                                ? cat.descriptionAr
                                : cat.descriptionEn}
                            </p>
                          </div>
                        </button>

                        {/* Dynamic Subcategories from Firestore/Seed */}
                        {cat.subcategories && cat.subcategories.length > 0 && (
                          <div className="pt-2 border-t border-neutral-200/60 flex flex-wrap gap-1">
                            {cat.subcategories.slice(0, 3).map((sub) => (
                              <button
                                key={sub}
                                type="button"
                                onClick={() =>
                                  selectDepartment(cat.id, {
                                    navigateTo: 'home',
                                    subcategory: sub,
                                  })
                                }
                                className="px-2 py-0.5 rounded-lg bg-white border border-neutral-200/80 hover:border-[#111114] text-[10px] font-semibold text-neutral-700 transition-colors cursor-pointer"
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
