import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Heart,
  MessageCircle,
  MessageSquareReply,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  fetchApprovedProductReviews,
  fetchUserProductReviews,
  submitProductReview,
} from '../services/firestoreService';
import { ProductReview } from '../types/store';
import {
  getDefaultCartVariant,
  getMeaningfulProductColors,
  getMeaningfulProductSizes,
  getVisibleSpecsForProduct,
  resolveCategoryFields,
  resolveCategoryForProduct,
} from '../utils/categoryFields';
import { getContrastTextColor } from '../utils/brandTheme';
import { getProductCardTheme } from '../utils/sneakerCutout';
import { buildWhatsAppUrl, formatProductWhatsAppMessage } from '../utils/whatsapp';
import { SneakerImage } from './SneakerImage';

export const ProductDetailsPage: React.FC = () => {
  const {
    products,
    categories,
    selectedProductId,
    layoutOrigin,
    wishlistIds,
    toggleWishlist,
    addToCart,
    getCategoryLabel,
    formatPrice,
    navigate,
    goBack,
    cartCount,
    selectedCountry,
    selectedZone,
    storeConfig,
    user,
    userProfile,
    orders,
    showToast,
    t,
    isRtl,
    theme,
  } = useStore();

  const product = products.find((p) => p.id === selectedProductId) || products[0];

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
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  const [approvedReviews, setApprovedReviews] = useState<ProductReview[]>([]);
  const [myReviews, setMyReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const reviewsSectionRef = useRef<HTMLElement | null>(null);
  const commentTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setSelectedSize(defaultVariant.size);
    setSelectedColorIdx(0);
    setExpandedDesc(false);
    setAddedSuccess(false);
    setReviewRating(5);
    setReviewComment('');
  }, [defaultVariant.size, product?.id]);

  useEffect(() => {
    if (!product?.id) return;
    let active = true;
    setLoadingReviews(true);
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
    return () => {
      active = false;
    };
  }, [product?.id, user?.uid]);

  const productIndex = useMemo(
    () => Math.max(0, products.findIndex((p) => p.id === product?.id)),
    [product?.id, products]
  );

  if (!product) {
    return (
      <div className="fixed inset-0 z-50 bg-[var(--bg-primary)] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="font-display font-bold text-xl text-[var(--text-primary)]">{t.product.notFound}</p>
        <button
          type="button"
          onClick={() => navigate('collections')}
          className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
        >
          {t.product.backToCollections}
        </button>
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

  const displayedSizes = useMemo(() => {
    return [...meaningfulSizes].sort((a, b) => {
      const na = parseFloat(a);
      const nb = parseFloat(b);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
  }, [meaningfulSizes]);

  const styleThumbnails = useMemo(() => {
    const imgs = product.images.length > 0 ? product.images : [''];
    const count = hasColors ? Math.max(imgs.length, meaningfulColors.length) : imgs.length;
    return Array.from({ length: count }).map((_, idx) => ({
      idx,
      image: imgs[idx % imgs.length],
      colorIdx: hasColors ? idx % meaningfulColors.length : 0,
      color: hasColors ? meaningfulColors[idx % meaningfulColors.length] : undefined,
    }));
  }, [hasColors, meaningfulColors, product.images]);

  const activeTheme = getProductCardTheme(
    product,
    productIndex,
    selectedColorIdx === 0 && selectedImageIdx === 0
      ? undefined
      : hasColors
      ? activeColor?.hex
      : undefined
  );
  const isLightHero = getContrastTextColor(activeTheme.bg) === '#121211';
  const priceColor = isLightHero
    ? 'var(--text-primary)'
    : theme === 'dark' && getContrastTextColor(activeTheme.accent) === '#FFFFFF'
    ? 'var(--text-primary)'
    : activeTheme.accent;

  const handleSelectThumbnail = (thumb: { idx: number; colorIdx: number }) => {
    setSelectedImageIdx(thumb.idx % Math.max(1, product.images.length));
    if (hasColors) {
      setSelectedColorIdx(thumb.colorIdx);
    }
  };

  const resolvedCartSize = hasSizes
    ? meaningfulSizes.includes(selectedSize)
      ? selectedSize
      : meaningfulSizes[0]
    : defaultVariant.size;

  const handleAddToBag = async () => {
    if (adding || product.stock <= 0) return;
    setAdding(true);
    try {
      await addToCart(product, resolvedCartSize, activeColor, 1);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 1600);
    } finally {
      setAdding(false);
    }
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const brandName = isRtl ? storeConfig.brandNameAr || 'صفقة' : storeConfig.brandNameEn || 'Safqah';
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
      quantity: 1,
      formattedPrice: formatPrice(product.price),
      country: selectedCountry,
      zone: selectedZone,
      customerName: userProfile?.displayName || user?.displayName || '',
      customerPhone: userProfile?.phone || user?.phoneNumber || defaultAddr?.phone || '',
      addressSummary,
    })
  );

  const specRows = getVisibleSpecsForProduct(product, category, isRtl);

  const origin = layoutOrigin || 'carousel';
  const activeImgSrc = product.images[selectedImageIdx] || product.images[0] || '';

  const deliveredOrdersForProduct = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'Delivered' &&
          o.items.some((item) => item.productId === product.id)
      ),
    [orders, product.id]
  );

  const eligibleOrderForReview = useMemo(
    () =>
      deliveredOrdersForProduct.find(
        (o) => !myReviews.some((r) => r.orderId === o.id && r.productId === product.id)
      ) || null,
    [deliveredOrdersForProduct, myReviews, product.id]
  );

  const reviewStats = useMemo(() => {
    if (approvedReviews.length === 0) {
      const fallbackAvg =
        typeof product.rating === 'number' && product.rating > 0
          ? Math.round(product.rating * 10) / 10
          : 0;
      return { avg: fallbackAvg, count: 0 };
    }
    const sum = approvedReviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      avg: Math.round((sum / approvedReviews.length) * 10) / 10,
      count: approvedReviews.length,
    };
  }, [approvedReviews, product.rating]);

  const scrollToReviews = (focusInput = false) => {
    reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusInput && user) {
      setTimeout(() => {
        commentTextareaRef.current?.focus();
      }, 360);
    }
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
    setSubmittingReview(true);
    try {
      const created = await submitProductReview({
        orderId: eligibleOrderForReview?.id || 'general',
        orderNumber: eligibleOrderForReview?.orderNumber || '',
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
    return d.toLocaleDateString(isRtl ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0.99 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      className="fixed inset-0 z-50 bg-[var(--bg-primary)] overflow-y-auto"
    >
      <div className="min-h-screen w-full max-w-5xl mx-auto md:py-6 md:px-6 flex flex-col">
        <div className="flex-1 bg-[var(--bg-card)] md:rounded-[36px] md:shadow-2xl dark:md:shadow-none md:border md:border-[var(--border-color)] overflow-hidden flex flex-col lg:grid lg:grid-cols-12">
          {/* Colorful Curved Hero Section (Morphs from Card Background) */}
          <div className="relative lg:col-span-6 min-h-[340px] sm:min-h-[400px] lg:min-h-[580px] flex flex-col justify-between overflow-visible pb-6">
            {/* Shared-Element Morphing Curved Background */}
            <motion.div
              layoutId={`${origin}-bg-${product.id}`}
              animate={{ background: activeTheme.bgGradient }}
              transition={{
                type: 'spring',
                stiffness: 300,
                damping: 28,
                mass: 0.85,
              }}
              style={{
                borderBottomLeftRadius: '54% 34%',
                borderBottomRightRadius: '54% 34%',
              }}
              className="absolute inset-x-0 top-0 h-[85%] lg:h-full lg:rounded-b-none lg:rounded-e-[44px] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.18)] overflow-hidden"
            >
              <div
                className="absolute -top-20 -end-16 w-60 h-60 rounded-full bg-white/10 pointer-events-none"
                aria-hidden="true"
              />
            </motion.div>

            {/* Top Hero Navigation Bar (Back Left, Heart + Bag Right) */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.06 }}
              className="relative z-20 flex items-center justify-between px-5 pt-5 sm:px-7 sm:pt-7"
            >
              <motion.button
                type="button"
                onClick={goBack}
                whileTap={{ scale: 0.88 }}
                aria-label={t.product.back}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isLightHero
                    ? 'bg-black/10 text-[#121211] hover:bg-black/20'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                <BackIcon className="w-5 h-5" />
              </motion.button>

              <div className="flex items-center gap-2.5">
                <motion.button
                  type="button"
                  onClick={() => navigate('cart')}
                  whileTap={{ scale: 0.9 }}
                  aria-label={t.nav.cart}
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isLightHero
                      ? 'bg-black/10 text-[#121211] hover:bg-black/20'
                      : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  <ShoppingBag className="w-5 h-5" />
                  {cartCount > 0 && (
                    <motion.span
                      key={cartCount}
                      initial={{ scale: 0.5 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                      className="absolute -top-1 -end-1 min-w-[19px] h-[19px] px-1 rounded-full bg-[#121211] text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                    >
                      {cartCount}
                    </motion.span>
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  onClick={() => void toggleWishlist(product.id)}
                  whileTap={{ scale: 0.84 }}
                  aria-label="Toggle favorite"
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isLightHero
                      ? 'bg-black/10 text-[#121211] hover:bg-black/20'
                      : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  <motion.div
                    animate={isWishlisted ? { scale: [1, 1.25, 1] } : { scale: 1 }}
                    transition={{ duration: 0.25 }}
                  >
                    <Heart
                      className={`w-5 h-5 ${
                        isWishlisted
                          ? isLightHero
                            ? 'fill-[#121211] text-[#121211]'
                            : 'fill-white text-white'
                          : isLightHero
                          ? 'text-[#121211]'
                          : 'text-white'
                      }`}
                    />
                  </motion.div>
                </motion.button>
              </div>
            </motion.div>

            {/* Centered Studio Sneaker Frame with Shared-Element Morph */}
            <div className="relative z-20 flex-1 flex items-center justify-center px-6 pt-3 pb-1">
              <motion.div
                layoutId={`${origin}-img-${product.id}`}
                transition={{
                  type: 'spring',
                  stiffness: 300,
                  damping: 28,
                  mass: 0.85,
                }}
                className="relative w-full max-w-[350px] sm:max-w-[390px] aspect-[4/3] rounded-[26px] bg-[var(--bg-secondary)] overflow-hidden shadow-[0_22px_42px_rgba(0,0,0,0.24)] ring-4 ring-white/35 dark:ring-white/10"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeImgSrc}-${selectedColorIdx}`}
                    initial={{ opacity: 0.4, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.4, scale: 0.98 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full h-full"
                  >
                    <SneakerImage
                      src={activeImgSrc}
                      alt={hasColors ? `${product.name} — ${activeColor?.name}` : product.name}
                      fallbackLabel={product.name}
                      className="w-full h-full object-cover select-none"
                    />
                  </motion.div>
                </AnimatePresence>

                <button
                  type="button"
                  onClick={() => scrollToReviews(true)}
                  className="absolute bottom-3 start-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 dark:bg-[var(--bg-elevated)]/95 backdrop-blur-xs shadow-md border border-black/5 dark:border-white/10 text-xs font-bold text-[var(--text-primary)] hover:scale-[1.03] transition-transform cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {reviewStats.avg > 0 ? (
                    <span className="tabular-nums">
                      {reviewStats.avg.toFixed(1)}
                      {reviewStats.count > 0 ? ` (${reviewStats.count})` : ''}
                    </span>
                  ) : (
                    <span>{isRtl ? 'قيّم المنتج' : 'Rate'}</span>
                  )}
                </button>
              </motion.div>
            </div>
          </div>

          {/* White Product Details Section Revealing Smoothly From Bottom */}
          <motion.div
            initial={{ opacity: 0, y: 52 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{
              type: 'spring',
              stiffness: 220,
              damping: 26,
              delay: 0.06,
            }}
            className="lg:col-span-6 px-5 sm:px-8 pb-8 pt-1 lg:pt-8 flex flex-col justify-between gap-6"
          >
            <div className="space-y-5">
              {/* Product Name + Colored Price */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span>
                      {getCategoryLabel(product.categoryId || product.category)}
                      {product.brand ? ` · ${product.brand}` : ''}
                    </span>
                    {product.isDemo && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-[10px] font-bold">
                        {isRtl ? 'منتج تجريبي' : 'Demo'}
                      </span>
                    )}
                  </div>
                  <span className="tabular-nums">
                    {product.stock > 0
                      ? `${product.stock} ${t.product.inStock}`
                      : t.product.soldOut}
                  </span>
                </div>

                <motion.h1
                  layoutId={`${origin}-title-${product.id}`}
                  transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                  className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)] tracking-tight"
                >
                  {product.name}
                </motion.h1>

                {/* Prominent Top Rating Bar */}
                <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => scrollToReviews(false)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50/90 dark:bg-amber-500/10 hover:bg-amber-100/80 dark:hover:bg-amber-500/20 border border-amber-200/80 dark:border-amber-500/25 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= Math.round(reviewStats.avg)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-amber-200 dark:text-amber-500/30'
                          }`}
                        />
                      ))}
                    </div>
                    {reviewStats.avg > 0 ? (
                      <span className="text-xs font-extrabold text-amber-900 dark:text-amber-200 tabular-nums">
                        {reviewStats.avg.toFixed(1)}
                        {reviewStats.count > 0 && (
                          <span className="font-semibold text-amber-700 dark:text-amber-300 ms-1">
                            ({reviewStats.count} {isRtl ? 'تقييم' : reviewStats.count === 1 ? 'review' : 'reviews'})
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                        {isRtl ? 'بدون تقييمات بعد' : 'No ratings yet'}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToReviews(true)}
                    className="text-xs font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 hover:opacity-80 cursor-pointer"
                  >
                    {isRtl ? 'أضف تقييمك ←' : 'Write a review →'}
                  </button>
                </div>

                <div className="flex items-baseline gap-3 pt-1">
                  <motion.span
                    layoutId={`${origin}-price-${product.id}`}
                    style={{ color: priceColor }}
                    transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                    className="font-display font-extrabold text-2xl tabular-nums"
                  >
                    {formatPrice(product.price)}
                  </motion.span>
                  {product.compareAtPrice && product.compareAtPrice > product.price && (
                    <span className="text-sm text-[var(--text-muted)] line-through tabular-nums">
                      {formatPrice(product.compareAtPrice)}
                    </span>
                  )}
                </div>
              </div>

              {/* Description with MORE toggle for long descriptions */}
              {product.description && (
                <div className="space-y-2">
                  <div className="flex items-end justify-between gap-3">
                    <p
                      className={`text-sm text-[var(--text-secondary)] leading-relaxed flex-1 ${
                        expandedDesc ? '' : 'line-clamp-2'
                      }`}
                    >
                      {product.description}
                    </p>
                    {product.description.length > 90 && (
                      <button
                        type="button"
                        onClick={() => setExpandedDesc((v) => !v)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-primary)] hover:opacity-75 shrink-0 pb-0.5 cursor-pointer"
                      >
                        <span>
                          {expandedDesc
                            ? isRtl
                              ? 'أقل'
                              : 'LESS'
                            : isRtl
                            ? 'المزيد'
                            : 'MORE'}
                        </span>
                        {expandedDesc ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Category-Specific Specifications (Always Visible) */}
              {specRows.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {specRows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2 flex flex-col gap-0.5"
                    >
                      <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                        {row.label}
                      </span>
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Gallery / Color Thumbnails (only shown when >1 image or category has colors) */}
              {(styleThumbnails.length > 1 || hasColors) && (
                <div className="space-y-2">
                  {!hasSizes && hasColors && (
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-sm text-[var(--text-primary)]">
                        {colorSectionLabel}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        {activeColor?.name}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar">
                    {styleThumbnails.map((thumb) => {
                      const isSelected =
                        selectedImageIdx === thumb.idx % Math.max(1, product.images.length) &&
                        (!hasColors || selectedColorIdx === thumb.colorIdx);
                      const thumbTheme = getProductCardTheme(
                        product,
                        productIndex,
                        thumb.idx === 0 && thumb.colorIdx === 0 ? undefined : thumb.color?.hex
                      );
                      return (
                        <motion.button
                          key={`${thumb.idx}-${thumb.colorIdx}`}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => handleSelectThumbnail(thumb)}
                          aria-label={
                            thumb.color?.name
                              ? `Select ${thumb.color.name} thumbnail`
                              : `View image ${thumb.idx + 1}`
                          }
                          style={{
                            borderColor: isSelected ? thumbTheme.accent : 'transparent',
                          }}
                          className={`relative w-[76px] h-[57px] rounded-2xl bg-[var(--bg-secondary)] overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                            isSelected ? 'shadow-sm scale-[1.03]' : 'opacity-75 hover:opacity-100'
                          }`}
                        >
                          <SneakerImage
                            src={thumb.image}
                            alt={`${product.name} ${thumb.color?.name || ''}`}
                            className="w-full h-full object-cover"
                          />
                          {hasColors && thumb.color && (
                            <span
                              className="absolute bottom-1 end-1 w-2.5 h-2.5 rounded-full border border-white dark:border-[var(--bg-card)] shadow-xs"
                              style={{ backgroundColor: thumb.color.hex }}
                            />
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size Selector Grid (ONLY shown when category/product actually uses sizes) */}
              {hasSizes && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm text-[var(--text-primary)]">
                      {sizeSectionLabel}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {resolvedCartSize}
                      {hasColors ? ` · ${activeColor?.name}` : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {displayedSizes.map((sz) => {
                      const isAvailable = product.stock > 0;
                      const isSelected = resolvedCartSize === sz;
                      return (
                        <motion.button
                          key={sz}
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => isAvailable && setSelectedSize(sz)}
                          whileTap={isAvailable ? { scale: 0.94 } : undefined}
                          className={`relative h-11 rounded-xl text-xs sm:text-sm font-bold tabular-nums flex items-center justify-center transition-colors ${
                            !isAvailable
                              ? 'border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-muted)] opacity-50 cursor-not-allowed'
                              : isSelected
                              ? 'text-[var(--text-primary)] cursor-pointer'
                              : 'border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer'
                          }`}
                        >
                          {isSelected && (
                            <motion.span
                              layoutId="pdp-active-size-border"
                              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                              className="absolute inset-0 rounded-xl border-2 border-[var(--text-primary)] bg-[var(--bg-secondary)]/80 pointer-events-none"
                            />
                          )}
                          <span className="relative z-10">{sz}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Action Bar: Full-Width Dark Add to Bag + Optional WhatsApp */}
            <div className="pt-2 space-y-2.5">
              <motion.button
                type="button"
                disabled={product.stock <= 0 || adding}
                onClick={() => void handleAddToBag()}
                whileTap={product.stock > 0 ? { scale: 0.97 } : undefined}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                className={`w-full h-14 rounded-full font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg dark:shadow-none transition-colors cursor-pointer ${
                  product.stock <= 0
                    ? 'bg-[var(--bg-secondary)] text-[var(--text-muted)] cursor-not-allowed shadow-none'
                    : addedSuccess
                    ? 'bg-emerald-600 text-white shadow-emerald-600/25'
                    : 'bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] shadow-black/15'
                }`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {addedSuccess ? (
                    <motion.span
                      key="added"
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                      className="flex items-center gap-2"
                    >
                      <Check className="w-5 h-5 stroke-[2.5]" />
                      <span>{isRtl ? 'تمت الإضافة للسلة' : 'Added to Bag'}</span>
                    </motion.span>
                  ) : (
                    <motion.span
                      key="add"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-2"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {product.stock <= 0
                          ? t.product.outOfStockBtn
                          : adding
                          ? t.product.adding
                          : isRtl
                          ? 'أضف إلى الحقيبة'
                          : 'Add to Bag'}
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>

              {whatsappUrl && product.stock > 0 && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#15803D] dark:text-[#4ADE80] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.whatsapp.orderProduct}</span>
                </a>
              )}
            </div>
          </motion.div>
        </div>

        {/* Customer Ratings & Reviews Section */}
        <section
          id="product-reviews-section"
          ref={reviewsSectionRef}
          className="mt-6 bg-[var(--bg-card)] md:rounded-[32px] border-t md:border border-[var(--border-color)] md:shadow-sm dark:md:shadow-none px-5 sm:px-8 py-6 sm:py-8 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display font-extrabold text-lg sm:text-xl text-[var(--text-primary)]">
                {isRtl ? 'تقييمات وآراء العملاء' : 'Customer Ratings & Reviews'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {isRtl
                  ? 'يمكن لأي عميل تقييم المنتج من 1 إلى 5 نجوم وكتابة تعليقه.'
                  : 'Anyone can rate this product from 1 to 5 stars and share a comment.'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] px-4 py-2.5 rounded-2xl">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= Math.round(reviewStats.avg)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-neutral-300 dark:text-neutral-600'
                    }`}
                  />
                ))}
              </div>
              <span className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">
                {reviewStats.count > 0 ? reviewStats.avg.toFixed(1) : '—'}
              </span>
              <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                ({reviewStats.count} {isRtl ? 'تقييم' : reviewStats.count === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          </div>

          {/* Pending / Hidden user review preview */}
          {myReviews
            .filter((r) => r.status !== 'approved')
            .map((r) => (
              <div
                key={r.id}
                className="rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-3.5 h-3.5 ${
                          n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300 dark:text-neutral-600'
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
                <p className="text-xs text-[var(--text-primary)]">{r.comment}</p>
              </div>
            ))}

          {/* Open Review Form for Any Signed-In User (or Sign-In Prompt for Guests) */}
          {user ? (
            <form
              onSubmit={handleSubmitProductReview}
              className="rounded-2xl bg-[var(--bg-secondary)] p-4 sm:p-5 space-y-3 border border-[var(--border-color)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display font-bold text-sm text-[var(--text-primary)]">
                  {isRtl ? 'أضف تقييمك للمنتج' : 'Write Your Review'}
                </p>
                {eligibleOrderForReview && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" />
                    {isRtl ? 'شراء مؤكد:' : 'Verified order:'} {eligibleOrderForReview.orderNumber}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= reviewRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-neutral-300 dark:text-neutral-600'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-bold text-[var(--text-primary)] ms-2 tabular-nums">
                  {reviewRating}/5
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
                className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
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
            <div className="rounded-2xl bg-[var(--bg-secondary)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border border-[var(--border-color)]">
              <div className="space-y-0.5">
                <p className="font-display font-bold text-sm text-[var(--text-primary)]">
                  {isRtl ? 'أضف تقييمك للمنتج' : 'Rate & Review This Product'}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {isRtl
                    ? 'سجّل الدخول بحسابك لإضافة تقييم (1–5 نجوم) وكتابة تعليقك فوراً.'
                    : 'Sign in to leave a 1–5 star rating and comment on this product.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold transition-colors cursor-pointer"
              >
                {isRtl ? 'تسجيل الدخول للتقييم' : 'Sign In to Review'}
              </button>
            </div>
          )}

          {/* Approved Reviews List */}
          {loadingReviews ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-20 rounded-2xl bg-[var(--bg-secondary)] animate-pulse" />
              ))}
            </div>
          ) : approvedReviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-6 text-center text-xs sm:text-sm text-[var(--text-secondary)]">
              {isRtl ? 'لا توجد تقييمات منشورة لهذا المنتج بعد.' : 'No published reviews for this product yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {approvedReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[var(--text-primary)]">{rev.customerName}</span>
                      {rev.orderId && rev.orderId !== 'general' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          {isRtl ? 'شراء مؤكد' : 'Verified Purchase'}
                        </span>
                      )}
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-neutral-300 dark:text-neutral-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {formatReviewDate(rev.createdAt) && (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatReviewDate(rev.createdAt)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    {rev.comment}
                  </p>
                  {rev.adminReply && (
                    <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3 flex items-start gap-2 text-xs">
                      <MessageSquareReply className="w-4 h-4 text-[var(--text-primary)] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <span className="font-bold text-[var(--text-primary)] block">
                          {isRtl ? 'رد الإدارة' : 'Store Reply'}
                        </span>
                        <p className="text-[var(--text-secondary)] leading-relaxed">{rev.adminReply}</p>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </motion.div>
  );
};
