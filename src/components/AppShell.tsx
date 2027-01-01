import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Heart,
  Home,
  Info,
  LayoutGrid,
  MapPin,
  Menu,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { CartToastData, useHistoryOverlay, useStore } from '../context/StoreContext';
import { useSearchPlaceholder } from '../lib/useSearchPlaceholder';
import { DEFAULT_PRIMARY_COLOR, getContrastTextColor, sanitizeHttpUrl } from '../utils/brandTheme';
import { isPublicLegalPage, LEGAL_NAV_ITEMS } from '../utils/legalInfo';
import { extractWhatsAppDigits, isSyntheticPhoneEmail } from '../utils/whatsapp';
import { BrandLogo } from './BrandLogo';
import { LiquidBottomNav } from './LiquidBottomNav';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { SafqaCategoriesButton } from './SafqaCategoriesButton';
import { SafqaCategoriesSheet } from './SafqaCategoriesSheet';
import { SneakerImage } from './SneakerImage';
import { ThemeToggle } from './ThemeToggle';

interface AppShellProps {
  children: React.ReactNode;
  onHeaderTrash?: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({ children, onHeaderTrash }) => {
  const {
    lang,
    setLang,
    isRtl,
    t,
    currentPage,
    navigate,
    goBack,
    cartCount,
    wishlistIds,
    user,
    guestMode,
    userProfile,
    isAdmin,
    isActiveMerchant,
    unreadNotificationsCount,
    selectedCountry,
    selectedZone,
    needsRegionSelection,
    activeCategories,
    selectDepartment,
    setCategoriesSheetOpen,
    storeConfig,
    searchQuery,
    setSearchQuery,
    toast,
    dismissToast,
    cartToast,
    dismissCartToast,
  } = useStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [headerSearchQuery, setHeaderSearchQuery] = useState(searchQuery || '');
  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const searchPlaceholder = useSearchPlaceholder();
  useHistoryOverlay('mobile-drawer', drawerOpen, () => setDrawerOpen(false));

  const canSwapHeaderToSearch = currentPage === 'home' || currentPage === 'collections';
  const showSearchHeader = canSwapHeaderToSearch && headerScrolled;

  useEffect(() => {
    setHeaderSearchQuery(searchQuery || '');
  }, [searchQuery]);

  useEffect(() => {
    if (!canSwapHeaderToSearch) {
      setHeaderScrolled(false);
      return;
    }

    let rafId: number | null = null;
    const syncScrollState = () => {
      rafId = null;
      const y = window.scrollY || window.pageYOffset || 0;
      const isMobileHome = window.innerWidth < 768 && currentPage === 'home';
      const showAt = isMobileHome ? 240 : 120;
      const hideAt = isMobileHome ? 180 : 70;
      setHeaderScrolled((prev) => {
        if (!prev && y > showAt) return true;
        if (prev && y < hideAt) return false;
        return prev;
      });
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncScrollState);
    };

    syncScrollState();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [canSwapHeaderToSearch, currentPage]);

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    desktopSearchInputRef.current?.blur();
    mobileSearchInputRef.current?.blur();
    setSearchQuery(headerSearchQuery);
    navigate('search', { search: headerSearchQuery });
  };

  if (currentPage === 'splash') {
    return (
      <>
        <OfflineIndicator />
        {children}
        <ToastBanner toast={isAdmin ? toast : null} onDismiss={dismissToast} />
      </>
    );
  }

  const isAuthLocked =
    !isPublicLegalPage(currentPage) &&
    ((Boolean(user) && needsRegionSelection) ||
      (!user && !guestMode) ||
      currentPage === 'auth');
  if (isAuthLocked) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-x-clip">
        <OfflineIndicator />
        <header data-app-header="true" className="sticky top-0 z-40 bg-[var(--bg-card)]/95 backdrop-blur-md border-b border-[var(--border-color)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-3">
            <BrandLogo size="md" />
            <div className="flex items-center gap-2">
              <PWAInstallButton variant="header" />
              <ThemeToggle variant="icon" />
              {storeConfig.allowLanguageSwitch !== false && (
                <div className="inline-flex items-center p-1 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('ar')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'ar'
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    AR
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 relative overflow-x-clip">{children}</main>
        <ToastBanner toast={isAdmin ? toast : null} onDismiss={dismissToast} />
      </div>
    );
  }

  const categoriesBtnLabel = isRtl
    ? storeConfig.categoriesBtnLabelAr?.trim() || 'أقسام صفقة'
    : storeConfig.categoriesBtnLabelEn?.trim() || 'Safqah Categories';
  const rawCategoriesBtnColor = storeConfig.categoriesBtnColor?.trim();
  const categoriesBtnColor =
    rawCategoriesBtnColor && rawCategoriesBtnColor.toUpperCase() !== '#DF1B33'
      ? rawCategoriesBtnColor
      : storeConfig.primaryColor?.trim() || DEFAULT_PRIMARY_COLOR;
  const categoriesBtnOnColor = getContrastTextColor(categoriesBtnColor);

  const pageTitles: Record<string, string> = {
    collections: categoriesBtnLabel,
    product: t.product.specs,
    offer: t.home.featuredDrop,
    location: t.nav.selectLocation,
    search: t.nav.search,
    wishlist: t.nav.wishlist,
    cart: t.nav.cart,
    checkout: t.nav.checkout,
    orders: t.nav.orders,
    profile: t.nav.profile,
    admin: t.nav.admin,
    sell: t.profile.sellOnSafqa,
    merchant: t.profile.merchantDashboard,
    auth: t.nav.account,
    privacy: isRtl ? 'سياسة الخصوصية' : 'Privacy Policy',
    terms: isRtl ? 'شروط الاستخدام' : 'Terms of Use',
    returns: isRtl ? 'الاستبدال والاسترجاع' : 'Returns & Refunds',
    contact: isRtl ? 'عن المتجر والتواصل' : 'About & Contact',
    'delete-account': isRtl ? 'حذف الحساب' : 'Delete Account',
  };

  const isHome = currentPage === 'home';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const activeBrand = (
    isRtl ? storeConfig.brandNameAr ?? 'صفقة' : storeConfig.brandNameEn ?? 'Safqah'
  ).trim();
  const defaultAddr =
    userProfile?.addresses?.find((a) => a.isDefault) || userProfile?.addresses?.[0];
  const activeZoneLabel = selectedZone || defaultAddr?.city || '';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] relative overflow-x-clip">
      <OfflineIndicator />

      {/* Desktop Header */}
      <header data-app-header="true" className="hidden md:block sticky top-0 z-40 bg-[var(--bg-card)]/95 backdrop-blur-md border-b border-[var(--border-color)] overflow-hidden">
        <div className="relative h-[76px] overflow-hidden">
          <div
            className={`h-[200%] w-full transform-gpu will-change-transform transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              showSearchHeader ? '-translate-y-1/2' : 'translate-y-0'
            }`}
          >
          <div
            aria-hidden={showSearchHeader || undefined}
            className={`max-w-7xl mx-auto px-6 lg:px-8 h-1/2 flex items-center justify-between gap-6 ${
              showSearchHeader ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
          {/* Zone 1: Brand Wordmark + Location Pill */}
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)] rounded-md"
              aria-label="Home"
            >
              <BrandLogo size="header" />
            </button>

            <button
              type="button"
              onClick={() => navigate('location')}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              title={t.nav.selectLocation}
            >
              <MapPin className="w-3.5 h-3.5 text-[var(--text-primary)]" />
              <span className="max-w-[180px] truncate">
                {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
                {selectedZone ? ` · ${selectedZone}` : ''}
              </span>
            </button>
          </div>

          {/* Zone 2: Navigation links */}
          <nav className="flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
                currentPage === 'home'
                  ? 'text-[var(--text-primary)] border-[var(--brand-primary)] font-bold'
                  : 'border-transparent hover:text-[var(--text-primary)]'
              }`}
            >
              {t.nav.home}
            </button>
            <SafqaCategoriesButton variant="header" />
            <button
              type="button"
              onClick={() => navigate('search')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
                currentPage === 'search'
                  ? 'text-[var(--text-primary)] border-[var(--brand-primary)] font-bold'
                  : 'border-transparent hover:text-[var(--text-primary)]'
              }`}
            >
              {t.nav.search}
            </button>
            <button
              type="button"
              onClick={() => navigate('orders')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
                currentPage === 'orders'
                  ? 'text-[var(--text-primary)] border-[var(--brand-primary)] font-bold'
                  : 'border-transparent hover:text-[var(--text-primary)]'
              }`}
            >
              {t.nav.orders}
            </button>
            {isActiveMerchant ? (
              <button
                type="button"
                onClick={() => navigate('merchant')}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                  currentPage === 'merchant'
                    ? 'text-[var(--text-primary)] border-[var(--brand-primary)] font-bold'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{t.profile.merchantDashboard}</span>
                {unreadNotificationsCount > 0 && (
                  <span className="min-w-[16px] h-4 px-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('sell')}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
                  currentPage === 'sell'
                    ? 'text-[var(--text-primary)] border-[var(--brand-primary)] font-bold'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.profile.sellOnSafqa}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
                  currentPage === 'admin'
                    ? 'text-[var(--text-primary)] border-[var(--brand-primary)] font-bold'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.nav.admin}
              </button>
            )}
          </nav>

          {/* Zone 3: Action Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" />
            <ThemeToggle variant="icon" />

            {storeConfig.allowLanguageSwitch !== false && (
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
                aria-label="Switch Language"
                className="px-3 py-1.5 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-xs font-bold text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'en' ? 'AR' : 'EN'}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('wishlist')}
              className="relative p-2.5 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-input)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label={t.nav.wishlist}
            >
              <Heart
                className={`w-5 h-5 ${
                  currentPage === 'wishlist' ? 'text-[var(--text-primary)] fill-[var(--brand-primary)]' : ''
                }`}
              />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--brand-primary)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('cart')}
              className="relative p-2.5 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-input)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label={t.nav.cart}
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.55 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold flex items-center justify-center tabular-nums"
                >
                  {cartCount}
                </motion.span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate(user ? 'profile' : 'auth')}
              className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
            >
              <User className="w-3.5 h-3.5" />
              <span>
                {user
                  ? userProfile?.displayName?.split(' ')[0] ||
                    user.displayName?.split(' ')[0] ||
                    t.nav.profile
                  : t.nav.signIn}
              </span>
            </button>
          </div>
          </div>

          {/* Scrolled Desktop Search Bar (follows directly behind main header) */}
          <div
            aria-hidden={!showSearchHeader || undefined}
            className={`max-w-7xl mx-auto px-6 lg:px-8 h-1/2 flex items-center ${
              showSearchHeader ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <form onSubmit={handleHeaderSearchSubmit} className="relative w-full">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              <input
                ref={desktopSearchInputRef}
                type="search"
                tabIndex={showSearchHeader ? 0 : -1}
                value={headerSearchQuery}
                onChange={(e) => setHeaderSearchQuery(e.target.value)}
                aria-label={searchPlaceholder}
                className="w-full h-11 ps-11 pe-10 rounded-full bg-[var(--bg-input)] border border-transparent focus:border-[var(--brand-primary)] focus:bg-[var(--bg-card)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all"
              />
              {!headerSearchQuery && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 start-11 end-10 flex items-center overflow-hidden"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={searchPlaceholder}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="block w-full truncate text-sm text-[var(--text-muted)]"
                    >
                      {searchPlaceholder}
                    </motion.span>
                  </AnimatePresence>
                </div>
              )}
              {headerSearchQuery && (
                <button
                  type="button"
                  tabIndex={showSearchHeader ? 0 : -1}
                  onClick={() => {
                    setHeaderSearchQuery('');
                    desktopSearchInputRef.current?.focus();
                  }}
                  aria-label={isRtl ? 'مسح البحث' : 'Clear search'}
                  className="absolute end-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
          </div>
          </div>
        </div>
      </header>

      {/* Mobile Header */}
      {isHome ? (
        <>
          {/* Non-sticky top portion of the tall yellow mobile header (Row 1 + Location) */}
          <div className="md:hidden relative z-30 px-3.5 sm:px-4 pt-3 pb-px -mb-px bg-[linear-gradient(180deg,#FFB400_0%,#FFD147_100%)] dark:bg-[linear-gradient(180deg,#3A2B0A_0%,#2A200B_100%)]">
            {/* Row 1: Menu | Centered Logo | ThemeToggle + Cart */}
            <div className="relative flex items-center justify-between min-h-[50px]">
              <div className="flex items-center justify-start">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="w-[50px] h-[50px] rounded-[16px] bg-white hover:bg-neutral-50 text-[#111111] border border-black/[0.06] shadow-[0_6px_18px_-10px_rgba(17,17,17,0.22)] dark:bg-[#1D1D26] dark:hover:bg-[#252531] dark:text-[#EDEDED] dark:border-white/[0.12] dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.55)] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
                  aria-label="Open menu"
                >
                  <Menu className="w-5 h-5 stroke-[1.85]" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigate('home')}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[50px] bg-transparent flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] rounded-xl shrink-0"
                aria-label={activeBrand || 'Home'}
              >
                <BrandLogo size="hero" />
              </button>

              <div className="flex items-center justify-end gap-1.5 shrink-0">
                <ThemeToggle variant="heroSquare" />
                <button
                  type="button"
                  onClick={() => navigate('cart')}
                  className="relative w-[50px] h-[50px] rounded-[16px] bg-white hover:bg-neutral-50 text-[#111111] border border-black/[0.06] shadow-[0_6px_18px_-10px_rgba(17,17,17,0.22)] dark:bg-[#1D1D26] dark:hover:bg-[#252531] dark:text-[#EDEDED] dark:border-white/[0.12] dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.55)] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
                  aria-label={t.nav.cart}
                >
                  <ShoppingBag className="w-5 h-5 stroke-[1.85]" />
                  {cartCount > 0 && (
                    <motion.span
                      key={cartCount}
                      initial={{ scale: 0.55 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                      className="absolute -top-1.5 -end-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#111111] text-[#FFB400] dark:bg-[#FFB400] dark:text-[#111111] text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm"
                    >
                      {cartCount}
                    </motion.span>
                  )}
                </button>
              </div>
            </div>

            {/* Row 2: Location Bar (Governorate & Area) */}
            <button
              type="button"
              onClick={() => navigate('location')}
              className="mt-4 w-full h-[50px] px-4 rounded-[16px] bg-white hover:bg-neutral-50 text-[#111111] border border-black/[0.06] shadow-[0_6px_18px_-10px_rgba(17,17,17,0.2)] dark:bg-[#1D1D26] dark:hover:bg-[#252531] dark:text-[#EDEDED] dark:border-white/[0.12] dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.55)] flex items-center justify-between gap-3 transition-all active:scale-[0.99] cursor-pointer"
              aria-label={t.nav.selectLocation}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <MapPin className="w-5 h-5 stroke-[1.85] text-[#111111] dark:text-[#FFB400] shrink-0" />
                <span className="text-[11px] font-semibold text-[#52525B] dark:text-[#A1A1AA] shrink-0">
                  {t.nav.deliverTo}:
                </span>
                <span className="text-sm font-bold text-[#111111] dark:text-[#EDEDED] truncate">
                  {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
                  {activeZoneLabel ? ` · ${activeZoneLabel}` : ''}
                </span>
              </span>
              <ChevronDown className="w-5 h-5 stroke-[1.85] text-[#111111] dark:text-[#EDEDED] shrink-0" />
            </button>
          </div>

          {/* Native Sticky Search Bar — compact, full-width, moves continuously with scroll */}
          <header
            data-app-header="true"
            className="md:hidden sticky top-0 z-40 w-full px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 bg-[linear-gradient(180deg,#FFD147_0%,#FFE08A_100%)] dark:bg-[linear-gradient(180deg,#2A200B_0%,#1F1B14_100%)] border-b border-black/[0.06] dark:border-[#FFB400]/20 shadow-[0_6px_18px_-10px_rgba(17,17,17,0.2)] dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.55)] transform-gpu will-change-transform"
          >
            <form onSubmit={handleHeaderSearchSubmit} className="relative w-full">
              <Search className="w-[18px] h-[18px] stroke-[1.85] text-[#111111] dark:text-[#FFB400] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              <input
                ref={mobileSearchInputRef}
                type="search"
                value={headerSearchQuery}
                onChange={(e) => setHeaderSearchQuery(e.target.value)}
                aria-label={searchPlaceholder}
                className="w-full h-[40px] ps-10 pe-9 rounded-[12px] bg-white border border-black/[0.06] shadow-[0_3px_10px_-6px_rgba(17,17,17,0.16)] text-[13px] font-medium text-[#111111] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#111111]/15 dark:bg-[#1D1D26] dark:border-white/[0.12] dark:text-[#EDEDED] dark:focus:ring-[#FFB400]/45 transition-all"
              />
              {!headerSearchQuery && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 start-10 end-9 flex items-center overflow-hidden"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={searchPlaceholder}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="block w-full truncate text-[13px] text-[#71717A] dark:text-[#848494]"
                    >
                      {searchPlaceholder}
                    </motion.span>
                  </AnimatePresence>
                </div>
              )}
              {headerSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setHeaderSearchQuery('');
                    mobileSearchInputRef.current?.focus();
                  }}
                  aria-label={isRtl ? 'مسح البحث' : 'Clear search'}
                  className="absolute end-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-[10px] hover:bg-neutral-100 dark:hover:bg-white/10 text-[#111111] dark:text-[#EDEDED] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[1.85]" />
                </button>
              )}
            </form>
          </header>

          {/* Ambient Gradient Fade Dissolving from #FFE08A into Page Background */}
          <div
            aria-hidden="true"
            className="md:hidden relative z-20 h-[28px] pointer-events-none bg-[linear-gradient(180deg,rgba(255,224,138,0.68)_0%,rgba(255,224,138,0.28)_50%,rgba(255,224,138,0)_100%)] dark:bg-[linear-gradient(180deg,rgba(255,180,0,0.16)_0%,rgba(255,180,0,0.06)_50%,rgba(18,18,23,0)_100%)]"
          />
        </>
      ) : (
        <header data-app-header="true" className="md:hidden sticky top-0 z-40 bg-[var(--bg-card)]/95 backdrop-blur-md border-b border-[var(--border-color)] overflow-hidden">
          <div className="relative h-[68px] overflow-hidden">
            <div
              className={`h-[200%] w-full transform-gpu will-change-transform transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                showSearchHeader ? '-translate-y-1/2' : 'translate-y-0'
              }`}
            >
              <div
                aria-hidden={showSearchHeader || undefined}
                className={`px-4 h-1/2 flex items-center justify-between gap-2 ${
                  showSearchHeader ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
              >
                <button
                  type="button"
                  onClick={goBack}
                  className="w-10 h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
                  aria-label="Go back"
                >
                  <BackIcon className="w-5 h-5" />
                </button>

                <div className="flex items-center justify-center min-w-0">
                  <h1 className="font-display font-bold text-base text-[var(--text-primary)] truncate max-w-[180px]">
                    {pageTitles[currentPage] || activeBrand}
                  </h1>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <ThemeToggle variant="icon" className="!w-9 !h-9" />
                  {currentPage === 'collections' ? (
                    <button
                      type="button"
                      onClick={() => navigate('search')}
                      className="w-10 h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                      aria-label="Search products"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  ) : (currentPage === 'cart' || currentPage === 'wishlist') && onHeaderTrash ? (
                    <button
                      type="button"
                      onClick={onHeaderTrash}
                      className="w-10 h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                      aria-label="Clear items"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : currentPage === 'profile' ? (
                    <button
                      type="button"
                      onClick={() => navigate('profile', { profileSubView: 'settings' })}
                      className="w-10 h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                      aria-label="Account settings"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('cart')}
                      className="relative w-10 h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                      aria-label="Shopping bag"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {cartCount > 0 && (
                        <motion.span
                          key={cartCount}
                          initial={{ scale: 0.55 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                          className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold flex items-center justify-center tabular-nums"
                        >
                          {cartCount}
                        </motion.span>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Scrolled Mobile Search Bar (follows directly behind main header) */}
              <div
                aria-hidden={!showSearchHeader || undefined}
                className={`px-4 h-1/2 flex items-center ${
                  showSearchHeader ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <form onSubmit={handleHeaderSearchSubmit} className="relative w-full">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                  <input
                    ref={mobileSearchInputRef}
                    type="search"
                    tabIndex={showSearchHeader ? 0 : -1}
                    value={headerSearchQuery}
                    onChange={(e) => setHeaderSearchQuery(e.target.value)}
                    aria-label={searchPlaceholder}
                    className="w-full h-11 ps-11 pe-10 rounded-full bg-[var(--bg-input)] border border-transparent focus:border-[var(--brand-primary)] focus:bg-[var(--bg-card)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-all"
                  />
                  {!headerSearchQuery && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 start-11 end-10 flex items-center overflow-hidden"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={searchPlaceholder}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                          className="block w-full truncate text-xs sm:text-sm text-[var(--text-muted)]"
                        >
                          {searchPlaceholder}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  )}
                  {headerSearchQuery && (
                    <button
                      type="button"
                      tabIndex={showSearchHeader ? 0 : -1}
                      onClick={() => {
                        setHeaderSearchQuery('');
                        mobileSearchInputRef.current?.focus();
                      }}
                      aria-label={isRtl ? 'مسح البحث' : 'Clear search'}
                      className="absolute end-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </form>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Mobile Slide-Out Menu Drawer (GPU-composited 90fps fast slide) */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            key="mobile-drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed inset-0 z-50 md:hidden"
          >
            <div
              className="absolute inset-0 bg-black/45"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: isRtl ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: isRtl ? '100%' : '-100%' }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              style={{ contain: 'layout paint style' }}
              className="relative w-72 max-w-[82vw] h-full bg-[var(--bg-card)] border-e border-[var(--border-color)] p-6 flex flex-col justify-between shadow-2xl overflow-y-auto overscroll-contain transform-gpu will-change-transform"
            >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <BrandLogo size="md" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('location');
                }}
                className="w-full px-4 py-2.5 rounded-2xl bg-[var(--bg-input)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[var(--text-primary)]" />
                  <span>{t.nav.deliverTo}</span>
                </span>
                <span className="truncate max-w-[140px]">
                  {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
                  {selectedZone ? ` · ${selectedZone}` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setCategoriesSheetOpen(true);
                }}
                style={{ backgroundColor: categoriesBtnColor, color: categoriesBtnOnColor }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-full text-sm font-bold shadow-sm cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <LayoutGrid className="w-4 h-4 shrink-0" />
                  <span className="truncate">{categoriesBtnLabel}</span>
                </span>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full tabular-nums ${
                    categoriesBtnOnColor === '#121211' ? 'bg-black/15' : 'bg-white/20'
                  }`}
                >
                  {activeCategories.length}
                </span>
              </button>

              <div className="space-y-1">
                {[
                  { label: t.nav.home, page: 'home' as const, icon: Home },
                  { label: t.nav.search, page: 'search' as const, icon: Search },
                  { label: t.nav.wishlist, page: 'wishlist' as const, icon: Heart },
                  { label: t.nav.cart, page: 'cart' as const, icon: ShoppingBag },
                  { label: t.nav.orders, page: 'orders' as const, icon: Package },
                  { label: t.nav.profile, page: 'profile' as const, icon: User },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.page}
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        navigate(item.page);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-colors cursor-pointer ${
                        currentPage === item.page
                          ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-input)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                {isActiveMerchant ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('merchant');
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                      currentPage === 'merchant'
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'text-[var(--text-primary)] bg-[var(--bg-input)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Store className="w-4 h-4" />
                      <span>{t.profile.merchantDashboard}</span>
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold tabular-nums">
                        {unreadNotificationsCount}
                      </span>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('sell');
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                      currentPage === 'sell'
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'text-[var(--text-primary)] bg-[var(--bg-input)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>{t.profile.sellOnSafqa}</span>
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('admin');
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-colors cursor-pointer ${
                      currentPage === 'admin'
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'text-[var(--text-primary)] bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary)]/30'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t.profile.adminStudio}</span>
                  </button>
                )}
              </div>

              {/* زر تثبيت التطبيق */}
              <PWAInstallButton variant="row" onAfterAction={() => setDrawerOpen(false)} />

              {/* تبديل الوضع الداكن / الفاتح */}
              <ThemeToggle variant="row" />

              {/* Mobile Language Switch */}
              {storeConfig.allowLanguageSwitch !== false && (
                <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--bg-input)]">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`py-2 rounded-full text-xs font-bold cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('ar')}
                    className={`py-2 rounded-full text-xs font-bold cursor-pointer ${
                      lang === 'ar'
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    العربية
                  </button>
                </div>
              )}

              {/* Legal & Policies Links */}
              <div className="pt-3 border-t border-[var(--border-color)] space-y-1">
                <p className="px-2 text-[11px] font-bold text-[var(--text-muted)]">
                  {isRtl ? 'السياسات والتواصل' : 'Policies & Contact'}
                </p>
                {LEGAL_NAV_ITEMS.map((item) => (
                  <a
                    key={item.page}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      setDrawerOpen(false);
                      navigate(item.page);
                    }}
                    className={`block px-3 py-2 rounded-xl text-xs font-medium hover:bg-[var(--bg-hover)] transition-colors ${
                      item.page === 'delete-account'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {isRtl ? item.labelAr : item.labelEn}
                  </a>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-color)]">
              {user ? (
                <div className="text-xs text-[var(--text-muted)]">
                  {t.nav.signedInAs}{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {(!isSyntheticPhoneEmail(user.email) ? user.email : '') ||
                      userProfile?.phone ||
                      user.phoneNumber ||
                      userProfile?.displayName}
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate('auth');
                  }}
                  className="w-full py-3 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
                >
                  {t.nav.signInRegister}
                </button>
              )}
            </div>
          </motion.aside>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12 relative overflow-x-clip">
        {userProfile?.blocked && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3">
            <div className="rounded-2xl border border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {isRtl
                  ? 'تم تقييد هذا الحساب. لا يمكنك إنشاء طلبات أو إرسال تقييمات أو بلاغات جديدة حالياً. تواصل مع الدعم للمساعدة.'
                  : 'This account is restricted. You cannot place orders or submit new reviews or reports right now. Please contact support.'}
                {userProfile.blockedReason ? ` (${userProfile.blockedReason})` : ''}
              </span>
            </div>
          </div>
        )}
        {children}
      </main>

      {/* Clean Desktop Footer */}
      <footer className="hidden md:block relative z-10 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]/95 backdrop-blur-xs mt-auto">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <BrandLogo size="md" />
            <div className="text-xs text-[var(--text-muted)] space-y-0.5 text-center sm:text-start">
              <p>{t.nav.footerTagline}</p>
              {(storeConfig.contactEmail || storeConfig.contactPhone) && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  {[storeConfig.contactEmail, storeConfig.contactPhone, storeConfig.contactAddress]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-[var(--text-secondary)]">
            {activeCategories.slice(0, 4).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectDepartment(cat.id, { navigateTo: 'collections' })}
                className="hover:text-[var(--text-primary)] cursor-pointer"
              >
                {isRtl ? cat.nameAr : cat.nameEn}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('orders')}
              className="hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t.nav.trackOrders}
            </button>
            <button
              type="button"
              onClick={() => navigate('profile', { profileSubView: 'support' })}
              className="hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t.nav.support}
            </button>
            {LEGAL_NAV_ITEMS.map((item) => (
              <a
                key={item.page}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.page);
                }}
                className={`hover:text-[var(--text-primary)] transition-colors ${
                  item.page === 'delete-account'
                    ? 'text-red-600/90 dark:text-red-400/90 hover:text-red-600'
                    : ''
                }`}
              >
                {isRtl ? item.labelAr : item.labelEn}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
            {(() => {
              const igHref = sanitizeHttpUrl(storeConfig.socialLinks?.instagram);
              return igHref ? (
                <a
                  href={igHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  Instagram
                </a>
              ) : null;
            })()}
            {storeConfig.socialLinks?.whatsapp &&
              (() => {
                const waRaw = storeConfig.socialLinks.whatsapp.trim();
                const waDigits = extractWhatsAppDigits(waRaw);
                const waHref = /^https?:\/\//i.test(waRaw)
                  ? waRaw
                  : waDigits
                  ? `https://wa.me/${waDigits}`
                  : '';
                return waHref ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--brand-ink)]"
                  >
                    WhatsApp
                  </a>
                ) : null;
              })()}
            {activeBrand && (
              <span>
                © {new Date().getFullYear()} {activeBrand}
              </span>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Navigation Bar & Categories Bottom Sheet */}
      {currentPage !== 'product' && currentPage !== 'checkout' && <LiquidBottomNav />}
      <SafqaCategoriesSheet />

      <CartToastBanner
        cartToast={cartToast}
        cartCount={cartCount}
        hasBottomNav={currentPage !== 'product' && currentPage !== 'checkout'}
        onDismiss={dismissCartToast}
        onViewCart={() => {
          dismissCartToast();
          navigate('cart');
        }}
        isRtl={isRtl}
      />

      <ToastBanner
        toast={isAdmin ? toast : null}
        onDismiss={dismissToast}
        hasBottomNav={currentPage !== 'product' && currentPage !== 'checkout'}
      />
    </div>
  );
};

const CartToastBanner: React.FC<{
  cartToast: CartToastData | null;
  cartCount: number;
  hasBottomNav: boolean;
  onDismiss: () => void;
  onViewCart: () => void;
  isRtl: boolean;
}> = ({ cartToast, cartCount, hasBottomNav, onDismiss, onViewCart, isRtl }) => {
  const formattedCount = cartCount.toLocaleString(isRtl ? 'ar-EG' : 'en-US');

  return (
    <AnimatePresence>
      {cartToast && (
        <motion.div
          key={cartToast.id}
          initial={{ opacity: 0, y: 36, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 48, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          drag="y"
          dragSnapToOrigin
          dragConstraints={{ top: 0, bottom: 140 }}
          dragElastic={{ top: 0.04, bottom: 0.55 }}
          onDragEnd={(_, info) => {
            if (info.offset.y > 42 || info.velocity.y > 300) {
              onDismiss();
            }
          }}
          className={`fixed inset-x-3 md:inset-x-auto ${
            isRtl ? 'md:left-6' : 'md:right-6'
          } md:w-[390px] z-[60] pointer-events-none flex justify-center ${
            hasBottomNav
              ? 'bottom-[calc(106px+env(safe-area-inset-bottom))] md:bottom-6'
              : 'bottom-[calc(16px+env(safe-area-inset-bottom))] md:bottom-6'
          }`}
        >
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-auto w-full rounded-full bg-white dark:bg-[#1D1D26] border border-black/10 dark:border-white/12 shadow-[0_14px_34px_rgba(18,18,17,0.16)] dark:shadow-[0_16px_42px_rgba(0,0,0,0.55)] flex items-center gap-3 touch-pan-x select-none ${
              isRtl ? 'pr-2 pl-1.5' : 'pl-2 pr-1.5'
            } py-1.5`}
          >
            {/* Round 48px Product Thumbnail */}
            <div className="w-12 h-12 rounded-full bg-white shrink-0 overflow-hidden border border-black/8 dark:border-white/15">
              <SneakerImage
                src={cartToast.productImage}
                alt={cartToast.productName}
                fallbackLabel=""
                hideBadge
                noDim
                className="w-full h-full object-contain"
              />
            </div>

            {/* Confirmation & Product Name */}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 leading-tight truncate">
                {isRtl ? 'اتضاف للسلة' : 'Added to cart'}
              </p>
              <p className="font-display font-bold text-xs sm:text-sm text-[#121211] dark:text-[#EDEDED] truncate leading-snug mt-0.5">
                {cartToast.productName}
              </p>
            </div>

            {/* Round 56px #FEB401 Cart Button with Black Count Badge */}
            <motion.button
              type="button"
              onClick={onViewCart}
              aria-label={isRtl ? 'فتح السلة' : 'Open cart'}
              initial={{ scale: 0.55 }}
              animate={{ scale: [0.55, 1.14, 0.96, 1] }}
              transition={{ duration: 0.45, ease: 'easeOut', delay: 0.08 }}
              whileTap={{ scale: 0.9 }}
              className="relative w-14 h-14 rounded-full bg-[#FEB401] hover:bg-[#E5A100] text-[#121211] shrink-0 flex items-center justify-center shadow-md cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-5 h-5" strokeWidth={2.4} />
              <span
                className={`absolute -top-0.5 ${
                  isRtl ? '-left-0.5' : '-right-0.5'
                } min-w-[20px] h-[20px] px-1 rounded-full bg-[#121211] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums ring-2 ring-[#FEB401] leading-none`}
              >
                {formattedCount}
              </span>
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const ToastBanner: React.FC<{
  toast: { id: number; type: 'success' | 'error' | 'info'; text: string } | null;
  onDismiss: () => void;
  hasBottomNav?: boolean;
}> = ({ toast, onDismiss, hasBottomNav = false }) => {
  const styles = toast
    ? {
        success: 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-950/25',
        error: 'bg-red-600 text-white border-red-500 shadow-red-950/30',
        info: 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-[var(--border-strong)] shadow-black/25',
      }[toast.type]
    : '';

  const Icon =
    toast?.type === 'success' ? CheckCircle2 : toast?.type === 'error' ? AlertCircle : Info;

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className={`fixed right-4 sm:right-6 z-[100] pointer-events-none max-w-[min(24rem,calc(100vw-2rem))] w-auto min-w-[240px] ${
            hasBottomNav
              ? 'bottom-[calc(106px+env(safe-area-inset-bottom))] md:bottom-6'
              : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-6'
          }`}
        >
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-2xl shadow-2xl border text-sm font-semibold w-full backdrop-blur-md transition-all ${styles}`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed break-words whitespace-pre-line">{toast.text}</span>
            <button
              type="button"
              onClick={onDismiss}
              className="opacity-80 hover:opacity-100 cursor-pointer p-0.5 shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

