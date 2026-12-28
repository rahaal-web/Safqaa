import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Banknote,
  Building2,
  CreditCard,
  Edit3,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCT_TYPES,
} from '../../data/storeDefaults';
import { useHistoryOverlay, useStore } from '../../context/StoreContext';
import { updateStoreConfigAdmin } from '../../services/firestoreService';
import { PaymentMethodConfig, PaymentMethodType } from '../../types/store';

const PAYMENT_ICON_OPTIONS = [
  { id: 'Banknote', labelAr: 'نقدي', labelEn: 'Cash', Icon: Banknote },
  { id: 'Smartphone', labelAr: 'محفظة موبايل', labelEn: 'Mobile Wallet', Icon: Smartphone },
  { id: 'Building2', labelAr: 'تحويل بنكي', labelEn: 'Bank / InstaPay', Icon: Building2 },
  { id: 'CreditCard', labelAr: 'بطاقة', labelEn: 'Card', Icon: CreditCard },
  { id: 'Wallet', labelAr: 'محفظة', labelEn: 'Wallet', Icon: Wallet },
] as const;

export const AdminPaymentsTab: React.FC = () => {
  const { storeConfig, catalogSeeded, refreshCatalog, showToast, lang } = useStore();
  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const [methods, setMethods] = useState<PaymentMethodConfig[]>(() =>
    (storeConfig.paymentMethods && storeConfig.paymentMethods.length > 0
      ? storeConfig.paymentMethods
      : DEFAULT_PAYMENT_METHODS
    ).sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const incoming =
      storeConfig.paymentMethods && storeConfig.paymentMethods.length > 0
        ? storeConfig.paymentMethods
        : DEFAULT_PAYMENT_METHODS;
    setMethods([...incoming].sort((a, b) => a.sortOrder - b.sortOrder));
  }, [storeConfig.paymentMethods]);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [iconName, setIconName] = useState('Smartphone');
  const [type, setType] = useState<PaymentMethodType>('manual_transfer');
  const [accountNumber, setAccountNumber] = useState('');
  const [instructionsAr, setInstructionsAr] = useState('');
  const [instructionsEn, setInstructionsEn] = useState('');
  const [requiresReceipt, setRequiresReceipt] = useState(true);
  const [enabled, setEnabled] = useState(true);

  useHistoryOverlay('admin-payment-form', showForm, () => setShowForm(false));

  const persistMethods = async (nextMethods: PaymentMethodConfig[], msgAr: string, msgEn: string) => {
    setSaving(true);
    const normalized = nextMethods.map((m, idx) => ({ ...m, sortOrder: idx + 1 }));
    setMethods(normalized);
    try {
      await updateStoreConfigAdmin({
        ...storeConfig,
        shippingFee: storeConfig.shippingFee,
        freeShippingThreshold: storeConfig.freeShippingThreshold,
        seeded: catalogSeeded,
        homeSections:
          storeConfig.homeSections && storeConfig.homeSections.length > 0
            ? storeConfig.homeSections
            : DEFAULT_HOME_SECTIONS,
        productTypes:
          storeConfig.productTypes && storeConfig.productTypes.length > 0
            ? storeConfig.productTypes
            : DEFAULT_PRODUCT_TYPES,
        paymentMethods: normalized,
      });
      await refreshCatalog();
      showToast(isAr ? msgAr : msgEn, 'success');
    } catch {
      showToast(
        isAr ? 'تعذر حفظ طرق الدفع.' : 'Failed to save payment methods.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const openAddForm = () => {
    setEditingId(null);
    setNameAr('');
    setNameEn('');
    setIconName('Smartphone');
    setType('manual_transfer');
    setAccountNumber('');
    setInstructionsAr('');
    setInstructionsEn('');
    setRequiresReceipt(true);
    setEnabled(true);
    setShowForm(true);
    window.scrollTo(0, 0);
  };

  const openEditForm = (m: PaymentMethodConfig) => {
    setEditingId(m.id);
    setNameAr(m.nameAr);
    setNameEn(m.nameEn);
    setIconName(m.iconName || 'Banknote');
    setType(m.type);
    setAccountNumber(m.accountNumber || '');
    setInstructionsAr(m.instructionsAr || '');
    setInstructionsEn(m.instructionsEn || '');
    setRequiresReceipt(m.requiresReceipt);
    setEnabled(m.enabled);
    setShowForm(true);
    window.scrollTo(0, 0);
  };

  const handleSaveMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() && !nameEn.trim()) return;

    const existing = editingId ? methods.find((m) => m.id === editingId) : undefined;
    const newId =
      editingId ||
      `pay-${(nameEn || 'method')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'custom'}-${Date.now().toString().slice(-4)}`;

    const entry: PaymentMethodConfig = {
      id: newId,
      nameAr: nameAr.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      iconName,
      type,
      accountNumber: accountNumber.trim(),
      instructionsAr: instructionsAr.trim(),
      instructionsEn: instructionsEn.trim(),
      requiresReceipt: type === 'cod' ? false : requiresReceipt,
      enabled,
      sortOrder: existing?.sortOrder ?? methods.length + 1,
      isBuiltIn: Boolean(existing?.isBuiltIn),
    };

    const nextList = editingId
      ? methods.map((m) => (m.id === editingId ? entry : m))
      : [...methods, entry];

    await persistMethods(
      nextList,
      editingId ? 'تم تحديث طريقة الدفع.' : 'تمت إضافة طريقة الدفع.',
      editingId ? 'Payment method updated.' : 'Payment method added.'
    );
    setShowForm(false);
    setEditingId(null);
  };

  const moveMethod = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= methods.length) return;
    const copy = [...methods];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    void persistMethods(copy, 'تم تحديث ترتيب طرق الدفع.', 'Payment order updated.');
  };

  const toggleEnabled = (id: string) => {
    const target = methods.find((m) => m.id === id);
    if (!target) return;
    const enabledCount = methods.filter((m) => m.enabled).length;
    if (target.enabled && enabledCount <= 1) {
      showToast(
        isAr ? 'يجب أن تبقى طريقة دفع واحدة مفعلة على الأقل.' : 'At least one payment method must remain enabled.',
        'error'
      );
      return;
    }
    const nextList = methods.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m));
    void persistMethods(nextList, 'تم تحديث حالة طريقة الدفع.', 'Payment method status updated.');
  };

  return (
    <div className="space-y-6">
      {!showForm ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
              {isAr ? 'إدارة طرق الدفع والتحويل' : 'Payment & Transfer Methods'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {isAr
                ? 'فعّل أو أوقف الطرق، رتب ظهورها للعميل، وحدد رقم التحويل والتعليمات وإلزامية رفع الإيصال.'
                : 'Enable, reorder, and customize payment methods, transfer accounts, instructions, and receipt requirements.'}
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة طريقة دفع' : 'Add Method'}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 bg-[var(--bg-card)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <BackIcon className="w-4 h-4" />
              <span>{isAr ? 'رجوع لطرق الدفع' : 'Back to Methods'}</span>
            </button>
            <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
              {editingId
                ? isAr
                  ? 'تعديل طريقة الدفع'
                  : 'Edit Payment Method'
                : isAr
                ? 'طريقة دفع جديدة'
                : 'New Payment Method'}
            </h2>
          </div>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={(e) => void handleSaveMethod(e)}
          className="bg-[var(--bg-secondary)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] space-y-4"
        >

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              dir="rtl"
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder={isAr ? 'الاسم بالعربي (مثال: فودافون كاش)' : 'Name (AR)'}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
            />
            <input
              type="text"
              required
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder={isAr ? 'الاسم بالإنجليزي (مثال: Vodafone Cash)' : 'Name (EN)'}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
            />
            <select
              value={type}
              onChange={(e) => {
                const nextType = e.target.value as PaymentMethodType;
                setType(nextType);
                if (nextType === 'cod') setRequiresReceipt(false);
                if (nextType === 'manual_transfer') setRequiresReceipt(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm font-semibold"
            >
              <option value="cod">{isAr ? 'دفع عند الاستلام' : 'Cash on Delivery'}</option>
              <option value="manual_transfer">{isAr ? 'تحويل يدوي (مع إيصال)' : 'Manual Transfer (Receipt)'}</option>
              <option value="online">{isAr ? 'محفظة / دفع أونلاين' : 'Online / Wallet'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text-secondary)] block">
              {isAr ? 'الأيقونة' : 'Icon'}
            </span>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_ICON_OPTIONS.map(({ id, labelAr, labelEn, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setIconName(id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                    iconName === id
                      ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent'
                      : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{isAr ? labelAr : labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder={
              isAr
                ? 'رقم المحفظة / عنوان إنستاباي / رقم الحساب للتحويل (اختياري)'
                : 'Transfer phone / InstaPay address / account number'
            }
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-mono"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <textarea
              rows={2}
              dir="rtl"
              value={instructionsAr}
              onChange={(e) => setInstructionsAr(e.target.value)}
              placeholder={isAr ? 'تعليمات التحويل للعميل (عربي)' : 'Instructions (AR)'}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
            />
            <textarea
              rows={2}
              value={instructionsEn}
              onChange={(e) => setInstructionsEn(e.target.value)}
              placeholder={isAr ? 'تعليمات التحويل للعميل (إنجليزي)' : 'Instructions (EN)'}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-semibold text-[var(--text-primary)]">
            {type !== 'cod' && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresReceipt}
                  onChange={(e) => setRequiresReceipt(e.target.checked)}
                  className="accent-[var(--brand-primary)]"
                />
                <span>
                  {isAr
                    ? 'إلزام العميل برفع صورة الإيصال (يظل الطلب في انتظار التأكيد)'
                    : 'Require receipt image upload (Order stays Awaiting Confirmation)'}
                </span>
              </label>
            )}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
              <span>{isAr ? 'تفعيل في صفحة الدفع' : 'Enabled at Checkout'}</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
          >
            {saving
              ? isAr
                ? 'جاري الحفظ...'
                : 'Saving...'
              : editingId
              ? isAr
                ? 'حفظ التعديلات'
                : 'Save Changes'
              : isAr
              ? 'إضافة طريقة الدفع'
              : 'Add Payment Method'}
          </button>
        </form>
      )}

      {!showForm && (
      <div className="space-y-3">
        {methods.map((m, idx) => {
          const iconMeta =
            PAYMENT_ICON_OPTIONS.find((o) => o.id === m.iconName) || PAYMENT_ICON_OPTIONS[0];
          const Icon = iconMeta.Icon;
          return (
            <div
              key={m.id}
              className={`bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                m.enabled ? 'border-[var(--border-strong)]' : 'border-[var(--border-color)] opacity-65'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[var(--bg-secondary)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)]">
                      {isAr ? m.nameAr : m.nameEn}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        m.enabled
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {m.enabled ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'معطّل' : 'Disabled'}
                    </span>
                    {m.requiresReceipt && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                        {isAr ? 'يتطلب إيصال' : 'Receipt Required'}
                      </span>
                    )}
                  </div>
                  {m.accountNumber && (
                    <p dir="ltr" className="text-xs font-mono font-semibold text-[var(--text-primary)]">
                      {m.accountNumber}
                    </p>
                  )}
                  {(isAr ? m.instructionsAr : m.instructionsEn) && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {isAr ? m.instructionsAr : m.instructionsEn}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0 || saving}
                  onClick={() => moveMethod(idx, -1)}
                  className="p-2 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer transition-colors"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === methods.length - 1 || saving}
                  onClick={() => moveMethod(idx, 1)}
                  className="p-2 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer transition-colors"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => toggleEnabled(m.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                    m.enabled
                      ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      : 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                  }`}
                >
                  {m.enabled ? (isAr ? 'إيقاف' : 'Disable') : isAr ? 'تفعيل' : 'Enable'}
                </button>
                <button
                  type="button"
                  onClick={() => openEditForm(m)}
                  className="p-2 rounded-full hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  aria-label="Edit payment method"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                {!m.isBuiltIn && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void persistMethods(
                        methods.filter((item) => item.id !== m.id),
                        'تم حذف طريقة الدفع.',
                        'Payment method removed.'
                      )
                    }
                    className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500 cursor-pointer transition-colors"
                    aria-label="Delete payment method"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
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
