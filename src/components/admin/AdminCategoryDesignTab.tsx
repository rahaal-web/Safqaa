import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Monitor,
  Palette,
  RotateCcw,
  Smartphone,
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
  CategoryHeroFeature,
} from '../../types/store';
import {
  CATEGORY_BACKGROUND_PRESETS,
  CATEGORY_HERO_IMAGES,
  getPresetConfig,
  isCategoryHeaderDark,
  resolveCategoryHeroConfig,
} from '../../utils/categoryDesign';
import { CATEGORY_ICON_OPTIONS, renderCategoryIcon } from '../../utils/categoryIcons';
import { SafqaCategoriesButton } from '../SafqaCategoriesButton';
import { SneakerImage } from '../SneakerImage';

const HERO_COLOR_SWATCHES = [
  '#2E4057',
  '#14532D',
  '#1C191E',
  '#1E3A8A',
  '#7C2D12',
  '#581C87',
  '#DF1B33',
  '#F5F5F7',
];

export const AdminCategoryDesignTab: React.FC = () => {
  const {
    categories,
    products,
    productMatchesCategory,
    formatPrice,
    navigate,
    storeConfig,
    catalogSeeded,
    refreshCatalog,
    showToast,
    lang,
    hasPermission,
  } = useStore();
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const [selectedCatId, setSelectedCatId] = useState<string>(categories[0]?.id || '');
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const selectedCat: Category | undefined =
    categories.find((c) => c.id === selectedCatId) || categories[0];

  // Hero Banner State
  const [heroBannerImage, setHeroBannerImage] = useState<string>('');
  const [heroTitleAr, setHeroTitleAr] = useState<string>('');
  const [heroTitleEn, setHeroTitleEn] = useState<string>('');
  const [heroSubtitleAr, setHeroSubtitleAr] = useState<string>('');
  const [heroSubtitleEn, setHeroSubtitleEn] = useState<string>('');
  const [heroCtaAr, setHeroCtaAr] = useState<string>('');
  const [heroCtaEn, setHeroCtaEn] = useState<string>('');
  const [heroBgColor, setHeroBgColor] = useState<string>('#2E4057');
  const [heroShowFeatures, setHeroShowFeatures] = useState<boolean>(true);
  const [heroFeatures, setHeroFeatures] = useState<
    [CategoryHeroFeature, CategoryHeroFeature, CategoryHeroFeature]
  >([
    { icon: 'Leaf', labelAr: 'خامات فاخرة', labelEn: 'Premium Materials', visible: true },
    { icon: 'Layers', labelAr: 'قصّات عصرية', labelEn: 'Modern Fits', visible: true },
    { icon: 'Truck', labelAr: 'توصيل سريع', labelEn: 'Fast Shipping', visible: true },
  ]);

  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadPct, setUploadPct] = useState<number>(0);

  // Category Page Header State
  const [showAdvancedHeader, setShowAdvancedHeader] = useState(false);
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
    storeConfig.categoriesBtnLabelEn || 'Safqa Categories'
  );
  const [btnColor, setBtnColor] = useState(storeConfig.categoriesBtnColor || '#DF1B33');
  const [btnStyle, setBtnStyle] = useState<CategoriesButtonStyle>(
    storeConfig.categoriesBtnStyle || 'accent'
  );
  const [savingBtn, setSavingBtn] = useState(false);

  useEffect(() => {
    if (!selectedCat) return;
    const resolvedHero = resolveCategoryHeroConfig(selectedCat);
    setHeroBannerImage(resolvedHero.bannerImage);
    setHeroTitleAr(resolvedHero.titleAr);
    setHeroTitleEn(resolvedHero.titleEn);
    setHeroSubtitleAr(resolvedHero.subtitleAr);
    setHeroSubtitleEn(resolvedHero.subtitleEn);
    setHeroCtaAr(resolvedHero.ctaAr);
    setHeroCtaEn(resolvedHero.ctaEn);
    setHeroBgColor(resolvedHero.bgColor);
    setHeroShowFeatures(resolvedHero.showFeatures);
    setHeroFeatures(resolvedHero.features);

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
        bannerImage: heroBannerImage,
        heroTitleAr,
        heroTitleEn,
        heroSubtitleAr,
        heroSubtitleEn,
        heroCtaAr,
        heroCtaEn,
        heroBgColor,
        heroShowFeatures,
        heroFeatures,
        designVariant,
        backgroundMode,
        backgroundPreset,
        backgroundValue,
        backgroundOpacity,
        backgroundBlur,
      }
    : undefined;

  const liveHeroPreview = resolveCategoryHeroConfig(draftCategory);
  const visiblePreviewFeatures = liveHeroPreview.showFeatures
    ? liveHeroPreview.features.filter((f) => f.visible !== false)
    : [];
  const hasVisiblePreviewFeatures = visiblePreviewFeatures.length > 0;
  const savedHeroConfig = useMemo(
    () => resolveCategoryHeroConfig(selectedCat),
    [selectedCat]
  );
  const hasUnsavedChanges = useMemo(() => {
    if (!selectedCat) return false;
    return (
      heroBannerImage.trim() !== savedHeroConfig.bannerImage ||
      heroTitleAr.trim() !== savedHeroConfig.titleAr ||
      heroTitleEn.trim() !== savedHeroConfig.titleEn ||
      heroSubtitleAr.trim() !== savedHeroConfig.subtitleAr ||
      heroSubtitleEn.trim() !== savedHeroConfig.subtitleEn ||
      heroCtaAr.trim() !== savedHeroConfig.ctaAr ||
      heroCtaEn.trim() !== savedHeroConfig.ctaEn ||
      heroBgColor.trim() !== savedHeroConfig.bgColor ||
      heroShowFeatures !== savedHeroConfig.showFeatures ||
      JSON.stringify(heroFeatures) !== JSON.stringify(savedHeroConfig.features)
    );
  }, [
    selectedCat,
    savedHeroConfig,
    heroBannerImage,
    heroTitleAr,
    heroTitleEn,
    heroSubtitleAr,
    heroSubtitleEn,
    heroCtaAr,
    heroCtaEn,
    heroBgColor,
    heroShowFeatures,
    heroFeatures,
  ]);
  const previewProducts = useMemo(() => {
    if (!selectedCat) return [];
    return products
      .filter((p) => p.active && p.status !== 'draft' && productMatchesCategory(p, selectedCat.id))
      .slice(0, 3);
  }, [products, selectedCat, productMatchesCategory]);
  const isDarkPreview = isCategoryHeaderDark(draftCategory);
  const presetConf = getPresetConfig(backgroundPreset);

  const handleUpdateFeature = (
    idx: 0 | 1 | 2,
    patch: Partial<CategoryHeroFeature>
  ) => {
    setHeroFeatures((prev) => {
      const next: [CategoryHeroFeature, CategoryHeroFeature, CategoryHeroFeature] = [
        { ...prev[0] },
        { ...prev[1] },
        { ...prev[2] },
      ];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleMoveFeature = (fromIdx: 0 | 1 | 2, toIdx: 0 | 1 | 2) => {
    setHeroFeatures((prev) => {
      const next: [CategoryHeroFeature, CategoryHeroFeature, CategoryHeroFeature] = [
        { ...prev[0] },
        { ...prev[1] },
        { ...prev[2] },
      ];
      const temp = next[fromIdx];
      next[fromIdx] = next[toIdx];
      next[toIdx] = temp;
      return next;
    });
  };

  const handleResetHeroToDefaults = () => {
    if (!selectedCat) return;
    const stripped: Category = {
      ...selectedCat,
      bannerImage: '',
      heroTitleAr: '',
      heroTitleEn: '',
      heroSubtitleAr: '',
      heroSubtitleEn: '',
      heroCtaAr: '',
      heroCtaEn: '',
      heroBgColor: '',
      heroShowFeatures: true,
      heroFeatures: undefined,
    };
    const defaults = resolveCategoryHeroConfig(stripped);
    setHeroBannerImage(defaults.bannerImage);
    setHeroTitleAr(defaults.titleAr);
    setHeroTitleEn(defaults.titleEn);
    setHeroSubtitleAr(defaults.subtitleAr);
    setHeroSubtitleEn(defaults.subtitleEn);
    setHeroCtaAr(defaults.ctaAr);
    setHeroCtaEn(defaults.ctaEn);
    setHeroBgColor(defaults.bgColor);
    setHeroShowFeatures(defaults.showFeatures);
    setHeroFeatures(defaults.features);
  };

  const handleUploadBannerImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploadingBanner(true);
    setUploadPct(10);
    try {
      const url = await uploadStoreAsset(f, 'categories', (pct) => setUploadPct(pct));
      setHeroBannerImage(url);
      showToast(
        isAr
          ? 'تم ضغط الصورة ورفعها أونلاين بنجاح.'
          : 'Banner image compressed & uploaded online.',
        'success'
      );
    } catch {
      showToast(
        isAr ? 'تعذر رفع الصورة. حاول اختيار صورة أصغر.' : 'Failed to upload banner image.',
        'error'
      );
    } finally {
      setUploadingBanner(false);
      setUploadPct(0);
      e.target.value = '';
    }
  };

  const handleSaveCategoryDesign = async () => {
    if (!selectedCat) return;
    setSavingDesign(true);
    setSaveErrorDiag(null);
    try {
      const payloadToSave = {
        ...selectedCat,
        bannerImage: heroBannerImage.trim(),
        heroTitleAr: heroTitleAr.trim(),
        heroTitleEn: heroTitleEn.trim(),
        heroSubtitleAr: heroSubtitleAr.trim(),
        heroSubtitleEn: heroSubtitleEn.trim(),
        heroCtaAr: heroCtaAr.trim(),
        heroCtaEn: heroCtaEn.trim(),
        heroBgColor: heroBgColor.trim(),
        heroShowFeatures,
        heroFeatures,
        designVariant,
        backgroundMode,
        backgroundPreset,
        backgroundValue,
        backgroundOpacity,
        backgroundBlur,
      };
      await saveCategoryAdmin(payloadToSave, false);
      await refreshCatalog();
      showToast(
        isAr ? 'تم حفظ تصميم وبانر القسم بنجاح.' : 'Category hero & design saved.',
        'success'
      );
    } catch (err) {
      const details = extractFirebaseErrorDetails(err);
      console.error('Category design save failed:', details);
      const isPerm =
        details.code === 'permission-denied' ||
        details.message.toLowerCase().includes('permission');
      if (isPerm) {
        const diag = await diagnoseCategoryWriteFailure(selectedCat.id, {
          ...selectedCat,
          bannerImage: heroBannerImage.trim(),
          heroTitleAr: heroTitleAr.trim(),
          heroTitleEn: heroTitleEn.trim(),
          heroSubtitleAr: heroSubtitleAr.trim(),
          heroSubtitleEn: heroSubtitleEn.trim(),
          heroCtaAr: heroCtaAr.trim(),
          heroCtaEn: heroCtaEn.trim(),
          heroBgColor: heroBgColor.trim(),
          heroShowFeatures,
          heroFeatures,
          designVariant,
          backgroundMode,
          backgroundPreset,
          backgroundValue,
          backgroundOpacity,
          backgroundBlur,
        });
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
        categoriesBtnLabelEn: btnLabelEn.trim() || 'Safqa Categories',
        categoriesBtnColor: btnColor.trim() || '#DF1B33',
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
      {/* Per-Category Hero Banner & Feature Cards Editor */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#DF1B33]" />
              <span>
                {isAr ? 'تخصيص بانر وكروت كل قسم' : 'Per-Category Hero Banner & Cards'}
              </span>
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {isAr
                ? 'عدّل صورة البانر (تُضغط وتُحفظ أونلاين تلقائياً)، العنوان، الوصف، لون الخلفية، نص الزر، والكروت الثلاثة مع معاينة حية قبل الحفظ.'
                : 'Edit hero image (auto-compressed & stored online), title, description, background color, CTA text, and 3 feature cards with live preview.'}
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
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Controls Column */}
            <div className="xl:col-span-7 space-y-5">
              {/* Banner Image Upload & Presets */}
              <div className="p-4 rounded-2xl bg-[#F5F5F7]/80 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#111114]">
                    {isAr ? '1. صورة البانر' : '1. Hero Banner Image'}
                  </span>
                  <button
                    type="button"
                    onClick={handleResetHeroToDefaults}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 hover:text-[#DF1B33] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-4 py-2.5 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingBanner
                        ? isAr
                          ? `جاري الضغط والرفع (${uploadPct}%)...`
                          : `Compressing & uploading (${uploadPct}%)...`
                        : isAr
                        ? 'رفع صورة من جهازك'
                        : 'Upload Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingBanner}
                      className="hidden"
                      onChange={(e) => void handleUploadBannerImage(e)}
                    />
                  </label>
                  <input
                    type="text"
                    value={heroBannerImage}
                    onChange={(e) => setHeroBannerImage(e.target.value)}
                    placeholder={isAr ? 'أو الصق رابط الصورة...' : 'Or paste image URL...'}
                    className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl bg-white border border-neutral-200 text-xs font-mono"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] text-neutral-500">
                    {isAr ? 'صور جاهزة:' : 'Studio presets:'}
                  </span>
                  {(
                    [
                      { label: isAr ? 'ملابس' : 'Fashion', url: CATEGORY_HERO_IMAGES.fashion },
                      {
                        label: isAr ? 'سوبر ماركت' : 'Supermarket',
                        url: CATEGORY_HERO_IMAGES.supermarket,
                      },
                      { label: isAr ? 'أحذية' : 'Shoes', url: CATEGORY_HERO_IMAGES.shoes },
                      { label: isAr ? 'جوال' : 'Mobiles', url: CATEGORY_HERO_IMAGES.electronics },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setHeroBannerImage(preset.url)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                        heroBannerImage === preset.url
                          ? 'bg-[#111114] text-white border-[#111114]'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hero Title & Subtitle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-600 block">
                    {isAr ? 'العنوان الكبير (عربي)' : 'Hero Title (AR)'}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={80}
                    value={heroTitleAr}
                    onChange={(e) => setHeroTitleAr(e.target.value)}
                    placeholder="جديد الموسم"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-bold text-[#111114]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-600 block">
                    {isAr ? 'العنوان الكبير (إنجليزي)' : 'Hero Title (EN)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={80}
                    value={heroTitleEn}
                    onChange={(e) => setHeroTitleEn(e.target.value)}
                    placeholder="New Season Drop"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-bold text-[#111114]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-600 block">
                    {isAr ? 'سطر الوصف (عربي)' : 'Hero Description (AR)'}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={200}
                    value={heroSubtitleAr}
                    onChange={(e) => setHeroSubtitleAr(e.target.value)}
                    placeholder="راحة وأناقة تناسب كل يوم"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs font-semibold text-[#111114]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-600 block">
                    {isAr ? 'سطر الوصف (إنجليزي)' : 'Hero Description (EN)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={200}
                    value={heroSubtitleEn}
                    onChange={(e) => setHeroSubtitleEn(e.target.value)}
                    placeholder="Comfort, style, and everyday wear"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs font-semibold text-[#111114]"
                  />
                </div>
              </div>

              {/* CTA Text + Hero Background Color */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-600 block">
                    {isAr ? 'نص الزر (عربي)' : 'Button Text (AR)'}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={40}
                    value={heroCtaAr}
                    onChange={(e) => setHeroCtaAr(e.target.value)}
                    placeholder="تسوق الآن"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs font-bold text-[#111114]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-600 block">
                    {isAr ? 'نص الزر (إنجليزي)' : 'Button Text (EN)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={40}
                    value={heroCtaEn}
                    onChange={(e) => setHeroCtaEn(e.target.value)}
                    placeholder="Shop Now"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-xs font-bold text-[#111114]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-neutral-600 block">
                    {isAr ? 'لون خلفية البانر' : 'Banner Background Color'}
                  </label>
                  <div className="flex items-center gap-2 bg-[#F5F5F7] px-3 py-1.5 rounded-xl">
                    <input
                      type="color"
                      value={heroBgColor.startsWith('#') ? heroBgColor : '#2E4057'}
                      onChange={(e) => setHeroBgColor(e.target.value)}
                      className="w-7 h-7 rounded-lg border-0 cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={24}
                      value={heroBgColor}
                      onChange={(e) => setHeroBgColor(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent text-xs font-mono font-bold text-[#111114]"
                    />
                  </div>
                </div>
              </div>

              {/* Color Swatches + Auto-Contrast Status */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-neutral-500">
                    {isAr ? 'ألوان مقترحة:' : 'Quick colors:'}
                  </span>
                  {HERO_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setHeroBgColor(hex)}
                      aria-label={`Color ${hex}`}
                      className={`w-6 h-6 rounded-full border cursor-pointer transition-transform ${
                        heroBgColor.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-offset-2 ring-[#DF1B33] scale-110'
                          : 'border-neutral-300'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-medium text-neutral-500">
                  {liveHeroPreview.isDark
                    ? isAr
                      ? 'تباين تلقائي: نص أبيض واضح'
                      : 'Auto-contrast: Light text'
                    : isAr
                    ? 'تباين تلقائي: نص داكن واضح'
                    : 'Auto-contrast: Dark text'}
                </span>
              </div>

              {/* 3 Overlapping Feature Cards Editor (Master Toggle + Per-Card Visibility, Order, Icon & Text) */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#F5F5F7]/70 border border-neutral-200/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#111114] block">
                      {isAr
                        ? 'الكروت الثلاثة أسفل البانر (أيقونة + نص)'
                        : '3 Overlapping Feature Cards (Icon + Text)'}
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      {isAr
                        ? 'تحكم في إظهار أو إخفاء الكروت بالكامل أو كل كارت لوحده وتغيير ترتيبه ونصه.'
                        : 'Show/hide the whole row or each card individually, reorder, and customize.'}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={heroShowFeatures}
                    onClick={() => setHeroShowFeatures((prev) => !prev)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      heroShowFeatures
                        ? 'bg-[#111114] text-white'
                        : 'bg-white text-neutral-600 border border-neutral-300'
                    }`}
                  >
                    {heroShowFeatures ? (
                      <Eye className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-neutral-400" />
                    )}
                    <span>
                      {heroShowFeatures
                        ? isAr
                          ? 'ظاهرة في المتجر'
                          : 'Visible'
                        : isAr
                        ? 'مخفية بالكامل'
                        : 'All Hidden'}
                    </span>
                  </button>
                </div>

                {!heroShowFeatures ? (
                  <div className="p-3.5 rounded-2xl bg-white border border-dashed border-neutral-300 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
                    <span>
                      {isAr
                        ? 'تم إخفاء الكروت الثلاثة أسفل البانر لهذا القسم في المتجر.'
                        : 'All feature cards are currently hidden below this category banner.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHeroShowFeatures(true)}
                      className="px-3 py-1.5 rounded-full bg-[#111114] text-white text-[11px] font-bold cursor-pointer"
                    >
                      {isAr ? 'إظهار الكروت' : 'Show Cards'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {([0, 1, 2] as const).map((idx) => {
                      const feat = heroFeatures[idx];
                      const isCardVisible = feat.visible !== false;
                      const PrevOrderIcon = isAr ? ChevronRight : ChevronLeft;
                      const NextOrderIcon = isAr ? ChevronLeft : ChevronRight;
                      return (
                        <div
                          key={idx}
                          className={`p-3 rounded-2xl space-y-2 border transition-all ${
                            isCardVisible
                              ? 'bg-white border-neutral-200/80 shadow-2xs'
                              : 'bg-white/60 border-dashed border-neutral-300 opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <div className="w-7 h-7 rounded-lg bg-[#F5F5F7] flex items-center justify-center shrink-0">
                                {renderCategoryIcon(feat.icon, 'w-4 h-4 text-[#111114]')}
                              </div>
                              <span className="text-[11px] font-bold text-neutral-600">
                                {isAr ? `كارت ${idx + 1}` : `Card ${idx + 1}`}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  handleMoveFeature(idx, (idx - 1) as 0 | 1 | 2)
                                }
                                title={isAr ? 'تحريك لليمين' : 'Move earlier'}
                                aria-label={isAr ? 'تحريك قبل' : 'Move earlier'}
                                className="w-6 h-6 rounded-lg bg-[#F5F5F7] hover:bg-neutral-200 disabled:opacity-30 flex items-center justify-center text-neutral-700 cursor-pointer disabled:cursor-default"
                              >
                                <PrevOrderIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === 2}
                                onClick={() =>
                                  handleMoveFeature(idx, (idx + 1) as 0 | 1 | 2)
                                }
                                title={isAr ? 'تحريك لليسار' : 'Move later'}
                                aria-label={isAr ? 'تحريك بعد' : 'Move later'}
                                className="w-6 h-6 rounded-lg bg-[#F5F5F7] hover:bg-neutral-200 disabled:opacity-30 flex items-center justify-center text-neutral-700 cursor-pointer disabled:cursor-default"
                              >
                                <NextOrderIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateFeature(idx, { visible: !isCardVisible })
                                }
                                title={
                                  isCardVisible
                                    ? isAr
                                      ? 'إخفاء هذا الكارت'
                                      : 'Hide card'
                                    : isAr
                                    ? 'إظهار هذا الكارت'
                                    : 'Show card'
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                                  isCardVisible
                                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
                                }`}
                              >
                                {isCardVisible ? (
                                  <Eye className="w-3 h-3" />
                                ) : (
                                  <EyeOff className="w-3 h-3" />
                                )}
                                <span>
                                  {isCardVisible
                                    ? isAr
                                      ? 'ظاهر'
                                      : 'On'
                                    : isAr
                                    ? 'مخفي'
                                    : 'Off'}
                                </span>
                              </button>
                            </div>
                          </div>

                          <select
                            value={feat.icon}
                            onChange={(e) =>
                              handleUpdateFeature(idx, { icon: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl bg-[#F5F5F7] text-xs font-semibold text-[#111114]"
                          >
                            {CATEGORY_ICON_OPTIONS.map((opt) => (
                              <option key={opt.name} value={opt.name}>
                                {isAr ? opt.labelAr : opt.labelEn}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            dir="rtl"
                            maxLength={60}
                            value={feat.labelAr}
                            onChange={(e) =>
                              handleUpdateFeature(idx, { labelAr: e.target.value })
                            }
                            placeholder={isAr ? 'النص بالعربي' : 'Label (AR)'}
                            className="w-full px-2.5 py-1.5 rounded-xl bg-[#F5F5F7] text-xs font-bold text-[#111114]"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            maxLength={60}
                            value={feat.labelEn}
                            onChange={(e) =>
                              handleUpdateFeature(idx, { labelEn: e.target.value })
                            }
                            placeholder="Label (EN)"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-[#F5F5F7] text-xs text-[#111114]"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Optional Collapsible Advanced Category Header Settings */}
              <div className="border border-neutral-200 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvancedHeader((v) => !v)}
                  className="w-full px-4 py-3 bg-[#F5F5F7]/70 flex items-center justify-between text-xs font-bold text-[#111114] cursor-pointer"
                >
                  <span>
                    {isAr
                      ? 'إعدادات خلفية صفحة القسم الداخلية (اختياري)'
                      : 'Department Page Header Styling (Optional)'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      showAdvancedHeader ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showAdvancedHeader && (
                  <div className="p-4 space-y-4 bg-white">
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-neutral-600 block">
                        {isAr ? 'نمط تصميم الهيدر والبطاقة' : 'Design Layout Variant'}
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'layout_1', ar: 'بطاقة عصرية', en: 'Classic Card' },
                            { id: 'layout_2', ar: 'بانر تحريري', en: 'Editorial Split' },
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
                        {isAr ? 'نوع خلفية صفحة القسم' : 'Background Mode'}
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
                              backgroundPreset === p.id
                                ? 'border-[#DF1B33]'
                                : 'border-neutral-100'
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
                          className="w-full accent-[#DF1B33]"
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
                          className="w-full accent-[#DF1B33]"
                        />
                      </div>
                    </div>

                    {/* Small Dept Page Banner Preview */}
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
                            filter:
                              backgroundBlur > 0 ? `blur(${backgroundBlur}px)` : undefined,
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
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={savingDesign || uploadingBanner}
                  onClick={() => void handleSaveCategoryDesign()}
                  className="px-6 py-3 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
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

            {/* Live Hero Preview Column */}
            <div className="xl:col-span-5 space-y-2.5 sticky top-20">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#111114] inline-flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#DF1B33]" />
                  <span>
                    {isAr ? 'معاينة حية قبل الحفظ' : 'Live Preview Before Saving'}
                  </span>
                </span>

                <div className="inline-flex items-center gap-1 bg-[#F5F5F7] p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      previewDevice === 'mobile'
                        ? 'bg-white text-[#111114] shadow-xs'
                        : 'text-neutral-500 hover:text-[#111114]'
                    }`}
                  >
                    <Smartphone className="w-3 h-3" />
                    <span>{isAr ? 'موبايل' : 'Mobile'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      previewDevice === 'desktop'
                        ? 'bg-white text-[#111114] shadow-xs'
                        : 'text-neutral-500 hover:text-[#111114]'
                    }`}
                  >
                    <Monitor className="w-3 h-3" />
                    <span>{isAr ? 'كمبيوتر' : 'Desktop'}</span>
                  </button>
                </div>
              </div>

              <div
                className={`rounded-3xl bg-[#F9F9FB] p-3 border border-neutral-200/80 space-y-3 transition-all ${
                  previewDevice === 'mobile' ? 'max-w-[340px] mx-auto shadow-sm' : 'w-full'
                }`}
              >
                {/* Preview Banner + 3 Cards */}
                <div>
                  <div
                    className={`relative overflow-hidden rounded-2xl transition-colors ${
                      liveHeroPreview.isDark ? 'text-white' : 'text-[#111114]'
                    }`}
                    style={{ backgroundColor: liveHeroPreview.bgColor }}
                  >
                    <div
                      className={`grid grid-cols-12 items-stretch ${
                        previewDevice === 'desktop' ? 'min-h-[245px]' : 'min-h-[205px]'
                      }`}
                    >
                      <div
                        className={`col-span-7 p-4 flex flex-col justify-center items-start ${
                          hasVisiblePreviewFeatures ? 'pb-10' : 'pb-4'
                        }`}
                      >
                        <span
                          className={`text-[10px] font-semibold mb-1 ${
                            liveHeroPreview.isDark ? 'text-white/75' : 'text-neutral-700'
                          }`}
                        >
                          {isAr ? selectedCat.nameAr : selectedCat.nameEn}
                        </span>
                        <h3
                          className={`font-display font-extrabold leading-tight ${
                            previewDevice === 'desktop' ? 'text-2xl' : 'text-lg'
                          }`}
                        >
                          {isAr ? liveHeroPreview.titleAr : liveHeroPreview.titleEn}
                        </h3>
                        <p
                          className={`mt-1.5 text-[11px] line-clamp-2 ${
                            liveHeroPreview.isDark ? 'text-white/85' : 'text-neutral-700'
                          }`}
                        >
                          {isAr ? liveHeroPreview.subtitleAr : liveHeroPreview.subtitleEn}
                        </p>
                        <span
                          className={`mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-extrabold ${
                            liveHeroPreview.isDark
                              ? 'bg-[#F7D7B5] text-[#111114]'
                              : 'bg-[#111114] text-white'
                          }`}
                        >
                          <span>{isAr ? liveHeroPreview.ctaAr : liveHeroPreview.ctaEn}</span>
                          <ArrowIcon className="w-3 h-3" />
                        </span>
                      </div>
                      <div
                        className={`col-span-5 relative overflow-hidden ${
                          previewDevice === 'desktop' ? 'min-h-[245px]' : 'min-h-[205px]'
                        }`}
                      >
                        <SneakerImage
                          src={liveHeroPreview.bannerImage}
                          alt={isAr ? selectedCat.nameAr : selectedCat.nameEn}
                          className="w-full h-full object-cover object-top"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 start-0 w-7 pointer-events-none"
                          style={{
                            background: isAr
                              ? `linear-gradient(to left, ${liveHeroPreview.bgColor}, transparent)`
                              : `linear-gradient(to right, ${liveHeroPreview.bgColor}, transparent)`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Overlapping Feature Cards */}
                  {hasVisiblePreviewFeatures && (
                    <div
                      className={`relative z-10 -mt-6 px-2 grid gap-2 ${
                        visiblePreviewFeatures.length === 1
                          ? 'grid-cols-1 max-w-[150px] mx-auto'
                          : visiblePreviewFeatures.length === 2
                          ? 'grid-cols-2 max-w-[240px] mx-auto'
                          : 'grid-cols-3'
                      }`}
                    >
                      {visiblePreviewFeatures.map((feat, idx) => (
                        <div
                          key={idx}
                          className="bg-white rounded-2xl px-1.5 py-2.5 shadow-sm border border-neutral-100 flex flex-col items-center text-center gap-1"
                        >
                          {renderCategoryIcon(feat.icon, 'w-4 h-4', {
                            color: selectedCat.accentColor || '#111114',
                          })}
                          <span className="text-[10px] font-bold text-[#111114] leading-tight line-clamp-2">
                            {isAr ? feat.labelAr : feat.labelEn}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live You May Also Like Section with Real Category Products */}
                <div className="pt-1 px-1 space-y-2">
                  <div className="flex items-center justify-between text-[#111114]">
                    <span className="font-display font-bold text-xs">
                      {isAr ? 'ممكن يعجبك كمان' : 'You May Also Like'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-600">
                      <span>{isAr ? 'عرض الكل' : 'View All'}</span>
                      <ArrowIcon className="w-3 h-3" />
                    </span>
                  </div>

                  {previewProducts.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {previewProducts.map((p) => (
                        <div key={p.id} className="space-y-1">
                          <div className="aspect-square rounded-xl bg-white border border-neutral-100 overflow-hidden">
                            <SneakerImage
                              src={p.images[0] || ''}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <p className="text-[10px] font-bold text-[#111114] truncate">
                            {p.name}
                          </p>
                          <p className="text-[10px] font-extrabold text-neutral-700 tabular-nums">
                            {formatPrice(p.price)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Safqa Categories Floating/Header Button Style */}
      {hasPermission('manageWebsiteSettings') && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-base sm:text-lg text-[#111114] flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#DF1B33]" />
                <span>
                  {isAr ? 'تصميم زر «أقسام صفقة» الرئيسي' : 'Safqa Categories Button Design'}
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
              className="px-6 py-2.5 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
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
