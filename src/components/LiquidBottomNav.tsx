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

function springOvershoot(t: number): number {
  const c = clamp01(t);
  if (c === 0 || c === 1) return c;
  return 1 - Math.pow(2, -9 * c) * Math.cos(c * Math.PI * 2.2);
}

function buildSmoothWavePath(
  points: Array<{ x: number; y: number }>,
  pillTop: number,
  pillHeight: number,
  width: number
): string {
  const r = pillHeight / 2;
  const bottom = pillTop + pillHeight;
  const rightEdge = width - r;
  const leftEdge = r;

  let d = `M ${leftEdge.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    d += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${rightEdge.toFixed(1)} ${last.y.toFixed(1)}`;
  // Right pill arc
  d += ` A ${r} ${r} 0 0 1 ${width.toFixed(1)} ${(pillTop + r).toFixed(1)}`;
  d += ` A ${r} ${r} 0 0 1 ${rightEdge.toFixed(1)} ${bottom.toFixed(1)}`;
  // Bottom edge
  d += ` L ${leftEdge.toFixed(1)} ${bottom.toFixed(1)}`;
  // Left pill arc
  d += ` A ${r} ${r} 0 0 1 0 ${(pillTop + r).toFixed(1)}`;
  d += ` A ${r} ${r} 0 0 1 ${leftEdge.toFixed(1)} ${points[0].y.toFixed(1)} Z`;
  return d;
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
  const [barWidth, setBarWidth] = useState(356);
  const [pressedIdx, setPressedIdx] = useState<number | null>(null);

  const prevVisualIdxRef = useRef(visualActiveIdx);
  const [morphState, setMorphState] = useState({
    fromIdx: visualActiveIdx,
    toIdx: visualActiveIdx,
    progress: 1,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const nextW = Math.round(el.getBoundingClientRect().width);
      if (nextW > 120) setBarWidth(nextW);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const fromIdx = prevVisualIdxRef.current;
    const toIdx = visualActiveIdx;
    if (fromIdx === toIdx) return;

    prevVisualIdxRef.current = toIdx;

    if (prefersReduced) {
      setMorphState({ fromIdx, toIdx, progress: 1 });
      return;
    }

    setMorphState({ fromIdx, toIdx, progress: 0 });
    const controls = animate(0, 1, {
      duration: 0.52,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setMorphState({ fromIdx, toIdx, progress: latest });
      },
      onComplete: () => {
        setMorphState({ fromIdx: toIdx, toIdx, progress: 1 });
      },
    });

    return () => controls.stop();
  }, [prefersReduced, visualActiveIdx]);

  const pillTop = 22;
  const pillHeight = 52;
  const svgHeight = pillTop + pillHeight + 4;
  const r = pillHeight / 2;

  const slotCenterX = (vIdx: number) => {
    const usable = barWidth - 16;
    const step = usable / NAV_TABS.length;
    return 8 + step * (vIdx + 0.5);
  };

  const fromX = slotCenterX(morphState.fromIdx);
  const toX = slotCenterX(morphState.toIdx);
  const p = morphState.progress;
  const isAnimating = p < 0.995 && morphState.fromIdx !== morphState.toIdx;
  const dir = toX >= fromX ? 1 : -1;
  const dist = Math.abs(toX - fromX);

  // Traveling wave center along the top surface
  const travelT = smoothstep(0.12, 0.82, p);
  const waveX = fromX + (toX - fromX) * travelT;

  // Circle lift & scale for active white circle
  let circleX = toX;
  let circleLift = 1; // 1 = raised above pill, 0 = melted inside pill
  let circleScale = 1;
  let circleOpacity = 1;

  if (isAnimating) {
    if (p < 0.34) {
      const dip = smoothstep(0, 0.34, p);
      circleX = fromX;
      circleLift = 1 - dip;
      circleScale = 1 - 0.38 * dip;
      circleOpacity = 1 - dip * 0.95;
    } else if (p < 0.64) {
      circleX = waveX;
      circleLift = 0;
      circleScale = 0.55;
      circleOpacity = 0;
    } else {
      const emerge = (p - 0.64) / 0.36;
      const spring = springOvershoot(emerge);
      circleX = toX;
      circleLift = spring;
      circleScale = 0.68 + 0.32 * spring;
      circleOpacity = smoothstep(0.64, 0.78, p);
    }
  }

  // Compute organic SVG wave points along the top edge of the white pill bar
  const pathD = useMemo(() => {
    const sampleCount = 56;
    const startX = r;
    const endX = barWidth - r;
    const span = Math.max(1, endX - startX);
    const points: Array<{ x: number; y: number }> = [];

    const restCradle = isAnimating ? smoothstep(0.75, 1, p) : 1;
    const departRipple = isAnimating ? Math.sin(Math.PI * smoothstep(0, 0.45, p)) : 0;
    const travelWaveAmp = isAnimating ? Math.sin(Math.PI * smoothstep(0.08, 0.88, p)) : 0;
    const arriveSwell = isAnimating ? Math.sin(Math.PI * smoothstep(0.55, 0.98, p)) : 0;

    for (let i = 0; i <= sampleCount; i++) {
      const x = startX + (span * i) / sampleCount;
      let offsetY = 0;

      // Subtle resting upward cradle behind the protruding active circle
      const dActive = (x - (isAnimating ? toX : toX)) / 26;
      offsetY -= restCradle * 4.5 * Math.exp(-dActive * dActive);

      if (isAnimating) {
        // 1. Dip & bounce ripple at the origin button as the circle melts in
        const dFrom = (x - fromX) / 22;
        offsetY += departRipple * 7.5 * Math.exp(-dFrom * dFrom);

        // 2. Stretching organic liquid crest gliding across the bar
        const stretchSigma = 24 + Math.min(48, dist * 0.22) * travelWaveAmp;
        const dWave = (x - waveX) / stretchSigma;
        const mainCrest = Math.exp(-dWave * dWave);
        offsetY -= travelWaveAmp * 13.5 * mainCrest;

        // 3. Secondary undulating liquid surface ripples around the traveling blob
        const rippleEnv = Math.exp(-Math.pow((x - waveX) / (stretchSigma * 1.9), 2));
        const ripplePhase = (x - waveX) * 0.11 - dir * p * 12;
        offsetY += travelWaveAmp * rippleEnv * Math.sin(ripplePhase) * 4.8;

        // 4. Arrival upward pinch-off swell at destination
        const dTo = (x - toX) / 24;
        offsetY -= arriveSwell * 10.5 * Math.exp(-dTo * dTo);
      }

      const clampedY = Math.max(4, Math.min(pillTop + 12, pillTop + offsetY));
      points.push({ x, y: clampedY });
    }

    return buildSmoothWavePath(points, pillTop, pillHeight, barWidth);
  }, [barWidth, dir, dist, fromX, isAnimating, p, pillHeight, pillTop, r, toX, waveX]);

  // Traveling liquid droplet inside goo filter
  const dropletVisible = isAnimating && p > 0.16 && p < 0.84;
  const dropletY = pillTop - 2 - Math.sin(Math.PI * smoothstep(0.16, 0.84, p)) * 6;
  const dropletRx = 14 + Math.min(18, dist * 0.09) * Math.sin(Math.PI * smoothstep(0.16, 0.84, p));

  const circleCenterY = pillTop + 13 - circleLift * 15; // resting at pillTop - 2 (protruding upward)

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-1.5 pb-2 bg-[#DF1B33] rounded-t-[26px] shadow-[0_-8px_28px_rgba(223,27,51,0.24)] select-none"
    >
      <div
        ref={containerRef}
        dir="ltr"
        className="relative mx-auto w-full max-w-md"
        style={{ height: `${svgHeight}px` }}
      >
        {/* Liquid Morphing SVG Layer */}
        <svg
          width={barWidth}
          height={svgHeight}
          viewBox={`0 0 ${barWidth} ${svgHeight}`}
          className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <filter id="safqa-liquid-goo">
              <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
                result="goo"
              />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
            <filter id="safqa-pill-shadow" x="-10%" y="-25%" width="120%" height="150%">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#690814" floodOpacity="0.22" />
            </filter>
          </defs>

          <g filter="url(#safqa-pill-shadow)">
            <g filter={isAnimating ? 'url(#safqa-liquid-goo)' : undefined}>
              <path d={pathD} fill="#FFFFFF" />
              {dropletVisible && (
                <ellipse
                  cx={waveX}
                  cy={dropletY}
                  rx={dropletRx}
                  ry={9}
                  fill="#FFFFFF"
                />
              )}
            </g>
          </g>

          {/* Active Protruding White Circle with Crisp Red Rim */}
          <g
            transform={`translate(${circleX}, ${circleCenterY}) scale(${circleScale})`}
            style={{ opacity: circleOpacity }}
          >
            <circle
              cx="0"
              cy="0"
              r="23"
              fill="#FFFFFF"
              stroke="#DF1B33"
              strokeWidth="2.5"
            />
          </g>
        </svg>

        {/* 5 Evenly Distributed Interactive Buttons */}
        <div
          className="relative grid grid-cols-5 items-center px-2 h-full"
          style={{ paddingTop: `${pillTop}px` }}
        >
          {NAV_TABS.map((tab, rawIdx) => {
            const slotIdx = rawIdx;
            const tabIdx = isRtl ? NAV_TABS.length - 1 - rawIdx : rawIdx;
            const orderedTab = NAV_TABS[tabIdx];
            const Icon = orderedTab.icon;
            const isActive = tabIdx === activeTabIdx;
            const isTarget = slotIdx === morphState.toIdx;
            const isLeaving = isAnimating && slotIdx === morphState.fromIdx && p < 0.34;
            const showElevatedIcon =
              (isTarget && (!isAnimating || p >= 0.64)) || isLeaving;

            const iconTranslateY = showElevatedIcon
              ? isLeaving
                ? -15 * (1 - smoothstep(0, 0.34, p))
                : isAnimating
                ? -15 * springOvershoot((p - 0.64) / 0.36)
                : -15
              : 0;

            return (
              <motion.button
                key={orderedTab.id}
                type="button"
                onPointerDown={() => setPressedIdx(slotIdx)}
                onPointerUp={() => setPressedIdx(null)}
                onPointerCancel={() => setPressedIdx(null)}
                onClick={() => navigate(orderedTab.page)}
                whileTap={{ scale: 0.88 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                aria-label={isRtl ? orderedTab.labelAr : orderedTab.labelEn}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex items-center justify-center h-[52px] min-w-[44px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111114] rounded-full"
              >
                <motion.div
                  animate={{
                    y: iconTranslateY,
                    scale:
                      pressedIdx === slotIdx
                        ? 1.12
                        : isActive && !isAnimating
                        ? 1.08
                        : 1,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 420,
                    damping: 22,
                    mass: 0.8,
                  }}
                  className={`relative flex items-center justify-center transition-colors duration-200 ${
                    showElevatedIcon ? 'text-[#111114]' : 'text-neutral-300'
                  }`}
                >
                  <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.25 : 1.9} />
                  {orderedTab.id === 'cart' && cartCount > 0 && (
                    <motion.span
                      key={cartCount}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                      className={`absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center tabular-nums shadow-xs ${
                        showElevatedIcon
                          ? 'bg-[#DF1B33] text-white'
                          : 'bg-[#DF1B33] text-white'
                      }`}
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
