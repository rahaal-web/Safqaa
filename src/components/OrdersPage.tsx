import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { OrderStatus } from '../types/store';
import { formatCartItemVariantParts } from '../utils/categoryFields';
import { SneakerImage } from './SneakerImage';

const TRACKING_STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Shipped', 'Delivered'];

export const OrdersPage: React.FC = () => {
  const {
    user,
    orders,
    ordersLoading,
    cancelOrder,
    formatPrice,
    navigate,
    goBack,
    t,
    isRtl,
  } = useStore();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <Package className="w-10 h-10 text-neutral-400 mx-auto" />
        <h1 className="font-display font-bold text-2xl text-[#111114]">
          {t.orders.signInTitle}
        </h1>
        <p className="text-sm text-neutral-500">{t.orders.signInDesc}</p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer"
        >
          {t.nav.signIn}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="hidden md:flex items-center">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{t.product.back}</span>
        </button>
      </div>

      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
          {t.orders.title}
        </h1>
        <p className="text-sm text-neutral-500 mt-0.5 tabular-nums">
          {orders.length} {t.orders.totalOrders}
        </p>
      </div>

      {ordersLoading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-3xl bg-[#F5F5F7] animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[#F5F5F7] rounded-3xl p-12 text-center space-y-4">
          <Package className="w-10 h-10 text-neutral-400 mx-auto" />
          <h2 className="font-display font-bold text-xl text-[#111114]">
            {t.orders.emptyTitle}
          </h2>
          <p className="text-sm text-neutral-500">{t.orders.emptyDesc}</p>
          <button
            type="button"
            onClick={() => navigate('collections')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
          >
            <span>{t.orders.browse}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const stepIdx = TRACKING_STEPS.indexOf(order.status);
            const isCancelled = order.status === 'Cancelled';
            const formatOrderAmt = (amt: number) =>
              order.currencySymbol ? `${order.currencySymbol} ${amt}` : formatPrice(amt);

            return (
              <article
                key={order.id}
                className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100 shadow-[0_6px_24px_rgba(0,0,0,0.04)] space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-sm text-[#111114]">
                        {order.orderNumber}
                      </span>
                      <span className="text-xs text-neutral-400">·</span>
                      <span className="text-xs text-neutral-500">{order.paymentSummary}</span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {t.orders.shipTo} {order.shippingAddress.street}
                      {order.shippingAddress.building ? `, ${order.shippingAddress.building}` : ''}
                      , {order.shippingAddress.city}
                    </p>
                  </div>

                  <StatusLabel status={order.status} />
                </div>

                {/* Shipment Stepper */}
                {!isCancelled && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {TRACKING_STEPS.map((step, idx) => {
                      const active = idx <= stepIdx;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              active ? 'bg-[#DF1B33]' : 'bg-neutral-200'
                            }`}
                          />
                          <span
                            className={`text-[11px] font-semibold block ${
                              active ? 'text-[#111114]' : 'text-neutral-400'
                            }`}
                          >
                            {t.statuses[step]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items */}
                <div className="divide-y divide-neutral-100">
                  {order.items.map((item, idx) => {
                    const variant = formatCartItemVariantParts(item, isRtl);
                    const meta = [
                      variant.showSize ? `${t.cart.size} ${variant.sizeText}` : '',
                      variant.showColor ? variant.colorName : '',
                      `${t.orders.qty} ${item.quantity}`,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <div key={`${item.productId}-${idx}`} className="py-3 flex items-center gap-3.5">
                        <div className="w-16 h-14 rounded-xl bg-[#F5F5F7] overflow-hidden shrink-0">
                          <SneakerImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-[#111114] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-neutral-500">{meta}</p>
                        </div>
                        <span className="font-bold text-sm text-[#111114] tabular-nums">
                          {formatOrderAmt(item.price * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                  <div>
                    <span className="text-xs text-neutral-500">{t.orders.orderTotal} </span>
                    <span className="font-display font-extrabold text-base text-[#DF1B33] tabular-nums">
                      {formatOrderAmt(order.total)}
                    </span>
                  </div>

                  {order.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => void cancelOrder(order.id)}
                      className="text-xs font-semibold text-neutral-500 hover:text-[#DF1B33] cursor-pointer"
                    >
                      {t.orders.cancelOrder}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const StatusLabel: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const { t } = useStore();
  const map: Record<OrderStatus, { cls: string; icon: React.ReactNode }> = {
    Pending: {
      cls: 'text-amber-700 bg-amber-50 border-amber-200',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    Confirmed: {
      cls: 'text-blue-700 bg-blue-50 border-blue-200',
      icon: <Package className="w-3.5 h-3.5" />,
    },
    Shipped: {
      cls: 'text-indigo-700 bg-indigo-50 border-indigo-200',
      icon: <Truck className="w-3.5 h-3.5" />,
    },
    Delivered: {
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
    Cancelled: {
      cls: 'text-[#DF1B33] bg-red-50 border-red-200',
      icon: <XCircle className="w-3.5 h-3.5" />,
    },
  };

  const entry = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold ${entry.cls}`}
    >
      {entry.icon}
      <span>{t.statuses[status] || status}</span>
    </span>
  );
};
