import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Package,
  Percent,
  Search,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  TrendingUp,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../../context/StoreContext';
import {
  MerchantAccount,
  Order,
  Product,
  ProductReview,
} from '../../types/store';
import { SneakerImage } from '../SneakerImage';

interface AdminMerchantDetailViewProps {
  merchant: MerchantAccount;
  allProducts: Product[];
  orders: Order[];
  reviews: ProductReview[];
  commissionPercent: number;
  savingCommission: boolean;
  onSaveCommission: (nextPercent: number) => Promise<void>;
  onBack: () => void;
  onEditCategories: (merchant: MerchantAccount) => void;
  onSuspendOrRevoke: (
    merchant: MerchantAccount,
    nextStatus: 'suspended' | 'revoked'
  ) => void;
  onReactivate: (merchant: MerchantAccount) => void;
  onApproveProduct: (product: Product) => Promise<void>;
  onRejectProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
}

type DatePreset = 'all' | 'today' | '7d' | '30d' | 'custom';
type ProductStatusFilter = 'all' | 'approved' | 'pending' | 'rejected';

function parseOrderDate(val: unknown): Date | null {
  if (!val) return null;
  if (typeof val === 'object' && val !== null) {
    const maybe = val as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') return maybe.toDate();
    if (typeof maybe.seconds === 'number') return new Date(maybe.seconds * 1000);
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function toInputDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const AdminMerchantDetailView: React.FC<AdminMerchantDetailViewProps> = ({
  merchant,
  allProducts,
  orders,
  reviews,
  commissionPercent,
  savingCommission,
  onSaveCommission,
  onBack,
  onEditCategories,
  onSuspendOrRevoke,
  onReactivate,
  onApproveProduct,
  onRejectProduct,
  onDeleteProduct,
}) => {
  const { getCategoryLabel, formatPrice, isRtl, lang } = useStore();
  const isAr = lang === 'ar';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  useHistoryOverlay(`admin-merchant-detail-${merchant.userId}`, true, onBack);

  const [productSearch, setProductSearch] = useState('');
  const [productStatusFilter, setProductStatusFilter] =
    useState<ProductStatusFilter>('all');

  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [commissionInput, setCommissionInput] = useState(
    String(commissionPercent ?? 10)
  );
  const [editingCommission, setEditingCommission] = useState(false);

  const applyDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
    } else if (preset === 'today') {
      const today = toInputDateStr(now);
      setDateFrom(today);
      setDateTo(today);
    } else if (preset === '7d') {
      const from = new Date(now);
      from.setDate(now.getDate() - 6);
      setDateFrom(toInputDateStr(from));
      setDateTo(toInputDateStr(now));
    } else if (preset === '30d') {
      const from = new Date(now);
      from.setDate(now.getDate() - 29);
      setDateFrom(toInputDateStr(from));
      setDateTo(toInputDateStr(now));
    }
  };

  // 1. Merchant Products
  const merchantProducts = useMemo(
    () => allProducts.filter((p) => p.merchantId === merchant.userId),
    [allProducts, merchant.userId]
  );

  const merchantProductIds = useMemo(
    () => new Set(merchantProducts.map((p) => p.id)),
    [merchantProducts]
  );

  const productCounts = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    for (const p of merchantProducts) {
      if (p.approvalStatus === 'rejected') rejected += 1;
      else if (p.approvalStatus === 'pending' || p.hasPendingEdit) pending += 1;
      if ((p.approvalStatus || 'approved') === 'approved') approved += 1;
    }
    return {
      total: merchantProducts.length,
      approved,
      pending,
      rejected,
    };
  }, [merchantProducts]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return merchantProducts.filter((p) => {
      if (productStatusFilter === 'approved') {
        if ((p.approvalStatus || 'approved') !== 'approved') return false;
      } else if (productStatusFilter === 'pending') {
        if (p.approvalStatus !== 'pending' && !p.hasPendingEdit) return false;
      } else if (productStatusFilter === 'rejected') {
        if (p.approvalStatus !== 'rejected') return false;
      }
      if (!q) return true;
      const catLabel = getCategoryLabel(p.categoryId || p.category).toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [getCategoryLabel, merchantProducts, productSearch, productStatusFilter]);

  // 2. Date-filtered Orders belonging strictly to this merchant's products
  const stats = useMemo(() => {
    const fromMs = dateFrom
      ? new Date(`${dateFrom}T00:00:00`).getTime()
      : null;
    const toMs = dateTo
      ? new Date(`${dateTo}T23:59:59.999`).getTime()
      : null;

    let deliveredOrdersCount = 0;
    let cancelledOrdersCount = 0;
    let totalDeliveredSales = 0;

    const topProductMap = new Map<
      string,
      {
        productId: string;
        name: string;
        image: string;
        qty: number;
        revenue: number;
        ordersCount: number;
      }
    >();

    for (const order of orders) {
      const mItems = (order.items || []).filter(
        (it) =>
          it.merchantId === merchant.userId ||
          (!it.merchantId && merchantProductIds.has(it.productId))
      );
      if (mItems.length === 0) continue;

      if (fromMs !== null || toMs !== null) {
        const d = parseOrderDate(order.createdAt);
        if (!d) continue;
        const ms = d.getTime();
        if (fromMs !== null && ms < fromMs) continue;
        if (toMs !== null && ms > toMs) continue;
      }

      if (order.status === 'Delivered') {
        deliveredOrdersCount += 1;
        const seenInOrder = new Set<string>();
        for (const it of mItems) {
          const lineTotal = (Number(it.price) || 0) * (Number(it.quantity) || 1);
          totalDeliveredSales += lineTotal;
          const prev = topProductMap.get(it.productId);
          const firstInOrder = !seenInOrder.has(it.productId);
          seenInOrder.add(it.productId);
          if (prev) {
            prev.qty += Number(it.quantity) || 1;
            prev.revenue += lineTotal;
            if (firstInOrder) prev.ordersCount += 1;
          } else {
            topProductMap.set(it.productId, {
              productId: it.productId,
              name: it.name,
              image: it.image,
              qty: Number(it.quantity) || 1,
              revenue: lineTotal,
              ordersCount: 1,
            });
          }
        }
      } else if (order.status === 'Cancelled') {
        cancelledOrdersCount += 1;
      }
    }

    const commissionRate = Math.min(100, Math.max(0, Number(commissionPercent) || 0));
    const adminCommission =
      Math.round(totalDeliveredSales * (commissionRate / 100) * 100) / 100;
    const merchantNetPayout =
      Math.round((totalDeliveredSales - adminCommission) * 100) / 100;

    const topProducts = Array.from(topProductMap.values())
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 5);

    const approvedMerchantReviews = reviews.filter(
      (r) =>
        r.status === 'approved' &&
        (r.merchantId === merchant.userId || merchantProductIds.has(r.productId))
    );
    const avgRating =
      approvedMerchantReviews.length > 0
        ? Math.round(
            (approvedMerchantReviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) /
              approvedMerchantReviews.length) *
              10
          ) / 10
        : null;

    return {
      deliveredOrdersCount,
      cancelledOrdersCount,
      totalDeliveredSales: Math.round(totalDeliveredSales * 100) / 100,
      adminCommission,
      merchantNetPayout,
      commissionRate,
      topProducts,
      avgRating,
      reviewsCount: approvedMerchantReviews.length,
    };
  }, [
    commissionPercent,
    dateFrom,
    dateTo,
    merchant.userId,
    merchantProductIds,
    orders,
    reviews,
  ]);

  const handleCommissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(commissionInput);
    const clamped = Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 10;
    setCommissionInput(String(clamped));
    await onSaveCommission(clamped);
    setEditingCommission(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs sm:text-sm font-bold text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{isAr ? 'العودة إلى قائمة التجار' : 'Back to Merchants'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEditCategories(merchant)}
            className="px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{isAr ? 'الأقسام المسموحة' : 'Categories'}</span>
          </button>

          {merchant.status === 'active' ? (
            <>
              <button
                type="button"
                onClick={() => onSuspendOrRevoke(merchant, 'suspended')}
                className="px-3.5 py-2 rounded-full bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إيقاف مؤقت' : 'Suspend'}
              </button>
              <button
                type="button"
                onClick={() => onSuspendOrRevoke(merchant, 'revoked')}
                className="px-3.5 py-2 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء الصلاحية' : 'Revoke'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onReactivate(merchant)}
              className="px-3.5 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة تفعيل' : 'Reactivate'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Merchant Identity Hero Card */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] flex items-center justify-center shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[var(--text-primary)]">
                  {merchant.storeName}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    merchant.status === 'active'
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : merchant.status === 'suspended'
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                  }`}
                >
                  {merchant.status === 'active'
                    ? isAr
                      ? 'نشط'
                      : 'Active'
                    : merchant.status === 'suspended'
                    ? isAr
                      ? 'موقوف مؤقتاً'
                      : 'Suspended'
                    : isAr
                    ? 'صلاحية ملغاة'
                    : 'Revoked'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {merchant.ownerName}
                {merchant.phone ? (
                  <>
                    {' · '}
                    <span dir="ltr">{merchant.phone}</span>
                  </>
                ) : null}
                {merchant.address ? ` · ${merchant.address}` : ''}
              </p>
              {merchant.bio && (
                <p className="text-xs text-[var(--text-secondary)] pt-1 max-w-2xl">{merchant.bio}</p>
              )}
            </div>
          </div>

          {/* Commission Quick Config */}
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-3 sm:p-3.5 min-w-[210px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[var(--text-secondary)] flex items-center gap-1">
                <Percent className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                <span>{isAr ? 'نسبة عمولة الموقع' : 'Platform Commission'}</span>
              </span>
              {!editingCommission && (
                <button
                  type="button"
                  onClick={() => {
                    setCommissionInput(String(commissionPercent ?? 10));
                    setEditingCommission(true);
                  }}
                  className="text-[11px] font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 cursor-pointer"
                >
                  {isAr ? 'تعديل' : 'Edit'}
                </button>
              )}
            </div>
            {editingCommission ? (
              <form
                onSubmit={(e) => void handleCommissionSubmit(e)}
                className="flex items-center gap-2 mt-2"
              >
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={commissionInput}
                  onChange={(e) => setCommissionInput(e.target.value)}
                  className="w-20 px-2.5 py-1.5 rounded-xl bg-[var(--bg-input)] text-[var(--text-primary)] text-xs font-bold tabular-nums border border-[var(--border-color)]"
                />
                <span className="text-xs font-bold text-[var(--text-primary)]">%</span>
                <button
                  type="submit"
                  disabled={savingCommission}
                  className="px-3 py-1.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingCommission ? '...' : isAr ? 'حفظ' : 'Save'}
                </button>
              </form>
            ) : (
              <p className="font-display font-extrabold text-xl text-[var(--text-primary)] tabular-nums mt-1">
                {stats.commissionRate}%
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {merchant.allowedCategoryIds.map((cid) => (
            <span
              key={cid}
              className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] text-[11px] font-semibold text-[var(--text-primary)]"
            >
              {getCategoryLabel(cid)}
            </span>
          ))}
        </div>
      </div>

      {/* Date Range Filter for Merchant Stats */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Calendar className="w-4 h-4 text-[var(--brand-primary)]" />
            <span>
              {isAr
                ? 'فلترة الإحصائيات والمبيعات بالتاريخ (الطلبات المسلمة فقط للمبيعات)'
                : 'Filter Statistics by Date (Sales from Delivered Orders Only)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', ar: 'الكل', en: 'All Time' },
                { id: 'today', ar: 'اليوم', en: 'Today' },
                { id: '7d', ar: 'آخر 7 أيام', en: 'Last 7 Days' },
                { id: '30d', ar: 'آخر 30 يوم', en: 'Last 30 Days' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyDatePreset(p.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  datePreset === p.id
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {isAr ? p.ar : p.en}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <span>{isAr ? 'من:' : 'From:'}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDatePreset('custom');
                setDateFrom(e.target.value);
              }}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <span>{isAr ? 'إلى:' : 'To:'}</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDatePreset('custom');
                setDateTo(e.target.value);
              }}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]"
            />
          </label>
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => applyDatePreset('all')}
              className="text-xs font-bold text-red-700 dark:text-red-400 hover:underline cursor-pointer"
            >
              {isAr ? 'مسح التاريخ' : 'Clear Dates'}
            </button>
          )}
        </div>
      </div>

      {/* Merchant KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-1">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">
              {isAr ? 'عدد المنتجات' : 'Products'}
            </span>
            <Package className="w-4 h-4 text-[var(--text-primary)]" />
          </div>
          <p className="font-display font-extrabold text-2xl text-[var(--text-primary)] tabular-nums">
            {productCounts.total}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {isAr
              ? `${productCounts.approved} مقبول · ${productCounts.pending} منتظر · ${productCounts.rejected} مرفوض`
              : `${productCounts.approved} approved · ${productCounts.pending} pending`}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-1">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">
              {isAr ? 'الطلبات المتوصلة' : 'Delivered Orders'}
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-display font-extrabold text-2xl text-emerald-700 dark:text-emerald-400 tabular-nums">
            {stats.deliveredOrdersCount}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {isAr ? 'حالة: تم التوصيل' : 'Status: Delivered'}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-1">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">
              {isAr ? 'الطلبات الملغية' : 'Cancelled Orders'}
            </span>
            <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="font-display font-extrabold text-2xl text-red-700 dark:text-red-400 tabular-nums">
            {stats.cancelledOrdersCount}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {isAr ? 'تتضمن منتجات التاجر' : 'Containing merchant items'}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-1">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">
              {isAr ? 'متوسط التقييم' : 'Avg Rating'}
            </span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          </div>
          <p className="font-display font-extrabold text-2xl text-[var(--text-primary)] tabular-nums">
            {stats.avgRating !== null ? stats.avgRating.toFixed(1) : '—'}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            {stats.reviewsCount > 0
              ? isAr
                ? `من ${stats.reviewsCount} تقييم معتمد`
                : `From ${stats.reviewsCount} approved reviews`
              : isAr
              ? 'لا توجد تقييمات معتمدة بعد'
              : 'No approved reviews yet'}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-1">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">
              {isAr ? 'إجمالي المبيعات' : 'Total Delivered Sales'}
            </span>
            <TrendingUp className="w-4 h-4 text-[var(--text-primary)]" />
          </div>
          <p className="font-display font-extrabold text-xl sm:text-2xl text-[var(--text-primary)] tabular-nums">
            {formatPrice(stats.totalDeliveredSales)}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {isAr ? 'من منتجات التاجر المسلمة فقط' : 'Merchant delivered items only'}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-1">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-semibold">
              {isAr
                ? `عمولتي (${stats.commissionRate}%)`
                : `Admin Commission (${stats.commissionRate}%)`}
            </span>
            <Percent className="w-4 h-4 text-[var(--brand-primary)]" />
          </div>
          <p className="font-display font-extrabold text-xl sm:text-2xl text-[var(--text-primary)] tabular-nums">
            {formatPrice(stats.adminCommission)}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {isAr ? 'حصة المنصة من المبيعات' : 'Platform share'}
          </p>
        </div>

        <div className="col-span-2 bg-[#111114] dark:bg-[var(--bg-elevated)] border border-transparent dark:border-[var(--border-color)] text-white rounded-3xl p-4 sm:p-5 shadow-xs dark:shadow-none space-y-1">
          <div className="flex items-center justify-between text-white/70">
            <span className="text-xs font-semibold">
              {isAr ? 'صافي مستحقات التاجر' : 'Merchant Net Payout'}
            </span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-display font-extrabold text-2xl sm:text-3xl text-white tabular-nums">
            {formatPrice(stats.merchantNetPayout)}
          </p>
          <p className="text-[11px] text-white/70">
            {isAr
              ? `إجمالي المبيعات (${formatPrice(stats.totalDeliveredSales)}) − العمولة (${formatPrice(stats.adminCommission)})`
              : `Sales (${formatPrice(stats.totalDeliveredSales)}) − Commission (${formatPrice(stats.adminCommission)})`}
          </p>
        </div>
      </div>

      {/* Top Ordered Products */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
            <Award className="w-5 h-5 text-[var(--brand-primary)]" />
            <span>{isAr ? 'أكثر منتجاته طلباً (تم التوصيل)' : 'Top Ordered Products (Delivered)'}</span>
          </h3>
        </div>

        {stats.topProducts.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg-secondary)] p-6 text-center text-xs sm:text-sm text-[var(--text-secondary)]">
            {isAr
              ? 'لا توجد طلبات مسلمة لمنتجات هذا التاجر في الفترة المحددة.'
              : 'No delivered orders for this merchant in the selected period.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.topProducts.map((tp, idx) => (
              <div
                key={tp.productId}
                className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-3 flex items-center gap-3"
              >
                <div className="relative w-14 h-14 rounded-xl bg-[var(--bg-card)] overflow-hidden shrink-0 border border-[var(--border-color)]">
                  <SneakerImage
                    src={tp.image}
                    alt={tp.name}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-1 start-1 w-5 h-5 rounded-full bg-[#111114] text-white text-[10px] font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-bold text-xs sm:text-sm text-[var(--text-primary)] truncate">
                    {tp.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] tabular-nums flex items-center gap-1.5">
                    <ShoppingBag className="w-3 h-3 text-[var(--brand-primary)]" />
                    <span>
                      {isAr
                        ? `${tp.qty} قطعة (${tp.ordersCount} طلب)`
                        : `${tp.qty} units (${tp.ordersCount} orders)`}
                    </span>
                  </p>
                  <p className="text-xs font-extrabold text-[var(--text-primary)] tabular-nums">
                    {formatPrice(tp.revenue)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Merchant Products Section: Filters + Search */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
              {isAr
                ? `منتجات ${merchant.storeName} (${merchantProducts.length})`
                : `${merchant.storeName} Products (${merchantProducts.length})`}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {isAr
                ? 'تصفية حسب حالة الموافقة أو البحث بالاسم والباركود والقسم.'
                : 'Filter by approval status or search by name, SKU, or category.'}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder={
                isAr ? 'ابحث في منتجات التاجر...' : 'Search merchant products...'
              }
              className="w-full h-10 ps-10 pe-4 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: 'all',
                label: isAr
                  ? `الكل (${productCounts.total})`
                  : `All (${productCounts.total})`,
              },
              {
                id: 'approved',
                label: isAr
                  ? `مقبول (${productCounts.approved})`
                  : `Approved (${productCounts.approved})`,
              },
              {
                id: 'pending',
                label: isAr
                  ? `منتظر (${productCounts.pending})`
                  : `Pending (${productCounts.pending})`,
              },
              {
                id: 'rejected',
                label: isAr
                  ? `مرفوض (${productCounts.rejected})`
                  : `Rejected (${productCounts.rejected})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setProductStatusFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                productStatusFilter === f.id
                  ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg-secondary)] p-8 text-center text-xs sm:text-sm text-[var(--text-secondary)]">
            {isAr
              ? 'لا توجد منتجات مطابقة للفلتر الحالي.'
              : 'No matching products for the selected filter.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredProducts.map((prod) => {
              const isPending = prod.approvalStatus === 'pending' || prod.hasPendingEdit;
              const isRejected = prod.approvalStatus === 'rejected';
              return (
                <div
                  key={prod.id}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3.5 flex items-center gap-3.5"
                >
                  <div className="w-20 h-16 rounded-xl bg-[var(--bg-card)] overflow-hidden shrink-0 border border-[var(--border-color)]">
                    <SneakerImage
                      src={prod.images?.[0] || ''}
                      alt={prod.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                        {prod.name}
                      </p>
                      {isRejected ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 text-[10px] font-bold">
                          {isAr ? 'مرفوض' : 'Rejected'}
                        </span>
                      ) : isPending ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          <span>
                            {prod.hasPendingEdit
                              ? isAr
                                ? 'تعديل منتظر'
                                : 'Edit Pending'
                              : isAr
                              ? 'منتظر'
                              : 'Pending'}
                          </span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          {isAr ? 'مقبول' : 'Approved'}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] truncate tabular-nums">
                      {getCategoryLabel(prod.categoryId || prod.category)} ·{' '}
                      {formatPrice(prod.price)} ·{' '}
                      {isAr ? 'المخزون:' : 'Stock:'} {prod.stock}
                    </p>

                    {prod.rejectionReason && isRejected && (
                      <p className="text-[11px] text-red-700 dark:text-red-400 truncate">
                        {isAr ? 'السبب:' : 'Reason:'} {prod.rejectionReason}
                      </p>
                    )}

                    <div className="flex items-center gap-2.5 pt-1 flex-wrap">
                      {isPending && (
                        <>
                          <button
                            type="button"
                            onClick={() => void onApproveProduct(prod)}
                            className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'موافقة' : 'Approve'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectProduct(prod)}
                            className="text-[11px] font-bold text-red-700 dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{isAr ? 'رفض' : 'Reject'}</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(prod)}
                        className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-red-500 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حذف' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
