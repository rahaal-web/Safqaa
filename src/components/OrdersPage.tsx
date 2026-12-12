import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquareReply,
  Package,
  Star,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import {
  fetchUserProductReviews,
  submitProductReview,
} from '../services/firestoreService';
import { OrderStatus, ProductReview } from '../types/store';
import { formatCartItemVariantParts } from '../utils/categoryFields';
import { SneakerImage } from './SneakerImage';

const TRACKING_STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Shipped', 'Delivered'];

const ReceiptThumbnail: React.FC<{
  rawUrl: string;
  label: string;
  onPreview: (url: string) => void;
}> = ({ rawUrl, label, onPreview }) => {
  const resolved = useResolvedAssetUrl(rawUrl);
  if (!resolved) return null;
  return (
    <button
      type="button"
      onClick={() => onPreview(resolved)}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
    >
      <img
        src={resolved}
        alt={label}
        loading="lazy"
        decoding="async"
        className="w-6 h-6 rounded-md object-cover border border-[var(--border-color)]"
      />
      <Eye className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
      <span>{label}</span>
    </button>
  );
};

export const OrdersPage: React.FC = () => {
  const {
    user,
    userProfile,
    products,
    orders,
    ordersLoading,
    cancelOrder,
    formatPrice,
    navigate,
    goBack,
    showToast,
    t,
    isRtl,
  } = useStore();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  useHistoryOverlay('order-receipt-modal', Boolean(previewReceiptUrl), () =>
    setPreviewReceiptUrl(null)
  );

  const [myReviews, setMyReviews] = useState<ProductReview[]>([]);
  const [reviewTarget, setReviewTarget] = useState<{
    orderId: string;
    orderNumber: string;
    productId: string;
    productName: string;
    productImage: string;
    merchantId: string;
  } | null>(null);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [commentInput, setCommentInput] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useHistoryOverlay('order-rate-product-modal', Boolean(reviewTarget), () => {
    if (!submittingReview) setReviewTarget(null);
  });

  useEffect(() => {
    if (!user?.uid) {
      setMyReviews([]);
      return;
    }
    let active = true;
    void fetchUserProductReviews(user.uid).then((list) => {
      if (active) setMyReviews(list);
    });
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const handleOpenRateModal = (params: {
    orderId: string;
    orderNumber: string;
    productId: string;
    productName: string;
    productImage: string;
  }) => {
    const matchedProd = products.find((p) => p.id === params.productId);
    setRatingInput(5);
    setCommentInput('');
    setReviewTarget({
      ...params,
      merchantId: matchedProd?.merchantId || 'store',
    });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewTarget || submittingReview) return;
    const cleanComment = commentInput.trim();
    if (cleanComment.length < 2) {
      showToast(
        isRtl ? 'يرجى كتابة تعليق قصير حول تجربتك مع المنتج.' : 'Please write a short comment about the product.',
        'error'
      );
      return;
    }
    setSubmittingReview(true);
    try {
      const created = await submitProductReview({
        orderId: reviewTarget.orderId,
        orderNumber: reviewTarget.orderNumber,
        productId: reviewTarget.productId,
        productName: reviewTarget.productName,
        productImage: reviewTarget.productImage,
        merchantId: reviewTarget.merchantId,
        userId: user.uid,
        customerName:
          userProfile?.displayName ||
          user.displayName ||
          user.email?.split('@')[0] ||
          (isRtl ? 'عميل صفقة' : 'Safqah Customer'),
        rating: ratingInput,
        comment: cleanComment,
      });
      setMyReviews((prev) => [created, ...prev]);
      setReviewTarget(null);
      showToast(
        isRtl
          ? 'تم إرسال تقييمك بنجاح، وسيظهر بعد مراجعة الإدارة.'
          : 'Your review was submitted and awaits admin approval.',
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

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <Package className="w-10 h-10 text-[var(--text-muted)] mx-auto" />
        <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          {t.orders.signInTitle}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">{t.orders.signInDesc}</p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
        >
          {t.nav.signIn}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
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

      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)]">
          {t.orders.title}
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-0.5 tabular-nums">
          {orders.length} {t.orders.totalOrders}
        </p>
      </div>

      {ordersLoading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-3xl bg-[var(--bg-elevated)] animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-12 text-center space-y-4">
          <Package className="w-10 h-10 text-[var(--text-muted)] mx-auto" />
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
            {t.orders.emptyTitle}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">{t.orders.emptyDesc}</p>
          <button
            type="button"
            onClick={() => navigate('collections')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
          >
            <span>{t.orders.browse}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const isAwaitingConfirm = order.status === 'AwaitingConfirmation';
            const stepIdx = isAwaitingConfirm ? 0 : TRACKING_STEPS.indexOf(order.status);
            const isCancelled = order.status === 'Cancelled';
            const formatOrderAmt = (amt: number) => formatPrice(amt);

            return (
              <article
                key={order.id}
                className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-[var(--shadow-card)] space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                        {order.orderNumber}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">·</span>
                      <span className="text-xs text-[var(--text-secondary)]">{order.paymentSummary}</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {t.orders.shipTo} {order.shippingAddress.street}
                      {order.shippingAddress.building ? `, ${order.shippingAddress.building}` : ''}
                      , {order.shippingAddress.city}
                    </p>
                  </div>

                  <StatusLabel status={order.status} />
                </div>

                {isAwaitingConfirm && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:border-amber-500/25 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      {isRtl
                        ? 'في انتظار مراجعة وتأكيد إيصال الدفع من الإدارة.'
                        : 'Awaiting admin verification of your transfer receipt.'}
                    </span>
                  </div>
                )}

                {!isCancelled && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {TRACKING_STEPS.map((step, idx) => {
                      const active = idx <= stepIdx;
                      const label =
                        idx === 0 && isAwaitingConfirm
                          ? t.statuses.AwaitingConfirmation
                          : t.statuses[step];
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              active ? 'bg-[var(--brand-primary)]' : 'bg-neutral-200 dark:bg-white/15'
                            }`}
                          />
                          <span
                            className={`text-[11px] font-semibold block truncate ${
                              active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items */}
                <div className="divide-y divide-[var(--border-color)]">
                  {order.items.map((item, idx) => {
                    const variant = formatCartItemVariantParts(item, isRtl);
                    const meta = [
                      variant.showSize ? `${t.cart.size} ${variant.sizeText}` : '',
                      variant.showColor ? variant.colorName : '',
                      `${t.orders.qty} ${item.quantity}`,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    const isDelivered = order.status === 'Delivered';
                    const existingReview = myReviews.find(
                      (r) => r.orderId === order.id && r.productId === item.productId
                    );
                    return (
                      <div key={`${item.productId}-${idx}`} className="py-3 space-y-2.5">
                        <div className="flex items-center gap-3.5">
                          <button
                            type="button"
                            onClick={() =>
                              navigate('product', {
                                productId: item.productId,
                                layoutOrigin: 'orders',
                              })
                            }
                            className="w-16 h-14 rounded-xl bg-[var(--bg-elevated)] overflow-hidden shrink-0 cursor-pointer"
                          >
                            <SneakerImage
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          <div className="flex-1 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                navigate('product', {
                                  productId: item.productId,
                                  layoutOrigin: 'orders',
                                })
                              }
                              className="w-full max-w-full font-semibold text-sm leading-snug text-[var(--text-primary)] hover:underline line-clamp-2 break-words block text-start cursor-pointer"
                            >
                              {item.name}
                            </button>
                            <p className="text-xs text-[var(--text-muted)] truncate">{meta}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <span className="font-bold text-sm text-[var(--text-primary)] tabular-nums">
                              {formatOrderAmt(item.price * item.quantity)}
                            </span>
                            {isDelivered && !existingReview && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenRateModal({
                                    orderId: order.id,
                                    orderNumber: order.orderNumber,
                                    productId: item.productId,
                                    productName: item.name,
                                    productImage: item.image,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:border-amber-500/25 text-[11px] font-bold text-amber-800 dark:text-amber-300 cursor-pointer transition-colors"
                              >
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                <span>{isRtl ? 'تقييم المنتج' : 'Rate Product'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isDelivered && existingReview && (
                          <div className="rounded-2xl bg-[var(--bg-elevated)] p-3 space-y-1.5 border border-[var(--border-color)]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <Star
                                    key={n}
                                    className={`w-3.5 h-3.5 ${
                                      n <= existingReview.rating
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-neutral-300 dark:text-neutral-600'
                                    }`}
                                  />
                                ))}
                                <span className="text-[11px] font-bold text-[var(--text-primary)] ms-1 tabular-nums">
                                  ({existingReview.rating}/5)
                                </span>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  existingReview.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                                    : existingReview.status === 'hidden'
                                    ? 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-color)]'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25'
                                }`}
                              >
                                {existingReview.status === 'approved'
                                  ? isRtl
                                    ? 'منشور'
                                    : 'Published'
                                  : existingReview.status === 'hidden'
                                  ? isRtl
                                    ? 'مخفي'
                                    : 'Hidden'
                                  : isRtl
                                  ? 'بانتظار موافقة الإدارة'
                                  : 'Pending Approval'}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)]">{existingReview.comment}</p>
                            {existingReview.adminReply && (
                              <div className="mt-1.5 ps-2.5 border-s-2 border-[var(--brand-primary)] text-[11px] text-[var(--text-secondary)] flex items-start gap-1.5">
                                <MessageSquareReply className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-bold text-[var(--text-primary)]">
                                    {isRtl ? 'رد الإدارة: ' : 'Store Reply: '}
                                  </span>
                                  <span>{existingReview.adminReply}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-color)]">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div>
                      <span className="text-xs text-[var(--text-muted)]">{t.orders.orderTotal} </span>
                      <span className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">
                        {formatOrderAmt(order.total)}
                      </span>
                    </div>

                    {order.paymentReceiptUrl && (
                      <ReceiptThumbnail
                        rawUrl={order.paymentReceiptUrl}
                        label={isRtl ? 'إيصال الدفع' : 'Payment Receipt'}
                        onPreview={(url) => setPreviewReceiptUrl(url)}
                      />
                    )}
                  </div>

                  {(order.status === 'Pending' || order.status === 'AwaitingConfirmation') && (
                    <button
                      type="button"
                      onClick={() => void cancelOrder(order.id)}
                      className="text-xs font-semibold text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                    >
                      {t.orders.cancelOrder}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen Receipt Modal */}
      {previewReceiptUrl && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewReceiptUrl(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-sm text-[var(--text-primary)]">
                {isRtl ? 'صورة إيصال التحويل' : 'Transfer Receipt'}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewReceiptUrl(null)}
                className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                aria-label={isRtl ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto rounded-2xl bg-[var(--bg-elevated)] flex items-center justify-center">
              <img
                src={previewReceiptUrl}
                alt="Payment receipt"
                className="w-full h-auto max-h-[72vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
      {/* Rate Delivered Product Modal */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !submittingReview && setReviewTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={handleSubmitReview}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] rounded-3xl p-6 shadow-2xl border border-[var(--border-color)] space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                {isRtl ? 'تقييم المنتج' : 'Rate Product'}
              </h2>
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => setReviewTarget(null)}
                className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                aria-label={isRtl ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[var(--bg-elevated)] p-3 flex items-center gap-3">
              <div className="w-14 h-14 rounded-xl bg-[var(--bg-card)] overflow-hidden shrink-0 border border-[var(--border-color)]">
                <SneakerImage
                  src={reviewTarget.productImage}
                  alt={reviewTarget.productName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                  {reviewTarget.productName}
                </p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  {reviewTarget.orderNumber}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--text-secondary)] block">
                {isRtl ? 'اختر تقييمك (من 1 إلى 5 نجوم)' : 'Select Rating (1 to 5 Stars)'}
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingInput(star)}
                    className="p-1.5 rounded-xl hover:bg-amber-50 dark:hover:bg-amber-500/15 transition-colors cursor-pointer"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-7 h-7 transition-transform ${
                        star <= ratingInput
                          ? 'fill-amber-400 text-amber-400 scale-105'
                          : 'text-neutral-300 dark:text-neutral-600'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-sm font-extrabold text-[var(--text-primary)] ms-2 tabular-nums">
                  {ratingInput}/5
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] block">
                {isRtl ? 'تعليقك حول المنتج' : 'Your Comment'}
              </label>
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder={
                  isRtl
                    ? 'شاركنا رأيك في جودة المنتج وتجربة الشراء...'
                    : 'Share your thoughts about quality and delivery...'
                }
                className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2.5 rounded-full bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
              >
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="px-6 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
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
        </div>
      )}
    </div>
  );
};

export const StatusLabel: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const { t } = useStore();
  const map: Record<OrderStatus, { cls: string; icon: React.ReactNode }> = {
    AwaitingConfirmation: {
      cls: 'text-orange-700 bg-orange-50 border-orange-200 dark:text-orange-300 dark:bg-orange-500/15 dark:border-orange-500/25',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    Pending: {
      cls: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/15 dark:border-amber-500/25',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    Confirmed: {
      cls: 'text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-500/15 dark:border-blue-500/25',
      icon: <Package className="w-3.5 h-3.5" />,
    },
    Shipped: {
      cls: 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-500/15 dark:border-indigo-500/25',
      icon: <Truck className="w-3.5 h-3.5" />,
    },
    Delivered: {
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-500/25',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
    Cancelled: {
      cls: 'text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-500/15 dark:border-red-500/25',
      icon: <XCircle className="w-3.5 h-3.5" />,
    },
  };

  const entry = map[status] || map.Pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold ${entry.cls}`}
    >
      {entry.icon}
      <span>{t.statuses[status] || status}</span>
    </span>
  );
};
