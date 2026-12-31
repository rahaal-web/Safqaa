import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Flag,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldAlert,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  deleteProductAdmin,
  deleteReviewAdmin,
  fetchAllMerchantsAdmin,
  setUserBlockedAdmin,
  updateContentReportStatusAdmin,
  updateMerchantAccountAdmin,
} from '../../services/firestoreService';
import {
  ContentReport,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  UserProfile,
} from '../../types/store';

interface AdminReportsTabProps {
  reports: ContentReport[];
  adminUsers: UserProfile[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const REASON_LABELS: Record<ReportReason, { ar: string; en: string }> = {
  spam: { ar: 'محتوى مزعج أو إعلاني', en: 'Spam or misleading promotion' },
  harassment: { ar: 'مضايقة أو خطاب كراهية', en: 'Harassment or hate speech' },
  inappropriate: { ar: 'محتوى غير لائق أو مسيء', en: 'Inappropriate or offensive content' },
  fraud: { ar: 'احتيال أو تضليل', en: 'Fraud or deceptive listing' },
  counterfeit: { ar: 'منتج مقلد أو ينتهك الحقوق', en: 'Counterfeit or IP violation' },
  other: { ar: 'سبب آخر', en: 'Other' },
};

const TARGET_LABELS: Record<ReportTargetType, { ar: string; en: string }> = {
  review: { ar: 'تقييم', en: 'Review' },
  product: { ar: 'منتج', en: 'Product' },
  merchant: { ar: 'تاجر', en: 'Merchant' },
};

function formatDate(val: unknown, isAr: boolean): string {
  if (!val) return '';
  let d: Date | null = null;
  if (val instanceof Date) d = val;
  else if (typeof val === 'string' || typeof val === 'number') d = new Date(val);
  else if (typeof val === 'object' && val !== null && 'seconds' in val) {
    d = new Date(Number((val as { seconds: number }).seconds) * 1000);
  }
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const AdminReportsTab: React.FC<AdminReportsTabProps> = ({
  reports,
  adminUsers,
  loading,
  onRefresh,
}) => {
  const { isRtl, user, showToast, refreshCatalog } = useStore();
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('open');
  const [typeFilter, setTypeFilter] = useState<'all' | ReportTargetType>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const usersById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    adminUsers.forEach((u) => map.set(u.uid, u));
    return map;
  }, [adminUsers]);

  const counts = useMemo(() => {
    return {
      all: reports.length,
      open: reports.filter((r) => r.status === 'open').length,
      resolved: reports.filter((r) => r.status === 'resolved').length,
      dismissed: reports.filter((r) => r.status === 'dismissed').length,
    };
  }, [reports]);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (typeFilter !== 'all' && r.targetType !== typeFilter) return false;
      return true;
    });
  }, [reports, statusFilter, typeFilter]);

  const handleRemoveContent = async (report: ContentReport) => {
    setBusyId(report.id);
    try {
      if (report.targetType === 'review') {
        await deleteReviewAdmin(report.targetId, report.productId || '');
      } else if (report.targetType === 'product') {
        await deleteProductAdmin(report.targetId);
        await refreshCatalog();
      } else if (report.targetType === 'merchant') {
        const merchants = await fetchAllMerchantsAdmin();
        const existingMerchant = merchants.find((m) => m.userId === report.targetId);
        await updateMerchantAccountAdmin({
          userId: report.targetId,
          allowedCategoryIds: existingMerchant?.allowedCategoryIds || [],
          status: 'suspended',
          suspendedReason: isRtl
            ? `تم تعليق المتجر بسبب بلاغ: ${REASON_LABELS[report.reason]?.ar || report.reason}`
            : `Suspended due to report: ${REASON_LABELS[report.reason]?.en || report.reason}`,
        });
      }
      await updateContentReportStatusAdmin({
        reportId: report.id,
        status: 'resolved',
        actionTaken:
          report.targetType === 'merchant' ? 'merchant_suspended' : 'content_removed',
        resolvedBy: user?.uid,
      });
      await onRefresh();
      showToast(
        isRtl
          ? report.targetType === 'merchant'
            ? 'تم تعليق التاجر وإغلاق البلاغ.'
            : 'تم حذف المحتوى وإغلاق البلاغ.'
          : report.targetType === 'merchant'
          ? 'Merchant suspended and report resolved.'
          : 'Content removed and report resolved.',
        'success'
      );
    } catch {
      showToast(
        isRtl ? 'تعذر تنفيذ الإجراء على المحتوى.' : 'Could not complete content action.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBlockOwner = async (report: ContentReport, block: boolean) => {
    const ownerId =
      report.targetType === 'merchant' ? report.targetId : report.targetOwnerId;
    if (!ownerId || ownerId === 'store') {
      showToast(
        isRtl
          ? 'لا يوجد حساب مستخدم مرتبط بهذا البلاغ.'
          : 'No user account is linked to this report.',
        'error'
      );
      return;
    }
    setBusyId(report.id);
    try {
      await setUserBlockedAdmin(
        ownerId,
        block,
        block
          ? isRtl
            ? `تم الحظر بعد مراجعة بلاغ (${REASON_LABELS[report.reason]?.ar || report.reason})`
            : `Blocked following report (${REASON_LABELS[report.reason]?.en || report.reason})`
          : undefined
      );
      if (block && report.targetType === 'merchant') {
        try {
          const merchants = await fetchAllMerchantsAdmin();
          const existingMerchant = merchants.find((m) => m.userId === ownerId);
          if (existingMerchant) {
            await updateMerchantAccountAdmin({
              userId: ownerId,
              allowedCategoryIds: existingMerchant.allowedCategoryIds || [],
              status: 'suspended',
              suspendedReason: 'Blocked by moderator',
            });
          }
        } catch {
          // Best-effort merchant suspension
        }
      }
      if (block && report.status === 'open') {
        await updateContentReportStatusAdmin({
          reportId: report.id,
          status: 'resolved',
          actionTaken: 'user_blocked',
          resolvedBy: user?.uid,
        });
      }
      await onRefresh();
      showToast(
        block
          ? isRtl
            ? 'تم حظر المستخدم بنجاح.'
            : 'User blocked successfully.'
          : isRtl
          ? 'تم فك الحظر عن المستخدم.'
          : 'User unblocked successfully.',
        'success'
      );
    } catch {
      showToast(
        isRtl ? 'تعذر تحديث حالة حظر المستخدم.' : 'Failed to update user block status.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSetStatus = async (report: ContentReport, status: ReportStatus) => {
    setBusyId(report.id);
    try {
      await updateContentReportStatusAdmin({
        reportId: report.id,
        status,
        actionTaken: status === 'dismissed' ? 'dismissed' : 'reviewed',
        resolvedBy: user?.uid,
      });
      await onRefresh();
      showToast(
        isRtl ? 'تم تحديث حالة البلاغ.' : 'Report status updated.',
        'success'
      );
    } catch {
      showToast(
        isRtl ? 'تعذر تحديث حالة البلاغ.' : 'Failed to update report status.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)] flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-500" />
            <span>{isRtl ? 'البلاغات ومراجعة المحتوى' : 'Reports & Moderation'}</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {isRtl
              ? 'راجع بلاغات المستخدمين حول التقييمات والمنتجات والتجار، واحذف المحتوى المخالف أو احظر الحساب.'
              : 'Review user reports on reviews, products, and merchants. Remove violating content or block accounts.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isRtl ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['open', 'resolved', 'dismissed', 'all'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                statusFilter === st
                  ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] font-bold'
                  : 'bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <span>
                {st === 'open'
                  ? isRtl
                    ? 'مفتوحة'
                    : 'Open'
                  : st === 'resolved'
                  ? isRtl
                    ? 'تمت المعالجة'
                    : 'Resolved'
                  : st === 'dismissed'
                  ? isRtl
                    ? 'مرفوضة'
                    : 'Dismissed'
                  : isRtl
                  ? 'الكل'
                  : 'All'}
              </span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] tabular-nums bg-black/10 dark:bg-white/10">
                {counts[st]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'review', 'product', 'merchant'] as const).map((tt) => (
            <button
              key={tt}
              type="button"
              onClick={() => setTypeFilter(tt)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                typeFilter === tt
                  ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                  : 'bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {tt === 'all'
                ? isRtl
                  ? 'كل الأنواع'
                  : 'All types'
                : isRtl
                ? TARGET_LABELS[tt].ar
                : TARGET_LABELS[tt].en}
            </button>
          ))}
        </div>
      </div>

      {/* Reports List */}
      {loading && reports.length === 0 ? (
        <div className="py-12 text-center text-sm text-[var(--text-muted)]">
          {isRtl ? 'جارٍ تحميل البلاغات...' : 'Loading reports...'}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-10 text-center space-y-2">
          <Flag className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {isRtl ? 'لا توجد بلاغات في هذا القسم' : 'No reports in this view'}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {isRtl
              ? 'ستظهر هنا البلاغات التي يرسلها المستخدمون لمراجعتها.'
              : 'User-submitted reports will appear here for review.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((report) => {
            const ownerId =
              report.targetType === 'merchant' ? report.targetId : report.targetOwnerId;
            const ownerProfile = ownerId ? usersById.get(ownerId) : undefined;
            const reporterProfile = usersById.get(report.reporterId);
            const isOwnerBlocked = Boolean(ownerProfile?.blocked);
            const isBusy = busyId === report.id;

            const Icon =
              report.targetType === 'review'
                ? MessageSquare
                : report.targetType === 'product'
                ? Package
                : Store;

            return (
              <div
                key={report.id}
                className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-4 sm:p-5 space-y-3 shadow-[var(--shadow-card)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {isRtl
                            ? TARGET_LABELS[report.targetType].ar
                            : TARGET_LABELS[report.targetType].en}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            report.status === 'open'
                              ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                              : report.status === 'resolved'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                          }`}
                        >
                          {report.status === 'open'
                            ? isRtl
                              ? 'مفتوح'
                              : 'Open'
                            : report.status === 'resolved'
                            ? isRtl
                              ? 'تمت المعالجة'
                              : 'Resolved'
                            : isRtl
                            ? 'مرفوض'
                            : 'Dismissed'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          {isRtl
                            ? REASON_LABELS[report.reason]?.ar || report.reason
                            : REASON_LABELS[report.reason]?.en || report.reason}
                        </span>
                        {isOwnerBlocked && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white">
                            {isRtl ? 'المستخدم محظور' : 'User Blocked'}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-[var(--text-primary)] mt-1 break-words">
                        {report.targetLabel || report.targetId}
                      </p>
                      {report.details && (
                        <p className="text-xs text-[var(--text-secondary)] mt-1 whitespace-pre-wrap">
                          {report.details}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] mt-2">
                        <span>
                          {isRtl ? 'المبلّغ:' : 'Reporter:'}{' '}
                          {reporterProfile?.displayName || report.reporterId.slice(0, 8)}
                        </span>
                        {ownerId && ownerId !== 'store' && (
                          <span>
                            {isRtl ? 'صاحب المحتوى:' : 'Owner:'}{' '}
                            {ownerProfile?.displayName || ownerId.slice(0, 8)}
                          </span>
                        )}
                        {Boolean(report.createdAt) && <span>{formatDate(report.createdAt, isRtl)}</span>}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Moderation Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-color)]">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRemoveContent(report)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {report.targetType === 'merchant'
                        ? isRtl
                          ? 'تعليق التاجر'
                          : 'Suspend Merchant'
                        : isRtl
                        ? 'حذف المحتوى'
                        : 'Remove Content'}
                    </span>
                  </button>

                  {ownerId && ownerId !== 'store' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleBlockOwner(report, !isOwnerBlocked)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        isOwnerBlocked
                          ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                          : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>
                        {isOwnerBlocked
                          ? isRtl
                            ? 'فك حظر المستخدم'
                            : 'Unblock User'
                          : isRtl
                          ? 'حظر المستخدم'
                          : 'Block User'}
                      </span>
                    </button>
                  )}

                  {report.status === 'open' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSetStatus(report, 'resolved')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isRtl ? 'تعليم كمعالج' : 'Mark Resolved'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSetStatus(report, 'dismissed')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{isRtl ? 'رفض البلاغ' : 'Dismiss'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
