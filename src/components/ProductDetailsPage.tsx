import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Heart,
  MessageCircle,
  MessageSquareReply,
  Minus,
  PackageX,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  fetchApprovedProductReviews,
  fetchUserProductReviews,
  submitProductReview,
} from '../services/firestoreService';
import { Product, ProductReview } from '../types/store';
import {
  getDefaultCartVariant,
  getMeaningfulProductColors,
  getMeaningfulProductSizes,
  getVisibleSpecsForProduct,
  resolveCategoryFields,
  resolveCategoryForProduct,
} from '../utils/categoryFields';
import { buildWhatsAppUrl, formatProductWhatsAppMessage } from '../utils/whatsapp';
import {
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  resolveProductYouTubeVideoId,
} from '../utils/youtube';
import { ImageLightbox } from './ImageLightbox';
import { ReportModal, ReportTarget } from './ReportModal';
import { SneakerImage } from './SneakerImage';

type DetailTab = 'description' | 'reviews' | 'shipping';

interface ProductDetailsPageProps {
  productId?: string;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({
  productId: propProductId,
}) => {
  const {
    products,
    categories,
    selectedProductId,
    wishlistIds,
    toggleWishlist,
    addToCart,
    getCategoryLabel,
    productMatchesCategory,
    navigate,
    goBack,
    selectDepartment,
    cartCount,
    selectedCountry,
    selectedZone,
    effectiveShippingFee,
    effectiveFreeShippingThreshold,
    storeConfig,
    user,
    userProfile,
    orders,
    showToast,
    catalogLoading,
    catalogError,
    refreshCatalog,
    t,
    isRtl,
  } = useStore();

  const effectiveProductId = propProductId ?? selectedProductId;

  const product = useMemo(
    () =>
      effectiveProductId
        ? products.find((p) => p.id === effectiveProductId)
        : products[0],
    [effectiveProductId, products]
  );

  const category = useMemo(
    () => (product ? resolveCategoryForProduct(product, categories) : undefined),
    [categories, product]
  );

  const meaningfulSizes = useMemo(
    () => (product ? getMeaningfulProductSizes(product, category) : []),
    [category, product]
  );

  const meaningfulColors = useMemo(
    () => (product ? getMeaningfulProductColors(product, category) : []),
    [category, product]
  );

  const defaultVariant = useMemo(
    () =>
      product
        ? getDefaultCartVariant(product, category)
        : { size: 'N/A', color: { name: 'Default', hex: '#111114' } },
    [category, product]
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(defaultVariant.size);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>('description');
  const [zoomOrigin, setZoomOrigin] = useState<string | undefined>(undefined);
  const [isMobileCtaVisible, setIsMobileCtaVisible] = useState(true);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [galleryDragOffsetX, setGalleryDragOffsetX] = useState(0);
  const [isGalleryDragging, setIsGalleryDragging] = useState(false);

  const [approvedReviews, setApprovedReviews] = useState<ProductReview[]>([]);
  const [myReviews, setMyReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const tabsSectionRef = useRef<HTMLElement | null>(null);
  const commentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mobileAddCtaRef = useRef<HTMLButtonElement | null>(null);
  const similarCarouselRef = useRef<HTMLDivElement | null>(null);
  const mobileThumbRowRef = useRef<HTMLDivElement | null>(null);
  const mobileThumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mobileVideoThumbRef = useRef<HTMLButtonElement | null>(null);
  const desktopVideoThumbRef = useRef<HTMLButtonElement | null>(null);
  const videoModalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const videoModalCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const shouldScrollMobileThumbRef = useRef(false);
  const mobileGalleryRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const touchLockAxisRef = useRef<'x' | 'y' | null>(null);
  const didGallerySwipeRef = useRef(false);

  const youtubeVideoId = useMemo(
    () => resolveProductYouTubeVideoId(product),
    [product]
  );

  const openVideoModal = useCallback((triggerEl: HTMLButtonElement | null) => {
    videoModalTriggerRef.current = triggerEl;
    setIsVideoModalOpen(true);
  }, []);

  const closeVideoModal = useCallback(() => {
    setIsVideoModalOpen(false);
    window.requestAnimationFrame(() => {
      videoModalTriggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!product) return;
    shouldScrollMobileThumbRef.current = false;
    setSelectedImageIdx(0);
    setSelectedSize(defaultVariant.size);
    setSelectedColorIdx(0);
    setQuantity(1);
    setAddedSuccess(false);
    setActiveTab('description');
    setReviewRating(5);
    setReviewComment('');
    setIsMobileCtaVisible(true);
    setIsVideoModalOpen(false);
    setIsLightboxOpen(false);
    setGalleryDragOffsetX(0);
    setIsGalleryDragging(false);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    mobileThumbRowRef.current?.scrollTo({ left: 0, behavior: 'auto' });
  }, [defaultVariant.size, product?.id]);

  useEffect(() => {
    if (!isVideoModalOpen) return;

    const scrollEl = scrollContainerRef.current;
    const prevContainerOverflow = scrollEl?.style.overflow ?? '';
    const prevBodyOverflow = document.body.style.overflow;
    const prevDocOverflow = document.documentElement.style.overflow;

    if (scrollEl) {
      scrollEl.style.overflow = 'hidden';
    }
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      videoModalCloseBtnRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeVideoModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (scrollEl) {
        scrollEl.style.overflow = prevContainerOverflow;
      }
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevDocOverflow;
    };
  }, [closeVideoModal, isVideoModalOpen]);

  useEffect(() => {
    if (!product?.id) return;
    let active = true;
    setLoadingReviews(true);
    const timer = window.setTimeout(() => {
      if (!active) return;
      void Promise.all([
        fetchApprovedProductReviews(product.id),
        user?.uid ? fetchUserProductReviews(user.uid) : Promise.resolve([]),
      ])
        .then(([pubList, userList]) => {
          if (!active) return;
          setApprovedReviews(pubList);
          setMyReviews(userList.filter((r) => r.productId === product.id));
        })
        .finally(() => {
          if (active) setLoadingReviews(false);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [product?.id, user?.uid]);

  useEffect(() => {
    const target = mobileAddCtaRef.current;
    const rootEl = scrollContainerRef.current;
    if (!target || !product || catalogLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsMobileCtaVisible(entry.isIntersecting);
        }
      },
      {
        root: rootEl,
        threshold: 0.1,
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [product?.id, catalogLoading]);

  const formatWesternPrice = (amount: number): string => {
    const formatted = Number(amount || 0).toLocaleString('en-US');
    return isRtl ? `${formatted} ج.م` : `${formatted} EGP`;
  };

  const formatWesternNumber = (val: number): string => Number(val || 0).toLocaleString('en-US');

  const cairoFontStyle: React.CSSProperties = {
    fontFamily: "'Cairo', 'Outfit', system-ui, sans-serif",
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const brandName = isRtl ? storeConfig.brandNameAr || 'صفقة' : storeConfig.brandNameEn || 'Safqah';

  const displayedSizes = useMemo(() => {
    return [...meaningfulSizes].sort((a, b) => {
      const na = parseFloat(a);
      const nb = parseFloat(b);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
  }, [meaningfulSizes]);

  const galleryItems = useMemo(() => {
    if (!product) return [];
    const imgs = product.images.filter(Boolean);
    if (imgs.length === 0) return [{ idx: 0, src: '', colorIdx: 0 }];
    return imgs.map((src, idx) => ({
      idx,
      src,
      colorIdx: meaningfulColors.length > 0 ? idx % meaningfulColors.length : 0,
    }));
  }, [meaningfulColors.length, product]);

  const safeImageIdx =
    galleryItems.length > 0 ? selectedImageIdx % galleryItems.length : 0;

  useEffect(() => {
    if (!shouldScrollMobileThumbRef.current) return;
    const thumbEl = mobileThumbRefs.current[safeImageIdx];
    if (thumbEl) {
      thumbEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [safeImageIdx]);

  const desktopThumbnails = useMemo(() => {
    if (galleryItems.length === 0) return [];
    if (galleryItems.length >= 4) return galleryItems.slice(0, 4);
    if (meaningfulColors.length > galleryItems.length) {
      const padded = [...galleryItems];
      while (padded.length < Math.min(4, meaningfulColors.length)) {
        const nextIdx = padded.length;
        padded.push({
          idx: nextIdx,
          src: galleryItems[nextIdx % galleryItems.length].src,
          colorIdx: nextIdx % meaningfulColors.length,
        });
      }
      return padded;
    }
    return galleryItems;
  }, [galleryItems, meaningfulColors.length]);

  const deliveredOrdersForProduct = useMemo(() => {
    if (!product) return [];
    return orders.filter(
      (o) =>
        o.status === 'Delivered' &&
        o.items.some((item) => item.productId === product.id)
    );
  }, [orders, product]);

  const hasAlreadyReviewedProduct = useMemo(() => {
    if (!product) return false;
    return myReviews.some((r) => r.productId === product.id);
  }, [myReviews, product]);

  const eligibleOrderForReview = useMemo(() => {
    if (!product || hasAlreadyReviewedProduct) return null;
    return deliveredOrdersForProduct[0] || null;
  }, [deliveredOrdersForProduct, hasAlreadyReviewedProduct, product]);

  const reviewStats = useMemo(() => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of approvedReviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      counts[clamped] += 1;
    }
    if (approvedReviews.length === 0) {
      const fallbackAvg =
        product && typeof product.rating === 'number' && product.rating > 0
          ? Math.round(product.rating * 10) / 10
          : 0;
      return { avg: fallbackAvg, count: 0, counts };
    }
    const sum = approvedReviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      avg: Math.round((sum / approvedReviews.length) * 10) / 10,
      count: approvedReviews.length,
      counts,
    };
  }, [approvedReviews, product]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    const catKey = product.categoryId || product.category;
    const sameCategory = products.filter(
      (p) => p.id !== product.id && productMatchesCategory(p, catKey)
    );
    if (sameCategory.length >= 4) return sameCategory.slice(0, 10);
    const others = products.filter(
      (p) => p.id !== product.id && !sameCategory.some((s) => s.id === p.id)
    );
    return [...sameCategory, ...others].slice(0, 10);
  }, [product, productMatchesCategory, products]);

  // Skeleton Loading State
  if (catalogLoading && !product) {
    return (
      <div
        ref={scrollContainerRef}
        style={cairoFontStyle}
        className="w-full h-full bg-[#f4f7f6] dark:bg-[#121217] overflow-y-auto"
        aria-busy="true"
        aria-label={isRtl ? 'جاري تحميل المنتج' : 'Loading product'}
      >
        {/* Mobile Skeleton */}
        <div className="md:hidden">
          <div className="h-14 px-4 bg-white dark:bg-[#1D1D26] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <div className="w-11 h-11 rounded-full bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            <div className="w-20 h-5 rounded-lg bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            <div className="w-11 h-11 rounded-full bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
          </div>
          <div className="w-full aspect-square bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
          <div className="-mt-5 relative z-10 rounded-t-[24px] bg-white dark:bg-[#1D1D26] px-4 pt-6 pb-8 space-y-4">
            <div className="flex gap-2">
              <div className="w-20 h-6 rounded-xl bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
              <div className="w-14 h-6 rounded-xl bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            </div>
            <div className="w-3/4 h-7 rounded-xl bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            <div className="w-1/2 h-5 rounded-lg bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            <div className="w-40 h-9 rounded-xl bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            <div className="space-y-2">
              <div className="w-full h-4 rounded bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
              <div className="w-5/6 h-4 rounded bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="flex-1 h-[46px] rounded-xl bg-neutral-200 dark:bg-neutral-700 animate-pulse"
                />
              ))}
            </div>
            <div className="w-full h-[52px] rounded-2xl bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
            <div className="w-full h-[50px] rounded-2xl bg-neutral-200 dark:bg-neutral-700 animate-pulse" />
          </div>
        </div>

        {/* Desktop Skeleton */}
        <div className="hidden md:block max-w-[1200px] mx-auto px-6 py-8 space-y-6">
          <div className="w-64 h-5 rounded-lg bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
          <div className="bg-white dark:bg-[#1D1D26] rounded-[24px] p-8 grid grid-cols-12 gap-10">
            <div className="col-span-6 space-y-4">
              <div className="w-full aspect-square rounded-[20px] bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="aspect-square rounded-[14px] bg-neutral-200 dark:bg-neutral-800 animate-pulse"
                  />
                ))}
              </div>
            </div>
            <div className="col-span-6 space-y-5">
              <div className="flex gap-2">
                <div className="w-24 h-7 rounded-xl bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                <div className="w-16 h-7 rounded-xl bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              </div>
              <div className="w-4/5 h-10 rounded-xl bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              <div className="w-56 h-6 rounded-lg bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              <div className="w-44 h-10 rounded-xl bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              <div className="space-y-2">
                <div className="w-full h-4 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                <div className="w-11/12 h-4 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                <div className="w-3/4 h-4 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              </div>
              <div className="flex gap-2 pt-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="w-16 h-11 rounded-xl bg-neutral-200 dark:bg-neutral-800 animate-pulse"
                  />
                ))}
              </div>
              <div className="flex gap-3 pt-2">
                <div className="flex-1 h-14 rounded-2xl bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                <div className="w-14 h-14 rounded-full bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              </div>
              <div className="w-full h-[52px] rounded-2xl bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Empty / Error State
  if (!product) {
    return (
      <div
        ref={scrollContainerRef}
        style={cairoFontStyle}
        className="w-full h-full bg-[#f4f7f6] dark:bg-[#121217] overflow-y-auto flex flex-col"
      >
        <div className="md:hidden h-14 px-3 bg-white dark:bg-[#1D1D26] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            aria-label={t.product.back}
            className="w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#EDEDED] cursor-pointer"
          >
            <BackIcon className="w-5 h-5" />
          </button>
          <span className="font-bold text-base text-[#111111] dark:text-[#EDEDED]">{brandName}</span>
          <button
            type="button"
            onClick={() => navigate('cart')}
            aria-label={t.nav.cart}
            className="relative w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#EDEDED] cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute top-1.5 end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ffb400] text-[#111111] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                {formatWesternNumber(cartCount)}
              </span>
            )}
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1D1D26] rounded-[24px] p-8 text-center shadow-[0_12px_36px_-10px_rgba(17,17,17,0.08)] dark:border dark:border-white/10 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#e6f4f2] dark:bg-[#0b7f73]/20 text-[#0b7f73] dark:text-[#2dd4bf] flex items-center justify-center">
              <PackageX className="w-8 h-8" />
            </div>
            <h1 className="font-bold text-xl text-[#111111] dark:text-[#EDEDED]">
              {catalogError
                ? isRtl
                  ? 'تعذر تحميل بيانات المنتج'
                  : 'Unable to load product'
                : t.product.notFound}
            </h1>
            <p className="text-sm leading-[1.8] text-[#52525B] dark:text-[#A1A1AA]">
              {catalogError
                ? isRtl
                  ? 'حدث خطأ أثناء الاتصال بالمتجر. يمكنك المحاولة مرة أخرى أو تصفح الأقسام.'
                  : 'Something went wrong while loading this product. Try again or browse categories.'
                : isRtl
                ? 'قد يكون هذا المنتج قد نُقل أو لم يعد متوفراً حالياً في المتجر.'
                : 'This product may have been removed or is currently unavailable.'}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              {catalogError && (
                <button
                  type="button"
                  onClick={() => void refreshCatalog()}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[14px] bg-[#0b7f73] hover:bg-[#096b61] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{isRtl ? 'إعادة المحاولة' : 'Retry'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('collections')}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-[14px] bg-[#ffb400] hover:bg-[#e5a200] text-[#111111] text-sm font-bold transition-colors duration-150 cursor-pointer"
              >
                {t.product.backToCollections}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isWishlisted = wishlistIds.includes(product.id);
  const hasColors = meaningfulColors.length > 0;
  const hasSizes = meaningfulSizes.length > 0;
  const activeColor = hasColors
    ? meaningfulColors[selectedColorIdx] || meaningfulColors[0]
    : defaultVariant.color;

  const categoryFields = resolveCategoryFields(category, product.productType || 'general');
  const sizeFieldDef = categoryFields.find((f) => f.type === 'sizes' || f.id === 'sizes');
  const colorFieldDef = categoryFields.find((f) => f.type === 'colors' || f.id === 'colors');

  const sizeSectionLabel = isRtl
    ? sizeFieldDef?.labelAr || 'المقاس'
    : sizeFieldDef?.labelEn || 'Size';
  const colorSectionLabel = isRtl
    ? colorFieldDef?.labelAr || 'اللون'
    : colorFieldDef?.labelEn || t.product.color;

  const resolvedCartSize = hasSizes
    ? meaningfulSizes.includes(selectedSize)
      ? selectedSize
      : meaningfulSizes[0]
    : defaultVariant.size;

  const categoryLabel = getCategoryLabel(product.categoryId || product.category);
  const categoryNavId = category?.id || product.categoryId || product.category;
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const maxOrderQty = Math.max(1, product.stock || 1);
  const clampedQty = Math.min(Math.max(1, quantity), maxOrderQty);

  const pageUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?p=product&id=${encodeURIComponent(product.id)}`
      : '';

  const defaultAddr =
    userProfile?.addresses?.find((a) => a.isDefault) || userProfile?.addresses?.[0];
  const addressSummary = defaultAddr
    ? [defaultAddr.street, defaultAddr.city, defaultAddr.country].filter(Boolean).join(', ')
    : '';

  const whatsappUrl = buildWhatsAppUrl(
    storeConfig,
    formatProductWhatsAppMessage({
      isRtl,
      brandName,
      product,
      size: resolvedCartSize,
      color: activeColor,
      quantity: clampedQty,
      formattedPrice: formatWesternPrice(product.price * clampedQty),
      country: selectedCountry,
      zone: selectedZone,
      customerName: userProfile?.displayName || user?.displayName || '',
      customerPhone: userProfile?.phone || user?.phoneNumber || defaultAddr?.phone || '',
      addressSummary,
      lat: defaultAddr?.lat,
      lng: defaultAddr?.lng,
      pageUrl,
    })
  );

  const specRows = getVisibleSpecsForProduct(product, category, isRtl);
  const shortDescription = product.subtitle?.trim() || product.description?.trim() || '';

  const handleSelectThumbnail = (idx: number, colorIdx?: number) => {
    const imageCount = Math.max(1, galleryItems.length);
    shouldScrollMobileThumbRef.current = true;
    setSelectedImageIdx(idx % imageCount);
    if (hasColors && typeof colorIdx === 'number') {
      setSelectedColorIdx(colorIdx % meaningfulColors.length);
    }
  };

  const handleAddToBag = async () => {
    if (adding || product.stock <= 0) return;
    setAdding(true);
    try {
      await addToCart(product, resolvedCartSize, activeColor, clampedQty);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 1600);
    } finally {
      setAdding(false);
    }
  };

  const handleOpenReviewsTab = (focusInput = false) => {
    setActiveTab('reviews');
    setTimeout(() => {
      tabsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (focusInput && user) {
        setTimeout(() => {
          commentTextareaRef.current?.focus();
        }, 320);
      }
    }, 40);
  };

  const handleSubmitProductReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submittingReview) return;
    const clean = reviewComment.trim();
    if (clean.length < 2) {
      showToast(
        isRtl ? 'يرجى كتابة تعليق قبل الإرسال.' : 'Please write a comment before submitting.',
        'error'
      );
      return;
    }
    if (!eligibleOrderForReview) {
      showToast(
        isRtl
          ? 'يمكنك تقييم المنتج مرة واحدة فقط بعد استلام طلب يحتوي عليه.'
          : 'You can submit one review only after a delivered order containing this product.',
        'error'
      );
      return;
    }
    setSubmittingReview(true);
    try {
      const created = await submitProductReview({
        orderId: eligibleOrderForReview.id,
        orderNumber: eligibleOrderForReview.orderNumber,
        productId: product.id,
        productName: product.name,
        productImage: product.images[0] || '',
        merchantId: product.merchantId || 'store',
        userId: user.uid,
        customerName:
          userProfile?.displayName ||
          user.displayName ||
          user.email?.split('@')[0] ||
          (isRtl ? 'عميل صفقة' : 'Safqah Customer'),
        rating: reviewRating,
        comment: clean,
      });
      setMyReviews((prev) => [created, ...prev]);
      setReviewComment('');
      showToast(
        isRtl
          ? 'تم إرسال تقييمك بنجاح، وسيظهر بعد مراجعة الإدارة.'
          : 'Review submitted! It will appear once approved by admin.',
        'success'
      );
    } catch {
      showToast(
        isRtl ? 'تعذر إرسال التقييم. حاول مرة أخرى.' : 'Failed to submit review.',
        'error'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const formatReviewDate = (val: unknown) => {
    if (!val) return '';
    let d: Date | null = null;
    if (typeof val === 'object' && val !== null) {
      const maybe = val as { toDate?: () => Date; seconds?: number };
      if (typeof maybe.toDate === 'function') d = maybe.toDate();
      else if (typeof maybe.seconds === 'number') d = new Date(maybe.seconds * 1000);
    } else if (typeof val === 'string' || typeof val === 'number') {
      const parsed = new Date(val);
      if (!Number.isNaN(parsed.getTime())) d = parsed;
    }
    if (!d) return '';
    return d.toLocaleDateString(isRtl ? 'ar-EG-u-nu-latn' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleGalleryMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin(`${xPct.toFixed(1)}% ${yPct.toFixed(1)}%`);
  };

  const handleGalleryTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = performance.now();
    touchLockAxisRef.current = null;
    didGallerySwipeRef.current = false;
  };

  const handleGalleryTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      galleryItems.length <= 1 ||
      touchStartXRef.current === null ||
      touchStartYRef.current === null ||
      e.touches.length !== 1
    ) {
      return;
    }

    const rawDx = e.touches[0].clientX - touchStartXRef.current;
    const rawDy = e.touches[0].clientY - touchStartYRef.current;

    if (!touchLockAxisRef.current) {
      if (Math.abs(rawDx) < 7 && Math.abs(rawDy) < 7) return;
      if (Math.abs(rawDx) > Math.abs(rawDy)) {
        touchLockAxisRef.current = 'x';
        setIsGalleryDragging(true);
        didGallerySwipeRef.current = true;
      } else {
        touchLockAxisRef.current = 'y';
        return;
      }
    }

    if (touchLockAxisRef.current !== 'x') return;

    const total = galleryItems.length;
    const movingPastStart = safeImageIdx === 0 && (isRtl ? rawDx < 0 : rawDx > 0);
    const movingPastEnd = safeImageIdx === total - 1 && (isRtl ? rawDx > 0 : rawDx < 0);
    const dampedDx = movingPastStart || movingPastEnd ? rawDx * 0.25 : rawDx;
    setGalleryDragOffsetX(dampedDx);
  };

  const handleGalleryTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    const lockedAxis = touchLockAxisRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    touchLockAxisRef.current = null;

    setIsGalleryDragging(false);
    setGalleryDragOffsetX(0);

    if (startX === null || lockedAxis !== 'x' || galleryItems.length <= 1) {
      return;
    }

    const endX = e.changedTouches[0]?.clientX ?? startX;
    const rawDx = endX - startX;
    const elapsed = Math.max(16, performance.now() - touchStartTimeRef.current);
    const velocity = rawDx / elapsed;
    const width = mobileGalleryRef.current?.clientWidth || window.innerWidth || 360;
    const distanceThreshold = Math.min(72, width * 0.18);
    const isFastFlick = Math.abs(velocity) > 0.32 && Math.abs(rawDx) > 18;

    if (Math.abs(rawDx) > distanceThreshold || isFastFlick) {
      const deltaIdx = isRtl ? (rawDx > 0 ? 1 : -1) : rawDx < 0 ? 1 : -1;
      const nextIdx = Math.max(0, Math.min(galleryItems.length - 1, safeImageIdx + deltaIdx));
      if (nextIdx !== safeImageIdx) {
        shouldScrollMobileThumbRef.current = true;
        setSelectedImageIdx(nextIdx);
        if (hasColors && galleryItems[nextIdx]) {
          setSelectedColorIdx(galleryItems[nextIdx].colorIdx % meaningfulColors.length);
        }
      }
    }

    window.setTimeout(() => {
      didGallerySwipeRef.current = false;
    }, 140);
  };

  const stepDesktopGallery = (delta: number) => {
    if (galleryItems.length <= 1) return;
    const nextIdx = (safeImageIdx + delta + galleryItems.length) % galleryItems.length;
    setSelectedImageIdx(nextIdx);
    if (hasColors && galleryItems[nextIdx]) {
      setSelectedColorIdx(galleryItems[nextIdx].colorIdx % meaningfulColors.length);
    }
  };

  const scrollSimilarCarousel = (dir: 'prev' | 'next') => {
    const el = similarCarouselRef.current;
    if (!el) return;
    const offset = 280;
    const signedOffset = isRtl
      ? dir === 'next'
        ? -offset
        : offset
      : dir === 'next'
      ? offset
      : -offset;
    el.scrollBy({ left: signedOffset, behavior: 'smooth' });
  };

  const handleOpenSimilarProduct = (sim: Product) => {
    navigate('product', {
      productId: sim.id,
      layoutOrigin: 'similar',
    });
  };

  const unavailableSizesSet = new Set<string>(
    ((product as Product & { unavailableSizes?: string[] }).unavailableSizes || []).map((s) =>
      String(s).trim()
    )
  );

  const renderBadges = () => (
    <div className="flex items-center flex-wrap gap-2">
      <button
        type="button"
        onClick={() => selectDepartment(categoryNavId, { navigateTo: 'collections' })}
        className="inline-flex items-center px-3 py-1 rounded-[12px] bg-[#e6f4f2] dark:bg-[#0b7f73]/25 text-[#09655b] dark:text-[#5eead4] text-xs font-bold hover:opacity-90 transition-opacity duration-150 cursor-pointer"
      >
        {categoryLabel}
      </button>
      {product.stock > 0 ? (
        <span className="inline-flex items-center px-2.5 py-1 rounded-[12px] bg-[#111111] dark:bg-[#252531] text-white dark:text-[#EDEDED] border border-transparent dark:border-white/15 text-xs font-bold">
          {isRtl ? 'جديد' : 'New'}
        </span>
      ) : (
        <span className="inline-flex items-center px-2.5 py-1 rounded-[12px] bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold">
          {isRtl ? 'نفذت الكمية' : 'Out of Stock'}
        </span>
      )}
    </div>
  );

  const renderRatingRow = () => (
    <div className="flex items-center flex-wrap gap-2.5">
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`w-4 h-4 ${
              n <= Math.round(reviewStats.avg)
                ? 'fill-[#ffb400] text-[#ffb400]'
                : 'text-neutral-300 dark:text-neutral-600'
            }`}
          />
        ))}
      </div>
      <span className="text-sm font-bold text-[#111111] dark:text-[#EDEDED] tabular-nums">
        {reviewStats.avg > 0 ? reviewStats.avg.toFixed(1) : '0.0'}
      </span>
      {reviewStats.count > 0 && (
        <span className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] tabular-nums">
          ({formatWesternNumber(reviewStats.count)})
        </span>
      )}
      <span className="text-[#D4D4D8] dark:text-white/20" aria-hidden="true">
        ·
      </span>
      <button
        type="button"
        onClick={() => handleOpenReviewsTab(true)}
        className="text-xs sm:text-sm font-bold text-[#0b7f73] dark:text-[#2dd4bf] hover:underline underline-offset-4 cursor-pointer min-h-[44px] inline-flex items-center"
      >
        {isRtl ? 'أضف تقييمك' : 'Add your review'}
      </button>
    </div>
  );

  const renderPriceBlock = (size: 'desktop' | 'mobile') => (
    <div className="flex items-center flex-wrap gap-3">
      <span
        className={`font-extrabold leading-none text-[#0b7f73] dark:text-[#2dd4bf] tabular-nums ${
          size === 'desktop' ? 'text-[36px]' : 'text-[28px]'
        }`}
      >
        {formatWesternPrice(product.price)}
      </span>
      {product.compareAtPrice && product.compareAtPrice > product.price && (
        <span className="text-base sm:text-lg text-[#71717A] dark:text-[#848494] line-through tabular-nums">
          {formatWesternPrice(product.compareAtPrice)}
        </span>
      )}
      {discountPct > 0 && (
        <span className="inline-flex items-center px-2.5 py-1 rounded-[12px] bg-[#e6f4f2] dark:bg-[#0b7f73]/25 text-[#09655b] dark:text-[#5eead4] text-xs font-extrabold tabular-nums">
          {isRtl ? `خصم ${formatWesternNumber(discountPct)}%` : `${formatWesternNumber(discountPct)}% OFF`}
        </span>
      )}
    </div>
  );

  const renderColorSelector = () => {
    if (!hasColors) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <span className="font-bold text-[#111111] dark:text-[#EDEDED]">{colorSectionLabel}</span>
          <span className="font-semibold text-[#52525B] dark:text-[#A1A1AA]">
            {activeColor?.name}
          </span>
        </div>
        <div className="flex items-center flex-wrap gap-2">
          {meaningfulColors.map((col, idx) => {
            const isSelected = idx === selectedColorIdx;
            return (
              <button
                key={`${col.name}-${idx}`}
                type="button"
                onClick={() => {
                  setSelectedColorIdx(idx);
                  if (galleryItems.length > 1) {
                    shouldScrollMobileThumbRef.current = true;
                    setSelectedImageIdx(idx % galleryItems.length);
                  }
                }}
                aria-label={`${colorSectionLabel}: ${col.name}`}
                aria-pressed={isSelected}
                className={`min-w-[44px] h-[44px] px-2.5 rounded-[12px] border flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'border-2 border-[#0b7f73] dark:border-[#2dd4bf] bg-[#e6f4f2]/60 dark:bg-[#0b7f73]/20'
                    : 'border-black/15 dark:border-white/15 bg-white dark:bg-[#252531] hover:border-[#0b7f73]/60'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                  style={{ backgroundColor: col.hex }}
                />
                <span className="text-xs font-semibold text-[#111111] dark:text-[#EDEDED] whitespace-nowrap">
                  {col.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderSizeSelector = (variant: 'desktop' | 'mobile') => {
    if (!hasSizes) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <span className="font-bold text-[#111111] dark:text-[#EDEDED]">{sizeSectionLabel}</span>
          <span className="font-semibold text-[#52525B] dark:text-[#A1A1AA] tabular-nums">
            {resolvedCartSize}
          </span>
        </div>
        <div
          className={
            variant === 'mobile'
              ? 'flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5'
              : 'flex flex-wrap items-center gap-2.5'
          }
        >
          {displayedSizes.map((sz) => {
            const isAvailable = product.stock > 0 && !unavailableSizesSet.has(sz.trim());
            const isSelected = isAvailable && resolvedCartSize === sz;
            return (
              <button
                key={sz}
                type="button"
                disabled={!isAvailable}
                onClick={() => isAvailable && setSelectedSize(sz)}
                aria-pressed={isSelected}
                aria-label={`${sizeSectionLabel} ${sz}${
                  !isAvailable ? (isRtl ? ' غير متوفر' : ' unavailable') : ''
                }`}
                className={`rounded-[12px] text-sm font-bold tabular-nums flex items-center justify-center transition-colors duration-150 ${
                  variant === 'mobile'
                    ? 'flex-1 min-w-[54px] h-[46px] px-3'
                    : 'min-w-[56px] h-[44px] px-4'
                } ${
                  !isAvailable
                    ? 'border border-dashed border-neutral-300 dark:border-neutral-600 bg-neutral-100 dark:bg-[#252531]/50 text-neutral-400 dark:text-neutral-500 line-through cursor-not-allowed'
                    : isSelected
                    ? 'bg-[#111111] text-white border-2 border-[#111111] dark:border-[#ffb400] cursor-pointer'
                    : 'bg-white dark:bg-[#252531] text-[#111111] dark:text-[#EDEDED] border border-black/15 dark:border-white/15 hover:border-[#0b7f73] cursor-pointer'
                }`}
              >
                {sz}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderQuantitySelector = () => (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="text-xs sm:text-sm font-bold text-[#111111] dark:text-[#EDEDED]">
          {isRtl ? 'الكمية' : 'Quantity'}
        </span>
        <div className="inline-flex items-center rounded-[14px] border border-black/15 dark:border-white/15 bg-[#f4f7f6] dark:bg-[#252531] p-0.5">
          <button
            type="button"
            disabled={clampedQty <= 1 || product.stock <= 0}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label={isRtl ? 'إنقاص الكمية' : 'Decrease quantity'}
            className="w-11 h-11 rounded-[12px] flex items-center justify-center text-[#111111] dark:text-[#EDEDED] hover:bg-white dark:hover:bg-[#1D1D26] disabled:opacity-40 transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span
            aria-live="polite"
            className="min-w-[36px] text-center text-sm font-extrabold text-[#111111] dark:text-[#EDEDED] tabular-nums"
          >
            {formatWesternNumber(clampedQty)}
          </span>
          <button
            type="button"
            disabled={clampedQty >= maxOrderQty || product.stock <= 0}
            onClick={() => setQuantity((q) => Math.min(maxOrderQty, q + 1))}
            aria-label={isRtl ? 'زيادة الكمية' : 'Increase quantity'}
            className="w-11 h-11 rounded-[12px] flex items-center justify-center text-[#111111] dark:text-[#EDEDED] hover:bg-white dark:hover:bg-[#1D1D26] disabled:opacity-40 transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <span className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] tabular-nums">
        {product.stock > 0
          ? isRtl
            ? `متوفر ${formatWesternNumber(product.stock)} قطعة`
            : `${formatWesternNumber(product.stock)} in stock`
          : t.product.soldOut}
      </span>
    </div>
  );

  const renderAddToBagContent = () => {
    if (addedSuccess) {
      return (
        <>
          <Check className="w-5 h-5 stroke-[2.5]" />
          <span>{isRtl ? 'تمت الإضافة للحقيبة' : 'Added to Bag'}</span>
        </>
      );
    }
    return (
      <>
        <ShoppingBag className="w-5 h-5" />
        <span>
          {product.stock <= 0
            ? t.product.outOfStockBtn
            : adding
            ? t.product.adding
            : isRtl
            ? 'أضف إلى الحقيبة'
            : 'Add to Bag'}
        </span>
      </>
    );
  };

  const renderTrustStrip = () => (
    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
      <div className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 text-center sm:text-start py-1">
        <span className="w-8 h-8 rounded-full bg-[#e6f4f2] dark:bg-[#0b7f73]/20 text-[#0b7f73] dark:text-[#2dd4bf] flex items-center justify-center shrink-0">
          <Truck className="w-4 h-4" />
        </span>
        <span className="text-[11px] sm:text-xs font-bold text-[#111111] dark:text-[#EDEDED] leading-tight">
          {isRtl ? 'توصيل سريع' : 'Fast delivery'}
        </span>
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 text-center sm:text-start py-1">
        <span className="w-8 h-8 rounded-full bg-[#e6f4f2] dark:bg-[#0b7f73]/20 text-[#0b7f73] dark:text-[#2dd4bf] flex items-center justify-center shrink-0">
          <Banknote className="w-4 h-4" />
        </span>
        <span className="text-[11px] sm:text-xs font-bold text-[#111111] dark:text-[#EDEDED] leading-tight">
          {isRtl ? 'الدفع عند الاستلام' : 'Cash on delivery'}
        </span>
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 text-center sm:text-start py-1">
        <span className="w-8 h-8 rounded-full bg-[#e6f4f2] dark:bg-[#0b7f73]/20 text-[#0b7f73] dark:text-[#2dd4bf] flex items-center justify-center shrink-0">
          <RotateCcw className="w-4 h-4" />
        </span>
        <span className="text-[11px] sm:text-xs font-bold text-[#111111] dark:text-[#EDEDED] leading-tight">
          {isRtl ? 'استرجاع سهل' : 'Easy returns'}
        </span>
      </div>
    </div>
  );

  const renderTabsSection = () => (
    <section
      ref={tabsSectionRef}
      id="product-details-tabs"
      className="bg-white dark:bg-[#1D1D26] rounded-[20px] md:rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_10px_30px_-10px_rgba(17,17,17,0.06)] dark:shadow-none overflow-hidden"
    >
      {/* Tab List */}
      <div
        role="tablist"
        aria-label={isRtl ? 'تفاصيل المنتج' : 'Product information'}
        className="flex items-center border-b border-black/[0.08] dark:border-white/[0.08] px-3 sm:px-6 overflow-x-auto no-scrollbar"
      >
        {(
          [
            {
              id: 'description' as const,
              label: isRtl ? 'الوصف' : 'Description',
            },
            {
              id: 'reviews' as const,
              label: isRtl
                ? `التقييمات (${formatWesternNumber(reviewStats.count)})`
                : `Reviews (${formatWesternNumber(reviewStats.count)})`,
            },
            {
              id: 'shipping' as const,
              label: isRtl ? 'الشحن والاسترجاع' : 'Shipping & Returns',
            },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] px-4 sm:px-5 text-sm font-bold whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 cursor-pointer ${
                isSelected
                  ? 'border-[#0b7f73] dark:border-[#2dd4bf] text-[#0b7f73] dark:text-[#2dd4bf]'
                  : 'border-transparent text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111111] dark:hover:text-[#EDEDED]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="p-4 sm:p-6 lg:p-8" role="tabpanel">
        {activeTab === 'description' && (
          <div className="space-y-6">
            {product.description ? (
              <p className="text-sm sm:text-[15px] leading-[1.8] text-[#3f3f46] dark:text-[#D4D4D8] whitespace-pre-line">
                {product.description}
              </p>
            ) : (
              <p className="text-sm leading-[1.8] text-[#52525B] dark:text-[#A1A1AA]">
                {isRtl
                  ? 'منتج أصلي متاح عبر سوق صفقة بتغليف آمن وجودة مضمونة.'
                  : 'Original product available on Safqah with secure packaging and verified quality.'}
              </p>
            )}

            {(specRows.length > 0 || product.brand || product.sku) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {product.brand && (
                  <div className="rounded-[14px] bg-[#f4f7f6] dark:bg-[#252531] px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                      {t.product.brand}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[#111111] dark:text-[#EDEDED]">
                      {product.brand}
                    </span>
                  </div>
                )}
                {product.sku && (
                  <div className="rounded-[14px] bg-[#f4f7f6] dark:bg-[#252531] px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                      {t.product.sku}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[#111111] dark:text-[#EDEDED] tabular-nums">
                      {product.sku}
                    </span>
                  </div>
                )}
                {specRows.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-[14px] bg-[#f4f7f6] dark:bg-[#252531] px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                      {row.label}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[#111111] dark:text-[#EDEDED]">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-6">
            {/* Average Rating & Breakdown Bars */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center rounded-[18px] bg-[#f4f7f6] dark:bg-[#252531] p-4 sm:p-6">
              <div className="md:col-span-4 flex flex-col items-center md:items-start text-center md:text-start gap-1.5">
                <span className="text-4xl font-extrabold text-[#111111] dark:text-[#EDEDED] tabular-nums">
                  {reviewStats.count > 0 ? reviewStats.avg.toFixed(1) : '0.0'}
                </span>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= Math.round(reviewStats.avg)
                          ? 'fill-[#ffb400] text-[#ffb400]'
                          : 'text-neutral-300 dark:text-neutral-600'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] tabular-nums">
                  {isRtl
                    ? `بناءً على ${formatWesternNumber(reviewStats.count)} تقييم`
                    : `Based on ${formatWesternNumber(reviewStats.count)} ${
                        reviewStats.count === 1 ? 'review' : 'reviews'
                      }`}
                </span>
              </div>

              <div className="md:col-span-8 space-y-2">
                {([5, 4, 3, 2, 1] as const).map((starLevel) => {
                  const count = reviewStats.counts[starLevel];
                  const pct =
                    reviewStats.count > 0 ? Math.round((count / reviewStats.count) * 100) : 0;
                  return (
                    <div key={starLevel} className="flex items-center gap-3 text-xs">
                      <span className="w-10 font-bold text-[#111111] dark:text-[#EDEDED] tabular-nums shrink-0 flex items-center gap-1">
                        <span>{formatWesternNumber(starLevel)}</span>
                        <Star className="w-3.5 h-3.5 fill-[#ffb400] text-[#ffb400]" />
                      </span>
                      <div className="flex-1 h-2.5 rounded-full bg-black/[0.08] dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#ffb400] transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-12 text-end font-semibold text-[#52525B] dark:text-[#A1A1AA] tabular-nums shrink-0">
                        {formatWesternNumber(pct)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pending / Hidden user review preview */}
            {myReviews
              .filter((r) => r.status !== 'approved')
              .map((r) => (
                <div
                  key={r.id}
                  className="rounded-[16px] bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= r.rating
                              ? 'fill-[#ffb400] text-[#ffb400]'
                              : 'text-neutral-300 dark:text-neutral-600'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                      <Clock className="w-3 h-3" />
                      {r.status === 'hidden'
                        ? isRtl
                          ? 'تم إخفاء تقييمك'
                          : 'Hidden by admin'
                        : isRtl
                        ? 'تقييمك بانتظار موافقة الإدارة'
                        : 'Your review is pending approval'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#111111] dark:text-[#EDEDED]">
                    {r.comment}
                  </p>
                </div>
              ))}

            {/* Add Review Form or Eligibility / Sign-In Prompt */}
            {user ? (
              eligibleOrderForReview ? (
                <form
                  onSubmit={handleSubmitProductReview}
                  className="rounded-[18px] bg-[#f4f7f6] dark:bg-[#252531] p-4 sm:p-5 space-y-3 border border-black/[0.06] dark:border-white/[0.08]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-sm text-[#111111] dark:text-[#EDEDED]">
                      {isRtl ? 'أضف تقييمك للمنتج' : 'Add Your Review'}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#09655b] dark:text-[#5eead4] bg-[#e6f4f2] dark:bg-[#0b7f73]/25 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" />
                      {isRtl ? 'شراء مؤكد:' : 'Verified order:'} {eligibleOrderForReview.orderNumber}
                    </span>
                  </div>

                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`${formatWesternNumber(star)} ${isRtl ? 'نجوم' : 'stars'}`}
                      className="w-11 h-11 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center transition-colors duration-150 cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= reviewRating
                            ? 'fill-[#ffb400] text-[#ffb400]'
                            : 'text-neutral-300 dark:text-neutral-600'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-[#111111] dark:text-[#EDEDED] ms-2 tabular-nums">
                    {formatWesternNumber(reviewRating)}/5
                  </span>
                </div>

                <textarea
                  ref={commentTextareaRef}
                  rows={3}
                  required
                  maxLength={1000}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={
                    isRtl
                      ? 'اكتب تعليقك ورأيك في المنتج...'
                      : 'Share your thoughts and review about this product...'
                  }
                  className="w-full px-4 py-3 rounded-[14px] bg-white dark:bg-[#1D1D26] border border-black/10 dark:border-white/15 text-sm text-[#111111] dark:text-[#EDEDED] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#0b7f73]"
                />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="min-h-[44px] px-6 py-2.5 rounded-[14px] bg-[#ffb400] hover:bg-[#e5a200] text-[#111111] text-sm font-bold transition-colors duration-150 cursor-pointer disabled:opacity-60"
                    >
                      {submittingReview
                        ? isRtl
                          ? 'جاري الإرسال...'
                          : 'Submitting...'
                        : isRtl
                        ? 'إرسال التقييم'
                        : 'Submit Review'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-[18px] bg-[#f4f7f6] dark:bg-[#252531] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
                  <p className="text-xs sm:text-sm font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                    {hasAlreadyReviewedProduct
                      ? isRtl
                        ? 'لقد قمت بتقييم هذا المنتج مسبقاً (تقييم واحد لكل منتج).'
                        : 'You have already reviewed this product (one review per user per product).'
                      : isRtl
                      ? 'يتاح التقييم فقط بعد استلام طلب يحتوي على هذا المنتج (تقييم واحد لكل عميل).'
                      : 'Reviews are available only after a delivered order containing this product (one review per customer).'}
                  </p>
                </div>
              )
            ) : (
              <div className="rounded-[18px] bg-[#f4f7f6] dark:bg-[#252531] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border border-black/[0.06] dark:border-white/[0.08]">
                <div className="space-y-0.5">
                  <p className="font-bold text-sm text-[#111111] dark:text-[#EDEDED]">
                    {isRtl ? 'أضف تقييمك للمنتج' : 'Rate & Review This Product'}
                  </p>
                  <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    {isRtl
                      ? 'سجّل الدخول بحسابك لإضافة تقييم (1–5 نجوم) وكتابة تعليقك.'
                      : 'Sign in to leave a 1–5 star rating and share your review.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('auth')}
                  className="min-h-[44px] px-5 py-2.5 rounded-[14px] bg-[#111111] hover:bg-[#262624] dark:bg-[#ffb400] dark:hover:bg-[#e5a200] text-white dark:text-[#111111] text-xs font-bold transition-colors duration-150 cursor-pointer"
                >
                  {isRtl ? 'تسجيل الدخول للتقييم' : 'Sign In to Review'}
                </button>
              </div>
            )}

            {/* Approved Review Cards */}
            {loadingReviews ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-[16px] bg-[#f4f7f6] dark:bg-[#252531] animate-pulse"
                  />
                ))}
              </div>
            ) : approvedReviews.length === 0 ? (
              <div className="rounded-[16px] border border-dashed border-black/15 dark:border-white/15 p-6 text-center text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA]">
                {isRtl
                  ? 'لا توجد تقييمات منشورة لهذا المنتج بعد. كن أول من يقيّمه!'
                  : 'No published reviews for this product yet. Be the first to review!'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {approvedReviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-[16px] border border-black/[0.08] dark:border-white/[0.08] bg-[#f4f7f6] dark:bg-[#252531] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#111111] dark:text-[#EDEDED]">
                          {rev.customerName}
                        </span>
                        {rev.orderId && rev.orderId !== 'general' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e6f4f2] dark:bg-[#0b7f73]/25 text-[#09655b] dark:text-[#5eead4] text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            {isRtl ? 'شراء مؤكد' : 'Verified Purchase'}
                          </span>
                        )}
                      </div>
                      {formatReviewDate(rev.createdAt) && (
                        <span className="text-[11px] text-[#71717A] dark:text-[#848494] tabular-nums">
                          {formatReviewDate(rev.createdAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5" aria-label={`${rev.rating} / 5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.rating
                              ? 'fill-[#ffb400] text-[#ffb400]'
                              : 'text-neutral-300 dark:text-neutral-600'
                          }`}
                        />
                      ))}
                    </div>

                    <p className="text-xs sm:text-sm text-[#3f3f46] dark:text-[#D4D4D8] leading-[1.75]">
                      {rev.comment}
                    </p>

                    {rev.adminReply && (
                      <div className="rounded-[12px] bg-white dark:bg-[#1D1D26] border border-black/[0.06] dark:border-white/[0.08] p-3 flex items-start gap-2 text-xs">
                        <MessageSquareReply className="w-4 h-4 text-[#0b7f73] dark:text-[#2dd4bf] shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <span className="font-bold text-[#111111] dark:text-[#EDEDED] block">
                            {isRtl ? 'رد إدارة المتجر' : 'Store Reply'}
                          </span>
                          <p className="text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                            {rev.adminReply}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({
                            targetType: 'review',
                            targetId: rev.id,
                            targetLabel: `${rev.customerName}: ${rev.comment.slice(0, 80)}`,
                            targetOwnerId: rev.userId,
                            productId: rev.productId,
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Flag className="w-3 h-3" />
                        <span>{isRtl ? 'إبلاغ عن التقييم' : 'Report review'}</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'shipping' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[16px] bg-[#f4f7f6] dark:bg-[#252531] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#0b7f73] dark:text-[#2dd4bf] font-bold text-sm">
                <Truck className="w-4 h-4" />
                <span>{isRtl ? 'معلومات التوصيل' : 'Delivery Coverage'}</span>
              </div>
              <p className="text-xs sm:text-sm leading-[1.8] text-[#3f3f46] dark:text-[#D4D4D8]">
                {isRtl
                  ? `التوصيل إلى ${selectedCountry.nameAr}${
                      selectedZone ? ` (${selectedZone})` : ''
                    } خلال 1 إلى 3 أيام عمل. رسوم الشحن: ${
                      effectiveShippingFee === 0
                        ? 'مجاني'
                        : formatWesternPrice(effectiveShippingFee)
                    }.`
                  : `Delivery to ${selectedCountry.nameEn}${
                      selectedZone ? ` (${selectedZone})` : ''
                    } within 1–3 business days. Shipping fee: ${
                      effectiveShippingFee === 0
                        ? 'Free'
                        : formatWesternPrice(effectiveShippingFee)
                    }.`}
              </p>
              {effectiveFreeShippingThreshold > 0 && (
                <p className="text-xs font-bold text-[#0b7f73] dark:text-[#2dd4bf] tabular-nums">
                  {isRtl
                    ? `شحن مجاني للطلبات فوق ${formatWesternPrice(effectiveFreeShippingThreshold)}`
                    : `Free shipping on orders above ${formatWesternPrice(
                        effectiveFreeShippingThreshold
                      )}`}
                </p>
              )}
            </div>

            <div className="rounded-[16px] bg-[#f4f7f6] dark:bg-[#252531] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#0b7f73] dark:text-[#2dd4bf] font-bold text-sm">
                <Banknote className="w-4 h-4" />
                <span>{isRtl ? 'الدفع عند الاستلام' : 'Cash on Delivery'}</span>
              </div>
              <p className="text-xs sm:text-sm leading-[1.8] text-[#3f3f46] dark:text-[#D4D4D8]">
                {isRtl
                  ? 'يمكنك فحص الشحنة والدفع نقداً عند الاستلام أو باستخدام طرق الدفع المتاحة عند إتمام الطلب.'
                  : 'Pay cash upon delivery after verifying your shipment, or use any enabled checkout method.'}
              </p>
            </div>

            <div className="rounded-[16px] bg-[#f4f7f6] dark:bg-[#252531] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#0b7f73] dark:text-[#2dd4bf] font-bold text-sm">
                <RotateCcw className="w-4 h-4" />
                <span>{isRtl ? 'سياسة الاسترجاع والاستبدال' : 'Returns & Exchanges'}</span>
              </div>
              <p className="text-xs sm:text-sm leading-[1.8] text-[#3f3f46] dark:text-[#D4D4D8]">
                {isRtl
                  ? 'استرجاع أو استبدال سهل خلال 14 يوماً من تاريخ الاستلام بشرط بقاء المنتج بحالته الأصلية وتغليفه.'
                  : 'Hassle-free returns or exchanges within 14 days of delivery, provided the item is unused and in original packaging.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );

  const renderSimilarProducts = () => {
    if (similarProducts.length === 0) return null;
    const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
    const NextIcon = isRtl ? ChevronLeft : ChevronRight;
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-lg sm:text-xl text-[#111111] dark:text-[#EDEDED]">
            {isRtl ? 'منتجات مشابهة' : 'Similar Products'}
          </h2>
          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollSimilarCarousel('prev')}
              aria-label={isRtl ? 'السابق' : 'Previous similar products'}
              className="w-11 h-11 rounded-full bg-white dark:bg-[#1D1D26] border border-black/10 dark:border-white/15 hover:border-[#0b7f73] text-[#111111] dark:text-[#EDEDED] flex items-center justify-center transition-colors duration-150 cursor-pointer"
            >
              <PrevIcon className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollSimilarCarousel('next')}
              aria-label={isRtl ? 'التالي' : 'Next similar products'}
              className="w-11 h-11 rounded-full bg-white dark:bg-[#1D1D26] border border-black/10 dark:border-white/15 hover:border-[#0b7f73] text-[#111111] dark:text-[#EDEDED] flex items-center justify-center transition-colors duration-150 cursor-pointer"
            >
              <NextIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div
          ref={similarCarouselRef}
          className="flex items-stretch gap-3.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar"
        >
          {similarProducts.map((sim) => {
            const simDiscount =
              sim.compareAtPrice && sim.compareAtPrice > sim.price
                ? Math.round(((sim.compareAtPrice - sim.price) / sim.compareAtPrice) * 100)
                : 0;
            return (
              <div
                key={sim.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenSimilarProduct(sim)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenSimilarProduct(sim);
                  }
                }}
                className="group w-[176px] sm:w-[224px] shrink-0 snap-start bg-white dark:bg-[#1D1D26] rounded-[18px] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_6px_20px_-8px_rgba(17,17,17,0.08)] dark:shadow-none p-3 text-start flex flex-col justify-between gap-2.5 overflow-hidden hover:border-[#0b7f73]/50 transition-all duration-150 cursor-pointer"
              >
                <div className="space-y-2.5 w-full min-w-0">
                  <div className="relative w-full aspect-square rounded-[12px] bg-white overflow-hidden">
                    <SneakerImage
                      src={sim.images[0] || ''}
                      alt={sim.name}
                      fallbackLabel={sim.name}
                      noDim
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                    />
                    {simDiscount > 0 && (
                      <span className="absolute top-2 start-2 px-2 py-0.5 rounded-[8px] bg-[#0b7f73] text-white text-[10px] font-bold tabular-nums">
                        -{formatWesternNumber(simDiscount)}%
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <span className="block text-[11px] font-semibold text-[#52525B] dark:text-[#A1A1AA] truncate">
                      {getCategoryLabel(sim.categoryId || sim.category)}
                    </span>
                    <h3 className="font-bold text-xs sm:text-sm text-[#111111] dark:text-[#EDEDED] line-clamp-2 break-words leading-snug">
                      {sim.name}
                    </h3>
                  </div>
                </div>

                <div className="flex items-baseline gap-2 flex-wrap pt-1 w-full">
                  <span className="font-extrabold text-sm sm:text-base text-[#0b7f73] dark:text-[#2dd4bf] tabular-nums">
                    {formatWesternPrice(sim.price)}
                  </span>
                  {sim.compareAtPrice && sim.compareAtPrice > sim.price && (
                    <span className="text-[11px] text-[#71717A] dark:text-[#848494] line-through tabular-nums">
                      {formatWesternPrice(sim.compareAtPrice)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div
      ref={scrollContainerRef}
      style={cairoFontStyle}
      className="w-full h-full bg-[#f4f7f6] dark:bg-[#121217] overflow-y-auto text-[#111111] dark:text-[#EDEDED]"
    >
      {/* ===================== MOBILE VIEW (< 768px) ===================== */}
      <div className="md:hidden min-h-full flex flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-3 bg-white/[0.98] dark:bg-[#1D1D26]/[0.98] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            aria-label={t.product.back}
            className="w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#EDEDED] hover:bg-black/5 dark:hover:bg-white/10 transition-colors duration-150 cursor-pointer"
          >
            <BackIcon className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => navigate('home')}
            className="min-h-[44px] px-3 flex items-center justify-center font-extrabold text-lg text-[#111111] dark:text-[#EDEDED] cursor-pointer"
          >
            {brandName}
          </button>

          <button
            type="button"
            onClick={() => navigate('cart')}
            aria-label={t.nav.cart}
            className="relative w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#EDEDED] hover:bg-black/5 dark:hover:bg-white/10 transition-colors duration-150 cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute top-1.5 end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ffb400] text-[#111111] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                {formatWesternNumber(cartCount)}
              </span>
            )}
          </button>
        </header>

        {/* Mobile Full-Width Swipeable Gallery */}
        <div
          ref={mobileGalleryRef}
          onTouchStart={handleGalleryTouchStart}
          onTouchMove={handleGalleryTouchMove}
          onTouchEnd={handleGalleryTouchEnd}
          onTouchCancel={handleGalleryTouchEnd}
          onClick={() => {
            if (didGallerySwipeRef.current) return;
            setIsLightboxOpen(true);
          }}
          className="relative w-full aspect-square bg-white overflow-hidden select-none touch-pan-y cursor-zoom-in"
        >
          <div
            style={{
              transform: `translate3d(calc(${(isRtl ? 1 : -1) * safeImageIdx * 100}% + ${galleryDragOffsetX}px), 0, 0)`,
              transition: isGalleryDragging
                ? 'none'
                : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
            className="flex w-full h-full"
          >
            {galleryItems.map((item, idx) => {
              const isActive = idx === safeImageIdx;
              return (
                <div
                  key={`mob-main-${item.idx}-${idx}`}
                  className="w-full h-full shrink-0"
                >
                  <SneakerImage
                    src={item.src}
                    alt={hasColors ? `${product.name} — ${activeColor?.name}` : product.name}
                    fallbackLabel={product.name}
                    loading={isActive || Math.abs(idx - safeImageIdx) <= 1 ? 'eager' : 'lazy'}
                    noDim
                    className="w-full h-full object-contain"
                  />
                </div>
              );
            })}
          </div>

          {/* Floating Round White Heart Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void toggleWishlist(product.id);
            }}
            aria-label={
              isWishlisted
                ? isRtl
                  ? 'إزالة من المفضلة'
                  : 'Remove from wishlist'
                : isRtl
                ? 'إضافة إلى المفضلة'
                : 'Add to wishlist'
            }
            aria-pressed={isWishlisted}
            className="absolute top-3 end-3 z-20 w-[44px] h-[44px] rounded-full bg-white dark:bg-[#1D1D26] shadow-[0_4px_14px_rgba(0,0,0,0.16)] flex items-center justify-center transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            <Heart
              className={`w-5 h-5 transition-colors duration-150 ${
                isWishlisted
                  ? 'fill-[#ef4444] text-[#ef4444]'
                  : 'text-[#111111] dark:text-[#EDEDED]'
              }`}
            />
          </button>

          {/* Image Counter Badge (replaces dots indicator) */}
          {galleryItems.length > 1 && (
            <div
              dir="ltr"
              aria-live="polite"
              className="absolute bottom-3 start-3 z-20 px-2.5 py-1 rounded-full bg-white/95 border border-black/15 shadow-[0_2px_10px_rgba(0,0,0,0.12)] text-[#111111] text-xs font-extrabold tabular-nums pointer-events-none"
            >
              {formatWesternNumber(safeImageIdx + 1)} / {formatWesternNumber(galleryItems.length)}
            </div>
          )}
        </div>

        {/* Mobile Thumbnails Row (all images + optional video thumbnail; hidden only when 1 image and no video) */}
        {(galleryItems.length > 1 || Boolean(youtubeVideoId)) && (
          <div className="bg-[#f4f7f6] dark:bg-[#191921] px-4 pt-[10px] pb-[30px]">
            <div
              ref={mobileThumbRowRef}
              dir={isRtl ? 'rtl' : 'ltr'}
              className="flex items-center gap-[10px] overflow-x-auto snap-x snap-mandatory py-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
            >
              {galleryItems.map((thumb, idx) => {
                const isSelected = idx === safeImageIdx;
                return (
                  <button
                    key={`mob-thumb-${thumb.idx}-${idx}`}
                    ref={(el) => {
                      mobileThumbRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => handleSelectThumbnail(idx, thumb.colorIdx)}
                    aria-label={
                      isRtl
                        ? `صورة ${formatWesternNumber(idx + 1)} من ${formatWesternNumber(
                            galleryItems.length
                          )}`
                        : `Image ${formatWesternNumber(idx + 1)} of ${formatWesternNumber(
                            galleryItems.length
                          )}`
                    }
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-16 h-16 aspect-square shrink-0 snap-center rounded-[12px] overflow-hidden bg-white transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'border-2 border-[#0b7f73] dark:border-[#2dd4bf] opacity-100'
                        : 'border border-black/15 dark:border-white/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SneakerImage
                      src={thumb.src}
                      alt={`${product.name} ${formatWesternNumber(idx + 1)}`}
                      noDim
                      className="w-full h-full object-contain"
                    />
                  </button>
                );
              })}

              {youtubeVideoId && (
                <button
                  ref={mobileVideoThumbRef}
                  type="button"
                  onClick={() => openVideoModal(mobileVideoThumbRef.current)}
                  aria-label={isRtl ? 'تشغيل فيديو المنتج' : 'Play product video'}
                  className="group relative w-16 h-16 shrink-0 snap-center rounded-[12px] overflow-hidden bg-[#111114] border border-black/15 dark:border-white/20 hover:border-[#FEB401] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEB401] transition-all duration-150 cursor-pointer"
                >
                  <img
                    src={getYouTubeThumbnailUrl(youtubeVideoId)}
                    alt={isRtl ? `${product.name} - فيديو` : `${product.name} - Video`}
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-200"
                    loading="lazy"
                    decoding="async"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center"
                  >
                    <span className="w-7 h-7 rounded-full bg-black/70 border border-white/30 text-white group-hover:bg-[#FEB401] group-hover:text-[#111114] flex items-center justify-center shadow-sm transition-colors">
                      <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 inset-x-1 flex justify-center pointer-events-none"
                  >
                    <span className="px-1.5 py-[1px] rounded bg-black/75 text-white text-[9px] font-bold leading-tight">
                      {isRtl ? 'فيديو' : 'Video'}
                    </span>
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Mobile Overlapping Details Card (-20px, 24px rounded top corners) */}
        <div className="-mt-[20px] relative z-10 rounded-t-[24px] bg-white dark:bg-[#1D1D26] px-4 pt-6 pb-6 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] dark:shadow-none space-y-4">
          {renderBadges()}

          <h1 className="text-[22px] sm:text-[24px] font-bold leading-[1.35] text-[#111111] dark:text-[#EDEDED] break-words [text-wrap:balance]">
            {product.name}
          </h1>

          {renderRatingRow()}

          {renderPriceBlock('mobile')}

          {shortDescription && (
            <p className="text-sm leading-[1.8] text-[#4b5563] dark:text-[#A1A1AA]">
              {shortDescription}
            </p>
          )}

          {renderColorSelector()}

          {renderSizeSelector('mobile')}

          {renderQuantitySelector()}

          {/* Primary Yellow CTA (observed by IntersectionObserver) */}
          <button
            ref={mobileAddCtaRef}
            type="button"
            disabled={product.stock <= 0 || adding}
            onClick={() => void handleAddToBag()}
            className={`w-full h-[52px] rounded-[14px] font-bold text-[15px] flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer ${
              product.stock <= 0
                ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                : addedSuccess
                ? 'bg-[#0b7f73] text-white'
                : 'bg-[#ffb400] hover:bg-[#e5a200] text-[#111111]'
            }`}
          >
            {renderAddToBagContent()}
          </button>

          {/* Green Solid WhatsApp CTA */}
          {whatsappUrl && product.stock > 0 && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-[50px] rounded-[14px] bg-[#1a7f4b] hover:bg-[#15693d] text-white font-bold text-[15px] flex items-center justify-center gap-2 transition-colors duration-150"
            >
              <MessageCircle className="w-5 h-5" />
              <span>{isRtl ? 'اطلب عبر واتساب' : 'Order via WhatsApp'}</span>
            </a>
          )}

          {renderTrustStrip()}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
            {product.merchantId && product.merchantId !== 'store' ? (
              <div className="flex items-center gap-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span className="font-semibold text-[#111111] dark:text-[#EDEDED]">
                  {product.merchantName || (isRtl ? 'تاجر' : 'Merchant')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      targetType: 'merchant',
                      targetId: product.merchantId!,
                      targetLabel: product.merchantName || product.merchantId!,
                      targetOwnerId: product.merchantId,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  <Flag className="w-3 h-3" />
                  <span>{isRtl ? 'إبلاغ عن التاجر' : 'Report merchant'}</span>
                </button>
              </div>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() =>
                setReportTarget({
                  targetType: 'product',
                  targetId: product.id,
                  targetLabel: product.name,
                  targetOwnerId: product.merchantId,
                  productId: product.id,
                })
              }
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              <Flag className="w-3 h-3" />
              <span>{isRtl ? 'إبلاغ عن المنتج' : 'Report product'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Tabs + Similar Products */}
        <div className="px-4 mt-4 space-y-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          {renderTabsSection()}
          {renderSimilarProducts()}
        </div>

        {/* Mobile Sticky Bottom Bar (shown when in-card Add to Bag scrolls out of view) */}
        {!isMobileCtaVisible && (
          <div className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white/[0.98] dark:bg-[#1D1D26]/[0.98] border-t border-black/[0.08] dark:border-white/[0.1] px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,0.08)] flex items-center justify-between gap-3">
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-[11px] font-semibold text-[#52525B] dark:text-[#A1A1AA] truncate">
                {product.name}
              </span>
              <span className="text-lg font-extrabold text-[#0b7f73] dark:text-[#2dd4bf] tabular-nums leading-tight">
                {formatWesternPrice(product.price)}
              </span>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0 || adding}
              onClick={() => void handleAddToBag()}
              className={`h-[44px] px-5 rounded-[12px] font-bold text-sm flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 cursor-pointer ${
                product.stock <= 0
                  ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                  : addedSuccess
                  ? 'bg-[#0b7f73] text-white'
                  : 'bg-[#ffb400] hover:bg-[#e5a200] text-[#111111]'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {product.stock <= 0
                  ? t.product.outOfStockBtn
                  : addedSuccess
                  ? isRtl
                    ? 'تمت الإضافة'
                    : 'Added'
                  : isRtl
                  ? 'أضف إلى الحقيبة'
                  : 'Add to Bag'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ===================== DESKTOP VIEW (>= 768px) ===================== */}
      <div className="hidden md:block max-w-[1200px] mx-auto px-6 py-6 lg:py-8 space-y-6">
        {/* Breadcrumb: Home / Category / Subcategory */}
        <nav
          aria-label={isRtl ? 'مسار التنقل' : 'Breadcrumb'}
          className="flex items-center flex-wrap gap-2 text-xs sm:text-sm font-semibold text-[#52525B] dark:text-[#A1A1AA]"
        >
          <button
            type="button"
            onClick={() => navigate('home')}
            className="hover:text-[#0b7f73] dark:hover:text-[#2dd4bf] transition-colors duration-150 cursor-pointer py-1"
          >
            {isRtl ? 'الرئيسية' : 'Home'}
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => selectDepartment(categoryNavId, { navigateTo: 'collections' })}
            className="hover:text-[#0b7f73] dark:hover:text-[#2dd4bf] transition-colors duration-150 cursor-pointer py-1"
          >
            {categoryLabel}
          </button>
          {product.subcategory && (
            <>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() =>
                  selectDepartment(categoryNavId, {
                    navigateTo: 'collections',
                    subcategory: product.subcategory,
                  })
                }
                className="text-[#111111] dark:text-[#EDEDED] hover:text-[#0b7f73] dark:hover:text-[#2dd4bf] transition-colors duration-150 cursor-pointer py-1"
              >
                {product.subcategory}
              </button>
            </>
          )}
        </nav>

        {/* Main Two-Column Rounded White Card */}
        <section className="bg-white dark:bg-[#1D1D26] rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_12px_36px_-10px_rgba(17,17,17,0.08)] dark:shadow-none p-6 lg:p-8">
          <div className="grid grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Column 1: Gallery + 4 Thumbnails */}
            <div className="col-span-6 space-y-3.5">
              <div
                onMouseMove={handleGalleryMouseMove}
                onMouseLeave={() => setZoomOrigin(undefined)}
                onClick={() => setIsLightboxOpen(true)}
                className="group relative w-full max-w-[520px] mx-auto aspect-square rounded-[20px] bg-white overflow-hidden cursor-zoom-in"
              >
                <div
                  style={{
                    transform: `translate3d(${(isRtl ? 1 : -1) * safeImageIdx * 100}%, 0, 0)`,
                    transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
                    willChange: 'transform',
                  }}
                  className="flex w-full h-full"
                >
                  {galleryItems.map((item, idx) => (
                    <div key={`desk-main-${item.idx}-${idx}`} className="w-full h-full shrink-0">
                      <SneakerImage
                        src={item.src}
                        alt={hasColors ? `${product.name} — ${activeColor?.name}` : product.name}
                        fallbackLabel={product.name}
                        loading={idx === safeImageIdx ? 'eager' : 'lazy'}
                        noDim
                        style={zoomOrigin ? { transformOrigin: zoomOrigin } : undefined}
                        className="w-full h-full object-contain transition-transform duration-200 ease-out group-hover:scale-110"
                      />
                    </div>
                  ))}
                </div>

                {galleryItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepDesktopGallery(-1);
                      }}
                      aria-label={isRtl ? 'الصورة السابقة' : 'Previous image'}
                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 absolute start-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
                    >
                      {isRtl ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepDesktopGallery(1);
                      }}
                      aria-label={isRtl ? 'الصورة التالية' : 'Next image'}
                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 absolute end-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
                    >
                      {isRtl ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                    </button>
                  </>
                )}
              </div>

              {desktopThumbnails.length > 0 && (() => {
                const hasOverflowingDesktopThumbs =
                  desktopThumbnails.length + (youtubeVideoId ? 1 : 0) > 4;
                const desktopThumbWidthClass = hasOverflowingDesktopThumbs
                  ? 'w-[calc((100%-2.25rem)/4)] min-w-[76px] shrink-0 snap-start'
                  : '';
                return (
                  <div
                    className={
                      hasOverflowingDesktopThumbs
                        ? 'flex items-center gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]'
                        : 'grid grid-cols-4 gap-3'
                    }
                  >
                    {desktopThumbnails.map((thumb, idx) => {
                      const isColorPadded = hasColors && galleryItems.length < desktopThumbnails.length;
                      const isSelected = isColorPadded
                        ? selectedColorIdx === thumb.colorIdx
                        : safeImageIdx === thumb.idx;
                      return (
                        <button
                          key={`desk-thumb-${thumb.idx}-${idx}`}
                          type="button"
                          onClick={() => handleSelectThumbnail(thumb.idx, thumb.colorIdx)}
                          aria-label={
                            isRtl
                              ? `عرض الصورة ${formatWesternNumber(idx + 1)}`
                              : `View thumbnail ${formatWesternNumber(idx + 1)}`
                          }
                          aria-pressed={isSelected}
                          className={`${desktopThumbWidthClass} aspect-square rounded-[14px] bg-white overflow-hidden border-2 transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? 'border-[#0b7f73] dark:border-[#2dd4bf] ring-2 ring-[#0b7f73]/20'
                              : 'border-transparent hover:border-black/15 dark:hover:border-white/20 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <SneakerImage
                            src={thumb.src}
                            alt={`${product.name} ${formatWesternNumber(idx + 1)}`}
                            noDim
                            className="w-full h-full object-contain"
                          />
                        </button>
                      );
                    })}

                    {youtubeVideoId && (
                      <button
                        ref={desktopVideoThumbRef}
                        type="button"
                        onClick={() => openVideoModal(desktopVideoThumbRef.current)}
                        aria-label={isRtl ? 'تشغيل فيديو المنتج' : 'Play product video'}
                        className={`${desktopThumbWidthClass} group relative aspect-square rounded-[14px] bg-[#111114] overflow-hidden border-2 border-black/15 dark:border-white/20 hover:border-[#FEB401] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEB401] transition-all duration-150 cursor-pointer`}
                      >
                        <img
                          src={getYouTubeThumbnailUrl(youtubeVideoId)}
                          alt={isRtl ? `${product.name} - فيديو` : `${product.name} - Video`}
                          className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-200"
                          loading="lazy"
                          decoding="async"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center"
                        >
                          <span className="w-9 h-9 rounded-full bg-black/70 border border-white/30 text-white group-hover:bg-[#FEB401] group-hover:text-[#111114] flex items-center justify-center shadow-md transition-colors">
                            <Play className="w-4 h-4 fill-current ms-0.5" />
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1.5 inset-x-1.5 flex justify-center pointer-events-none"
                        >
                          <span className="px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold leading-tight">
                            {isRtl ? 'فيديو' : 'Video'}
                          </span>
                        </span>
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Column 2: Details */}
            <div className="col-span-6 min-w-0 flex flex-col gap-4">
              {renderBadges()}

              <h1 className="text-[28px] lg:text-[34px] font-bold leading-[1.28] text-[#111111] dark:text-[#EDEDED] break-words [text-wrap:balance]">
                {product.name}
              </h1>

              {renderRatingRow()}

              {renderPriceBlock('desktop')}

              {shortDescription && (
                <p className="text-[15px] leading-[1.8] text-[#4b5563] dark:text-[#A1A1AA]">
                  {shortDescription}
                </p>
              )}

              {renderColorSelector()}

              {renderSizeSelector('desktop')}

              {renderQuantitySelector()}

              {/* Buttons Row: Yellow Add to Bag (56px, full width) + Round Heart Button */}
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={product.stock <= 0 || adding}
                  onClick={() => void handleAddToBag()}
                  className={`flex-1 h-[56px] rounded-[16px] font-bold text-base flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer ${
                    product.stock <= 0
                      ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                      : addedSuccess
                      ? 'bg-[#0b7f73] text-white'
                      : 'bg-[#ffb400] hover:bg-[#e5a200] text-[#111111]'
                  }`}
                >
                  {renderAddToBagContent()}
                </button>

                <button
                  type="button"
                  onClick={() => void toggleWishlist(product.id)}
                  aria-label={
                    isWishlisted
                      ? isRtl
                        ? 'إزالة من المفضلة'
                        : 'Remove from wishlist'
                      : isRtl
                      ? 'إضافة إلى المفضلة'
                      : 'Add to wishlist'
                  }
                  aria-pressed={isWishlisted}
                  className={`w-[56px] h-[56px] rounded-full border flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer ${
                    isWishlisted
                      ? 'border-[#ef4444]/40 bg-red-50 dark:bg-red-500/15'
                      : 'border-black/15 dark:border-white/15 bg-white dark:bg-[#252531] hover:border-[#0b7f73]'
                  }`}
                >
                  <Heart
                    className={`w-6 h-6 transition-colors duration-150 ${
                      isWishlisted
                        ? 'fill-[#ef4444] text-[#ef4444]'
                        : 'text-[#111111] dark:text-[#EDEDED]'
                    }`}
                  />
                </button>
              </div>

              {/* Green Solid WhatsApp Button (52px) */}
              {whatsappUrl && product.stock > 0 && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-[52px] rounded-[16px] bg-[#1a7f4b] hover:bg-[#15693d] text-white font-bold text-[15px] flex items-center justify-center gap-2 transition-colors duration-150"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>{isRtl ? 'اطلب عبر واتساب' : 'Order via WhatsApp'}</span>
                </a>
              )}

              {renderTrustStrip()}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                {product.merchantId && product.merchantId !== 'store' ? (
                  <div className="flex items-center gap-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    <Store className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-semibold text-[#111111] dark:text-[#EDEDED]">
                      {product.merchantName || (isRtl ? 'تاجر' : 'Merchant')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({
                          targetType: 'merchant',
                          targetId: product.merchantId!,
                          targetLabel: product.merchantName || product.merchantId!,
                          targetOwnerId: product.merchantId,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <Flag className="w-3 h-3" />
                      <span>{isRtl ? 'إبلاغ عن التاجر' : 'Report merchant'}</span>
                    </button>
                  </div>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      targetType: 'product',
                      targetId: product.id,
                      targetLabel: product.name,
                      targetOwnerId: product.merchantId,
                      productId: product.id,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  <Flag className="w-3 h-3" />
                  <span>{isRtl ? 'إبلاغ عن المنتج' : 'Report product'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Below Card: Tabs */}
        {renderTabsSection()}

        {/* Bottom: Similar Products Carousel */}
        {renderSimilarProducts()}
      </div>

      {/* In-App Product YouTube Video Modal */}
      <AnimatePresence>
        {isVideoModalOpen && youtubeVideoId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeVideoModal();
              }
            }}
            className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xs"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="product-video-modal-title"
              dir={isRtl ? 'rtl' : 'ltr'}
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="w-full max-w-[900px] rounded-[20px] bg-[#141418] border border-white/15 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-[#1B1B22]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[#FEB401] text-[#111114] flex items-center justify-center shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="product-video-modal-title"
                      className="text-sm font-bold text-white truncate"
                    >
                      {isRtl ? 'فيديو المنتج على الطبيعة' : 'Product Video Preview'}
                    </h2>
                    <p className="text-[11px] text-white/65 truncate">{product.name}</p>
                  </div>
                </div>

                <button
                  ref={videoModalCloseBtnRef}
                  type="button"
                  onClick={closeVideoModal}
                  aria-label={isRtl ? 'إغلاق الفيديو' : 'Close video'}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#FEB401] text-white hover:text-[#111114] flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEB401]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative w-full aspect-video bg-black">
                <iframe
                  src={getYouTubeEmbedUrl(youtubeVideoId)}
                  title={isRtl ? `فيديو ${product.name}` : `${product.name} video`}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <ImageLightbox
        isOpen={isLightboxOpen}
        images={galleryItems.map((g) => g.src)}
        initialIndex={safeImageIdx}
        alt={hasColors ? `${product.name} — ${activeColor?.name}` : product.name}
        onClose={() => setIsLightboxOpen(false)}
        onIndexChange={(idx) => {
          shouldScrollMobileThumbRef.current = true;
          setSelectedImageIdx(idx);
        }}
      />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
};
