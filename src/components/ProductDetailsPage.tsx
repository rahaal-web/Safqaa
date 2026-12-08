import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getProductCardTheme } from '../utils/sneakerCutout';
import { buildWhatsAppUrl, formatProductWhatsAppMessage } from '../utils/whatsapp';
import { SneakerImage } from './SneakerImage';

const STANDARD_SHOE_SIZES = ['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12'];

export const ProductDetailsPage: React.FC = () => {
  const {
    products,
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
    t,
    isRtl,
  } = useStore();

  const product = products.find((p) => p.id === selectedProductId) || products[0];

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(
    product?.sizes?.includes('10')
      ? '10'
      : product?.sizes?.includes('8')
      ? '8'
      : product?.sizes?.[0] || 'Standard'
  );
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setSelectedSize(
      product.sizes?.includes('10')
        ? '10'
        : product.sizes?.includes('8')
        ? '8'
        : product.sizes?.[0] || 'Standard'
    );
    setSelectedColorIdx(0);
    setExpandedDesc(false);
    setAddedSuccess(false);
  }, [product?.id]);

  const productIndex = useMemo(
    () => Math.max(0, products.findIndex((p) => p.id === product?.id)),
    [product?.id, products]
  );

  if (!product) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="font-display font-bold text-xl">{t.product.notFound}</p>
        <button
          type="button"
          onClick={() => navigate('collections')}
          className="px-6 py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
        >
          {t.product.backToCollections}
        </button>
      </div>
    );
  }

  const isWishlisted = wishlistIds.includes(product.id);
  const safeColors =
    product.colors && product.colors.length > 0
      ? product.colors
      : [{ name: isRtl ? 'افتراضي' : 'Default', hex: '#111114' }];
  const activeColor = safeColors[selectedColorIdx] || safeColors[0];
  const safeSizes = product.sizes && product.sizes.length > 0 ? product.sizes : ['Standard'];

  const customTypeDef =
    (product.attributes?.customTypeId
      ? storeConfig.productTypes?.find((pt) => pt.id === product.attributes?.customTypeId)
      : undefined) || storeConfig.productTypes?.find((pt) => pt.id === product.productType);
  const isFootwear = customTypeDef
    ? customTypeDef.baseType === 'shoes'
    : !product.productType || product.productType === 'shoes';

  const displayedSizes = useMemo(() => {
    if (!isFootwear) return safeSizes;
    const merged = Array.from(new Set([...STANDARD_SHOE_SIZES, ...safeSizes]));
    return merged.sort((a, b) => {
      const na = parseFloat(a);
      const nb = parseFloat(b);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
  }, [isFootwear, safeSizes]);

  // Style/color thumbnails (3+ thumbnails matching reference design)
  const styleThumbnails = useMemo(() => {
    const imgs = product.images.length > 0 ? product.images : [''];
    const count = Math.max(imgs.length, Math.min(3, safeColors.length));
    return Array.from({ length: count }).map((_, idx) => ({
      idx,
      image: imgs[idx % imgs.length],
      colorIdx: idx % safeColors.length,
      color: safeColors[idx % safeColors.length],
    }));
  }, [product.images, safeColors]);

  // Active theme color dynamically updates when selecting thumbnail or color
  const activeTheme = getProductCardTheme(
    product,
    productIndex,
    selectedColorIdx === 0 && selectedImageIdx === 0 ? undefined : activeColor?.hex
  );

  const handleSelectThumbnail = (thumb: { idx: number; colorIdx: number }) => {
    setSelectedImageIdx(thumb.idx % Math.max(1, product.images.length));
    setSelectedColorIdx(thumb.colorIdx);
  };

  const handleAddToBag = async () => {
    if (adding || product.stock <= 0) return;
    setAdding(true);
    try {
      await addToCart(product, selectedSize || safeSizes[0], activeColor, 1);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 1600);
    } finally {
      setAdding(false);
    }
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const brandName = isRtl ? storeConfig.brandNameAr || 'صفقة' : storeConfig.brandNameEn || 'Safqa';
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
      size: selectedSize || safeSizes[0],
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

  const attrs = product.attributes || {};
  const specRows = [
    { label: t.product.material, value: attrs.material },
    { label: t.product.weight, value: attrs.weight },
    { label: t.product.volume, value: attrs.volume },
    { label: t.product.expiryDate, value: attrs.expiryDate },
    { label: t.product.model, value: attrs.model },
    { label: t.product.warranty, value: attrs.warranty },
    { label: t.product.specs, value: attrs.specs },
  ].filter((r) => Boolean(r.value && String(r.value).trim()));

  const origin = layoutOrigin || 'carousel';
  const activeImgSrc = product.images[selectedImageIdx] || product.images[0] || '';

  return (
    <motion.div
      initial={{ opacity: 0.98 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-50 bg-white overflow-y-auto"
    >
      <div className="min-h-screen w-full max-w-5xl mx-auto md:py-6 md:px-6 flex flex-col">
        <div className="flex-1 bg-white md:rounded-[36px] md:shadow-2xl md:border md:border-neutral-100 overflow-hidden flex flex-col lg:grid lg:grid-cols-12">
          {/* Colorful Curved Hero Section (Morphs from Card Background) */}
          <div className="relative lg:col-span-6 min-h-[340px] sm:min-h-[410px] lg:min-h-[600px] flex flex-col justify-between overflow-visible pb-6">
            {/* Shared-Element Morphing Curved Background */}
            <motion.div
              layoutId={`${origin}-bg-${product.id}`}
              animate={{ background: activeTheme.bgGradient }}
              transition={{
                type: 'spring',
                stiffness: 210,
                damping: 25,
                mass: 0.9,
              }}
              style={{
                borderBottomLeftRadius: '54% 36%',
                borderBottomRightRadius: '54% 36%',
              }}
              className="absolute inset-x-0 top-0 h-[88%] lg:h-full lg:rounded-b-none lg:rounded-e-[44px] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.2)] overflow-hidden"
            >
              {/* Soft Studio Radial Lighting */}
              <div
                className="absolute -top-24 -end-20 w-72 h-72 rounded-full bg-white/15 blur-3xl pointer-events-none"
                aria-hidden="true"
              />
              <div
                className="absolute bottom-4 start-1/2 -translate-x-1/2 w-64 h-32 rounded-full bg-black/10 blur-2xl pointer-events-none"
                aria-hidden="true"
              />
            </motion.div>

            {/* Top Hero Navigation Bar (Back Left, Heart + Bag Right) */}
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.12 }}
              className="relative z-20 flex items-center justify-between px-5 pt-5 sm:px-7 sm:pt-7"
            >
              <motion.button
                type="button"
                onClick={goBack}
                whileTap={{ scale: 0.88 }}
                aria-label={t.product.back}
                className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md text-white flex items-center justify-center hover:bg-white/25 transition-colors cursor-pointer"
              >
                <BackIcon className="w-5 h-5" />
              </motion.button>

              <div className="flex items-center gap-2.5">
                <motion.button
                  type="button"
                  onClick={() => navigate('cart')}
                  whileTap={{ scale: 0.9 }}
                  aria-label={t.nav.cart}
                  className="relative w-11 h-11 rounded-full bg-white/15 backdrop-blur-md text-white flex items-center justify-center hover:bg-white/25 transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-5 h-5" />
                  {cartCount > 0 && (
                    <motion.span
                      key={cartCount}
                      initial={{ scale: 0.5 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                      className="absolute -top-1 -end-1 min-w-[19px] h-[19px] px-1 rounded-full bg-[#111114] text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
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
                  className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md text-white flex items-center justify-center hover:bg-white/25 transition-colors cursor-pointer"
                >
                  <motion.div
                    animate={isWishlisted ? { scale: [1, 1.3, 1] } : { scale: 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    <Heart
                      className={`w-5 h-5 ${
                        isWishlisted ? 'fill-white text-white' : 'text-white'
                      }`}
                    />
                  </motion.div>
                </motion.button>
              </div>
            </motion.div>

            {/* Centered Large Sneaker Image with Shared-Element Morph */}
            <motion.div
              layoutId={`${origin}-img-${product.id}`}
              transition={{
                type: 'spring',
                stiffness: 200,
                damping: 24,
                mass: 0.9,
              }}
              className="relative z-20 flex-1 flex items-center justify-center px-6 py-2 sm:py-4"
            >
              <div className="relative w-full max-w-[360px] sm:max-w-[420px] aspect-[4/3] flex items-center justify-center">
                {/* Realistic Grounded Shadow */}
                <div
                  className="absolute bottom-2 w-[74%] h-7 bg-black/30 blur-xl rounded-full pointer-events-none"
                  aria-hidden="true"
                />
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeImgSrc}-${selectedColorIdx}`}
                    initial={{ opacity: 0, scale: 0.92, rotate: -10 }}
                    animate={{ opacity: 1, scale: 1, rotate: -6 }}
                    exit={{ opacity: 0, scale: 0.94, rotate: -2 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full h-full flex items-center justify-center"
                  >
                    <SneakerImage
                      src={activeImgSrc}
                      alt={`${product.name} — ${activeColor?.name}`}
                      fallbackLabel={product.name}
                      cutout
                      className="w-full h-full object-contain select-none"
                      style={{
                        filter: 'drop-shadow(0 26px 26px rgba(0, 0, 0, 0.32))',
                      }}
                    />
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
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
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-400">
                  <span>
                    {getCategoryLabel(product.categoryId || product.category)}
                    {product.brand ? ` · ${product.brand}` : ''}
                  </span>
                  <span className="tabular-nums">
                    {product.stock > 0
                      ? `${product.stock} ${t.product.inStock}`
                      : t.product.soldOut}
                  </span>
                </div>

                <motion.h1
                  layoutId={`${origin}-title-${product.id}`}
                  transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                  className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] tracking-tight"
                >
                  {product.name}
                </motion.h1>

                <div className="flex items-baseline gap-3">
                  <motion.span
                    layoutId={`${origin}-price-${product.id}`}
                    style={{ color: activeTheme.accent }}
                    transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                    className="font-display font-extrabold text-2xl tabular-nums"
                  >
                    {formatPrice(product.price)}
                  </motion.span>
                  {product.compareAtPrice && product.compareAtPrice > product.price && (
                    <span className="text-sm text-neutral-400 line-through tabular-nums">
                      {formatPrice(product.compareAtPrice)}
                    </span>
                  )}
                </div>
              </div>

              {/* Short Description with Inline MORE Toggle */}
              <div className="space-y-2">
                <div className="flex items-end justify-between gap-3">
                  <p
                    className={`text-sm text-neutral-500 leading-relaxed flex-1 ${
                      expandedDesc ? '' : 'line-clamp-2'
                    }`}
                  >
                    {product.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => setExpandedDesc((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#111114] hover:text-[#DF1B33] shrink-0 pb-0.5 cursor-pointer"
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
                </div>

                <AnimatePresence>
                  {expandedDesc && specRows.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-2xl border border-neutral-100 bg-[#FAFAFB] p-3.5 mt-2 space-y-1.5 text-xs">
                        {specRows.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between gap-4 py-1 border-b last:border-b-0 border-neutral-200/50"
                          >
                            <span className="text-neutral-500">{row.label}</span>
                            <span className="font-semibold text-[#111114] text-end">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 3+ Color / Style Thumbnails */}
              <div className="space-y-2">
                <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar">
                  {styleThumbnails.map((thumb) => {
                    const isSelected =
                      selectedImageIdx === thumb.idx % Math.max(1, product.images.length) &&
                      selectedColorIdx === thumb.colorIdx;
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
                        aria-label={`Select ${thumb.color?.name || 'style'} thumbnail`}
                        style={{
                          borderColor: isSelected ? thumbTheme.accent : 'transparent',
                        }}
                        className={`relative w-[72px] h-[54px] rounded-2xl bg-[#F5F5F7] p-1.5 border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                          isSelected ? 'shadow-sm scale-[1.03]' : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <SneakerImage
                          src={thumb.image}
                          alt={`${product.name} ${thumb.color?.name || ''}`}
                          cutout
                          className="w-full h-full object-contain"
                        />
                        <span
                          className="absolute bottom-1 end-1 w-2.5 h-2.5 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: thumb.color?.hex || '#111114' }}
                        />
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Size Selector Grid */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm text-[#111114]">
                    {isFootwear ? (isRtl ? 'المقاس' : 'Size') : t.product.size}
                  </span>
                  <span className="text-xs font-semibold text-neutral-400">
                    {isFootwear ? `US ${selectedSize}` : selectedSize} · {activeColor?.name}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {displayedSizes.map((sz) => {
                    const isAvailable = safeSizes.includes(sz) && product.stock > 0;
                    const isSelected = selectedSize === sz;
                    return (
                      <motion.button
                        key={sz}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => isAvailable && setSelectedSize(sz)}
                        whileTap={isAvailable ? { scale: 0.94 } : undefined}
                        className={`relative h-11 rounded-xl text-xs sm:text-sm font-bold tabular-nums flex items-center justify-center transition-colors ${
                          !isAvailable
                            ? 'border border-neutral-100 bg-neutral-50 text-neutral-300 opacity-50 cursor-not-allowed'
                            : isSelected
                            ? 'text-[#111114] cursor-pointer'
                            : 'border border-neutral-200 bg-white text-[#111114] hover:border-neutral-400 cursor-pointer'
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="pdp-active-size-border"
                            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                            className="absolute inset-0 rounded-xl border-2 border-[#111114] bg-neutral-100/70 pointer-events-none"
                          />
                        )}
                        <span className="relative z-10">{sz}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Action Bar: Full-Width Dark Add to Bag + Optional WhatsApp */}
            <div className="pt-2 space-y-2.5">
              <motion.button
                type="button"
                disabled={product.stock <= 0 || adding}
                onClick={() => void handleAddToBag()}
                whileTap={product.stock > 0 ? { scale: 0.97 } : undefined}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                className={`w-full h-14 rounded-2xl font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg transition-colors cursor-pointer ${
                  product.stock <= 0
                    ? 'bg-neutral-200 text-neutral-400 cursor-not-allowed shadow-none'
                    : addedSuccess
                    ? 'bg-emerald-600 text-white shadow-emerald-600/25'
                    : 'bg-[#111114] hover:bg-[#1F1F25] text-white shadow-black/15'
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
                  className="w-full h-11 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#15803D] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.whatsapp.orderProduct}</span>
                </a>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};
