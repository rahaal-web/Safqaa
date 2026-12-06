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
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loginChannel, setLoginChannel] = useState<'phone' | 'email'>('phone');

  // Credentials state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const handleSingleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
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
        fullName: userProfile?.displayName || user?.displayName || name || 'Safqa Member',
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

  return (
    <div className="max-w-5xl mx-auto px-4 py-5 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
        {/* Desktop Editorial Side Panel (hidden on mobile to keep phone flow ultra-clean) */}
        <aside className="hidden lg:flex lg:col-span-5 bg-[#F5F5F7] rounded-3xl p-8 flex-col justify-between border border-neutral-200/70">
          <div className="space-y-6">
            <BrandLogo size="md" showSubtitle />
            <div className="space-y-2 pt-2">
              <h2 className="font-display font-extrabold text-2xl text-[#111114] leading-snug text-balance">
                {isSingleStepLogin ? t.auth.welcomeBack : t.auth.createAccount}
              </h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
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
                          ? 'bg-[#111114] text-white'
                          : isCurrent
                          ? 'bg-[#DF1B33] text-white'
                          : 'bg-white text-neutral-400 border border-neutral-200'
                      }`}
                    >
                      {isCompleted ? <Check className="w-4 h-4" /> : m.num}
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        isCurrent
                          ? 'text-[#111114]'
                          : isCompleted
                          ? 'text-neutral-700'
                          : 'text-neutral-400'
                      }`}
                    >
                      {m.title}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="pt-4 border-t border-neutral-200/80 text-xs text-neutral-500">
            {t.nav.footerTagline}
          </div>
        </aside>

        {/* Main Focused Step Surface */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          {/* Calm Mobile-First Top Bar + Continuous Progress Track (multi-step only for register / region setup) */}
          <div className="mb-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBackStep}
                className="min-h-[44px] px-1 inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-[#111114] cursor-pointer"
              >
                <BackIcon className="w-4 h-4" />
                <span>{t.product.back}</span>
              </button>

              <div className="flex items-center gap-3">
                {!isSingleStepLogin && (
                  <span className="text-xs font-semibold text-neutral-500 tabular-nums">
                    {t.auth.stepOf} {currentStepNum} {t.auth.ofTotal} {totalSteps}
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#111114]">{currentStepTitle}</span>
                  </span>
                )}

                {user && !ACCOUNT_STAGES.includes(stage) && (
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#DF1B33] hover:underline cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.profile.logOut}</span>
                  </button>
                )}
              </div>
            </div>

            {!isSingleStepLogin && (
              <div
                className="h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden"
                role="progressbar"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full bg-[#DF1B33] rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Focused Stage Card */}
          <div className="bg-white rounded-3xl p-5 sm:p-8 border border-neutral-100 shadow-[0_12px_36px_rgba(0,0,0,0.06)] overflow-hidden">
            <AnimatePresence mode="wait">
              {/* STAGE 1: Single-step Login OR Multi-step Registration Method Selector */}
              {stage === 'method' && (
                <motion.div
                  key={`stage-method-${mode}`}
                  initial={{ opacity: 0, x: slideOffset }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -slideOffset }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-6"
                >
                  <div className="flex flex-col items-center text-center space-y-2 lg:items-start lg:text-start">
                    <div className="lg:hidden pb-1">
                      <BrandLogo size="md" />
                    </div>
                    <h1 className="font-display font-extrabold text-2xl text-[#111114] text-balance">
                      {mode === 'login' ? t.auth.welcomeBack : t.auth.chooseMethodTitle}
                    </h1>
                    <p className="text-sm text-neutral-500">
                      {mode === 'login' ? t.auth.singleLoginDesc : t.auth.chooseMethodDesc}
                    </p>
                  </div>

                  {/* Single Clean Mode Switch */}
                  <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F5F5F7]">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setMode('login');
                      }}
                      className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        mode === 'login'
                          ? 'bg-white text-[#111114] shadow-xs'
                          : 'text-neutral-500 hover:text-[#111114]'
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
                      className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        mode === 'register'
                          ? 'bg-white text-[#111114] shadow-xs'
                          : 'text-neutral-500 hover:text-[#111114]'
                      }`}
                    >
                      {t.auth.register}
                    </button>
                  </div>

                  {mode === 'login' ? (
                    /* SINGLE-STEP LOGIN FORM */
                    <form onSubmit={handleSingleLoginSubmit} className="space-y-4">
                      {/* Phone vs Email login tab */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setLoginChannel('phone');
                          }}
                          className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            loginChannel === 'phone'
                              ? 'border-[#111114] bg-[#111114] text-white'
                              : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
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
                          className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            loginChannel === 'email'
                              ? 'border-[#111114] bg-[#111114] text-white'
                              : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                          }`}
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>{t.auth.emailTab}</span>
                        </button>
                      </div>

                      {errorMsg && (
                        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DF1B33] leading-relaxed">
                          {errorMsg}
                        </div>
                      )}

                      {loginChannel === 'phone' ? (
                        <div className="flex gap-2">
                          <select
                            value={dialCountry.code}
                            onChange={(e) => setDialCountryCode(e.target.value)}
                            aria-label="Country code"
                            className="h-12 px-3 rounded-2xl bg-[#F5F5F7] text-xs font-bold text-[#111114] shrink-0 focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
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
                            className="flex-1 min-w-0 h-12 px-4 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                          />
                        </div>
                      ) : (
                        <div className="relative">
                          <Mail className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                          <input
                            type="email"
                            required
                            dir="ltr"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={t.auth.emailPlaceholder}
                            className="w-full h-12 ps-11 pe-4 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                          />
                        </div>
                      )}

                      <div className="relative">
                        <Lock className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={t.auth.passwordPlaceholder}
                          className="w-full h-12 ps-11 pe-12 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-neutral-500 hover:text-[#111114] absolute top-1/2 -translate-y-1/2 end-1 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={authLoading || Boolean(user && !profileReady)}
                        className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                      >
                        {authLoading || Boolean(user && !profileReady)
                          ? t.auth.pleaseWait
                          : t.auth.signIn}
                      </button>

                      <div className="flex items-center gap-3 py-1 text-xs text-neutral-400">
                        <div className="flex-1 h-px bg-neutral-100" />
                        <span>{t.auth.orEmail}</span>
                        <div className="flex-1 h-px bg-neutral-100" />
                      </div>

                      <button
                        type="button"
                        disabled={authLoading || Boolean(user && !profileReady)}
                        onClick={() => void signInWithGoogle()}
                        className="w-full min-h-[52px] px-5 rounded-2xl bg-[#111114] hover:bg-neutral-800 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                          <path
                            fill="#EA4335"
                            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                          />
                        </svg>
                        <span>{t.auth.googleBtn}</span>
                      </button>
                    </form>
                  ) : (
                    /* MULTI-STEP REGISTRATION: Stage 1 Method Choices */
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => goStage('phone_number', 1)}
                        className="w-full min-h-[64px] p-4 rounded-2xl border border-neutral-200 hover:border-[#111114] bg-white text-start flex items-center justify-between gap-3 transition-colors cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="w-11 h-11 rounded-2xl bg-[#DF1B33]/10 text-[#DF1B33] flex items-center justify-center shrink-0">
                            <Phone className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[#111114] truncate">
                              {t.auth.continueWithPhone}
                            </p>
                            <p className="text-xs text-neutral-500 truncate">
                              {t.auth.continueWithPhoneSub}
                            </p>
                          </div>
                        </div>
                        <ChevronForward className="w-5 h-5 text-neutral-400 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => goStage('email_address', 1)}
                        className="w-full min-h-[64px] p-4 rounded-2xl border border-neutral-200 hover:border-[#111114] bg-white text-start flex items-center justify-between gap-3 transition-colors cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="w-11 h-11 rounded-2xl bg-[#F5F5F7] text-[#111114] flex items-center justify-center shrink-0">
                            <Mail className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[#111114] truncate">
                              {t.auth.continueWithEmail}
                            </p>
                            <p className="text-xs text-neutral-500 truncate">
                              {t.auth.continueWithEmailSub}
                            </p>
                          </div>
                        </div>
                        <ChevronForward className="w-5 h-5 text-neutral-400 shrink-0" />
                      </button>

                      <div className="flex items-center gap-3 py-1 text-xs text-neutral-400">
                        <div className="flex-1 h-px bg-neutral-100" />
                        <span>{t.auth.orEmail}</span>
                        <div className="flex-1 h-px bg-neutral-100" />
                      </div>

                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={() => void signInWithGoogle()}
                        className="w-full min-h-[52px] px-5 rounded-2xl bg-[#111114] hover:bg-neutral-800 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                          <path
                            fill="#EA4335"
                            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                          />
                        </svg>
                        <span>{t.auth.googleBtn}</span>
                      </button>
                    </div>
                  )}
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
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[#DF1B33] text-xs font-bold">
                      <Phone className="w-4 h-4" />
                      <span>{mode === 'login' ? t.auth.signIn : t.auth.register}</span>
                    </div>
                    <h1 className="font-display font-extrabold text-2xl text-[#111114] text-balance">
                      {t.auth.phoneStepTitle}
                    </h1>
                    <p className="text-sm text-neutral-500">{t.auth.phoneStepDesc}</p>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DF1B33] leading-relaxed">
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <select
                      value={dialCountry.code}
                      onChange={(e) => setDialCountryCode(e.target.value)}
                      aria-label="Country code"
                      className="h-12 px-3 rounded-2xl bg-[#F5F5F7] text-xs font-bold text-[#111114] shrink-0 focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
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
                      className="flex-1 min-w-0 h-12 px-4 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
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
                      className="min-h-[44px] text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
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
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                      <span dir="ltr" className="font-semibold text-[#111114]">
                        {dialCountry.flag} {dialCountry.dialCode} {phoneInput}
                      </span>
                      <button
                        type="button"
                        onClick={() => goStage('phone_number', -1)}
                        className="font-semibold text-[#DF1B33] hover:underline cursor-pointer min-h-[36px] px-1"
                      >
                        {t.auth.changeValue}
                      </button>
                    </div>
                    <h1 className="font-display font-extrabold text-2xl text-[#111114] text-balance">
                      {mode === 'login'
                        ? t.auth.passwordStepTitleLogin
                        : t.auth.passwordStepTitleRegister}
                    </h1>
                    <p className="text-sm text-neutral-500">{t.auth.passwordStepDesc}</p>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DF1B33] leading-relaxed">
                      {errorMsg}
                    </div>
                  )}

                  <div className="space-y-3.5">
                    {mode === 'register' && (
                      <div className="relative">
                        <User className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                        <input
                          type="text"
                          required
                          autoFocus
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t.checkout.fullName}
                          className="w-full h-12 ps-11 pe-4 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                        />
                      </div>
                    )}

                    <div className="relative">
                      <Lock className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoFocus={mode === 'login'}
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t.auth.passwordPlaceholder}
                        className="w-full h-12 ps-11 pe-12 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-neutral-500 hover:text-[#111114] absolute top-1/2 -translate-y-1/2 end-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99]"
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
                      className="min-h-[44px] text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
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
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[#DF1B33] text-xs font-bold">
                      <Mail className="w-4 h-4" />
                      <span>{mode === 'login' ? t.auth.signIn : t.auth.register}</span>
                    </div>
                    <h1 className="font-display font-extrabold text-2xl text-[#111114] text-balance">
                      {t.auth.emailStepTitle}
                    </h1>
                    <p className="text-sm text-neutral-500">{t.auth.emailStepDesc}</p>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DF1B33] leading-relaxed">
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
                    className="w-full h-12 px-4 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                  />

                  <button
                    type="submit"
                    className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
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
                      className="min-h-[44px] text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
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
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                      <span dir="ltr" className="font-semibold text-[#111114] truncate">
                        {email}
                      </span>
                      <button
                        type="button"
                        onClick={() => goStage('email_address', -1)}
                        className="font-semibold text-[#DF1B33] hover:underline cursor-pointer min-h-[36px] px-1 shrink-0"
                      >
                        {t.auth.changeValue}
                      </button>
                    </div>
                    <h1 className="font-display font-extrabold text-2xl text-[#111114] text-balance">
                      {mode === 'login'
                        ? t.auth.passwordStepTitleLogin
                        : t.auth.passwordStepTitleRegister}
                    </h1>
                    <p className="text-sm text-neutral-500">{t.auth.passwordStepDesc}</p>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DF1B33] leading-relaxed">
                      {errorMsg}
                    </div>
                  )}

                  <div className="space-y-3.5">
                    {mode === 'register' && (
                      <div className="relative">
                        <User className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                        <input
                          type="text"
                          required
                          autoFocus
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t.checkout.fullName}
                          className="w-full h-12 ps-11 pe-4 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                        />
                      </div>
                    )}

                    <div className="relative">
                      <Lock className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoFocus={mode === 'login'}
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t.auth.passwordPlaceholder}
                        className="w-full h-12 ps-11 pe-12 rounded-2xl bg-[#F5F5F7] text-base focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-neutral-500 hover:text-[#111114] absolute top-1/2 -translate-y-1/2 end-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99]"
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
                      className="min-h-[44px] text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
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
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[#DF1B33] text-xs font-bold">
                      <Globe className="w-4 h-4" />
                      <span>{t.auth.stepCountry}</span>
                    </div>
                    <h2 className="font-display font-extrabold text-2xl text-[#111114] text-balance">
                      {t.auth.chooseCountryTitle}
                    </h2>
                    <p className="text-sm text-neutral-500">{t.auth.chooseCountryDesc}</p>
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
                              ? 'border-[#DF1B33] bg-red-50/40 shadow-xs'
                              : 'border-neutral-200 bg-[#F5F5F7]/60 hover:bg-[#F5F5F7]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-3xl leading-none shrink-0">{c.flag}</span>
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[#111114] truncate">
                                {isRtl ? c.nameAr : c.nameEn}
                              </p>
                              <p className="text-xs text-neutral-500 truncate">
                                {c.dialCode} · {c.currencyCode} ({c.currencySymbol})
                              </p>
                            </div>
                          </div>
                          <ChevronForward className="w-4 h-4 text-neutral-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  {availableZones.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => goStage('region', 1)}
                      className="w-full h-12 rounded-2xl bg-[#111114] hover:bg-neutral-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{t.auth.nextStep}</span>
                      <ForwardIcon className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={savingRegion}
                      onClick={() => void handleConfirmRegion(false)}
                      className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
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
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                      <span className="font-semibold text-[#111114]">
                        {draftCountry.flag}{' '}
                        {isRtl ? draftCountry.nameAr : draftCountry.nameEn}
                      </span>
                      <button
                        type="button"
                        onClick={() => goStage('country', -1)}
                        className="font-semibold text-[#DF1B33] hover:underline cursor-pointer min-h-[36px] px-1"
                      >
                        {t.auth.changeCountry}
                      </button>
                    </div>
                    <h2 className="font-display font-extrabold text-2xl text-[#111114] text-balance">
                      {t.auth.selectZoneLabel}
                    </h2>
                    <p className="text-sm text-neutral-500">{t.auth.selectZoneRequired}</p>
                  </div>

                  {availableZones.length > 6 && (
                    <div className="relative">
                      <Search className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                      <input
                        type="text"
                        value={zoneQuery}
                        onChange={(e) => setZoneQuery(e.target.value)}
                        placeholder={t.auth.searchZonePlaceholder}
                        className="w-full h-11 ps-11 pe-4 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                      />
                    </div>
                  )}

                  {filteredZones.length === 0 ? (
                    <p className="py-6 text-center text-sm text-neutral-500">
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
                            className={`min-h-[48px] px-4 py-3 rounded-2xl border text-sm font-semibold text-start transition-all cursor-pointer flex items-center justify-between gap-2 active:scale-[0.99] ${
                              active
                                ? 'bg-[#111114] text-white border-[#111114] shadow-xs'
                                : 'bg-[#F5F5F7] text-[#111114] border-transparent hover:border-neutral-300'
                            }`}
                          >
                            <span className="truncate">{zone}</span>
                            {active && (
                              <CheckCircle2 className="w-4 h-4 text-[#DF1B33] shrink-0" />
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
                      className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <span>{savingRegion ? t.auth.pleaseWait : t.auth.enterWithRegion}</span>
                      <ForwardIcon className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={!canConfirmRegion || savingRegion}
                      onClick={() => void handleConfirmRegion(true)}
                      className="w-full min-h-[44px] rounded-2xl border border-neutral-200 hover:border-[#111114] text-[#111114] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <MapPin className="w-4 h-4 text-[#DF1B33]" />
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
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[#DF1B33] text-xs font-bold">
                        <MapPin className="w-4 h-4" />
                        <span>
                          {draftCountry.flag}{' '}
                          {isRtl ? draftCountry.nameAr : draftCountry.nameEn}
                          {draftZone ? ` · ${draftZone}` : ''}
                        </span>
                      </div>
                      <h2 className="font-display font-extrabold text-xl text-[#111114]">
                        {t.auth.stepLocation}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {['Home', 'Work', 'Other'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAddrLabel(preset)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            addrLabel === preset
                              ? 'bg-[#111114] text-white'
                              : 'bg-[#F5F5F7] text-neutral-700'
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
                      className="w-full h-12 rounded-2xl bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {savingLocation ? t.auth.pleaseWait : t.auth.saveLocationFinish}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('home', { replace: true })}
                      className="w-full min-h-[44px] text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer flex items-center justify-center gap-1.5"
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
  );
};
