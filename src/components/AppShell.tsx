import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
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
  Sparkles,
  Store,
  Trash2,
  TrendingDown,
  User,
  X,
} from 'lucide-react';
import { CartToastData, useHistoryOverlay, useStore } from '../context/StoreContext';
import { AlertToastItem } from '../types/store';
import { DEFAULT_PRIMARY_COLOR, getContrastTextColor } from '../utils/brandTheme';
import { extractWhatsAppDigits, isSyntheticPhoneEmail } from '../utils/whatsapp';
import { BrandLogo } from './BrandLogo';
import { LiquidBottomNav } from './LiquidBottomNav';
import { NotificationsDrawer } from './NotificationsDrawer';
import { SafqaCategoriesButton } from './SafqaCategoriesButton';
import { SafqaCategoriesSheet } from './SafqaCategoriesSheet';
import { SneakerImage } from './SneakerImage';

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
    setNotificationsDrawerOpen,
    selectedCountry,
    selectedZone,
    needsRegionSelection,
    activeCategories,
    selectDepartment,
    setCategoriesSheetOpen,
    storeConfig,
    toast,
    dismissToast,
    cartToast,
    dismissCartToast,
    alertToasts,
    dismissAlertToast,
  } = useStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  useHistoryOverlay('mobile-drawer', drawerOpen, () => setDrawerOpen(false));

  if (currentPage === 'splash') {
    return (
      <>
        {children}
        <ToastBanner toast={toast} onDismiss={dismissToast} />
      </>
    );
  }

  const isAuthLocked =
    (Boolean(user) && needsRegionSelection) ||
    (!user && !guestMode) ||
    currentPage === 'auth';
  if (isAuthLocked) {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[var(--brand-ink)]">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <BrandLogo size="sm" />
            {storeConfig.allowLanguageSwitch !== false && (
              <div className="inline-flex items-center p-1 rounded-full bg-[var(--brand-input-bg)] border border-neutral-200/70">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    lang === 'en' ? 'bg-[var(--brand-ink)] text-white' : 'text-neutral-600'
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
                      : 'text-neutral-600'
                  }`}
                >
                  AR
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <ToastBanner toast={toast} onDismiss={dismissToast} />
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
  };

  const isHome = currentPage === 'home';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const activeBrand = isRtl
    ? storeConfig.brandNameAr || 'صفقة'
    : storeConfig.brandNameEn || 'Safqah';

  return (
    <div className="min-h-screen flex flex-col bg-white text-[var(--brand-ink)] relative">

      {/* Desktop Header */}
      <header className="hidden md:block sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark + Location Pill */}
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)] rounded-md"
              aria-label="Safqah · صفقة Home"
            >
              <BrandLogo size="sm" />
            </button>

            <button
              type="button"
              onClick={() => navigate('location')}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--brand-input-bg)] hover:bg-neutral-200/70 text-xs font-semibold text-[var(--brand-ink)] transition-colors cursor-pointer"
              title={t.nav.selectLocation}
            >
              <MapPin className="w-3.5 h-3.5 text-[var(--brand-ink)]" />
              <span>{selectedCountry.flag}</span>
              <span className="max-w-[180px] truncate">
                {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
                {selectedZone ? ` · ${selectedZone}` : ''}
              </span>
            </button>
          </div>

          {/* Zone 2: Navigation links */}
          <nav className="flex items-center gap-6 text-sm font-medium text-neutral-600">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
                currentPage === 'home'
                  ? 'text-[var(--brand-ink)] border-[var(--brand-primary)] font-bold'
                  : 'border-transparent hover:text-[var(--brand-ink)]'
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
                  ? 'text-[var(--brand-ink)] border-[var(--brand-primary)] font-bold'
                  : 'border-transparent hover:text-[var(--brand-ink)]'
              }`}
            >
              {t.nav.search}
            </button>
            <button
              type="button"
              onClick={() => navigate('orders')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
                currentPage === 'orders'
                  ? 'text-[var(--brand-ink)] border-[var(--brand-primary)] font-bold'
                  : 'border-transparent hover:text-[var(--brand-ink)]'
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
                    ? 'text-[var(--brand-ink)] border-[var(--brand-primary)] font-bold'
                    : 'border-transparent text-neutral-700 hover:text-[var(--brand-ink)]'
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
                    ? 'text-[var(--brand-ink)] border-[var(--brand-primary)] font-bold'
                    : 'border-transparent text-neutral-700 hover:text-[var(--brand-ink)]'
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
                    ? 'text-[var(--brand-ink)] border-[var(--brand-primary)] font-bold'
                    : 'border-transparent text-neutral-700 hover:text-[var(--brand-ink)]'
                }`}
              >
                {t.nav.admin}
              </button>
            )}
          </nav>

          {/* Zone 3: Action Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            {storeConfig.allowLanguageSwitch !== false && (
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
                aria-label="Switch Language"
                className="px-3 py-1.5 rounded-full bg-[var(--brand-input-bg)] hover:bg-neutral-200 text-xs font-bold text-[var(--brand-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'en' ? 'AR' : 'EN'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotificationsDrawerOpen(true)}
              className="relative p-2.5 rounded-full text-neutral-700 hover:bg-[var(--brand-input-bg)] transition-colors cursor-pointer"
              aria-label={t.notifications.openDrawer}
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <motion.span
                  key={unreadNotificationsCount}
                  initial={{ scale: 0.55 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold flex items-center justify-center tabular-nums"
                >
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </motion.span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('wishlist')}
              className="relative p-2.5 rounded-full text-neutral-700 hover:bg-[var(--brand-input-bg)] transition-colors cursor-pointer"
              aria-label={t.nav.wishlist}
            >
              <Heart
                className={`w-5 h-5 ${
                  currentPage === 'wishlist' ? 'text-[var(--brand-ink)] fill-[var(--brand-primary)]' : ''
                }`}
              />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--brand-primary)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('cart')}
              className="relative p-2.5 rounded-full text-neutral-700 hover:bg-[var(--brand-input-bg)] transition-colors cursor-pointer"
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
              className="px-4 py-2 rounded-full bg-[var(--brand-ink)] text-white text-xs font-bold hover:bg-[var(--brand-ink-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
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
      </header>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="px-4 h-14 flex items-center justify-between">
          {isHome ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={goBack}
              className="w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
              aria-label="Go back"
            >
              <BackIcon className="w-5 h-5" />
            </button>
          )}

          <div className="flex items-center justify-center">
            {isHome ? (
              <BrandLogo size="sm" />
            ) : (
              <h1 className="font-display font-bold text-base text-[#111114] truncate max-w-[200px]">
                {pageTitles[currentPage] || activeBrand}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNotificationsDrawerOpen(true)}
              className="relative w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
              aria-label={t.notifications.openDrawer}
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <motion.span
                  key={unreadNotificationsCount}
                  initial={{ scale: 0.55 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold flex items-center justify-center tabular-nums"
                >
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </motion.span>
              )}
            </button>

            {currentPage === 'collections' ? (
              <button
                type="button"
                onClick={() => navigate('search')}
                className="w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
                aria-label="Search products"
              >
                <Search className="w-4 h-4" />
              </button>
            ) : (currentPage === 'cart' || currentPage === 'wishlist') && onHeaderTrash ? (
              <button
                type="button"
                onClick={onHeaderTrash}
                className="w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
                aria-label="Clear items"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : currentPage === 'profile' ? (
              <button
                type="button"
                onClick={() => navigate('profile', { profileSubView: 'settings' })}
                className="w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
                aria-label="Account settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('cart')}
                className="relative w-10 h-10 rounded-full border border-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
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
      </header>

      {/* Mobile Slide-Out Menu Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full bg-white p-6 flex flex-col justify-between shadow-2xl overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <BrandLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-full hover:bg-neutral-100 cursor-pointer"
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
                className="w-full px-4 py-2.5 rounded-2xl bg-[var(--brand-input-bg)] text-xs font-semibold text-[var(--brand-ink)] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[var(--brand-ink)]" />
                  <span>{t.nav.deliverTo}</span>
                </span>
                <span className="truncate max-w-[140px]">
                  {selectedCountry.flag}{' '}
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
                          : 'text-neutral-700 hover:bg-[var(--brand-input-bg)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setNotificationsDrawerOpen(true);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-bold text-neutral-700 hover:bg-[var(--brand-input-bg)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Bell className="w-4 h-4" />
                    <span>{t.notifications.title}</span>
                  </span>
                  {unreadNotificationsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-extrabold tabular-nums">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>

                {isActiveMerchant ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('merchant');
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                      currentPage === 'merchant'
                        ? 'bg-[var(--brand-ink)] text-white'
                        : 'text-[var(--brand-ink)] bg-[var(--brand-input-bg)] hover:bg-neutral-200'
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
                        ? 'bg-[var(--brand-ink)] text-white'
                        : 'text-[var(--brand-ink)] bg-[var(--brand-input-bg)] hover:bg-neutral-200'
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
                        ? 'bg-[var(--brand-ink)] text-white'
                        : 'text-[var(--brand-ink)] bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary)]/30'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t.profile.adminStudio}</span>
                  </button>
                )}
              </div>

              {/* Mobile Language Switch */}
              {storeConfig.allowLanguageSwitch !== false && (
                <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--brand-input-bg)]">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`py-2 rounded-full text-xs font-bold cursor-pointer ${
                      lang === 'en' ? 'bg-[var(--brand-ink)] text-white' : 'text-neutral-600'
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
                        : 'text-neutral-600'
                    }`}
                  >
                    العربية
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-neutral-100">
              {user ? (
                <div className="text-xs text-neutral-500">
                  {t.nav.signedInAs}{' '}
                  <span className="font-semibold text-neutral-900">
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
                  className="w-full py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
                >
                  {t.nav.signInRegister}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-28 md:pb-12 relative z-10">{children}</main>

      {/* Clean Desktop Footer */}
      <footer className="hidden md:block relative z-10 border-t border-neutral-100 bg-[#FAFAFB]/95 backdrop-blur-xs mt-auto">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <BrandLogo size="sm" />
            <div className="text-xs text-neutral-500 space-y-0.5 text-center sm:text-start">
              <p>{t.nav.footerTagline}</p>
              {(storeConfig.contactEmail || storeConfig.contactPhone) && (
                <p className="text-[11px] text-neutral-400">
                  {[storeConfig.contactEmail, storeConfig.contactPhone, storeConfig.contactAddress]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-neutral-600">
            {activeCategories.slice(0, 4).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectDepartment(cat.id, { navigateTo: 'collections' })}
                className="hover:text-[#111114] cursor-pointer"
              >
                {isRtl ? cat.nameAr : cat.nameEn}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('orders')}
              className="hover:text-[#111114] cursor-pointer"
            >
              {t.nav.trackOrders}
            </button>
            <button
              type="button"
              onClick={() => navigate('profile', { profileSubView: 'support' })}
              className="hover:text-[#111114] cursor-pointer"
            >
              {t.nav.support}
            </button>
          </div>

          <div className="flex items-center gap-4 text-xs text-neutral-400">
            {storeConfig.socialLinks?.instagram && (
              <a
                href={storeConfig.socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--brand-ink)]"
              >
                Instagram
              </a>
            )}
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
            <span>
              © {new Date().getFullYear()} {activeBrand}
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile Navigation Bar, Categories Sheet & Notifications Drawer */}
      {currentPage !== 'product' && currentPage !== 'checkout' && <LiquidBottomNav />}
      <SafqaCategoriesSheet />
      <NotificationsDrawer />

      <AlertToastStack
        toasts={alertToasts}
        hasCartToast={Boolean(cartToast)}
        onDismiss={dismissAlertToast}
        onAction={(item) => {
          dismissAlertToast(item.id);
          if (item.actionPage === 'product' && item.actionProductId) {
            navigate('product', {
              productId: item.actionProductId,
              layoutOrigin: 'toast',
            });
          } else if (item.actionPage === 'offer' && item.actionOfferId) {
            navigate('offer', { offerId: item.actionOfferId });
          } else if (item.actionPage) {
            navigate(item.actionPage);
          }
        }}
      />

      <CartToastBanner
        cartToast={cartToast}
        onDismiss={dismissCartToast}
        onViewCart={() => {
          dismissCartToast();
          navigate('cart');
        }}
        isRtl={isRtl}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </div>
  );
};

const CartToastBanner: React.FC<{
  cartToast: CartToastData | null;
  onDismiss: () => void;
  onViewCart: () => void;
  isRtl: boolean;
}> = ({ cartToast, onDismiss, onViewCart, isRtl }) => {
  return (
    <AnimatePresence>
      {cartToast && (
        <motion.div
          key={cartToast.id}
          initial={{ opacity: 0, y: 40, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 28, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 360, damping: 26 }}
          className="fixed bottom-24 md:bottom-6 inset-x-4 md:inset-x-auto md:end-6 z-[60] md:w-[410px] pointer-events-none flex justify-center md:justify-end"
        >
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto w-full bg-[#111114] text-white rounded-3xl p-3.5 shadow-[0_18px_44px_rgba(0,0,0,0.28)] border border-white/10 flex items-center gap-3"
          >
            {/* Product Thumbnail */}
            <div className="relative w-12 h-12 rounded-2xl bg-[#F5F5F7] shrink-0 overflow-hidden">
              <SneakerImage
                src={cartToast.productImage}
                alt={cartToast.productName}
                className="w-full h-full object-cover"
              />
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 20, delay: 0.08 }}
                className="absolute bottom-0.5 end-0.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-[#111114]"
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </motion.span>
            </div>

            {/* Product Details & Confirmation */}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-emerald-400 truncate">
                {cartToast.message}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                  {cartToast.productName}
                </span>
                <span className="text-xs font-extrabold text-white/80 tabular-nums shrink-0">
                  {cartToast.formattedPrice}
                </span>
              </div>
            </div>

            {/* Action & Dismiss */}
            <div className="flex items-center gap-1.5 shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onViewCart}
                className="px-3.5 py-2 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer"
              >
                {isRtl ? 'عرض السلة' : 'View Cart'}
              </motion.button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss notification"
                className="w-8 h-8 rounded-full hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const ToastBanner: React.FC<{
  toast: { id: number; type: 'success' | 'error' | 'info'; text: string } | null;
  onDismiss: () => void;
}> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const styles = {
    success: 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-950/25',
    error: 'bg-red-600 text-white border-red-500 shadow-red-950/30',
    info: 'bg-[var(--brand-ink)] text-white border-neutral-800 shadow-black/25',
  }[toast.type];

  const Icon =
    toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center p-4">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto flex items-start gap-3 px-5 py-4 rounded-2xl shadow-2xl border text-sm font-semibold max-w-md w-full backdrop-blur-md transition-all ${styles}`}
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
    </div>
  );
};

const AlertToastCard: React.FC<{
  item: AlertToastItem;
  onDismiss: (id: string) => void;
  onAction: (item: AlertToastItem) => void;
}> = ({ item, onDismiss, onAction }) => {
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (hovered) return;
    const timer = window.setTimeout(() => {
      onDismiss(item.id);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [hovered, item.id, onDismiss]);

  const categoryStyle = (() => {
    if (item.category === 'price_drop') {
      return {
        accent: 'bg-emerald-500 text-white',
        labelColor: 'text-emerald-400',
        Icon: TrendingDown,
      };
    }
    if (item.category === 'promotion') {
      return {
        accent: 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]',
        labelColor: 'text-[var(--brand-primary)]',
        Icon: Sparkles,
      };
    }
    if (item.category === 'order_update') {
      return {
        accent: 'bg-sky-500 text-white',
        labelColor: 'text-sky-400',
        Icon: Package,
      };
    }
    return {
      accent: 'bg-neutral-600 text-white',
      labelColor: 'text-neutral-300',
      Icon: Bell,
    };
  })();

  const Icon = categoryStyle.Icon;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 28, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      role="status"
      aria-live="polite"
      className="pointer-events-auto w-full bg-[#111114]/95 backdrop-blur-md text-white rounded-2xl p-3.5 shadow-[0_18px_44px_rgba(0,0,0,0.28)] border border-white/10 flex items-center gap-3"
    >
      {/* Thumbnail or category icon */}
      {item.image ? (
        <div className="relative w-12 h-12 rounded-xl bg-[#F5F5F7] shrink-0 overflow-hidden">
          <SneakerImage
            src={item.image}
            alt={item.title}
            className="w-full h-full object-cover"
          />
          <span
            className={`absolute bottom-0.5 end-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-[#111114] ${categoryStyle.accent}`}
          >
            <Icon className="w-2.5 h-2.5" />
          </span>
        </div>
      ) : (
        <div
          className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${categoryStyle.accent}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      )}

      {/* Copy */}
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {item.badgeText && (
            <span
              className={`text-[10px] font-extrabold uppercase tracking-wide shrink-0 ${categoryStyle.labelColor}`}
            >
              {item.badgeText}
            </span>
          )}
          <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
            {item.title}
          </p>
        </div>
        <p className="text-[11px] text-white/75 line-clamp-2 leading-snug">{item.message}</p>
      </div>

      {/* CTA & Dismiss */}
      <div className="flex items-center gap-1 shrink-0">
        {item.actionLabel && item.actionPage && (
          <button
            type="button"
            onClick={() => onAction(item)}
            className="px-3 py-2 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer"
          >
            {item.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          aria-label="Dismiss alert"
          className="w-8 h-8 rounded-full hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
};

const AlertToastStack: React.FC<{
  toasts: AlertToastItem[];
  hasCartToast: boolean;
  onDismiss: (id: string) => void;
  onAction: (item: AlertToastItem) => void;
}> = ({ toasts, hasCartToast, onDismiss, onAction }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className={`fixed inset-x-4 md:inset-x-auto md:end-6 z-[58] md:w-[410px] pointer-events-none flex flex-col gap-2.5 transition-all ${
        hasCartToast ? 'bottom-44 md:bottom-24' : 'bottom-24 md:bottom-6'
      }`}
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => (
          <AlertToastCard
            key={item.id}
            item={item}
            onDismiss={onDismiss}
            onAction={onAction}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

