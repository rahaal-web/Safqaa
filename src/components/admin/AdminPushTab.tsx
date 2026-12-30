import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Timer,
  Trash2,
  Undo2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { auth } from '../../lib/firebase';
import { fetchAllUsersAdmin } from '../../services/firestoreService';
import { UserProfile } from '../../types/store';
import {
  formatPushDate,
  PushCachedMeta,
  PushConfirmPayload,
  PushDeleteConfirmModal,
  PushDeleteConfirmPayload,
  PushDetailsModal,
  PushSendConfirmModal,
  SentPushNotification,
} from './AdminPushModals';
import { PushTargetPicker } from './PushTargetPicker';

const PUSH_URL = 'https://safqah-push.rahaal712.workers.dev';

const STORAGE_DRAFTS_KEY = 'safqa_push_drafts_v1';
const STORAGE_SCHEDULED_KEY = 'safqa_push_scheduled_v1';
const STORAGE_DELETED_IDS_KEY = 'safqa_push_deleted_ids_v1';
const STORAGE_META_CACHE_KEY = 'safqa_push_meta_cache_v1';

type PushTabSection = 'compose' | 'drafts' | 'scheduled' | 'history';

interface PushDraft {
  id: string;
  title: string;
  body: string;
  image?: string;
  link?: string;
  updatedAt: number;
}

interface ScheduledPush {
  id: string;
  title: string;
  body: string;
  image?: string;
  link?: string;
  scheduledAt: number;
  createdAt: number;
  status: 'pending' | 'sending' | 'sent' | 'failed';
  sentAt?: number;
  error?: string;
}

interface PendingConfirmAction {
  payload: PushConfirmPayload;
  draftId?: string;
  scheduledId?: string;
  clearComposerAfter?: boolean;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function toDatetimeLocalValue(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return 'حان وقت الإرسال الآن';
  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days} يوم و ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

function normalizeImageForWorker(image?: string): string | undefined {
  if (!image) return undefined;
  if (image.includes(',')) return image.split(',')[1];
  return image;
}

export const AdminPushTab: React.FC = () => {
  const { showToast } = useStore();

  const [section, setSection] = useState<PushTabSection>('compose');

  // Composer state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [link, setLink] = useState('');
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingScheduledId, setEditingScheduledId] = useState<string | null>(null);

  // Scheduler UI
  const [showScheduler, setShowScheduler] = useState(false);
  const [scheduledDateInput, setScheduledDateInput] = useState<string>(() =>
    toDatetimeLocalValue(Date.now() + 60 * 60 * 1000)
  );

  // Status & sending
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  // Persisted collections
  const [drafts, setDrafts] = useState<PushDraft[]>(() =>
    readJson<PushDraft[]>(STORAGE_DRAFTS_KEY, [])
  );
  const [scheduled, setScheduled] = useState<ScheduledPush[]>(() =>
    readJson<ScheduledPush[]>(STORAGE_SCHEDULED_KEY, [])
  );
  const [deletedIds, setDeletedIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_DELETED_IDS_KEY, [])
  );
  const [metaCache, setMetaCache] = useState<Record<string, PushCachedMeta>>(() =>
    readJson<Record<string, PushCachedMeta>>(STORAGE_META_CACHE_KEY, {})
  );

  // Server stats + users map
  const [stats, setStats] = useState<{ devices: number; list: SentPushNotification[] } | null>(
    null
  );
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [usersByEmail, setUsersByEmail] = useState<Record<string, UserProfile>>({});
  const [showRegisteredAccounts, setShowRegisteredAccounts] = useState(false);

  // Modals
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<PushDeleteConfirmPayload | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [selectedSent, setSelectedSent] = useState<SentPushNotification | null>(null);

  // Live clock for countdown & auto-dispatch
  const [nowMs, setNowMs] = useState(() => Date.now());
  const dispatchingIdsRef = useRef<Set<string>>(new Set());

  const persistDrafts = useCallback(
    (next: PushDraft[]): boolean => {
      if (writeJsonSafe(STORAGE_DRAFTS_KEY, next)) {
        setDrafts(next);
        return true;
      }
      // Retry without heavy base64 images if quota exceeded
      const stripped = next.map((d) => ({ ...d, image: undefined }));
      if (writeJsonSafe(STORAGE_DRAFTS_KEY, stripped)) {
        setDrafts(stripped);
        showToast('تم حفظ المسودة بدون الصورة بسبب امتلاء المساحة المحلية', 'info');
        return true;
      }
      showToast('تعذر حفظ المسودة محلياً', 'error');
      return false;
    },
    [showToast]
  );

  const persistScheduled = useCallback(
    (next: ScheduledPush[]): boolean => {
      if (writeJsonSafe(STORAGE_SCHEDULED_KEY, next)) {
        setScheduled(next);
        return true;
      }
      const stripped = next.map((s) => ({ ...s, image: undefined }));
      if (writeJsonSafe(STORAGE_SCHEDULED_KEY, stripped)) {
        setScheduled(stripped);
        showToast('تم حفظ المؤقت بدون الصورة بسبب امتلاء المساحة المحلية', 'info');
        return true;
      }
      showToast('تعذر حفظ الإشعار المجدول محلياً', 'error');
      return false;
    },
    [showToast]
  );

  const persistDeletedIds = useCallback((next: string[]) => {
    setDeletedIds(next);
    writeJsonSafe(STORAGE_DELETED_IDS_KEY, next);
  }, []);

  const rememberSentMeta = useCallback(
    (key: string, meta: PushCachedMeta) => {
      if (!meta.image && !meta.link) return;
      setMetaCache((prev) => {
        const next: Record<string, PushCachedMeta> = {
          ...prev,
          [key]: meta,
        };
        const keys = Object.keys(next);
        if (keys.length > 40) {
          delete next[keys[0]];
        }
        if (!writeJsonSafe(STORAGE_META_CACHE_KEY, next)) {
          // Retry keeping only link
          next[key] = { link: meta.link };
          writeJsonSafe(STORAGE_META_CACHE_KEY, next);
        }
        return next;
      });
    },
    []
  );

  const getCachedMetaForSent = useCallback(
    (n: SentPushNotification): PushCachedMeta | undefined => {
      return metaCache[n.id] || metaCache[`${n.title.trim()}__${n.body.trim()}`];
    },
    [metaCache]
  );

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch(`${PUSH_URL}/stats`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      const data = (await res.json()) as { devices: number; list: SentPushNotification[] };
      setStats({
        devices: Number(data?.devices ?? 0),
        list: Array.isArray(data?.list) ? data.list : [],
      });
      setStatsError('');
    } catch (e) {
      setStatsError(`تعذر تحميل السجل: ${(e as Error).message}`);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const list = await fetchAllUsersAdmin();
      const map: Record<string, UserProfile> = {};
      for (const u of list) {
        const emailKey = (u.email || '').trim().toLowerCase();
        if (emailKey) map[emailKey] = u;
      }
      setUsersByEmail(map);
    } catch {
      // Optional enrichment; falls back to raw email & device model from worker
    }
  }, []);

  useEffect(() => {
    void loadStats();
    void loadUsers();
  }, [loadStats, loadUsers]);

  // Visible history excluding deleted IDs
  const deletedIdSet = useMemo(() => new Set(deletedIds), [deletedIds]);
  const visibleHistory = useMemo(
    () => (stats?.list ?? []).filter((n) => !deletedIdSet.has(n.id)),
    [stats, deletedIdSet]
  );
  const hiddenCount = useMemo(
    () => (stats?.list ?? []).filter((n) => deletedIdSet.has(n.id)).length,
    [stats, deletedIdSet]
  );

  // Deduplicated registered accounts seen across receipts
  const knownRegisteredDevices = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        model: string;
        user?: UserProfile;
        lastReceived: number;
        lastOpened: number | null;
        receivedCount: number;
        openedCount: number;
      }
    >();

    for (const n of stats?.list ?? []) {
      for (const r of n.receipts || []) {
        const emailKey = (r.email || '').trim().toLowerCase();
        if (!emailKey) continue;
        const existing = map.get(emailKey);
        if (!existing) {
          map.set(emailKey, {
            email: r.email,
            model: r.model,
            user: usersByEmail[emailKey],
            lastReceived: r.received || 0,
            lastOpened: r.opened ?? null,
            receivedCount: 1,
            openedCount: r.opened ? 1 : 0,
          });
        } else {
          existing.receivedCount += 1;
          if (r.opened) existing.openedCount += 1;
          if ((r.received || 0) > existing.lastReceived) {
            existing.lastReceived = r.received;
            if (r.model) existing.model = r.model;
          }
          if (r.opened && (!existing.lastOpened || r.opened > existing.lastOpened)) {
            existing.lastOpened = r.opened;
          }
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.lastReceived - a.lastReceived);
  }, [stats, usersByEmail]);

  const pendingScheduledCount = useMemo(
    () => scheduled.filter((s) => s.status === 'pending' || s.status === 'sending').length,
    [scheduled]
  );

  // Send helper shared by direct send, resend, draft send, and scheduler auto-send
  const dispatchPush = useCallback(
    async (params: { title: string; body: string; image?: string; link?: string }) => {
      const idToken = await auth.currentUser?.getIdToken();
      const payload = {
        title: params.title.trim(),
        body: params.body.trim(),
        image: normalizeImageForWorker(params.image),
        link: (params.link || '').trim(),
      };
      const res = await fetch(PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      rememberSentMeta(`${payload.title}__${payload.body}`, {
        image: params.image || undefined,
        link: payload.link || undefined,
      });
    },
    [rememberSentMeta]
  );

  // Live 1s timer when there are scheduled notifications
  useEffect(() => {
    if (scheduled.every((s) => s.status !== 'pending')) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [scheduled]);

  // Auto-dispatch scheduled notifications when their due time arrives
  useEffect(() => {
    const due = scheduled.filter(
      (s) => s.status === 'pending' && s.scheduledAt <= nowMs && !dispatchingIdsRef.current.has(s.id)
    );
    if (due.length === 0) return;

    due.forEach((item) => {
      dispatchingIdsRef.current.add(item.id);
      setScheduled((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, status: 'sending', error: undefined } : s))
      );

      void (async () => {
        try {
          await dispatchPush(item);
          setScheduled((prev) => {
            const next = prev.map((s) =>
              s.id === item.id
                ? { ...s, status: 'sent' as const, sentAt: Date.now(), error: undefined }
                : s
            );
            writeJsonSafe(STORAGE_SCHEDULED_KEY, next);
            return next;
          });
          showToast(`تم إرسال الإشعار المجدول: ${item.title}`, 'success');
          void loadStats();
        } catch (e) {
          const msg = (e as Error).message || 'خطأ غير معروف';
          setScheduled((prev) => {
            const next = prev.map((s) =>
              s.id === item.id ? { ...s, status: 'failed' as const, error: msg } : s
            );
            writeJsonSafe(STORAGE_SCHEDULED_KEY, next);
            return next;
          });
          showToast(`فشل إرسال الإشعار المجدول: ${item.title}`, 'error');
        } finally {
          dispatchingIdsRef.current.delete(item.id);
        }
      })();
    });
  }, [nowMs, scheduled, dispatchPush, loadStats, showToast]);

  const resetComposer = () => {
    setTitle('');
    setBody('');
    setImage('');
    setLink('');
    setEditingDraftId(null);
    setEditingScheduledId(null);
    setShowScheduler(false);
  };

  const pickImage = async (file?: File) => {
    if (!file) return setImage('');
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      setImage(canvas.toDataURL('image/jpeg', 0.8));
      setStatus(null);
    } catch {
      setStatus({ kind: 'error', text: 'الملف ده مش صورة مدعومة' });
    }
  };

  // Trigger styled confirm modal for sending from composer
  const requestSendFromComposer = () => {
    if (!title.trim() || !body.trim()) {
      setStatus({ kind: 'error', text: 'اكتب العنوان ونص الإشعار الأول' });
      return;
    }
    setStatus(null);
    setPendingConfirm({
      payload: {
        mode: 'send',
        title: title.trim(),
        body: body.trim(),
        image: image || undefined,
        link: link.trim() || undefined,
        recipientsCount: stats?.devices,
        heading: 'تأكيد إرسال الإشعار',
        description: 'الإشعار هيوصل لكل مستخدمي التطبيق والأجهزة المسجلة. هل تريد الإرسال الآن؟',
        confirmLabel: 'موافق',
      },
      draftId: editingDraftId || undefined,
      scheduledId: editingScheduledId || undefined,
      clearComposerAfter: true,
    });
  };

  const requestSendDraft = (draft: PushDraft) => {
    setPendingConfirm({
      payload: {
        mode: 'send_draft',
        title: draft.title,
        body: draft.body,
        image: draft.image,
        link: draft.link,
        recipientsCount: stats?.devices,
        heading: 'تأكيد إرسال المسودة',
        description: 'سيتم إرسال هذه المسودة لكل مستخدمي التطبيق وحذفها من قائمة المسودات.',
        confirmLabel: 'موافق',
      },
      draftId: draft.id,
      clearComposerAfter: editingDraftId === draft.id,
    });
  };

  const requestSendScheduledNow = (item: ScheduledPush) => {
    setPendingConfirm({
      payload: {
        mode: 'send_scheduled',
        title: item.title,
        body: item.body,
        image: item.image,
        link: item.link,
        recipientsCount: stats?.devices,
        heading: 'إرسال الإشعار المجدول الآن',
        description: 'هل تريد إرسال هذا الإشعار فوراً بدلاً من انتظار المؤقت؟',
        confirmLabel: 'موافق',
      },
      scheduledId: item.id,
      clearComposerAfter: editingScheduledId === item.id,
    });
  };

  const requestResendHistory = (n: SentPushNotification) => {
    const cached = getCachedMetaForSent(n);
    setSelectedSent(null);
    setPendingConfirm({
      payload: {
        mode: 'resend',
        title: n.title,
        body: n.body,
        image: cached?.image,
        link: cached?.link,
        recipientsCount: stats?.devices,
        heading: 'تأكيد إعادة الإرسال',
        description: 'هل تريد إعادة إرسال نفس هذا الإشعار لكل مستخدمي التطبيق مرة أخرى؟',
        confirmLabel: 'موافق',
      },
    });
  };

  const handleConfirmSend = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setSending(true);
    setStatus(null);
    try {
      await dispatchPush({
        title: action.payload.title,
        body: action.payload.body,
        image: action.payload.image,
        link: action.payload.link,
      });

      if (action.draftId) {
        persistDrafts(drafts.filter((d) => d.id !== action.draftId));
      }
      if (action.scheduledId) {
        persistScheduled(
          scheduled.map((s) =>
            s.id === action.scheduledId
              ? { ...s, status: 'sent', sentAt: Date.now(), error: undefined }
              : s
          )
        );
      }
      if (action.clearComposerAfter) {
        resetComposer();
      }

      setPendingConfirm(null);
      const successMsg =
        action.payload.mode === 'resend' ? 'تم إعادة إرسال الإشعار بنجاح' : 'تم إرسال الإشعار بنجاح';
      setStatus({ kind: 'success', text: successMsg });
      showToast(successMsg, 'success');
      void loadStats();
    } catch (e) {
      const msg = `فشل الإرسال: ${(e as Error).message}`;
      setStatus({ kind: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  // Save draft handler
  const handleSaveDraft = () => {
    if (!title.trim() && !body.trim()) {
      setStatus({ kind: 'error', text: 'اكتب عنوان أو نص الإشعار عشان تحفظه كمسودة' });
      return;
    }
    const now = Date.now();
    if (editingDraftId) {
      const next = drafts.map((d) =>
        d.id === editingDraftId
          ? {
              ...d,
              title: title.trim(),
              body: body.trim(),
              image: image || undefined,
              link: link.trim() || undefined,
              updatedAt: now,
            }
          : d
      );
      if (persistDrafts(next)) {
        setStatus({ kind: 'success', text: 'تم تحديث المسودة' });
        showToast('تم تحديث المسودة', 'success');
        resetComposer();
        setSection('drafts');
      }
      return;
    }
    const newDraft: PushDraft = {
      id: `draft_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      body: body.trim(),
      image: image || undefined,
      link: link.trim() || undefined,
      updatedAt: now,
    };
    if (persistDrafts([newDraft, ...drafts])) {
      setStatus({ kind: 'success', text: 'تم حفظ الإشعار في المسودات' });
      showToast('تم حفظ المسودة بنجاح', 'success');
      resetComposer();
      setSection('drafts');
    }
  };

  // Save scheduled notification handler
  const handleSaveScheduled = () => {
    if (!title.trim() || !body.trim()) {
      setStatus({ kind: 'error', text: 'اكتب العنوان ونص الإشعار الأول' });
      return;
    }
    const parsedTime = new Date(scheduledDateInput).getTime();
    if (!Number.isFinite(parsedTime)) {
      setStatus({ kind: 'error', text: 'اختار تاريخ ووقت صحيح لنزول الإشعار' });
      return;
    }
    if (parsedTime <= Date.now() + 10_000) {
      setStatus({ kind: 'error', text: 'لازم تختار وقت في المستقبل (بعد دقيقة على الأقل)' });
      return;
    }

    const now = Date.now();
    if (editingScheduledId) {
      const next = scheduled.map((s) =>
        s.id === editingScheduledId
          ? {
              ...s,
              title: title.trim(),
              body: body.trim(),
              image: image || undefined,
              link: link.trim() || undefined,
              scheduledAt: parsedTime,
              status: 'pending' as const,
              error: undefined,
            }
          : s
      );
      if (persistScheduled(next)) {
        if (editingDraftId) {
          persistDrafts(drafts.filter((d) => d.id !== editingDraftId));
        }
        setStatus({ kind: 'success', text: `تم تعديل موعد الإشعار إلى ${formatPushDate(parsedTime)}` });
        showToast('تم تحديث موعد الإشعار', 'success');
        resetComposer();
        setSection('scheduled');
      }
      return;
    }

    const newItem: ScheduledPush = {
      id: `sched_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      body: body.trim(),
      image: image || undefined,
      link: link.trim() || undefined,
      scheduledAt: parsedTime,
      createdAt: now,
      status: 'pending',
    };
    if (persistScheduled([newItem, ...scheduled].sort((a, b) => a.scheduledAt - b.scheduledAt))) {
      if (editingDraftId) {
        persistDrafts(drafts.filter((d) => d.id !== editingDraftId));
      }
      setNowMs(Date.now());
      setStatus({ kind: 'success', text: `تم جدولة الإشعار لينزل في ${formatPushDate(parsedTime)}` });
      showToast('تم إضافة الإشعار للمؤقت بنجاح', 'success');
      resetComposer();
      setSection('scheduled');
    }
  };

  // Load items into composer
  const loadDraftIntoComposer = (d: PushDraft) => {
    setTitle(d.title);
    setBody(d.body);
    setImage(d.image || '');
    setLink(d.link || '');
    setEditingDraftId(d.id);
    setEditingScheduledId(null);
    setShowScheduler(false);
    setStatus(null);
    setSection('compose');
  };

  const loadScheduledIntoComposer = (s: ScheduledPush) => {
    setTitle(s.title);
    setBody(s.body);
    setImage(s.image || '');
    setLink(s.link || '');
    setEditingScheduledId(s.id);
    setEditingDraftId(null);
    setScheduledDateInput(toDatetimeLocalValue(Math.max(s.scheduledAt, Date.now() + 5 * 60 * 1000)));
    setShowScheduler(true);
    setStatus(null);
    setSection('compose');
  };

  const loadSentIntoComposer = (n: SentPushNotification) => {
    const cached = getCachedMetaForSent(n);
    setTitle(n.title);
    setBody(n.body);
    setImage(cached?.image || '');
    setLink(cached?.link || '');
    setEditingDraftId(null);
    setEditingScheduledId(null);
    setShowScheduler(false);
    setSelectedSent(null);
    setStatus({ kind: 'info', text: 'تم تحميل الإشعار في المحرر — عدّل عليه وأرسله أو احفظه كمسودة' });
    setSection('compose');
  };

  // Delete single history entry (best-effort server DELETE + persist hidden ID locally)
  const requestDeleteHistoryItem = (n: SentPushNotification) => {
    setSelectedSent(null);
    setDeleteConfirm({
      title: 'حذف الإشعار من السجل',
      description: `هل تريد حذف "${n.title}" من سجل الإشعارات؟`,
      confirmLabel: 'حذف',
      onConfirm: async () => {
        setDeleteBusy(true);
        try {
          const idToken = await auth.currentUser?.getIdToken();
          await fetch(`${PUSH_URL}/stats/${encodeURIComponent(n.id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${idToken}` },
          }).catch(() => undefined);
          await fetch(`${PUSH_URL}/${encodeURIComponent(n.id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${idToken}` },
          }).catch(() => undefined);
          const next = Array.from(new Set([...deletedIds, n.id]));
          persistDeletedIds(next);
          showToast('تم حذف الإشعار من السجل', 'success');
        } finally {
          setDeleteBusy(false);
          setDeleteConfirm(null);
        }
      },
    });
  };

  const requestClearAllHistory = () => {
    if (visibleHistory.length === 0) return;
    setDeleteConfirm({
      title: 'حذف سجل الإشعارات بالكامل',
      description: `سيتم حذف جميع الإشعارات الظاهرة في السجل (${visibleHistory.length}). هل تريد المتابعة؟`,
      confirmLabel: 'حذف الكل',
      onConfirm: async () => {
        setDeleteBusy(true);
        try {
          const idToken = await auth.currentUser?.getIdToken();
          await fetch(`${PUSH_URL}/stats`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${idToken}` },
          }).catch(() => undefined);
          const next = Array.from(
            new Set([...deletedIds, ...visibleHistory.map((n) => n.id)])
          );
          persistDeletedIds(next);
          showToast('تم حذف سجل الإشعارات', 'success');
        } finally {
          setDeleteBusy(false);
          setDeleteConfirm(null);
        }
      },
    });
  };

  const restoreHiddenHistory = () => {
    persistDeletedIds([]);
    showToast('تم استعادة السجل المخفي', 'info');
  };

  const requestDeleteDraft = (d: PushDraft) => {
    setDeleteConfirm({
      title: 'حذف المسودة',
      description: `هل تريد حذف مسودة "${d.title || 'بدون عنوان'}" نهائياً؟`,
      confirmLabel: 'حذف',
      onConfirm: () => {
        persistDrafts(drafts.filter((x) => x.id !== d.id));
        if (editingDraftId === d.id) resetComposer();
        showToast('تم حذف المسودة', 'success');
        setDeleteConfirm(null);
      },
    });
  };

  const requestDeleteScheduled = (s: ScheduledPush) => {
    setDeleteConfirm({
      title: s.status === 'pending' ? 'إلغاء الإشعار المجدول' : 'حذف الإشعار من المؤقت',
      description: `هل تريد حذف "${s.title}" من قائمة الإشعارات المجدولة؟`,
      confirmLabel: 'حذف',
      onConfirm: () => {
        persistScheduled(scheduled.filter((x) => x.id !== s.id));
        if (editingScheduledId === s.id) resetComposer();
        showToast('تم حذف الإشعار المجدول', 'success');
        setDeleteConfirm(null);
      },
    });
  };

  const applyQuickPreset = (minutesFromNow?: number, tomorrowAt10?: boolean) => {
    if (tomorrowAt10) {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(10, 0, 0, 0);
      setScheduledDateInput(toDatetimeLocalValue(d.getTime()));
      return;
    }
    setScheduledDateInput(toDatetimeLocalValue(Date.now() + (minutesFromNow || 15) * 60 * 1000));
  };

  const fieldCls =
    'w-full rounded-2xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)]';

  return (
    <div dir="rtl" className="max-w-xl mx-auto space-y-4">
      {/* Header Summary Card */}
      <div className="rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] p-4 sm:p-5 shadow-xs dark:shadow-none space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
                إدارة الإشعارات
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                إرسال فوري، مسودات، مؤقت نزول، وتتبع الوصول والفتح
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadStats();
              void loadUsers();
            }}
            disabled={statsLoading}
            className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
            title="تحديث البيانات"
            aria-label="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${statsLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Registered Devices & Accounts Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-secondary)]">أجهزة مسجلة</span>
            <span className="font-display font-black text-base text-[var(--text-primary)] tabular-nums">
              {stats ? stats.devices : '—'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowRegisteredAccounts((v) => !v)}
            className="rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors"
          >
            <span className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span>بحساب</span>
            </span>
            <span className="font-display font-black text-base text-[var(--text-primary)] tabular-nums">
              {knownRegisteredDevices.length}
            </span>
          </button>
        </div>

        {showRegisteredAccounts && (
          <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] p-3 space-y-2 max-h-56 overflow-y-auto">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                الحسابات المسجلة التي وصلتها إشعارات
              </p>
              <button
                type="button"
                onClick={() => setShowRegisteredAccounts(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                إخفاء
              </button>
            </div>
            {knownRegisteredDevices.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">
                لا توجد حسابات مسجلة مسجلة الوصول في السجل بعد.
              </p>
            ) : (
              knownRegisteredDevices.map((acc) => (
                <div
                  key={acc.email}
                  className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] px-3 py-2 flex items-center gap-2.5"
                >
                  <div className="w-8 h-8 rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {acc.user?.displayName || acc.email}
                    </p>
                    <p dir="ltr" className="text-[11px] text-[var(--text-muted)] truncate text-right">
                      {acc.email} {acc.model ? `• ${acc.model}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                    فتح {acc.openedCount}/{acc.receivedCount}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Section Tabs */}
        <div className="grid grid-cols-4 gap-1.5 bg-[var(--bg-elevated)] p-1.5 rounded-2xl border border-[var(--border-color)]">
          {(
            [
              ['compose', 'إرسال', Send, 0],
              ['drafts', 'المسودات', FileText, drafts.length],
              ['scheduled', 'المؤقت', Timer, pendingScheduledCount],
              ['history', 'السجل', History, visibleHistory.length],
            ] as const
          ).map(([id, label, Icon, count]) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl py-2 px-1.5 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
                {count > 0 && id !== 'compose' && (
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded-full tabular-nums leading-none ${
                      active
                        ? 'bg-black/15 text-[var(--brand-on-primary)]'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline status notice */}
      {status && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-between gap-2 border ${
            status.kind === 'success'
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
              : status.kind === 'error'
              ? 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25'
              : 'bg-[var(--brand-primary-soft)] text-[var(--text-primary)] border-[var(--brand-primary)]/30'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            {status.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span className="break-words">{status.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatus(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="إخفاء الرسالة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ---------------- COMPOSE SECTION ---------------- */}
      {section === 'compose' && (
        <div className="rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] p-4 sm:p-5 shadow-xs dark:shadow-none space-y-4">
          {(editingDraftId || editingScheduledId) && (
            <div className="rounded-2xl bg-[var(--brand-primary-soft)] border border-[var(--brand-primary)]/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
              <span>
                {editingDraftId
                  ? 'أنت تقوم بتعديل مسودة محفوظة'
                  : 'أنت تقوم بتعديل إشعار مجدول بالمؤقت'}
              </span>
              <button
                type="button"
                onClick={resetComposer}
                className="underline cursor-pointer shrink-0"
              >
                إلغاء
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[var(--text-secondary)]">عنوان الإشعار</label>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {title.length}/65
              </span>
            </div>
            <input
              className={fieldCls}
              placeholder="مثال: عرض خاص لفترة محدودة!"
              maxLength={65}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[var(--text-secondary)]">نص الإشعار</label>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {body.length}/240
              </span>
            </div>
            <textarea
              className={fieldCls}
              placeholder="اكتب الرسالة التي ستظهر للمستخدم..."
              rows={4}
              maxLength={240}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          <PushTargetPicker link={link} onChange={setLink} />

          {/* Optional Image Picker */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-[var(--text-primary)] block">
              صورة (اختياري)
            </label>
            {image ? (
              <div className="relative rounded-2xl overflow-hidden border border-[var(--border-color)] bg-[var(--bg-elevated)]">
                <img src={image} alt="" className="w-full max-h-56 object-cover" />
                <button
                  type="button"
                  onClick={() => setImage('')}
                  className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 hover:bg-black/85 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>شيل الصورة</span>
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] p-4 text-sm font-bold cursor-pointer transition-colors">
                <ImagePlus className="w-5 h-5 text-[var(--brand-primary)]" />
                <span>اختر صورة للإشعار</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void pickImage(e.target.files?.[0])}
                />
              </label>
            )}
          </div>

          {/* Scheduler Drawer */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-elevated)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowScheduler((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-4 py-3 text-sm font-bold text-[var(--text-primary)] cursor-pointer hover:bg-[var(--bg-hover)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>مؤقت الإشعارات (تحديد وقت النزول)</span>
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {showScheduler ? 'إخفاء' : 'تفعيل'}
              </span>
            </button>

            {showScheduler && (
              <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[var(--border-color)]">
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyQuickPreset(5)}
                    className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--brand-primary)] py-1.5 text-[11px] font-bold text-[var(--text-primary)] cursor-pointer"
                  >
                    +5 د
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickPreset(15)}
                    className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--brand-primary)] py-1.5 text-[11px] font-bold text-[var(--text-primary)] cursor-pointer"
                  >
                    +15 د
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickPreset(60)}
                    className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--brand-primary)] py-1.5 text-[11px] font-bold text-[var(--text-primary)] cursor-pointer"
                  >
                    +ساعة
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickPreset(undefined, true)}
                    className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--brand-primary)] py-1.5 text-[11px] font-bold text-[var(--text-primary)] cursor-pointer"
                  >
                    غداً 10 ص
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--text-secondary)]">
                    وقت وتاريخ نزول الإشعار
                  </label>
                  <input
                    type="datetime-local"
                    dir="ltr"
                    value={scheduledDateInput}
                    onChange={(e) => setScheduledDateInput(e.target.value)}
                    className={fieldCls}
                  />
                </div>

                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  يتم إرسال الإشعار تلقائياً عند حلول الموعد طالما لوحة الإدارة مفتوحة، أو فور فتحها بعد الموعد.
                </p>

                <button
                  type="button"
                  onClick={handleSaveScheduled}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] font-bold text-sm py-3 cursor-pointer transition-colors"
                >
                  <Clock className="w-4 h-4" />
                  <span>{editingScheduledId ? 'حفظ تعديل المؤقت' : 'جدولة الإشعار بالمؤقت'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Primary Composer Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={requestSendFromComposer}
              disabled={sending}
              className="sm:col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] font-extrabold text-sm py-3.5 px-4 cursor-pointer transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'جاري الإرسال...' : 'إرسال الإشعار'}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] font-bold text-sm py-3.5 px-4 cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{editingDraftId ? 'تحديث المسودة' : 'حفظ مسودة'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------------- DRAFTS SECTION ---------------- */}
      {section === 'drafts' && (
        <div className="space-y-3">
          {drafts.length === 0 ? (
            <div className="rounded-3xl bg-[var(--bg-card)] border border-dashed border-[var(--border-strong)] p-8 text-center space-y-2">
              <FileText className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <p className="font-bold text-sm text-[var(--text-primary)]">لا توجد مسودات محفوظة</p>
              <p className="text-xs text-[var(--text-muted)]">
                اكتب إشعاراً في تبويب «إرسال» واضغط «حفظ مسودة» للرجوع إليه لاحقاً.
              </p>
            </div>
          ) : (
            drafts.map((d) => (
              <div
                key={d.id}
                className="rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] p-4 space-y-3 shadow-xs dark:shadow-none"
              >
                <div className="flex items-start gap-3">
                  {d.image && (
                    <img
                      src={d.image}
                      alt=""
                      className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-[var(--border-color)]"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-display font-bold text-sm text-[var(--text-primary)] break-words">
                      {d.title || 'بدون عنوان'}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 break-words">
                      {d.body || 'بدون نص'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      آخر حفظ: {formatPushDate(d.updatedAt)}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!d.title.trim() || !d.body.trim()}
                    onClick={() => requestSendDraft(d)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-extrabold py-2 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>إرسال</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => loadDraftIntoComposer(d)}
                    className="rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-bold py-2 cursor-pointer"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => requestDeleteDraft(d)}
                    className="flex items-center justify-center gap-1 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-bold py-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ---------------- SCHEDULED TIMER SECTION ---------------- */}
      {section === 'scheduled' && (
        <div className="space-y-3">
          {scheduled.length === 0 ? (
            <div className="rounded-3xl bg-[var(--bg-card)] border border-dashed border-[var(--border-strong)] p-8 text-center space-y-2">
              <Timer className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <p className="font-bold text-sm text-[var(--text-primary)]">
                لا توجد إشعارات مجدولة بالمؤقت
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                افتح قسم «مؤقت الإشعارات» في تبويب الإرسال لتحديد موعد نزول إشعار.
              </p>
            </div>
          ) : (
            scheduled.map((s) => {
              const remaining = s.scheduledAt - nowMs;
              return (
                <div
                  key={s.id}
                  className="rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] p-4 space-y-3 shadow-xs dark:shadow-none"
                >
                  <div className="flex items-start gap-3">
                    {s.image && (
                      <img
                        src={s.image}
                        alt=""
                        className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-[var(--border-color)]"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display font-bold text-sm text-[var(--text-primary)] break-words">
                          {s.title}
                        </p>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            s.status === 'sent'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : s.status === 'failed'
                              ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                              : s.status === 'sending'
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                              : 'bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                          }`}
                        >
                          {s.status === 'sent'
                            ? 'تم الإرسال'
                            : s.status === 'failed'
                            ? 'فشل'
                            : s.status === 'sending'
                            ? 'جاري الإرسال'
                            : 'قيد الانتظار'}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 break-words">
                        {s.body}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                          <span>موعد النزول: {formatPushDate(s.scheduledAt)}</span>
                        </span>
                        {s.status === 'pending' && (
                          <span className="font-bold text-[var(--text-primary)]">
                            متبقي: {formatCountdown(remaining)}
                          </span>
                        )}
                      </div>
                      {s.error && (
                        <p className="text-[11px] text-red-600 dark:text-red-400 break-words">
                          {s.error}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {s.status !== 'sent' ? (
                      <button
                        type="button"
                        disabled={s.status === 'sending'}
                        onClick={() => requestSendScheduledNow(s)}
                        className="flex items-center justify-center gap-1 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-extrabold py-2 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إرسال الآن</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            payload: {
                              mode: 'resend',
                              title: s.title,
                              body: s.body,
                              image: s.image,
                              link: s.link,
                              recipientsCount: stats?.devices,
                              heading: 'تأكيد إعادة الإرسال',
                              description: 'هل تريد إعادة إرسال هذا الإشعار لجميع المستخدمين؟',
                              confirmLabel: 'موافق',
                            },
                          })
                        }
                        className="flex items-center justify-center gap-1 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-extrabold py-2 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>إعادة إرسال</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => loadScheduledIntoComposer(s)}
                      className="rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-bold py-2 cursor-pointer"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteScheduled(s)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-bold py-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ---------------- HISTORY SECTION ---------------- */}
      {section === 'history' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
              سجل الإشعارات المرسلة ({visibleHistory.length})
            </h4>
            <div className="flex items-center gap-2">
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={restoreHiddenHistory}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-full px-3 py-1.5 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>استعادة ({hiddenCount})</span>
                </button>
              )}
              {visibleHistory.length > 0 && (
                <button
                  type="button"
                  onClick={requestClearAllHistory}
                  className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded-full px-3 py-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف السجل</span>
                </button>
              )}
            </div>
          </div>

          {statsError && (
            <div className="rounded-2xl bg-red-500/10 border border-red-500/25 p-3.5 text-sm text-red-700 dark:text-red-300">
              {statsError}
            </div>
          )}

          {visibleHistory.length === 0 && !statsError ? (
            <div className="rounded-3xl bg-[var(--bg-card)] border border-dashed border-[var(--border-strong)] p-8 text-center space-y-2">
              <History className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <p className="font-bold text-sm text-[var(--text-primary)]">
                {statsLoading ? 'جاري تحميل السجل...' : 'لا توجد إشعارات في السجل'}
              </p>
            </div>
          ) : (
            visibleHistory.map((n) => {
              const deliveredCount = n.receipts.length;
              const openedCount = n.receipts.filter((r) => r.opened).length;
              const registeredCount = n.receipts.filter((r) => Boolean(r.email?.trim())).length;
              const registeredOpenedCount = n.receipts.filter(
                (r) => Boolean(r.email?.trim()) && Boolean(r.opened)
              ).length;
              const cached = getCachedMetaForSent(n);

              return (
                <div
                  key={n.id}
                  className="rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] overflow-hidden shadow-xs dark:shadow-none transition-colors hover:border-[var(--brand-primary)]/50"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSent(n)}
                    className="w-full text-right p-4 space-y-2.5 cursor-pointer"
                  >
                    <div className="flex items-start gap-3">
                      {cached?.image && (
                        <img
                          src={cached.image}
                          alt=""
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[var(--border-color)]"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-display font-bold text-sm text-[var(--text-primary)] break-words">
                          {n.title}
                        </p>
                        {n.body && (
                          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 break-words">
                            {n.body}
                          </p>
                        )}
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {formatPushDate(n.at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-color)] px-2.5 py-1 tabular-nums">
                        وصل: {deliveredCount}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 tabular-nums">
                        <Eye className="w-3 h-3" />
                        <span>فتحه: {openedCount}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] px-2.5 py-1 tabular-nums">
                        <UserCheck className="w-3 h-3 text-[var(--brand-primary)]" />
                        <span>
                          مسجلين: {registeredCount} (فتح {registeredOpenedCount})
                        </span>
                      </span>
                    </div>
                  </button>

                  <div className="px-4 py-2.5 border-t border-[var(--border-color)] bg-[var(--bg-elevated)]/60 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSent(n)}
                      className="text-xs font-bold text-[var(--text-primary)] hover:text-[var(--brand-primary)] cursor-pointer transition-colors"
                    >
                      عرض مين وصله ومين فتحه ←
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => requestResendHistory(n)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>إعادة إرسال</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteHistoryItem(n)}
                        aria-label="حذف من السجل"
                        className="w-8 h-8 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Styled Confirm Modal (موافق / إلغاء) */}
      <PushSendConfirmModal
        payload={pendingConfirm?.payload ?? null}
        busy={sending}
        onConfirm={handleConfirmSend}
        onCancel={() => {
          if (!sending) setPendingConfirm(null);
        }}
      />

      {/* Styled Delete Confirm Modal */}
      <PushDeleteConfirmModal
        payload={deleteConfirm}
        busy={deleteBusy}
        onCancel={() => {
          if (!deleteBusy) setDeleteConfirm(null);
        }}
      />

      {/* Sent Notification Details & Registered Recipients Modal */}
      <PushDetailsModal
        notification={selectedSent}
        meta={selectedSent ? getCachedMetaForSent(selectedSent) : undefined}
        usersByEmail={usersByEmail}
        onClose={() => setSelectedSent(null)}
        onResend={requestResendHistory}
        onLoadToEditor={loadSentIntoComposer}
        onDelete={requestDeleteHistoryItem}
      />
    </div>
  );
};
