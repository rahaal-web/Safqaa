import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Edit3,
  Package,
  Percent,
  RefreshCw,
  ShieldAlert,
  Store,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../../context/StoreContext';
import {
  approveMerchantApplicationAdmin,
  approveMerchantProductAdmin,
  fetchAllMerchantApplicationsAdmin,
  fetchAllMerchantsAdmin,
  fetchAllPendingEditsAdmin,
  migrateLegacyPendingEditsDirect,
  patchStoreConfigFieldsAdmin,
  promoteUserToMerchantAdmin,
  rejectMerchantApplicationAdmin,
  rejectMerchantProductAdmin,
  updateMerchantAccountAdmin,
} from '../../services/firestoreService';
import {
  isOrdersWorkerConfigured,
  migratePendingEditsViaWorker,
} from '../../services/workerApi';
import {
  MerchantAccount,
  MerchantApplication,
  Order,
  Product,
  ProductPendingEdit,
  ProductReview,
  UserProfile,
} from '../../types/store';
import { SneakerImage } from '../SneakerImage';
import { AdminMerchantDetailView } from './AdminMerchantDetailView';

interface AdminMerchantsTabProps {
  adminUsers: UserProfile[];
  adminOrders: Order[];
  adminReviews: ProductReview[];
  onRefreshUsers: () => Promise<void>;
  onRequestDeleteProduct: (product: Product) => void;
}

export const AdminMerchantsTab: React.FC<AdminMerchantsTabProps> = ({
  adminUsers,
  adminOrders,
  adminReviews,
  onRefreshUsers,
  onRequestDeleteProduct,
}) => {
  const {
    user,
    allProducts,
    categories,
    storeConfig,
    refreshCatalog,
    getCategoryLabel,
    formatPrice,
    showToast,
    isRtl,
    lang,
  } = useStore();
  const isAr = lang === 'ar';
  const adminUid = user?.uid || 'admin';
  const ViewArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const [applications, setApplications] = useState<MerchantApplication[]>([]);
  const [merchants, setMerchants] = useState<MerchantAccount[]>([]);
  const [pendingEditsMap, setPendingEditsMap] = useState<Record<string, ProductPendingEdit>>({});
  const [migratingEdits, setMigratingEdits] = useState(false);
  const [loading, setLoading] = useState(false);
  const [subTab, setSubTab] = useState<'apps' | 'merchants' | 'reviews'>('merchants');
  const [selectedMerchantId, setSelectedMerchantId] = useState<string | null>(null);
  const [commissionDraft, setCommissionDraft] = useState(
    String(storeConfig.merchantCommissionPercent ?? 10)
  );
  const [savingCommission, setSavingCommission] = useState(false);

  useEffect(() => {
    setCommissionDraft(String(storeConfig.merchantCommissionPercent ?? 10));
  }, [storeConfig.merchantCommissionPercent]);

  const selectedMerchant = useMemo(
    () => merchants.find((m) => m.userId === selectedMerchantId) || null,
    [merchants, selectedMerchantId]
  );

  const loadMerchantsData = useCallback(async () => {
    setLoading(true);
    try {
      const [apps, merchList, editsMap] = await Promise.all([
        fetchAllMerchantApplicationsAdmin(),
        fetchAllMerchantsAdmin(),
        fetchAllPendingEditsAdmin(),
      ]);
      setApplications(apps);
      setMerchants(merchList);
      setPendingEditsMap(editsMap);
    } catch {
      showToast(
        isAr ? 'تعذر تحميل بيانات التجار.' : 'Failed to load merchants data.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [isAr, showToast]);

  useEffect(() => {
    void loadMerchantsData();
  }, [loadMerchantsData]);

  // Review queue (new merchant products + pending edits merged from private collection)
  const reviewQueue = useMemo(
    () =>
      allProducts
        .filter(
          (p) =>
            p.merchantId &&
            p.merchantId !== 'store' &&
            (p.approvalStatus === 'pending' || p.hasPendingEdit || Boolean(pendingEditsMap[p.id]))
        )
        .map((p) => {
          const pe = pendingEditsMap[p.id] || p.pendingEdit;
          return pe ? { ...p, hasPendingEdit: true, pendingEdit: pe } : p;
        }),
    [allProducts, pendingEditsMap]
  );

  const pendingAppsCount = useMemo(
    () => applications.filter((a) => a.status === 'pending').length,
    [applications]
  );

  // Modal: Approve application with category selection
  const [approveAppTarget, setApproveAppTarget] = useState<MerchantApplication | null>(null);
  const [approveAppCats, setApproveAppCats] = useState<string[]>([]);
  const [processingApp, setProcessingApp] = useState(false);

  // Modal: Reject application with reason
  const [rejectAppTarget, setRejectAppTarget] = useState<MerchantApplication | null>(null);
  const [rejectAppReason, setRejectAppReason] = useState('');

  // Modal: Edit merchant allowed categories or suspend reason
  const [editMerchantTarget, setEditMerchantTarget] = useState<MerchantAccount | null>(null);
  const [editMerchantCats, setEditMerchantCats] = useState<string[]>([]);
  const [suspendMerchantTarget, setSuspendMerchantTarget] = useState<{
    merchant: MerchantAccount;
    nextStatus: 'suspended' | 'revoked';
  } | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [savingMerchantStatus, setSavingMerchantStatus] = useState(false);

  // Promote existing user directly
  const [showPromoteForm, setShowPromoteForm] = useState(false);
  const [promoteUid, setPromoteUid] = useState('');
  const [promoteStoreName, setPromoteStoreName] = useState('');
  const [promoteCats, setPromoteCats] = useState<string[]>([]);
  const [promoting, setPromoting] = useState(false);

  // Product / PendingEdit reject reason modal
  const [rejectProductTarget, setRejectProductTarget] = useState<Product | null>(null);
  const [rejectProductReason, setRejectProductReason] = useState('');
  const [processingProdReviewId, setProcessingProdReviewId] = useState<string | null>(null);

  useHistoryOverlay('admin-approve-app', Boolean(approveAppTarget), () =>
    setApproveAppTarget(null)
  );
  useHistoryOverlay('admin-reject-app', Boolean(rejectAppTarget), () =>
    setRejectAppTarget(null)
  );
  useHistoryOverlay('admin-edit-merchant', Boolean(editMerchantTarget), () =>
    setEditMerchantTarget(null)
  );
  useHistoryOverlay('admin-suspend-merchant', Boolean(suspendMerchantTarget), () =>
    setSuspendMerchantTarget(null)
  );
  useHistoryOverlay('admin-reject-prod', Boolean(rejectProductTarget), () =>
    setRejectProductTarget(null)
  );

  const promotableUsers = useMemo(
    () =>
      adminUsers.filter(
        (u) => !merchants.some((m) => m.userId === u.uid && m.status === 'active')
      ),
    [adminUsers, merchants]
  );

  const handleConfirmApproveApp = async () => {
    if (!approveAppTarget || approveAppCats.length === 0) return;
    setProcessingApp(true);
    try {
      await approveMerchantApplicationAdmin({
        application: approveAppTarget,
        allowedCategoryIds: approveAppCats,
        adminUid,
      });
      setApproveAppTarget(null);
      await Promise.all([loadMerchantsData(), onRefreshUsers(), refreshCatalog()]);
      showToast(isAr ? 'تمت الموافقة وتفعيل حساب التاجر.' : 'Merchant approved!', 'success');
    } catch {
      showToast(isAr ? 'تعذر قبول الطلب.' : 'Failed to approve merchant.', 'error');
    } finally {
      setProcessingApp(false);
    }
  };

  const handleConfirmRejectApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectAppTarget || !rejectAppReason.trim()) return;
    setProcessingApp(true);
    try {
      await rejectMerchantApplicationAdmin({
        userId: rejectAppTarget.userId,
        reason: rejectAppReason.trim(),
        adminUid,
      });
      setRejectAppTarget(null);
      setRejectAppReason('');
      await Promise.all([loadMerchantsData(), onRefreshUsers()]);
      showToast(isAr ? 'تم رفض الطلب وإشعار المتقدم.' : 'Application rejected.', 'info');
    } catch {
      showToast(isAr ? 'تعذر رفض الطلب.' : 'Failed to reject application.', 'error');
    } finally {
      setProcessingApp(false);
    }
  };

  const handlePromoteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUser = adminUsers.find((u) => u.uid === promoteUid);
    if (!targetUser || !promoteStoreName.trim() || promoteCats.length === 0) {
      showToast(
        isAr
          ? 'اختر المستخدم واكتب اسم المتجر وحدد قسماً واحداً على الأقل.'
          : 'Select a user, store name, and at least one category.',
        'error'
      );
      return;
    }
    setPromoting(true);
    try {
      await promoteUserToMerchantAdmin({
        targetUser,
        storeName: promoteStoreName.trim(),
        allowedCategoryIds: promoteCats,
        adminUid,
      });
      setShowPromoteForm(false);
      setPromoteUid('');
      setPromoteStoreName('');
      setPromoteCats([]);
      await Promise.all([loadMerchantsData(), onRefreshUsers(), refreshCatalog()]);
      showToast(isAr ? 'تمت ترقية المستخدم إلى تاجر بنجاح.' : 'User promoted to merchant.', 'success');
    } catch {
      showToast(isAr ? 'تعذرت ترقية المستخدم.' : 'Failed to promote user.', 'error');
    } finally {
      setPromoting(false);
    }
  };

  const handleSaveMerchantCats = async () => {
    if (!editMerchantTarget || editMerchantCats.length === 0) return;
    setSavingMerchantStatus(true);
    try {
      await updateMerchantAccountAdmin({
        userId: editMerchantTarget.userId,
        allowedCategoryIds: editMerchantCats,
        status: editMerchantTarget.status,
        suspendedReason: editMerchantTarget.suspendedReason,
      });
      setEditMerchantTarget(null);
      await loadMerchantsData();
      showToast(isAr ? 'تم تحديث الأقسام المسموحة للتاجر.' : 'Merchant categories updated.', 'success');
    } catch {
      showToast(isAr ? 'تعذر تحديث الأقسام.' : 'Failed updating categories.', 'error');
    } finally {
      setSavingMerchantStatus(false);
    }
  };

  const handleConfirmSuspendOrRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendMerchantTarget) return;
    setSavingMerchantStatus(true);
    try {
      await updateMerchantAccountAdmin({
        userId: suspendMerchantTarget.merchant.userId,
        allowedCategoryIds: suspendMerchantTarget.merchant.allowedCategoryIds || [],
        status: suspendMerchantTarget.nextStatus,
        suspendedReason: suspendReason.trim(),
      });
      setSuspendMerchantTarget(null);
      setSuspendReason('');
      await Promise.all([loadMerchantsData(), onRefreshUsers(), refreshCatalog()]);
      showToast(
        isAr
          ? 'تم تحديث حالة التاجر وإخفاء منتجاته من المتجر.'
          : 'Merchant deactivated and products hidden from storefront.',
        'info'
      );
    } catch {
      showToast(isAr ? 'تعذر تحديث حالة التاجر.' : 'Failed to update merchant status.', 'error');
    } finally {
      setSavingMerchantStatus(false);
    }
  };

  const handleReactivateMerchant = async (m: MerchantAccount) => {
    setSavingMerchantStatus(true);
    try {
      await updateMerchantAccountAdmin({
        userId: m.userId,
        allowedCategoryIds: m.allowedCategoryIds || [],
        status: 'active',
      });
      await Promise.all([loadMerchantsData(), onRefreshUsers(), refreshCatalog()]);
      showToast(isAr ? 'تمت إعادة تفعيل التاجر.' : 'Merchant reactivated.', 'success');
    } catch {
      showToast(isAr ? 'تعذرت إعادة التفعيل.' : 'Failed to reactivate.', 'error');
    } finally {
      setSavingMerchantStatus(false);
    }
  };

  const handleApproveProduct = async (prod: Product) => {
    setProcessingProdReviewId(prod.id);
    try {
      await approveMerchantProductAdmin(prod, pendingEditsMap[prod.id] || prod.pendingEdit);
      await Promise.all([refreshCatalog(), loadMerchantsData()]);
      showToast(
        prod.hasPendingEdit
          ? isAr
            ? 'تمت الموافقة ونشر التعديل الجديد.'
            : 'Pending edit approved & published.'
          : isAr
          ? 'تمت الموافقة ونشر المنتج للعملاء.'
          : 'Product approved & published.',
        'success'
      );
    } catch {
      showToast(isAr ? 'تعذر قبول المنتج.' : 'Failed to approve product.', 'error');
    } finally {
      setProcessingProdReviewId(null);
    }
  };

  const handleMigratePendingEdits = async () => {
    setMigratingEdits(true);
    try {
      const res = isOrdersWorkerConfigured()
        ? await migratePendingEditsViaWorker()
        : await migrateLegacyPendingEditsDirect();
      showToast(
        isAr
          ? `تم نقل ${res.migrated} تعديل معلق وتنظيف ${res.cleanedProducts} منتج.`
          : `Migrated ${res.migrated} pending edit(s), cleaned ${res.cleanedProducts} product(s).`,
        'success'
      );
      await Promise.all([refreshCatalog(), loadMerchantsData()]);
    } catch {
      showToast(
        isAr ? 'تعذر نقل التعديلات المعلقة.' : 'Failed to migrate legacy pending edits.',
        'error'
      );
    } finally {
      setMigratingEdits(false);
    }
  };

  const handleConfirmRejectProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectProductTarget || !rejectProductReason.trim()) return;
    setProcessingProdReviewId(rejectProductTarget.id);
    try {
      await rejectMerchantProductAdmin({
        product: rejectProductTarget,
        reason: rejectProductReason.trim(),
        isPendingEditRejection: Boolean(rejectProductTarget.hasPendingEdit),
      });
      setRejectProductTarget(null);
      setRejectProductReason('');
      await refreshCatalog();
      showToast(isAr ? 'تم رفض المنتج وإرسال إشعار بالتفاصيل للتاجر.' : 'Rejected and merchant notified.', 'info');
    } catch {
      showToast(isAr ? 'تعذر رفض المنتج.' : 'Failed to reject product.', 'error');
    } finally {
      setProcessingProdReviewId(null);
    }
  };

  const handleSaveCommissionRate = async (nextPercent: number) => {
    const cleanPercent = Number.isFinite(nextPercent)
      ? Math.min(100, Math.max(0, Math.round(nextPercent * 100) / 100))
      : 10;
    setSavingCommission(true);
    try {
      await patchStoreConfigFieldsAdmin({
        merchantCommissionPercent: cleanPercent,
      });
      await refreshCatalog();
      showToast(
        isAr
          ? `تم حفظ نسبة العمولة (${cleanPercent}%) بنجاح.`
          : `Commission rate (${cleanPercent}%) saved.`,
        'success'
      );
    } catch {
      showToast(
        isAr ? 'تعذر حفظ نسبة العمولة.' : 'Failed to save commission rate.',
        'error'
      );
    } finally {
      setSavingCommission(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
            {isAr ? 'نظام التجار ومراجعة المنتجات' : 'Merchants & Product Moderation'}
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {isAr
              ? 'مراجعة طلبات الانضمام، إدارة صلاحيات التجار وأقسامهم، والاعتماد أو الرفض للمنتجات والتعديلات.'
              : 'Review merchant onboarding, assign allowed departments, suspend access, and moderate products.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void Promise.all([loadMerchantsData(), refreshCatalog()])}
          className="px-4 py-2 rounded-full border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('apps')}
          className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'apps'
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{isAr ? 'طلبات الانضمام' : 'Applications'}</span>
          {pendingAppsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold">
              {pendingAppsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('merchants')}
          className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'merchants'
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>
            {isAr ? `التجار (${merchants.length})` : `Merchants (${merchants.length})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('reviews')}
          className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'reviews'
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>{isAr ? 'مراجعة المنتجات والتعديلات' : 'Product Reviews'}</span>
          {reviewQueue.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold">
              {reviewQueue.length}
            </span>
          )}
        </button>
      </div>

      {/* SUB-TAB 1: APPLICATIONS */}
      {subTab === 'apps' && (
        <div className="space-y-3">
          {applications.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center text-sm text-[var(--text-secondary)]">
              {isAr ? 'لا توجد طلبات انضمام حتى الآن.' : 'No merchant applications yet.'}
            </div>
          ) : (
            applications.map((app) => (
              <div
                key={app.userId}
                className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                        {app.storeName}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          app.status === 'pending'
                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : app.status === 'approved'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {app.status === 'pending'
                          ? isAr
                            ? 'قيد المراجعة'
                            : 'Pending'
                          : app.status === 'approved'
                          ? isAr
                            ? 'مقبول'
                            : 'Approved'
                          : isAr
                          ? 'مرفوض'
                          : 'Rejected'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      {app.ownerName} · <span dir="ltr">{app.phone}</span> · {app.address}
                    </p>
                  </div>

                  {app.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setApproveAppTarget(app);
                          setApproveAppCats(
                            app.requestedCategoryIds.length > 0
                              ? app.requestedCategoryIds
                              : categories.slice(0, 1).map((c) => c.id)
                          );
                        }}
                        className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'موافقة وتحديد الأقسام' : 'Approve'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectAppTarget(app);
                          setRejectAppReason('');
                        }}
                        className="px-4 py-2 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{isAr ? 'رفض' : 'Reject'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {app.bio && <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-secondary)] p-3 rounded-2xl">{app.bio}</p>}

                <div className="flex flex-wrap gap-1.5">
                  {app.requestedCategoryIds.map((cid) => (
                    <span
                      key={cid}
                      className="px-2.5 py-0.5 rounded-lg bg-[var(--bg-secondary)] text-[11px] font-semibold text-[var(--text-primary)]"
                    >
                      {getCategoryLabel(cid)}
                    </span>
                  ))}
                </div>

                {app.rejectionReason && (
                  <p className="text-xs text-red-700 dark:text-red-400 font-semibold">
                    {isAr ? 'سبب الرفض: ' : 'Rejection reason: '}
                    {app.rejectionReason}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* SUB-TAB 2: MERCHANTS & MANUAL PROMOTE */}
      {subTab === 'merchants' && (
        selectedMerchant ? (
          <AdminMerchantDetailView
            merchant={selectedMerchant}
            allProducts={allProducts}
            orders={adminOrders}
            reviews={adminReviews}
            commissionPercent={storeConfig.merchantCommissionPercent ?? 10}
            savingCommission={savingCommission}
            onSaveCommission={handleSaveCommissionRate}
            onBack={() => setSelectedMerchantId(null)}
            onEditCategories={(m) => {
              setEditMerchantTarget(m);
              setEditMerchantCats(m.allowedCategoryIds || []);
            }}
            onSuspendOrRevoke={(m, nextStatus) => {
              setSuspendMerchantTarget({ merchant: m, nextStatus });
              setSuspendReason('');
            }}
            onReactivate={(m) => void handleReactivateMerchant(m)}
            onApproveProduct={handleApproveProduct}
            onRejectProduct={(prod) => {
              setRejectProductTarget(prod);
              setRejectProductReason('');
            }}
            onDeleteProduct={onRequestDeleteProduct}
          />
        ) : (
        <div className="space-y-5">
          {/* Commission Setting Bar + Promote Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-secondary)] rounded-3xl p-4 border border-[var(--border-color)]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveCommissionRate(Number(commissionDraft));
              }}
              className="flex flex-wrap items-center gap-2.5"
            >
              <span className="text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>{isAr ? 'نسبة عمولة الموقع من التجار:' : 'Merchant Commission Rate:'}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={commissionDraft}
                  onChange={(e) => setCommissionDraft(e.target.value)}
                  className="w-20 px-3 py-1.5 rounded-xl bg-[var(--bg-input)] text-[var(--text-primary)] text-xs font-bold tabular-nums border border-[var(--border-color)]"
                />
                <span className="text-xs font-bold text-[var(--text-secondary)]">%</span>
                <button
                  type="submit"
                  disabled={savingCommission}
                  className="px-4 py-1.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingCommission ? '...' : isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>

            <button
              type="button"
              onClick={() => {
                setShowPromoteForm((v) => !v);
                if (!promoteUid && promotableUsers[0]) {
                  setPromoteUid(promotableUsers[0].uid);
                  setPromoteStoreName(`${promotableUsers[0].displayName} Store`);
                }
              }}
              className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isAr ? 'ترقية مستخدم مسجل إلى تاجر' : 'Promote User to Merchant'}</span>
            </button>
          </div>

          {showPromoteForm && (
            <form
              onSubmit={(e) => void handlePromoteUser(e)}
              className="bg-[var(--bg-secondary)] rounded-3xl p-5 border border-[var(--border-color)] space-y-4"
            >
              <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
                {isAr ? 'تعيين مستخدم مسجل كتاجر مباشرة' : 'Directly Assign Registered User as Merchant'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={promoteUid}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setPromoteUid(uid);
                    const u = adminUsers.find((item) => item.uid === uid);
                    if (u && !promoteStoreName.trim()) {
                      setPromoteStoreName(`${u.displayName} Store`);
                    }
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
                >
                  <option value="">{isAr ? 'اختر مستخدماً...' : 'Select user...'}</option>
                  {promotableUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email || u.phone || u.uid.slice(0, 6)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={promoteStoreName}
                  onChange={(e) => setPromoteStoreName(e.target.value)}
                  placeholder={isAr ? 'اسم متجر التاجر *' : 'Merchant store name *'}
                  className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--text-secondary)] block">
                  {isAr ? 'الأقسام المسموح له بالبيع فيها:' : 'Allowed Categories:'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const checked = promoteCats.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                          checked
                            ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-transparent'
                            : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-color)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPromoteCats((prev) =>
                              checked ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                            )
                          }
                          className="accent-[var(--brand-primary)]"
                        />
                        <span>{isAr ? cat.nameAr : cat.nameEn}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={promoting}
                  className="px-5 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {promoting ? '...' : isAr ? 'تفعيل التاجر' : 'Activate Merchant'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPromoteForm(false)}
                  className="px-4 py-2 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </form>
          )}

          {merchants.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center text-sm text-[var(--text-secondary)]">
              {isAr ? 'لا يوجد تجار مسجلون حالياً.' : 'No merchants registered yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {merchants.map((m) => {
                const mProdCount = allProducts.filter((p) => p.merchantId === m.userId).length;
                return (
                <div
                  key={m.userId}
                  onClick={() => setSelectedMerchantId(m.userId)}
                  className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] hover:border-[var(--border-strong)] shadow-xs dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all space-y-3 cursor-pointer"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                          {m.storeName}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            m.status === 'active'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : m.status === 'suspended'
                              ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {m.status === 'active'
                            ? isAr
                              ? 'نشط'
                              : 'Active'
                            : m.status === 'suspended'
                            ? isAr
                              ? 'موقوف مؤقتاً'
                              : 'Suspended'
                            : isAr
                            ? 'صلاحية ملغاة'
                            : 'Revoked'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[11px] font-semibold text-[var(--text-primary)] tabular-nums">
                          {mProdCount} {isAr ? 'منتج' : 'products'}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {m.ownerName}
                        {m.phone ? ` · ${m.phone}` : ''}
                      </p>
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedMerchantId(m.userId)}
                        className="px-3.5 py-1.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <span>{isAr ? 'صفحة التاجر والإحصائيات' : 'Stats & Products'}</span>
                        <ViewArrowIcon className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditMerchantTarget(m);
                          setEditMerchantCats(m.allowedCategoryIds || []);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'الأقسام المسموحة' : 'Categories'}</span>
                      </button>

                      {m.status === 'active' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setSuspendMerchantTarget({ merchant: m, nextStatus: 'suspended' });
                              setSuspendReason('');
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                          >
                            {isAr ? 'إيقاف مؤقت' : 'Suspend'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSuspendMerchantTarget({ merchant: m, nextStatus: 'revoked' });
                              setSuspendReason('');
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                          >
                            {isAr ? 'إلغاء الصلاحية' : 'Revoke'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={savingMerchantStatus}
                          onClick={() => void handleReactivateMerchant(m)}
                          className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إعادة تفعيل' : 'Reactivate'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {m.allowedCategoryIds.map((cid) => (
                      <span
                        key={cid}
                        className="px-2.5 py-0.5 rounded-lg bg-[var(--bg-secondary)] text-[11px] font-semibold text-[var(--text-primary)]"
                      >
                        {getCategoryLabel(cid)}
                      </span>
                    ))}
                  </div>

                  {m.suspendedReason && m.status !== 'active' && (
                    <p className="text-xs text-red-700 dark:text-red-400 font-semibold">
                      {isAr ? 'السبب: ' : 'Reason: '}
                      {m.suspendedReason}
                    </p>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </div>
        )
      )}

      {/* SUB-TAB 3: PRODUCT & EDIT REVIEWS */}
      {subTab === 'reviews' && (
        <div className="space-y-4">
          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={migratingEdits}
              onClick={() => void handleMigratePendingEdits()}
              className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${migratingEdits ? 'animate-spin' : ''}`} />
              <span>
                {isAr
                  ? 'نقل التعديلات المعلقة القديمة للمخزن الخاص'
                  : 'Migrate legacy pending edits'}
              </span>
            </button>
          </div>
          {reviewQueue.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center text-sm text-[var(--text-secondary)]">
              {isAr
                ? 'لا توجد منتجات أو تعديلات بانتظار المراجعة حالياً.'
                : 'No pending merchant products or edits right now.'}
            </div>
          ) : (
            reviewQueue.map((prod) => {
              const isEdit = Boolean(prod.hasPendingEdit && prod.pendingEdit);
              const proposed = prod.pendingEdit;
              const busy = processingProdReviewId === prod.id;
              return (
                <div
                  key={prod.id}
                  className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-20 h-16 rounded-2xl bg-[var(--bg-secondary)] overflow-hidden shrink-0">
                        <SneakerImage
                          src={(isEdit && proposed?.images?.[0]) || prod.images[0] || ''}
                          alt={prod.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)]">
                            {isEdit && proposed?.name ? proposed.name : prod.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isEdit
                                ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {isEdit
                              ? isAr
                                ? 'تعديل على منتج معتمد'
                                : 'Pending Edit'
                              : isAr
                              ? 'منتج جديد بانتظار الموافقة'
                              : 'New Product Pending'}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {prod.merchantName || prod.merchantId} ·{' '}
                          {getCategoryLabel(prod.categoryId || prod.category)} ·{' '}
                          {formatPrice((isEdit && proposed?.price) || prod.price)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApproveProduct(prod)}
                        className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'موافقة ونشر' : 'Approve'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectProductTarget(prod);
                          setRejectProductReason('');
                        }}
                        className="px-4 py-2 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{isAr ? 'رفض مع سبب' : 'Reject'}</span>
                      </button>
                    </div>
                  </div>

                  {isEdit && proposed && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs">
                      <div className="space-y-1">
                        <span className="font-bold text-[var(--text-secondary)] block">
                          {isAr ? 'النسخة الحالية الظاهرة للعملاء' : 'Current Live Version'}
                        </span>
                        <p className="font-semibold text-[var(--text-primary)]">{prod.name}</p>
                        <p className="text-[var(--text-secondary)]">
                          {formatPrice(prod.price)} · {isAr ? 'المخزون:' : 'Stock:'} {prod.stock}
                        </p>
                      </div>
                      <div className="space-y-1 border-t sm:border-t-0 sm:border-s border-[var(--border-color)] pt-2 sm:pt-0 sm:ps-3">
                        <span className="font-bold text-blue-700 dark:text-blue-400 block">
                          {isAr ? 'التعديلات المقترحة للموافقة' : 'Proposed Update'}
                        </span>
                        <p className="font-semibold text-[var(--text-primary)]">{proposed.name || prod.name}</p>
                        <p className="text-[var(--text-secondary)]">
                          {formatPrice(proposed.price ?? prod.price)} ·{' '}
                          {isAr ? 'المخزون:' : 'Stock:'} {proposed.stock ?? prod.stock}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Modal 1: Approve Application with Categories */}
      {approveAppTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setApproveAppTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
              {isAr ? `موافقة على متجر ${approveAppTarget.storeName}` : `Approve ${approveAppTarget.storeName}`}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {isAr
                ? 'حدد الأقسام المسموح لهذا التاجر بالإضافة فيها:'
                : 'Select the categories this merchant is allowed to sell in:'}
            </p>
            <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto">
              {categories.map((cat) => {
                const checked = approveAppCats.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setApproveAppCats((prev) =>
                          checked ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                        )
                      }
                      className="accent-[var(--brand-primary)]"
                    />
                    <span>{isAr ? cat.nameAr : cat.nameEn}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApproveAppTarget(null)}
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={processingApp || approveAppCats.length === 0}
                onClick={() => void handleConfirmApproveApp()}
                className="px-5 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {processingApp ? '...' : isAr ? 'تأكيد وتفعيل التاجر' : 'Confirm & Activate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Reject Application with Reason */}
      {rejectAppTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRejectAppTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={(e) => void handleConfirmRejectApp(e)}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-red-700 dark:text-red-400">
              {isAr ? `رفض طلب ${rejectAppTarget.storeName}` : `Reject ${rejectAppTarget.storeName}`}
            </h3>
            <textarea
              required
              rows={3}
              value={rejectAppReason}
              onChange={(e) => setRejectAppReason(e.target.value)}
              placeholder={isAr ? 'اكتب سبب الرفض ليظهر للمتقدم...' : 'Enter rejection reason...'}
              className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectAppTarget(null)}
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={processingApp}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {processingApp ? '...' : isAr ? 'تأكيد الرفض' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: Edit Allowed Categories for Merchant */}
      {editMerchantTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditMerchantTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
              {isAr
                ? `الأقسام المسموحة لـ ${editMerchantTarget.storeName}`
                : `Allowed Categories · ${editMerchantTarget.storeName}`}
            </h3>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const checked = editMerchantCats.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setEditMerchantCats((prev) =>
                          checked ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                        )
                      }
                      className="accent-[var(--brand-primary)]"
                    />
                    <span>{isAr ? cat.nameAr : cat.nameEn}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditMerchantTarget(null)}
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={savingMerchantStatus || editMerchantCats.length === 0}
                onClick={() => void handleSaveMerchantCats()}
                className="px-5 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingMerchantStatus ? '...' : isAr ? 'حفظ الأقسام' : 'Save Categories'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Suspend or Revoke Merchant */}
      {suspendMerchantTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSuspendMerchantTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={(e) => void handleConfirmSuspendOrRevoke(e)}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-red-700 dark:text-red-400 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5" />
              <span>
                {suspendMerchantTarget.nextStatus === 'suspended'
                  ? isAr
                    ? `إيقاف متجر ${suspendMerchantTarget.merchant.storeName}`
                    : `Suspend ${suspendMerchantTarget.merchant.storeName}`
                  : isAr
                  ? `إلغاء صلاحية ${suspendMerchantTarget.merchant.storeName}`
                  : `Revoke ${suspendMerchantTarget.merchant.storeName}`}
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {isAr
                ? 'سيتم إخفاء كافة منتجات هذا التاجر من الموقع فوراً وإرسال إشعار له.'
                : 'All products from this merchant will immediately disappear from the storefront.'}
            </p>
            <textarea
              required
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder={isAr ? 'اكتب السبب...' : 'Enter reason...'}
              className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendMerchantTarget(null)}
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingMerchantStatus}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingMerchantStatus ? '...' : isAr ? 'تأكيد الإجراء' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 5: Reject Product / Pending Edit */}
      {rejectProductTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRejectProductTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={(e) => void handleConfirmRejectProduct(e)}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-red-700 dark:text-red-400">
              {rejectProductTarget.hasPendingEdit
                ? isAr
                  ? 'رفض التعديل المعلق'
                  : 'Reject Pending Edit'
                : isAr
                ? 'رفض المنتج'
                : 'Reject Product'}
            </h3>
            <textarea
              required
              rows={3}
              value={rejectProductReason}
              onChange={(e) => setRejectProductReason(e.target.value)}
              placeholder={isAr ? 'اكتب سبب الرفض ليصل إشعار للتاجر...' : 'Enter rejection reason...'}
              className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectProductTarget(null)}
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={Boolean(processingProdReviewId)}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {processingProdReviewId ? '...' : isAr ? 'تأكيد الرفض وإرسال إشعار' : 'Reject & Notify'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
