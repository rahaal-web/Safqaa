import React, { useState } from 'react';
import {
  AlertTriangle,
  Flag,
  X,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../context/StoreContext';
import { createContentReport } from '../services/firestoreService';
import { ReportReason, ReportTargetType } from '../types/store';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  targetOwnerId?: string;
  productId?: string;
}

interface ReportModalProps {
  target: ReportTarget | null;
  onClose: () => void;
}

const REASON_OPTIONS: { value: ReportReason; ar: string; en: string }[] = [
  { value: 'inappropriate', ar: 'محتوى غير لائق أو مسيء', en: 'Inappropriate or offensive content' },
  { value: 'harassment', ar: 'مضايقة أو خطاب كراهية', en: 'Harassment or hate speech' },
  { value: 'spam', ar: 'محتوى مزعج أو إعلاني', en: 'Spam or misleading promotion' },
  { value: 'fraud', ar: 'احتيال أو تضليل', en: 'Fraud or deceptive listing' },
  { value: 'counterfeit', ar: 'منتج مقلد أو ينتهك الحقوق', en: 'Counterfeit or IP violation' },
  { value: 'other', ar: 'سبب آخر', en: 'Other reason' },
];

export const ReportModal: React.FC<ReportModalProps> = ({ target, onClose }) => {
  const { user, userProfile, isRtl, navigate, showToast } = useStore();
  const [reason, setReason] = useState<ReportReason>('inappropriate');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useHistoryOverlay('report-content-modal', Boolean(target), () => {
    if (!submitting) onClose();
  });

  if (!target) return null;

  const typeLabel =
    target.targetType === 'review'
      ? isRtl
        ? 'تقييم'
        : 'review'
      : target.targetType === 'merchant'
      ? isRtl
        ? 'تاجر'
        : 'merchant'
      : isRtl
      ? 'منتج'
      : 'product';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onClose();
      navigate('auth');
      return;
    }
    if (userProfile?.blocked) {
      showToast(
        isRtl
          ? 'تم تقييد حسابك ولا يمكنك إرسال بلاغات جديدة.'
          : 'Your account is restricted and cannot submit reports.',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      await createContentReport({
        targetType: target.targetType,
        targetId: target.targetId,
        targetLabel: target.targetLabel,
        targetOwnerId: target.targetOwnerId,
        productId: target.productId,
        reason,
        details: details.trim() || undefined,
        reporterId: user.uid,
      });
      showToast(
        isRtl
          ? 'تم إرسال البلاغ بنجاح وسيراجعه فريق الإدارة.'
          : 'Report submitted. Our moderation team will review it.',
        'success'
      );
      setDetails('');
      setReason('inappropriate');
      onClose();
    } catch {
      showToast(
        isRtl
          ? 'تعذر إرسال البلاغ الآن. يرجى المحاولة مرة أخرى.'
          : 'Could not submit the report right now. Please try again.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display font-bold text-base text-[var(--text-primary)]">
                {isRtl ? `الإبلاغ عن ${typeLabel}` : `Report ${typeLabel}`}
              </h2>
              <p className="text-xs text-[var(--text-muted)] truncate max-w-[240px]">
                {target.targetLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={isRtl ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-muted)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isRtl
                  ? 'يرجى تسجيل الدخول لإرسال بلاغ حتى نتمكن من مراجعته ومنع البلاغات المزعجة.'
                  : 'Please sign in to submit a report so we can review it and prevent spam.'}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full bg-[var(--bg-input)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('auth');
                }}
                className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer"
              >
                {isRtl ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--text-secondary)] block">
                {isRtl ? 'سبب البلاغ' : 'Reason for report'}
              </label>
              <div className="space-y-1.5">
                {REASON_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border text-xs font-semibold cursor-pointer transition-colors ${
                      reason === opt.value
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={opt.value}
                      checked={reason === opt.value}
                      onChange={() => setReason(opt.value)}
                      className="accent-[var(--brand-primary)]"
                    />
                    <span>{isRtl ? opt.ar : opt.en}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-secondary)] block">
                {isRtl ? 'تفاصيل إضافية (اختياري)' : 'Additional details (optional)'}
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  isRtl
                    ? 'اكتب أي تفاصيل تساعدنا في مراجعة البلاغ...'
                    : 'Share any details that help us review this report...'
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2.5 rounded-full bg-[var(--bg-input)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? isRtl
                    ? 'جاري الإرسال...'
                    : 'Submitting...'
                  : isRtl
                  ? 'إرسال البلاغ'
                  : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
