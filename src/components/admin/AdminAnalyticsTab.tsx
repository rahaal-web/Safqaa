import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { Category, Order, OrderStatus, Product } from '../../types/store';
import { StatusLabel } from '../OrdersPage';

type PeriodMode = 'all' | 'day' | 'month' | 'year' | 'range';
type DateBasis = 'createdAt' | 'updatedAt';
type BreakdownScope = 'delivered' | 'pending' | 'active';
type StatusFilter = 'ALL' | OrderStatus;

type DeleteActionState =
  | { kind: 'single'; orders: Order[]; label: string }
  | { kind: 'selected'; orders: Order[]; label: string }
  | { kind: 'cancelled'; orders: Order[]; label: string }
  | { kind: 'period_all'; orders: Order[]; label: string };

interface AdminAnalyticsTabProps {
  orders: Order[];
  allProducts: Product[];
  categories: Category[];
  isAr: boolean;
  canManageOrders: boolean;
  loading?: boolean;
  formatPrice: (amount: number) => string;
  getCategoryLabel: (categoryKey: string) => string;
  productMatchesCategory: (product: Product, categoryId: string) => boolean;
  onRefresh: () => void | Promise<void>;
  onOpenOrder: (orderId: string) => void;
  onUpdateOrderStatus: (order: Order, status: OrderStatus) => Promise<void>;
  onDeleteOrders: (orderIds: string[]) => Promise<void>;
  statusLabels: Record<OrderStatus, string>;
}

const UNDER_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'AwaitingConfirmation',
  'Pending',
  'Confirmed',
  'Shipped',
]);

const STATUS_SEQUENCE: OrderStatus[] = [
  'AwaitingConfirmation',
  'Pending',
  'Confirmed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

function parseOrderDate(raw: unknown): Date | null {
  if (!raw) return null;
  let date: Date | null = null;
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'toDate' in raw &&
    typeof (raw as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (raw as { toDate: () => Date }).toDate();
  } else if (typeof raw === 'object' && raw !== null && 'seconds' in raw) {
    date = new Date(Number((raw as { seconds: number }).seconds) * 1000);
  } else if (typeof raw === 'string' || typeof raw === 'number') {
    date = new Date(raw);
  }
  if (!date || Number.isNaN(date.getTime())) return null;
  return date;
}

function getOrderDateForBasis(order: Order, basis: DateBasis): Date | null {
  if (basis === 'updatedAt') {
    return parseOrderDate(order.updatedAt) || parseOrderDate(order.createdAt);
  }
  return parseOrderDate(order.createdAt) || parseOrderDate(order.updatedAt);
}

function toDayIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toMonthIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function shiftDayIso(dayIso: string, delta: number): string {
  const [y, m, d] = dayIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  return toDayIso(dt);
}

function shiftMonthIso(monthIso: string, delta: number): string {
  const [y, m] = monthIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return toMonthIso(dt);
}

function isSameDay(a: Date, dayIso: string): boolean {
  return toDayIso(a) === dayIso;
}

function isSameMonth(a: Date, monthIso: string): boolean {
  return toMonthIso(a) === monthIso;
}

function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function formatNum(value: number, isAr: boolean): string {
  return value.toLocaleString(isAr ? 'ar-EG' : 'en-US');
}

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({
  orders,
  allProducts,
  categories,
  isAr,
  canManageOrders,
  loading = false,
  formatPrice,
  getCategoryLabel,
  productMatchesCategory,
  onRefresh,
  onOpenOrder,
  onUpdateOrderStatus,
  onDeleteOrders,
  statusLabels,
}) => {
  const now = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toDayIso(now), [now]);
  const currentMonthIso = useMemo(() => toMonthIso(now), [now]);
  const currentYear = useMemo(() => now.getFullYear(), [now]);

  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [selectedDay, setSelectedDay] = useState<string>(todayIso);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthIso);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [rangeStart, setRangeStart] = useState<string>(shiftDayIso(todayIso, -29));
  const [rangeEnd, setRangeEnd] = useState<string>(todayIso);
  const [dateBasis, setDateBasis] = useState<DateBasis>('createdAt');
  const [breakdownScope, setBreakdownScope] = useState<BreakdownScope>('delivered');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(20);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [deleteModal, setDeleteModal] = useState<DeleteActionState | null>(null);
  const [confirmWipeChecked, setConfirmWipeChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear - 1]);
    orders.forEach((o) => {
      const d = getOrderDateForBasis(o, dateBasis);
      if (d) years.add(d.getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [currentYear, dateBasis, orders]);

  // Quick summary strip (always real: Today / This Month / All-Time)
  const quickSummaries = useMemo(() => {
    const buildSummary = (list: Order[]) => {
      let deliveredRevenue = 0;
      let deliveredCount = 0;
      let underOrderValue = 0;
      let underOrderCount = 0;
      let cancelledCount = 0;
      list.forEach((o) => {
        const total = Number(o.total) || 0;
        if (o.status === 'Delivered') {
          deliveredRevenue += total;
          deliveredCount += 1;
        } else if (UNDER_ORDER_STATUSES.has(o.status)) {
          underOrderValue += total;
          underOrderCount += 1;
        } else if (o.status === 'Cancelled') {
          cancelledCount += 1;
        }
      });
      return {
        deliveredRevenue,
        deliveredCount,
        underOrderValue,
        underOrderCount,
        cancelledCount,
        totalCount: list.length,
      };
    };

    const todayList = orders.filter((o) => {
      const d = getOrderDateForBasis(o, dateBasis);
      return d ? isSameDay(d, todayIso) : false;
    });
    const monthList = orders.filter((o) => {
      const d = getOrderDateForBasis(o, dateBasis);
      return d ? isSameMonth(d, currentMonthIso) : false;
    });

    return {
      today: buildSummary(todayList),
      month: buildSummary(monthList),
      all: buildSummary(orders),
    };
  }, [currentMonthIso, dateBasis, orders, todayIso]);

  // Orders inside the currently selected period
  const periodOrders = useMemo(() => {
    if (periodMode === 'all') return orders;

    return orders.filter((o) => {
      const d = getOrderDateForBasis(o, dateBasis);
      if (!d) return false;
      if (periodMode === 'day') {
        return isSameDay(d, selectedDay);
      }
      if (periodMode === 'month') {
        return isSameMonth(d, selectedMonth);
      }
      if (periodMode === 'year') {
        return d.getFullYear() === selectedYear;
      }
      // range
      const dayKey = toDayIso(d);
      const from = rangeStart <= rangeEnd ? rangeStart : rangeEnd;
      const to = rangeStart <= rangeEnd ? rangeEnd : rangeStart;
      return dayKey >= from && dayKey <= to;
    });
  }, [dateBasis, orders, periodMode, rangeEnd, rangeStart, selectedDay, selectedMonth, selectedYear]);

  // Keep selected checkboxes strictly limited to currently visible period orders
  const selectedInPeriod = useMemo(() => {
    const idSet = new Set(periodOrders.map((o) => o.id));
    return selectedOrderIds.filter((id) => idSet.has(id));
  }, [periodOrders, selectedOrderIds]);

  // Period label for headings, CSV, and confirmation modals
  const activePeriodLabel = useMemo(() => {
    const locale = isAr ? 'ar-EG' : 'en-US';
    if (periodMode === 'all') {
      return isAr ? 'كل الوقت (الإجمالي الكلي)' : 'All Time';
    }
    if (periodMode === 'day') {
      const [y, m, d] = selectedDay.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      return dt.toLocaleDateString(locale, {
        weekday: 'short',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    }
    if (periodMode === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, 1);
      return dt.toLocaleDateString(locale, { year: 'numeric', month: 'long' });
    }
    if (periodMode === 'year') {
      return isAr ? `سنة ${formatNum(selectedYear, true)}` : `Year ${selectedYear}`;
    }
    const from = rangeStart <= rangeEnd ? rangeStart : rangeEnd;
    const to = rangeStart <= rangeEnd ? rangeEnd : rangeStart;
    return isAr ? `من ${from} إلى ${to}` : `${from} to ${to}`;
  }, [isAr, periodMode, rangeEnd, rangeStart, selectedDay, selectedMonth, selectedYear]);

  // Core analytics metrics for selected period
  const metrics = useMemo(() => {
    const deliveredOrders = periodOrders.filter((o) => o.status === 'Delivered');
    const underOrders = periodOrders.filter((o) => UNDER_ORDER_STATUSES.has(o.status));
    const cancelledOrders = periodOrders.filter((o) => o.status === 'Cancelled');

    const deliveredRevenue = deliveredOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const deliveredSubtotal = deliveredOrders.reduce((s, o) => s + (Number(o.subtotal) || 0), 0);
    const deliveredShipping = deliveredOrders.reduce((s, o) => s + (Number(o.shippingFee) || 0), 0);
    const deliveredDiscount = deliveredOrders.reduce((s, o) => s + (Number(o.discount) || 0), 0);

    const underOrderValue = underOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const cancelledValue = cancelledOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);

    const avgDeliveredOrder =
      deliveredOrders.length > 0 ? Math.round(deliveredRevenue / deliveredOrders.length) : 0;

    const closedCount = deliveredOrders.length + cancelledOrders.length;
    const deliveryRate =
      closedCount > 0 ? Math.round((deliveredOrders.length / closedCount) * 100) : 0;

    const statusBuckets: Record<OrderStatus, { count: number; total: number }> = {
      AwaitingConfirmation: { count: 0, total: 0 },
      Pending: { count: 0, total: 0 },
      Confirmed: { count: 0, total: 0 },
      Shipped: { count: 0, total: 0 },
      Delivered: { count: 0, total: 0 },
      Cancelled: { count: 0, total: 0 },
    };

    periodOrders.forEach((o) => {
      if (statusBuckets[o.status]) {
        statusBuckets[o.status].count += 1;
        statusBuckets[o.status].total += Number(o.total) || 0;
      }
    });

    // Breakdown scope (category revenue + top products)
    const scopedOrders =
      breakdownScope === 'delivered'
        ? deliveredOrders
        : breakdownScope === 'pending'
        ? underOrders
        : [...deliveredOrders, ...underOrders];

    const productLookup = new Map<string, Product>();
    allProducts.forEach((p) => productLookup.set(p.id, p));

    const catMap: Record<string, { label: string; amount: number; units: number }> = {};
    categories.forEach((c) => {
      catMap[c.id] = { label: isAr ? c.nameAr : c.nameEn, amount: 0, units: 0 };
    });

    const prodMap: Record<
      string,
      { id: string; name: string; image: string; units: number; revenue: number; categoryLabel: string }
    > = {};

    scopedOrders.forEach((order) => {
      order.items.forEach((item) => {
        const lineRevenue = (Number(item.price) || 0) * (Number(item.quantity) || 0);
        const qty = Number(item.quantity) || 0;
        const prod = productLookup.get(item.productId);
        let catKey = '__other__';
        let catLabel = isAr ? 'أخرى / منتجات محذوفة' : 'Other / Deleted';
        if (prod) {
          const matchedCat = categories.find((c) => productMatchesCategory(prod, c.id));
          catKey = matchedCat ? matchedCat.id : prod.categoryId || prod.category || '__other__';
          catLabel = matchedCat ? (isAr ? matchedCat.nameAr : matchedCat.nameEn) : getCategoryLabel(catKey);
        }
        if (!catMap[catKey]) {
          catMap[catKey] = { label: catLabel, amount: 0, units: 0 };
        }
        catMap[catKey].amount += lineRevenue;
        catMap[catKey].units += qty;

        const pKey = item.productId || item.name;
        if (!prodMap[pKey]) {
          prodMap[pKey] = {
            id: item.productId,
            name: item.name || prod?.name || (isAr ? 'منتج' : 'Product'),
            image: item.image || prod?.images?.[0] || '',
            units: 0,
            revenue: 0,
            categoryLabel: catLabel,
          };
        }
        prodMap[pKey].units += qty;
        prodMap[pKey].revenue += lineRevenue;
      });
    });

    const categoryRows = Object.entries(catMap)
      .map(([id, data]) => ({ id, ...data }))
      .filter((r) => r.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    const maxCatSale = Math.max(1, ...categoryRows.map((r) => r.amount));

    const topProducts = Object.values(prodMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    const lowStock = allProducts.filter((p) => p.stock <= 5);

    return {
      deliveredOrders,
      underOrders,
      cancelledOrders,
      deliveredRevenue,
      deliveredSubtotal,
      deliveredShipping,
      deliveredDiscount,
      underOrderValue,
      cancelledValue,
      avgDeliveredOrder,
      deliveryRate,
      statusBuckets,
      categoryRows,
      maxCatSale,
      topProducts,
      lowStock,
      scopedOrderCount: scopedOrders.length,
    };
  }, [
    allProducts,
    breakdownScope,
    categories,
    getCategoryLabel,
    isAr,
    periodOrders,
    productMatchesCategory,
  ]);

  // Interactive bar chart series
  const chartData = useMemo(() => {
    interface BarPoint {
      key: string;
      label: string;
      delivered: number;
      underOrder: number;
      count: number;
      drillAction?: () => void;
    }

    const locale = isAr ? 'ar-EG' : 'en-US';
    const points: BarPoint[] = [];

    if (periodMode === 'year') {
      for (let m = 0; m < 12; m += 1) {
        const monthIso = `${selectedYear}-${String(m + 1).padStart(2, '0')}`;
        const dt = new Date(selectedYear, m, 1);
        points.push({
          key: monthIso,
          label: dt.toLocaleDateString(locale, { month: 'short' }),
          delivered: 0,
          underOrder: 0,
          count: 0,
          drillAction: () => {
            setSelectedMonth(monthIso);
            setPeriodMode('month');
          },
        });
      }
      periodOrders.forEach((o) => {
        const d = getOrderDateForBasis(o, dateBasis);
        if (!d) return;
        const idx = d.getMonth();
        const pt = points[idx];
        if (!pt) return;
        const total = Number(o.total) || 0;
        if (o.status === 'Delivered') pt.delivered += total;
        else if (UNDER_ORDER_STATUSES.has(o.status)) pt.underOrder += total;
        pt.count += 1;
      });
    } else if (periodMode === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const daysInMonth = new Date(y, m || 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day += 1) {
        const dayIso = `${selectedMonth}-${String(day).padStart(2, '0')}`;
        points.push({
          key: dayIso,
          label: formatNum(day, isAr),
          delivered: 0,
          underOrder: 0,
          count: 0,
          drillAction: () => {
            setSelectedDay(dayIso);
            setPeriodMode('day');
          },
        });
      }
      periodOrders.forEach((o) => {
        const d = getOrderDateForBasis(o, dateBasis);
        if (!d) return;
        const pt = points[d.getDate() - 1];
        if (!pt) return;
        const total = Number(o.total) || 0;
        if (o.status === 'Delivered') pt.delivered += total;
        else if (UNDER_ORDER_STATUSES.has(o.status)) pt.underOrder += total;
        pt.count += 1;
      });
    } else if (periodMode === 'day') {
      const slots = [
        { key: '0-6', label: isAr ? 'فجراً' : '0-6h' },
        { key: '6-12', label: isAr ? 'صباحاً' : '6-12h' },
        { key: '12-18', label: isAr ? 'مساءً' : '12-18h' },
        { key: '18-24', label: isAr ? 'ليلاً' : '18-24h' },
      ];
      slots.forEach((s) => {
        points.push({ ...s, delivered: 0, underOrder: 0, count: 0 });
      });
      periodOrders.forEach((o) => {
        const d = getOrderDateForBasis(o, dateBasis);
        if (!d) return;
        const slotIdx = Math.min(3, Math.floor(d.getHours() / 6));
        const pt = points[slotIdx];
        const total = Number(o.total) || 0;
        if (o.status === 'Delivered') pt.delivered += total;
        else if (UNDER_ORDER_STATUSES.has(o.status)) pt.underOrder += total;
        pt.count += 1;
      });
    } else {
      // 'all' or 'range': group by month
      const bucketMap = new Map<string, BarPoint>();
      periodOrders.forEach((o) => {
        const d = getOrderDateForBasis(o, dateBasis);
        if (!d) return;
        const monthIso = toMonthIso(d);
        if (!bucketMap.has(monthIso)) {
          const dt = new Date(d.getFullYear(), d.getMonth(), 1);
          bucketMap.set(monthIso, {
            key: monthIso,
            label: dt.toLocaleDateString(locale, { month: 'short', year: '2-digit' }),
            delivered: 0,
            underOrder: 0,
            count: 0,
            drillAction: () => {
              setSelectedMonth(monthIso);
              setPeriodMode('month');
            },
          });
        }
        const pt = bucketMap.get(monthIso)!;
        const total = Number(o.total) || 0;
        if (o.status === 'Delivered') pt.delivered += total;
        else if (UNDER_ORDER_STATUSES.has(o.status)) pt.underOrder += total;
        pt.count += 1;
      });
      const sorted = Array.from(bucketMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-12)
        .map(([, val]) => val);
      points.push(...sorted);
    }

    const maxVal = Math.max(
      1,
      ...points.map((p) => p.delivered + p.underOrder)
    );
    return { points, maxVal };
  }, [dateBasis, isAr, periodMode, periodOrders, selectedMonth, selectedYear]);

  // Filtered orders list inside Analytics
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      const num = (o.orderNumber || '').toLowerCase();
      const name = (o.customerName || '').toLowerCase();
      const phone = (o.customerPhone || o.shippingAddress?.phone || '').toLowerCase();
      return num.includes(q) || name.includes(q) || phone.includes(q);
    });
  }, [periodOrders, searchQuery, statusFilter]);

  const visibleOrders = useMemo(
    () => filteredOrders.slice(0, visibleLimit),
    [filteredOrders, visibleLimit]
  );

  const allVisibleSelected =
    visibleOrders.length > 0 && visibleOrders.every((o) => selectedInPeriod.includes(o.id));

  const toggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visSet = new Set(visibleOrders.map((o) => o.id));
      setSelectedOrderIds((prev) => prev.filter((id) => !visSet.has(id)));
    } else {
      const merged = new Set([...selectedInPeriod, ...visibleOrders.map((o) => o.id)]);
      setSelectedOrderIds(Array.from(merged));
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Order Number',
      'Date',
      'Status',
      'Customer',
      'Phone',
      'Items Count',
      'Subtotal',
      'Shipping',
      'Discount',
      'Total',
    ];
    const rows = filteredOrders.map((o) => {
      const d = getOrderDateForBasis(o, dateBasis);
      const itemQty = o.items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
      return [
        o.orderNumber,
        d ? d.toISOString() : '',
        statusLabels[o.status] || o.status,
        o.customerName,
        o.customerPhone || o.shippingAddress?.phone || '',
        itemQty,
        o.subtotal ?? 0,
        o.shippingFee ?? 0,
        o.discount ?? 0,
        o.total ?? 0,
      ]
        .map(csvEscape)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `safqah-analytics-${periodMode}-${todayIso}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const openDeleteModal = (state: DeleteActionState) => {
    if (state.orders.length === 0) return;
    setConfirmWipeChecked(false);
    setDeleteModal(state);
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal) return;
    if (deleteModal.kind === 'period_all' && !confirmWipeChecked) return;
    setDeleting(true);
    try {
      const ids = deleteModal.orders.map((o) => o.id);
      await onDeleteOrders(ids);
      setSelectedOrderIds((prev) => prev.filter((id) => !ids.includes(id)));
      setDeleteModal(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleInlineStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return;
    setUpdatingOrderId(order.id);
    try {
      await onUpdateOrderStatus(order, nextStatus);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const formatShortDate = (raw: unknown): string => {
    const d = parseOrderDate(raw);
    if (!d) return '';
    return d.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const deleteModalTotal = useMemo(() => {
    if (!deleteModal) return 0;
    return deleteModal.orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  }, [deleteModal]);

  const ArrowPrev = isAr ? ChevronRight : ChevronLeft;
  const ArrowNext = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-5 pb-24 sm:pb-6">
      {/* 1. Always-visible Quick Overview Strip: Today · This Month · All Time */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            setSelectedDay(todayIso);
            setPeriodMode('day');
          }}
          className={`text-start rounded-2xl p-3 sm:p-4 border transition-all cursor-pointer bg-[var(--bg-card)] ${
            periodMode === 'day' && selectedDay === todayIso
              ? 'border-[#FEB401] ring-2 ring-[#FEB401]/25'
              : 'border-[var(--border-color)] hover:border-[#FEB401]/60'
          }`}
        >
          <span className="text-[11px] font-bold text-[var(--text-secondary)] block truncate">
            {isAr ? 'اليوم' : 'Today'}
          </span>
          <p className="font-display font-extrabold text-sm sm:text-xl text-[var(--text-primary)] mt-1 tabular-nums truncate">
            {formatPrice(quickSummaries.today.deliveredRevenue)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-amber-600 dark:text-amber-400 font-semibold block mt-0.5 truncate tabular-nums">
            {isAr
              ? `تحت الطلب: ${formatNum(quickSummaries.today.underOrderCount, true)}`
              : `Pending: ${quickSummaries.today.underOrderCount}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedMonth(currentMonthIso);
            setPeriodMode('month');
          }}
          className={`text-start rounded-2xl p-3 sm:p-4 border transition-all cursor-pointer bg-[var(--bg-card)] ${
            periodMode === 'month' && selectedMonth === currentMonthIso
              ? 'border-[#FEB401] ring-2 ring-[#FEB401]/25'
              : 'border-[var(--border-color)] hover:border-[#FEB401]/60'
          }`}
        >
          <span className="text-[11px] font-bold text-[var(--text-secondary)] block truncate">
            {isAr ? 'هذا الشهر' : 'This Month'}
          </span>
          <p className="font-display font-extrabold text-sm sm:text-xl text-[var(--text-primary)] mt-1 tabular-nums truncate">
            {formatPrice(quickSummaries.month.deliveredRevenue)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-amber-600 dark:text-amber-400 font-semibold block mt-0.5 truncate tabular-nums">
            {isAr
              ? `تحت الطلب: ${formatNum(quickSummaries.month.underOrderCount, true)}`
              : `Pending: ${quickSummaries.month.underOrderCount}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPeriodMode('all')}
          className={`text-start rounded-2xl p-3 sm:p-4 border transition-all cursor-pointer bg-[var(--bg-card)] ${
            periodMode === 'all'
              ? 'border-[#FEB401] ring-2 ring-[#FEB401]/25'
              : 'border-[var(--border-color)] hover:border-[#FEB401]/60'
          }`}
        >
          <span className="text-[11px] font-bold text-[var(--text-secondary)] block truncate">
            {isAr ? 'الإجمالي الكلي' : 'All Time'}
          </span>
          <p className="font-display font-extrabold text-sm sm:text-xl text-[var(--text-primary)] mt-1 tabular-nums truncate">
            {formatPrice(quickSummaries.all.deliveredRevenue)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-amber-600 dark:text-amber-400 font-semibold block mt-0.5 truncate tabular-nums">
            {isAr
              ? `تحت الطلب: ${formatNum(quickSummaries.all.underOrderCount, true)}`
              : `Pending: ${quickSummaries.all.underOrderCount}`}
          </span>
        </button>
      </div>

      {/* 2. Period Filter & Full Control Bar */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-[#FEB401] shrink-0" />
            <h2 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)] truncate">
              {activePeriodLabel}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredOrders.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Period Mode Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              { id: 'all', label: isAr ? 'الإجمالي' : 'All' },
              { id: 'day', label: isAr ? 'يوم' : 'Day' },
              { id: 'month', label: isAr ? 'شهر' : 'Month' },
              { id: 'year', label: isAr ? 'سنة' : 'Year' },
              { id: 'range', label: isAr ? 'فترة مخصصة' : 'Custom' },
            ] as const
          ).map((item) => {
            const active = periodMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPeriodMode(item.id);
                  setVisibleLimit(20);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FEB401] text-[#121211] shadow-xs'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Specific Date / Month / Year / Range Picker */}
        {periodMode !== 'all' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {periodMode === 'day' && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedDay((d) => shiftDayIso(d, -1))}
                  aria-label={isAr ? 'اليوم السابق' : 'Previous day'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowPrev className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={selectedDay}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDay(e.target.value);
                  }}
                  className="h-9 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[#FEB401]"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDay((d) => shiftDayIso(d, 1))}
                  aria-label={isAr ? 'اليوم التالي' : 'Next day'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowNext className="w-4 h-4" />
                </button>
                {selectedDay !== todayIso && (
                  <button
                    type="button"
                    onClick={() => setSelectedDay(todayIso)}
                    className="h-9 px-3 rounded-full bg-[#FEB401]/15 text-[#121211] dark:text-[#FEB401] text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'اليوم' : 'Today'}
                  </button>
                )}
              </>
            )}

            {periodMode === 'month' && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonthIso(m, -1))}
                  aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowPrev className="w-4 h-4" />
                </button>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  className="h-9 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[#FEB401]"
                />
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonthIso(m, 1))}
                  aria-label={isAr ? 'الشهر التالي' : 'Next month'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowNext className="w-4 h-4" />
                </button>
                {selectedMonth !== currentMonthIso && (
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(currentMonthIso)}
                    className="h-9 px-3 rounded-full bg-[#FEB401]/15 text-[#121211] dark:text-[#FEB401] text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'الشهر الحالي' : 'This Month'}
                  </button>
                )}
              </>
            )}

            {periodMode === 'year' && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y - 1)}
                  aria-label={isAr ? 'السنة السابقة' : 'Previous year'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowPrev className="w-4 h-4" />
                </button>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="h-9 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[#FEB401]"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {isAr ? formatNum(yr, true) : yr}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y + 1)}
                  aria-label={isAr ? 'السنة التالية' : 'Next year'}
                  className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowNext className="w-4 h-4" />
                </button>
                {selectedYear !== currentYear && (
                  <button
                    type="button"
                    onClick={() => setSelectedYear(currentYear)}
                    className="h-9 px-3 rounded-full bg-[#FEB401]/15 text-[#121211] dark:text-[#FEB401] text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'هذه السنة' : 'This Year'}
                  </button>
                )}
              </>
            )}

            {periodMode === 'range' && (
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-semibold">
                  <span>{isAr ? 'من' : 'From'}</span>
                  <input
                    type="date"
                    value={rangeStart}
                    onChange={(e) => {
                      if (e.target.value) setRangeStart(e.target.value);
                    }}
                    className="h-9 px-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[#FEB401]"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-semibold">
                  <span>{isAr ? 'إلى' : 'To'}</span>
                  <input
                    type="date"
                    value={rangeEnd}
                    onChange={(e) => {
                      if (e.target.value) setRangeEnd(e.target.value);
                    }}
                    className="h-9 px-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[#FEB401]"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {/* Date basis & bulk delete actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]">
          <div className="inline-flex items-center rounded-full bg-[var(--bg-secondary)] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setDateBasis('createdAt')}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                dateBasis === 'createdAt'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {isAr ? 'حسب تاريخ الطلب' : 'By Order Date'}
            </button>
            <button
              type="button"
              onClick={() => setDateBasis('updatedAt')}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                dateBasis === 'updatedAt'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {isAr ? 'حسب تاريخ التوصيل/التحديث' : 'By Delivery/Update'}
            </button>
          </div>

          {canManageOrders && (
            <div className="flex flex-wrap items-center gap-1.5">
              {metrics.cancelledOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    openDeleteModal({
                      kind: 'cancelled',
                      orders: metrics.cancelledOrders,
                      label: isAr
                        ? `حذف الطلبات الملغاة (${activePeriodLabel})`
                        : `Delete cancelled orders (${activePeriodLabel})`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 text-[11px] font-bold cursor-pointer hover:bg-red-100 dark:hover:bg-red-500/20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? `حذف الملغاة (${formatNum(metrics.cancelledOrders.length, true)})`
                      : `Clear Cancelled (${metrics.cancelledOrders.length})`}
                  </span>
                </button>
              )}

              {periodOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    openDeleteModal({
                      kind: 'period_all',
                      orders: periodOrders,
                      label: isAr
                        ? `تصفير كل طلبات ${activePeriodLabel}`
                        : `Delete all orders in ${activePeriodLabel}`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-red-300 dark:border-red-500/40 bg-red-600 text-white text-[11px] font-bold cursor-pointer hover:bg-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? `حذف الكل (${formatNum(periodOrders.length, true)})`
                      : `Delete All (${periodOrders.length})`}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {orders.length >= 1000 && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 rounded-xl px-3 py-2 font-medium">
            {isAr
              ? 'يتم عرض أحدث ١٠٠٠ طلب من قاعدة البيانات لضمان سرعة التحميل.'
              : 'Showing the latest 1,000 orders from Firestore for fast loading.'}
          </p>
        )}
      </div>

      {/* 3. Primary Real KPIs (Delivered Revenue vs Under Order vs Avg vs Cancelled) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-emerald-200/80 dark:border-emerald-500/25 shadow-xs dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {isAr ? 'إجمالي المبيعات' : 'Delivered Sales'}
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="font-display font-extrabold text-xl sm:text-3xl text-emerald-700 dark:text-emerald-400 mt-2 tabular-nums">
            {formatPrice(metrics.deliveredRevenue)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            {isAr
              ? `بعد التوصيل فقط · ${formatNum(metrics.deliveredOrders.length, true)} طلب`
              : `Delivered only · ${metrics.deliveredOrders.length} orders`}
          </span>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[#FEB401]/50 shadow-xs dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {isAr ? 'تحت الطلب' : 'Under Order'}
            </span>
            <Clock className="w-4 h-4 text-[#FEB401] shrink-0" />
          </div>
          <p className="font-display font-extrabold text-xl sm:text-3xl text-[var(--text-primary)] mt-2 tabular-nums">
            {formatPrice(metrics.underOrderValue)}
          </p>
          <span className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold mt-1 tabular-nums">
            {isAr
              ? `${formatNum(metrics.underOrders.length, true)} طلب قيد التنفيذ/الشحن`
              : `${metrics.underOrders.length} in progress / shipping`}
          </span>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {isAr ? 'متوسط الطلب' : 'Avg. Delivered'}
            </span>
            <TrendingUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          </div>
          <p className="font-display font-extrabold text-xl sm:text-3xl text-[var(--text-primary)] mt-2 tabular-nums">
            {metrics.deliveredOrders.length > 0 ? formatPrice(metrics.avgDeliveredOrder) : '—'}
          </p>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            {isAr
              ? `نسبة التوصيل: ${formatNum(metrics.deliveryRate, true)}%`
              : `Delivery rate: ${metrics.deliveryRate}%`}
          </span>
        </div>

        <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {isAr ? 'الملغاة' : 'Cancelled'}
            </span>
            <XCircle className="w-4 h-4 text-red-500 shrink-0" />
          </div>
          <p className="font-display font-extrabold text-xl sm:text-3xl text-red-600 dark:text-red-400 mt-2 tabular-nums">
            {formatPrice(metrics.cancelledValue)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            {isAr
              ? `${formatNum(metrics.cancelledOrders.length, true)} طلب ملغي`
              : `${metrics.cancelledOrders.length} cancelled orders`}
          </span>
        </div>
      </div>

      {/* Compact financial breakdown row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-[var(--bg-card)] rounded-2xl px-4 py-3 border border-[var(--border-color)]">
          <span className="text-[11px] text-[var(--text-muted)] block">
            {isAr ? 'صافي المنتجات المُسلَّمة' : 'Delivered Subtotal'}
          </span>
          <span className="font-bold text-sm text-[var(--text-primary)] tabular-nums mt-0.5 block">
            {formatPrice(metrics.deliveredSubtotal)}
          </span>
        </div>
        <div className="bg-[var(--bg-card)] rounded-2xl px-4 py-3 border border-[var(--border-color)]">
          <span className="text-[11px] text-[var(--text-muted)] block">
            {isAr ? 'الشحن المُحصّل' : 'Shipping Collected'}
          </span>
          <span className="font-bold text-sm text-[var(--text-primary)] tabular-nums mt-0.5 block">
            {formatPrice(metrics.deliveredShipping)}
          </span>
        </div>
        <div className="bg-[var(--bg-card)] rounded-2xl px-4 py-3 border border-[var(--border-color)]">
          <span className="text-[11px] text-[var(--text-muted)] block">
            {isAr ? 'إجمالي الخصومات' : 'Discounts Given'}
          </span>
          <span className="font-bold text-sm text-[var(--text-primary)] tabular-nums mt-0.5 block">
            {formatPrice(metrics.deliveredDiscount)}
          </span>
        </div>
        <div className="bg-[var(--bg-card)] rounded-2xl px-4 py-3 border border-[var(--border-color)]">
          <span className="text-[11px] text-[var(--text-muted)] block">
            {isAr ? 'انخفاض المخزون (≤ 5)' : 'Low Stock (≤ 5)'}
          </span>
          <span
            className={`font-bold text-sm tabular-nums mt-0.5 block ${
              metrics.lowStock.length > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {formatNum(metrics.lowStock.length, isAr)} {isAr ? 'منتج' : 'items'}
          </span>
        </div>
      </div>

      {/* 4. Interactive Period Chart */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#FEB401]" />
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              {periodMode === 'year'
                ? isAr
                  ? 'المبيعات الشهرية (اضغط على أي شهر للتفاصيل)'
                  : 'Monthly Breakdown (tap a month)'
                : periodMode === 'month'
                ? isAr
                  ? 'المبيعات اليومية (اضغط على أي يوم للتفاصيل)'
                  : 'Daily Breakdown (tap a day)'
                : periodMode === 'day'
                ? isAr
                  ? 'توزيع طلبات اليوم على مدار الوقت'
                  : 'Intraday Breakdown'
                : isAr
                ? 'تطور المبيعات عبر الشهور'
                : 'Revenue Over Time'}
            </h3>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FEB401] inline-block" />
              {isAr ? 'تم التوصيل' : 'Delivered'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-neutral-300 dark:bg-white/25 inline-block" />
              {isAr ? 'تحت الطلب' : 'Under Order'}
            </span>
          </div>
        </div>

        {chartData.points.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            {isAr ? 'لا توجد طلبات في هذه الفترة.' : 'No orders in this period.'}
          </div>
        ) : (
          <div className="overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div
              className={`flex items-end gap-1.5 sm:gap-2 h-44 pt-4 ${
                periodMode === 'month' ? 'min-w-[620px]' : 'min-w-[280px]'
              }`}
            >
              {chartData.points.map((pt) => {
                const total = pt.delivered + pt.underOrder;
                const deliveredPct = total > 0 ? Math.round((pt.delivered / chartData.maxVal) * 100) : 0;
                const underPct = total > 0 ? Math.round((pt.underOrder / chartData.maxVal) * 100) : 0;
                const hasData = total > 0;
                const title = `${pt.label} — ${isAr ? 'مُسلَّم' : 'Delivered'}: ${formatPrice(
                  pt.delivered
                )} | ${isAr ? 'تحت الطلب' : 'Under order'}: ${formatPrice(pt.underOrder)}`;

                return (
                  <button
                    key={pt.key}
                    type="button"
                    title={title}
                    onClick={pt.drillAction}
                    disabled={!pt.drillAction}
                    className={`flex-1 flex flex-col items-center justify-end h-full group ${
                      pt.drillAction ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="w-full max-w-[34px] flex-1 flex flex-col justify-end items-stretch rounded-t-lg overflow-hidden bg-[var(--bg-secondary)]/50">
                      {underPct > 0 && (
                        <div
                          className="w-full bg-neutral-300 dark:bg-white/25 transition-all duration-300"
                          style={{ height: `${Math.max(4, underPct)}%` }}
                        />
                      )}
                      {deliveredPct > 0 && (
                        <div
                          className="w-full bg-[#FEB401] group-hover:bg-[#E5A100] transition-all duration-300"
                          style={{ height: `${Math.max(4, deliveredPct)}%` }}
                        />
                      )}
                      {!hasData && <div className="w-full h-[2px] bg-[var(--border-color)]" />}
                    </div>
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] group-hover:text-[var(--text-primary)] mt-1.5 whitespace-nowrap">
                      {pt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 5. Status Breakdown Interactive Filter Chips */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)]">
            {isAr ? 'تفصيل حالات الطلبات' : 'Order Status Breakdown'}
          </h3>
          {statusFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className="text-xs font-bold text-[#FEB401] hover:underline cursor-pointer"
            >
              {isAr ? 'عرض الكل' : 'Show All'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {STATUS_SEQUENCE.map((status) => {
            const bucket = metrics.statusBuckets[status];
            const isSelected = statusFilter === status;
            const icon =
              status === 'Delivered' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : status === 'Shipped' ? (
                <Truck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              ) : status === 'Cancelled' ? (
                <XCircle className="w-3.5 h-3.5 text-red-500" />
              ) : (
                <Package className="w-3.5 h-3.5 text-[#FEB401]" />
              );

            return (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(isSelected ? 'ALL' : status);
                  setVisibleLimit(20);
                }}
                className={`text-start rounded-2xl p-3 border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#FEB401] bg-[#FEB401]/10'
                    : 'border-[var(--border-color)] bg-[var(--bg-secondary)]/50 hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  {icon}
                  <span className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">
                    {formatNum(bucket.count, isAr)}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[var(--text-primary)] block truncate mt-1">
                  {statusLabels[status]}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] block truncate tabular-nums">
                  {formatPrice(bucket.total)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Category Revenue & Top Products (with scope toggle) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
            {isAr ? 'تحليل الأقسام والمنتجات' : 'Categories & Top Products'}
          </h3>
          <div className="inline-flex items-center rounded-full bg-[var(--bg-secondary)] p-0.5 text-[11px] font-bold">
            {(
              [
                { id: 'delivered', label: isAr ? 'المُسلَّمة' : 'Delivered' },
                { id: 'pending', label: isAr ? 'تحت الطلب' : 'Under Order' },
                { id: 'active', label: isAr ? 'الكل' : 'All Active' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBreakdownScope(opt.id)}
                className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                  breakdownScope === opt.id
                    ? 'bg-[#FEB401] text-[#121211]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display font-bold text-base text-[var(--text-primary)]">
                {isAr ? 'المبيعات حسب القسم' : 'Revenue by Category'}
              </h4>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {formatNum(metrics.scopedOrderCount, isAr)} {isAr ? 'طلب' : 'orders'}
              </span>
            </div>

            {metrics.categoryRows.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                {isAr ? 'لا توجد مبيعات في هذا التصنيف.' : 'No sales for this filter.'}
              </p>
            ) : (
              <div className="space-y-3.5">
                {metrics.categoryRows.map((row) => {
                  const widthPct = Math.max(4, Math.round((row.amount / metrics.maxCatSale) * 100));
                  return (
                    <div key={row.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-[var(--text-primary)] truncate">
                          {row.label}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-[var(--text-primary)] shrink-0">
                          {formatPrice(row.amount)}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#FEB401] transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
            <h4 className="font-display font-bold text-base text-[var(--text-primary)]">
              {isAr ? 'الأكثر مبيعاً في الفترة' : 'Top Products in Period'}
            </h4>

            {metrics.topProducts.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                {isAr ? 'لا توجد منتجات مباعة في هذه الفترة.' : 'No products sold in this period.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-color)]">
                {metrics.topProducts.map((tp, idx) => (
                  <div key={`${tp.id}-${idx}`} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[var(--bg-secondary)] text-[11px] font-extrabold text-[var(--text-primary)] flex items-center justify-center shrink-0 tabular-nums">
                        {formatNum(idx + 1, isAr)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {tp.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                          {tp.categoryLabel} · {formatNum(tp.units, isAr)}{' '}
                          {isAr ? 'قطعة' : 'units'}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-sm tabular-nums text-[var(--text-primary)] shrink-0">
                      {formatPrice(tp.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 7. Orders Management & Delete Control inside Analytics */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-4 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#FEB401]" />
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              {isAr
                ? `سجل الطلبات (${formatNum(filteredOrders.length, true)})`
                : `Orders in Period (${filteredOrders.length})`}
            </h3>
          </div>

          {canManageOrders && selectedInPeriod.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const chosen = periodOrders.filter((o) => selectedInPeriod.includes(o.id));
                openDeleteModal({
                  kind: 'selected',
                  orders: chosen,
                  label: isAr
                    ? `حذف الطلبات المحددة (${formatNum(chosen.length, true)})`
                    : `Delete selected orders (${chosen.length})`,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer shadow-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `حذف المحدد (${formatNum(selectedInPeriod.length, true)})`
                  : `Delete Selected (${selectedInPeriod.length})`}
              </span>
            </button>
          )}
        </div>

        {/* Search & Select All */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(20);
              }}
              placeholder={
                isAr ? 'ابحث برقم الطلب، اسم العميل، أو الهاتف...' : 'Search by order #, customer, phone...'
              }
              className="w-full h-10 ps-10 pe-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#FEB401]"
            />
          </div>

          {canManageOrders && visibleOrders.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAllVisible}
              className="h-10 px-3.5 rounded-xl bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border ${
                  allVisibleSelected
                    ? 'bg-[#FEB401] border-[#FEB401] text-[#121211]'
                    : 'border-[var(--text-muted)]'
                }`}
              >
                {allVisibleSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </span>
              <span>{allVisibleSelected ? (isAr ? 'إلغاء التحديد' : 'Unselect All') : isAr ? 'تحديد الكل' : 'Select All'}</span>
            </button>
          )}
        </div>

        {/* Orders List */}
        {visibleOrders.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            {isAr ? 'لا توجد طلبات مطابقة للفلتر الحالي.' : 'No orders match the current filter.'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-color)]">
            {visibleOrders.map((ord) => {
              const isSelected = selectedInPeriod.includes(ord.id);
              const isUpdating = updatingOrderId === ord.id;
              return (
                <div
                  key={ord.id}
                  className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isSelected ? 'bg-[#FEB401]/8 -mx-2 px-2 rounded-2xl' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {canManageOrders && (
                      <button
                        type="button"
                        onClick={() => toggleSelectOrder(ord.id)}
                        aria-label={isAr ? `تحديد الطلب ${ord.orderNumber}` : `Select order ${ord.orderNumber}`}
                        className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#FEB401] border-[#FEB401] text-[#121211]'
                            : 'border-[var(--text-muted)] bg-[var(--bg-card)]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                    )}

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-xs text-[var(--text-primary)]">
                          {ord.orderNumber}
                        </span>
                        <StatusLabel status={ord.status} />
                      </div>
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {ord.customerName}
                        {ord.customerPhone ? ` · ${ord.customerPhone}` : ''}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatShortDate(getOrderDateForBasis(ord, dateBasis))} ·{' '}
                        {formatNum(
                          ord.items.reduce((s, it) => s + (Number(it.quantity) || 0), 0),
                          isAr
                        )}{' '}
                        {isAr ? 'قطعة' : 'items'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                    <span className="font-display font-extrabold text-sm text-[var(--text-primary)] tabular-nums">
                      {formatPrice(ord.total)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {canManageOrders && (
                        <select
                          value={ord.status}
                          disabled={isUpdating}
                          onChange={(e) =>
                            void handleInlineStatusChange(ord, e.target.value as OrderStatus)
                          }
                          aria-label={isAr ? 'تغيير حالة الطلب' : 'Change order status'}
                          className="h-8 px-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-bold text-[var(--text-primary)] focus:outline-none focus:border-[#FEB401] cursor-pointer disabled:opacity-50"
                        >
                          {STATUS_SEQUENCE.map((st) => (
                            <option key={st} value={st}>
                              {statusLabels[st]}
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenOrder(ord.id)}
                        aria-label={isAr ? 'عرض تفاصيل الطلب' : 'View order details'}
                        className="w-8 h-8 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {canManageOrders && (
                        <button
                          type="button"
                          onClick={() =>
                            openDeleteModal({
                              kind: 'single',
                              orders: [ord],
                              label: isAr
                                ? `حذف الطلب ${ord.orderNumber}`
                                : `Delete order ${ord.orderNumber}`,
                            })
                          }
                          aria-label={isAr ? `حذف الطلب ${ord.orderNumber}` : `Delete order ${ord.orderNumber}`}
                          className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filteredOrders.length > visibleOrders.length && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 25)}
              className="px-5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
            >
              {isAr
                ? `عرض المزيد (${formatNum(filteredOrders.length - visibleOrders.length, true)})`
                : `Show More (${filteredOrders.length - visibleOrders.length})`}
            </button>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Deleting Orders */}
      <AnimatePresence>
        {deleteModal && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
            onClick={() => {
              if (!deleting) setDeleteModal(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base text-[var(--text-primary)]">
                      {deleteModal.label}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {isAr ? 'هذا الإجراء نهائي ولا يمكن التراجع عنه.' : 'This action is permanent and cannot be undone.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteModal(null)}
                  className="w-8 h-8 rounded-full hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/25 p-3.5 text-xs space-y-1">
                <p className="font-bold text-red-800 dark:text-red-200 tabular-nums">
                  {isAr
                    ? `عدد الطلبات التي سيتم حذفها: ${formatNum(deleteModal.orders.length, true)}`
                    : `Orders to delete: ${deleteModal.orders.length}`}
                </p>
                <p className="font-semibold text-red-700 dark:text-red-300 tabular-nums">
                  {isAr
                    ? `إجمالي قيمتها: ${formatPrice(deleteModalTotal)}`
                    : `Total value: ${formatPrice(deleteModalTotal)}`}
                </p>
              </div>

              {deleteModal.kind === 'period_all' && (
                <label className="flex items-start gap-2.5 text-xs text-[var(--text-primary)] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmWipeChecked}
                    onChange={(e) => setConfirmWipeChecked(e.target.checked)}
                    className="mt-0.5 accent-red-600 w-4 h-4 shrink-0"
                  />
                  <span>
                    {isAr
                      ? 'أؤكد أنني أريد حذف جميع الطلبات في هذه الفترة نهائياً من قاعدة البيانات والإحصائيات.'
                      : 'I confirm I want to permanently delete all orders in this period from Firestore.'}
                  </span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteModal(null)}
                  className="px-4 py-2.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={
                    deleting || (deleteModal.kind === 'period_all' && !confirmWipeChecked)
                  }
                  onClick={() => void handleConfirmDelete()}
                  className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {deleting
                      ? isAr
                        ? 'جاري الحذف...'
                        : 'Deleting...'
                      : isAr
                      ? 'تأكيد الحذف النهائي'
                      : 'Confirm Delete'}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
