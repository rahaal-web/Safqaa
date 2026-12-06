import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Globe,
  Mail,
  MailCheck,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { auth } from '../lib/firebase';
import { Address } from '../types/store';
import { BrandLogo } from './BrandLogo';
import { LocationMapPicker, PickedLocationData } from './LocationMapPicker';

interface AuthPageProps {
  quotaExceeded?: boolean;
}

type OnboardingStep = 'account' | 'country' | 'location';

export const AuthPage: React.FC<AuthPageProps> = ({ quotaExceeded = false }) => {
  const {
    user,
    userProfile,
    isUserVerified,
    authLoading,
    activeCountries,
    selectedCountry,
    selectCountry,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerification,
    saveProfileChanges,
    navigate,
    goBack,
    showToast,
    t,
    isRtl,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const [step, setStep] = useState<OnboardingStep>('account');
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>('phone');
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Email/Pass state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);

  // Phone + OTP state
  const regCountries = activeCountries.filter((c) => c.allowRegistration);
  const [dialCountryCode, setDialCountryCode] = useState(
    regCountries[0]?.code || selectedCountry.code
  );
  const dialCountry =
    regCountries.find((c) => c.code === dialCountryCode) ||
    regCountries[0] ||
    selectedCountry;
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phoneSending, setPhoneSending] = useState(false);
  const [phoneVerifying, setPhoneVerifying] = useState(false);
  const confirmResultRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  // Step 3 Location Map State
  const [addrLabel, setAddrLabel] = useState('Home');
  const [pickedLocation, setPickedLocation] = useState<PickedLocationData | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);

  useEffect(() => {
    return () => {
      try {
        recaptchaRef.current?.clear();
      } catch {
        // ignore cleanup error
      }
      recaptchaRef.current = null;
    };
  }, []);

  // Automatically advance onboarding if user becomes verified from Step 1
  useEffect(() => {
    if (user && isUserVerified && step === 'account') {
      if (userProfile?.addresses && userProfile.addresses.length > 0) {
        navigate('home');
      } else {
        setStep('country');
      }
    }
  }, [isUserVerified, navigate, step, user, userProfile?.addresses]);

  if (user && !isUserVerified) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl p-8 border border-neutral-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
            <MailCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display font-bold text-xl text-[#111114]">
            {isRtl ? 'تأكيد البريد الإلكتروني' : 'Verify your email'}
          </h1>
          <p className="text-sm text-neutral-600">
            {isRtl ? (
              <>
                أرسلنا رابط التفعيل إلى <strong>{user.email}</strong>. افتح الرابط ثم حدّث الصفحة لإتمام الطلبات.
              </>
            ) : (
              <>
                We sent a verification link to <strong>{user.email}</strong>. Click the link, then refresh this page to unlock checkout and saved orders.
              </>
            )}
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
            >
              {isRtl ? 'لقد فعّلت بريدي الإلكتروني' : 'I Verified My Email'}
            </button>
            <button
              type="button"
              onClick={() => void resendVerification()}
              className="py-3 rounded-full border border-neutral-200 text-sm font-semibold text-[#111114] cursor-pointer"
            >
              {isRtl ? 'إعادة إرسال رابط التفعيل' : 'Resend Verification Email'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!dialCountry.allowRegistration) {
      setErrorMsg(
        isRtl
          ? 'التسجيل غير متاح حالياً في هذه الدولة.'
          : 'Registration is currently unavailable in this country.'
      );
      return;
    }

    const digits = phoneInput.replace(/[^\d]/g, '').replace(/^0+/, '');
    if (digits.length < 7) {
      setErrorMsg(
        isRtl ? 'يرجى إدخال رقم هاتف صحيح.' : 'Please enter a valid phone number.'
      );
      return;
    }

    const fullPhone = `${dialCountry.dialCode}${digits}`;
    setPhoneSending(true);
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'safqa-recaptcha-container', {
          size: 'invisible',
        });
      }
      const confirmation = await signInWithPhoneNumber(
        auth,
        fullPhone,
        recaptchaRef.current
      );
      confirmResultRef.current = confirmation;
      setOtpSent(true);
      showToast(
        isRtl ? `تم إرسال رمز التحقق إلى ${fullPhone}` : `Verification code sent to ${fullPhone}`,
        'success'
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      try {
        recaptchaRef.current?.clear();
      } catch {
        // ignore
      }
      recaptchaRef.current = null;

      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          isRtl
            ? 'تسجيل الدخول برقم الهاتف غير مفعّل بعد في Firebase Console → Authentication → Sign-in method. يمكنك استخدام Google أو البريد الإلكتروني حالياً.'
            : 'Phone authentication is not enabled in Firebase Console yet (Authentication → Sign-in method → Phone). Please enable it there or use Google Sign-In above.'
        );
      } else if (code === 'auth/billing-not-enabled') {
        setErrorMsg(
          isRtl
            ? 'إرسال رسائل SMS الحقيقية يتطلب تفعيل الفوترة أو إضافة أرقام اختبار (Test Phone Numbers) في Firebase Console.'
            : 'Live SMS delivery requires Firebase Blaze billing or configuring Test Phone Numbers in Firebase Console → Authentication → Phone.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to send OTP code.');
      }
    } finally {
      setPhoneSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmResultRef.current || otpInput.trim().length < 6) return;
    setErrorMsg(null);
    setPhoneVerifying(true);
    try {
      const cred = await confirmResultRef.current.confirm(otpInput.trim());
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await selectCountry(dialCountry.code);
      showToast(
        isRtl ? 'تم التحقق من رقم الهاتف بنجاح!' : 'Phone number verified!',
        'success'
      );
      setStep('country');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isRtl
          ? 'رمز التحقق غير صحيح.'
          : 'Invalid verification code.'
      );
    } finally {
      setPhoneVerifying(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mode === 'login') {
      const res = await signInWithEmail(email, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    } else {
      const res = await signUpWithEmail(name, email, password);
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      } else if (res.needsVerification) {
        setNeedsVerify(true);
      }
    }
  };

  const handleFinishLocation = async () => {
    if (!pickedLocation) {
      navigate('home');
      return;
    }
    if (!pickedLocation.withinZone) {
      showToast(t.checkout.outsideZoneWarning, 'error');
      return;
    }
    if (!pickedLocation.street.trim() || !pickedLocation.city.trim()) {
      showToast(
        isRtl ? 'يرجى تحديد الشارع والمدينة على الخريطة.' : 'Please select street and city.',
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
        phone: user?.phoneNumber || phoneInput || selectedCountry.dialCode,
        street: pickedLocation.street.trim(),
        building: pickedLocation.building.trim(),
        apartment: pickedLocation.apartment.trim(),
        landmark: pickedLocation.landmark.trim(),
        city: pickedLocation.city.trim(),
        postalCode: pickedLocation.postalCode.trim(),
        country: pickedLocation.country,
        countryCode: pickedLocation.countryCode,
        lat: pickedLocation.lat,
        lng: pickedLocation.lng,
        isDefault: true,
      };
      await saveProfileChanges({
        countryCode: selectedCountry.code,
        countryName: selectedCountry.nameEn,
        addresses: [newAddr],
      });
      navigate('home');
    } finally {
      setSavingLocation(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 sm:py-12 space-y-5">
      {/* Top Back & Onboarding Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (step === 'location') setStep('country');
            else if (step === 'country' && !isUserVerified) setStep('account');
            else goBack();
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-[#111114] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.product.back}</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold">
          {(
            [
              { id: 'account', label: t.auth.stepAccount },
              { id: 'country', label: t.auth.stepCountry },
              { id: 'location', label: t.auth.stepLocation },
            ] as const
          ).map((s) => (
            <span
              key={s.id}
              className={`px-3 py-1 rounded-full ${
                step === s.id
                  ? 'bg-[#DF1B33] text-white'
                  : 'bg-[#F5F5F7] text-neutral-500'
              }`}
            >
              {s.label}
            </span>
          ))}
        </div>
      </div>

      {/* Step 1: Account Auth (Phone OTP, Email, Google) */}
      {step === 'account' && (
        <div className="max-w-md mx-auto bg-white rounded-3xl p-6 sm:p-8 border border-neutral-100 shadow-[0_12px_36px_rgba(0,0,0,0.06)] space-y-6">
          <div className="text-center space-y-2">
            <BrandLogo size="md" showSubtitle />
            <h1 className="font-display font-bold text-xl text-[#111114] pt-2">
              {mode === 'login' ? t.auth.welcomeBack : t.auth.createAccount}
            </h1>
            <p className="text-xs text-neutral-500">{t.auth.subtitle}</p>
          </div>

          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithGoogle()}
            className="w-full py-3.5 px-5 rounded-full bg-[#111114] hover:bg-neutral-800 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>{t.auth.googleBtn}</span>
          </button>

          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <div className="flex-1 h-px bg-neutral-200" />
            <span>{t.auth.orEmail}</span>
            <div className="flex-1 h-px bg-neutral-200" />
          </div>

          {/* Auth Method Selector: Phone OTP vs Email */}
          <div className="grid grid-cols-2 p-1 rounded-full bg-[#F5F5F7]">
            <button
              type="button"
              onClick={() => {
                setAuthMethod('phone');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                authMethod === 'phone' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{t.auth.phoneTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMethod('email');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                authMethod === 'email' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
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

          {authMethod === 'phone' ? (
            !otpSent ? (
              <form onSubmit={handleSendPhoneOtp} className="space-y-3.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`${t.checkout.fullName} (${isRtl ? 'اختياري' : 'Optional'})`}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
                <div className="flex gap-2">
                  <select
                    value={dialCountry.code}
                    onChange={(e) => setDialCountryCode(e.target.value)}
                    aria-label="Country code"
                    className="px-3 py-3 rounded-2xl bg-[#F5F5F7] text-xs font-bold text-[#111114] shrink-0"
                  >
                    {(regCountries.length > 0 ? regCountries : activeCountries).map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.flag} {c.dialCode}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder={t.auth.phonePlaceholder}
                    className="flex-1 px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={phoneSending}
                  className="w-full py-3.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {phoneSending ? t.auth.pleaseWait : t.auth.sendOtp}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <input
                  type="text"
                  required
                  dir="ltr"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={t.auth.otpPlaceholder}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-center font-mono text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
                <button
                  type="submit"
                  disabled={phoneVerifying}
                  className="w-full py-3.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {phoneVerifying ? t.auth.pleaseWait : t.auth.verifyOtp}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpInput('');
                  }}
                  className="w-full text-xs text-neutral-500 hover:text-[#111114] cursor-pointer"
                >
                  {t.auth.resendOtp}
                </button>
              </form>
            )
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 p-1 rounded-full bg-[#F5F5F7]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    mode === 'login' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
                  }`}
                >
                  {t.auth.signIn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    mode === 'register' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
                  }`}
                >
                  {t.auth.register}
                </button>
              </div>

              {needsVerify && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {isRtl
                    ? 'تم إنشاء الحساب! تفقد بريدك الإلكتروني لتأكيد الحساب.'
                    : 'Account created! Check your inbox for the verification link.'}
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.checkout.fullName}
                    className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                  />
                )}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {authLoading
                    ? t.auth.pleaseWait
                    : mode === 'login'
                    ? t.auth.signIn
                    : t.auth.register}
                </button>
              </form>
            </div>
          )}

          <div id="safqa-recaptcha-container" />

          <button
            type="button"
            onClick={() => navigate('home')}
            className="w-full text-center text-xs text-neutral-500 hover:text-[#111114] cursor-pointer"
          >
            {t.auth.guest}
          </button>
        </div>
      )}

      {/* Step 2: Select Country */}
      {step === 'country' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-neutral-100 shadow-sm space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#DF1B33]">
              <Globe className="w-5 h-5" />
              <span className="text-xs font-bold uppercase tracking-wider">
                {t.auth.stepCountry}
              </span>
            </div>
            <h2 className="font-display font-extrabold text-2xl text-[#111114]">
              {t.auth.chooseCountryTitle}
            </h2>
            <p className="text-sm text-neutral-500">{t.auth.chooseCountryDesc}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeCountries.map((c) => {
              const active = c.code === selectedCountry.code;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void selectCountry(c.code)}
                  className={`p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    active
                      ? 'border-[#DF1B33] bg-red-50/40 shadow-xs'
                      : 'border-neutral-200 bg-[#F5F5F7]/60 hover:bg-[#F5F5F7]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl leading-none">{c.flag}</span>
                    <div>
                      <p className="font-bold text-sm text-[#111114]">
                        {isRtl ? c.nameAr : c.nameEn}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {c.dialCode} · {c.currencyCode} ({c.currencySymbol})
                      </p>
                    </div>
                  </div>
                  {active && <CheckCircle2 className="w-5 h-5 text-[#DF1B33]" />}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStep('location')}
              className="px-7 py-3 rounded-full bg-[#111114] hover:bg-[#DF1B33] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>{t.auth.continueToMap}</span>
              <ForwardIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Pin Delivery Address on Interactive Map */}
      {step === 'location' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-neutral-100 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#DF1B33]">
                <MapPin className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  {selectedCountry.flag} {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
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
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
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
            country={selectedCountry}
            onChange={setPickedLocation}
            quotaExceeded={quotaExceeded}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.auth.skipLocation}</span>
            </button>

            <button
              type="button"
              disabled={savingLocation || (pickedLocation ? !pickedLocation.withinZone : false)}
              onClick={() => void handleFinishLocation()}
              className="px-7 py-3 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingLocation ? t.auth.pleaseWait : t.auth.saveLocationFinish}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
