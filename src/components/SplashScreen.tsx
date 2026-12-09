import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './BrandLogo';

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
    storeConfig,
    isRtl,
    t,
  } = useStore();

  const [stage, setStage] = useState<'splash' | 'welcome'>('splash');

  const canEnterStore = Boolean(user && !needsRegionSelection);
  const EnterArrow = isRtl ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (stage !== 'splash') return;
    const timer = window.setTimeout(() => {
      setStage('welcome');
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const handleGoAuth = (mode: 'login' | 'register') => {
    exitGuestMode();
    setAuthInitialMode(mode);
    navigate('auth');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between relative overflow-hidden">
      {/* Top Bar: Language Toggle */}
      <div className="relative z-30 w-full max-w-5xl mx-auto px-5 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between">
        <span className="text-xs font-extrabold tracking-wide text-[var(--brand-ink)]">
          {storeConfig.brandNameAr || 'صفقة'} | {storeConfig.brandNameEn || 'Safqah'}
        </span>

        {storeConfig.allowLanguageSwitch !== false && (
          <div className="inline-flex items-center p-1 rounded-full bg-[var(--brand-input-bg)] border border-neutral-200/80">
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`px-3.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                lang === 'ar'
                  ? 'bg-[var(--brand-ink)] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[var(--brand-ink)]'
              }`}
            >
              AR
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-[var(--brand-ink)] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[var(--brand-ink)]'
              }`}
            >
              EN
            </button>
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {stage === 'splash' ? (
          /* SCREEN 1: White canvas, two large yellow corner circles, centered logo reveal */
          <motion.div
            key="safqah-splash-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.28 } }}
            onClick={() => setStage('welcome')}
            className="flex-1 flex flex-col items-center justify-center px-6 py-12 cursor-pointer select-none"
          >
            {/* Top-end large yellow corner circle */}
            <motion.div
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute -top-28 -end-24 sm:-top-32 sm:-end-24 w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-[var(--brand-primary)]"
            />

            {/* Bottom-start large yellow corner circle */}
            <motion.div
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute -bottom-32 -start-28 sm:-bottom-36 sm:-start-28 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[var(--brand-primary)]"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.86, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex flex-col items-center text-center"
            >
              <BrandLogo size="xl" />
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, duration: 0.4 }}
                className="mt-6 flex items-center gap-2"
              >
                <span className="w-2 h-2 rounded-full bg-[var(--brand-primary)] animate-pulse" />
                <span className="w-6 h-2 rounded-full bg-[var(--brand-ink)]" />
                <span className="w-2 h-2 rounded-full bg-[var(--brand-primary)] animate-pulse" />
              </motion.div>
            </motion.div>
          </motion.div>
        ) : (
          /* SCREEN 2: Welcome — Top white canvas with centered logo + Bottom curved yellow panel */
          <motion.div
            key="safqah-welcome-stage"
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

            {/* Top White Section: Centered Logo */}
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
              className="relative z-20 w-full sm:max-w-lg bg-[var(--brand-primary)] text-[var(--brand-on-primary)] rounded-t-[36px] sm:rounded-[36px] px-6 sm:px-9 pt-9 pb-10 sm:py-10 shadow-[0_-10px_40px_rgba(18,18,17,0.08)] sm:shadow-[0_24px_60px_rgba(18,18,17,0.12)]"
            >
              <div className="space-y-2.5 text-start">
                <h1 className="font-display font-extrabold text-3xl sm:text-[34px] text-[var(--brand-on-primary)] tracking-tight leading-tight">
                  {t.splash.welcomeTitle}
                </h1>
                <p className="text-sm sm:text-base font-medium text-[var(--brand-on-primary)]/85 leading-relaxed">
                  {t.splash.welcomeDesc}
                </p>
              </div>

              {canEnterStore ? (
                <div className="mt-7 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('home')}
                      className="min-h-[50px] px-6 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      <span>{t.splash.enterStore}</span>
                      <EnterArrow className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('collections')}
                      className="min-h-[50px] px-6 rounded-full bg-white hover:bg-neutral-50 text-[var(--brand-ink)] font-bold text-sm inline-flex items-center justify-center shadow-xs transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      {t.splash.browseCollections}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-7 space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleGoAuth('login')}
                      className="min-h-[50px] px-4 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white font-bold text-sm inline-flex items-center justify-center shadow-sm transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      {t.splash.signInBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGoAuth('register')}
                      className="min-h-[50px] px-4 rounded-full bg-white hover:bg-neutral-50 text-[var(--brand-ink)] font-bold text-sm inline-flex items-center justify-center shadow-xs transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      {t.splash.signUpBtn}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={enterAsGuest}
                    className="w-full min-h-[44px] px-4 rounded-full bg-black/10 hover:bg-black/15 text-[var(--brand-on-primary)] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>{t.splash.guestBtn}</span>
                  </button>
                </div>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
