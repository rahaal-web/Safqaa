import React, { useEffect } from 'react';
import { ArrowLeft, ArrowRight, LogIn, ShoppingBag, Sparkles, UserPlus } from 'lucide-react';
import { motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { isVerifiedBootstrappedAdmin } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle } from './ThemeToggle';

export const SplashScreen: React.FC = () => {
  const {
    navigate,
    lang,
    setLang,
    user,
    needsRegionSelection,
    enterAsGuest,
    exitGuestMode,
    setAuthInitialMode,
    authSettings,
    storeConfig,
    isRtl,
    t,
  } = useStore();

  const EnterArrow = isRtl ? ArrowLeft : ArrowRight;

  // لا تعرض شاشة الترحيب أبداً للمستخدم المسجّل دخوله
  useEffect(() => {
    if (user) {
      const target = isVerifiedBootstrappedAdmin(user)
        ? 'admin'
        : needsRegionSelection
        ? 'auth'
        : 'home';
      navigate(target, { replace: true });
    }
  }, [navigate, needsRegionSelection, user]);

  const handleGoAuth = (mode: 'login' | 'register') => {
    exitGuestMode();
    setAuthInitialMode(mode);
    navigate('auth');
  };

  if (user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col justify-between relative overflow-hidden">
      {/* Top Bar: Theme & Language Toggle */}
      <div className="relative z-30 w-full max-w-5xl mx-auto px-5 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between">
        {(() => {
          const ar = (storeConfig.brandNameAr ?? 'صفقة').trim();
          const en = (storeConfig.brandNameEn ?? 'Safqah').trim();
          const label = ar && en ? `${ar} | ${en}` : ar || en;
          return label ? (
            <span className="text-xs font-extrabold tracking-wide text-[var(--text-primary)]">
              {label}
            </span>
          ) : (
            <span />
          );
        })()}

        <div className="flex items-center gap-2">
          <PWAInstallButton variant="pill" />
          <ThemeToggle />

          {storeConfig.allowLanguageSwitch !== false && (
            <div className="inline-flex items-center p-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setLang('ar')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  lang === 'ar'
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                AR
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                EN
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Guest-only Welcome — Sign In or Enter Store Directly */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex-1 flex flex-col justify-between items-center pt-4 sm:pt-8 sm:pb-10"
      >
        {/* Subtle corner glow behind logo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-16 start-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-[var(--brand-primary-soft)] blur-3xl opacity-70"
        />

        {/* Top Section: Centered Logo */}
        <motion.div
          initial={{ y: -14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex-1 flex items-center justify-center px-6 py-8 sm:py-10"
        >
          <BrandLogo size="xl" />
        </motion.div>

        {/* Bottom Curved Yellow Panel */}
        <motion.section
          initial={{ y: 36, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-20 w-full sm:max-w-lg bg-[var(--brand-primary)] text-[var(--brand-on-primary)] rounded-t-[36px] sm:rounded-[36px] px-6 sm:px-9 pt-8 pb-[calc(2.25rem+env(safe-area-inset-bottom))] sm:py-9 shadow-[0_-10px_40px_rgba(18,18,17,0.08)] dark:shadow-[0_-12px_40px_rgba(0,0,0,0.45)] sm:shadow-[0_24px_60px_rgba(18,18,17,0.12)]"
        >
          <div className="space-y-2.5 text-start">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/10 text-[var(--brand-on-primary)] text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.splash.guestBadge}</span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-[34px] text-[var(--brand-on-primary)] tracking-tight leading-tight">
              {t.splash.welcomeTitle}
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--brand-on-primary)]/85 leading-relaxed">
              {t.splash.welcomeDesc}
            </p>
          </div>

          <div className="mt-7 space-y-3">
            {/* Option 1: Sign In */}
            <button
              type="button"
              onClick={() => handleGoAuth('login')}
              className="w-full min-h-[52px] px-6 rounded-full bg-[#121211] hover:bg-[#262624] text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer active:scale-[0.99]"
            >
              <LogIn className="w-4 h-4" />
              <span>{t.splash.signInBtn}</span>
            </button>

            {/* Option 2: Direct Store Entry */}
            <button
              type="button"
              onClick={enterAsGuest}
              className="w-full min-h-[52px] px-6 rounded-full bg-white hover:bg-neutral-50 text-[#121211] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 shadow-xs transition-colors cursor-pointer active:scale-[0.99]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t.splash.directEnterBtn}</span>
              <EnterArrow className="w-4 h-4" />
            </button>

            {/* Secondary: Create New Account */}
            <button
              type="button"
              onClick={() => handleGoAuth('register')}
              className="w-full min-h-[44px] px-4 rounded-full bg-black/10 hover:bg-black/15 text-[var(--brand-on-primary)] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.splash.newAccountPrompt}</span>
            </button>
          </div>
        </motion.section>
      </motion.div>
    </div>
  );
};
