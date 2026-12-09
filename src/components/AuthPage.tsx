import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { Address } from '../types/store';
import { BrandLogo } from './BrandLogo';
import { LocationMapPicker, PickedLocationData } from './LocationMapPicker';

interface AuthPageProps {
  quotaExceeded?: boolean;
}

type OnboardingStage =
  | 'method'
  | 'phone_number'
  | 'phone_password'
  | 'email_address'
  | 'email_password'
  | 'country'
  | 'region'
  | 'location';

const ACCOUNT_STAGES: OnboardingStage[] = [
  'method',
  'phone_number',
  'phone_password',
  'email_address',
  'email_password',
];

export const AuthPage: React.FC<AuthPageProps> = ({ quotaExceeded = false }) => {
  const {
    user,
    userProfile,
    profileReady,
    isUserVerified,
    authLoading,
    authError,
    clearAuthError,
    activeCountries,
    selectedCountry,
    selectedZone,
    needsRegionSelection,
    selectRegion,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInWithPhonePassword,
    signUpWithPhonePassword,
    signOutUser,
    saveProfileChanges,
    navigate,
    enterAsGuest,
    authInitialMode,
    showToast,
    t,
    isRtl,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const ChevronForward = isRtl ? ChevronLeft : ChevronRight;

  const [stage, setStage] = useState<OnboardingStage>(() =>
    user && needsRegionSelection ? 'country' : 'method'
  );
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const [mode, setMode] = useState<'login' | 'register'>(authInitialMode || 'login');
  const [loginChannel, setLoginChannel] = useState<'phone' | 'email'>('phone');

  useEffect(() => {
    if (!user && stage === 'method') {
      setMode(authInitialMode);
    }
  }, [authInitialMode, stage, user]);

  // Credentials state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canRetryRedirect, setCanRetryRedirect] = useState(false);

  useEffect(() => {
    if (authError) {
      setErrorMsg(authError);
    }
  }, [authError]);

  // Phone + Password state
  const regCountries = activeCountries.filter((c) => c.allowRegistration);
  const dialCountryOptions =
    mode === 'login'
      ? activeCountries
      : regCountries.length > 0
      ? regCountries
      : activeCountries;
  const [dialCountryCode, setDialCountryCode] = useState(
    dialCountryOptions[0]?.code || selectedCountry.code
  );
  const dialCountry =
    dialCountryOptions.find((c) => c.code === dialCountryCode) ||
    dialCountryOptions[0] ||
    selectedCountry;
  const [phoneInput, setPhoneInput] = useState('');

  // Country & Mandatory Region selection state
  const [draftCountryCode, setDraftCountryCode] = useState(
    () => userProfile?.countryCode || activeCountries[0]?.code || selectedCountry.code
  );
  const draftCountry =
    activeCountries.find((c) => c.code === draftCountryCode) ||
    activeCountries[0] ||
    selectedCountry;
  const availableZones = useMemo(
    () => (draftCountry.deliveryZones || []).map((z) => z.trim()).filter(Boolean),
    [draftCountry.deliveryZones]
  );
  const [zoneQuery, setZoneQuery] = useState('');
  const [draftZone, setDraftZone] = useState(() => {
    const saved = (userProfile?.selectedZone || selectedZone || '').trim();
    return availableZones.includes(saved) ? saved : '';
  });
  const [savingRegion, setSavingRegion] = useState(false);

  // Optional Map Pin State
  const [addrLabel, setAddrLabel] = useState('Home');
  const [pickedLocation, setPickedLocation] = useState<PickedLocationData | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);

  const goStage = (next: OnboardingStage, direction: 1 | -1 = 1) => {
    setErrorMsg(null);
    setNavDirection(direction);
    setStage(next);
  };

  useEffect(() => {
    if (!profileReady) return;
    if (!user || !isUserVerified) {
      if (!ACCOUNT_STAGES.includes(stage)) {
        setNavDirection(-1);
        setStage('method');
      }
      return;
    }
    if (needsRegionSelection) {
      if (ACCOUNT_STAGES.includes(stage)) {
        const preferredCode =
          userProfile?.countryCode && activeCountries.some((c) => c.code === userProfile.countryCode)
            ? userProfile.countryCode
            : activeCountries[0]?.code || selectedCountry.code;
        setDraftCountryCode(preferredCode);
        const countryObj = activeCountries.find((c) => c.code === preferredCode);
        const zones = (countryObj?.deliveryZones || []).map((z) => z.trim()).filter(Boolean);
        const savedZone = (userProfile?.selectedZone || selectedZone || '').trim();
        setDraftZone(zones.includes(savedZone) ? savedZone : '');
        setNavDirection(1);
        setStage('country');
      }
      return;
    }
    if (ACCOUNT_STAGES.includes(stage)) {
      navigate('home', { replace: true });
    }
  }, [
    activeCountries,
    isUserVerified,
    navigate,
    needsRegionSelection,
    profileReady,
    selectedCountry.code,
    selectedZone,
    stage,
    user,
    userProfile?.countryCode,
    userProfile?.selectedZone,
  ]);

  const filteredZones = useMemo(() => {
    const q = zoneQuery.trim().toLowerCase();
    if (!q) return availableZones;
    return availableZones.filter((z) => z.toLowerCase().includes(q));
  }, [availableZones, zoneQuery]);

  // Step progress mapping (4 clean visual stages)
  const { currentStepNum, totalSteps, currentStepTitle } = useMemo(() => {
    switch (stage) {
      case 'method':
        return { currentStepNum: 1, totalSteps: 4, currentStepTitle: t.auth.stepAccount };
      case 'phone_number':
      case 'email_address':
        return { currentStepNum: 2, totalSteps: 4, currentStepTitle: t.auth.stepDetails };
      case 'phone_password':
      case 'email_password':
        return { currentStepNum: 2, totalSteps: 4, currentStepTitle: t.auth.stepDetails };
      case 'country':
        return { currentStepNum: 3, totalSteps: 4, currentStepTitle: t.auth.stepCountry };
      case 'region':
        return { currentStepNum: 4, totalSteps: 4, currentStepTitle: t.auth.stepRegion };
      case 'location':
        return { currentStepNum: 4, totalSteps: 4, currentStepTitle: t.auth.stepLocation };
    }
  }, [stage, t.auth]);

  const progressPct =
    stage === 'phone_password' || stage === 'email_password'
      ? 55
      : stage === 'region'
      ? 92
      : Math.round((currentStepNum / totalSteps) * 100);

  const handleBackStep = () => {
    setErrorMsg(null);
    switch (stage) {
      case 'phone_password':
        goStage('phone_number', -1);
        break;
      case 'email_password':
        goStage('email_address', -1);
        break;
      case 'phone_number':
      case 'email_address':
        goStage('method', -1);
        break;
      case 'region':
        goStage('country', -1);
        break;
      case 'location':
        goStage(availableZones.length > 0 ? 'region' : 'country', -1);
        break;
      case 'country':
      case 'method':
      default:
        navigate('splash', { replace: true });
        break;
    }
  };

  const handleGoogleAuth = async (preferRedirect = false) => {
    setErrorMsg(null);
    setCanRetryRedirect(false);
    clearAuthError();
    const res = await signInWithGoogle(preferRedirect);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      setCanRetryRedirect(Boolean(res.canRetryWithRedirect));
    }
  };

  const handleSingleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCanRetryRedirect(false);
    clearAuthError();
    if (loginChannel === 'phone') {
      const digits = phoneInput.replace(/[^\d]/g, '');
      if (digits.length < 7) {
        setErrorMsg(t.auth.phoneInvalid);
        return;
      }
      const res = await signInWithPhonePassword(dialCountry.dialCode, phoneInput, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    } else {
      const trimmed = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        setErrorMsg(t.auth.emailInvalid);
        return;
      }
      const res = await signInWithEmail(trimmed, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    }
  };

  const handlePhoneNumberNext = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mode === 'register' && !dialCountry.allowRegistration) {
      setErrorMsg(
        isRtl
          ? 'التسجيل غير متاح حالياً في هذه الدولة.'
          : 'Registration is currently unavailable in this country.'
      );
      return;
    }
    const digits = phoneInput.replace(/[^\d]/g, '');
    if (digits.length < 7) {
      setErrorMsg(t.auth.phoneInvalid);
      return;
    }
    goStage('phone_password', 1);
  };

  const handlePhonePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mode === 'login') {
      const res = await signInWithPhonePassword(dialCountry.dialCode, phoneInput, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    } else {
      const res = await signUpWithPhonePassword(name, dialCountry.dialCode, phoneInput, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    }
  };

  const handleEmailNext = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg(t.auth.emailInvalid);
      return;
    }
    goStage('email_password', 1);
  };

  const handleEmailPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mode === 'login') {
      const res = await signInWithEmail(email, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    } else {
      const res = await signUpWithEmail(name, email, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    }
  };

  const handleSelectCountry = (code: string) => {
    setDraftCountryCode(code);
    setZoneQuery('');
    const nextCountry = activeCountries.find((c) => c.code === code);
    const nextZones = (nextCountry?.deliveryZones || []).map((z) => z.trim()).filter(Boolean);
    setDraftZone(nextZones.includes(draftZone) ? draftZone : '');
    if (nextZones.length > 0) {
      goStage('region', 1);
    }
  };

  const canConfirmRegion = availableZones.length === 0 || Boolean(draftZone);

  const handleConfirmRegion = async (goToMap: boolean) => {
    if (!canConfirmRegion) {
      showToast(t.auth.selectZoneRequired, 'error');
      return;
    }
    setSavingRegion(true);
    try {
      await selectRegion(draftCountry.code, draftZone);
      if (goToMap) {
        goStage('location', 1);
      } else {
        showToast(
          isRtl
            ? `تم اختيار ${draftCountry.nameAr}${draftZone ? ` - ${draftZone}` : ''}`
            : `Region set to ${draftCountry.nameEn}${draftZone ? ` · ${draftZone}` : ''}`,
          'success'
        );
        navigate('home', { replace: true });
      }
    } finally {
      setSavingRegion(false);
    }
  };

  const handleFinishLocation = async () => {
    if (!pickedLocation) {
      navigate('home', { replace: true });
      return;
    }
    if (!pickedLocation.withinZone) {
      showToast(t.checkout.outsideZoneWarning, 'error');
      return;
    }
    if (!pickedLocation.street.trim() || !(pickedLocation.city.trim() || draftZone)) {
      showToast(
        isRtl ? 'يرجى تحديد الشارع والمنطقة على الخريطة.' : 'Please select street and area.',
        'error'
      );
      return;
    }

    setSavingLocation(true);
    try {
      const newAddr: Address = {
        id: `addr-${Date.now()}`,
        label: addrLabel,
        fullName: userProfile?.displayName || user?.displayName || name || 'Safqah Member',
        phone: userProfile?.phone || user?.phoneNumber || phoneInput || selectedCountry.dialCode,
        street: pickedLocation.street.trim(),
        building: pickedLocation.building.trim(),
        apartment: pickedLocation.apartment.trim(),
        landmark: pickedLocation.landmark.trim(),
        city: pickedLocation.city.trim() || draftZone,
        postalCode: pickedLocation.postalCode.trim(),
        country: pickedLocation.country,
        countryCode: pickedLocation.countryCode,
        lat: pickedLocation.lat,
        lng: pickedLocation.lng,
        isDefault: true,
      };
      await saveProfileChanges({
        countryCode: draftCountry.code,
        countryName: draftCountry.nameEn,
        selectedZone: draftZone,
        addresses: [newAddr],
      });
      navigate('home', { replace: true });
    } finally {
      setSavingLocation(false);
    }
  };

  const slideOffset = (isRtl ? -1 : 1) * navDirection * 24;

  const milestones = [
    { num: 1, title: t.auth.stepAccount },
    { num: 2, title: t.auth.stepDetails },
    { num: 3, title: t.auth.stepCountry },
    { num: 4, title: t.auth.stepRegion },
  ];

  const isSingleStepLogin = mode === 'login' && stage === 'method';

  const headerTitle = (() => {
    switch (stage) {
      case 'method':
        return mode === 'login' ? t.auth.signIn : t.auth.createAccount;
      case 'phone_number':
        return t.auth.phoneStepTitle;
      case 'phone_password':
      case 'email_password':
        return mode === 'login'
          ? t.auth.passwordStepTitleLogin
          : t.auth.passwordStepTitleRegister;
      case 'email_address':
        return t.auth.emailStepTitle;
      case 'country':
        return t.auth.chooseCountryTitle;
      case 'region':
        return t.auth.selectZoneLabel;
      case 'location':
        return t.auth.stepLocation;
    }
  })();

  const headerSubtitle = (() => {
    switch (stage) {
      case 'method':
        return mode === 'login' ? t.auth.singleLoginDesc : t.auth.chooseMethodDesc;
      case 'phone_number':
        return t.auth.phoneStepDesc;
      case 'phone_password':
      case 'email_password':
        return t.auth.passwordStepDesc;
      case 'email_address':
        return t.auth.emailStepDesc;
      case 'country':
        return t.auth.chooseCountryDesc;
      case 'region':
        return t.auth.selectZoneRequired;
      case 'location':
        return isRtl
          ? 'حدد موقعك على الخريطة لتوصيل أسرع وأدق.'
          : 'Pin your address on the map for faster delivery.';
    }
  })();

  return (
    <div className="min-h-[calc(100vh-4rem)] lg:py-8 lg:px-6 bg-[var(--bg-primary)] lg:bg-[var(--bg-secondary)]">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-8 items-stretch">
        {/* Desktop Editorial Brand Panel */}
        <aside className="hidden lg:flex lg:col-span-5 bg-[var(--bg-card)] rounded-3xl p-8 flex-col justify-between border border-[var(--border-color)] shadow-xs dark:shadow-none">
          <div className="space-y-6">
            <BrandLogo size="lg" />
            <div className="space-y-2 pt-2">
              <h2 className="font-display font-extrabold text-2xl text-[var(--text-primary)] leading-snug text-balance">
                {isSingleStepLogin ? t.auth.welcomeBack : t.auth.createAccount}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {isSingleStepLogin ? t.auth.singleLoginDesc : t.auth.subtitle}
              </p>
            </div>
          </div>

          {!isSingleStepLogin && (
            <ol className="space-y-4 my-8">
              {milestones.map((m) => {
                const isCompleted = currentStepNum > m.num;
                const isCurrent = currentStepNum === m.num;
                return (
                  <li key={m.num} className="flex items-center gap-3.5">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                        isCompleted
                          ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                          : isCurrent
                          ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                          : 'bg-[var(--bg-input)] text-[var(--text-muted)] border border-[var(--border-color)]'
                      }`}
                    >
                      {isCompleted ? <Check className="w-4 h-4" /> : m.num}
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        isCurrent
                          ? 'text-[var(--text-primary)]'
                          : isCompleted
                          ? 'text-[var(--text-secondary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {m.title}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="pt-4 border-t border-[var(--border-color)] text-xs text-[var(--text-muted)]">
            {t.nav.footerTagline}
          </div>
        </aside>

        {/* Main Screen 3: Yellow Curved Top Header + Overlapping Card */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <div className="bg-[var(--bg-card)] lg:rounded-[32px] overflow-hidden lg:border lg:border-[var(--border-color)] lg:shadow-[0_20px_50px_rgba(18,18,17,0.08)] dark:lg:shadow-none flex flex-col min-h-[calc(100vh-4rem)] lg:min-h-0">
            {/* Yellow Curved Header */}
            <div className="bg-[var(--brand-primary)] text-[var(--brand-on-primary)] px-5 sm:px-8 pt-5 pb-12 sm:pt-7 sm:pb-14">
              <div className="flex items-center justify-between gap-3 mb-5">
                <button
                  type="button"
                  onClick={handleBackStep}
                  aria-label={t.product.back}
                  className="min-h-[40px] px-2.5 -ms-2 rounded-full inline-flex items-center gap-1.5 text-sm font-bold text-[var(--brand-on-primary)] hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <BackIcon className="w-4 h-4" />
                  <span>{t.product.back}</span>
                </button>

                <div className="flex items-center gap-2">
                  {stage === 'method' && !user ? (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setMode((m) => (m === 'login' ? 'register' : 'login'));
                      }}
                      className="min-h-[38px] px-4 rounded-full bg-white/95 hover:bg-white text-[#121211] text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
                    >
                      {mode === 'login' ? t.auth.register : t.auth.signIn}
                    </button>
                  ) : !isSingleStepLogin ? (
                    <span className="text-xs font-bold text-[var(--brand-on-primary)]/85 tabular-nums">
                      {t.auth.stepOf} {currentStepNum} {t.auth.ofTotal} {totalSteps}
                    </span>
                  ) : null}

                  {user && !ACCOUNT_STAGES.includes(stage) && (
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="min-h-[38px] px-3 rounded-full bg-[#121211] text-white inline-flex items-center gap-1.5 text-xs font-bold hover:opacity-90 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t.profile.logOut}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--brand-on-primary)] leading-tight text-balance">
                  {headerTitle}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-[var(--brand-on-primary)]/85 leading-relaxed max-w-md">
                  {headerSubtitle}
                </p>
              </div>

              {!isSingleStepLogin && (
                <div
                  className="mt-4 h-1.5 w-full bg-black/15 rounded-full overflow-hidden"
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full bg-[#121211] rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>

            {/* Overlapping Rounded Card */}
            <div className="-mt-7 relative z-10 flex-1 bg-[var(--bg-card)] rounded-t-[32px] px-5 sm:px-8 pt-6 pb-8">
              <AnimatePresence mode="wait">
                {/* STAGE 1: Single-step Login OR Multi-step Registration Method Selector */}
                {stage === 'method' && (
                  <motion.div
                    key={`stage-method-${mode}`}
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    {/* Clean Mode Switch Pills */}
                    <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setMode('login');
                        }}
                        className={`min-h-[42px] rounded-full text-sm font-bold transition-all cursor-pointer ${
                          mode === 'login'
                            ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-color)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {t.auth.signIn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setMode('register');
                        }}
                        className={`min-h-[42px] rounded-full text-sm font-bold transition-all cursor-pointer ${
                          mode === 'register'
                            ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-color)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {t.auth.register}
                      </button>
                    </div>

                    {mode === 'login' ? (
                      /* SINGLE-STEP LOGIN FORM */
                      <form onSubmit={handleSingleLoginSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              setLoginChannel('phone');
                            }}
                            className={`min-h-[42px] px-3 rounded-full border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                              loginChannel === 'phone'
                                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                                : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{t.auth.phoneTab}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              setLoginChannel('email');
                            }}
                            className={`min-h-[42px] px-3 rounded-full border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                              loginChannel === 'email'
                                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                                : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>{t.auth.emailTab}</span>
                          </button>
                        </div>

                        {errorMsg && (
                          <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed space-y-2">
                            <p>{errorMsg}</p>
                            {canRetryRedirect && (
                              <button
                                type="button"
                                disabled={authLoading}
                                onClick={() => void handleGoogleAuth(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                {isRtl
                                  ? 'إكمال الدخول عبر Google بإعادة التوجيه'
                                  : 'Continue with Google Redirect'}
                              </button>
                            )}
                          </div>
                        )}

                        {loginChannel === 'phone' ? (
                          <div className="flex gap-2">
                            <select
                              value={dialCountry.code}
                              onChange={(e) => setDialCountryCode(e.target.value)}
                              aria-label="Country code"
                              className="h-12 px-3.5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                            >
                              {dialCountryOptions.map((c) => (
                                <option key={c.id} value={c.code}>
                                  {c.flag} {c.dialCode}
                                </option>
                              ))}
                            </select>
                            <input
                              type="tel"
                              inputMode="tel"
                              required
                              dir="ltr"
                              value={phoneInput}
                              onChange={(e) => setPhoneInput(e.target.value)}
                              placeholder={t.auth.phonePlaceholder}
                              className="flex-1 min-w-0 h-12 px-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                            />
                          </div>
                        ) : (
                          <div className="relative">
                            <Mail className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                            <input
                              type="email"
                              required
                              dir="ltr"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder={t.auth.emailPlaceholder}
                              className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                            />
                          </div>
                        )}

                        <div className="relative">
                          <Lock className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={t.auth.passwordPlaceholder}
                            className="w-full h-12 ps-11 pe-12 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute top-1/2 -translate-y-1/2 end-1.5 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={authLoading || Boolean(user && !profileReady)}
                          className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99] shadow-sm dark:shadow-none"
                        >
                          {authLoading || Boolean(user && !profileReady)
                            ? t.auth.pleaseWait
                            : t.auth.signIn}
                        </button>

                        <div className="flex items-center gap-3 py-1 text-xs text-[var(--text-muted)]">
                          <div className="flex-1 h-px bg-[var(--border-color)]" />
                          <span>{t.auth.orEmail}</span>
                          <div className="flex-1 h-px bg-[var(--border-color)]" />
                        </div>

                        <button
                          type="button"
                          disabled={authLoading || Boolean(user && !profileReady)}
                          onClick={() => void handleGoogleAuth(false)}
                          className="w-full min-h-[52px] px-5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-sm font-bold flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99] shadow-xs dark:shadow-none"
                        >
                          <span className="flex items-center gap-3">
                            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                              <path
                                fill="#4285F4"
                                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                              />
                              <path
                                fill="#34A853"
                                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                              />
                              <path
                                fill="#FBBC05"
                                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                              />
                              <path
                                fill="#EA4335"
                                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                              />
                            </svg>
                            <span>{t.auth.googleBtn}</span>
                          </span>
                          <ForwardIcon className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        </button>
                      </form>
                    ) : (
                      /* MULTI-STEP REGISTRATION: Stage 1 Method Choices */
                      <div className="space-y-3">
                        {errorMsg && (
                          <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed space-y-2">
                            <p>{errorMsg}</p>
                            {canRetryRedirect && (
                              <button
                                type="button"
                                disabled={authLoading}
                                onClick={() => void handleGoogleAuth(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                {isRtl
                                  ? 'إكمال الدخول عبر Google بإعادة التوجيه'
                                  : 'Continue with Google Redirect'}
                              </button>
                            )}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => goStage('phone_number', 1)}
                          className="w-full min-h-[64px] p-4 rounded-2xl border border-[var(--border-color)] hover:border-[var(--border-strong)] bg-[var(--bg-card)] text-start flex items-center justify-between gap-3 transition-colors cursor-pointer active:scale-[0.99]"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className="w-11 h-11 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
                              <Phone className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                                {t.auth.continueWithPhone}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)] truncate">
                                {t.auth.continueWithPhoneSub}
                              </p>
                            </div>
                          </div>
                          <ChevronForward className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => goStage('email_address', 1)}
                          className="w-full min-h-[64px] p-4 rounded-2xl border border-[var(--border-color)] hover:border-[var(--border-strong)] bg-[var(--bg-card)] text-start flex items-center justify-between gap-3 transition-colors cursor-pointer active:scale-[0.99]"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className="w-11 h-11 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                              <Mail className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                                {t.auth.continueWithEmail}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)] truncate">
                                {t.auth.continueWithEmailSub}
                              </p>
                            </div>
                          </div>
                          <ChevronForward className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                        </button>

                        <div className="flex items-center gap-3 py-1 text-xs text-[var(--text-muted)]">
                          <div className="flex-1 h-px bg-[var(--border-color)]" />
                          <span>{t.auth.orEmail}</span>
                          <div className="flex-1 h-px bg-[var(--border-color)]" />
                        </div>

                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={() => void handleGoogleAuth(false)}
                          className="w-full min-h-[52px] px-5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-sm font-bold flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99] shadow-xs dark:shadow-none"
                        >
                          <span className="flex items-center gap-3">
                            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                              <path
                                fill="#4285F4"
                                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                              />
                              <path
                                fill="#34A853"
                                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                              />
                              <path
                                fill="#FBBC05"
                                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                              />
                              <path
                                fill="#EA4335"
                                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                              />
                            </svg>
                            <span>{t.auth.googleBtn}</span>
                          </span>
                          <ForwardIcon className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        </button>
                      </div>
                    )}

                    {/* Guest Browsing Option */}
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={enterAsGuest}
                        className="min-h-[42px] px-5 rounded-full text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.splash.guestBtn}</span>
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* STAGE 2A-PHONE: Phone Number Only */}
                {stage === 'phone_number' && (
                  <motion.form
                    key="stage-phone-number"
                    onSubmit={handlePhoneNumberNext}
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{mode === 'login' ? t.auth.signIn : t.auth.register}</span>
                    </div>

                    {errorMsg && (
                      <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <select
                        value={dialCountry.code}
                        onChange={(e) => setDialCountryCode(e.target.value)}
                        aria-label="Country code"
                        className="h-12 px-3.5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                      >
                        {dialCountryOptions.map((c) => (
                          <option key={c.id} value={c.code}>
                            {c.flag} {c.dialCode}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        autoFocus
                        dir="ltr"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder={t.auth.phonePlaceholder}
                        className="flex-1 min-w-0 h-12 px-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      <span>{t.auth.nextStep}</span>
                      <ForwardIcon className="w-4 h-4" />
                    </button>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setLoginChannel('phone');
                          setMode('login');
                          goStage('method', -1);
                        }}
                        className="min-h-[44px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {t.auth.switchToLogin}
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* STAGE 2B-PHONE: Password (+ Full Name if Register) */}
                {stage === 'phone_password' && (
                  <motion.form
                    key="stage-phone-password"
                    onSubmit={handlePhonePasswordSubmit}
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                      <span dir="ltr" className="font-bold text-[var(--text-primary)]">
                        {dialCountry.flag} {dialCountry.dialCode} {phoneInput}
                      </span>
                      <button
                        type="button"
                        onClick={() => goStage('phone_number', -1)}
                        className="font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 cursor-pointer min-h-[36px] px-1"
                      >
                        {t.auth.changeValue}
                      </button>
                    </div>

                    {errorMsg && (
                      <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <div className="space-y-3.5">
                      {mode === 'register' && (
                        <div className="relative">
                          <User className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                          <input
                            type="text"
                            required
                            autoFocus
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={t.checkout.fullName}
                            className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                          />
                        </div>
                      )}

                      <div className="relative">
                        <Lock className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoFocus={mode === 'login'}
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={t.auth.passwordPlaceholder}
                          className="w-full h-12 ps-11 pe-12 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute top-1/2 -translate-y-1/2 end-1.5 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                    >
                      {authLoading
                        ? t.auth.pleaseWait
                        : mode === 'login'
                        ? t.auth.signIn
                        : t.auth.register}
                    </button>

                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setLoginChannel('phone');
                          setMode('login');
                          goStage('method', -1);
                        }}
                        className="min-h-[44px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {t.auth.switchToLogin}
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* STAGE 2A-EMAIL: Email Address Only */}
                {stage === 'email_address' && (
                  <motion.form
                    key="stage-email-address"
                    onSubmit={handleEmailNext}
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold">
                      <Mail className="w-3.5 h-3.5" />
                      <span>{mode === 'login' ? t.auth.signIn : t.auth.register}</span>
                    </div>

                    {errorMsg && (
                      <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <input
                      type="email"
                      required
                      autoFocus
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="w-full h-12 px-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                    />

                    <button
                      type="submit"
                      className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      <span>{t.auth.nextStep}</span>
                      <ForwardIcon className="w-4 h-4" />
                    </button>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setLoginChannel('email');
                          setMode('login');
                          goStage('method', -1);
                        }}
                        className="min-h-[44px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {t.auth.switchToLogin}
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* STAGE 2B-EMAIL: Password (+ Full Name if Register) */}
                {stage === 'email_password' && (
                  <motion.form
                    key="stage-email-password"
                    onSubmit={handleEmailPasswordSubmit}
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                      <span dir="ltr" className="font-bold text-[var(--text-primary)] truncate">
                        {email}
                      </span>
                      <button
                        type="button"
                        onClick={() => goStage('email_address', -1)}
                        className="font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 cursor-pointer min-h-[36px] px-1 shrink-0"
                      >
                        {t.auth.changeValue}
                      </button>
                    </div>

                    {errorMsg && (
                      <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <div className="space-y-3.5">
                      {mode === 'register' && (
                        <div className="relative">
                          <User className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                          <input
                            type="text"
                            required
                            autoFocus
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={t.checkout.fullName}
                            className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                          />
                        </div>
                      )}

                      <div className="relative">
                        <Lock className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoFocus={mode === 'login'}
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={t.auth.passwordPlaceholder}
                          className="w-full h-12 ps-11 pe-12 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute top-1/2 -translate-y-1/2 end-1.5 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                    >
                      {authLoading
                        ? t.auth.pleaseWait
                        : mode === 'login'
                        ? t.auth.signIn
                        : t.auth.register}
                    </button>

                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setLoginChannel('email');
                          setMode('login');
                          goStage('method', -1);
                        }}
                        className="min-h-[44px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {t.auth.switchToLogin}
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* STAGE 3A: Select Country Only */}
                {stage === 'country' && (
                  <motion.div
                    key="stage-country"
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold">
                      <Globe className="w-3.5 h-3.5" />
                      <span>{t.auth.stepCountry}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeCountries.map((c) => {
                        const active = c.code === draftCountry.code;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleSelectCountry(c.code)}
                            className={`min-h-[64px] p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center justify-between gap-3 active:scale-[0.99] ${
                              active
                                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] shadow-xs'
                                : 'border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="text-3xl leading-none shrink-0">{c.flag}</span>
                              <div className="min-w-0">
                                <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                                  {isRtl ? c.nameAr : c.nameEn}
                                </p>
                                <p className="text-xs text-[var(--text-secondary)] truncate">
                                  {c.dialCode} · {c.currencyCode} ({c.currencySymbol})
                                </p>
                              </div>
                            </div>
                            <ChevronForward className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          </button>
                        );
                      })}
                    </div>

                    {availableZones.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => goStage('region', 1)}
                        className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>{t.auth.nextStep}</span>
                        <ForwardIcon className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={savingRegion}
                        onClick={() => void handleConfirmRegion(false)}
                        className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <span>{savingRegion ? t.auth.pleaseWait : t.auth.enterWithRegion}</span>
                        <ForwardIcon className="w-4 h-4" />
                      </button>
                    )}
                  </motion.div>
                )}

                {/* STAGE 3B: Select Delivery Region Only */}
                {stage === 'region' && (
                  <motion.div
                    key="stage-region"
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-bold text-[var(--text-primary)]">
                        {draftCountry.flag}{' '}
                        {isRtl ? draftCountry.nameAr : draftCountry.nameEn}
                      </span>
                      <button
                        type="button"
                        onClick={() => goStage('country', -1)}
                        className="font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 cursor-pointer min-h-[36px] px-1"
                      >
                        {t.auth.changeCountry}
                      </button>
                    </div>

                    {availableZones.length > 6 && (
                      <div className="relative">
                        <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                        <input
                          type="text"
                          value={zoneQuery}
                          onChange={(e) => setZoneQuery(e.target.value)}
                          placeholder={t.auth.searchZonePlaceholder}
                          className="w-full h-11 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                        />
                      </div>
                    )}

                    {filteredZones.length === 0 ? (
                      <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                        {t.auth.noZonesMatch}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pe-1">
                        {filteredZones.map((zone) => {
                          const active = draftZone === zone;
                          return (
                            <button
                              key={zone}
                              type="button"
                              onClick={() => setDraftZone(zone)}
                              className={`min-h-[48px] px-4 py-3 rounded-2xl border text-sm font-bold text-start transition-all cursor-pointer flex items-center justify-between gap-2 active:scale-[0.99] ${
                                active
                                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-[var(--btn-ink-bg)] shadow-xs'
                                  : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <span className="truncate">{zone}</span>
                              {active && (
                                <CheckCircle2 className="w-4 h-4 text-[var(--brand-primary)] dark:text-[#121211] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="space-y-2.5 pt-2">
                      <button
                        type="button"
                        disabled={!canConfirmRegion || savingRegion}
                        onClick={() => void handleConfirmRegion(false)}
                        className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <span>{savingRegion ? t.auth.pleaseWait : t.auth.enterWithRegion}</span>
                        <ForwardIcon className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={!canConfirmRegion || savingRegion}
                        onClick={() => void handleConfirmRegion(true)}
                        className="w-full min-h-[44px] rounded-full border border-[var(--border-color)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                        <span>{t.auth.continueToMap}</span>
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* STAGE 4: Optional Delivery Map Pin */}
                {stage === 'location' && (
                  <motion.div
                    key="stage-location"
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {draftCountry.flag}{' '}
                          {isRtl ? draftCountry.nameAr : draftCountry.nameEn}
                          {draftZone ? ` · ${draftZone}` : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {['Home', 'Work', 'Other'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setAddrLabel(preset)}
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                              addrLabel === preset
                                ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                                : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <LocationMapPicker
                      country={draftCountry}
                      initialCity={draftZone}
                      onChange={setPickedLocation}
                      quotaExceeded={quotaExceeded}
                    />

                    <div className="space-y-2.5 pt-2">
                      <button
                        type="button"
                        disabled={savingLocation || (pickedLocation ? !pickedLocation.withinZone : false)}
                        onClick={() => void handleFinishLocation()}
                        className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold cursor-pointer disabled:opacity-50"
                      >
                        {savingLocation ? t.auth.pleaseWait : t.auth.saveLocationFinish}
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate('home', { replace: true })}
                        className="w-full min-h-[44px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{t.auth.skipLocation}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
