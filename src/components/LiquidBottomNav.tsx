import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeftRight, Home, List, ShoppingBag, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppPage } from '../types/store';

interface SideNavTab {
  id: 'home' | 'orders' | 'cart' | 'profile';
  page: AppPage;
  labelEn: string;
  labelAr: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  matchPages: AppPage[];
}

const LEFT_TABS: SideNavTab[] = [
  {
    id: 'home',
    page: 'home',
    labelEn: 'Home',
    labelAr: 'الرئيسية',
    icon: Home,
    matchPages: ['home', 'offer', 'wishlist', 'location'],
  },
  {
    id: 'orders',
    page: 'orders',
    labelEn: 'Orders',
    labelAr: 'طلباتي',
    icon: List,
    matchPages: ['orders'],
  },
];

const RIGHT_TABS: SideNavTab[] = [
  {
    id: 'cart',
    page: 'cart',
    labelEn: 'Cart',
    labelAr: 'السلة',
    icon: ShoppingBag,
    matchPages: ['cart'],
  },
  {
    id: 'profile',
    page: 'profile',
    labelEn: 'Profile',
    labelAr: 'حسابي',
    icon: User,
    matchPages: ['profile', 'admin'],
  },
];

export const LiquidBottomNav: React.FC = () => {
  const {
    currentPage,
    profileSubView,
    navigate,
    cartCount,
    isRtl,
    categoriesSheetOpen,
    setCategoriesSheetOpen,
  } = useStore();

  const [switchSpinCount, setSwitchSpinCount] = useState(0);

  const handleToggleSwitcher = () => {
    setSwitchSpinCount((c) => c + 1);
    setCategoriesSheetOpen(!categoriesSheetOpen);
  };

  const formattedCartCount = cartCount.toLocaleString(isRtl ? 'ar-EG' : 'en-US');

  const renderSideTab = (tab: SideNavTab) => {
    const Icon = tab.icon;
    const isActive = !categoriesSheetOpen && tab.matchPages.includes(currentPage);
    const label = isRtl ? tab.labelAr : tab.labelEn;

    return (
      <button
        key={tab.id}
        type="button"
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={() => {
          setCategoriesSheetOpen(false);
          if (tab.page === currentPage) {
            if (tab.page === 'profile' && profileSubView !== 'menu') {
              navigate('profile', { profileSubView: 'menu', transition: 'tab' });
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            return;
          }
          navigate(tab.page, { transition: 'tab' });
        }}
        aria-label={label}
        aria-current={isActive ? 'page' : undefined}
        className="relative flex flex-col items-center justify-center gap-1 h-full w-full cursor-pointer focus:outline-none active:scale-95 transition-transform duration-150"
      >
        <div className="relative flex items-center justify-center w-12 h-[28px]">
          <span
            aria-hidden="true"
            className={`absolute inset-0 rounded-full bg-[#FEB401] transition-all duration-200 ease-out ${
              isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
            }`}
          />
          <Icon
            className={`relative z-10 w-[20px] h-[20px] transition-colors duration-200 ${
              isActive
                ? 'text-[#121211]'
                : 'text-[var(--text-muted)]'
            }`}
            strokeWidth={isActive ? 2.3 : 1.9}
          />
          {tab.id === 'cart' && cartCount > 0 && (
            <motion.span
              key={cartCount}
              initial={{ scale: 0.45 }}
              animate={{ scale: [0.45, 1.25, 0.92, 1] }}
              transition={{ duration: 0.38, ease: 'easeOut' }}
              className={`absolute -top-1 ${
                isRtl ? 'left-0.5' : 'right-0.5'
              } z-20 min-w-[17px] h-[17px] px-1 rounded-full bg-[#121211] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums leading-none ring-2 ${
                isActive
                  ? 'ring-[#FEB401]'
                  : 'ring-white dark:ring-[#1D1D26]'
              }`}
            >
              {formattedCartCount}
            </motion.span>
          )}
        </div>
        <span
          className={`text-[11px] leading-none whitespace-nowrap transition-colors duration-200 ${
            isActive
              ? 'font-extrabold text-[var(--text-primary)]'
              : 'font-semibold text-[var(--text-muted)]'
          }`}
        >
          {label}
        </span>
      </button>
    );
  };

  // Symmetrical 5-slot arrangement: [Home, Orders] [CENTER SWITCHER] [Cart, Profile]
  // In RTL: right-to-left [Home, Orders] [CENTER] [Cart, Profile]
  const firstPair = isRtl ? [...RIGHT_TABS].reverse() : LEFT_TABS;
  const secondPair = isRtl ? [...LEFT_TABS].reverse() : RIGHT_TABS;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-[calc(12px+env(safe-area-inset-bottom))] inset-x-3 z-40 select-none pointer-events-none"
    >
      <div
        dir="ltr"
        className="pointer-events-auto relative mx-auto w-full max-w-md h-[66px] rounded-[24px] bg-white dark:bg-[#1D1D26] border border-black/8 dark:border-white/12 shadow-[0_10px_30px_rgba(18,18,17,0.10)] dark:shadow-[0_12px_34px_rgba(0,0,0,0.48)]"
      >
        {/* Center Raised 58px #FEB401 Button */}
        <div className="absolute left-1/2 -translate-x-1/2 -top-[16px] z-20">
          <motion.button
            type="button"
            onClick={handleToggleSwitcher}
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 460, damping: 22 }}
            aria-label={isRtl ? 'تبديل الأقسام' : 'Switch Categories'}
            aria-expanded={categoriesSheetOpen}
            className="w-[58px] h-[58px] box-border rounded-full bg-[#FEB401] hover:bg-[#E5A100] text-[#121211] border-[4px] border-white dark:border-[#1D1D26] shadow-[0_8px_20px_rgba(254,180,1,0.38)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.48)] flex items-center justify-center cursor-pointer focus:outline-none transition-colors"
          >
            <motion.div
              animate={{
                rotate: switchSpinCount * 180 + (categoriesSheetOpen ? 180 : 0),
              }}
              transition={{ type: 'spring', stiffness: 280, damping: 20 }}
              className="flex items-center justify-center"
            >
              <ArrowLeftRight className="w-[22px] h-[22px]" strokeWidth={2.4} />
            </motion.div>
          </motion.button>
        </div>

        {/* 5-Column Vertically Centered Slots */}
        <div className="relative z-10 grid grid-cols-5 items-center h-full px-1.5">
          {firstPair.map(renderSideTab)}
          <div aria-hidden="true" />
          {secondPair.map(renderSideTab)}
        </div>
      </div>
    </nav>
  );
};
