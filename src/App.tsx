import React, {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { AppShell } from './components/AppShell';
import { BrandLogo } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import {
  markVideoIntroSplashSeen,
  shouldShowVideoIntroSplash,
  VideoIntroSplash,
} from './components/VideoIntroSplash';
import {
  NavTransitionDirection,
  StoreProvider,
  useStore,
} from './context/StoreContext';
import { AppPage, ProfileSubView } from './types/store';
import { isPublicLegalPage } from './utils/legalInfo';

const AdminDashboard = React.lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const MerchantDashboard = React.lazy(() =>
  import('./components/MerchantDashboard').then((m) => ({ default: m.MerchantDashboard }))
);
const CheckoutPage = React.lazy(() =>
  import('./components/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const ProfilePage = React.lazy(() =>
  import('./components/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const LocationSelectorPage = React.lazy(() =>
  import('./components/LocationSelectorPage').then((m) => ({
    default: m.LocationSelectorPage,
  }))
);
const AuthPage = React.lazy(() =>
  import('./components/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const CartPage = React.lazy(() =>
  import('./components/CartPage').then((m) => ({ default: m.CartPage }))
);
const CollectionsPage = React.lazy(() =>
  import('./components/CollectionsPage').then((m) => ({ default: m.CollectionsPage }))
);
const OfferDetailsPage = React.lazy(() =>
  import('./components/OfferDetailsPage').then((m) => ({ default: m.OfferDetailsPage }))
);
const OrdersPage = React.lazy(() =>
  import('./components/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const ProductDetailsPage = React.lazy(() =>
  import('./components/ProductDetailsPage').then((m) => ({
    default: m.ProductDetailsPage,
  }))
);
const SearchPage = React.lazy(() =>
  import('./components/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const SellOnSafqaPage = React.lazy(() =>
  import('./components/SellOnSafqaPage').then((m) => ({ default: m.SellOnSafqaPage }))
);
const SplashScreen = React.lazy(() =>
  import('./components/SplashScreen').then((m) => ({ default: m.SplashScreen }))
);
const WishlistPage = React.lazy(() =>
  import('./components/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const LegalPages = React.lazy(() =>
  import('./components/LegalPages').then((m) => ({ default: m.LegalPages }))
);

const LazyRouteFallback: React.FC = () => (
  <div className="min-h-[calc(100dvh-76px)] bg-[var(--bg-primary)] flex items-center justify-center">
    <div className="w-7 h-7 rounded-full border-2 border-[var(--border-strong)] border-t-[var(--brand-primary)] animate-spin" />
  </div>
);

const PROTECTED_PAGES: AppPage[] = [
  'checkout',
  'orders',
  'profile',
  'sell',
  'merchant',
  'admin',
];
const VERIFICATION_REQUIRED_PAGES: AppPage[] = ['admin', 'merchant', 'checkout'];
const MAX_STACK_DEPTH = 3;
const SLIDE_EASE = [0.22, 1, 0.36, 1] as const;

const pageVariants = {
  initial: (mode: NavTransitionDirection) => {
    if (mode === 'tab') {
      return { opacity: 0, x: 0 };
    }
    if (mode === 'push') {
      return { x: '100%', opacity: 1 };
    }
    return { x: 0, opacity: 1 };
  },
  animate: (mode: NavTransitionDirection) => {
    if (mode === 'tab') {
      return {
        opacity: 1,
        x: 0,
        transition: { duration: 0.12, ease: 'easeOut' as const },
      };
    }
    return {
      x: 0,
      opacity: 1,
      transition: { duration: 0.22, ease: SLIDE_EASE },
    };
  },
  exit: (mode: NavTransitionDirection) => {
    if (mode === 'tab') {
      return {
        opacity: 0,
        x: 0,
        transition: { duration: 0.12, ease: 'easeOut' as const },
      };
    }
    return {
      x: '100%',
      opacity: 1,
      transition: { duration: 0.22, ease: SLIDE_EASE },
    };
  },
};

function getAppHeaderBottom(): number {
  if (typeof document === 'undefined') return 0;
  const headers = document.querySelectorAll<HTMLElement>('[data-app-header="true"]');
  for (const el of headers) {
    const rect = el.getBoundingClientRect();
    if (rect.height > 0) {
      return Math.max(0, Math.round(rect.bottom));
    }
  }
  return 0;
}

interface PageStackEntry {
  instanceId: string;
  navKey: number;
  page: AppPage;
  productId: string | null;
  offerId: string | null;
  profileSubView: ProfileSubView;
  savedScrollY: number;
  enterTransition: NavTransitionDirection;
}

interface RouterNavState {
  lastSeq: number;
  stack: PageStackEntry[];
  transitionMode: NavTransitionDirection;
  isAnimating: boolean;
  targetScrollY: number | null;
  exitingFrozenScrollY: number;
  headerBottom: number;
}

interface PageSlideItemProps {
  entry: PageStackEntry;
  resolvedPage: AppPage;
  topResolvedPage: AppPage;
  isTop: boolean;
  isImmediateUnderlay: boolean;
  isAnimating: boolean;
  transitionMode: NavTransitionDirection;
  exitingFrozenScrollY: number;
  headerBottom: number;
  onEnterComplete: () => void;
  children: React.ReactNode;
}

const pageTransformTemplate = ({ x }: { x?: string | number }) => {
  if (x === undefined || x === 0 || x === '0px' || x === '0%') {
    return 'none';
  }
  const xStr = typeof x === 'number' ? `${x}px` : x;
  return `translate3d(${xStr}, 0, 0)`;
};

const PageSlideItem: React.FC<PageSlideItemProps> = ({
  entry,
  resolvedPage,
  topResolvedPage,
  isTop,
  isImmediateUnderlay,
  isAnimating,
  transitionMode,
  exitingFrozenScrollY,
  headerBottom,
  onEnterComplete,
  children,
}) => {
  const isPresent = useIsPresent();
  const isProduct = resolvedPage === 'product';
  const isTransitioningIn = isPresent && isTop && isAnimating && transitionMode !== 'pop';
  const isDormant =
    isPresent &&
    !isTop &&
    !isImmediateUnderlay &&
    !(topResolvedPage === 'product' && entry.page !== 'product' && isImmediateUnderlay);

  let wrapperClassName = 'relative z-10 w-full bg-[var(--bg-primary)]';
  let wrapperStyle: React.CSSProperties | undefined;
  let innerOffsetY = 0;

  if (!isPresent) {
    if (isProduct) {
      wrapperClassName =
        'fixed inset-0 md:top-[76px] z-30 overflow-hidden pointer-events-none bg-[#f4f7f6] dark:bg-[#121217]';
      wrapperStyle = { contain: 'layout style' };
    } else {
      wrapperClassName =
        'fixed inset-x-0 bottom-0 z-30 overflow-hidden pointer-events-none bg-[var(--bg-primary)]';
      wrapperStyle = { top: headerBottom, contain: 'layout style' };
      innerOffsetY = exitingFrozenScrollY;
    }
  } else if (isTop) {
    if (isProduct) {
      wrapperClassName =
        'fixed inset-0 md:top-[76px] z-20 overflow-hidden bg-[#f4f7f6] dark:bg-[#121217]';
      wrapperStyle = { contain: 'layout style' };
    } else if (isTransitioningIn) {
      wrapperClassName =
        'fixed inset-x-0 bottom-0 z-20 overflow-hidden bg-[var(--bg-primary)]';
      wrapperStyle = { top: headerBottom, contain: 'layout style' };
    } else {
      wrapperClassName = 'relative z-10 w-full bg-[var(--bg-primary)]';
    }
  } else if (isImmediateUnderlay) {
    if (isProduct) {
      wrapperClassName =
        'fixed inset-0 md:top-[76px] z-10 overflow-hidden pointer-events-none bg-[#f4f7f6] dark:bg-[#121217]';
      wrapperStyle = { contain: 'layout style' };
    } else if (topResolvedPage === 'product') {
      wrapperClassName = 'relative z-10 w-full pointer-events-none bg-[var(--bg-primary)]';
      wrapperStyle = { contain: 'layout style' };
    } else {
      wrapperClassName =
        'fixed inset-x-0 bottom-0 z-10 overflow-hidden pointer-events-none bg-[var(--bg-primary)]';
      wrapperStyle = { top: headerBottom, contain: 'layout style' };
      innerOffsetY = entry.savedScrollY;
    }
  } else if (isDormant) {
    wrapperClassName =
      'fixed inset-0 -z-10 overflow-hidden pointer-events-none invisible';
    wrapperStyle = { contain: 'layout style' };
  }

  const activeMode = !isPresent ? transitionMode : entry.enterTransition;
  const willChangeStyle =
    !isPresent || isTransitioningIn
      ? activeMode === 'tab'
        ? 'opacity'
        : 'transform'
      : undefined;

  return (
    <motion.div
      custom={entry.enterTransition}
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transformTemplate={pageTransformTemplate}
      onAnimationComplete={(definition) => {
        if (definition === 'animate' && isPresent && isTop && isTransitioningIn) {
          onEnterComplete();
        }
      }}
      aria-hidden={isDormant || undefined}
      style={{
        ...wrapperStyle,
        willChange: willChangeStyle,
      }}
      className={wrapperClassName}
    >
      {innerOffsetY > 0 ? (
        <div
          style={{
            transform: `translate3d(0, -${innerOffsetY}px, 0)`,
          }}
        >
          {children}
        </div>
      ) : (
        children
      )}
    </motion.div>
  );
};

const StoreRouter: React.FC = () => {
  const {
    currentPage,
    navKey,
    navDirection,
    navTransitionSeq,
    outgoingScrollY,
    getNavScrollY,
    selectedProductId,
    selectedOfferId,
    profileSubView,
    clearCart,
    wishlistIds,
    toggleWishlist,
    authReady,
    profileReady,
    user,
    guestMode,
    needsRegionSelection,
    isRtl,
  } = useStore();
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [showIntroSplash, setShowIntroSplash] = useState(() =>
    shouldShowVideoIntroSplash()
  );

  const [navState, setNavState] = useState<RouterNavState>(() => ({
    lastSeq: navTransitionSeq,
    stack: [
      {
        instanceId: `page-${navKey}-0`,
        navKey,
        page: currentPage,
        productId: selectedProductId,
        offerId: selectedOfferId,
        profileSubView,
        savedScrollY: 0,
        enterTransition: 'push',
      },
    ],
    transitionMode: 'push',
    isAnimating: false,
    targetScrollY: null,
    exitingFrozenScrollY: 0,
    headerBottom: 0,
  }));

  // Only wait for auth/profile verification on admin, merchant, and checkout pages
  const isWaitingForAuth =
    VERIFICATION_REQUIRED_PAGES.includes(currentPage) && (!authReady || !profileReady);

  if (navTransitionSeq !== navState.lastSeq) {
    const prevStack = navState.stack;
    const prevTop = prevStack[prevStack.length - 1];
    const measuredHeaderBottom = getAppHeaderBottom();

    const isSameAdminTabSwitch =
      prevTop.page === 'admin' && currentPage === 'admin';
    const isSameEntryNoop =
      prevTop.navKey === navKey &&
      prevTop.page === currentPage &&
      prevTop.productId === selectedProductId &&
      prevTop.offerId === selectedOfferId &&
      prevTop.profileSubView === profileSubView;

    if (isSameAdminTabSwitch || isSameEntryNoop) {
      const updatedStack = prevStack.map((item, idx) =>
        idx === prevStack.length - 1 ? { ...item, navKey } : item
      );
      setNavState({
        ...navState,
        lastSeq: navTransitionSeq,
        stack: updatedStack,
      });
    } else if (prevTop.page === 'splash' && currentPage !== 'splash') {
      setNavState({
        lastSeq: navTransitionSeq,
        stack: [
          {
            instanceId: `page-${navKey}-${navTransitionSeq}`,
            navKey,
            page: currentPage,
            productId: selectedProductId,
            offerId: selectedOfferId,
            profileSubView,
            savedScrollY: 0,
            enterTransition: 'tab',
          },
        ],
        transitionMode: 'tab',
        isAnimating: !isWaitingForAuth,
        targetScrollY: currentPage === 'product' ? null : 0,
        exitingFrozenScrollY: 0,
        headerBottom: measuredHeaderBottom,
      });
    } else if (navDirection === 'pop') {
      const existingIdx = prevStack.findIndex((item) => item.navKey === navKey);
      let nextStack: PageStackEntry[];
      let restoredScrollY: number | null;

      if (existingIdx !== -1) {
        nextStack = prevStack.slice(0, existingIdx + 1);
        const restoredEntry = nextStack[nextStack.length - 1];
        restoredScrollY =
          restoredEntry.page === 'product' ? null : getNavScrollY(navKey);
      } else {
        const restoredEntry: PageStackEntry = {
          instanceId: `page-${navKey}-${navTransitionSeq}`,
          navKey,
          page: currentPage,
          productId: selectedProductId,
          offerId: selectedOfferId,
          profileSubView,
          savedScrollY: 0,
          enterTransition: 'pop',
        };
        nextStack = [restoredEntry];
        restoredScrollY = currentPage === 'product' ? null : 0;
      }

      setNavState({
        lastSeq: navTransitionSeq,
        stack: nextStack,
        transitionMode: 'pop',
        isAnimating: !isWaitingForAuth,
        targetScrollY: restoredScrollY,
        exitingFrozenScrollY: outgoingScrollY,
        headerBottom: measuredHeaderBottom,
      });
    } else {
      const updatedPrevStack = prevStack.map((item, idx) =>
        idx === prevStack.length - 1 ? { ...item, savedScrollY: outgoingScrollY } : item
      );
      const nextEntry: PageStackEntry = {
        instanceId: `page-${navKey}-${navTransitionSeq}`,
        navKey,
        page: currentPage,
        productId: selectedProductId,
        offerId: selectedOfferId,
        profileSubView,
        savedScrollY: 0,
        enterTransition: navDirection,
      };
      let nextStack = [...updatedPrevStack, nextEntry];
      if (nextStack.length > MAX_STACK_DEPTH) {
        nextStack = [nextStack[0], ...nextStack.slice(-(MAX_STACK_DEPTH - 1))];
      }

      setNavState({
        lastSeq: navTransitionSeq,
        stack: nextStack,
        transitionMode: navDirection,
        isAnimating: !isWaitingForAuth,
        targetScrollY: currentPage === 'product' ? null : 0,
        exitingFrozenScrollY: outgoingScrollY,
        headerBottom: measuredHeaderBottom,
      });
    }
  }

  const lastAppliedSeqRef = useRef<number>(navState.lastSeq);
  useLayoutEffect(() => {
    if (lastAppliedSeqRef.current === navState.lastSeq) return;
    lastAppliedSeqRef.current = navState.lastSeq;
    if (navState.targetScrollY !== null) {
      window.scrollTo({
        top: navState.targetScrollY,
        behavior: 'instant' as ScrollBehavior,
      });
    }
  }, [navState.lastSeq, navState.targetScrollY]);

  useEffect(() => {
    if (!navState.isAnimating) return;
    const timeoutMs = navState.transitionMode === 'tab' ? 220 : 360;
    const timer = window.setTimeout(() => {
      setNavState((prev) => (prev.isAnimating ? { ...prev, isAnimating: false } : prev));
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [navState.isAnimating, navState.lastSeq, navState.transitionMode]);

  const handleTransitionComplete = useCallback(() => {
    setNavState((prev) => (prev.isAnimating ? { ...prev, isAnimating: false } : prev));
  }, []);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const handleHeaderTrash = async () => {
    if (currentPage === 'cart') {
      await clearCart();
    } else if (currentPage === 'wishlist') {
      for (const id of [...wishlistIds]) {
        await toggleWishlist(id);
      }
    }
  };

  if (isWaitingForAuth && !showIntroSplash) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center gap-4">
        <BrandLogo size="lg" />
        <div className="w-6 h-6 rounded-full border-2 border-[var(--border-strong)] border-t-[var(--brand-primary)] animate-spin" />
      </div>
    );
  }

  const resolveEntryPage = (page: AppPage): AppPage => {
    if (isPublicLegalPage(page)) {
      return page;
    }
    if (page === 'splash') {
      return user ? 'home' : 'splash';
    }
    if (
      (user && profileReady && needsRegionSelection) ||
      (authReady && !user && !guestMode)
    ) {
      return 'auth';
    }
    if (authReady && !user && PROTECTED_PAGES.includes(page)) {
      return 'auth';
    }
    return page;
  };

  const renderEntryPage = (entry: PageStackEntry, resolvedPage: AppPage) => {
    switch (resolvedPage) {
      case 'splash':
        return <SplashScreen />;
      case 'home':
        return <HomePage />;
      case 'collections':
        return <CollectionsPage />;
      case 'product':
        return <ProductDetailsPage productId={entry.productId || undefined} />;
      case 'offer':
        return <OfferDetailsPage offerId={entry.offerId || undefined} />;
      case 'search':
        return <SearchPage />;
      case 'wishlist':
        return <WishlistPage />;
      case 'cart':
        return <CartPage />;
      case 'checkout':
        return <CheckoutPage quotaExceeded={quotaExceeded} />;
      case 'orders':
        return <OrdersPage />;
      case 'profile':
        return (
          <ProfilePage quotaExceeded={quotaExceeded} subView={entry.profileSubView} />
        );
      case 'location':
        return <LocationSelectorPage quotaExceeded={quotaExceeded} />;
      case 'admin':
        return <AdminDashboard />;
      case 'sell':
        return <SellOnSafqaPage />;
      case 'merchant':
        return <MerchantDashboard />;
      case 'auth':
        return <AuthPage quotaExceeded={quotaExceeded} />;
      case 'privacy':
      case 'terms':
      case 'returns':
      case 'contact':
      case 'delete-account':
        return <LegalPages page={resolvedPage} />;
      default:
        return <HomePage />;
    }
  };

  const topEntry = navState.stack[navState.stack.length - 1];
  const topResolvedPage = resolveEntryPage(topEntry.page);

  return (
    <>
      {/* الشاشة الافتتاحية الحقيقية تظهر عند فتح التطبيق قبل ظهور المحتوى */}
      {showIntroSplash && (
        <VideoIntroSplash
          onComplete={() => {
            markVideoIntroSplashSeen();
            setShowIntroSplash(false);
          }}
        />
      )}

      {!isWaitingForAuth && (
        <>
          {quotaExceeded && (
            <div className="sticky top-0 z-50 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/50 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    {isRtl
                      ? 'تم استهلاك الحصة التجريبية لخرائط Google مؤقتاً. العناوين اليدوية والتقاط GPS متاحان.'
                      : 'Google Maps demo key quota reached. Manual address input and GPS coordinates remain active.'}
                  </span>
                </div>
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-amber-900 dark:text-amber-200 underline shrink-0"
                >
                  <span>{isRtl ? 'التفاصيل' : 'Learn more'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          <AppShell onHeaderTrash={handleHeaderTrash}>
            <AnimatePresence
              initial={false}
              custom={navState.transitionMode}
              onExitComplete={handleTransitionComplete}
            >
              {navState.stack.map((entry, idx) => {
                const resolvedPage = resolveEntryPage(entry.page);
                const isTop = idx === navState.stack.length - 1;
                const isImmediateUnderlay =
                  idx === navState.stack.length - 2 &&
                  ((navState.isAnimating && navState.transitionMode !== 'pop') ||
                    topResolvedPage === 'product');

                return (
                  <PageSlideItem
                    key={entry.instanceId}
                    entry={entry}
                    resolvedPage={resolvedPage}
                    topResolvedPage={topResolvedPage}
                    isTop={isTop}
                    isImmediateUnderlay={isImmediateUnderlay}
                    isAnimating={navState.isAnimating}
                    transitionMode={navState.transitionMode}
                    exitingFrozenScrollY={navState.exitingFrozenScrollY}
                    headerBottom={navState.headerBottom}
                    onEnterComplete={handleTransitionComplete}
                  >
                    <Suspense fallback={<LazyRouteFallback />}>
                      {renderEntryPage(entry, resolvedPage)}
                    </Suspense>
                  </PageSlideItem>
                );
              })}
            </AnimatePresence>
          </AppShell>
        </>
      )}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StoreRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
