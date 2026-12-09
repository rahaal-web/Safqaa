import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Palette,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DEFAULT_HOME_SECTIONS, DEFAULT_PRODUCT_TYPES } from '../../data/catalogSeed';
import { useStore } from '../../context/StoreContext';
import { useResolvedAssetUrl } from '../../hooks/useResolvedAssetUrl';
import { extractFirebaseErrorDetails } from '../../lib/firebase';
import {
  diagnoseCategoryWriteFailure,
  saveCategoryAdmin,
  updateStoreConfigAdmin,
  uploadStoreAsset,
} from '../../services/firestoreService';
import {
  CategoriesButtonStyle,
  Category,
  CategoryBackgroundMode,
  CategoryDesignVariant,
} from '../../types/store';
import {
  CATEGORY_BACKGROUND_PRESETS,
  getPresetConfig,
  isCategoryHeaderDark,
} from '../../utils/categoryDesign';
import { renderCategoryIcon } from '../../utils/categoryIcons';
import { SafqaCategoriesButton } from '../SafqaCategoriesButton';

export const AdminCategoryDesignTab: React.FC = () => {
  const {
    categories,
    navigate,
    storeConfig,
    catalogSeeded,
    refreshCatalog,
    showToast,
    lang,
    hasPermission,
  } = useStore();
  const isAr = lang === 'ar';

  const [selectedCatId, setSelectedCatId] = useState<string>(categories[0]?.id || '');
  const selectedCat: Category | undefined =
    categories.find((c) => c.id === selectedCatId) || categories[0];

  // Category Page Header State
  const [designVariant, setDesignVariant] = useState<CategoryDesignVariant>(
    selectedCat?.designVariant || 'layout_1'
  );
  const [backgroundMode, setBackgroundMode] = useState<CategoryBackgroundMode>(
    selectedCat?.backgroundMode || 'preset'
  );
  const [backgroundPreset, setBackgroundPreset] = useState<string>(
    selectedCat?.backgroundPreset || 'gradient_soft'
  );
  const [backgroundValue, setBackgroundValue] = useState<string>(
    selectedCat?.backgroundValue || '#F5F5F7'
  );
  const [backgroundOpacity, setBackgroundOpacity] = useState<number>(
    typeof selectedCat?.backgroundOpacity === 'number' ? selectedCat.backgroundOpacity : 0.85
  );
  const [backgroundBlur, setBackgroundBlur] = useState<number>(
    typeof selectedCat?.backgroundBlur === 'number' ? selectedCat.backgroundBlur : 0
  );
  const [savingDesign, setSavingDesign] = useState(false);
  const [saveErrorDiag, setSaveErrorDiag] = useState<{
    message: string;
    details: string;
  } | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);

  // Global Categories Button Style State
  const [btnLabelAr, setBtnLabelAr] = useState(
    storeConfig.categoriesBtnLabelAr || 'أقسام صفقة'
  );
  const [btnLabelEn, setBtnLabelEn] = useState(
    storeConfig.categoriesBtnLabelEn || 'Safqah Categories'
  );
  const [btnColor, setBtnColor] = useState(storeConfig.categoriesBtnColor || '#FEB401');
  const [btnStyle, setBtnStyle] = useState<CategoriesButtonStyle>(
    storeConfig.categoriesBtnStyle || 'accent'
  );
  const [savingBtn, setSavingBtn] = useState(false);

  useEffect(() => {
    if (!selectedCat) return;
    setDesignVariant(selectedCat.designVariant || 'layout_1');
    setBackgroundMode(selectedCat.backgroundMode || 'preset');
    setBackgroundPreset(selectedCat.backgroundPreset || 'gradient_soft');
    setBackgroundValue(selectedCat.backgroundValue || '#F5F5F7');
    setBackgroundOpacity(
      typeof selectedCat.backgroundOpacity === 'number' ? selectedCat.backgroundOpacity : 0.85
    );
    setBackgroundBlur(
      typeof selectedCat.backgroundBlur === 'number' ? selectedCat.backgroundBlur : 0
    );
  }, [selectedCat]);

  const resolvedBgImg = useResolvedAssetUrl(
    backgroundMode === 'image' ? backgroundValue : undefined
  );

  const draftCategory: Category | undefined = selectedCat
    ? {
        ...selectedCat,
        designVariant,
        backgroundMode,
        backgroundPreset,
        backgroundValue,
        backgroundOpacity,
        backgroundBlur,
      }
    : undefined;

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedCat) return false;
    return (
      designVariant !== (selectedCat.designVariant || 'layout_1') ||
      backgroundMode !== (selectedCat.backgroundMode || 'preset') ||
      backgroundPreset !== (selectedCat.backgroundPreset || 'gradient_soft') ||
      backgroundValue !== (selectedCat.backgroundValue || '#F5F5F7') ||
      backgroundOpacity !==
        (typeof selectedCat.backgroundOpacity === 'number'
          ? selectedCat.backgroundOpacity
          : 0.85) ||
      backgroundBlur !==
        (typeof selectedCat.backgroundBlur === 'number' ? selectedCat.backgroundBlur : 0)
    );
  }, [
    selectedCat,
    designVariant,
    backgroundMode,
    backgroundPreset,
    backgroundValue,
    backgroundOpacity,
    backgroundBlur,
  ]);

  const isDarkPreview = isCategoryHeaderDark(draftCategory);
  const presetConf = getPresetConfig(backgroundPreset);

  const handleSaveCategoryDesign = async () => {
    if (!selectedCat) return;
    setSavingDesign(true);
    setSaveErrorDiag(null);
    const payloadToSave = {
      ...selectedCat,
      designVariant,
      backgroundMode,
      backgroundPreset,
      backgroundValue,
      backgroundOpacity,
      backgroundBlur,
    };
    try {
      await saveCategoryAdmin(payloadToSave, false);
      await refreshCatalog();
      showToast(
        isAr ? 'تم حفظ تصميم القسم بنجاح.' : 'Category design saved.',
        'success'
      );
    } catch (err) {
      const details = extractFirebaseErrorDetails(err);
      console.error('Category design save failed:', details);
      const isPerm =
        details.code === 'permission-denied' ||
        details.message.toLowerCase().includes('permission');
      if (isPerm) {
        const diag = await diagnoseCategoryWriteFailure(selectedCat.id, payloadToSave);
        setSaveErrorDiag({
          message: isAr ? diag.causeAr : diag.causeEn,
          details: diag.details,
        });
        showToast(isAr ? diag.causeAr : diag.causeEn, 'error');
      } else {
        const msg = isAr
          ? `تعذر حفظ تصميم القسم (${details.code || 'error'}).`
          : `Failed to save category design (${details.code || 'error'}).`;
        setSaveErrorDiag({ message: msg, details: details.message });
        showToast(msg, 'error');
      }
    } finally {
      setSavingDesign(false);
    }
  };

  const handleSaveCategoriesButton = async () => {
    setSavingBtn(true);
    try {
      await updateStoreConfigAdmin({
        ...storeConfig,
        shippingFee: storeConfig.shippingFee,
        freeShippingThreshold: storeConfig.freeShippingThreshold,
        seeded: catalogSeeded,
        homeSections:
          storeConfig.homeSections && storeConfig.homeSections.length > 0
            ? storeConfig.homeSections
            : DEFAULT_HOME_SECTIONS,
        productTypes:
          storeConfig.productTypes && storeConfig.productTypes.length > 0
            ? storeConfig.productTypes
            : DEFAULT_PRODUCT_TYPES,
        categoriesBtnLabelAr: btnLabelAr.trim() || 'أقسام صفقة',
        categoriesBtnLabelEn: btnLabelEn.trim() || 'Safqah Categories',
        categoriesBtnColor: btnColor.trim() || '#FEB401',
        categoriesBtnStyle: btnStyle,
      });
      await refreshCatalog();
      showToast(
        isAr ? 'تم حفظ شكل واسم زر الأقسام.' : 'Categories button settings saved.',
        'success'
      );
    } catch {
      showToast(isAr ? 'تعذر حفظ إعدادات الزر.' : 'Failed to save button settings.', 'error');
    } finally {
      setSavingBtn(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Department Page Header Styling */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#121211]" />
              <span>
                {isAr ? 'تصميم بطاقة وخلفية صفحة كل قسم' : 'Department Card & Header Styling'}
              </span>
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {isAr
                ? 'خصص نمط بطاقة القسم وخلفيته الظاهرة في الشبكة وصفحة القسم.'
                : 'Customize the layout style and background shown on category tiles and department pages.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedCat?.id || ''}
              onChange={(e) => setSelectedCatId(e.target.value)}
              className="px-4 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm font-bold text-[#111114]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isAr ? cat.nameAr : cat.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedCat && (
          <div className="space-y-5">
            <div className="space-y-2">
              <span className="text-xs font-bold text-neutral-600 block">
                {isAr ? 'نمط تصميم الهيدر والبطاقة' : 'Design Layout Variant'}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'layout_1', ar: 'بطاقة عصرية', en: 'Classic Card' },
                    { id: 'layout_2', ar: 'تصميم تحريري', en: 'Editorial Split' },
                    { id: 'layout_3', ar: 'زجاجي مدمج', en: 'Minimal Glass' },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setDesignVariant(v.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      designVariant === v.id
                        ? 'bg-[#111114] text-white border-[#111114]'
                        : 'bg-[#F5F5F7] text-neutral-700 border-transparent'
                    }`}
                  >
                    {isAr ? v.ar : v.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-neutral-600 block">
                {isAr ? 'نوع خلفية القسم' : 'Background Mode'}
              </span>
              <div className="grid grid-cols-3 gap-2 bg-[#F5F5F7] p-1 rounded-2xl">
                {(
                  [
                    { id: 'preset', ar: 'تدرج جاهز', en: 'Preset' },
                    { id: 'color', ar: 'لون صلب', en: 'Solid Color' },
                    { id: 'image', ar: 'صورة مخصصة', en: 'Custom Image' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setBackgroundMode(m.id)}
                    className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      backgroundMode === m.id
                        ? 'bg-white text-[#111114] shadow-xs'
                        : 'text-neutral-500'
                    }`}
                  >
                    {isAr ? m.ar : m.en}
                  </button>
                ))}
              </div>
            </div>

            {backgroundMode === 'preset' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CATEGORY_BACKGROUND_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setBackgroundPreset(p.id)}
                    className={`p-2 rounded-2xl border-2 text-start cursor-pointer transition-all ${
                      backgroundPreset === p.id ? 'border-[var(--brand-primary)]' : 'border-neutral-100'
                    }`}
                  >
                    <div
                      className="h-7 rounded-xl mb-1"
                      style={{ background: p.cssGradient }}
                    />
                    <span className="text-[11px] font-bold text-[#111114] block truncate">
                      {isAr ? p.labelAr : p.labelEn}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {backgroundMode === 'color' && (
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F5F5F7]">
                <input
                  type="color"
                  value={backgroundValue.startsWith('#') ? backgroundValue : '#111114'}
                  onChange={(e) => setBackgroundValue(e.target.value)}
                  className="w-9 h-9 rounded-xl border-0 cursor-pointer"
                />
                <input
                  type="text"
                  value={backgroundValue}
                  onChange={(e) => setBackgroundValue(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-white text-xs font-mono"
                  placeholder="#111114"
                />
              </div>
            )}

            {backgroundMode === 'image' && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingBg
                      ? isAr
                        ? 'جاري الرفع...'
                        : 'Uploading...'
                      : isAr
                      ? 'رفع صورة خلفية'
                      : 'Upload Background'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingBg(true);
                      try {
                        const url = await uploadStoreAsset(f, 'categories');
                        setBackgroundValue(url);
                      } finally {
                        setUploadingBg(false);
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={backgroundValue}
                  onChange={(e) => setBackgroundValue(e.target.value)}
                  placeholder={
                    isAr ? 'أو رابط صورة الخلفية...' : 'Or background image URL...'
                  }
                  className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-neutral-600">
                  <span>{isAr ? 'الشفافية' : 'Opacity'}</span>
                  <span className="tabular-nums">
                    {Math.round(backgroundOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={backgroundOpacity}
                  onChange={(e) => setBackgroundOpacity(Number(e.target.value))}
                  className="w-full accent-[#121211]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-neutral-600">
                  <span>{isAr ? 'الضبابية (Blur)' : 'Blur'}</span>
                  <span className="tabular-nums">{backgroundBlur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={backgroundBlur}
                  onChange={(e) => setBackgroundBlur(Number(e.target.value))}
                  className="w-full accent-[#121211]"
                />
              </div>
            </div>

            {/* Compact Department Preview */}
            <div
              className={`relative overflow-hidden rounded-2xl p-4 min-h-[90px] flex items-center gap-3 border border-neutral-200/70 ${
                isDarkPreview ? 'text-white' : 'text-[#111114]'
              }`}
            >
              <div
                className="absolute inset-0"
                style={{
                  background:
                    backgroundMode === 'color'
                      ? backgroundValue || '#F5F5F7'
                      : backgroundMode === 'preset'
                      ? presetConf.cssGradient
                      : '#111114',
                  opacity: backgroundOpacity,
                }}
              />
              {backgroundMode === 'image' && resolvedBgImg && (
                <img
                  src={resolvedBgImg}
                  alt={selectedCat.nameEn}
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{
                    opacity: backgroundOpacity,
                    filter: backgroundBlur > 0 ? `blur(${backgroundBlur}px)` : undefined,
                  }}
                />
              )}
              <div className="relative z-10 flex items-center gap-2.5">
                {renderCategoryIcon(selectedCat.iconName, 'w-5 h-5')}
                <span className="font-display font-bold text-sm">
                  {isAr ? selectedCat.nameAr : selectedCat.nameEn}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={savingDesign}
                onClick={() => void handleSaveCategoryDesign()}
                className="px-6 py-3 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingDesign
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ تعديلات القسم'
                  : 'Save Category Changes'}
              </button>

              <button
                type="button"
                onClick={() => navigate('home')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200/80 text-xs font-bold text-[#111114] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isAr ? 'عرض المتجر' : 'View Storefront'}</span>
              </button>

              {hasUnsavedChanges && (
                <span className="text-xs font-semibold text-amber-700">
                  {isAr ? 'تعديلات غير محفوظة' : 'Unsaved changes'}
                </span>
              )}
            </div>

            {saveErrorDiag && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold">{saveErrorDiag.message}</p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(saveErrorDiag.details).catch(() => {});
                      setCopiedDiag(true);
                      window.setTimeout(() => setCopiedDiag(false), 2000);
                    }}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-200 hover:bg-red-100/60 text-[11px] font-bold text-red-800 transition-colors cursor-pointer"
                  >
                    {copiedDiag ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{isAr ? 'تم النسخ' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{isAr ? 'نسخ التفاصيل' : 'Copy details'}</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] font-mono text-red-700/90 break-all" dir="ltr">
                  {saveErrorDiag.details}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Safqa Categories Floating/Header Button Style */}
      {hasPermission('manageWebsiteSettings') && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-base sm:text-lg text-[#111114] flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#121211]" />
                <span>
                  {isAr ? 'تصميم زر «أقسام صفقة» الرئيسي' : 'Safqah Categories Button Design'}
                </span>
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                {isAr
                  ? 'تحكم في اسم الزر ولونه وشكله الظاهر للعملاء.'
                  : 'Customize label, accent color, and surface style shown in storefront navigation.'}
              </p>
            </div>
            <div className="flex items-center gap-3 bg-[#F5F5F7] px-4 py-2.5 rounded-2xl">
              <span className="text-[11px] font-semibold text-neutral-500">
                {isAr ? 'معاينة:' : 'Preview:'}
              </span>
              <SafqaCategoriesButton
                variant="preview"
                previewOverride={{
                  labelEn: btnLabelEn,
                  labelAr: btnLabelAr,
                  color: btnColor,
                  style: btnStyle,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              dir="rtl"
              value={btnLabelAr}
              onChange={(e) => setBtnLabelAr(e.target.value)}
              placeholder="اسم الزر (عربي)"
              className="px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
            />
            <input
              type="text"
              value={btnLabelEn}
              onChange={(e) => setBtnLabelEn(e.target.value)}
              placeholder="Button Name (EN)"
              className="px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
            />
            <div className="grid grid-cols-3 gap-1 bg-[#F5F5F7] p-1 rounded-xl">
              {(['accent', 'dark', 'soft'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBtnStyle(st)}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    btnStyle === st ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
                  }`}
                >
                  {st === 'accent'
                    ? isAr
                      ? 'ملون'
                      : 'Filled'
                    : st === 'dark'
                    ? isAr
                      ? 'داكن'
                      : 'Dark'
                    : isAr
                    ? 'ناعم'
                    : 'Soft'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 bg-[#F5F5F7] px-3 py-2 rounded-xl">
              <input
                type="color"
                value={btnColor}
                onChange={(e) => setBtnColor(e.target.value)}
                className="w-7 h-7 rounded border-0 cursor-pointer"
              />
              <input
                type="text"
                value={btnColor}
                onChange={(e) => setBtnColor(e.target.value)}
                className="flex-1 bg-transparent text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingBtn}
              onClick={() => void handleSaveCategoriesButton()}
              className="px-6 py-2.5 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingBtn
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ إعدادات الزر'
                : 'Save Button Settings'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
