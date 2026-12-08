import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { Home, LayoutGrid, List, ShoppingBag, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppPage } from '../types/store';

interface NavTabItem {
  id: string;
  page: AppPage;
  labelEn: string;
  labelAr: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  matchPages: AppPage[];
}

const NAV_TABS: NavTabItem[] = [
  {
    id: 'collections',
    page: 'collections',
    labelEn: 'Categories',
    labelAr: 'الأقسام',
    icon: LayoutGrid,
    matchPages: ['collections', 'search'],
  },
  {
    id: 'orders',
    page: 'orders',
    labelEn: 'Orders',
    labelAr: 'طلباتي',
    icon: List,
    matchPages: ['orders'],
  },
  {
    id: 'home',
    page: 'home',
    labelEn: 'Home',
    labelAr: 'الرئيسية',
    icon: Home,
    matchPages: ['home', 'offer', 'wishlist', 'location'],
  },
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

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Generates an organic liquid morphing ribbon path along the bottom inner track
 * of the pill bar without rendering any circle around the icon.
 */
function buildLiquidIndicatorPath(
  fromX: number,
  toX: number,
  progress: number,
  baseY: number
): string {
  const t = smoothstep(0, 1, progress);
  const midWave = Math.sin(Math.PI * t);
  const dist = Math.abs(toX - fromX);

  // Leading and trailing edges travel at staggered speeds for organic stretch-and-snap
  const leadT = smoothstep(0.0, 0.72, progress);
  const trailT = smoothstep(0.24, 1.0, progress);

  const leadX = fromX + (toX - fromX) * leadT;
  const trailX = fromX + (toX - fromX) * trailT;

  const restHalfWidth = 14;
  const minX = Math.min(leadX, trailX) - restHalfWidth;
  const maxX = Math.max(leadX, trailX) + restHalfWidth;
  const span = maxX - minX;
  const centerX = (minX + maxX) / 2;

  // Height swells gently mid-flight and settles into a sleek flat-bottom liquid dome
  const peakHeight = 4.5 + Math.min(5.5, dist * 0.03) * midWave;
  const topY = baseY - peakHeight;
  const shoulder = Math.min(12, span * 0.28);

  return [
    `M ${minX.toFixed(1)} ${baseY.toFixed(1)}`,
    `C ${(minX + shoulder * 0.6).toFixed(1)} ${baseY.toFixed(1)}, ${(centerX - span * 0.28).toFixed(1)} ${topY.toFixed(1)}, ${centerX.toFixed(1)} ${topY.toFixed(1)}`,
    `C ${(centerX + span * 0.28).toFixed(1)} ${topY.toFixed(1)}, ${(maxX - shoulder * 0.6).toFixed(1)} ${baseY.toFixed(1)}, ${maxX.toFixed(1)} ${baseY.toFixed(1)}`,
    `Z`,
  ].join(' ');
}

export const LiquidBottomNav: React.FC = () => {
  const { currentPage, navigate, cartCount, isRtl } = useStore();
  const prefersReduced = useReducedMotion();

  const activeTabIdx = useMemo(() => {
    const found = NAV_TABS.findIndex((tab) => tab.matchPages.includes(currentPage));
    return found >= 0 ? found : 2;
  }, [currentPage]);

  const visualActiveIdx = isRtl ? NAV_TABS.length - 1 - activeTabIdx : activeTabIdx;

  const containerRef = useRef<HTMLDivElement>(null);
  const liquidPathRef = useRef<SVGPathElement>(null);
  const [barWidth, setBarWidth] = useState(344);

  const prevVisualIdxRef = useRef(visualActiveIdx);
  const animControlsRef = useRef<ReturnType<typeof animate> | null>(null);

  const slotCenterX = (vIdx: number, width: number) => {
    const usable = Math.max(120, width - 16);
    const step = usable / NAV_TABS.length;
    return 8 + step * (vIdx + 0.5);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const nextW = Math.round(el.getBoundingClientRect().width);
      if (nextW > 120) {
        setBarWidth(nextW);
        const cx = slotCenterX(prevVisualIdxRef.current, nextW);
        liquidPathRef.current?.setAttribute('d', buildLiquidIndicatorPath(cx, cx, 1, 58));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const fromIdx = prevVisualIdxRef.current;
    const toIdx = visualActiveIdx;
    const fromX = slotCenterX(fromIdx, barWidth);
    const toX = slotCenterX(toIdx, barWidth);

    if (fromIdx === toIdx) {
      liquidPathRef.current?.setAttribute('d', buildLiquidIndicatorPath(toX, toX, 1, 58));
      return;
    }

    prevVisualIdxRef.current = toIdx;
    animControlsRef.current?.stop();

    if (prefersReduced) {
      liquidPathRef.current?.setAttribute('d', buildLiquidIndicatorPath(toX, toX, 1, 58));
      return;
    }

    // Update SVG path attribute directly on each frame without triggering React re-renders
    animControlsRef.current = animate(0, 1, {
      duration: 0.44,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        liquidPathRef.current?.setAttribute(
          'd',
          buildLiquidIndicatorPath(fromX, toX, latest, 58)
        );
      },
    });

    return () => {
      animControlsRef.current?.stop();
    };
  }, [barWidth, prefersReduced, visualActiveIdx]);

  const initialX = slotCenterX(visualActiveIdx, barWidth);

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-3 inset-x-3 z-40 select-none pointer-events-none"
    >
      <div
        ref={containerRef}
        dir="ltr"
        className="pointer-events-auto relative mx-auto w-full max-w-md h-[60px] bg-white rounded-full border border-neutral-200/80 shadow-[0_12px_32px_rgba(17,17,20,0.12)] overflow-hidden"
      >
        {/* Hardware-friendly Liquid Morphing Wave Track (No Circle Around Active Icon) */}
        <svg
          width={barWidth}
          height={60}
          viewBox={`0 0 ${barWidth} 60`}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            ref={liquidPathRef}
            d={buildLiquidIndicatorPath(initialX, initialX, 1, 58)}
            fill="#DF1B33"
          />
        </svg>

        {/* 5 Evenly Distributed Clean Interactive Buttons */}
        <div className="relative grid grid-cols-5 items-center px-2 h-full">
          {NAV_TABS.map((tab, rawIdx) => {
            const tabIdx = isRtl ? NAV_TABS.length - 1 - rawIdx : rawIdx;
            const orderedTab = NAV_TABS[tabIdx];
            const Icon = orderedTab.icon;
            const isActive = tabIdx === activeTabIdx;

            return (
              <motion.button
                key={orderedTab.id}
                type="button"
                onClick={() => navigate(orderedTab.page)}
                whileTap={{ scale: 0.88 }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                aria-label={isRtl ? orderedTab.labelAr : orderedTab.labelEn}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex items-center justify-center h-[58px] min-w-[44px] cursor-pointer focus:outline-none focus-visible:bg-neutral-100 rounded-2xl"
              >
                <motion.div
                  animate={{
                    y: isActive ? -3 : 0,
                    scale: isActive ? 1.12 : 1,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 420,
                    damping: 22,
                  }}
                  className={`relative flex items-center justify-center transition-colors duration-200 ${
                    isActive ? 'text-[#DF1B33]' : 'text-neutral-400 hover:text-neutral-600'
                  }`}
                >
                  <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.3 : 1.85} />
                  {orderedTab.id === 'cart' && cartCount > 0 && (
                    <motion.span
                      key={cartCount}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                      className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#DF1B33] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums"
                    >
                      {cartCount}
                    </motion.span>
                  )}
                </motion.div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
