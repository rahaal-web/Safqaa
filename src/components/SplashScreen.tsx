import React, { useState } from 'react';
import { AnimatePresence, motion, PanInfo } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './BrandLogo';
import { SneakerImage } from './SneakerImage';

export const SplashScreen: React.FC = () => {
  const {
    navigate,
    products,
    lang,
    setLang,
    formatPrice,
    user,
    needsRegionSelection,
    storeConfig,
    isRtl,
    t,
  } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [direction, setDirection] = useState(1);

  const canEnterStore = Boolean(user && !needsRegionSelection);
  const enterTarget = canEnterStore ? 'home' : 'auth';

  const heroSlides = [
    {
      id: 'slide-1',
      headline: t.splash.slide1Title,
      sub: t.splash.slide1Sub,
      modelName: products[0]?.name || (isRtl ? 'مختارات صفقة' : 'Safqa Featured'),
      price: products[0]?.price || 200,
      image:
        products[0]?.images[0] ||
        '/src/assets/images/jmda_max_lift_001_1796546386172.jpg',
    },
    {
      id: 'slide-2',
      headline: t.splash.slide2Title,
      sub: t.splash.slide2Sub,
      modelName: products[1]?.name || (isRtl ? 'الأكثر طلباً' : 'Top Picks'),
      price: products[1]?.price || 220,
      image:
        products[1]?.images[0] ||
        '/src/assets/images/jmda_sport_crimson_1796546386414.jpg',
    },
    {
      id: 'slide-3',
      headline: t.splash.slide3Title,
      sub: t.splash.slide3Sub,
      modelName: products[2]?.name || (isRtl ? 'توصيل سريع' : 'Express Delivery'),
      price: products[2]?.price || 200,
      image:
        products[2]?.images[0] ||
        '/src/assets/images/jmda_fly_street_1796546387121.jpg',
    },
  ];

  const goToSlide = (nextIdx: number) => {
    const normalized = (nextIdx + heroSlides.length) % heroSlides.length;
    setDirection(nextIdx > slideIdx ? 1 : -1);
    setSlideIdx(normalized);
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -55 || info.velocity.x < -300) {
      goToSlide(slideIdx + 1);
    } else if (info.offset.x > 55 || info.velocity.x > 300) {
      goToSlide(slideIdx - 1);
    }
  };

  const active = heroSlides[slideIdx];
  const EnterArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="min-h-screen bg-white flex flex-col items-center justify-between px-5 sm:px-8 py-6 sm:py-10 relative overflow-hidden"
    >
      {/* Top Bar: Language Toggle */}
      <div className="relative z-20 w-full max-w-4xl flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(canEnterStore ? 'collections' : 'auth')}
          className="text-xs font-semibold text-neutral-500 hover:text-[#111114] transition-colors cursor-pointer"
        >
          {canEnterStore ? t.splash.browseCollections : t.nav.signIn}
        </button>

        {storeConfig.allowLanguageSwitch !== false && (
          <div className="inline-flex items-center p-1 rounded-full bg-[#F5F5F7] border border-neutral-200/70">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-[#111114] text-white' : 'text-neutral-600 hover:text-[#111114]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                lang === 'ar' ? 'bg-[#DF1B33] text-white' : 'text-neutral-600 hover:text-[#111114]'
              }`}
            >
              AR
            </button>
          </div>
        )}
      </div>

      {/* Subtle Animated Wing Backdrop */}
      <motion.svg
        viewBox="0 0 600 600"
        fill="none"
        aria-hidden="true"
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.045 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute inset-0 m-auto w-[680px] max-w-none"
      >
        <path
          d="M120 440L320 110L270 250L480 90L360 280L520 210L290 480L340 340L150 510L210 380L120 440Z"
          fill="#111114"
        />
      </motion.svg>

      {/* Center Stage: Brand Logo + Swipeable Sneaker Swap Deck */}
      <div className="relative z-10 w-full max-w-xl my-4 flex flex-col items-center">
        <motion.div
          initial={{ y: -14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="mb-6"
        >
          <BrandLogo size="lg" showSubtitle />
        </motion.div>

        {/* Interactive Swipe / Swap Sneaker Card */}
        <div className="relative w-full max-w-md flex items-center justify-center">
          <button
            type="button"
            onClick={() => goToSlide(slideIdx - 1)}
            aria-label="Previous release"
            className="hidden sm:flex absolute -left-14 z-20 w-10 h-10 rounded-full bg-white border border-neutral-200 items-center justify-center text-[#111114] hover:border-[#DF1B33] hover:text-[#DF1B33] shadow-sm transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="w-full overflow-hidden rounded-3xl">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={active.id}
                custom={direction}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.28}
                onDragEnd={handleDragEnd}
                initial={{ opacity: 0, x: direction * 70, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: direction * -70, scale: 0.96 }}
                transition={{
                  type: 'spring',
                  stiffness: 290,
                  damping: 26,
                  mass: 0.8,
                }}
                whileDrag={{ scale: 0.98 }}
                className="w-full aspect-[4/3] rounded-3xl bg-[#F5F5F7] p-5 flex flex-col justify-between shadow-[0_24px_60px_rgba(0,0,0,0.06)] cursor-grab active:cursor-grabbing select-none relative"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-600">
                  <span>{active.modelName}</span>
                  <span className="font-mono font-bold text-[#DF1B33] tabular-nums">
                    {formatPrice(active.price)}
                  </span>
                </div>

                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{
                    duration: 4,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="flex-1 flex items-center justify-center overflow-hidden my-1"
                >
                  <SneakerImage
                    src={active.image}
                    alt={active.modelName}
                    fallbackLabel={active.modelName}
                    className="w-full h-full object-contain -rotate-6 pointer-events-none"
                  />
                </motion.div>

                <p className="text-[11px] text-neutral-400 text-center">
                  {t.splash.swipeHint}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => goToSlide(slideIdx + 1)}
            aria-label="Next release"
            className="hidden sm:flex absolute -right-14 z-20 w-10 h-10 rounded-full bg-white border border-neutral-200 items-center justify-center text-[#111114] hover:border-[#DF1B33] hover:text-[#DF1B33] shadow-sm transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Tagline + Dots + Smooth Enter CTA */}
      <motion.div
        initial={{ y: 18, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col items-center text-center max-w-md w-full pb-2"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] tracking-tight text-balance">
              {active.headline}
            </h1>
            <p className="text-sm sm:text-base text-neutral-500 mt-1">{active.sub}</p>
          </motion.div>
        </AnimatePresence>

        {/* Interactive Swap Dots */}
        <div className="flex items-center gap-2.5 mt-5">
          {heroSlides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goToSlide(idx)}
              aria-label={`Highlight ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === slideIdx ? 'w-6 bg-[#DF1B33]' : 'w-2 bg-neutral-300 hover:bg-neutral-400'
              }`}
            />
          ))}
        </div>

        <div className="mt-6 flex items-center gap-3 w-full max-w-xs">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate(enterTarget)}
            className="flex-1 py-3.5 px-6 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg cursor-pointer"
          >
            <span>{canEnterStore ? t.splash.enterStore : t.nav.signInRegister}</span>
            <EnterArrow className="w-4 h-4" />
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
};
