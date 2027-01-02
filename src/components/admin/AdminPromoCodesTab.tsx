import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Calendar,
  Check,
  Copy,
  Edit3,
  Layers,
  Loader2,
  Percent,
  Plus,
  Power,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  TrendingDown,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  deletePromoCodeAdmin,
  fetchPromoCodesAdmin,
  formatFirestoreRealError,
  migrateLegacyOfferCodesDirect,
  normalizePromoCodeValue,
  savePromoCodeAdmin,
  togglePromoCodeActiveAdmin,
} from '../../services/firestoreService';
import { isOrdersWorkerConfigured, migrateOfferCodesViaWorker } from '../../services/workerApi';
import { PromoCode, PromoDiscountType } from '../../types/store';

type PromoStatusFilter = 'all' | 'active' | 'inactive' | 'expired';

function isPromoExpired(promo: PromoCode): boolean {
  if (!promo.endDate) return false;
  const raw = promo.endDate.trim();
  if (!raw) return false;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? Date.parse(`${raw}T23:59:59.999Z`)
    : Date.parse(raw);
  return Number.isFinite(parsed) && Date.now() > parsed;
}

export const AdminPromoCodesTab: React.FC = () => {
  const { categories, allProducts, formatPrice, isRtl, showToast, refreshCatalog } = useStore();

  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<PromoStatusFilter>('all');

  const [showForm, setShowForm] = useState(false);
  const [editingCode, setEditingCode] = useState<PromoCode | null>(null);
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState('');

  // Form fields
  const [code, setCode] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [discountType, setDiscountType] = useState<PromoDiscountType>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscount, setMaxDiscount] = useState('0');
  const [minOrderAmount, setMinOrderAmount] = useState('0');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [totalUsageLimit, setTotalUsageLimit] = useState('0');
  const [perUserUsageLimit, setPerUserUsageLimit] = useState('0');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [active, setActive] = useState(true);

  const loadPromoCodes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchPromoCodesAdmin();
      setPromoCodes(list);
    } catch (err) {
      setErrorMsg(formatFirestoreRealError(err, isRtl));
    } finally {
      setLoading(false);
    }
  }, [isRtl]);

  useEffect(() => {
    void loadPromoCodes();
  }, [loadPromoCodes]);

  const resetForm = () => {
    setEditingCode(null);
    setCode('');
    setTitleAr('');
    setTitleEn('');
    setDescriptionAr('');
    setDescriptionEn('');
    setDiscountType('percent');
    setDiscountValue('10');
    setMaxDiscount('0');
    setMinOrderAmount('0');
    setStartDate('');
    setEndDate('');
    setTotalUsageLimit('0');
    setPerUserUsageLimit('0');
    setSelectedCategoryIds([]);
    setSelectedProductIds([]);
    setProductSearch('');
    setActive(true);
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (promo: PromoCode) => {
    setEditingCode(promo);
    setCode(promo.code);
    setTitleAr(promo.titleAr || '');
    setTitleEn(promo.titleEn || '');
    setDescriptionAr(promo.descriptionAr || '');
    setDescriptionEn(promo.descriptionEn || '');
    setDiscountType(promo.discountType === 'fixed' ? 'fixed' : 'percent');
    setDiscountValue(String(promo.discountValue ?? 10));
    setMaxDiscount(String(promo.maxDiscount ?? 0));
    setMinOrderAmount(String(promo.minOrderAmount ?? 0));
    setStartDate(promo.startDate || '');
    setEndDate(promo.endDate || '');
    setTotalUsageLimit(String(promo.totalUsageLimit ?? 0));
    setPerUserUsageLimit(String(promo.perUserUsageLimit ?? 0));
    setSelectedCategoryIds(Array.isArray(promo.categoryIds) ? promo.categoryIds : []);
    setSelectedProductIds(Array.isArray(promo.productIds) ? promo.productIds : []);
    setProductSearch('');
    setActive(Boolean(promo.active));
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePromoCodeValue(code);
    if (normalized.length < 2) {
      showToast(
        isRtl
          ? 'يرجى إدخال كود مكون من حرفين على الأقل (إنجليزي/أرقام).'
          : 'Promo code must be at least 2 alphanumeric characters.',
        'error'
      );
      return;
    }
    const val = Number(discountValue);
    if (!Number.isFinite(val) || val <= 0 || (discountType === 'percent' && val > 95)) {
      showToast(
        isRtl
          ? discountType === 'percent'
            ? 'نسبة الخصم يجب أن تكون بين 1% و 95%.'
            : 'قيمة الخصم الثابت يجب أن تكون أكبر من صفر.'
          : 'Please enter a valid discount value.',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await savePromoCodeAdmin(
        {
          code: normalized,
          titleAr: titleAr.trim() || normalized,
          titleEn: titleEn.trim() || normalized,
          descriptionAr: descriptionAr.trim(),
          descriptionEn: descriptionEn.trim(),
          discountType,
          discountValue: val,
          maxDiscount: Number(maxDiscount) || 0,
          minOrderAmount: Number(minOrderAmount) || 0,
          startDate: startDate.trim(),
          endDate: endDate.trim(),
          totalUsageLimit: Number(totalUsageLimit) || 0,
          perUserUsageLimit: Number(perUserUsageLimit) || 0,
          categoryIds: selectedCategoryIds,
          productIds: selectedProductIds,
          active,
        },
        !editingCode
      );
      setPromoCodes((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const next = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
        return next.sort((a, b) => a.code.localeCompare(b.code));
      });
      showToast(
        isRtl
          ? editingCode
            ? `تم تحديث كود ${saved.code}`
            : `تم إنشاء كود ${saved.code}`
          : editingCode
          ? `Promo code ${saved.code} updated`
          : `Promo code ${saved.code} created`,
        'success'
      );
      setShowForm(false);
      resetForm();
    } catch (err) {
      showToast(formatFirestoreRealError(err, isRtl), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (promo: PromoCode) => {
    try {
      await togglePromoCodeActiveAdmin(promo.id, !promo.active);
      setPromoCodes((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, active: !promo.active } : p))
      );
      showToast(
        isRtl
          ? !promo.active
            ? `تم تفعيل الكود ${promo.code}`
            : `تم إيقاف الكود ${promo.code}`
          : `${promo.code} ${!promo.active ? 'activated' : 'disabled'}`,
        'info'
      );
    } catch (err) {
      showToast(formatFirestoreRealError(err, isRtl), 'error');
    }
  };

  const handleDelete = async (promoId: string) => {
    try {
      await deletePromoCodeAdmin(promoId);
      setPromoCodes((prev) => prev.filter((p) => p.id !== promoId));
      setConfirmDeleteId(null);
      showToast(isRtl ? `تم حذف الكود ${promoId}` : `Deleted ${promoId}`, 'info');
    } catch (err) {
      showToast(formatFirestoreRealError(err, isRtl), 'error');
    }
  };

  const handleMigrateLegacy = async () => {
    setMigrating(true);
    try {
      const res = isOrdersWorkerConfigured()
        ? await migrateOfferCodesViaWorker()
        : await migrateLegacyOfferCodesDirect();
      showToast(
        isRtl
          ? `تم نقل ${res.migrated} كود وتنظيف ${res.cleanedOffers} عرض (متخطى: ${res.skippedExisting}).`
          : `Migrated ${res.migrated} code(s), cleaned ${res.cleanedOffers} offer(s) (skipped ${res.skippedExisting}).`,
        'success'
      );
      await Promise.all([loadPromoCodes(), refreshCatalog()]);
    } catch (err) {
      showToast(formatFirestoreRealError(err, isRtl), 'error');
    } finally {
      setMigrating(false);
    }
  };

  const handleCopy = async (codeText: string) => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopiedId(codeText);
      setTimeout(() => setCopiedId((prev) => (prev === codeText ? null : prev)), 1500);
    } catch {
      showToast(codeText, 'info');
    }
  };

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const filteredCodes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return promoCodes.filter((p) => {
      const expired = isPromoExpired(p);
      if (statusFilter === 'active' && (!p.active || expired)) return false;
      if (statusFilter === 'inactive' && p.active) return false;
      if (statusFilter === 'expired' && !expired) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        (p.titleAr || '').toLowerCase().includes(q) ||
        (p.titleEn || '').toLowerCase().includes(q)
      );
    });
  }, [promoCodes, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const total = promoCodes.length;
    const activeCount = promoCodes.filter((p) => p.active && !isPromoExpired(p)).length;
    const totalUses = promoCodes.reduce((acc, p) => acc + (p.usedCount || 0), 0);
    const totalDiscount = promoCodes.reduce((acc, p) => acc + (p.totalDiscountGiven || 0), 0);
    return { total, activeCount, totalUses, totalDiscount };
  }, [promoCodes]);

  const filteredPickerProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return allProducts
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
      .slice(0, 40);
  }, [allProducts, productSearch]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)] flex items-center gap-2">
            <Tag className="w-5 h-5 text-[var(--brand-primary)]" />
            <span>{isRtl ? 'أكواد الخصم' : 'Promo Codes'}</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {isRtl
              ? 'إدارة أكواد الخصم بشكل معزول وآمن. يتم التحقق منها وحساب استخدامها على السيرفر فقط.'
              : 'Private promo codes management. Validation and usage accounting run exclusively server-side.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleMigrateLegacy()}
            disabled={migrating}
            className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {migrating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            )}
            <span>{isRtl ? 'نقل الأكواد من العروض' : 'Migrate legacy offer codes'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadPromoCodes()}
            className="p-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-secondary)] cursor-pointer"
            title={isRtl ? 'تحديث' : 'Refresh'}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm hover:opacity-95"
          >
            <Plus className="w-4 h-4" />
            <span>{isRtl ? 'إضافة كود' : 'Add Code'}</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Tag className="w-3.5 h-3.5" />
            <span>{isRtl ? 'إجمالي الأكواد' : 'Total Codes'}</span>
          </div>
          <p className="font-display font-extrabold text-2xl text-[var(--text-primary)] mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
            <Power className="w-3.5 h-3.5" />
            <span>{isRtl ? 'الأكواد المفعلة' : 'Active Codes'}</span>
          </div>
          <p className="font-display font-extrabold text-2xl text-[var(--text-primary)] mt-1 tabular-nums">
            {stats.activeCount}
          </p>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Users className="w-3.5 h-3.5" />
            <span>{isRtl ? 'مرات الاستخدام' : 'Total Redemptions'}</span>
          </div>
          <p className="font-display font-extrabold text-2xl text-[var(--text-primary)] mt-1 tabular-nums">
            {stats.totalUses}
          </p>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <TrendingDown className="w-3.5 h-3.5" />
            <span>{isRtl ? 'إجمالي الخصومات' : 'Total Discount Given'}</span>
          </div>
          <p className="font-display font-extrabold text-2xl text-[var(--text-primary)] mt-1 tabular-nums">
            {formatPrice(stats.totalDiscount)}
          </p>
        </div>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="bg-[var(--bg-card)] border border-[var(--border-strong)] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
            <h3 className="font-bold text-sm text-[var(--text-primary)]">
              {editingCode
                ? isRtl
                  ? `تعديل كود الخصم: ${editingCode.code}`
                  : `Edit Promo Code: ${editingCode.code}`
                : isRtl
                ? 'إضافة كود خصم جديد'
                : 'Create New Promo Code'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'الكود *' : 'Code *'}
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingCode)}
                value={code}
                onChange={(e) => setCode(normalizePromoCodeValue(e.target.value))}
                placeholder="SAVE20"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm font-mono uppercase text-[var(--text-primary)] disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'اسم العرض (عربي)' : 'Title (Arabic)'}
              </label>
              <input
                type="text"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder="خصم الصيف"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'اسم العرض (إنجليزي)' : 'Title (English)'}
              </label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="Summer Sale"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'نوع الخصم' : 'Discount Type'}
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as PromoDiscountType)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              >
                <option value="percent">{isRtl ? 'نسبة مئوية (%)' : 'Percentage (%)'}</option>
                <option value="fixed">{isRtl ? 'مبلغ ثابت' : 'Fixed Amount'}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {discountType === 'percent'
                  ? isRtl
                    ? 'النسبة % *'
                    : 'Percent % *'
                  : isRtl
                  ? 'قيمة الخصم *'
                  : 'Amount *'}
              </label>
              <input
                type="number"
                required
                min={discountType === 'percent' ? 1 : 0.5}
                max={discountType === 'percent' ? 95 : 100000}
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'أقصى خصم (0 = بلا حد)' : 'Max Discount (0 = none)'}
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'أقل قيمة طلب' : 'Min Order Amount'}
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'تاريخ البداية' : 'Start Date'}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'تاريخ النهاية' : 'End Date'}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'حد الاستخدام الكلي (0 = بلا حد)' : 'Total Usage Limit (0 = ∞)'}
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={totalUsageLimit}
                onChange={(e) => setTotalUsageLimit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'حد الاستخدام لكل مستخدم (0 = بلا حد)' : 'Per-User Limit (0 = ∞)'}
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={perUserUsageLimit}
                onChange={(e) => setPerUserUsageLimit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 accent-[var(--brand-primary)]"
                />
                <span>{isRtl ? 'الكود مفعّل' : 'Active'}</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'وصف مختصر (عربي)' : 'Description (AR)'}
              </label>
              <input
                type="text"
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                {isRtl ? 'وصف مختصر (إنجليزي)' : 'Description (EN)'}
              </label>
              <input
                type="text"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          {/* Scope: Categories */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              <Layers className="w-3.5 h-3.5" />
              <span>
                {isRtl
                  ? 'أقسام محددة (اتركها فارغة لتطبيق الكود على جميع الأقسام)'
                  : 'Limit to categories (leave empty for all)'}
              </span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const selected = selectedCategoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] border-[var(--brand-primary)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {isRtl ? cat.nameAr : cat.nameEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scope: Products */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {isRtl
                  ? `منتجات محددة (${selectedProductIds.length} محدد)`
                  : `Limit to products (${selectedProductIds.length} selected)`}
              </label>
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder={isRtl ? 'ابحث باسم المنتج...' : 'Search products...'}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] w-full sm:w-56"
              />
            </div>
            <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 p-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
              {filteredPickerProducts.map((p) => {
                const checked = selectedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] cursor-pointer ${
                      checked
                        ? 'bg-[var(--brand-primary-soft)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-input)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProduct(p.id)}
                      className="accent-[var(--brand-primary)]"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingCode ? (isRtl ? 'حفظ التعديلات' : 'Save Changes') : isRtl ? 'إنشاء الكود' : 'Create Code'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className={`w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 ${
              isRtl ? 'right-3.5' : 'left-3.5'
            }`}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isRtl ? 'ابحث بالكود أو الاسم...' : 'Search by code or title...'}
            className={`w-full py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] ${
              isRtl ? 'pr-10 pl-3' : 'pl-10 pr-3'
            }`}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', labelAr: 'الكل', labelEn: 'All' },
              { id: 'active', labelAr: 'مفعل', labelEn: 'Active' },
              { id: 'inactive', labelAr: 'موقوف', labelEn: 'Inactive' },
              { id: 'expired', labelAr: 'منتهي', labelEn: 'Expired' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-[var(--btn-ink-bg)]'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-color)]'
              }`}
            >
              {isRtl ? f.labelAr : f.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="py-12 flex items-center justify-center text-[var(--text-muted)] text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{isRtl ? 'جارٍ تحميل الأكواد...' : 'Loading promo codes...'}</span>
        </div>
      ) : filteredCodes.length === 0 ? (
        <div className="py-12 text-center bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl text-sm text-[var(--text-muted)]">
          {isRtl ? 'لا توجد أكواد خصم مطابقة.' : 'No promo codes found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filteredCodes.map((promo) => {
            const expired = isPromoExpired(promo);
            const hasScope =
              (promo.categoryIds?.length || 0) > 0 || (promo.productIds?.length || 0) > 0;
            return (
              <div
                key={promo.id}
                className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(promo.code)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-strong)] font-mono font-bold text-sm text-[var(--text-primary)] cursor-pointer hover:border-[var(--brand-primary)]"
                      >
                        <span>{promo.code}</span>
                        {copiedId === promo.code ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3 text-[var(--text-muted)]" />
                        )}
                      </button>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold">
                        <Percent className="w-3 h-3" />
                        {promo.discountType === 'percent'
                          ? `${promo.discountValue}%`
                          : formatPrice(promo.discountValue)}
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          expired
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            : promo.active
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                        }`}
                      >
                        {expired
                          ? isRtl
                            ? 'منتهي'
                            : 'Expired'
                          : promo.active
                          ? isRtl
                            ? 'مفعل'
                            : 'Active'
                          : isRtl
                          ? 'موقوف'
                          : 'Inactive'}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {isRtl ? promo.titleAr || promo.code : promo.titleEn || promo.code}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(promo)}
                      className={`p-2 rounded-lg border cursor-pointer ${
                        promo.active
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300'
                          : 'bg-[var(--bg-elevated)] border-[var(--border-color)] text-[var(--text-muted)]'
                      }`}
                      title={promo.active ? (isRtl ? 'إيقاف' : 'Disable') : isRtl ? 'تفعيل' : 'Enable'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(promo)}
                      className="p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      title={isRtl ? 'تعديل' : 'Edit'}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === promo.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(promo.id)}
                          className="px-2 py-1.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          {isRtl ? 'تأكيد' : 'Yes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-muted)] text-[10px] font-bold cursor-pointer"
                        >
                          {isRtl ? 'لا' : 'No'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(promo.id)}
                        className="p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-rose-600 dark:text-rose-400 cursor-pointer"
                        title={isRtl ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Usage Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-color)] text-[11px]">
                  <div className="bg-[var(--bg-elevated)] rounded-xl p-2">
                    <span className="text-[var(--text-muted)] block">
                      {isRtl ? 'الاستخدام' : 'Usage'}
                    </span>
                    <span className="font-bold text-[var(--text-primary)] tabular-nums">
                      {promo.usedCount || 0} /{' '}
                      {promo.totalUsageLimit && promo.totalUsageLimit > 0
                        ? promo.totalUsageLimit
                        : '∞'}
                    </span>
                  </div>
                  <div className="bg-[var(--bg-elevated)] rounded-xl p-2">
                    <span className="text-[var(--text-muted)] block">
                      {isRtl ? 'إجمالي الخصم' : 'Total Discount'}
                    </span>
                    <span className="font-bold text-[var(--text-primary)] tabular-nums">
                      {formatPrice(promo.totalDiscountGiven || 0)}
                    </span>
                  </div>
                  <div className="bg-[var(--bg-elevated)] rounded-xl p-2 col-span-2 sm:col-span-1">
                    <span className="text-[var(--text-muted)] block">
                      {isRtl ? 'الحد الأدنى / الأقصى' : 'Min / Max'}
                    </span>
                    <span className="font-bold text-[var(--text-primary)] tabular-nums">
                      {promo.minOrderAmount ? formatPrice(promo.minOrderAmount) : '—'} /{' '}
                      {promo.maxDiscount ? formatPrice(promo.maxDiscount) : '—'}
                    </span>
                  </div>
                </div>

                {/* Meta */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                  {(promo.startDate || promo.endDate) && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {promo.startDate || '—'} → {promo.endDate || '—'}
                    </span>
                  )}
                  {promo.perUserUsageLimit ? (
                    <span>
                      {isRtl
                        ? `لكل عميل: ${promo.perUserUsageLimit}`
                        : `Per user: ${promo.perUserUsageLimit}`}
                    </span>
                  ) : null}
                  <span>
                    {hasScope
                      ? isRtl
                        ? `نطاق: ${promo.categoryIds?.length || 0} أقسام، ${promo.productIds?.length || 0} منتجات`
                        : `Scope: ${promo.categoryIds?.length || 0} cat, ${promo.productIds?.length || 0} prod`
                      : isRtl
                      ? 'كل المنتجات'
                      : 'All products'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
