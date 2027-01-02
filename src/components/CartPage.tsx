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
import { MAX_ORDER_ITEMS } from '../types/store';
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
  const exceedsMaxItems = cart.length > MAX_ORDER_ITEMS;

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
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{t.product.back}</span>
        </button>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)]">
            {t.cart.title}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5 tabular-nums">
            {cart.reduce((s, i) => s + i.quantity, 0)} {t.cart.items}
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => void clearCart()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:border-red-500 hover:text-red-500 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.cart.clearCart}</span>
          </button>
        )}
      </div>

      {exceedsMaxItems && (
        <div className="rounded-2xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-4 py-3 text-xs sm:text-sm font-semibold text-red-700 dark:text-red-300">
          {isRtl
            ? `الحد الأقصى ${MAX_ORDER_ITEMS} منتجات مختلفة لكل طلب. يرجى إزالة ${cart.length - MAX_ORDER_ITEMS} منتج للمتابعة.`
            : `Maximum ${MAX_ORDER_ITEMS} distinct items per order. Please remove ${cart.length - MAX_ORDER_ITEMS} item(s) to proceed.`}
        </div>
      )}

      {cart.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-[var(--bg-elevated)] mx-auto flex items-center justify-center text-[var(--text-primary)] shadow-xs">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
            {t.cart.emptyTitle}
          </h2>
          <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto">{t.cart.emptyDesc}</p>
          <button
            type="button"
            onClick={() => navigate('collections')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-sm font-semibold hover:bg-[var(--btn-ink-hover)] transition-colors cursor-pointer"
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
                    className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-[var(--shadow-card)] flex items-start sm:items-center gap-3.5 sm:gap-4 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => navigate('product', { productId: item.productId })}
                      className="w-20 h-20 sm:w-24 sm:h-24 aspect-square rounded-2xl bg-white overflow-hidden shrink-0 cursor-pointer"
                    >
                      <SneakerImage
                        src={item.image}
                        alt={item.name}
                        noDim
                        className="w-full h-full object-contain"
                      />
                    </button>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => navigate('product', { productId: item.productId })}
                            className="w-full max-w-full font-display font-bold text-sm sm:text-base leading-snug text-[var(--text-primary)] line-clamp-2 break-words block hover:underline cursor-pointer text-start"
                          >
                            {item.name}
                          </button>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-secondary)] mt-1 min-w-0">
                            {variant.showSize && (
                              <span className="truncate max-w-full">
                                {t.cart.size}: {variant.sizeText}
                              </span>
                            )}
                            {variant.showSize && variant.showColor && (
                              <span aria-hidden="true">|</span>
                            )}
                            {variant.showColor && (
                              <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25 inline-block shrink-0"
                                  style={{ backgroundColor: variant.colorHex }}
                                />
                                <span className="truncate">{variant.colorName}</span>
                              </span>
                            )}
                            {(variant.showSize || variant.showColor) && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span className="tabular-nums text-[var(--text-muted)] shrink-0">
                              {formatPrice(item.price)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void toggleWishlist(item.productId)}
                            aria-label="Toggle wishlist"
                            className="p-1.5 rounded-full hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isWishlisted
                                  ? 'text-[var(--brand-primary)] fill-[var(--brand-primary)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            />
                          </button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.88 }}
                            onClick={() => void removeFromCart(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1.5 rounded-full hover:bg-red-50 dark:hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] tabular-nums">
                          {formatPrice(item.price * item.quantity)}
                        </span>

                        <div className="inline-flex items-center gap-2.5 px-2 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)]">
                          <motion.button
                            type="button"
                            disabled={item.quantity <= 1}
                            whileTap={item.quantity > 1 ? { scale: 0.85 } : undefined}
                            onClick={() => void updateCartQuantity(item.id, -1)}
                            aria-label="Decrease quantity"
                            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                              item.quantity <= 1
                                ? 'text-[var(--text-muted)] opacity-40 cursor-not-allowed'
                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer'
                            }`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </motion.button>
                          <motion.span
                            key={item.quantity}
                            initial={{ scale: 0.7, opacity: 0.5 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                            className="text-sm font-bold text-[var(--text-primary)] tabular-nums min-w-[18px] text-center"
                          >
                            {item.quantity}
                          </motion.span>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            onClick={() => void updateCartQuantity(item.id, 1)}
                            aria-label="Increase quantity"
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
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
          <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-[var(--shadow-card)] space-y-5 lg:sticky lg:top-24">
            <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
              {t.cart.orderSummary}
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>{t.cart.subtotal}</span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatPrice(cartSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>{t.cart.shipping}</span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {shippingFee === 0 ? t.cart.free : formatPrice(shippingFee)}
                </span>
              </div>
              {cartSubtotal < effectiveFreeShippingThreshold && (
                <p className="text-xs text-[var(--text-muted)]">
                  {t.cart.freeShippingHint} {formatPrice(effectiveFreeShippingThreshold)}
                </p>
              )}
              <div className="border-t border-[var(--border-color)] pt-3 flex items-center justify-between">
                <span className="font-display font-bold text-base text-[var(--text-primary)]">
                  {t.cart.total}
                </span>
                <span className="font-display font-extrabold text-xl text-[var(--text-primary)] tabular-nums">
                  {formatPrice(total)}
                </span>
              </div>
            </div>

            <motion.button
              type="button"
              disabled={exceedsMaxItems}
              whileTap={exceedsMaxItems ? undefined : { scale: 0.97 }}
              onClick={() => {
                if (exceedsMaxItems) return;
                if (!user) {
                  navigate('auth');
                } else {
                  navigate('checkout');
                }
              }}
              className={`w-full py-3.5 px-6 rounded-full font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-md ${
                exceedsMaxItems
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-not-allowed shadow-none'
                  : 'bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] cursor-pointer'
              }`}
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
          <div className="md:hidden fixed bottom-[88px] inset-x-3 z-30 bg-[var(--bg-card)]/95 backdrop-blur-md rounded-2xl px-4 py-3 border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-[var(--text-muted)] block leading-none">
                {t.cart.total}
              </span>
              <span className="font-display font-extrabold text-lg text-[var(--text-primary)] tabular-nums">
                {formatPrice(total)}
              </span>
            </div>
            <motion.button
              type="button"
              disabled={exceedsMaxItems}
              whileTap={exceedsMaxItems ? undefined : { scale: 0.96 }}
              onClick={() => {
                if (exceedsMaxItems) return;
                if (!user) {
                  navigate('auth');
                } else {
                  navigate('checkout');
                }
              }}
              className={`px-6 py-3 rounded-full font-bold text-sm flex items-center gap-2 shadow-md shrink-0 ${
                exceedsMaxItems
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-not-allowed shadow-none'
                  : 'bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] cursor-pointer'
              }`}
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
