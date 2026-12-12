import React, { Suspense, useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { AppShell } from './components/AppShell';
import { BrandLogo } from './components/BrandLogo';
import { CartPage } from './components/CartPage';
import { CollectionsPage } from './components/CollectionsPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import { OfferDetailsPage } from './components/OfferDetailsPage';
import { OrdersPage } from './components/OrdersPage';
import { ProductDetailsPage } from './components/ProductDetailsPage';
import { SafqahIntroSplash } from './components/SafqahIntroSplash';
import { SearchPage } from './components/SearchPage';
import { SellOnSafqaPage } from './components/SellOnSafqaPage';
import { SplashScreen } from './components/SplashScreen';
import { WishlistPage } from './components/WishlistPage';
import { StoreProvider, useStore } from './context/StoreContext';
import { AppPage } from './types/store';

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
  import('./components/LocationSelectorPage').then((m) => ({ default: m.LocationSelectorPage }))
);
const AuthPage = React.lazy(() =>
  import('./components/AuthPage').then((m) => ({ default: m.AuthPage }))
);

const LazyRouteFallback: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-7 h-7 rounded-full border-2 border-[var(--border-strong)] border-t-[var(--brand-primary)] animate-spin" />
  </div>
);

const StoreRouter: React.FC = () => {
  const {
    currentPage,
    selectedProductId,
    clearCart,
    wishlistIds,
    toggleWishlist,
    authReady,
    user,
    guestMode,
    needsRegionSelection,
    isRtl,
  } = useStore();
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [showIntroSplash, setShowIntroSplash] = useState(true);
  const [basePage, setBasePage] = useState<AppPage>(
    currentPage === 'product' ? 'home' : currentPage
  );

  useEffect(() => {
    if (currentPage !== 'product') {
      setBasePage(currentPage);
    }
  }, [currentPage]);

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

  const isWaitingForAuth = !authReady || (currentPage === 'splash' && Boolean(user));

  if (isWaitingForAuth && !showIntroSplash) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center gap-4">
        <BrandLogo size="lg" />
        <div className="w-6 h-6 rounded-full border-2 border-[var(--border-strong)] border-t-[var(--brand-primary)] animate-spin" />
      </div>
    );
  }

  const protectedPages: AppPage[] = ['checkout', 'orders', 'profile', 'sell', 'merchant', 'admin'];

  const renderPage = (page: AppPage) => {
    if (page === 'splash') {
      return user ? <HomePage /> : <SplashScreen />;
    }
    if ((user && needsRegionSelection) || (!user && !guestMode)) {
      return <AuthPage quotaExceeded={quotaExceeded} />;
    }
    if (!user && protectedPages.includes(page)) {
      return <AuthPage quotaExceeded={quotaExceeded} />;
    }
    switch (page) {
      case 'home':
        return <HomePage />;
      case 'collections':
        return <CollectionsPage />;
      case 'offer':
        return <OfferDetailsPage />;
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
        return <ProfilePage quotaExceeded={quotaExceeded} />;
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
      default:
        return <HomePage />;
    }
  };

  const showProductOverlay =
    currentPage === 'product' && (Boolean(user) || guestMode) && !needsRegionSelection;

  return (
    <LayoutGroup>
      {/* الشاشة الافتتاحية الحقيقية تظهر عند فتح التطبيق قبل ظهور المحتوى */}
      <AnimatePresence>
        {showIntroSplash && (
          <SafqahIntroSplash onComplete={() => setShowIntroSplash(false)} />
        )}
      </AnimatePresence>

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
            <AnimatePresence mode="wait">
              <motion.div
                key={basePage}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                <Suspense fallback={<LazyRouteFallback />}>
                  {renderPage(basePage)}
                </Suspense>
              </motion.div>
            </AnimatePresence>

            <AnimatePresence>
              {showProductOverlay && (
                <ProductDetailsPage key={selectedProductId || 'product-detail'} />
              )}
            </AnimatePresence>
          </AppShell>
        </>
      )}
    </LayoutGroup>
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
