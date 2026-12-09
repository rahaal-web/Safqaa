import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  Store,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { submitMerchantApplication } from '../services/firestoreService';

export const SellOnSafqaPage: React.FC = () => {
  const {
    user,
    userProfile,
    activeCategories,
    merchantAccount,
    merchantApplication,
    isActiveMerchant,
    refreshMerchantState,
    navigate,
    goBack,
    showToast,
    isRtl,
    t,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [storeName, setStoreName] = useState(merchantApplication?.storeName || '');
  const [ownerName, setOwnerName] = useState(
    merchantApplication?.ownerName || userProfile?.displayName || user?.displayName || ''
  );
  const [phone, setPhone] = useState(
    merchantApplication?.phone || userProfile?.phone || user?.phoneNumber || ''
  );
  const [address, setAddress] = useState(merchantApplication?.address || '');
  const [bio, setBio] = useState(merchantApplication?.bio || '');
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>(
    merchantApplication?.requestedCategoryIds || []
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (merchantApplication) {
      setStoreName(merchantApplication.storeName || '');
      setOwnerName(merchantApplication.ownerName || '');
      setPhone(merchantApplication.phone || '');
      setAddress(merchantApplication.address || '');
      setBio(merchantApplication.bio || '');
      setSelectedCatIds(merchantApplication.requestedCategoryIds || []);
    }
  }, [merchantApplication]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-12 h-12 text-[var(--brand-primary)] mx-auto" />
        <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          {t.profile.sellOnSafqa}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          {isRtl
            ? 'يرجى تسجيل الدخول أولاً للتقديم كتاجر على صفقة.'
            : 'Please sign in first to apply as a merchant on Safqah.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
        >
          {t.nav.signInRegister}
        </button>
      </div>
    );
  }

  const toggleCategory = (catId: string) => {
    setSelectedCatIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleSubmit = async (e: React.FormEvent, isResubmit = false) => {
    e.preventDefault();
    if (!storeName.trim() || !ownerName.trim() || !phone.trim() || !address.trim()) {
      showToast(
        isRtl
          ? 'يرجى ملء اسم المتجر واسم المالك ورقم الموبايل والعنوان.'
          : 'Please complete store name, owner name, phone, and address.',
        'error'
      );
      return;
    }
    if (selectedCatIds.length === 0) {
      showToast(
        isRtl
          ? 'يرجى اختيار قسم واحد على الأقل ترغب في البيع فيه.'
          : 'Please select at least one category to sell in.',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitMerchantApplication({
        userId: user.uid,
        storeName: storeName.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        requestedCategoryIds: selectedCatIds,
        bio: bio.trim(),
        isResubmit,
      });
      await refreshMerchantState();
      showToast(
        isRtl
          ? 'تم إرسال طلب الانضمام بنجاح وهو الآن قيد المراجعة.'
          : 'Merchant application submitted and is now under review.',
        'success'
      );
    } catch {
      showToast(
        isRtl ? 'تعذر إرسال الطلب. حاول مرة أخرى.' : 'Failed to submit application.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.product.back}</span>
        </button>

        <button
          type="button"
          onClick={() => void refreshMerchantState()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isRtl ? 'تحديث الحالة' : 'Refresh'}</span>
        </button>
      </div>

      {/* Hero Header */}
      <div className="rounded-3xl bg-[#111114] dark:bg-[var(--bg-card)] border border-transparent dark:border-[var(--border-strong)] text-white p-6 sm:p-8 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-white/90">
          <Store className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
          <span>{t.profile.sellOnSafqa}</span>
        </div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">
          {isRtl ? 'افتح متجرك وبِع على صفقة' : 'Open Your Store & Sell on Safqah'}
        </h1>
        <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
          {isRtl
            ? 'اعرض منتجاتك لآلاف العملاء في الأقسام التي تختارها وتابع طلباتك من لوحة التاجر.'
            : 'List your products in approved departments and track your orders from a dedicated Merchant Dashboard.'}
        </p>
      </div>

      {/* Case 1: Active Merchant */}
      {isActiveMerchant && merchantAccount && (
        <div className="bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/15 dark:border-emerald-500/25 rounded-3xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display font-bold text-lg text-emerald-900 dark:text-emerald-200">
                {isRtl ? 'حسابك مفعل كتاجر على صفقة!' : 'Your Merchant Account Is Active!'}
              </h2>
              <p className="text-sm text-emerald-800 dark:text-emerald-300">
                {merchantAccount.storeName} · {merchantAccount.ownerName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {merchantAccount.allowedCategoryIds.map((cid) => {
              const cat = activeCategories.find((c) => c.id === cid);
              return (
                <span
                  key={cid}
                  className="px-3 py-1 rounded-full bg-[var(--bg-card)] text-xs font-semibold text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                >
                  {cat ? (isRtl ? cat.nameAr : cat.nameEn) : cid}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => navigate('merchant')}
            className="w-full py-3.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold transition-colors cursor-pointer"
          >
            {isRtl ? 'الدخول إلى لوحة التاجر' : 'Open Merchant Dashboard'}
          </button>
        </div>
      )}

      {/* Case 2: Suspended or Revoked Merchant */}
      {merchantAccount &&
        (merchantAccount.status === 'suspended' || merchantAccount.status === 'revoked') && (
          <div className="bg-red-50 border border-red-200 dark:bg-red-500/15 dark:border-red-500/25 rounded-3xl p-6 space-y-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-display font-bold text-lg text-red-700 dark:text-red-300">
                  {merchantAccount.status === 'suspended'
                    ? isRtl
                      ? 'تم إيقاف حساب التاجر مؤقتاً'
                      : 'Merchant Account Suspended'
                    : isRtl
                    ? 'تم إلغاء صلاحية التاجر'
                    : 'Merchant Access Revoked'}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  {isRtl
                    ? 'تم إخفاء منتجاتك من المتجر حالياً. يرجى التواصل مع الإدارة للمراجعة.'
                    : 'Your products are currently hidden from customers. Please contact store administration.'}
                </p>
                {merchantAccount.suspendedReason && (
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300 bg-[var(--bg-card)] rounded-xl p-3 border border-red-100 dark:border-red-500/25 mt-2">
                    {isRtl ? 'السبب: ' : 'Reason: '}
                    {merchantAccount.suspendedReason}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Case 3: Pending Application */}
      {!merchantAccount && merchantApplication?.status === 'pending' && (
        <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-amber-200 dark:border-amber-500/30 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base text-[var(--text-primary)]">
                  {isRtl ? 'طلبك قيد المراجعة' : 'Application Under Review'}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {isRtl
                    ? 'تراجع الإدارة بيانات متجرك وسيتم إشعارك فور اتخاذ القرار.'
                    : 'Our team is reviewing your store application and will notify you shortly.'}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 text-xs font-bold shrink-0">
              {isRtl ? 'قيد المراجعة' : 'Pending'}
            </span>
          </div>

          <div className="bg-[var(--bg-elevated)] rounded-2xl p-4 text-xs sm:text-sm space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">{isRtl ? 'اسم المتجر' : 'Store Name'}</span>
              <span className="font-bold text-[var(--text-primary)]">{merchantApplication.storeName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">{isRtl ? 'اسم المالك' : 'Owner'}</span>
              <span className="font-semibold text-[var(--text-primary)]">{merchantApplication.ownerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">{isRtl ? 'الموبايل' : 'Mobile'}</span>
              <span dir="ltr" className="font-mono font-semibold text-[var(--text-primary)]">
                {merchantApplication.phone}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">{isRtl ? 'العنوان' : 'Address'}</span>
              <span className="font-semibold text-[var(--text-primary)] text-end">
                {merchantApplication.address}
              </span>
            </div>
            <div className="pt-2 border-t border-[var(--border-color)] flex flex-wrap gap-1.5">
              {merchantApplication.requestedCategoryIds.map((cid) => {
                const cat = activeCategories.find((c) => c.id === cid);
                return (
                  <span
                    key={cid}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    {cat ? (isRtl ? cat.nameAr : cat.nameEn) : cid}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Case 4: Rejected Application OR New Application Form */}
      {!merchantAccount && merchantApplication?.status !== 'pending' && (
        <div className="space-y-4">
          {merchantApplication?.status === 'rejected' && (
            <div className="bg-red-50 border border-red-200 dark:bg-red-500/15 dark:border-red-500/25 rounded-3xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-bold text-sm">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>
                  {isRtl ? 'تم رفض الطلب السابق — يمكنك التعديل وإعادة الإرسال' : 'Previous Application Rejected — Edit & Resubmit'}
                </span>
              </div>
              {merchantApplication.rejectionReason && (
                <div className="bg-[var(--bg-card)] rounded-2xl p-3 text-xs font-semibold text-[var(--text-primary)] border border-red-100 dark:border-red-500/25 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <span>
                    {isRtl ? 'سبب الرفض: ' : 'Reason: '}
                    {merchantApplication.rejectionReason}
                  </span>
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e, merchantApplication?.status === 'rejected')}
            className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-xs space-y-4"
          >
            <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
              {merchantApplication?.status === 'rejected'
                ? isRtl
                  ? 'تحديث وإعادة إرسال طلب التاجر'
                  : 'Update & Resubmit Application'
                : isRtl
                ? 'نموذج الانضمام كتاجر'
                : 'Merchant Onboarding Form'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                  {isRtl ? 'اسم المتجر *' : 'Store Name *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder={isRtl ? 'مثال: متجر النخبة للأحذية' : 'e.g. Elite Footwear Store'}
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                  {isRtl ? 'اسم صاحب المتجر *' : 'Owner Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder={isRtl ? 'الاسم بالكامل' : 'Full name'}
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                  {isRtl ? 'رقم الموبايل للتواصل *' : 'Mobile Number *'}
                </label>
                <input
                  type="tel"
                  required
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+20 100 000 0000"
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                  {isRtl ? 'عنوان المتجر أو النشاط *' : 'Store Address *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={220}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={isRtl ? 'المدينة والمنطقة والشارع' : 'City, area, street'}
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                {isRtl ? 'الأقسام التي ترغب بالبيع فيها *' : 'Departments You Want to Sell In *'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeCategories.map((cat) => {
                  const checked = selectedCatIds.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-semibold cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat.id)}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span className="truncate">{isRtl ? cat.nameAr : cat.nameEn}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                {isRtl ? 'نبذة عن المتجر والمنتجات' : 'About Your Store & Products'}
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={
                  isRtl
                    ? 'اكتب نبذة مختصرة عن نشاطك ونوع المنتجات التي تقدمها...'
                    : 'Tell us briefly about your store and products...'
                }
                className="w-full px-4 py-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? t.auth.pleaseWait
                : merchantApplication?.status === 'rejected'
                ? isRtl
                  ? 'إعادة إرسال الطلب للمراجعة'
                  : 'Resubmit Application'
                : isRtl
                ? 'إرسال طلب الانضمام'
                : 'Submit Merchant Application'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
