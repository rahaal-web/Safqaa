import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Package,
  Sparkles,
  Tag,
  TrendingDown,
  X,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../context/StoreContext';
import { NotificationCategoryFilter, StoreNotificationItem } from '../types/store';
import { SneakerImage } from './SneakerImage';

function matchesCategoryFilter(
  item: StoreNotificationItem,
  filter: NotificationCategoryFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'orders') return item.type === 'order_update';
  if (filter === 'promotions') return item.type === 'promotion';
  if (filter === 'price_drops') return item.type === 'price_drop';
  return true;
}

export const NotificationsDrawer: React.FC = () => {
  const {
    isRtl,
    t,
    navigate,
    formatPrice,
    notificationFeed,
    unreadNotificationsCount,
    notificationsDrawerOpen,
    setNotificationsDrawerOpen,
    notificationsEnabled,
    toggleNotificationsEnabled,
    markNotificationItemRead,
    markAllNotificationsRead,
    dismissNotificationItem,
  } = useStore();

  const [activeFilter, setActiveFilter] = useState<NotificationCategoryFilter>('all');

  const closeDrawer = () => setNotificationsDrawerOpen(false);
  useHistoryOverlay('notifications-drawer', notificationsDrawerOpen, closeDrawer);

  useEffect(() => {
    if (!notificationsDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotificationsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notificationsDrawerOpen, setNotificationsDrawerOpen]);

  const counts = useMemo(
    () => ({
      all: notificationFeed.length,
      orders: notificationFeed.filter((n) => n.type === 'order_update').length,
      promotions: notificationFeed.filter((n) => n.type === 'promotion').length,
      price_drops: notificationFeed.filter((n) => n.type === 'price_drop').length,
    }),
    [notificationFeed]
  );

  const filteredItems = useMemo(
    () => notificationFeed.filter((item) => matchesCategoryFilter(item, activeFilter)),
    [activeFilter, notificationFeed]
  );

  const formatRelativeTime = (createdAtMs: number): string => {
    const diffMs = Math.max(0, Date.now() - createdAtMs);
    const diffMins = Math.floor(diffMs / 60_000);
    if (diffMins < 1) return t.notifications.justNow;
    if (diffMins < 60) return `${diffMins}${t.notifications.minutesAgo}`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}${t.notifications.hoursAgo}`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}${t.notifications.daysAgo}`;
  };

  const handleItemAction = (item: StoreNotificationItem) => {
    if (!item.read) {
      void markNotificationItemRead(item);
    }
    setNotificationsDrawerOpen(false);

    if (item.type === 'order_update') {
      navigate('orders');
      return;
    }
    if (item.type === 'promotion' && item.relatedId) {
      navigate('offer', { offerId: item.relatedId });
      return;
    }
    if (item.type === 'price_drop' && item.relatedId) {
      navigate('product', { productId: item.relatedId, layoutOrigin: 'notifications' });
      return;
    }
    if (item.actionPage) {
      navigate(item.actionPage);
    }
  };

  const CtaChevron = isRtl ? ChevronLeft : ChevronRight;

  const tabs: Array<{ id: NotificationCategoryFilter; label: string; count: number }> = [
    { id: 'all', label: t.notifications.tabAll, count: counts.all },
    { id: 'orders', label: t.notifications.tabOrders, count: counts.orders },
    { id: 'promotions', label: t.notifications.tabPromotions, count: counts.promotions },
    { id: 'price_drops', label: t.notifications.tabPriceDrops, count: counts.price_drops },
  ];

  const emptyMessageMap: Record<NotificationCategoryFilter, string> = {
    all: t.notifications.emptyAll,
    orders: t.notifications.emptyOrders,
    promotions: t.notifications.emptyPromotions,
    price_drops: t.notifications.emptyPriceDrops,
  };

  return (
    <AnimatePresence>
      {notificationsDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t.notifications.title}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeDrawer}
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
          />

          {/* Slide-over panel */}
          <motion.aside
            initial={{ x: isRtl ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '-100%' : '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full max-w-[440px] h-full bg-white shadow-2xl flex flex-col border-s border-neutral-100"
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-4 border-b border-neutral-100 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--brand-ink)] flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display font-bold text-base text-[#111114] truncate">
                      {t.notifications.title}
                    </h2>
                    <p className="text-xs text-neutral-500 tabular-nums">
                      {unreadNotificationsCount > 0
                        ? `${unreadNotificationsCount} ${t.notifications.unreadLabel}`
                        : t.notifications.allCaughtUp}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleNotificationsEnabled()}
                    aria-label={
                      notificationsEnabled
                        ? t.notifications.alertsPaused
                        : t.notifications.enableAlerts
                    }
                    title={
                      notificationsEnabled
                        ? isRtl
                          ? 'إيقاف التنبيهات المنبثقة مؤقتاً'
                          : 'Pause popup alerts'
                        : t.notifications.enableAlerts
                    }
                    className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                      notificationsEnabled
                        ? 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                        : 'border-amber-300 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {notificationsEnabled ? (
                      <Bell className="w-4 h-4" />
                    ) : (
                      <BellOff className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={closeDrawer}
                    aria-label={t.notifications.dismiss}
                    className="w-10 h-10 rounded-full border border-neutral-200 text-neutral-700 hover:bg-neutral-100 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#F5F5F7] overflow-x-auto no-scrollbar">
                {tabs.map((tab) => {
                  const active = activeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFilter(tab.id)}
                      className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        active
                          ? 'bg-white text-[#111114] font-bold shadow-xs'
                          : 'text-neutral-600 font-medium hover:text-[#111114]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count > 0 && (
                        <span
                          className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full ${
                            active
                              ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                              : 'bg-neutral-200/80 text-neutral-700'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Mark all read bar */}
              {unreadNotificationsCount > 0 && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => void markAllNotificationsRead()}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111114] hover:opacity-75 transition-opacity cursor-pointer py-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>{t.notifications.markAllRead}</span>
                  </button>
                </div>
              )}

              {/* Paused banner */}
              {!notificationsEnabled && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900">
                  <span className="leading-snug">{t.notifications.alertsPaused}</span>
                  <button
                    type="button"
                    onClick={() => void toggleNotificationsEnabled()}
                    className="px-3 py-1.5 rounded-full bg-amber-900 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    {t.notifications.enableAlerts}
                  </button>
                </div>
              )}
            </div>

            {/* Feed Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#FAFAFB]">
              {filteredItems.length === 0 ? (
                <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-6 py-12 space-y-3">
                  <div className="w-14 h-14 rounded-3xl bg-white border border-neutral-200/80 flex items-center justify-center text-neutral-400 shadow-xs">
                    {activeFilter === 'orders' ? (
                      <Package className="w-6 h-6" />
                    ) : activeFilter === 'promotions' ? (
                      <Sparkles className="w-6 h-6" />
                    ) : activeFilter === 'price_drops' ? (
                      <TrendingDown className="w-6 h-6" />
                    ) : (
                      <Bell className="w-6 h-6" />
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-500 max-w-xs leading-relaxed">
                    {emptyMessageMap[activeFilter]}
                  </p>
                </div>
              ) : (
                filteredItems.map((item) => {
                  const title = isRtl ? item.titleAr : item.titleEn;
                  const message = isRtl ? item.messageAr : item.messageEn;

                  const typeMeta = (() => {
                    if (item.type === 'order_update') {
                      return {
                        label: t.notifications.orderBadge,
                        iconBg: 'bg-sky-50 text-sky-700 border-sky-200/70',
                        Icon: Package,
                        ctaLabel: t.notifications.viewOrder,
                      };
                    }
                    if (item.type === 'price_drop') {
                      return {
                        label: t.notifications.priceDropBadge,
                        iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
                        Icon: TrendingDown,
                        ctaLabel: t.notifications.viewItem,
                      };
                    }
                    if (item.type === 'promotion') {
                      return {
                        label: t.notifications.promoBadge,
                        iconBg: 'bg-amber-50 text-amber-800 border-amber-200/70',
                        Icon: Sparkles,
                        ctaLabel: t.notifications.viewOffer,
                      };
                    }
                    return {
                      label: isRtl ? 'تنبيه' : 'Update',
                      iconBg: 'bg-neutral-100 text-neutral-700 border-neutral-200',
                      Icon: Bell,
                      ctaLabel: '',
                    };
                  })();

                  const TypeIcon = typeMeta.Icon;

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleItemAction(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleItemAction(item);
                        }
                      }}
                      className={`group relative rounded-2xl p-3.5 border transition-all cursor-pointer flex items-start gap-3 ${
                        item.read
                          ? 'bg-white border-neutral-200/70 hover:border-neutral-300'
                          : 'bg-white border-[var(--brand-primary)]/60 shadow-[0_6px_18px_rgba(0,0,0,0.04)]'
                      }`}
                    >
                      {/* Thumbnail or Category Icon */}
                      {item.imageUrl ? (
                        <div className="relative w-12 h-12 rounded-xl bg-[#F5F5F7] overflow-hidden shrink-0 border border-neutral-100">
                          <SneakerImage
                            src={item.imageUrl}
                            alt={title}
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={`absolute bottom-0.5 end-0.5 w-5 h-5 rounded-md border flex items-center justify-center shadow-xs ${typeMeta.iconBg}`}
                          >
                            <TypeIcon className="w-3 h-3" />
                          </span>
                        </div>
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${typeMeta.iconBg}`}
                        >
                          <TypeIcon className="w-5 h-5" />
                        </div>
                      )}

                      {/* Body */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] font-bold text-neutral-500 truncate">
                              {typeMeta.label}
                            </span>
                            {item.badgeText && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[var(--brand-primary-soft)] text-[#111114] text-[10px] font-extrabold tabular-nums shrink-0">
                                {item.badgeText}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-medium text-neutral-400 tabular-nums">
                              {formatRelativeTime(item.createdAtMs)}
                            </span>
                            {!item.read && (
                              <span
                                className="w-2 h-2 rounded-full bg-[var(--brand-primary)] shrink-0"
                                aria-label="Unread"
                              />
                            )}
                          </div>
                        </div>

                        <p className="font-display font-bold text-xs sm:text-sm text-[#111114] leading-snug line-clamp-1">
                          {title}
                        </p>
                        <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                          {message}
                        </p>

                        {/* Price drop comparison or promo code + CTA */}
                        <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            {item.type === 'price_drop' &&
                              item.oldPrice !== undefined &&
                              item.newPrice !== undefined && (
                                <span className="inline-flex items-center gap-1.5 text-xs tabular-nums">
                                  <span className="text-neutral-400 line-through">
                                    {formatPrice(item.oldPrice)}
                                  </span>
                                  <span className="font-extrabold text-emerald-700">
                                    {formatPrice(item.newPrice)}
                                  </span>
                                </span>
                              )}

                            {item.type === 'promotion' && item.promoCode && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F5F7] border border-neutral-200 text-[10px] font-mono font-bold text-[#111114]">
                                <Tag className="w-2.5 h-2.5" />
                                {item.promoCode}
                              </span>
                            )}
                          </div>

                          {typeMeta.ctaLabel && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#111114] group-hover:underline">
                              <span>{typeMeta.ctaLabel}</span>
                              <CtaChevron className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Dismiss button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void dismissNotificationItem(item);
                        }}
                        aria-label={t.notifications.dismiss}
                        className="w-7 h-7 rounded-full text-neutral-400 hover:text-[#111114] hover:bg-neutral-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
