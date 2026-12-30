import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellRing,
  CheckCheck,
  Clock,
  Eye,
  EyeOff,
  Link2,
  Pencil,
  RotateCcw,
  Search,
  Send,
  Smartphone,
  Trash2,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useHistoryOverlay } from '../../context/StoreContext';
import { UserProfile } from '../../types/store';

export interface PushReceipt {
  model: string;
  email: string;
  received: number;
  opened: number | null;
}

export interface SentPushNotification {
  id: string;
  title: string;
  body: string;
  at: number;
  receipts: PushReceipt[];
}

export interface PushCachedMeta {
  image?: string;
  link?: string;
}

export interface PushConfirmPayload {
  mode: 'send' | 'resend' | 'send_scheduled' | 'send_draft';
  title: string;
  body: string;
  image?: string;
  link?: string;
  recipientsCount?: number;
  heading: string;
  description: string;
  confirmLabel?: string;
}

export function formatPushDate(ts?: number | null): string {
  if (!ts || !Number.isFinite(ts)) return '—';
  const normalized = ts < 1e12 ? ts * 1000 : ts;
  try {
    return new Date(normalized).toLocaleString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

/* -------------------------------------------------------------------------- */
/* Confirmation Modal (موافق / إلغاء)                                          */
/* -------------------------------------------------------------------------- */

interface PushSendConfirmModalProps {
  payload: PushConfirmPayload | null;
  busy: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const PushSendConfirmModal: React.FC<PushSendConfirmModalProps> = ({
  payload,
  busy,
  onConfirm,
  onCancel,
}) => {
  useHistoryOverlay('admin-push-send-confirm', Boolean(payload), () => {
    if (!busy) onCancel();
  });

  return (
    <AnimatePresence>
      {payload && (
        <motion.div
          key="push-confirm-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!busy) onCancel();
          }}
        >
          <motion.div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="push-confirm-title"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] rounded-3xl p-6 shadow-2xl border border-[var(--border-color)] space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                  {payload.mode === 'resend' ? (
                    <RotateCcw className="w-5 h-5" />
                  ) : (
                    <BellRing className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3
                    id="push-confirm-title"
                    className="font-display font-bold text-lg text-[var(--text-primary)] leading-snug"
                  >
                    {payload.heading}
                  </h3>
                  {typeof payload.recipientsCount === 'number' && (
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                      الأجهزة المسجلة المستهدفة: {payload.recipientsCount}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preview Card */}
            <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] p-3.5 space-y-2.5">
              <div className="flex items-start gap-3">
                {payload.image ? (
                  <img
                    src={payload.image}
                    alt=""
                    className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[var(--border-color)]"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center shrink-0">
                    <Send className="w-4 h-4 text-[var(--brand-primary)]" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-display font-bold text-sm text-[var(--text-primary)] break-words">
                    {payload.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed break-words line-clamp-3">
                    {payload.body}
                  </p>
                </div>
              </div>
              {payload.link && (
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl px-2.5 py-1.5">
                  <Link2 className="w-3.5 h-3.5 shrink-0 text-[var(--brand-primary)]" />
                  <span dir="ltr" className="truncate">
                    {payload.link}
                  </span>
                </div>
              )}
            </div>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {payload.description}
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onConfirm()}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{busy ? 'جاري الإرسال...' : payload.confirmLabel || 'موافق'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="px-5 py-3 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-sm font-bold border border-[var(--border-color)] transition-colors cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------------------------------------------------- */
/* Destructive Confirm Modal (حذف / إلغاء)                                     */
/* -------------------------------------------------------------------------- */

export interface PushDeleteConfirmPayload {
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}

interface PushDeleteConfirmModalProps {
  payload: PushDeleteConfirmPayload | null;
  busy: boolean;
  onCancel: () => void;
}

export const PushDeleteConfirmModal: React.FC<PushDeleteConfirmModalProps> = ({
  payload,
  busy,
  onCancel,
}) => {
  useHistoryOverlay('admin-push-delete-confirm', Boolean(payload), () => {
    if (!busy) onCancel();
  });

  return (
    <AnimatePresence>
      {payload && (
        <motion.div
          key="push-delete-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[96] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!busy) onCancel();
          }}
        >
          <motion.div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="push-delete-title"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full bg-[var(--bg-card)] rounded-3xl p-6 shadow-2xl border border-[var(--border-color)] space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3
                id="push-delete-title"
                className="font-display font-bold text-lg text-[var(--text-primary)]"
              >
                {payload.title}
              </h3>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {payload.description}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void payload.onConfirm()}
                className="px-5 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? 'جاري التنفيذ...' : payload.confirmLabel || 'موافق'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="px-5 py-2.5 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-sm font-bold border border-[var(--border-color)] transition-colors cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------------------------------------------------- */
/* Sent Notification Details & Registered Recipients Modal                     */
/* -------------------------------------------------------------------------- */

type RecipientFilter = 'all' | 'registered' | 'opened' | 'unopened';

interface PushDetailsModalProps {
  notification: SentPushNotification | null;
  meta?: PushCachedMeta;
  usersByEmail: Record<string, UserProfile>;
  onClose: () => void;
  onResend: (n: SentPushNotification) => void;
  onLoadToEditor: (n: SentPushNotification) => void;
  onDelete: (n: SentPushNotification) => void;
}

export const PushDetailsModal: React.FC<PushDetailsModalProps> = ({
  notification,
  meta,
  usersByEmail,
  onClose,
  onResend,
  onLoadToEditor,
  onDelete,
}) => {
  const [filter, setFilter] = useState<RecipientFilter>('all');
  const [query, setQuery] = useState('');

  useHistoryOverlay('admin-push-details', Boolean(notification), onClose);

  const enrichedReceipts = useMemo(() => {
    if (!notification) return [];
    const list = notification.receipts.map((r, idx) => {
      const emailKey = (r.email || '').trim().toLowerCase();
      const user = emailKey ? usersByEmail[emailKey] : undefined;
      const isRegistered = Boolean(emailKey);
      const isOpened = Boolean(r.opened);
      return {
        key: `${emailKey || r.model}-${r.received}-${idx}`,
        receipt: r,
        user,
        isRegistered,
        isOpened,
      };
    });

    // Sort: opened registered -> unopened registered -> opened anon -> unopened anon
    list.sort((a, b) => {
      const score = (x: typeof a) =>
        (x.isRegistered ? 2 : 0) + (x.isOpened ? 1 : 0);
      return score(b) - score(a) || (b.receipt.opened || b.receipt.received) - (a.receipt.opened || a.receipt.received);
    });
    return list;
  }, [notification, usersByEmail]);

  const counts = useMemo(() => {
    const total = enrichedReceipts.length;
    const registered = enrichedReceipts.filter((x) => x.isRegistered).length;
    const opened = enrichedReceipts.filter((x) => x.isOpened).length;
    const unopened = total - opened;
    const registeredOpened = enrichedReceipts.filter((x) => x.isRegistered && x.isOpened).length;
    const openRate = total > 0 ? Math.round((opened / total) * 100) : 0;
    return { total, registered, opened, unopened, registeredOpened, openRate };
  }, [enrichedReceipts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedReceipts.filter((item) => {
      if (filter === 'registered' && !item.isRegistered) return false;
      if (filter === 'opened' && !item.isOpened) return false;
      if (filter === 'unopened' && item.isOpened) return false;
      if (!q) return true;
      return (
        (item.user?.displayName || '').toLowerCase().includes(q) ||
        (item.receipt.email || '').toLowerCase().includes(q) ||
        (item.user?.phone || '').toLowerCase().includes(q) ||
        (item.receipt.model || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedReceipts, filter, query]);

  return (
    <AnimatePresence>
      {notification && (
        <motion.div
          key="push-details-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="push-details-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88dvh] bg-[var(--bg-card)] rounded-t-3xl sm:rounded-3xl border border-[var(--border-color)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 p-5 border-b border-[var(--border-color)] shrink-0">
              <div className="min-w-0 flex-1 space-y-1">
                <h3
                  id="push-details-title"
                  className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] break-words"
                >
                  {notification.title}
                </h3>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  تاريخ الإرسال: {formatPushDate(notification.at)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body (scrollable) */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Notification Content */}
              <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] p-3.5 space-y-2.5">
                <div className="flex items-start gap-3">
                  {meta?.image && (
                    <img
                      src={meta.image}
                      alt=""
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[var(--border-color)]"
                    />
                  )}
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed break-words flex-1">
                    {notification.body}
                  </p>
                </div>
                {meta?.link && (
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl px-2.5 py-1.5">
                    <Link2 className="w-3.5 h-3.5 shrink-0 text-[var(--brand-primary)]" />
                    <span dir="ltr" className="truncate">
                      {meta.link}
                    </span>
                  </div>
                )}
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] p-3 text-center">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {counts.total}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] font-bold">وصل إلى</div>
                </div>
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-center">
                  <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {counts.opened}
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                    فتحه ({counts.openRate}%)
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--brand-primary-soft)] border border-[var(--brand-primary)]/25 p-3 text-center">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {counts.registered}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] font-bold">
                    مسجل بحساب
                  </div>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    تفاصيل المستلمين
                  </h4>
                  <span className="text-xs text-[var(--text-muted)] tabular-nums">
                    فتح من المسجلين: {counts.registeredOpened} / {counts.registered}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['all', `الكل (${counts.total})`],
                      ['registered', `بحساب (${counts.registered})`],
                      ['opened', `فتحه (${counts.opened})`],
                      ['unopened', `لم يفتح (${counts.unopened})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`rounded-xl px-2 py-2 text-[11px] font-bold transition-colors cursor-pointer border ${
                        filter === key
                          ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] border-[var(--brand-primary)]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {enrichedReceipts.length > 3 && (
                  <div className="relative">
                    <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="ابحث بالاسم أو الإيميل أو الجهاز..."
                      className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] pr-10 pl-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40"
                    />
                  </div>
                )}
              </div>

              {/* Recipient List */}
              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
                  لا توجد نتائج مطابقة لهذا الفلتر حالياً.
                </div>
              ) : (
                <div className="space-y-2">
                  {filtered.map(({ key, receipt, user, isRegistered, isOpened }) => {
                    const primaryLabel =
                      user?.displayName?.trim() ||
                      receipt.email ||
                      receipt.model ||
                      'جهاز غير معروف';
                    return (
                      <div
                        key={key}
                        className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] p-3 flex items-start gap-3"
                      >
                        {user?.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover shrink-0 border border-[var(--border-color)]"
                          />
                        ) : (
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                              isRegistered
                                ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                                : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-color)]'
                            }`}
                          >
                            {isRegistered ? (
                              <UserCheck className="w-4 h-4" />
                            ) : (
                              <UserRound className="w-4 h-4" />
                            )}
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                                {primaryLabel}
                              </p>
                              {isRegistered ? (
                                <p
                                  dir="ltr"
                                  className="text-[11px] text-[var(--text-secondary)] truncate text-right"
                                >
                                  {receipt.email}
                                </p>
                              ) : (
                                <p className="text-[11px] text-[var(--text-muted)]">
                                  جهاز غير مسجل بحساب
                                </p>
                              )}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                                isOpened
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {isOpened ? (
                                <>
                                  <Eye className="w-3 h-3" />
                                  <span>فتحه</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3 h-3" />
                                  <span>وصله</span>
                                </>
                              )}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                            {receipt.model && (
                              <span className="inline-flex items-center gap-1">
                                <Smartphone className="w-3 h-3" />
                                <span>{receipt.model}</span>
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <CheckCheck className="w-3 h-3" />
                              <span>وصل: {formatPushDate(receipt.received)}</span>
                            </span>
                            {isOpened && (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 tabular-nums">
                                <Clock className="w-3 h-3" />
                                <span>فُتح: {formatPushDate(receipt.opened)}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-[var(--border-color)] bg-[var(--bg-card)] grid grid-cols-3 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onResend(notification)}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs sm:text-sm font-extrabold py-2.5 px-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة إرسال</span>
              </button>
              <button
                type="button"
                onClick={() => onLoadToEditor(notification)}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] text-xs sm:text-sm font-bold py-2.5 px-2 cursor-pointer transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>تعديل</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(notification)}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs sm:text-sm font-bold py-2.5 px-2 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
