import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FolderPlus,
  Loader2,
  Package,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DUMMYJSON_CATEGORY_MAP,
  findMatchingExistingCategory,
} from '../../data/dummyJsonArabicMap';
import {
  deleteAllDemoDataAdmin,
  deleteSelectedProductsBatchAdmin,
  DemoDataProgress,
  DemoDeleteResult,
  DemoImportResult,
  importDummyJsonDemoDataAdmin,
  isLegacyDemoProduct,
} from '../../services/firestoreService';
import { extractFirebaseErrorDetails } from '../../lib/firebase';

type ConfirmAction = 'import' | 'delete_demo' | 'delete_legacy' | null;

export const AdminDemoDataTab: React.FC = () => {
  const { allProducts, categories, refreshCatalog, showToast, formatPrice } = useStore();

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<DemoDataProgress | null>(null);
  const [lastImportResult, setLastImportResult] = useState<DemoImportResult | null>(null);
  const [lastDeleteResult, setLastDeleteResult] = useState<DemoDeleteResult | null>(null);
  const [lastLegacyDeleted, setLastLegacyDeleted] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetailPath, setErrorDetailPath] = useState<string | null>(null);
  const [errorDiagnostic, setErrorDiagnostic] = useState<string | null>(null);
  const [isRulesIsDemoError, setIsRulesIsDemoError] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [showMappingPreview, setShowMappingPreview] = useState(false);

  const demoProducts = useMemo(
    () => allProducts.filter((p) => p.isDemo === true),
    [allProducts]
  );
  const demoCategories = useMemo(
    () => categories.filter((c) => c.isDemo === true),
    [categories]
  );
  const legacyDemoProducts = useMemo(
    () => allProducts.filter((p) => isLegacyDemoProduct(p)),
    [allProducts]
  );

  const [selectedLegacyIds, setSelectedLegacyIds] = useState<Set<string>>(() => new Set());

  const effectiveSelectedLegacyIds = useMemo(() => {
    const validIds = new Set(legacyDemoProducts.map((p) => p.id));
    const filtered = new Set<string>();
    selectedLegacyIds.forEach((id) => {
      if (validIds.has(id)) filtered.add(id);
    });
    return filtered;
  }, [legacyDemoProducts, selectedLegacyIds]);

  const mappingRows = useMemo(() => {
    return Object.entries(DUMMYJSON_CATEGORY_MAP).map(([sourceKey, target]) => {
      const existing = findMatchingExistingCategory(target, categories);
      return {
        sourceKey,
        targetNameAr: existing
          ? existing.nameAr || existing.nameEn
          : target.newCategoryDef?.nameAr || target.targetCategoryId,
        subcategoryAr: target.subcategoryAr,
        willCreateCategory: !existing && Boolean(target.isNewDemoCategory),
      };
    });
  }, [categories]);

  const progressPercent = useMemo(() => {
    if (!progress) return 0;
    if (progress.phase === 'done') return 100;
    if (progress.total <= 0) return 0;
    return Math.min(100, Math.round((progress.current / progress.total) * 100));
  }, [progress]);

  const toggleLegacyItem = (id: string) => {
    setSelectedLegacyIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllLegacy = () => {
    if (effectiveSelectedLegacyIds.size === legacyDemoProducts.length) {
      setSelectedLegacyIds(new Set());
    } else {
      setSelectedLegacyIds(new Set(legacyDemoProducts.map((p) => p.id)));
    }
  };

  const formatErrorForUi = (err: unknown): string => {
    const details = extractFirebaseErrorDetails(err);
    const path = details.parsedInfo?.path || null;
    setErrorDetailPath(path);

    let diagCauseAr: string | null = null;
    let diagText: string | null = null;
    const rawDiag = (details.parsedInfo as { diagnostic?: unknown } | undefined)?.diagnostic;
    if (typeof rawDiag === 'string' && rawDiag.trim()) {
      try {
        const parsedDiag = JSON.parse(rawDiag) as {
          causeAr?: string;
          details?: string;
        };
        if (parsedDiag.causeAr) diagCauseAr = parsedDiag.causeAr;
        if (parsedDiag.details) diagText = parsedDiag.details;
      } catch {
        diagText = rawDiag;
      }
    }
    setErrorDiagnostic(diagText);

    const looksLikeCategoryRulesOutdated =
      details.code === 'permission-denied' &&
      typeof path === 'string' &&
      path.includes('isDemo create');
    setIsRulesIsDemoError(looksLikeCategoryRulesOutdated);
    if (details.code === 'permission-denied') {
      if (typeof diagText === 'string' && diagText.includes('probeUpdatedAt=denied')) {
        return 'قواعد Firestore المنشورة على قاعدة البيانات ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4 قديمة وترفض تعديل الأقسام (حتى لحقل updatedAt فقط رغم أنك مدير بصلاحيات كاملة). يجب نشر ملف firestore.rules الكامل المحدّث من المشروع.';
      }
      if (looksLikeCategoryRulesOutdated) {
        return 'تم رفض إنشاء الأقسام التجريبية الجديدة (isDemo: true) لأن قواعد Firestore المنشورة حالياً لم تتضمن الحقل isDemo داخل دالة isValidCategory بعد.';
      }
      if (diagCauseAr) {
        return diagCauseAr;
      }
      return 'تم رفض الصلاحية من Firestore. تأكد من صلاحيات المدير (manageCategories / manageProducts) ومن نشر قواعد firestore.rules المحدثة.';
    }
    return diagCauseAr || details.message || 'حدث خطأ غير متوقع أثناء تنفيذ العملية.';
  };

  const handleCopyDiagnostic = async () => {
    if (!errorDiagnostic) return;
    try {
      await navigator.clipboard.writeText(errorDiagnostic);
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const RULES_SNIPPET = `// داخل function isValidCategory(data) في firestore.rules:
// 1) أضف 'isDemo' إلى allowedKeys:
'subcategories', 'subcategoryIcons', 'sortOrder', 'active', 'showOnHome', 'isDemo', 'createdAt', 'updatedAt'
// 2) أضف التحقق التالي قبل createdAt:
&& (!('isDemo' in data) || data.isDemo is bool)`;

  const handleCopyRulesSnippet = async () => {
    try {
      await navigator.clipboard.writeText(RULES_SNIPPET);
      setCopiedSnippet(true);
      window.setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const runImport = async () => {
    setConfirmAction(null);
    setBusy(true);
    setErrorMessage(null);
    setErrorDetailPath(null);
    setErrorDiagnostic(null);
    setIsRulesIsDemoError(false);
    setLastImportResult(null);
    setLastDeleteResult(null);
    setLastLegacyDeleted(null);
    setProgress({
      phase: 'fetching',
      messageAr: 'جاري البدء في جلب البيانات من المصدر...',
      current: 0,
      total: 1,
    });

    try {
      const result = await importDummyJsonDemoDataAdmin({
        existingCategories: categories,
        onProgress: (p) => setProgress(p),
      });
      await refreshCatalog();
      setLastImportResult(result);
      if (result.categoryWarningAr) {
        showToast(
          `تم استيراد ${result.importedProductsCount} منتج تجريبي. راجع تنبيه قواعد الأقسام أدناه لإكمال الباقي.`,
          'info'
        );
      } else {
        showToast(
          `تم استيراد ${result.importedProductsCount} منتج تجريبي بنجاح (تم تخطي ${result.skippedImagesCount} صورة غير صالحة).`,
          'success'
        );
      }
    } catch (err) {
      const msg = formatErrorForUi(err);
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const runDeleteDemo = async () => {
    setConfirmAction(null);
    setBusy(true);
    setErrorMessage(null);
    setErrorDetailPath(null);
    setErrorDiagnostic(null);
    setIsRulesIsDemoError(false);
    setLastImportResult(null);
    setLastDeleteResult(null);
    setLastLegacyDeleted(null);
    setProgress({
      phase: 'deleting',
      messageAr: 'جاري حصر البيانات المميزة بـ isDemo: true...',
      current: 0,
      total: 1,
    });

    try {
      const result = await deleteAllDemoDataAdmin((p) => setProgress(p));
      await refreshCatalog();
      setLastDeleteResult(result);
      showToast(
        `تم حذف ${result.deletedProductsCount} منتج تجريبي و ${result.deletedCategoriesCount} قسم تجريبي فقط.`,
        'success'
      );
    } catch (err) {
      const msg = formatErrorForUi(err);
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const runDeleteLegacy = async () => {
    const ids = Array.from(effectiveSelectedLegacyIds);
    setConfirmAction(null);
    if (ids.length === 0) return;

    setBusy(true);
    setErrorMessage(null);
    setErrorDetailPath(null);
    setErrorDiagnostic(null);
    setIsRulesIsDemoError(false);
    setLastImportResult(null);
    setLastDeleteResult(null);
    setLastLegacyDeleted(null);
    setProgress({
      phase: 'deleting',
      messageAr: `جاري حذف المنتجات القديمة المحددة (0 / ${ids.length})...`,
      current: 0,
      total: ids.length,
    });

    try {
      const count = await deleteSelectedProductsBatchAdmin(ids, (p) => setProgress(p));
      await refreshCatalog();
      setSelectedLegacyIds(new Set());
      setLastLegacyDeleted(count);
      showToast(`تم حذف ${count} من منتجات "منتج تجريبي" القديمة.`, 'success');
    } catch (err) {
      const msg = formatErrorForUi(err);
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 sm:pb-6">
      {/* Header & Summary */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                بيانات تجريبية (DummyJSON)
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                استيراد بيانات اختبار عربية كاملة بأسعار مصرية منطقية من{' '}
                <span dir="ltr" className="font-mono text-[11px]">
                  dummyjson.com/products?limit=0
                </span>{' '}
                مع وسم كل منتج وقسم جديد بـ{' '}
                <span dir="ltr" className="font-mono text-[11px] font-bold">
                  isDemo: true
                </span>{' '}
                دون إضافة أي تقييمات أو مراجعات وهمية.
              </p>
            </div>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)] font-semibold">
                منتجات تجريبية (isDemo)
              </p>
              <p className="text-2xl font-display font-extrabold text-[var(--text-primary)] mt-0.5 tabular-nums">
                {demoProducts.length}
              </p>
            </div>
            <Package className="w-5 h-5 text-[var(--text-muted)]" />
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)] font-semibold">
                أقسام تجريبية جديدة (isDemo)
              </p>
              <p className="text-2xl font-display font-extrabold text-[var(--text-primary)] mt-0.5 tabular-nums">
                {demoCategories.length}
              </p>
            </div>
            <FolderPlus className="w-5 h-5 text-[var(--text-muted)]" />
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-800 dark:text-amber-300 font-semibold">
                منتجات «منتج تجريبي» القديمة
              </p>
              <p className="text-2xl font-display font-extrabold text-amber-900 dark:text-amber-200 mt-0.5 tabular-nums">
                {legacyDemoProducts.length}
              </p>
            </div>
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
        </div>

        {/* Two Primary Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmAction('import')}
            className="px-5 py-3 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>استيراد البيانات التجريبية</span>
          </button>

          <button
            type="button"
            disabled={busy || (demoProducts.length === 0 && demoCategories.length === 0)}
            onClick={() => setConfirmAction('delete_demo')}
            className="px-5 py-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            <span>حذف البيانات التجريبية (isDemo فقط)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMappingPreview((v) => !v)}
            className="px-4 py-2.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
          >
            {showMappingPreview ? 'إخفاء خريطة ربط الأقسام' : 'عرض خريطة ربط الأقسام'}
          </button>
        </div>

        {/* Safety Note */}
        <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            زر الحذف يزيل فقط المستندات التي تحمل{' '}
            <span dir="ltr" className="font-mono font-bold text-[var(--text-primary)]">
              isDemo: true
            </span>{' '}
            داخل مجموعتي المنتجات والأقسام، ولا يمس أي منتجات أو أقسام حقيقية أبداً.
          </span>
        </div>

        {/* Progress Bar */}
        {progress && (
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-[var(--text-primary)]">
              <span className="inline-flex items-center gap-2">
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--brand-primary)] shrink-0" />
                ) : errorMessage ? (
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span>
                  {errorMessage && !busy ? 'توقفت العملية بسبب خطأ' : progress.messageAr}
                </span>
              </span>
              <span className="tabular-nums text-[var(--text-secondary)] shrink-0">
                {progressPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[var(--bg-hover)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  errorMessage && !busy ? 'bg-red-500' : 'bg-[var(--brand-primary)]'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Box */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs sm:text-sm text-red-800 dark:text-red-200 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
              <div className="space-y-1 min-w-0">
                <p className="font-bold">{errorMessage}</p>
                {errorDetailPath && (
                  <p className="text-[11px] font-mono opacity-80 break-all" dir="ltr">
                    Path: {errorDetailPath}
                  </p>
                )}
              </div>
            </div>
            {errorDiagnostic && (
              <div className="space-y-2 pt-2 border-t border-red-200/70 dark:border-red-500/20">
                <pre
                  dir="ltr"
                  className="p-3 rounded-xl bg-white/80 dark:bg-black/30 border border-red-200/60 dark:border-red-500/20 text-[11px] font-mono overflow-x-auto text-neutral-800 dark:text-neutral-200 select-text whitespace-pre-wrap break-all"
                >
                  {errorDiagnostic}
                </pre>
                <button
                  type="button"
                  onClick={() => void handleCopyDiagnostic()}
                  className="px-3 py-1.5 rounded-full bg-white dark:bg-white/10 border border-red-200 dark:border-red-500/30 text-[11px] font-bold text-red-800 dark:text-red-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedDiag ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedDiag ? 'تم نسخ التشخيص' : 'نسخ تفاصيل التشخيص'}</span>
                </button>
                {errorDiagnostic.includes('probeUpdatedAt=denied') && (
                  <a
                    href="https://console.firebase.google.com/project/long-mariner-w5v9p/firestore/databases/ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4/rules"
                    target="_blank"
                    rel="noreferrer"
                    className="ms-2 px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>فتح قواعد Firebase</span>
                  </a>
                )}
              </div>
            )}
            {isRulesIsDemoError && (
              <div className="space-y-2 pt-2 border-t border-red-200/70 dark:border-red-500/20">
                <p className="text-xs leading-relaxed">
                  افتح قواعد Firestore في لوحة Firebase، أضف السطرين التاليين داخل{' '}
                  <span dir="ltr" className="font-mono font-bold">
                    isValidCategory
                  </span>{' '}
                  ثم اضغط <strong>Publish</strong>، وبعدها أعد الضغط على «استيراد البيانات التجريبية»:
                </p>
                <pre
                  dir="ltr"
                  className="p-3 rounded-xl bg-white/80 dark:bg-black/30 border border-red-200/60 dark:border-red-500/20 text-[11px] font-mono overflow-x-auto text-neutral-800 dark:text-neutral-200 select-text"
                >
                  {RULES_SNIPPET}
                </pre>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyRulesSnippet()}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-white/10 border border-red-200 dark:border-red-500/30 text-[11px] font-bold text-red-800 dark:text-red-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedSnippet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSnippet ? 'تم النسخ' : 'نسخ التعديل'}</span>
                  </button>
                  <a
                    href="https://console.firebase.google.com/project/long-mariner-w5v9p/firestore/databases/ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4/rules"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>فتح قواعد Firebase</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Import Result Summary */}
        {lastImportResult && (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-1.5 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
              <p className="font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>ملخص الاستيراد</span>
              </p>
              <p>
                تم جلب {lastImportResult.fetchedCount} منتج، واستيراد{' '}
                <strong>{lastImportResult.importedProductsCount}</strong> منتج بنجاح (تم تخطي{' '}
                {lastImportResult.skippedProductsCount} منتج لعدم توفر صور صالحة، وتخطي{' '}
                {lastImportResult.skippedImagesCount} رابط صورة فشل تحميله
                {lastImportResult.skippedForCategoryRulesCount
                  ? `، وتخطي ${lastImportResult.skippedForCategoryRulesCount} منتج بانتظار تحديث قواعد الأقسام`
                  : ''}
                ).
              </p>
              <p>
                الأقسام الجديدة المضافة (isDemo: true):{' '}
                <strong>{lastImportResult.createdCategoriesCount}</strong> · الأقسام الحالية التي
                أضيفت تحتها أقسام فرعية عربية:{' '}
                <strong>{lastImportResult.updatedCategoriesCount}</strong>
              </p>
            </div>

            {lastImportResult.categoryWarningAr && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 space-y-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <p className="leading-relaxed">{lastImportResult.categoryWarningAr}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://console.firebase.google.com/project/long-mariner-w5v9p/firestore/databases/ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4/rules"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>فتح قواعد Firebase (ai-studio-b6175fb1...)</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Delete Result Summary */}
        {lastDeleteResult && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              تم حذف <strong>{lastDeleteResult.deletedProductsCount}</strong> منتج تجريبي و{' '}
              <strong>{lastDeleteResult.deletedCategoriesCount}</strong> قسم تجريبي بنجاح.
            </span>
          </div>
        )}

        {lastLegacyDeleted !== null && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              تم حذف <strong>{lastLegacyDeleted}</strong> من المنتجات القديمة المحددة بنجاح.
            </span>
          </div>
        )}

        {/* Collapsible Category Mapping Table */}
        {showMappingPreview && (
          <div className="pt-2 border-t border-[var(--border-color)] space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              خريطة ربط أقسام DummyJSON بأقسام صفقة
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-[var(--border-color)]">
              <table className="w-full text-xs text-start">
                <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2.5 px-3 text-start font-bold">قسم المصدر</th>
                    <th className="py-2.5 px-3 text-start font-bold">قسم صفقة</th>
                    <th className="py-2.5 px-3 text-start font-bold">القسم الفرعي (عربي)</th>
                    <th className="py-2.5 px-3 text-start font-bold">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {mappingRows.map((row) => (
                    <tr key={row.sourceKey} className="bg-[var(--bg-card)]">
                      <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-secondary)]" dir="ltr">
                        {row.sourceKey}
                      </td>
                      <td className="py-2 px-3 font-bold text-[var(--text-primary)]">
                        {row.targetNameAr}
                      </td>
                      <td className="py-2 px-3 text-[var(--text-secondary)]">
                        {row.subcategoryAr}
                      </td>
                      <td className="py-2 px-3">
                        {row.willCreateCategory ? (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold text-[10px]">
                            قسم جديد (isDemo)
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                            دمج في قسم حالي
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Legacy "منتج تجريبي" Cleanup Section */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
              حذف منتجات «منتج تجريبي» القديمة ({legacyDemoProducts.length})
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              راجع القائمة أدناه وحدد المنتجات القديمة التي ترغب في حذفها نهائياً قبل التأكيد.
            </p>
          </div>
          {legacyDemoProducts.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={busy}
                onClick={selectAllLegacy}
                className="px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
              >
                {effectiveSelectedLegacyIds.size === legacyDemoProducts.length
                  ? 'إلغاء تحديد الكل'
                  : 'تحديد الكل'}
              </button>
              <button
                type="button"
                disabled={busy || effectiveSelectedLegacyIds.size === 0}
                onClick={() => setConfirmAction('delete_legacy')}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف المحدد ({effectiveSelectedLegacyIds.size})</span>
              </button>
            </div>
          )}
        </div>

        {legacyDemoProducts.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-center text-sm text-[var(--text-secondary)]">
            لا توجد حالياً منتجات مطابقة لنمط «منتج تجريبي» القديم في الكتالوج.
          </div>
        ) : (
          <div className="max-h-[420px] overflow-y-auto rounded-2xl border border-[var(--border-color)] divide-y divide-[var(--border-color)]">
            {legacyDemoProducts.map((prod) => {
              const checked = effectiveSelectedLegacyIds.has(prod.id);
              return (
                <label
                  key={prod.id}
                  className="flex items-center gap-3 p-3 bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={busy}
                    onChange={() => toggleLegacyItem(prod.id)}
                    className="w-4 h-4 rounded accent-[var(--brand-primary)] shrink-0"
                  />
                  <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] overflow-hidden shrink-0 border border-[var(--border-color)]">
                    {prod.images?.[0] ? (
                      <img
                        src={prod.images[0]}
                        alt={prod.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                        <Package className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {prod.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">
                      {prod.category} · <span className="font-mono" dir="ltr">{prod.id}</span>
                      {prod.sku ? (
                        <>
                          {' '}
                          · <span className="font-mono" dir="ltr">{prod.sku}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-xs font-extrabold text-[var(--text-primary)] tabular-nums">
                      {formatPrice(prod.price)}
                    </p>
                    {prod.isDemo && (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                        isDemo
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[85] bg-black/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !busy && setConfirmAction(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    confirmAction === 'import'
                      ? 'bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                      : 'bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400'
                  }`}
                >
                  {confirmAction === 'import' ? (
                    <Download className="w-5 h-5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5" />
                  )}
                </div>
                <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  {confirmAction === 'import'
                    ? 'تأكيد استيراد البيانات التجريبية'
                    : confirmAction === 'delete_demo'
                    ? 'تأكيد حذف البيانات التجريبية'
                    : 'تأكيد حذف المنتجات القديمة'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="p-1.5 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {confirmAction === 'import' &&
                'سيتم جلب المنتجات من dummyjson.com/products?limit=0، فحص جميع الصور وتخطي ما يفشل منها، ترجمة الأسماء والأوصاف إلى العربية، تحويل الأسعار إلى الجنيه المصري، وربط الأقسام بالأقسام الحالية مع وسم كل مستند مستورد بـ isDemo: true. لن تُضاف أي تقييمات أو مراجعات وهمية.'}
              {confirmAction === 'delete_demo' &&
                `سيتم حذف ${demoProducts.length} منتجاً و ${demoCategories.length} قسماً ممن تحمل الوسم isDemo: true فقط. لن يتم المساس بأي بيانات حقيقية أو أقسام أصلية.`}
              {confirmAction === 'delete_legacy' &&
                `سيتم حذف ${effectiveSelectedLegacyIds.size} منتجاً من قائمة «منتج تجريبي» القديمة التي حددتها نهائياً من Firestore.`}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'import') void runImport();
                  else if (confirmAction === 'delete_demo') void runDeleteDemo();
                  else void runDeleteLegacy();
                }}
                className={`px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer ${
                  confirmAction === 'import'
                    ? 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)]'
                    : 'bg-red-600 hover:bg-red-700 text-white'
                }`}
              >
                {confirmAction === 'import' ? 'نعم، ابدأ الاستيراد' : 'نعم، احذف الآن'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
