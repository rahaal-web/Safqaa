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
          <h2 className="font-display font-bold text-xl text-[#111114]">
            {isAr ? 'التقييمات والتعليقات' : 'Product Reviews & Ratings'}
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            {isAr
              ? 'مراجعة تقييمات وتعليقات العملاء على المنتجات: الموافقة، الإخفاء، الرد، أو الحذف.'
              : 'Moderate customer product reviews: approve, hide, reply, or delete.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefreshReviews()}
          className="px-4 py-2 rounded-full border border-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#F5F5F7] cursor-pointer"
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
                  : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isAr
                ? 'بحث بالمنتج، العميل، أو التعليق...'
                : 'Search product, customer, or comment...'
            }
            className="w-full h-10 ps-10 pe-4 rounded-full bg-[#F5F5F7] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
        </div>
      </div>

      {filteredReviews.length === 0 ? (
        <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center text-sm text-neutral-500">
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
                className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-16 h-14 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
                      <SneakerImage
                        src={productImage}
                        alt={productName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-sm sm:text-base text-[#111114] truncate">
                          {productName}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            review.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : review.status === 'hidden'
                              ? 'bg-neutral-200 text-neutral-700'
                              : 'bg-amber-50 text-amber-700'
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

                      <div className="flex items-center gap-2 flex-wrap text-xs text-neutral-500">
                        <span className="font-semibold text-[#111114]">
                          {review.customerName}
                        </span>
                        {review.orderNumber ? (
                          <span className="font-mono text-[11px]">
                            · {review.orderNumber}
                          </span>
                        ) : (
                          <span className="text-[11px] text-neutral-400">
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
                                : 'text-neutral-200'
                            }`}
                          />
                        ))}
                        <span className="text-xs font-bold text-[#111114] ms-1 tabular-nums">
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
                        className="px-3.5 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-neutral-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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
                      className="px-3.5 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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
                      className="px-3.5 py-1.5 rounded-full bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف' : 'Delete'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#111114] bg-[#F5F5F7] rounded-2xl p-3.5 leading-relaxed">
                  {review.comment}
                </p>

                {review.adminReply && !isReplying && (
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3.5 space-y-1">
                    <span className="text-[11px] font-bold text-emerald-800 block">
                      {isAr ? 'رد الإدارة:' : 'Store Reply:'}
                    </span>
                    <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                      {review.adminReply}
                    </p>
                  </div>
                )}

                {isReplying && (
                  <div className="rounded-2xl bg-[#FAFAFB] border border-neutral-200 p-3.5 space-y-2.5">
                    <textarea
                      rows={2}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={
                        isAr
                          ? 'اكتب رد الإدارة على تقييم العميل...'
                          : 'Write store reply to customer review...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-neutral-200 text-xs sm:text-sm"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(null);
                          setReplyDraft('');
                        }}
                        className="px-4 py-1.5 rounded-full bg-white border border-neutral-200 text-xs font-semibold cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveReply(review)}
                        className="px-4 py-1.5 rounded-full bg-[#111114] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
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
            className="max-w-md w-full bg-white rounded-3xl p-6 shadow-2xl border border-neutral-100 space-y-4"
          >
            <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-[#111114]">
                {isAr ? 'تأكيد حذف التقييم' : 'Confirm Review Deletion'}
              </h3>
              <p className="text-xs text-neutral-500">
                {deleteTarget.customerName} · {deleteTarget.productName || deleteTarget.productId}
              </p>
            </div>
            <p className="text-xs sm:text-sm text-neutral-600 bg-[#F5F5F7] rounded-2xl p-3 line-clamp-3">
              &ldquo;{deleteTarget.comment}&rdquo;
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-5 py-2.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-xs font-bold text-[#111114] cursor-pointer disabled:opacity-50"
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
