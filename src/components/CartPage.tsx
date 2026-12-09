import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCartItemVariantParts } from '../utils/categoryFields';
import { buildWhatsAppUrl, formatCartWhatsAppMessage } from '../utils/whatsapp';
import { SneakerImage } from './SneakerImage';

export const CartPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    effectiveShippingFee,
    effectiveFreeShippingThreshold,
    formatPrice,
    wishlistIds,
    toggleWishlist,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    navigate,
    goBack,
    user,
    userProfile,
    selectedCountry,
    selectedZone,
    storeConfig,
    t,
    isRtl,
  } = useStore();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const shippingFee =
    cart.length === 0
      ? 0
      : cartSubtotal >= effectiveFreeShippingThreshold
      ? 0
      : effectiveShippingFee;
  const total = cartSubtotal + shippingFee;

  const brandName = isRtl ? storeConfig.brandNameAr || 'صفقة' : storeConfig.brandNameEn || 'Safqah';
  const defaultAddr =
    userProfile?.addresses?.find((a) => a.isDefault) || userProfile?.addresses?.[0];
  const cartWhatsappUrl =
    cart.length > 0
      ? buildWhatsAppUrl(
          storeConfig,
          formatCartWhatsAppMessage({
            isRtl,
            brandName,
            items: cart,
            formatPrice,
            subtotal: cartSubtotal,
            shippingFee,
            total,
            country: selectedCountry,
            zone: selectedZone,
            customerName: userProfile?.displayName || user?.displayName || '',
            customerPhone: userProfile?.phone || user?.phoneNumber || defaultAddr?.phone || '',
            address: defaultAddr,
          })
        )
      : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="hidden md:flex items-center">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{t.product.back}</span>
        </button>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
            {t.cart.title}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5 tabular-nums">
            {cart.reduce((s, i) => s + i.quantity, 0)} {t.cart.items}
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => void clearCart()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-200 text-xs font-semibold text-neutral-600 hover:border-red-600 hover:text-red-600 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.cart.clearCart}</span>
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="bg-[#F5F5F7] rounded-3xl p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-white mx-auto flex items-center justify-center text-[#111114] shadow-xs">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-xl text-[#111114]">
            {t.cart.emptyTitle}
          </h2>
          <p className="text-sm text-neutral-500 max-w-sm mx-auto">{t.cart.emptyDesc}</p>
          <button
            type="button"
            onClick={() => navigate('collections')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--brand-ink)] text-white text-sm font-semibold hover:bg-[var(--brand-ink-hover)] transition-colors cursor-pointer"
          >
            <span>{t.cart.shopSneakers}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pb-24 md:pb-0">
          {/* Cart Items */}
          <div className="lg:col-span-7 space-y-4">
            <AnimatePresence mode="popLayout">
              {cart.map((item) => {
                const isWishlisted = wishlistIds.includes(item.productId);
                const variant = formatCartItemVariantParts(item, isRtl);
                return (
                  <motion.div
                    layout
                    key={item.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: isRtl ? 40 : -40, scale: 0.95 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                    className="bg-white rounded-3xl p-4 sm:p-5 border border-neutral-100 shadow-[0_6px_24px_rgba(0,0,0,0.04)] flex items-center gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => navigate('product', { productId: item.productId })}
                      className="w-24 h-20 sm:w-28 sm:h-24 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0 cursor-pointer"
                    >
                      <SneakerImage
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => navigate('product', { productId: item.productId })}
                            className="font-display font-bold text-base text-[#121211] truncate block hover:underline cursor-pointer text-start"
                          >
                            {item.name}
                          </button>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 mt-0.5">
                            {variant.showSize && (
                              <span>
                                {t.cart.size}: {variant.sizeText}
                              </span>
                            )}
                            {variant.showSize && variant.showColor && (
                              <span aria-hidden="true">|</span>
                            )}
                            {variant.showColor && (
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/15 inline-block shrink-0"
                                  style={{ backgroundColor: variant.colorHex }}
                                />
                                <span>{variant.colorName}</span>
                              </span>
                            )}
                            {(variant.showSize || variant.showColor) && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span className="tabular-nums text-neutral-400">
                              {formatPrice(item.price)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void toggleWishlist(item.productId)}
                            aria-label="Toggle wishlist"
                            className="p-1.5 rounded-full hover:bg-neutral-100 cursor-pointer"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isWishlisted ? 'text-[#121211] fill-[var(--brand-primary)]' : 'text-neutral-500'
                              }`}
                            />
                          </button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.88 }}
                            onClick={() => void removeFromCart(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1.5 rounded-full hover:bg-red-50 text-neutral-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="font-display font-extrabold text-base sm:text-lg text-[#111114] tabular-nums">
                          {formatPrice(item.price * item.quantity)}
                        </span>

                        <div className="inline-flex items-center gap-2.5 px-2 py-1 rounded-full border border-neutral-200 bg-white">
                          <motion.button
                            type="button"
                            disabled={item.quantity <= 1}
                            whileTap={item.quantity > 1 ? { scale: 0.85 } : undefined}
                            onClick={() => void updateCartQuantity(item.id, -1)}
                            aria-label="Decrease quantity"
                            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                              item.quantity <= 1
                                ? 'text-neutral-300 cursor-not-allowed'
                                : 'text-neutral-700 hover:bg-neutral-100 cursor-pointer'
                            }`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </motion.button>
                          <motion.span
                            key={item.quantity}
                            initial={{ scale: 0.7, opacity: 0.5 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                            className="text-sm font-bold text-[#111114] tabular-nums min-w-[18px] text-center"
                          >
                            {item.quantity}
                          </motion.span>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            onClick={() => void updateCartQuantity(item.id, 1)}
                            aria-label="Increase quantity"
                            className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </motion.button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          {/* Order Summary Card */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-neutral-100 shadow-[0_8px_30px_rgba(0,0,0,0.05)] space-y-5 lg:sticky lg:top-24">
            <h2 className="font-display font-bold text-lg text-[#111114]">
              {t.cart.orderSummary}
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between text-neutral-600">
                <span>{t.cart.subtotal}</span>
                <span className="font-semibold text-[#111114] tabular-nums">
                  {formatPrice(cartSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-neutral-600">
                <span>{t.cart.shipping}</span>
                <span className="font-semibold text-[#111114] tabular-nums">
                  {shippingFee === 0 ? t.cart.free : formatPrice(shippingFee)}
                </span>
              </div>
              {cartSubtotal < effectiveFreeShippingThreshold && (
                <p className="text-xs text-neutral-400">
                  {t.cart.freeShippingHint} {formatPrice(effectiveFreeShippingThreshold)}
                </p>
              )}
              <div className="border-t border-neutral-100 pt-3 flex items-center justify-between">
                <span className="font-display font-bold text-base text-[#111114]">
                  {t.cart.total}
                </span>
                <span className="font-display font-extrabold text-xl text-[#121211] tabular-nums">
                  {formatPrice(total)}
                </span>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                if (!user) {
                  navigate('auth');
                } else {
                  navigate('checkout');
                }
              }}
              className="w-full py-3.5 px-6 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer"
            >
              <span>{user ? t.cart.checkout : t.cart.signInCheckout}</span>
              <ArrowIcon className="w-4 h-4" />
            </motion.button>

            {cartWhatsappUrl && (
              <a
                href={cartWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-6 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.whatsapp.orderCart}</span>
              </a>
            )}
          </div>

          {/* Sticky Mobile Total + Complete Order Bar */}
          <div className="md:hidden fixed bottom-[88px] inset-x-3 z-30 bg-white/95 backdrop-blur-md rounded-2xl px-4 py-3 border border-neutral-200/80 shadow-[0_10px_30px_rgba(0,0,0,0.12)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-neutral-500 block leading-none">
                {t.cart.total}
              </span>
              <span className="font-display font-extrabold text-lg text-[#111114] tabular-nums">
                {formatPrice(total)}
              </span>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                if (!user) {
                  navigate('auth');
                } else {
                  navigate('checkout');
                }
              }}
              className="px-6 py-3 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white font-bold text-sm flex items-center gap-2 shadow-md cursor-pointer shrink-0"
            >
              <span>{user ? t.cart.checkout : t.cart.signInCheckout}</span>
              <ArrowIcon className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      )}
    </div>
  );
};
