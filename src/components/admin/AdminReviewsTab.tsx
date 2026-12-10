import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  MessageSquareReply,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../../context/StoreContext';
import {
  deleteReviewAdmin,
  moderateReviewAdmin,
} from '../../services/firestoreService';
import { ProductReview, ReviewStatus } from '../../types/store';
import { SneakerImage } from '../SneakerImage';

interface AdminReviewsTabProps {
  reviews: ProductReview[];
  loading: boolean;
  onRefreshReviews: () => Promise<void>;
}

function formatReviewDate(val: unknown, isAr: boolean): string {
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
  return d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const AdminReviewsTab: React.FC<AdminReviewsTabProps> = ({
  reviews,
  loading,
  onRefreshReviews,
}) => {
  const { user, allProducts, refreshCatalog, showToast, lang } = useStore();
  const isAr = lang === 'ar';

  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<ProductReview | null>(null);
  const [deleting, setDeleting] = useState(false);

  useHistoryOverlay('admin-delete-review-modal', Boolean(deleteTarget), () => {
    if (!deleting) setDeleteTarget(null);
  });

  const counts = useMemo(
    () => ({
      all: reviews.length,
      pending: reviews.filter((r) => r.status === 'pending').length,
      approved: reviews.filter((r) => r.status === 'approved').length,
      hidden: reviews.filter((r) => r.status === 'hidden').length,
    }),
    [reviews]
  );

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (r.productName || '').toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.orderNumber || '').toLowerCase().includes(q)
      );
    });
  }, [reviews, searchQuery, statusFilter]);

  const handleModerateStatus = async (
    review: ProductReview,
    nextStatus: ReviewStatus
  ) => {
    setBusyId(review.id);
    try {
      await moderateReviewAdmin({
        reviewId: review.id,
        productId: review.productId,
        status: nextStatus,
      });
      await Promise.all([onRefreshReviews(), refreshCatalog()]);
      showToast(
        nextStatus === 'approved'
          ? isAr
            ? 'تمت الموافقة على التقييم ونشره.'
            : 'Review approved and published.'
          : isAr
          ? 'تم إخفاء التقييم عن العملاء.'
          : 'Review hidden from storefront.',
        'success'
      );
    } catch {
      showToast(
        isAr ? 'تعذر تحديث حالة التقييم.' : 'Failed to update review status.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveReply = async (review: ProductReview) => {
    setBusyId(review.id);
    try {
      await moderateReviewAdmin({
        reviewId: review.id,
        productId: review.productId,
        status: review.status,
        adminReply: replyDraft.trim(),
        adminUid: user?.uid || 'admin',
      });
      setReplyingId(null);
      setReplyDraft('');
      await onRefreshReviews();
      showToast(isAr ? 'تم حفظ رد الإدارة.' : 'Admin reply saved.', 'success');
    } catch {
      showToast(isAr ? 'تعذر حفظ الرد.' : 'Failed to save reply.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReviewAdmin(deleteTarget.id, deleteTarget.productId);
      setDeleteTarget(null);
      await Promise.all([onRefreshReviews(), refreshCatalog()]);
      showToast(isAr ? 'تم حذف التقييم بنجاح.' : 'Review deleted successfully.', 'success');
    } catch {
      showToast(isAr ? 'تعذر حذف التقييم.' : 'Failed to delete review.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
            {isAr ? 'التقييمات والتعليقات' : 'Product Reviews & Ratings'}
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {isAr
              ? 'مراجعة تقييمات وتعليقات العملاء على المنتجات: الموافقة، الإخفاء، الرد، أو الحذف.'
              : 'Moderate customer product reviews: approve, hide, reply, or delete.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefreshReviews()}
          className="px-4 py-2 rounded-full border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: isAr ? `الكل (${counts.all})` : `All (${counts.all})` },
              {
                id: 'pending',
                label: isAr ? `بانتظار الموافقة (${counts.pending})` : `Pending (${counts.pending})`,
              },
              {
                id: 'approved',
                label: isAr ? `منشور (${counts.approved})` : `Approved (${counts.approved})`,
              },
              {
                id: 'hidden',
                label: isAr ? `مخفي (${counts.hidden})` : `Hidden (${counts.hidden})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isAr
                ? 'بحث بالمنتج، العميل، أو التعليق...'
                : 'Search product, customer, or comment...'
            }
            className="w-full h-10 ps-10 pe-4 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
        </div>
      </div>

      {filteredReviews.length === 0 ? (
        <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center text-sm text-[var(--text-secondary)]">
          {isAr ? 'لا توجد تقييمات مطابقة حالياً.' : 'No matching reviews found.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReviews.map((review) => {
            const prod = allProducts.find((p) => p.id === review.productId);
            const productName = review.productName || prod?.name || review.productId;
            const productImage = review.productImage || prod?.images?.[0] || '';
            const busy = busyId === review.id;
            const isReplying = replyingId === review.id;

            return (
              <div
                key={review.id}
                className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-16 h-14 rounded-2xl bg-[var(--bg-secondary)] overflow-hidden shrink-0">
                      <SneakerImage
                        src={productImage}
                        alt={productName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <h3 className="font-display font-bold text-sm sm:text-base leading-snug text-[var(--text-primary)] line-clamp-2 break-words max-w-full">
                          {productName}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            review.status === 'approved'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : review.status === 'hidden'
                              ? 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {review.status === 'approved'
                            ? isAr
                              ? 'منشور'
                              : 'Approved'
                            : review.status === 'hidden'
                            ? isAr
                              ? 'مخفي'
                              : 'Hidden'
                            : isAr
                            ? 'بانتظار الموافقة'
                            : 'Pending'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-xs text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {review.customerName}
                        </span>
                        {review.orderNumber ? (
                          <span className="font-mono text-[11px]">
                            · {review.orderNumber}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            · {isAr ? 'تقييم عام' : 'General review'}
                          </span>
                        )}
                        {formatReviewDate(review.createdAt, isAr) && (
                          <span>· {formatReviewDate(review.createdAt, isAr)}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 pt-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= review.rating
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-neutral-300 dark:text-neutral-700'
                            }`}
                          />
                        ))}
                        <span className="text-xs font-bold text-[var(--text-primary)] ms-1 tabular-nums">
                          {review.rating}/5
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {review.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleModerateStatus(review, 'approved')}
                        className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'موافقة' : 'Approve'}</span>
                      </button>
                    )}

                    {review.status !== 'hidden' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleModerateStatus(review, 'hidden')}
                        className="px-3.5 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إخفاء' : 'Hide'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (isReplying) {
                          setReplyingId(null);
                        } else {
                          setReplyingId(review.id);
                          setReplyDraft(review.adminReply || '');
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <MessageSquareReply className="w-3.5 h-3.5" />
                      <span>
                        {review.adminReply
                          ? isAr
                            ? 'تعديل الرد'
                            : 'Edit Reply'
                          : isAr
                          ? 'رد'
                          : 'Reply'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(review)}
                      className="px-3.5 py-1.5 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف' : 'Delete'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[var(--text-primary)] bg-[var(--bg-secondary)] rounded-2xl p-3.5 leading-relaxed">
                  {review.comment}
                </p>

                {review.adminReply && !isReplying && (
                  <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/25 p-3.5 space-y-1">
                    <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 block">
                      {isAr ? 'رد الإدارة:' : 'Store Reply:'}
                    </span>
                    <p className="text-xs sm:text-sm text-emerald-950 dark:text-emerald-100 leading-relaxed">
                      {review.adminReply}
                    </p>
                  </div>
                )}

                {isReplying && (
                  <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-3.5 space-y-2.5">
                    <textarea
                      rows={2}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={
                        isAr
                          ? 'اكتب رد الإدارة على تقييم العميل...'
                          : 'Write store reply to customer review...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(null);
                          setReplyDraft('');
                        }}
                        className="px-4 py-1.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveReply(review)}
                        className="px-4 py-1.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {busy
                          ? '...'
                          : isAr
                          ? 'حفظ الرد'
                          : 'Save Reply'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Delete Review Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] rounded-3xl p-6 shadow-2xl border border-[var(--border-color)] space-y-4"
          >
            <div className="w-11 h-11 rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                {isAr ? 'تأكيد حذف التقييم' : 'Confirm Review Deletion'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {deleteTarget.customerName} · {deleteTarget.productName || deleteTarget.productId}
              </p>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] bg-[var(--bg-secondary)] rounded-2xl p-3 line-clamp-3">
              &ldquo;{deleteTarget.comment}&rdquo;
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-5 py-2.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deleting
                  ? isAr
                    ? 'جاري الحذف...'
                    : 'Deleting...'
                  : isAr
                  ? 'حذف'
                  : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
