import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calendar,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  Layers,
  Link2,
  Maximize2,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
  Ruler,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../../context/StoreContext';
import { useResolvedAssetMedia, useResolvedAssetUrl } from '../../hooks/useResolvedAssetUrl';
import {
  deleteBannerAdmin,
  deleteDemoBannersAdmin,
  formatFirestoreRealError,
  reorderBannersAdmin,
  saveBannerAdmin,
  seedDemoBannersAdmin,
  updateStoreConfigAdmin,
  uploadBannerImage,
  uploadBannerPosterImage,
  uploadFullBannerImage,
  uploadMobileBannerImage,
} from '../../services/firestoreService';
import {
  Banner,
  BannerDestinationType,
  BannerHeightMode,
  BannerImageFit,
  BannerType,
} from '../../types/store';
import {
  BANNER_MEDIA_ACCEPT,
  RECOMMENDED_BANNER_SIZE_LABEL_AR,
  RECOMMENDED_BANNER_SIZE_LABEL_EN,
  RECOMMENDED_FULL_BANNER_SIZE_LABEL_AR,
  RECOMMENDED_FULL_BANNER_SIZE_LABEL_EN,
  RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_AR,
  RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_EN,
  useBannerCutoutUrl,
  validateBannerMediaFile,
} from '../../utils/bannerImage';
import { BannerMedia } from '../BannerMedia';
import { OfferBannerCarousel } from '../OfferBannerCarousel';

interface BannerDraft {
  id: string;
  categoryId: string;
  bannerType: BannerType;
  imageUrl: string;
  fullImageUrl: string;
  mobileImageUrl: string;
  posterImageUrl: string;
  bannerHeight: BannerHeightMode;
  imageFit: BannerImageFit;
  imageScale: number;
  imagePosX: number;
  imagePosY: number;
  showText: boolean;
  showCta: boolean;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  ctaAr: string;
  ctaEn: string;
  bgColor: string;
  textColor: string;
  destinationType: BannerDestinationType;
  destinationValue: string;
  startDate: string;
  endDate: string;
  sortOrder: number;
  active: boolean;
  isDemo: boolean;
}

const IDENTITY_PALETTES: Array<{
  id: string;
  labelAr: string;
  labelEn: string;
  bgColor: string;
  textColor: string;
}> = [
  {
    id: 'safqah-yellow',
    labelAr: 'أصفر صفقة + أسود',
    labelEn: 'Safqah Yellow + Black',
    bgColor: '#FEB401',
    textColor: '#121211',
  },
  {
    id: 'safqah-black',
    labelAr: 'أسود + أبيض',
    labelEn: 'Black + White',
    bgColor: '#121211',
    textColor: '#FFFFFF',
  },
  {
    id: 'safqah-white',
    labelAr: 'أبيض + أسود',
    labelEn: 'White + Black',
    bgColor: '#FFFFFF',
    textColor: '#121211',
  },
];

function createEmptyBannerDraft(nextSortOrder: number): BannerDraft {
  return {
    id: '',
    categoryId: 'all',
    bannerType: 'designed',
    imageUrl: '/src/assets/images/banner_fashion_shopper_1796824762631.webp',
    fullImageUrl: '',
    mobileImageUrl: '',
    posterImageUrl: '',
    bannerHeight: 'medium',
    imageFit: 'contain',
    imageScale: 100,
    imagePosX: 50,
    imagePosY: 50,
    showText: true,
    showCta: true,
    badgeAr: 'عرض محدود',
    badgeEn: 'Limited Offer',
    titleAr: '',
    titleEn: '',
    subtitleAr: '',
    subtitleEn: '',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Shop Now',
    bgColor: '#FEB401',
    textColor: '#121211',
    destinationType: 'category',
    destinationValue: 'all',
    startDate: '',
    endDate: '',
    sortOrder: nextSortOrder,
    active: true,
    isDemo: false,
  };
}

const BannerRowThumbnail: React.FC<{
  imageUrl: string;
  posterUrl?: string;
  title: string;
  bannerType?: BannerType;
  onImageLoaded?: (dims: { width: number; height: number } | null) => void;
}> = ({ imageUrl, posterUrl, title, bannerType = 'designed', onImageLoaded }) => {
  const isFullImage = bannerType === 'full_image';
  const rawMedia = useResolvedAssetMedia(imageUrl || undefined);
  const skipCutout = isFullImage || rawMedia.isVideo || rawMedia.isGif;
  const resolvedCutout = useBannerCutoutUrl(skipCutout ? undefined : imageUrl);
  const activeSrc = skipCutout ? imageUrl : resolvedCutout || imageUrl;

  const containerClass = isFullImage
    ? 'relative w-24 h-12 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] overflow-hidden shrink-0 flex items-center justify-center'
    : 'relative w-14 h-14 rounded-2xl bg-[var(--bg-secondary)] p-1 shrink-0 flex items-center justify-center overflow-hidden';

  if (!rawMedia.url) {
    return (
      <div className={`${containerClass} text-[var(--text-muted)]`}>
        <ImagePlus className="w-5 h-5" />
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <BannerMedia
        src={activeSrc}
        posterSrc={posterUrl || undefined}
        alt={title}
        onMediaDimensions={onImageLoaded}
        onMediaError={() => onImageLoaded?.(null)}
        className={`w-full h-full ${isFullImage || rawMedia.isVideo ? 'object-cover' : 'object-contain'}`}
      />
      {(rawMedia.isVideo || rawMedia.isGif) && (
        <span
          dir="ltr"
          className="absolute bottom-0.5 end-0.5 px-1 py-[1px] rounded bg-[#121211]/85 text-[#FEB401] text-[8px] font-extrabold leading-none pointer-events-none"
        >
          {rawMedia.isVideo ? 'MP4' : 'GIF'}
        </span>
      )}
    </div>
  );
};

const MobilePortraitPreviewThumb: React.FC<{
  url: string;
  posterUrl?: string;
  alt: string;
  onLoaded?: (dims: { width: number; height: number } | null) => void;
}> = ({ url, posterUrl, alt, onLoaded }) => {
  const media = useResolvedAssetMedia(url || undefined);
  if (!media.url) {
    return <Smartphone className="w-5 h-5 text-[var(--text-muted)] opacity-50" />;
  }
  return (
    <>
      <BannerMedia
        src={url}
        posterSrc={posterUrl || undefined}
        alt={alt}
        onMediaDimensions={onLoaded}
        onMediaError={() => onLoaded?.(null)}
        className="w-full h-full object-cover"
      />
      {(media.isVideo || media.isGif) && (
        <span
          dir="ltr"
          className="absolute bottom-1 end-1 px-1 py-[1px] rounded bg-[#121211]/85 text-[#FEB401] text-[8px] font-extrabold leading-none pointer-events-none"
        >
          {media.isVideo ? 'MP4' : 'GIF'}
        </span>
      )}
    </>
  );
};

const MediaTypeBadges: React.FC<{ banner: Banner }> = ({ banner }) => {
  const mainUrl =
    banner.bannerType === 'full_image' ? banner.fullImageUrl || banner.imageUrl : banner.imageUrl;
  const mainMedia = useResolvedAssetMedia(mainUrl || undefined);
  const mobileMedia = useResolvedAssetMedia(banner.mobileImageUrl || undefined);
  const hasVideo = mainMedia.isVideo || mobileMedia.isVideo;
  const hasGif = mainMedia.isGif || mobileMedia.isGif;
  if (!hasVideo && !hasGif) return null;
  return (
    <>
      {hasVideo && (
        <span
          dir="ltr"
          className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-extrabold inline-flex items-center gap-0.5"
        >
          <Film className="w-2.5 h-2.5" />
          MP4
        </span>
      )}
      {hasGif && (
        <span
          dir="ltr"
          className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-extrabold"
        >
          GIF
        </span>
      )}
    </>
  );
};

const PosterPreviewThumb: React.FC<{ url: string; alt: string }> = ({ url, alt }) => {
  const resolved = useResolvedAssetUrl(url || undefined);
  if (!resolved) {
    return <ImagePlus className="w-4 h-4 text-[var(--text-muted)] opacity-50" />;
  }
  return <img src={resolved} alt={alt} className="w-full h-full object-cover" />;
};

export const AdminBannersTab: React.FC = () => {
  const {
    banners,
    categories,
    allProducts,
    offers,
    storeConfig,
    isRtl,
    refreshBanners,
    refreshCatalog,
    showToast,
  } = useStore();

  const isAr = isRtl;
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  // Carousel global settings
  const [carouselLimit, setCarouselLimit] = useState<number>(
    storeConfig.bannerCarouselLimit ?? 5
  );
  const [autoSlideSeconds, setAutoSlideSeconds] = useState<number>(
    storeConfig.bannerAutoSlideSeconds ?? 5
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Filter & editor state
  const [viewMode, setViewMode] = useState<'list' | 'editor'>('list');
  const [filterCategory, setFilterCategory] = useState<string>('ALL_FILTER');
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BannerDraft>(() =>
    createEmptyBannerDraft(banners.length + 1)
  );
  const [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>('mobile');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingMobileImage, setUploadingMobileImage] = useState(false);
  const [mobileUploadProgress, setMobileUploadProgress] = useState(0);
  const [mobileImageNotice, setMobileImageNotice] = useState<string>('');
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [posterUploadProgress, setPosterUploadProgress] = useState(0);
  const [firestoreFallbackWarning, setFirestoreFallbackWarning] = useState(false);
  const [mobileImageDims, setMobileImageDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [cropNotice, setCropNotice] = useState<string>('');
  const [actualImageDims, setActualImageDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);

  const mainMediaInfo = useResolvedAssetMedia(
    draft.bannerType === 'full_image' ? draft.fullImageUrl || undefined : draft.imageUrl || undefined
  );
  const mobileMediaInfo = useResolvedAssetMedia(draft.mobileImageUrl || undefined);
  const hasAnyVideoMedia = mainMediaInfo.isVideo || mobileMediaInfo.isVideo;

  useHistoryOverlay('admin-banner-editor', viewMode === 'editor', () => {
    setViewMode('list');
  });

  // Demo & Delete confirmation modals
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [confirmDeleteDemo, setConfirmDeleteDemo] = useState(false);
  const [deletingDemo, setDeletingDemo] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null);
  const [deletingOne, setDeletingOne] = useState(false);
  const [reordering, setReordering] = useState(false);

  const sortedBanners = useMemo(
    () => [...banners].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)),
    [banners]
  );

  const filteredBanners = useMemo(() => {
    if (filterCategory === 'ALL_FILTER') return sortedBanners;
    return sortedBanners.filter((b) => b.categoryId === filterCategory);
  }, [filterCategory, sortedBanners]);

  const demoBannersCount = useMemo(
    () => banners.filter((b) => Boolean(b.isDemo)).length,
    [banners]
  );

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, isAr ? c.nameAr : c.nameEn));
    return map;
  }, [categories, isAr]);

  const livePreviewBanner: Banner = useMemo(
    () => ({
      id: editingBannerId || 'live-preview-banner',
      categoryId: draft.categoryId || 'all',
      bannerType: draft.bannerType,
      imageUrl: draft.imageUrl || '/src/assets/images/banner_fashion_shopper_1796824762631.webp',
      fullImageUrl: draft.fullImageUrl || '',
      mobileImageUrl: draft.mobileImageUrl || '',
      posterImageUrl: draft.posterImageUrl || '',
      bannerHeight: draft.bannerHeight,
      imageFit: draft.imageFit,
      imageScale: draft.imageScale,
      imagePosX: draft.imagePosX,
      imagePosY: draft.imagePosY,
      showText: draft.showText,
      showCta: draft.showCta,
      badgeAr: draft.badgeAr,
      badgeEn: draft.badgeEn,
      titleAr: draft.showText
        ? draft.titleAr || (isAr ? 'عنوان العرض يظهر هنا' : 'Offer Title Appears Here')
        : draft.titleAr,
      titleEn: draft.showText ? draft.titleEn || 'Offer Title Appears Here' : draft.titleEn,
      subtitleAr: draft.showText
        ? draft.subtitleAr ||
          (isAr
            ? 'وصف مختصر وجذاب يظهر تحت العنوان الرئيسي'
            : 'Short catchy offer description appears below headline')
        : draft.subtitleAr,
      subtitleEn: draft.showText
        ? draft.subtitleEn || 'Short catchy offer description appears below headline'
        : draft.subtitleEn,
      ctaAr: draft.ctaAr || 'تسوق الآن',
      ctaEn: draft.ctaEn || 'Shop Now',
      bgColor: draft.bgColor || '#FEB401',
      textColor:
        draft.textColor || (draft.bannerType === 'full_image' ? '#FFFFFF' : '#121211'),
      destinationType: draft.destinationType,
      destinationValue: draft.destinationValue || 'all',
      startDate: draft.startDate,
      endDate: draft.endDate,
      sortOrder: draft.sortOrder,
      active: true,
      isDemo: draft.isDemo,
    }),
    [draft, editingBannerId, isAr]
  );

  const handleSaveCarouselSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeLimit = Math.min(20, Math.max(1, Math.floor(Number(carouselLimit) || 5)));
    const safeSpeed = Math.min(30, Math.max(2, Math.floor(Number(autoSlideSeconds) || 5)));
    setSavingSettings(true);
    try {
      await updateStoreConfigAdmin({
        ...storeConfig,
        bannerCarouselLimit: safeLimit,
        bannerAutoSlideSeconds: safeSpeed,
      });
      await refreshCatalog();
      setCarouselLimit(safeLimit);
      setAutoSlideSeconds(safeSpeed);
      showToast(
        isAr
          ? `تم حفظ إعدادات الكاروسيل (${safeLimit} بانرات · كل ${safeSpeed} ثواني).`
          : `Carousel settings saved (${safeLimit} banners · every ${safeSpeed}s).`,
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل حفظ إعدادات الكاروسيل: ' : 'Failed to save carousel settings: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUploadImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = await validateBannerMediaFile(file, isAr);
    if (!validation.ok) {
      showToast(validation.message, 'error');
      return;
    }

    setUploadingImage(true);
    setUploadProgress(5);
    setCropNotice('');
    try {
      const res = await uploadBannerImage(file, (pct) => setUploadProgress(pct));
      setDraft((prev) => ({ ...prev, imageUrl: res.url }));
      setActualImageDims(null);
      if (res.storedIn === 'firestore' && (res.mediaKind === 'video' || res.mediaKind === 'animated_image')) {
        setFirestoreFallbackWarning(true);
      }
      if (res.preservedOriginal) {
        setCropNotice(
          res.mediaKind === 'video'
            ? isAr
              ? 'تم رفع فيديو MP4 بدون أي ضغط أو تعديل للحفاظ على الجودة.'
              : 'MP4 video uploaded untouched (no resizing or compression).'
            : res.mediaKind === 'animated_image'
            ? isAr
              ? 'تم رفع الملف المتحرك بدون ضغط أو تعديل للحفاظ على الحركة.'
              : 'Animated file uploaded untouched (no canvas resizing or compression).'
            : isAr
            ? 'تم رفع الصورة الأصلية بنجاح.'
            : 'Original image uploaded successfully.'
        );
      } else {
        setCropNotice(
          isAr
            ? `${res.wasCropped ? 'تم القص التلقائي 1:1 وضغط الصورة' : 'تم ضغط الصورة'} (${res.width}×${res.height} بكسل).`
            : `${res.wasCropped ? 'Auto-cropped 1:1 & compressed' : 'Compressed'} (${res.width}×${res.height} px).`
        );
      }
      showToast(
        res.preservedOriginal
          ? isAr
            ? 'تم رفع ملف البانر بنجاح مع الحفاظ على الحركة الأصلية.'
            : 'Banner media uploaded with original animation preserved.'
          : isAr
          ? `تم رفع صورة البانر بنجاح (${res.width}×${res.height}).`
          : `Banner image uploaded (${res.width}×${res.height}).`,
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل رفع ملف البانر: ' : 'Banner media upload failed: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadFullImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = await validateBannerMediaFile(file, isAr);
    if (!validation.ok) {
      showToast(validation.message, 'error');
      return;
    }

    setUploadingImage(true);
    setUploadProgress(5);
    setCropNotice('');
    try {
      const res = await uploadFullBannerImage(file, (pct) => setUploadProgress(pct));
      setDraft((prev) => ({ ...prev, fullImageUrl: res.url }));
      setActualImageDims(null);
      if (res.storedIn === 'firestore' && (res.mediaKind === 'video' || res.mediaKind === 'animated_image')) {
        setFirestoreFallbackWarning(true);
      }
      if (res.preservedOriginal) {
        setCropNotice(
          res.mediaKind === 'video'
            ? isAr
              ? 'تم رفع فيديو MP4 بدون أي ضغط أو تعديل للحفاظ على الجودة.'
              : 'MP4 video uploaded untouched (no resizing or compression).'
            : res.mediaKind === 'animated_image'
            ? isAr
              ? 'تم رفع الملف المتحرك بدون ضغط أو تعديل للحفاظ على الحركة.'
              : 'Animated file uploaded untouched (no canvas resizing or compression).'
            : isAr
            ? 'تم رفع الصورة الأصلية بنجاح.'
            : 'Original image uploaded successfully.'
        );
      } else {
        setCropNotice(
          isAr
            ? `تم تجهيز وضغط صورة البانر الكاملة (${res.width}×${res.height} بكسل).`
            : `Full banner image compressed (${res.width}×${res.height} px).`
        );
      }
      showToast(
        res.preservedOriginal
          ? isAr
            ? 'تم رفع ملف البانر بنجاح مع الحفاظ على الحركة الأصلية.'
            : 'Full banner media uploaded with original animation preserved.'
          : isAr
          ? `تم رفع صورة البانر الكاملة بنجاح (${res.width}×${res.height}).`
          : `Full banner image uploaded (${res.width}×${res.height}).`,
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل رفع ملف البانر: ' : 'Full banner media upload failed: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadMobileImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = await validateBannerMediaFile(file, isAr);
    if (!validation.ok) {
      showToast(validation.message, 'error');
      return;
    }

    setUploadingMobileImage(true);
    setMobileUploadProgress(5);
    setMobileImageNotice('');
    try {
      const res = await uploadMobileBannerImage(file, (pct) => setMobileUploadProgress(pct));
      setDraft((prev) => ({ ...prev, mobileImageUrl: res.url }));
      setMobileImageDims(null);
      if (res.storedIn === 'firestore' && (res.mediaKind === 'video' || res.mediaKind === 'animated_image')) {
        setFirestoreFallbackWarning(true);
      }
      if (res.preservedOriginal) {
        setMobileImageNotice(
          res.mediaKind === 'video'
            ? isAr
              ? 'تم رفع فيديو الموبايل MP4 بدون أي ضغط أو تعديل.'
              : 'Mobile MP4 video uploaded untouched (no resizing or compression).'
            : res.mediaKind === 'animated_image'
            ? isAr
              ? 'تم رفع الصورة المتحركة للموبايل بدون ضغط للحفاظ على الحركة.'
              : 'Mobile animated image uploaded untouched to preserve animation.'
            : isAr
            ? 'تم رفع صورة الموبايل الأصلية بنجاح.'
            : 'Mobile portrait image uploaded.'
        );
      } else {
        setMobileImageNotice(
          isAr
            ? `تم تجهيز الصورة الطولية للموبايل (${res.width}×${res.height} بكسل).`
            : `Mobile portrait image uploaded (${res.width}×${res.height} px).`
        );
      }
      showToast(
        res.preservedOriginal
          ? isAr
            ? 'تم رفع ملف الموبايل بنجاح مع الحفاظ على الحركة الأصلية.'
            : 'Mobile media uploaded with original animation preserved.'
          : isAr
          ? `تم رفع صورة الموبايل الطولية بنجاح (${res.width}×${res.height}).`
          : `Mobile portrait image uploaded (${res.width}×${res.height}).`,
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل رفع ملف الموبايل: ' : 'Mobile media upload failed: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setUploadingMobileImage(false);
    }
  };

  const handleUploadPosterImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast(
        isAr
          ? 'صورة الغلاف (Poster) يجب أن تكون صورة (JPG, PNG, WebP).'
          : 'Poster must be an image (JPG, PNG, WebP).',
        'error'
      );
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showToast(
        isAr
          ? 'حجم صورة الغلاف يجب ألا يتجاوز 3 MB.'
          : 'Poster image must be 3 MB or smaller.',
        'error'
      );
      return;
    }

    setUploadingPoster(true);
    setPosterUploadProgress(5);
    try {
      const res = await uploadBannerPosterImage(file, (pct) => setPosterUploadProgress(pct));
      setDraft((prev) => ({ ...prev, posterImageUrl: res.url }));
      showToast(
        isAr ? 'تم رفع صورة الغلاف (Poster) بنجاح.' : 'Video poster image uploaded.',
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل رفع صورة الغلاف: ' : 'Poster upload failed: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleBannerTypeChange = (nextType: BannerType) => {
    setCropNotice('');
    setActualImageDims(null);
    setDraft((prev) => {
      let nextTextColor = prev.textColor;
      if (
        nextType === 'full_image' &&
        !editingBannerId &&
        prev.textColor.toUpperCase() === '#121211'
      ) {
        nextTextColor = '#FFFFFF';
      }
      const nextFit: BannerImageFit =
        nextType === 'full_image'
          ? prev.bannerType === 'designed' && prev.imageFit === 'contain'
            ? 'cover'
            : prev.imageFit
          : prev.bannerType === 'full_image' && prev.imageFit === 'cover'
          ? 'contain'
          : prev.imageFit;
      const nextHeight: BannerHeightMode =
        nextType === 'designed' && prev.bannerHeight === 'auto'
          ? 'medium'
          : prev.bannerHeight;
      return {
        ...prev,
        bannerType: nextType,
        bannerHeight: nextHeight,
        imageFit: nextFit,
        textColor: nextTextColor,
      };
    });
  };

  const handleResetImageSizing = () => {
    setDraft((prev) => ({
      ...prev,
      bannerHeight: 'medium',
      imageFit: prev.bannerType === 'full_image' ? 'cover' : 'contain',
      imageScale: 100,
      imagePosX: 50,
      imagePosY: 50,
    }));
  };

  const handleStartNewBanner = () => {
    setEditingBannerId(null);
    setCropNotice('');
    setActualImageDims(null);
    setMobileImageNotice('');
    setMobileImageDims(null);
    setFirestoreFallbackWarning(false);
    setDraft(createEmptyBannerDraft(sortedBanners.length + 1));
    setViewMode('editor');
    window.scrollTo(0, 0);
  };

  const handleEditBanner = (b: Banner) => {
    setEditingBannerId(b.id);
    setCropNotice('');
    setActualImageDims(null);
    setMobileImageNotice('');
    setMobileImageDims(null);
    setFirestoreFallbackWarning(false);
    const resolvedType: BannerType = b.bannerType === 'full_image' ? 'full_image' : 'designed';
    setDraft({
      id: b.id,
      categoryId: b.categoryId || 'all',
      bannerType: resolvedType,
      imageUrl: b.imageUrl || '',
      fullImageUrl: b.fullImageUrl || '',
      mobileImageUrl: b.mobileImageUrl || '',
      posterImageUrl: b.posterImageUrl || '',
      bannerHeight: b.bannerHeight || 'medium',
      imageFit: b.imageFit || (resolvedType === 'full_image' ? 'cover' : 'contain'),
      imageScale:
        typeof b.imageScale === 'number' && Number.isFinite(b.imageScale) ? b.imageScale : 100,
      imagePosX: typeof b.imagePosX === 'number' && Number.isFinite(b.imagePosX) ? b.imagePosX : 50,
      imagePosY: typeof b.imagePosY === 'number' && Number.isFinite(b.imagePosY) ? b.imagePosY : 50,
      showText: b.showText !== false,
      showCta: b.showCta !== false,
      badgeAr: b.badgeAr || '',
      badgeEn: b.badgeEn || '',
      titleAr: b.titleAr || '',
      titleEn: b.titleEn || '',
      subtitleAr: b.subtitleAr || '',
      subtitleEn: b.subtitleEn || '',
      ctaAr: b.ctaAr || 'تسوق الآن',
      ctaEn: b.ctaEn || 'Shop Now',
      bgColor: b.bgColor || '#FEB401',
      textColor: b.textColor || '#121211',
      destinationType: b.destinationType || 'category',
      destinationValue: b.destinationValue || 'all',
      startDate: b.startDate || '',
      endDate: b.endDate || '',
      sortOrder: b.sortOrder ?? 1,
      active: b.active !== false,
      isDemo: Boolean(b.isDemo),
    });
    setViewMode('editor');
    window.scrollTo(0, 0);
  };

  const handleBackToList = () => {
    setEditingBannerId(null);
    setCropNotice('');
    setActualImageDims(null);
    setMobileImageNotice('');
    setMobileImageDims(null);
    setFirestoreFallbackWarning(false);
    setDraft(createEmptyBannerDraft(sortedBanners.length + 1));
    setViewMode('list');
    window.scrollTo(0, 0);
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.bannerType === 'full_image') {
      if (!draft.fullImageUrl.trim()) {
        showToast(
          isAr
            ? 'يرجى رفع صورة البانر الكاملة أو إدخال رابط صورة صالح.'
            : 'Please upload a full banner image or provide an image URL.',
          'error'
        );
        return;
      }
    } else if (!draft.imageUrl.trim()) {
      showToast(
        isAr
          ? 'يرجى رفع صورة للبانر أو إدخال رابط صورة صالح.'
          : 'Please upload a banner image or provide an image URL.',
        'error'
      );
      return;
    }

    if (draft.showText && !draft.titleAr.trim() && !draft.titleEn.trim()) {
      showToast(
        isAr ? 'يرجى كتابة عنوان البانر أولاً.' : 'Please enter the banner title first.',
        'error'
      );
      return;
    }
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      showToast(
        isAr
          ? 'تاريخ النهاية لا يمكن أن يكون قبل تاريخ البداية.'
          : 'End date cannot be earlier than start date.',
        'error'
      );
      return;
    }
    if (draft.destinationType === 'url') {
      const val = draft.destinationValue.trim();
      const isValidRelative = val.startsWith('/') && !val.startsWith('//');
      if (!val || (!val.startsWith('https://') && !val.startsWith('http://') && !isValidRelative)) {
        showToast(
          isAr
            ? 'الرابط الخارجي يجب أن يبدأ بـ https:// أو http:// أو /.'
            : 'Destination URL must start with https://, http://, or /.',
          'error'
        );
        return;
      }
    }

    const isNew = !editingBannerId;
    const targetId = editingBannerId || `banner-${Date.now()}`;
    setSavingBanner(true);
    try {
      await saveBannerAdmin(
        {
          id: targetId,
          categoryId: draft.categoryId || 'all',
          bannerType: draft.bannerType,
          imageUrl: draft.imageUrl.trim(),
          fullImageUrl: draft.fullImageUrl.trim(),
          mobileImageUrl: draft.mobileImageUrl.trim(),
          posterImageUrl: draft.posterImageUrl.trim(),
          bannerHeight: draft.bannerHeight,
          imageFit: draft.imageFit,
          imageScale: draft.imageScale,
          imagePosX: draft.imagePosX,
          imagePosY: draft.imagePosY,
          showText: draft.showText,
          showCta: draft.showCta,
          badgeAr: draft.badgeAr.trim(),
          badgeEn: draft.badgeEn.trim(),
          titleAr: draft.titleAr.trim() || draft.titleEn.trim(),
          titleEn: draft.titleEn.trim() || draft.titleAr.trim(),
          subtitleAr: draft.subtitleAr.trim(),
          subtitleEn: draft.subtitleEn.trim(),
          ctaAr: draft.showCta ? draft.ctaAr.trim() || 'تسوق الآن' : draft.ctaAr.trim(),
          ctaEn: draft.showCta ? draft.ctaEn.trim() || 'Shop Now' : draft.ctaEn.trim(),
          bgColor: draft.bgColor || '#FEB401',
          textColor:
            draft.textColor || (draft.bannerType === 'full_image' ? '#FFFFFF' : '#121211'),
          destinationType: draft.destinationType,
          destinationValue:
            draft.destinationValue.trim() ||
            (draft.destinationType === 'category' ? draft.categoryId || 'all' : 'all'),
          startDate: draft.startDate.trim(),
          endDate: draft.endDate.trim(),
          sortOrder: Math.min(10000, Math.max(0, Math.floor(Number(draft.sortOrder) || 1))),
          active: draft.active,
          isDemo: draft.isDemo,
        },
        isNew
      );
      try {
        localStorage.removeItem('safqa_demo_banners_cleared_v1');
      } catch {
        // ignore
      }
      await refreshBanners();
      showToast(
        isAr
          ? isNew
            ? 'تم حفظ وإضافة البانر الجديد بنجاح.'
            : 'تم حفظ تعديلات البانر بنجاح.'
          : isNew
          ? 'New banner created successfully.'
          : 'Banner updated successfully.',
        'success'
      );
      setEditingBannerId(null);
      setDraft(createEmptyBannerDraft(sortedBanners.length + (isNew ? 2 : 1)));
      setViewMode('list');
      window.scrollTo(0, 0);
    } catch (err) {
      showToast(
        `${isAr ? 'فشل حفظ البانر: ' : 'Failed to save banner: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setSavingBanner(false);
    }
  };

  const handleToggleActive = async (b: Banner) => {
    try {
      await saveBannerAdmin({ ...b, active: !b.active }, false);
      await refreshBanners();
      showToast(
        isAr
          ? !b.active
            ? 'تم تفعيل البانر.'
            : 'تم إيقاف البانر.'
          : !b.active
          ? 'Banner activated.'
          : 'Banner paused.',
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'تعذر تغيير حالة البانر: ' : 'Failed to update banner status: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    }
  };

  const handleMoveBanner = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= filteredBanners.length) return;

    const current = filteredBanners[index];
    const swapWith = filteredBanners[targetIdx];
    const orderA = current.sortOrder ?? index + 1;
    const orderB = swapWith.sortOrder ?? targetIdx + 1;
    const finalOrderForCurrent = orderB === orderA ? targetIdx + 1 : orderB;
    const finalOrderForSwap = orderB === orderA ? index + 1 : orderA;

    setReordering(true);
    try {
      await reorderBannersAdmin([
        { id: current.id, sortOrder: finalOrderForCurrent },
        { id: swapWith.id, sortOrder: finalOrderForSwap },
      ]);
      await refreshBanners();
      showToast(
        isAr ? 'تم تحديث ترتيب عرض البانرات.' : 'Banner display order updated.',
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'تعذر إعادة ترتيب البانرات: ' : 'Failed to reorder banners: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setReordering(false);
    }
  };

  const handleConfirmDeleteBanner = async () => {
    if (!deleteTarget) return;
    setDeletingOne(true);
    try {
      await deleteBannerAdmin(deleteTarget.id);
      if (editingBannerId === deleteTarget.id) {
        handleBackToList();
      }
      setDeleteTarget(null);
      await refreshBanners();
      showToast(
        isAr ? 'تم حذف البانر بنجاح.' : 'Banner deleted successfully.',
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل حذف البانر: ' : 'Failed to delete banner: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setDeletingOne(false);
    }
  };

  const handleSeedDemoBanners = async () => {
    setSeedingDemo(true);
    try {
      const count = await seedDemoBannersAdmin(categories);
      try {
        localStorage.removeItem('safqa_demo_banners_cleared_v1');
      } catch {
        // ignore
      }
      await refreshBanners();
      showToast(
        isAr
          ? `تمت إضافة ${count} بانر تجريبي (3 بانرات لكل قسم) بنجاح.`
          : `Seeded ${count} demo banners (3 per category) successfully.`,
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل إضافة البانرات التجريبية: ' : 'Failed to seed demo banners: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleDeleteDemoBanners = async () => {
    setDeletingDemo(true);
    try {
      const deletedCount = await deleteDemoBannersAdmin();
      try {
        localStorage.setItem('safqa_demo_banners_cleared_v1', '1');
      } catch {
        // ignore
      }
      setConfirmDeleteDemo(false);
      await refreshBanners();
      showToast(
        isAr
          ? `تم حذف ${deletedCount} بانر تجريبي بنجاح مع الإبقاء على بانراتك الخاصة.`
          : `Deleted ${deletedCount} demo banners while keeping custom banners.`,
        'success'
      );
    } catch (err) {
      showToast(
        `${isAr ? 'فشل حذف البانرات التجريبية: ' : 'Failed to delete demo banners: '}${formatFirestoreRealError(err, isAr)}`,
        'error'
      );
    } finally {
      setDeletingDemo(false);
    }
  };

  const handleDestinationTypeChange = (nextType: BannerDestinationType) => {
    let defaultVal = 'all';
    if (nextType === 'category') {
      defaultVal = draft.categoryId || 'all';
    } else if (nextType === 'product') {
      defaultVal = allProducts[0]?.id || '';
    } else if (nextType === 'offer') {
      defaultVal = offers[0]?.id || '';
    } else if (nextType === 'url') {
      defaultVal = 'https://';
    }
    setDraft((prev) => ({
      ...prev,
      destinationType: nextType,
      destinationValue: defaultVal,
    }));
  };

  return (
    <div className="space-y-6">
      {viewMode === 'list' && (
        <>
          {/* List Header with Add Banner Action */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                {isAr ? `البانرات والعروض المتحركة (${sortedBanners.length})` : `Promotional Banners (${sortedBanners.length})`}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {isAr
                  ? 'اضغط على «تعديل» لفتح صفحة تعديل البانر بالكامل، أو أضف بانراً جديداً.'
                  : 'Tap Edit to open the dedicated banner editor page, or add a new banner.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartNewBanner}
              className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة بانر جديد' : 'Add New Banner'}</span>
            </button>
          </div>
        </>
      )}

      {viewMode === 'editor' && (
        <>
          {/* Dedicated Editor Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-card)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={handleBackToList}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <BackIcon className="w-4 h-4" />
                <span>{isAr ? 'رجوع للقائمة' : 'Back to Banners'}</span>
              </button>
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] truncate">
                  {editingBannerId
                    ? isAr
                      ? 'تعديل البانر'
                      : 'Edit Banner'
                    : isAr
                    ? 'إضافة بانر جديد'
                    : 'Add New Banner'}
                </h2>
              </div>
            </div>
          </div>

          {/* Add / Edit Form + Live Preview Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveBanner}
          className="lg:col-span-7 bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
                {editingBannerId ? (
                  <Edit3 className="w-4 h-4 text-[var(--text-primary)]" />
                ) : (
                  <Plus className="w-4 h-4 text-[var(--text-primary)]" />
                )}
                <span>
                  {editingBannerId
                    ? isAr
                      ? 'تعديل البانر المحدد'
                      : 'Edit Selected Banner'
                    : isAr
                    ? 'إضافة بانر عرض جديد'
                    : 'Add New Offer Banner'}
                </span>
              </h2>
            </div>

            {editingBannerId && (
              <button
                type="button"
                onClick={handleStartNewBanner}
                className="px-3.5 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
              >
                {isAr ? '+ بانر جديد' : '+ New Banner'}
              </button>
            )}
          </div>

          {/* Banner Type Selector («تصميم بالكتابة» vs «صورة بانر كاملة») */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-[var(--text-primary)] block">
              {isAr ? 'نوع البانر' : 'Banner Type'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleBannerTypeChange('designed')}
                className={`p-3.5 rounded-2xl border text-start transition-all cursor-pointer ${
                  draft.bannerType === 'designed'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] shadow-xs'
                    : 'border-[var(--border-color)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                    {isAr ? 'تصميم بالكتابة' : 'Text & Cutout Design'}
                  </span>
                  {draft.bannerType === 'designed' && (
                    <span className="w-5 h-5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-snug">
                  {isAr
                    ? 'لون خلفية + صورة PNG + شارة + عنوان + وصف + زر.'
                    : 'Background color + PNG cutout + badge + headline + CTA.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleBannerTypeChange('full_image')}
                className={`p-3.5 rounded-2xl border text-start transition-all cursor-pointer ${
                  draft.bannerType === 'full_image'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] shadow-xs'
                    : 'border-[var(--border-color)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                    {isAr ? 'صورة بانر كاملة' : 'Full Banner Image'}
                  </span>
                  {draft.bannerType === 'full_image' && (
                    <span className="w-5 h-5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-snug">
                  {isAr
                    ? 'صورة واحدة جاهزة تملأ البانر بالكامل بدون خلفية لونية أو PNG.'
                    : 'Single ready-made wide image filling the entire banner.'}
                </p>
              </button>
            </div>
          </div>

          {/* Show Text Toggle («إظهار الكتابة») */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                {isAr ? 'إظهار الكتابة' : 'Show Text'}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                {draft.showText
                  ? isAr
                    ? 'تظهر الشارة والعنوان والوصف فوق البانر.'
                    : 'Badge, headline, and description appear over the banner.'
                  : isAr
                  ? 'الشارة والعنوان والوصف مخفية تماماً عن البانر.'
                  : 'Badge, headline, and description are hidden from the banner.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.showText}
              aria-label={isAr ? 'إظهار الكتابة' : 'Show Text'}
              onClick={() => setDraft((p) => ({ ...p, showText: !p.showText }))}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                draft.showText ? 'bg-[var(--brand-primary)]' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  draft.showText
                    ? isAr
                      ? '-translate-x-6'
                      : 'translate-x-6'
                    : isAr
                    ? '-translate-x-1'
                    : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Independent Show CTA Button Toggle («إظهار زر تسوق الآن») */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                {isAr ? 'إظهار زر «تسوق الآن»' : 'Show "Shop Now" Button'}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                {draft.showCta
                  ? isAr
                    ? 'يظهر زر «تسوق الآن» على البانر ويمكن تخصيص نصه بشكل مستقل.'
                    : 'Displays the CTA button on the banner independently of the headline text.'
                  : isAr
                  ? 'يختفي الزر ويصبح البانر بالكامل قابلاً للضغط للانتقال إلى الوجهة المحددة.'
                  : 'Hides the CTA button; the whole banner becomes clickable to its link.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.showCta}
              aria-label={isAr ? 'إظهار زر تسوق الآن' : 'Show Shop Now Button'}
              onClick={() => setDraft((p) => ({ ...p, showCta: !p.showCta }))}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                draft.showCta ? 'bg-[var(--brand-primary)]' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  draft.showCta
                    ? isAr
                      ? '-translate-x-6'
                      : 'translate-x-6'
                    : isAr
                    ? '-translate-x-1'
                    : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Image Upload Section (Cutout PNG vs Full Banner Image) */}
          {draft.bannerType === 'designed' ? (
            <div className="rounded-2xl bg-[var(--bg-secondary)] p-4 space-y-3 border border-[var(--border-color)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[var(--text-primary)]">
                    {isAr ? 'صورة البانر الجانبية (بخلفية شفافة)' : 'Banner Cutout Image'}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {isAr ? RECOMMENDED_BANNER_SIZE_LABEL_AR : RECOMMENDED_BANNER_SIZE_LABEL_EN}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span>
                    {uploadingImage
                      ? `${uploadProgress}%`
                      : isAr
                      ? 'رفع من جهازي'
                      : 'Upload Image'}
                  </span>
                  <input
                    type="file"
                    accept={BANNER_MEDIA_ACCEPT}
                    disabled={uploadingImage}
                    onChange={handleUploadImageFile}
                    className="hidden"
                  />
                </label>
              </div>

              {uploadingImage && (
                <div className="w-full h-1.5 bg-[var(--bg-hover)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--brand-primary)] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              {cropNotice && (
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-xl px-3 py-1.5">
                  {cropNotice}
                </p>
              )}

              <div className="flex items-center gap-3">
                <BannerRowThumbnail
                  imageUrl={draft.imageUrl}
                  posterUrl={draft.posterImageUrl}
                  title={draft.titleAr || draft.titleEn}
                  bannerType="designed"
                  onImageLoaded={setActualImageDims}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={draft.imageUrl}
                  onChange={(e) => {
                    setActualImageDims(null);
                    setDraft((p) => ({ ...p, imageUrl: e.target.value }));
                  }}
                  placeholder="https://... or /src/assets/..."
                  className="flex-1 h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>

              {/* Recommended Dimensions Box for Designed Mode */}
              <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-primary)]">
                    <Ruler className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                    <span>
                      {isAr ? 'أنسب مقاسات لصورة البانر:' : 'Best Image Dimensions:'}
                    </span>
                  </span>
                  {actualImageDims && (
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {isAr
                        ? `مقاس الصورة الحالي: ${actualImageDims.width}×${actualImageDims.height} بكسل`
                        : `Current image: ${actualImageDims.width}×${actualImageDims.height} px`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <div className="rounded-lg bg-[var(--bg-secondary)] px-2.5 py-1.5">
                    <strong className="text-[var(--text-primary)]">
                      {isAr ? 'المقاس المثالي (مربع 1:1):' : 'Ideal Size (1:1 Square):'}
                    </strong>{' '}
                    <span dir="ltr" className="font-mono font-bold text-[var(--text-primary)]">
                      800×800 px
                    </span>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-secondary)] px-2.5 py-1.5">
                    <strong className="text-[var(--text-primary)]">
                      {isAr ? 'الحد الأدنى الموصى به:' : 'Minimum Recommended:'}
                    </strong>{' '}
                    <span dir="ltr" className="font-mono font-bold text-[var(--text-primary)]">
                      500×500 px (PNG/WebP)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--bg-secondary)] p-4 space-y-3 border border-[var(--border-color)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[var(--text-primary)]">
                    {isAr ? 'صورة البانر الكاملة' : 'Full Banner Image'}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {isAr
                      ? RECOMMENDED_FULL_BANNER_SIZE_LABEL_AR
                      : RECOMMENDED_FULL_BANNER_SIZE_LABEL_EN}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span>
                    {uploadingImage
                      ? `${uploadProgress}%`
                      : isAr
                      ? 'رفع صورة البانر'
                      : 'Upload Full Banner'}
                  </span>
                  <input
                    type="file"
                    accept={BANNER_MEDIA_ACCEPT}
                    disabled={uploadingImage}
                    onChange={handleUploadFullImageFile}
                    className="hidden"
                  />
                </label>
              </div>

              {uploadingImage && (
                <div className="w-full h-1.5 bg-[var(--bg-hover)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--brand-primary)] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              {cropNotice && (
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-xl px-3 py-1.5">
                  {cropNotice}
                </p>
              )}

              <div className="flex items-center gap-3">
                <BannerRowThumbnail
                  imageUrl={draft.fullImageUrl}
                  posterUrl={draft.posterImageUrl}
                  title={draft.titleAr || draft.titleEn || (isAr ? 'بانر كامل' : 'Full Banner')}
                  bannerType="full_image"
                  onImageLoaded={setActualImageDims}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={draft.fullImageUrl}
                  onChange={(e) => {
                    setActualImageDims(null);
                    setDraft((p) => ({ ...p, fullImageUrl: e.target.value }));
                  }}
                  placeholder="https://... or firestore-asset://..."
                  className="flex-1 h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>

              {/* Recommended Banner Dimensions Guide for Full Banner Mode */}
              <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-primary)]">
                    <Ruler className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                    <span>
                      {isAr ? 'أنسب مقاسات للبانر الكامل:' : 'Best Full Banner Dimensions:'}
                    </span>
                  </span>
                  {actualImageDims && (
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {isAr
                        ? `مقاس الصورة الحالي: ${actualImageDims.width}×${actualImageDims.height} بكسل`
                        : `Current image: ${actualImageDims.width}×${actualImageDims.height} px`}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <div className="rounded-lg bg-[var(--bg-secondary)] px-2.5 py-1.5">
                    <span className="block font-bold text-[var(--text-primary)]">
                      {isAr ? 'المقاس المتوازن (موصى به):' : 'Balanced (Recommended):'}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-[var(--text-primary)]">
                      1200×400 px
                    </span>{' '}
                    <span>(3:1)</span>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-secondary)] px-2.5 py-1.5">
                    <span className="block font-bold text-[var(--text-primary)]">
                      {isAr ? 'كمبيوتر عريض:' : 'Wide Desktop:'}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-[var(--text-primary)]">
                      1400×320 px
                    </span>{' '}
                    <span>(4.4:1)</span>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-secondary)] px-2.5 py-1.5">
                    <span className="block font-bold text-[var(--text-primary)]">
                      {isAr ? 'موبايل مثالي:' : 'Mobile Ideal:'}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-[var(--text-primary)]">
                      900×420 px
                    </span>{' '}
                    <span>(2.1:1)</span>
                  </div>
                </div>

                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {isAr
                    ? '💡 لو الصورة فيها كتابة على الأطراف وتُقص، اختر من الأسفل «كاملة بدون قص» أو ارتفاع «مقاس الصورة الأصلي».'
                    : '💡 Tip: If edge text in your image gets cropped, select "Fit Full (No Crop)" or "Original Image Height" below.'}
                </p>
              </div>
            </div>
          )}

          {/* Optional Mobile Portrait Image (9:14, recommended 1080x1680) */}
          <div className="rounded-2xl bg-[var(--bg-secondary)] p-4 space-y-3 border border-[var(--border-color)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span>
                    {isAr
                      ? 'صورة طولية للموبايل (اختياري)'
                      : 'Mobile Portrait Image (Optional)'}
                  </span>
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {isAr
                    ? RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_AR
                    : RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_EN}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                <span>
                  {uploadingMobileImage
                    ? `${mobileUploadProgress}%`
                    : isAr
                    ? 'رفع صورة طولية'
                    : 'Upload Portrait'}
                </span>
                <input
                  type="file"
                  accept={BANNER_MEDIA_ACCEPT}
                  disabled={uploadingMobileImage}
                  onChange={handleUploadMobileImageFile}
                  className="hidden"
                />
              </label>
            </div>

            {uploadingMobileImage && (
              <div className="w-full h-1.5 bg-[var(--bg-hover)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--brand-primary)] transition-all"
                  style={{ width: `${mobileUploadProgress}%` }}
                />
              </div>
            )}

            {mobileImageNotice && (
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-xl px-3 py-1.5">
                {mobileImageNotice}
              </p>
            )}

            <div className="flex items-start gap-3">
              {/* 9:14 Portrait Thumbnail Preview */}
              <div className="w-16 aspect-[9/14] rounded-[12px] bg-[var(--bg-card)] border border-[var(--border-color)] overflow-hidden shrink-0 flex items-center justify-center relative">
                {draft.mobileImageUrl.trim() ? (
                  <MobilePortraitPreviewThumb
                    url={draft.mobileImageUrl.trim()}
                    posterUrl={draft.posterImageUrl}
                    alt={draft.titleAr || draft.titleEn || (isAr ? 'معاينة الموبايل' : 'Mobile Portrait Preview')}
                    onLoaded={setMobileImageDims}
                  />
                ) : (
                  <Smartphone className="w-5 h-5 text-[var(--text-muted)] opacity-50" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.mobileImageUrl}
                    onChange={(e) => {
                      setMobileImageDims(null);
                      setDraft((p) => ({ ...p, mobileImageUrl: e.target.value }));
                    }}
                    placeholder="https://... or firestore-asset://..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  {draft.mobileImageUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileImageDims(null);
                        setMobileImageNotice('');
                        setDraft((p) => ({ ...p, mobileImageUrl: '' }));
                      }}
                      aria-label={isAr ? 'حذف الصورة الطولية' : 'Remove portrait image'}
                      className="w-10 h-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-red-400 text-[var(--text-muted)] hover:text-red-500 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                  <span>
                    {isAr
                      ? 'المقاس الموصى به: 1080×1680 بكسل (9:14). عند تركه فارغاً تظهر الصورة الأفقية بنسبة أبعادها الأصلية.'
                      : 'Recommended: 1080×1680 px (9:14). If empty, the landscape image is shown in its original ratio.'}
                  </span>
                  {mobileImageDims && (
                    <span className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                      {isAr
                        ? `${mobileImageDims.width}×${mobileImageDims.height} بكسل`
                        : `${mobileImageDims.width}×${mobileImageDims.height} px`}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Animated Media Storage Note + Video Poster Image */}
            <div className="pt-2 border-t border-[var(--border-color)] space-y-2.5">
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                {isAr
                  ? 'الصيغ المدعومة: JPG, PNG, WebP, GIF, WebP متحرك (حد 3 MB) و MP4 قصير (حد 5 MB). للملفات الكبيرة جداً أو لتوفير مساحة وقراءة Firestore، يُفضل لصق رابط مباشر (HTTPS).'
                  : 'Supported: JPG, PNG, WebP, GIF, animated WebP (max 3 MB), and short MP4 (max 5 MB). For large animated/video files, pasting a direct HTTPS URL is recommended to avoid Firestore quota usage.'}
              </p>

              {firestoreFallbackWarning && (
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-xl px-3 py-2 leading-relaxed">
                  {isAr
                    ? 'تم حفظ الملف المتحرك داخل Firestore مؤقتاً لأن قاعدة storage.rules لمسار /banners/ غير مفعّلة بعد. للملفات الكبيرة يُنصح بنشر storage.rules أو لصق رابط HTTPS مباشر.'
                    : 'This animated/video file fell back to Firestore chunked storage because /banners/ is not yet deployed in storage.rules. For large files, deploy storage.rules or paste a direct HTTPS URL.'}
                </p>
              )}

              {(hasAnyVideoMedia || draft.posterImageUrl.trim()) && (
                <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                        <span>
                          {isAr ? 'صورة الغلاف للفيديو (Poster)' : 'MP4 Poster Image'}
                        </span>
                      </p>
                      <p className="text-[10.5px] text-[var(--text-secondary)]">
                        {isAr
                          ? 'تظهر فوراً قبل بدء تشغيل فيديو MP4 (اختياري — يُستخدم أول إطار أو الصورة الثابتة تلقائياً إن تُرك فارغاً).'
                          : 'Shown while the MP4 video loads (optional — falls back to the static banner image if empty).'}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-[11px] font-bold cursor-pointer shrink-0">
                      <Upload className="w-3 h-3 text-[var(--brand-primary)]" />
                      <span>
                        {uploadingPoster
                          ? `${posterUploadProgress}%`
                          : isAr
                          ? 'رفع Poster'
                          : 'Upload Poster'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                        disabled={uploadingPoster}
                        onChange={handleUploadPosterImageFile}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] overflow-hidden shrink-0 flex items-center justify-center">
                      <PosterPreviewThumb
                        url={draft.posterImageUrl.trim()}
                        alt={isAr ? 'غلاف الفيديو' : 'Video poster'}
                      />
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.posterImageUrl}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, posterImageUrl: e.target.value }))
                      }
                      placeholder="https://... or firestore-asset://..."
                      className="flex-1 h-9 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                    />
                    {draft.posterImageUrl.trim() && (
                      <button
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, posterImageUrl: '' }))}
                        aria-label={isAr ? 'حذف صورة الغلاف' : 'Remove poster'}
                        className="w-9 h-9 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-red-400 text-[var(--text-muted)] hover:text-red-500 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Banner & Image Size / Fit / Position Controls */}
          <div className="rounded-2xl bg-[var(--bg-secondary)] p-4 space-y-3.5 border border-[var(--border-color)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Maximize2 className="w-4 h-4 text-[var(--brand-primary)]" />
                <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                  {isAr
                    ? 'التحكم في حجم وموضع الصورة والبانر'
                    : 'Banner & Image Size Controls'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetImageSizing}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] text-[11px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
              </button>
            </div>

            {/* Banner Height Selector */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-[var(--text-primary)] block">
                {isAr ? 'ارتفاع إطار البانر' : 'Banner Frame Height'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'compact', ar: 'مضغوط (صغير)', en: 'Compact' },
                    { id: 'medium', ar: 'متوسط (افتراضي)', en: 'Medium (Default)' },
                    { id: 'tall', ar: 'كبير (عريض)', en: 'Tall' },
                    ...(draft.bannerType === 'full_image'
                      ? [{ id: 'auto', ar: 'مقاس الصورة الأصلي', en: 'Original Ratio' }]
                      : []),
                  ] as Array<{ id: BannerHeightMode; ar: string; en: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, bannerHeight: opt.id }))}
                    className={`px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                      draft.bannerHeight === opt.id
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {isAr ? opt.ar : opt.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Image Fit Selector (shown unless full_image + auto natural ratio) */}
            {!(draft.bannerType === 'full_image' && draft.bannerHeight === 'auto') && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[var(--text-primary)] block">
                  {isAr ? 'طريقة عرض الصورة داخل البانر' : 'Image Fit Inside Banner'}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: 'contain',
                        ar: 'كاملة بدون قص',
                        en: 'Fit Full (No Crop)',
                      },
                      {
                        id: 'cover',
                        ar: 'ملء الإطار',
                        en: 'Fill Frame (Cover)',
                      },
                      {
                        id: 'fill',
                        ar: 'تمديد للمطابقة',
                        en: 'Stretch to Fit',
                      },
                    ] as Array<{ id: BannerImageFit; ar: string; en: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, imageFit: opt.id }))}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                        draft.imageFit === opt.id
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Image Scale (Zoom) & Focal Position */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[var(--text-primary)]">
                    {isAr ? 'حجم / تكبير الصورة' : 'Image Scale / Zoom'}
                  </span>
                  <span dir="ltr" className="font-mono font-extrabold text-[var(--text-primary)]">
                    {draft.imageScale}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={200}
                  step={5}
                  value={draft.imageScale}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, imageScale: Number(e.target.value) || 100 }))
                  }
                  aria-label={isAr ? 'حجم الصورة' : 'Image Scale'}
                  className="w-full accent-[var(--brand-primary)] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                  <span>50%</span>
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, imageScale: 100 }))}
                    className="font-bold text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    100%
                  </button>
                  <span>200%</span>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[var(--text-primary)]">
                    {isAr ? 'الموضع الأفقي' : 'Horizontal Position'}
                  </span>
                  <span dir="ltr" className="font-mono font-extrabold text-[var(--text-primary)]">
                    {draft.imagePosX}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.imagePosX}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, imagePosX: Number(e.target.value) || 0 }))
                  }
                  aria-label={isAr ? 'الموضع الأفقي للصورة' : 'Horizontal Position'}
                  className="w-full accent-[var(--brand-primary)] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                  <span>{isAr ? 'يسار' : 'Left'}</span>
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, imagePosX: 50 }))}
                    className="font-bold text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    {isAr ? 'وسط' : 'Center'}
                  </button>
                  <span>{isAr ? 'يمين' : 'Right'}</span>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[var(--text-primary)]">
                    {isAr ? 'الموضع الرأسي' : 'Vertical Position'}
                  </span>
                  <span dir="ltr" className="font-mono font-extrabold text-[var(--text-primary)]">
                    {draft.imagePosY}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.imagePosY}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, imagePosY: Number(e.target.value) || 0 }))
                  }
                  aria-label={isAr ? 'الموضع الرأسي للصورة' : 'Vertical Position'}
                  className="w-full accent-[var(--brand-primary)] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                  <span>{isAr ? 'أعلى' : 'Top'}</span>
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, imagePosY: 50 }))}
                    className="font-bold text-[var(--text-primary)] hover:underline cursor-pointer"
                  >
                    {isAr ? 'وسط' : 'Center'}
                  </button>
                  <span>{isAr ? 'أسفل' : 'Bottom'}</span>
                </div>
              </div>
            </div>

            {/* Background color around contained/scaled-down full banner image */}
            {draft.bannerType === 'full_image' &&
              (draft.imageFit === 'contain' || draft.imageScale < 100) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-color)]">
                  <span className="text-[11px] font-bold text-[var(--text-primary)]">
                    {isAr ? 'لون خلفية الفراغات حول الصورة:' : 'Backdrop Color Around Image:'}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['#121211', '#FFFFFF', '#FEB401'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, bgColor: hex }))}
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
                          draft.bgColor.toUpperCase() === hex
                            ? 'ring-2 ring-[var(--brand-primary)] border-[var(--text-primary)]'
                            : 'border-[var(--border-strong)]'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={hex}
                      />
                    ))}
                    <input
                      type="color"
                      value={draft.bgColor}
                      onChange={(e) => setDraft((p) => ({ ...p, bgColor: e.target.value }))}
                      aria-label={isAr ? 'لون مخصص للخلفية' : 'Custom backdrop color'}
                      className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent"
                    />
                  </div>
                </div>
              )}
          </div>

          {/* Category Assignment + Sort Order */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'القسم المرتبط بالبانر' : 'Assigned Category'}
              </span>
              <select
                value={draft.categoryId}
                onChange={(e) => setDraft((p) => ({ ...p, categoryId: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all">{isAr ? 'كل الأقسام (عام)' : 'All Categories'}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'ترتيب العرض' : 'Sort Order'}
              </span>
              <input
                type="number"
                min={0}
                max={10000}
                value={draft.sortOrder}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, sortOrder: Number(e.target.value) || 0 }))
                }
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
              />
            </label>
          </div>

          {draft.showText && (
            <>
              {/* Bilingual Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? 'نص الشارة (عربي)' : 'Badge Text (AR)'}
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    value={draft.badgeAr}
                    onChange={(e) => setDraft((p) => ({ ...p, badgeAr: e.target.value }))}
                    placeholder="عرض محدود"
                    className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? 'نص الشارة (إنجليزي)' : 'Badge Text (EN)'}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={60}
                    value={draft.badgeEn}
                    onChange={(e) => setDraft((p) => ({ ...p, badgeEn: e.target.value }))}
                    placeholder="Limited Offer"
                    className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </label>
              </div>

              {/* Bilingual Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? 'العنوان الرئيسي (عربي) *' : 'Headline (AR) *'}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    required={draft.showText}
                    value={draft.titleAr}
                    onChange={(e) => setDraft((p) => ({ ...p, titleAr: e.target.value }))}
                    placeholder={isAr ? 'خصم 25% على أحدث التشكيلة' : 'Arabic headline'}
                    className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? 'العنوان الرئيسي (إنجليزي) *' : 'Headline (EN) *'}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={120}
                    value={draft.titleEn}
                    onChange={(e) => setDraft((p) => ({ ...p, titleEn: e.target.value }))}
                    placeholder="25% Off New Collection"
                    className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </label>
              </div>

              {/* Bilingual Subtitle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? 'سطر الوصف (عربي)' : 'Description Line (AR)'}
                  </span>
                  <input
                    type="text"
                    maxLength={200}
                    value={draft.subtitleAr}
                    onChange={(e) => setDraft((p) => ({ ...p, subtitleAr: e.target.value }))}
                    placeholder={isAr ? 'شحن سريع وعروض حصرية لفترة محدودة' : 'Arabic description'}
                    className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? 'سطر الوصف (إنجليزي)' : 'Description Line (EN)'}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={200}
                    value={draft.subtitleEn}
                    onChange={(e) => setDraft((p) => ({ ...p, subtitleEn: e.target.value }))}
                    placeholder="Fast delivery & limited-time savings"
                    className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </label>
              </div>

            </>
          )}

          {/* Bilingual CTA Text (independent of showText) */}
          {draft.showCta && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? 'نص الزر (عربي)' : 'Button Label (AR)'}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.ctaAr}
                  onChange={(e) => setDraft((p) => ({ ...p, ctaAr: e.target.value }))}
                  placeholder="تسوق الآن"
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? 'نص الزر (إنجليزي)' : 'Button Label (EN)'}
                </span>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={60}
                  value={draft.ctaEn}
                  onChange={(e) => setDraft((p) => ({ ...p, ctaEn: e.target.value }))}
                  placeholder="Shop Now"
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </label>
            </div>
          )}

          {/* Color Controls: Designed Mode (Bg + Text) vs Full Image Mode (Light/Dark Text when showText is ON) */}
          {draft.bannerType === 'designed' ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? 'لون الخلفية ولون النص' : 'Background & Text Colors'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {IDENTITY_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          bgColor: pal.bgColor,
                          textColor: pal.textColor,
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-strong)] text-[11px] font-semibold cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-neutral-300 dark:border-neutral-600"
                        style={{ backgroundColor: pal.bgColor }}
                      />
                      <span>{isAr ? pal.labelAr : pal.labelEn}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex items-center gap-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl px-3 py-2">
                  <input
                    type="color"
                    value={draft.bgColor}
                    onChange={(e) => setDraft((p) => ({ ...p, bgColor: e.target.value }))}
                    className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent"
                    aria-label="Banner background color"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-bold text-[var(--text-secondary)] block">
                      {isAr ? 'لون الخلفية' : 'Background'}
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.bgColor}
                      onChange={(e) => setDraft((p) => ({ ...p, bgColor: e.target.value }))}
                      className="w-full text-xs font-mono font-bold text-[var(--text-primary)] bg-transparent focus:outline-none"
                    />
                  </div>
                </div>

                {draft.showText && (
                  <div className="flex items-center gap-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl px-3 py-2">
                    <input
                      type="color"
                      value={draft.textColor}
                      onChange={(e) => setDraft((p) => ({ ...p, textColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent"
                      aria-label="Banner text color"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-[11px] font-bold text-[var(--text-secondary)] block">
                        {isAr ? 'لون النص' : 'Text Color'}
                      </span>
                      <input
                        type="text"
                        dir="ltr"
                        value={draft.textColor}
                        onChange={(e) => setDraft((p) => ({ ...p, textColor: e.target.value }))}
                        className="w-full text-xs font-mono font-bold text-[var(--text-primary)] bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            draft.showText && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-[var(--text-primary)] block">
                  {isAr ? 'لون الكتابة فوق الصورة' : 'Text Color Over Image'}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, textColor: '#FFFFFF' }))}
                    className={`flex items-center justify-center gap-2 h-11 rounded-2xl border text-xs font-bold cursor-pointer transition-all ${
                      draft.textColor.toUpperCase() === '#FFFFFF' ||
                      draft.textColor.toUpperCase() === '#FFF'
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white border border-neutral-300 shadow-xs" />
                    <span>{isAr ? 'فاتح (أبيض)' : 'Light (White)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, textColor: '#121211' }))}
                    className={`flex items-center justify-center gap-2 h-11 rounded-2xl border text-xs font-bold cursor-pointer transition-all ${
                      draft.textColor.toUpperCase() !== '#FFFFFF' &&
                      draft.textColor.toUpperCase() !== '#FFF'
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-[#121211] border border-white/25 shadow-xs" />
                    <span>{isAr ? 'غامق (أسود)' : 'Dark (Black)'}</span>
                  </button>
                </div>
              </div>
            )
          )}

          {/* Destination Type & Value */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>
                  {draft.showCta
                    ? isAr
                      ? 'وجهة الزر'
                      : 'Button Destination'
                    : isAr
                    ? 'وجهة البانر عند الضغط'
                    : 'Banner Click Destination'}
                </span>
              </span>
              <select
                value={draft.destinationType}
                onChange={(e) =>
                  handleDestinationTypeChange(e.target.value as BannerDestinationType)
                }
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
              >
                <option value="category">{isAr ? 'قسم' : 'Category'}</option>
                <option value="product">{isAr ? 'منتج' : 'Product'}</option>
                <option value="offer">{isAr ? 'عرض' : 'Offer'}</option>
                <option value="url">{isAr ? 'رابط خارجي / داخلي' : 'URL Link'}</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {draft.destinationType === 'category'
                  ? isAr
                    ? 'اختر القسم'
                    : 'Choose Category'
                  : draft.destinationType === 'product'
                  ? isAr
                    ? 'اختر المنتج'
                    : 'Choose Product'
                  : draft.destinationType === 'offer'
                  ? isAr
                    ? 'اختر العرض'
                    : 'Choose Offer'
                  : isAr
                  ? 'أدخل الرابط'
                  : 'Enter URL'}
              </span>

              {draft.destinationType === 'category' && (
                <select
                  value={draft.destinationValue}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, destinationValue: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
                >
                  <option value="all">{isAr ? 'جميع الأقسام' : 'All Categories'}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isAr ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              )}

              {draft.destinationType === 'product' && (
                <select
                  value={draft.destinationValue}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, destinationValue: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
                >
                  {allProducts.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name}
                    </option>
                  ))}
                </select>
              )}

              {draft.destinationType === 'offer' && (
                <select
                  value={draft.destinationValue}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, destinationValue: e.target.value }))
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
                >
                  {offers.map((of) => (
                    <option key={of.id} value={of.id}>
                      {of.title}
                    </option>
                  ))}
                </select>
              )}

              {draft.destinationType === 'url' && (
                <input
                  type="url"
                  dir="ltr"
                  value={draft.destinationValue}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, destinationValue: e.target.value }))
                  }
                  placeholder="https://example.com"
                  className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              )}
            </label>
          </div>

          {/* Schedule Start / End Dates + Active Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>{isAr ? 'تاريخ البداية' : 'Start Date'}</span>
              </span>
              <input
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft((p) => ({ ...p, startDate: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>{isAr ? 'تاريخ النهاية' : 'End Date'}</span>
              </span>
              <input
                type="date"
                value={draft.endDate}
                onChange={(e) => setDraft((p) => ({ ...p, endDate: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2.5 h-10 px-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((p) => ({ ...p, active: e.target.checked }))}
                className="w-4 h-4 accent-[var(--brand-primary)]"
              />
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'تفعيل البانر' : 'Banner Active'}
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleBackToList}
              className="px-5 py-2.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
            >
              {isAr ? 'إلغاء والرجوع' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={savingBanner}
              className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm dark:shadow-none cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>
                {savingBanner
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : editingBannerId
                  ? isAr
                    ? 'حفظ تعديلات البانر'
                    : 'Save Changes'
                  : isAr
                  ? 'حفظ ونشر البانر'
                  : 'Save & Publish Banner'}
              </span>
            </button>
          </div>
        </form>

        {/* Live Preview Panel (Mobile / Desktop Toggle) */}
        <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4 lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-extrabold text-sm sm:text-base text-[var(--text-primary)]">
                {isAr ? 'معاينة حية قبل الحفظ' : 'Live Preview Before Saving'}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isAr
                  ? 'شاهد شكل البانر كما يظهر للعملاء مباشرة.'
                  : 'See how the banner looks for shoppers.'}
              </p>
            </div>

            <div className="inline-flex items-center bg-[var(--bg-secondary)] rounded-full p-1 border border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setPreviewMode('mobile')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-all ${
                  previewMode === 'mobile'
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{isAr ? 'موبايل' : 'Mobile'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('desktop')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-all ${
                  previewMode === 'desktop'
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{isAr ? 'كمبيوتر' : 'Desktop'}</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-3 sm:p-4 overflow-hidden">
            {previewMode === 'mobile' ? (
              <div className="max-w-[360px] mx-auto rounded-[28px] border-[5px] border-[#111114] dark:border-[var(--border-strong)] bg-white dark:bg-[var(--bg-primary)] p-3 shadow-lg">
                <div className="w-16 h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full mx-auto mb-2" />
                <OfferBannerCarousel
                  previewBanners={[livePreviewBanner]}
                  forceViewport="mobile"
                />
              </div>
            ) : (
              <div className="w-full rounded-2xl border border-[var(--border-color)] bg-white dark:bg-[var(--bg-primary)] p-4 shadow-sm dark:shadow-none">
                <OfferBannerCarousel
                  previewBanners={[livePreviewBanner]}
                  forceViewport="desktop"
                />
              </div>
            )}
          </div>

          <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2 pt-1">
            <span>
              {isAr ? 'الحالة:' : 'Status:'}{' '}
              <strong className={draft.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
                {draft.active
                  ? isAr
                    ? 'نشط ويظهر للعملاء'
                    : 'Active & Visible'
                  : isAr
                  ? 'متوقف حالياً'
                  : 'Inactive'}
              </strong>
            </span>
            <span>
              {isAr ? 'القسم:' : 'Category:'}{' '}
              <strong className="text-[var(--text-primary)]">
                {draft.categoryId === 'all'
                  ? isAr
                    ? 'كل الأقسام'
                    : 'All Categories'
                  : categoryNameMap.get(draft.categoryId) || draft.categoryId}
              </strong>
            </span>
          </div>
        </div>
      </div>
        </>
      )}

      {viewMode === 'list' && (
        <>
          {/* Saved Banners Management List */}
          <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)]">
              {isAr ? `قائمة البانرات (${filteredBanners.length})` : `All Banners (${filteredBanners.length})`}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {isAr
                ? 'رتّب البانرات أو فعّلها/أوقفها أو عدّلها أو احذفها.'
                : 'Reorder, toggle active status, edit, or delete banners.'}
            </p>
          </div>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label={isAr ? 'تصفية حسب القسم' : 'Filter by category'}
            className="h-10 px-4 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            <option value="ALL_FILTER">{isAr ? 'عرض كل البانرات' : 'Show All Banners'}</option>
            <option value="all">{isAr ? 'بانرات كل الأقسام فقط' : 'Global Banners Only'}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {isAr ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>
        </div>

        {filteredBanners.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg-secondary)] p-8 text-center space-y-2">
            <p className="font-display font-bold text-sm text-[var(--text-primary)]">
              {isAr ? 'لا توجد بانرات في هذا القسم حالياً.' : 'No banners in this category yet.'}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {isAr
                ? 'أضف بانراً جديداً من النموذج أعلاه أو أضف البانرات التجريبية.'
                : 'Create a new banner above or generate demo banners.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredBanners.map((b, idx) => {
              const catLabel =
                b.categoryId === 'all'
                  ? isAr
                    ? 'كل الأقسام'
                    : 'All Categories'
                  : categoryNameMap.get(b.categoryId) || b.categoryId;
              const destLabel =
                b.destinationType === 'category'
                  ? isAr
                    ? 'قسم'
                    : 'Category'
                  : b.destinationType === 'product'
                  ? isAr
                    ? 'منتج'
                    : 'Product'
                  : b.destinationType === 'offer'
                  ? isAr
                    ? 'عرض'
                    : 'Offer'
                  : isAr
                  ? 'رابط'
                  : 'URL';

              const isFullBanner = b.bannerType === 'full_image';
              const isTextHidden = b.showText === false;
              const isCtaHidden = b.showCta === false;
              const rowThumbUrl = isFullBanner ? b.fullImageUrl || b.imageUrl : b.imageUrl;
              const rowTitle =
                (isAr ? b.titleAr : b.titleEn) ||
                b.titleAr ||
                b.titleEn ||
                (isFullBanner
                  ? isAr
                    ? 'بانر صورة كاملة'
                    : 'Full Banner Image'
                  : isAr
                  ? 'بانر عرض'
                  : 'Offer Banner');

              return (
                <div
                  key={b.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-[var(--border-color)] hover:border-[var(--border-strong)] bg-[var(--bg-secondary)] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {!isFullBanner && (
                      <div
                        className="w-3 h-12 rounded-full shrink-0 border border-[var(--border-color)]"
                        style={{ backgroundColor: b.bgColor || '#FEB401' }}
                      />
                    )}
                    <BannerRowThumbnail
                      imageUrl={rowThumbUrl}
                      posterUrl={b.posterImageUrl}
                      title={rowTitle}
                      bannerType={isFullBanner ? 'full_image' : 'designed'}
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-[10px] font-bold">
                          #{b.sortOrder ?? idx + 1}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--brand-primary)]/25 text-[var(--text-primary)] text-[10px] font-bold">
                          {catLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-hover)] text-[var(--text-secondary)] text-[10px] font-semibold">
                          {destLabel}
                        </span>
                        {isFullBanner && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 text-[10px] font-bold">
                            {isAr ? 'صورة كاملة' : 'Full Image'}
                          </span>
                        )}
                        <MediaTypeBadges banner={b} />
                        {isTextHidden && (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-500/15 text-purple-800 dark:text-purple-300 text-[10px] font-bold">
                            {isAr ? 'بدون كتابة' : 'Image Only'}
                          </span>
                        )}
                        {isCtaHidden && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 text-[10px] font-bold">
                            {isAr ? 'بدون زر' : 'No CTA'}
                          </span>
                        )}
                        {b.isDemo && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                            {isAr ? 'تجريبي' : 'Demo'}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            b.active
                              ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-[var(--bg-hover)] text-[var(--text-muted)]'
                          }`}
                        >
                          {b.active
                            ? isAr
                              ? 'نشط'
                              : 'Active'
                            : isAr
                            ? 'متوقف'
                            : 'Paused'}
                        </span>
                      </div>
                      <h4 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                        {rowTitle}
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {isTextHidden
                          ? isCtaHidden
                            ? isAr
                              ? 'صورة قابلة للضغط بالكامل'
                              : 'Clickable image-only banner'
                            : isAr
                            ? 'صورة بدون كتابة مع زر تسوق'
                            : 'No text · CTA button visible'
                          : isAr
                          ? b.subtitleAr
                          : b.subtitleEn}
                        {(b.startDate || b.endDate) &&
                          ` · ${b.startDate || '...'} → ${b.endDate || '...'}`}
                      </p>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={reordering || idx === 0}
                      onClick={() => handleMoveBanner(idx, -1)}
                      title={isAr ? 'تحريك لأعلى' : 'Move up'}
                      className="w-8 h-8 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={reordering || idx === filteredBanners.length - 1}
                      onClick={() => handleMoveBanner(idx, 1)}
                      title={isAr ? 'تحريك لأسفل' : 'Move down'}
                      className="w-8 h-8 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(b)}
                      title={b.active ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تفعيل' : 'Activate'}
                      className="px-3 h-8 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {b.active ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>{b.active ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تفعيل' : 'Enable'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditBanner(b)}
                      className="px-3 h-8 rounded-xl bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="w-8 h-8 rounded-xl bg-red-50 dark:bg-red-500/15 hover:bg-red-600 text-red-700 dark:text-red-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      aria-label={isAr ? 'حذف البانر' : 'Delete banner'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Global Carousel Controls + Demo Banners Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSaveCarouselSettings}
          className="lg:col-span-7 bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[var(--brand-primary)]" />
                <span>{isAr ? 'إعدادات كاروسيل البانرات' : 'Banner Carousel Settings'}</span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {isAr
                  ? 'حدد أقصى عدد للبانرات المعروضة وسرعة التحريك التلقائي بالثواني.'
                  : 'Configure max visible slides and auto-advance speed in seconds.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'عدد البانرات في الكاروسيل (1 – 20)' : 'Banners in Carousel (1 – 20)'}
              </span>
              <input
                type="number"
                min={1}
                max={20}
                value={carouselLimit}
                onChange={(e) => setCarouselLimit(Number(e.target.value))}
                className="w-full h-11 px-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-sm font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'سرعة التحريك التلقائي (بالثواني)' : 'Auto-Slide Interval (Seconds)'}
              </span>
              <input
                type="number"
                min={2}
                max={30}
                value={autoSlideSeconds}
                onChange={(e) => setAutoSlideSeconds(Number(e.target.value))}
                className="w-full h-11 px-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--border-strong)] text-sm font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>
                {savingSettings
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ إعدادات الكاروسيل'
                  : 'Save Carousel Settings'}
              </span>
            </button>
          </div>
        </form>

        {/* Demo Banners Seeding & Cleanup Card */}
        <div className="lg:col-span-5 bg-[#111114] dark:bg-[var(--bg-elevated)] border border-transparent dark:border-[var(--border-color)] text-white rounded-3xl p-5 sm:p-6 shadow-xs dark:shadow-none flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[11px] font-extrabold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'بانرات تجريبية جاهزة' : 'Demo Banners Generator'}</span>
            </div>
            <h3 className="font-display font-bold text-base">
              {isAr
                ? 'إضافة أو حذف البانرات التجريبية لكل قسم'
                : 'Seed or Remove Demo Banners Per Category'}
            </h3>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {isAr
                ? `يضيف 3 بانرات تجريبية بألوان الهوية لكل قسم (${categories.length} أقسام حالياً). البانرات التجريبية الحالية: ${demoBannersCount}.`
                : `Seeds 3 Safqah-styled demo banners for every category (${categories.length} categories). Currently active demo banners: ${demoBannersCount}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={seedingDemo}
              onClick={handleSeedDemoBanners}
              className="flex-1 min-w-[160px] px-4 py-2.5 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${seedingDemo ? 'animate-spin' : ''}`} />
              <span>
                {seedingDemo
                  ? isAr
                    ? 'جاري الإضافة...'
                    : 'Seeding...'
                  : isAr
                  ? 'إضافة 3 تجريبي لكل قسم'
                  : 'Seed 3 Demo / Category'}
              </span>
            </button>

            <button
              type="button"
              disabled={deletingDemo || demoBannersCount === 0}
              onClick={() => setConfirmDeleteDemo(true)}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-red-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'حذف التجريبي' : 'Delete Demo'}</span>
            </button>
          </div>
        </div>
      </div>
        </>
      )}

      {/* Delete Single Banner Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingOne && setDeleteTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display font-extrabold text-base text-[var(--text-primary)]">
                  {isAr ? 'تأكيد حذف البانر' : 'Confirm Banner Deletion'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {isAr
                    ? `هل أنت متأكد من حذف البانر "${deleteTarget.titleAr || deleteTarget.titleEn || 'المحدد'}" نهائياً؟`
                    : `Are you sure you want to permanently delete "${deleteTarget.titleEn || deleteTarget.titleAr || 'this banner'}"?`}
                </p>
              </div>
              <button
                type="button"
                disabled={deletingOne}
                onClick={() => setDeleteTarget(null)}
                className="w-8 h-8 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingOne}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingOne}
                onClick={handleConfirmDeleteBanner}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deletingOne
                  ? isAr
                    ? 'جاري الحذف...'
                    : 'Deleting...'
                  : isAr
                  ? 'نعم، احذف البانر'
                  : 'Yes, Delete Banner'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Demo Banners Confirmation Modal */}
      {confirmDeleteDemo && (
        <div
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingDemo && setConfirmDeleteDemo(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display font-extrabold text-base text-[var(--text-primary)]">
                  {isAr ? 'حذف البانرات التجريبية فقط' : 'Delete Demo Banners Only'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {isAr
                    ? `سيتم حذف ${demoBannersCount} بانر تجريبي فقط، ولن تتأثر أي بانرات أضفتها بنفسك.`
                    : `This will remove ${demoBannersCount} demo banners only. Your custom banners remain untouched.`}
                </p>
              </div>
              <button
                type="button"
                disabled={deletingDemo}
                onClick={() => setConfirmDeleteDemo(false)}
                className="w-8 h-8 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingDemo}
                onClick={() => setConfirmDeleteDemo(false)}
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingDemo}
                onClick={handleDeleteDemoBanners}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deletingDemo
                  ? isAr
                    ? 'جاري الحذف...'
                    : 'Deleting...'
                  : isAr
                  ? 'نعم، احذف التجريبية'
                  : 'Yes, Delete Demo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
