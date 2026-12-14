import React, { useEffect, useRef, useState } from 'react';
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

/**
 * Generates a white pill bar SVG with a smooth concave curved cradle
 * carved at the top-center for the protruding circular category switcher button.
 */
function buildNotchedBarPath(width: number): string {
  const W = Math.max(240, width);
  const cx = W / 2;
  const topY = 16;
  const bottomY = 76;
  const r = 24;
  const notchHalf = 42;
  const dipDepth = 43;

  return [
    `M ${r} ${topY}`,
    `L ${(cx - notchHalf).toFixed(1)} ${topY}`,
    `C ${(cx - 28).toFixed(1)} ${topY}, ${(cx - 28).toFixed(1)} ${dipDepth}, ${cx.toFixed(1)} ${dipDepth}`,
    `C ${(cx + 28).toFixed(1)} ${dipDepth}, ${(cx + 28).toFixed(1)} ${topY}, ${(cx + notchHalf).toFixed(1)} ${topY}`,
    `L ${W - r} ${topY}`,
    `Q ${W} ${topY}, ${W} ${topY + r}`,
    `L ${W} ${bottomY - r}`,
    `Q ${W} ${bottomY}, ${W - r} ${bottomY}`,
    `L ${r} ${bottomY}`,
    `Q 0 ${bottomY}, 0 ${bottomY - r}`,
    `L 0 ${topY + r}`,
    `Q 0 ${topY}, ${r} ${topY}`,
    `Z`,
  ].join(' ');
}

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

  const barRef = useRef<HTMLDivElement>(null);
  const [barWidth, setBarWidth] = useState(360);
  const [switchSpinCount, setSwitchSpinCount] = useState(0);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next >= 240) setBarWidth(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleToggleSwitcher = () => {
    setSwitchSpinCount((c) => c + 1);
    setCategoriesSheetOpen(!categoriesSheetOpen);
  };

  const renderSideTab = (tab: SideNavTab) => {
    const Icon = tab.icon;
    const isActive = !categoriesSheetOpen && tab.matchPages.includes(currentPage);

    return (
      <motion.button
        key={tab.id}
        type="button"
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
        whileTap={{ scale: 0.88 }}
        transition={{ type: 'spring', stiffness: 460, damping: 24 }}
        aria-label={isRtl ? tab.labelAr : tab.labelEn}
        aria-current={isActive ? 'page' : undefined}
        className="relative flex flex-col items-center justify-center h-[58px] cursor-pointer focus:outline-none"
      >
        <motion.div
          animate={{ y: isActive ? -2 : 0, scale: isActive ? 1.08 : 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
          className={`relative flex items-center justify-center transition-colors duration-200 ${
            isActive
              ? 'text-[var(--text-primary)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.4 : 1.85} />
          {tab.id === 'cart' && cartCount > 0 && (
            <motion.span
              key={cartCount}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 20 }}
              className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[9px] font-extrabold flex items-center justify-center tabular-nums shadow-xs"
            >
              {cartCount}
            </motion.span>
          )}
        </motion.div>
        <span
          className={`w-5 h-1 rounded-full mt-1 transition-all duration-200 ${
            isActive ? 'bg-[var(--brand-primary)] opacity-100' : 'bg-transparent opacity-0'
          }`}
        />
      </motion.button>
    );
  };

  // Symmetrical 5-slot arrangement: [Home, Orders] [CENTER SWITCHER] [Cart, Profile]
  // In RTL we reverse sides visually while keeping Switcher dead-center at slot 2
  const firstPair = isRtl ? [...RIGHT_TABS].reverse() : LEFT_TABS;
  const secondPair = isRtl ? [...LEFT_TABS].reverse() : RIGHT_TABS;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-[calc(0.625rem+env(safe-area-inset-bottom))] inset-x-3 z-40 select-none pointer-events-none"
    >
      <div
        ref={barRef}
        dir="ltr"
        className="pointer-events-auto relative mx-auto w-full max-w-md h-[76px]"
      >
        {/* Crisp Pill Bar with Smooth Concave Center Notch */}
        <svg
          width={barWidth}
          height={76}
          viewBox={`0 0 ${barWidth} 76`}
          className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_12px_28px_rgba(18,18,17,0.14)] dark:drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
          aria-hidden="true"
        >
          <path
            d={buildNotchedBarPath(barWidth)}
            fill="var(--bg-card)"
            stroke="var(--border-strong)"
            strokeWidth="1"
          />
        </svg>

        {/* Center Raised Circular Category Switcher Button */}
        <div className="absolute left-1/2 -translate-x-1/2 top-[2px] z-20">
          <motion.button
            type="button"
            onClick={handleToggleSwitcher}
            whileTap={{ scale: 0.9 }}
            whileHover={{ scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            aria-label={isRtl ? 'تبديل الأقسام' : 'Switch Categories'}
            aria-expanded={categoriesSheetOpen}
            className={`w-[52px] h-[52px] rounded-full border-2 flex items-center justify-center cursor-pointer focus:outline-none transition-all ${
              categoriesSheetOpen
                ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-[0_12px_26px_-6px_rgba(254,180,1,0.55)]'
                : 'bg-[var(--bg-card)] border-[var(--border-strong)] text-[var(--text-primary)] shadow-[0_10px_24px_rgba(18,18,17,0.16)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.45)]'
            }`}
          >
            <motion.div
              animate={{
                rotate: switchSpinCount * 180 + (categoriesSheetOpen ? 180 : 0),
              }}
              transition={{ type: 'spring', stiffness: 280, damping: 20 }}
              className="flex items-center justify-center"
            >
              <ArrowLeftRight className="w-[22px] h-[22px]" strokeWidth={2.2} />
            </motion.div>
          </motion.button>
        </div>

        {/* Side Navigation Icons Inside the Bar */}
        <div className="relative z-10 grid grid-cols-5 items-center h-[60px] mt-[16px] px-2">
          {firstPair.map(renderSideTab)}
          <div aria-hidden="true" />
          {secondPair.map(renderSideTab)}
        </div>
      </div>
    </nav>
  );
};
