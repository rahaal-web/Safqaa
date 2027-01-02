import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { Address, RegistrationStepId } from '../types/store';
import {
  getEffectiveAuthMode,
  getEnabledRegistrationSteps,
  getNextRegistrationStep,
  getPrevRegistrationStep,
} from '../utils/authSettings';
import {
  DEFAULT_LOCAL_DIAL_CODE,
  matchGpsToAllowedAreas,
  parseGovernoratePlaces,
} from '../utils/locations';
import { isVerifiedBootstrappedAdmin } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import type { PickedLocationData } from './LocationMapPicker';

const LazyLocationMapPicker = React.lazy(() =>
  import('./LocationMapPicker').then((m) => ({ default: m.LocationMapPicker }))
);

interface AuthPageProps {
  quotaExceeded?: boolean;
}

interface CapturedGpsLocation {
  lat: number;
  lng: number;
  accuracy?: number;
  inCoverage: boolean;
  matchType: 'polygon' | 'radius' | 'none';
  matchedGovCode?: string;
  matchedPlace?: string;
}

type OnboardingStage =
  | 'method'
  | 'phone_number'
  | 'phone_password'
  | 'email_address'
  | 'email_password'
  | 'gps'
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
    authSettings,
    showToast,
    t,
    isRtl,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const ChevronForward = isRtl ? ChevronLeft : ChevronRight;

  const [stage, setStage] = useState<OnboardingStage>(() => {
    if (user && needsRegionSelection) {
      const initialSteps = getEnabledRegistrationSteps(authSettings, { hasPlaces: true });
      return initialSteps[0] || 'method';
    }
    return 'method';
  });
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const [mode, setMode] = useState<'login' | 'register'>(() =>
    getEffectiveAuthMode(authSettings, authInitialMode)
  );
  const [loginChannel, setLoginChannel] = useState<'phone' | 'email'>(() =>
    authSettings.loginMethods.phone
      ? 'phone'
      : authSettings.loginMethods.email
      ? 'email'
      : 'phone'
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const effectiveMode = getEffectiveAuthMode(authSettings, mode);

  useEffect(() => {
    if (!user && stage === 'method') {
      setMode(getEffectiveAuthMode(authSettings, authInitialMode));
    }
  }, [authInitialMode, authSettings, stage, user]);

  useEffect(() => {
    if (effectiveMode !== mode) {
      setMode(effectiveMode);
    }
  }, [effectiveMode, mode]);

  useEffect(() => {
    if (loginChannel === 'phone' && !authSettings.loginMethods.phone && authSettings.loginMethods.email) {
      setLoginChannel('email');
    } else if (
      loginChannel === 'email' &&
      !authSettings.loginMethods.email &&
      authSettings.loginMethods.phone
    ) {
      setLoginChannel('phone');
    }
  }, [authSettings.loginMethods.email, authSettings.loginMethods.phone, loginChannel]);

  useEffect(() => {
    if (user) return;
    if (
      (stage === 'phone_number' || stage === 'phone_password') &&
      (!authSettings.allowRegistration || !authSettings.registerMethods.phone)
    ) {
      setStage('method');
    } else if (
      (stage === 'email_address' || stage === 'email_password') &&
      (!authSettings.allowRegistration || !authSettings.registerMethods.email)
    ) {
      setStage('method');
    }
  }, [
    authSettings.allowRegistration,
    authSettings.registerMethods.email,
    authSettings.registerMethods.phone,
    stage,
    user,
  ]);

  // Credentials state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryRedirectProvider, setRetryRedirectProvider] = useState<'google' | null>(null);

  useEffect(() => {
    if (authError) {
      setErrorMsg(authError);
    }
  }, [authError]);

  const [phoneInput, setPhoneInput] = useState('');

  // Governorate -> Place (البلد) -> Map selection state
  const [draftCountryCode, setDraftCountryCode] = useState(
    () => userProfile?.countryCode || activeCountries[0]?.code || selectedCountry.code
  );
  const draftGov =
    activeCountries.find((c) => c.code === draftCountryCode) ||
    activeCountries[0] ||
    selectedCountry;

  const govPlaces = useMemo(
    () => parseGovernoratePlaces(draftGov.deliveryZones),
    [draftGov.deliveryZones]
  );

  const [zoneQuery, setZoneQuery] = useState('');
  const [draftPlace, setDraftPlace] = useState(() => {
    const saved = (userProfile?.selectedZone || selectedZone || '').trim();
    return govPlaces.includes(saved) ? saved : '';
  });

  // Mandatory Current GPS Location State (Step 1 of 4 in Location Phase)
  const [gpsLocation, setGpsLocation] = useState<CapturedGpsLocation | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsDenied, setGpsDenied] = useState(false);
  const [registerGpsConfirmed, setRegisterGpsConfirmed] = useState(false);

  // Map Pin State (Step 4 of 4)
  const [addrLabel, setAddrLabel] = useState('Home');
  const [pickedLocation, setPickedLocation] = useState<PickedLocationData | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);

  const goStage = (next: OnboardingStage, direction: 1 | -1 = 1) => {
    setErrorMsg(null);
    setRetryRedirectProvider(null);
    setNavDirection(direction);
    setStage(next);
  };

  const prevUserUidRef = useRef<string | null>(user?.uid ?? null);
  useEffect(() => {
    const prevUid = prevUserUidRef.current;
    const nextUid = user?.uid ?? null;
    prevUserUidRef.current = nextUid;
    // Only reset GPS when an authenticated user signs out — keep pre-registration GPS verified across sign-up!
    if (prevUid && !nextUid) {
      setGpsLocation(null);
      setGpsError(null);
      setGpsDenied(false);
      setRegisterGpsConfirmed(false);
    }
  }, [user?.uid]);

  const orderedLocationSteps = useMemo(
    () => getEnabledRegistrationSteps(authSettings, { hasPlaces: govPlaces.length > 0 }),
    [authSettings, govPlaces.length]
  );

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
      const preferredCode =
        userProfile?.countryCode && activeCountries.some((c) => c.code === userProfile.countryCode)
          ? userProfile.countryCode
          : activeCountries[0]?.code || selectedCountry.code;
      const govObj = activeCountries.find((c) => c.code === preferredCode);
      const places = parseGovernoratePlaces(govObj?.deliveryZones);
      const enabledSteps = getEnabledRegistrationSteps(authSettings, {
        hasPlaces: places.length > 0,
      });

      if (enabledSteps.length === 0) {
        navigate('home', { replace: true });
        return;
      }

      const isGpsValid = Boolean(gpsLocation?.inCoverage);
      if (ACCOUNT_STAGES.includes(stage)) {
        const gpsGovCode =
          isGpsValid &&
          gpsLocation?.matchedGovCode &&
          activeCountries.some((c) => c.code === gpsLocation.matchedGovCode)
            ? gpsLocation.matchedGovCode
            : preferredCode;
        const resolvedGovObj = activeCountries.find((c) => c.code === gpsGovCode);
        const resolvedPlaces = parseGovernoratePlaces(resolvedGovObj?.deliveryZones);
        setDraftCountryCode(gpsGovCode);
        const saved = (userProfile?.selectedZone || '').trim();
        if (isGpsValid && gpsLocation?.matchedPlace && resolvedPlaces.includes(gpsLocation.matchedPlace)) {
          setDraftPlace(gpsLocation.matchedPlace);
        } else {
          setDraftPlace(resolvedPlaces.includes(saved) ? saved : '');
        }
        setNavDirection(1);
        setStage(!isGpsValid ? 'gps' : enabledSteps[0]);
      } else if (!isGpsValid && stage !== 'gps') {
        setNavDirection(-1);
        setStage('gps');
      } else if (stage !== 'gps' && !orderedLocationSteps.includes(stage as RegistrationStepId)) {
        setNavDirection(1);
        setStage(orderedLocationSteps[0] || enabledSteps[0]);
      }
      return;
    }
    if (isVerifiedBootstrappedAdmin(user)) {
      navigate('admin', { replace: true });
      return;
    }
    if (ACCOUNT_STAGES.includes(stage)) {
      navigate('home', { replace: true });
    }
  }, [
    activeCountries,
    authSettings,
    isUserVerified,
    navigate,
    needsRegionSelection,
    gpsLocation,
    orderedLocationSteps,
    profileReady,
    selectedCountry.code,
    stage,
    user,
    userProfile?.countryCode,
    userProfile?.selectedZone,
  ]);

  const isGpsVerifiedInArea = Boolean(gpsLocation && gpsLocation.inCoverage);

  const requireGpsForRegistration = (opts?: { redirectToGpsStage?: boolean }): boolean => {
    if (!gpsLocation) {
      const msg = t.auth.enableGpsRequiredBeforeRegister;
      setErrorMsg(msg);
      showToast(msg, 'error');
      if (opts?.redirectToGpsStage) goStage('gps', -1);
      return false;
    }
    if (!gpsLocation.inCoverage) {
      const msg = t.auth.enableGpsOutsideAreaDesc;
      setErrorMsg(msg);
      showToast(msg, 'error');
      if (opts?.redirectToGpsStage) goStage('gps', -1);
      return false;
    }
    return true;
  };

  const handleRequestMandatoryGps = () => {
    setGpsError(null);
    setErrorMsg(null);
    setGpsDenied(false);
    if (!navigator.geolocation) {
      setGpsError(
        isRtl
          ? 'المتصفح الحالي لا يدعم خدمة تحديد الموقع (GPS). يرجى استخدام متصفح حديث يدعم تحديد الموقع لإتمام التسجيل.'
          : 'Your browser does not support GPS geolocation. Please use a supported browser to complete registration.'
      );
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const accuracy = Number.isFinite(position.coords.accuracy)
          ? Math.round(position.coords.accuracy)
          : undefined;

        const detected = matchGpsToAllowedAreas(lat, lng, activeCountries);
        if (detected.inCoverage && detected.govCode) {
          setDraftCountryCode(detected.govCode);
          const matchedGov = activeCountries.find((c) => c.code === detected.govCode);
          const govPlaceList = parseGovernoratePlaces(matchedGov?.deliveryZones);
          if (detected.placeName && govPlaceList.includes(detected.placeName)) {
            setDraftPlace(detected.placeName);
          } else {
            setDraftPlace('');
          }
        }

        setGpsLocation({
          lat,
          lng,
          accuracy,
          inCoverage: detected.inCoverage,
          matchType: detected.matchType,
          matchedGovCode: detected.govCode,
          matchedPlace: detected.placeName,
        });
        setGpsLoading(false);

        if (detected.inCoverage) {
          setGpsError(null);
          showToast(t.auth.enableGpsSuccess, 'success');
        } else {
          setRegisterGpsConfirmed(false);
          setGpsError(t.auth.enableGpsOutsideAreaDesc);
          showToast(t.auth.enableGpsOutsideAreaDesc, 'error');
        }
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsDenied(true);
          setGpsError(t.auth.enableGpsDeniedHelp);
        } else {
          setGpsError(t.auth.enableGpsUnavailableHelp);
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const filteredPlaces = useMemo(() => {
    const q = zoneQuery.trim().toLowerCase();
    if (!q) return govPlaces;
    return govPlaces.filter((p) => p.toLowerCase().includes(q));
  }, [govPlaces, zoneQuery]);

  const isLocationPhase =
    stage === 'gps' || stage === 'country' || stage === 'region' || stage === 'location';

  const getStepTitle = (stepId: RegistrationStepId): string => {
    switch (stepId) {
      case 'gps':
        return t.auth.stepGps;
      case 'country':
        return t.auth.stepCountry;
      case 'region':
        return t.auth.stepRegion;
      case 'location':
        return t.auth.stepLocation;
    }
  };

  // Step progress mapping (GPS verification is strictly Step 1 of registration)
  const isPreAuthGpsGate =
    effectiveMode === 'register' &&
    !user &&
    stage === 'method' &&
    (!isGpsVerifiedInArea || !registerGpsConfirmed);

  const nonGpsLocationSteps = useMemo(
    () => orderedLocationSteps.filter((id) => id !== 'gps'),
    [orderedLocationSteps]
  );

  const { currentStepNum, totalSteps, currentStepTitle } = useMemo(() => {
    const locationCount = orderedLocationSteps.length;
    const registerTotal = 3 + nonGpsLocationSteps.length;
    switch (stage) {
      case 'method':
        if (isPreAuthGpsGate) {
          return {
            currentStepNum: 1,
            totalSteps: registerTotal,
            currentStepTitle: t.auth.stepGps,
          };
        }
        return {
          currentStepNum: effectiveMode === 'register' ? 2 : 1,
          totalSteps: effectiveMode === 'register' ? registerTotal : 2 + locationCount,
          currentStepTitle: t.auth.stepAccount,
        };
      case 'phone_number':
      case 'email_address':
      case 'phone_password':
      case 'email_password':
        return {
          currentStepNum: mode === 'register' ? 3 : 2,
          totalSteps: mode === 'register' ? registerTotal : 2 + locationCount,
          currentStepTitle: t.auth.stepDetails,
        };
      case 'gps':
      case 'country':
      case 'region':
      case 'location': {
        const idx = orderedLocationSteps.indexOf(stage);
        return {
          currentStepNum: idx >= 0 ? idx + 1 : 1,
          totalSteps: Math.max(1, locationCount),
          currentStepTitle: getStepTitle(stage),
        };
      }
    }
  }, [
    effectiveMode,
    isPreAuthGpsGate,
    mode,
    nonGpsLocationSteps.length,
    orderedLocationSteps,
    stage,
    t.auth,
  ]);

  const progressPct =
    stage === 'phone_password' || stage === 'email_password'
      ? Math.min(95, Math.round((2 / Math.max(2, totalSteps)) * 100))
      : isLocationPhase
      ? Math.round((currentStepNum / Math.max(1, totalSteps)) * 100)
      : Math.round((currentStepNum / Math.max(1, totalSteps)) * 100);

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
      case 'gps':
      case 'country':
      case 'region':
      case 'location': {
        const prev = getPrevRegistrationStep(stage, orderedLocationSteps);
        if (prev) {
          goStage(prev, -1);
        } else {
          navigate('splash', { replace: true });
        }
        break;
      }
      case 'method':
        if (effectiveMode === 'register' && isGpsVerifiedInArea && registerGpsConfirmed) {
          setRegisterGpsConfirmed(false);
          break;
        }
        navigate('splash', { replace: true });
        break;
    }
  };

  const requireTermsConsent = () => {
    if (effectiveMode === 'register' && !acceptedTerms) {
      setErrorMsg(
        isRtl
          ? 'يرجى الموافقة على شروط الاستخدام وسياسة الخصوصية لإنشاء الحساب.'
          : 'Please accept the Terms of Use and Privacy Policy to create an account.'
      );
      return false;
    }
    return true;
  };

  const handleGoogleAuth = async (preferRedirect = false) => {
    setErrorMsg(null);
    setRetryRedirectProvider(null);
    clearAuthError();
    if (effectiveMode === 'register' && !requireGpsForRegistration()) return;
    if (!requireTermsConsent()) return;
    const res = await signInWithGoogle(preferRedirect);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      setRetryRedirectProvider(res.canRetryWithRedirect ? 'google' : null);
    }
  };

  const handleSingleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setRetryRedirectProvider(null);
    clearAuthError();
    if (loginChannel === 'phone') {
      const digits = phoneInput.replace(/[^\d]/g, '');
      if (digits.length < 7) {
        setErrorMsg(t.auth.phoneInvalid);
        return;
      }
      const res = await signInWithPhonePassword(DEFAULT_LOCAL_DIAL_CODE, phoneInput, password);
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
    if (mode === 'register' && !requireGpsForRegistration()) return;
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
      const res = await signInWithPhonePassword(DEFAULT_LOCAL_DIAL_CODE, phoneInput, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    } else {
      if (!requireGpsForRegistration()) return;
      if (!requireTermsConsent()) return;
      const res = await signUpWithPhonePassword(name, DEFAULT_LOCAL_DIAL_CODE, phoneInput, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    }
  };

  const handleEmailNext = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mode === 'register' && !requireGpsForRegistration()) return;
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
      if (!requireGpsForRegistration()) return;
      if (!requireTermsConsent()) return;
      const res = await signUpWithEmail(name, email, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    }
  };

  const handleCompleteOnboarding = async (overrides?: {
    govCode?: string;
    place?: string;
  }) => {
    if (!requireGpsForRegistration({ redirectToGpsStage: true })) {
      return;
    }

    const targetGov =
      (overrides?.govCode
        ? activeCountries.find((c) => c.code === overrides.govCode)
        : null) || draftGov;
    const targetGovPlaces = parseGovernoratePlaces(targetGov.deliveryZones);
    const hasLocationStep = orderedLocationSteps.includes('location');

    const resolvedPlace =
      overrides?.place ||
      draftPlace ||
      pickedLocation?.city?.trim() ||
      (targetGovPlaces.length > 0 ? targetGovPlaces[0] : '') ||
      (isRtl ? targetGov.nameAr : targetGov.nameEn);

    if (hasLocationStep && (stage === 'location' || pickedLocation)) {
      if (!pickedLocation || !pickedLocation.withinZone) {
        if (stage === 'location') {
          const msg = isRtl
            ? `المكان المحدد خارج نطاق التوصيل لـ ${resolvedPlace}، ولا يمكن المتابعة قبل تحديد موقع داخل الحدود.`
            : `Selected location is outside the delivery boundary for ${resolvedPlace}.`;
          setErrorMsg(msg);
          showToast(msg, 'error');
          return;
        }
      }
    }

    const resolvedStreet =
      pickedLocation?.street?.trim() ||
      resolvedPlace ||
      (isRtl ? 'موقع محدد على الخريطة' : 'Pinned Map Location');

    setSavingLocation(true);
    try {
      const newAddr: Address | null =
        hasLocationStep && pickedLocation && pickedLocation.withinZone
          ? {
              id: `addr-${Date.now()}`,
              label: addrLabel,
              fullName:
                userProfile?.displayName || user?.displayName || name || 'Safqah Member',
              phone:
                userProfile?.phone ||
                user?.phoneNumber ||
                phoneInput ||
                DEFAULT_LOCAL_DIAL_CODE,
              street: resolvedStreet,
              building: pickedLocation.building?.trim() || '',
              apartment: pickedLocation.apartment?.trim() || '',
              landmark: pickedLocation.landmark?.trim() || '',
              city: resolvedPlace,
              postalCode: pickedLocation.postalCode?.trim() || '',
              country: isRtl ? targetGov.nameAr : targetGov.nameEn,
              countryCode: targetGov.code,
              lat: pickedLocation.lat ?? gpsLocation?.lat,
              lng: pickedLocation.lng ?? gpsLocation?.lng,
              isDefault: true,
            }
          : null;

      await saveProfileChanges({
        countryCode: targetGov.code,
        countryName: targetGov.nameAr || targetGov.nameEn,
        selectedZone: resolvedPlace,
        ...(newAddr ? { addresses: [newAddr] } : {}),
      });
      await selectRegion(targetGov.code, resolvedPlace);
      showToast(
        isRtl ? 'تم حفظ بياناتك وإتمام التسجيل بنجاح!' : 'Setup saved & registration complete!',
        'success'
      );
      navigate('home', { replace: true });
    } finally {
      setSavingLocation(false);
    }
  };

  const handleSelectGov = (code: string) => {
    if (!requireGpsForRegistration({ redirectToGpsStage: true })) return;
    setDraftCountryCode(code);
    setZoneQuery('');
    setDraftPlace('');
    const nextGov = activeCountries.find((c) => c.code === code);
    const nextHasPlaces = parseGovernoratePlaces(nextGov?.deliveryZones).length > 0;
    const stepsForNextGov = getEnabledRegistrationSteps(authSettings, {
      hasPlaces: nextHasPlaces,
    });
    const nextStage = getNextRegistrationStep('country', stepsForNextGov);
    if (nextStage) {
      goStage(nextStage, 1);
    }
  };

  const handleSelectPlace = (place: string) => {
    if (!requireGpsForRegistration({ redirectToGpsStage: true })) return;
    setDraftPlace(place);
    const nextStage = getNextRegistrationStep('region', orderedLocationSteps);
    if (nextStage) {
      goStage(nextStage, 1);
    }
  };

  const handleProceedFromLocation = async () => {
    if (!requireGpsForRegistration({ redirectToGpsStage: true })) return;
    const nextStage = getNextRegistrationStep('location', orderedLocationSteps);
    if (nextStage) {
      if (!pickedLocation || !pickedLocation.withinZone) {
        const resolvedPlace =
          draftPlace ||
          pickedLocation?.city?.trim() ||
          (isRtl ? draftGov.nameAr : draftGov.nameEn);
        const msg = isRtl
          ? `المكان المحدد خارج نطاق التوصيل لـ ${resolvedPlace}، ولا يمكن المتابعة قبل تحديد موقع داخل الحدود.`
          : `Selected location is outside the delivery boundary for ${resolvedPlace}.`;
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }
      goStage(nextStage, 1);
      return;
    }
    await handleCompleteOnboarding();
  };

  const slideOffset = (isRtl ? -1 : 1) * navDirection * 24;

  const milestones = useMemo(() => {
    if (isLocationPhase) {
      return orderedLocationSteps.map((id, i) => ({
        num: i + 1,
        title: getStepTitle(id),
      }));
    }
    return [
      { num: 1, title: t.auth.stepGps },
      { num: 2, title: t.auth.stepAccount },
      { num: 3, title: t.auth.stepDetails },
      ...nonGpsLocationSteps.map((id, i) => ({
        num: i + 4,
        title: getStepTitle(id),
      })),
    ];
  }, [isLocationPhase, nonGpsLocationSteps, orderedLocationSteps, t.auth]);

  const isSingleStepLogin = effectiveMode === 'login' && stage === 'method';

  const headerTitle = (() => {
    switch (stage) {
      case 'method':
        if (isPreAuthGpsGate) return t.auth.enableGpsTitle;
        return effectiveMode === 'login' ? t.auth.signIn : t.auth.createAccount;
      case 'phone_number':
        return t.auth.phoneStepTitle;
      case 'phone_password':
      case 'email_password':
        return effectiveMode === 'login'
          ? t.auth.passwordStepTitleLogin
          : t.auth.passwordStepTitleRegister;
      case 'email_address':
        return t.auth.emailStepTitle;
      case 'gps':
        return t.auth.enableGpsTitle;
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
        if (isPreAuthGpsGate) {
          return isRtl
            ? `الخطوة ${currentStepNum} من ${totalSteps}: تفعيل موقعك الحالي (GPS) إجباري للتأكد من أنك داخل الأماكن المحددة.`
            : `Step ${currentStepNum} of ${totalSteps}: Enabling your live GPS location is required to verify you are inside our defined areas.`;
        }
        return effectiveMode === 'login' ? t.auth.singleLoginDesc : t.auth.chooseMethodDesc;
      case 'phone_number':
        return t.auth.phoneStepDesc;
      case 'phone_password':
      case 'email_password':
        return t.auth.passwordStepDesc;
      case 'email_address':
        return t.auth.emailStepDesc;
      case 'gps':
        return isRtl
          ? `الخطوة ${currentStepNum} من ${totalSteps}: تفعيل موقعك الحالي (GPS) إجباري للتأكد من أنك داخل الأماكن المحددة.`
          : `Step ${currentStepNum} of ${totalSteps}: Enabling your live GPS location is required to verify you are inside our defined areas.`;
      case 'country':
        return t.auth.chooseCountryDesc;
      case 'region':
        return t.auth.selectZoneRequired;
      case 'location': {
        const nextStage = getNextRegistrationStep('location', orderedLocationSteps);
        return nextStage
          ? isRtl
            ? `الخطوة ${currentStepNum} من ${totalSteps}: حدد مكانك بدقة على الخريطة ثم تابع.`
            : `Step ${currentStepNum} of ${totalSteps}: Pin your exact location on the map and continue.`
          : isRtl
          ? `الخطوة ${currentStepNum} من ${totalSteps}: راجع مكانك على الخريطة واضغط إتمام التسجيل.`
          : `Step ${currentStepNum} of ${totalSteps}: Confirm your pin on the map and complete registration.`;
      }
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
                  {stage === 'method' && !user && authSettings.allowLogin && authSettings.allowRegistration ? (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setMode((m) => (m === 'login' ? 'register' : 'login'));
                      }}
                      className="min-h-[38px] px-4 rounded-full bg-white/95 hover:bg-white text-[#121211] text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
                    >
                      {effectiveMode === 'login' ? t.auth.register : t.auth.signIn}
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
                    key={`stage-method-${effectiveMode}`}
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    {/* Clean Mode Switch Pills (shown only when both Login and Registration are enabled) */}
                    {authSettings.allowLogin && authSettings.allowRegistration && (
                      <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setMode('login');
                          }}
                          className={`min-h-[42px] rounded-full text-sm font-bold transition-all cursor-pointer ${
                            effectiveMode === 'login'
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
                            effectiveMode === 'register'
                              ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-color)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {t.auth.register}
                        </button>
                      </div>
                    )}

                    {!authSettings.allowLogin && !authSettings.allowRegistration ? (
                      <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-center space-y-2">
                        <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 mx-auto" />
                        <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                          {isRtl
                            ? 'تسجيل الدخول وإنشاء الحسابات معطّلان حالياً من لوحة التحكم.'
                            : 'Sign-in and registration are currently disabled by store administration.'}
                        </p>
                      </div>
                    ) : effectiveMode === 'login' ? (
                      /* SINGLE-STEP LOGIN FORM */
                      <form onSubmit={handleSingleLoginSubmit} className="space-y-4">
                        {authSettings.loginMethods.phone && authSettings.loginMethods.email && (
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
                        )}

                        {errorMsg && (
                          <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed space-y-2">
                            <p>{errorMsg}</p>
                            {retryRedirectProvider && (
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

                        {(authSettings.loginMethods.phone || authSettings.loginMethods.email) && (
                          <>
                            {loginChannel === 'phone' && authSettings.loginMethods.phone ? (
                              <div className="relative">
                                <Phone className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                                <input
                                  type="tel"
                                  inputMode="tel"
                                  required
                                  dir={phoneInput ? 'ltr' : isRtl ? 'rtl' : 'ltr'}
                                  value={phoneInput}
                                  onChange={(e) => setPhoneInput(e.target.value)}
                                  placeholder={t.auth.phonePlaceholder}
                                  className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                                />
                              </div>
                            ) : (
                              <div className="relative">
                                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                                <input
                                  type="email"
                                  required
                                  dir={email ? 'ltr' : isRtl ? 'rtl' : 'ltr'}
                                  value={email}
                                  onChange={(e) => setEmail(e.target.value)}
                                  placeholder={t.auth.emailPlaceholder}
                                  className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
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
                                className="w-full h-12 ps-11 pe-12 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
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
                          </>
                        )}

                        {(authSettings.loginMethods.phone || authSettings.loginMethods.email) &&
                          authSettings.loginMethods.google && (
                            <div className="flex items-center gap-3 py-1 text-xs text-[var(--text-muted)]">
                              <div className="flex-1 h-px bg-[var(--border-color)]" />
                              <span>{t.auth.orEmail}</span>
                              <div className="flex-1 h-px bg-[var(--border-color)]" />
                            </div>
                          )}

                        {authSettings.loginMethods.google && (
                          <div className="space-y-2.5">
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
                          </div>
                        )}

                        {!authSettings.loginMethods.phone &&
                          !authSettings.loginMethods.email &&
                          !authSettings.loginMethods.google && (
                            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-200 text-center">
                              {isRtl
                                ? 'لا توجد طرق تسجيل دخول مفعّلة حالياً.'
                                : 'No sign-in methods are currently enabled.'}
                            </div>
                          )}
                      </form>
                    ) : !isGpsVerifiedInArea || !registerGpsConfirmed ? (
                      /* REGISTRATION STEP 1 (MANDATORY FIRST STEP): Verify Live GPS Inside Drawn Areas */
                      <div className="space-y-4">
                        <div
                          className={`rounded-3xl border p-5 space-y-4 transition-colors ${
                            isGpsVerifiedInArea
                              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                              : gpsLocation && !gpsLocation.inCoverage
                              ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30'
                              : 'bg-[var(--bg-secondary)] border-[var(--border-color)]'
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            <div
                              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                                isGpsVerifiedInArea
                                  ? 'bg-emerald-600 text-white'
                                  : gpsLocation && !gpsLocation.inCoverage
                                  ? 'bg-red-600 text-white'
                                  : 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                              }`}
                            >
                              {gpsLocation && !gpsLocation.inCoverage ? (
                                <AlertTriangle className="w-6 h-6" />
                              ) : isGpsVerifiedInArea ? (
                                <CheckCircle2 className="w-6 h-6" />
                              ) : (
                                <Navigation className="w-6 h-6" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-[11px] font-bold">
                                <ShieldCheck className="w-3.5 h-3.5 text-[var(--brand-ink)]" />
                                <span>
                                  {isRtl
                                    ? 'الخطوة ١: تحديد الموقع (إجباري)'
                                    : 'Step 1: Verify Location (Required)'}
                                </span>
                              </span>
                              <h2 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)]">
                                {isGpsVerifiedInArea
                                  ? t.auth.enableGpsSuccess
                                  : gpsLocation && !gpsLocation.inCoverage
                                  ? t.auth.enableGpsOutsideAreaTitle
                                  : t.auth.enableGpsTitle}
                              </h2>
                              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                                {isGpsVerifiedInArea
                                  ? (() => {
                                      const matchedGov = activeCountries.find(
                                        (c) => c.code === gpsLocation?.matchedGovCode
                                      );
                                      const govLabel = matchedGov
                                        ? isRtl
                                          ? matchedGov.nameAr
                                          : matchedGov.nameEn
                                        : '';
                                      const placeLabel = gpsLocation?.matchedPlace || '';
                                      return isRtl
                                        ? `موقعك داخل نطاق الخدمة (${govLabel}${placeLabel ? ` · ${placeLabel}` : ''}). اضغط التالي لإكمال إنشاء حسابك.`
                                        : `You are inside our service area (${govLabel}${placeLabel ? ` · ${placeLabel}` : ''}). Tap Next to create your account.`;
                                    })()
                                  : gpsError || t.auth.enableGpsRequiredBeforeRegister}
                              </p>
                              {gpsLocation && (
                                <p
                                  className={`text-[11px] font-mono tabular-nums ${
                                    gpsLocation.inCoverage
                                      ? 'text-emerald-700/85 dark:text-emerald-300/85'
                                      : 'text-red-700/85 dark:text-red-300/85'
                                  }`}
                                  dir="ltr"
                                >
                                  {gpsLocation.lat.toFixed(5)}, {gpsLocation.lng.toFixed(5)}
                                  {gpsLocation.accuracy !== undefined ? ` · ~${gpsLocation.accuracy}m` : ''}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                            {!isGpsVerifiedInArea ? (
                              <button
                                type="button"
                                disabled={gpsLoading}
                                onClick={handleRequestMandatoryGps}
                                className={`w-full min-h-[48px] px-5 rounded-full text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 active:scale-[0.99] shadow-xs ${
                                  gpsLocation && !gpsLocation.inCoverage
                                    ? 'bg-red-600 hover:bg-red-700 text-white'
                                    : 'bg-[var(--brand-primary)] hover:opacity-95 text-[var(--brand-on-primary)]'
                                }`}
                              >
                                {gpsLoading ? (
                                  <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>{t.map.locating}</span>
                                  </>
                                ) : (
                                  <>
                                    <Crosshair className="w-4 h-4" />
                                    <span>
                                      {gpsError || (gpsLocation && !gpsLocation.inCoverage)
                                        ? t.auth.enableGpsRetryBtn
                                        : t.auth.enableGpsBtn}
                                    </span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setErrorMsg(null);
                                    setRegisterGpsConfirmed(true);
                                  }}
                                  className="w-full sm:flex-1 min-h-[48px] px-5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99] shrink-0"
                                >
                                  <span>
                                    {isRtl ? 'التالي: اختيار طريقة التسجيل' : 'Next: Choose Sign-Up Method'}
                                  </span>
                                  <ForwardIcon className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={gpsLoading}
                                  onClick={handleRequestMandatoryGps}
                                  className="w-full sm:w-auto min-h-[48px] px-4 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                                >
                                  {gpsLoading ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  )}
                                  <span>{isRtl ? 'تحديث الموقع' : 'Refresh GPS'}</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* REGISTRATION STEP 2: Location Confirmed + Method Choices */
                      <div className="space-y-3">
                        {/* Compact Confirmed Location Pill */}
                        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200 truncate">
                              {(() => {
                                const matchedGov = activeCountries.find(
                                  (c) => c.code === gpsLocation?.matchedGovCode
                                );
                                const govLabel = matchedGov
                                  ? isRtl
                                    ? matchedGov.nameAr
                                    : matchedGov.nameEn
                                  : '';
                                const placeLabel = gpsLocation?.matchedPlace || '';
                                return isRtl
                                  ? `تم تأكيد موقعك: ${govLabel}${placeLabel ? ` · ${placeLabel}` : ''}`
                                  : `Location verified: ${govLabel}${placeLabel ? ` · ${placeLabel}` : ''}`;
                              })()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setRegisterGpsConfirmed(false)}
                            className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 underline underline-offset-2 shrink-0 cursor-pointer"
                          >
                            {isRtl ? 'تعديل' : 'Change'}
                          </button>
                        </div>

                        {errorMsg && (
                          <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed space-y-2">
                            <p>{errorMsg}</p>
                            {retryRedirectProvider && (
                              <button
                                type="button"
                                disabled={authLoading || !isGpsVerifiedInArea}
                                onClick={() => void handleGoogleAuth(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                              >
                                {isRtl
                                  ? 'إكمال الدخول عبر Google بإعادة التوجيه'
                                  : 'Continue with Google Redirect'}
                              </button>
                            )}
                          </div>
                        )}

                        {authSettings.registerMethods.phone && (
                          <button
                            type="button"
                            disabled={!isGpsVerifiedInArea}
                            onClick={() => {
                              if (!requireGpsForRegistration()) return;
                              goStage('phone_number', 1);
                            }}
                            className="w-full min-h-[64px] p-4 rounded-2xl border border-[var(--border-color)] hover:border-[var(--border-strong)] bg-[var(--bg-card)] text-start flex items-center justify-between gap-3 transition-colors cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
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
                        )}

                        {authSettings.registerMethods.email && (
                          <button
                            type="button"
                            disabled={!isGpsVerifiedInArea}
                            onClick={() => {
                              if (!requireGpsForRegistration()) return;
                              goStage('email_address', 1);
                            }}
                            className="w-full min-h-[64px] p-4 rounded-2xl border border-[var(--border-color)] hover:border-[var(--border-strong)] bg-[var(--bg-card)] text-start flex items-center justify-between gap-3 transition-colors cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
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
                        )}

                        {(authSettings.registerMethods.phone ||
                          authSettings.registerMethods.email) &&
                          authSettings.registerMethods.google && (
                            <div className="flex items-center gap-3 py-1 text-xs text-[var(--text-muted)]">
                              <div className="flex-1 h-px bg-[var(--border-color)]" />
                              <span>{t.auth.orEmail}</span>
                              <div className="flex-1 h-px bg-[var(--border-color)]" />
                            </div>
                          )}

                        {authSettings.registerMethods.google && (
                          <div className="space-y-2.5">
                            <button
                              type="button"
                              disabled={authLoading || !isGpsVerifiedInArea || Boolean(user && !profileReady)}
                              onClick={() => void handleGoogleAuth(false)}
                              className="w-full min-h-[52px] px-5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-sm font-bold flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] shadow-xs dark:shadow-none"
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

                        {!authSettings.registerMethods.phone &&
                          !authSettings.registerMethods.email &&
                          !authSettings.registerMethods.google && (
                            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-200 text-center">
                              {isRtl
                                ? 'لا توجد طرق تسجيل حساب مفعّلة حالياً.'
                                : 'No registration methods are currently enabled.'}
                            </div>
                          )}

                        {(authSettings.registerMethods.phone ||
                          authSettings.registerMethods.email ||
                          authSettings.registerMethods.google) && (
                          <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] leading-relaxed cursor-pointer">
                            <input
                              type="checkbox"
                              checked={acceptedTerms}
                              onChange={(e) => {
                                setAcceptedTerms(e.target.checked);
                                if (e.target.checked) setErrorMsg(null);
                              }}
                              className="mt-0.5 w-4 h-4 accent-[var(--brand-primary)] shrink-0 cursor-pointer"
                            />
                            <span>
                              {isRtl ? 'أوافق على ' : 'I agree to the '}
                              <a
                                href="?p=terms"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-[var(--text-primary)] underline underline-offset-2"
                              >
                                {isRtl ? 'شروط الاستخدام' : 'Terms of Use'}
                              </a>
                              {isRtl ? ' و' : ' and '}
                              <a
                                href="?p=privacy"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-[var(--text-primary)] underline underline-offset-2"
                              >
                                {isRtl ? 'سياسة الخصوصية' : 'Privacy Policy'}
                              </a>
                              {isRtl ? '.' : '.'}
                            </span>
                          </label>
                        )}
                      </div>
                    )}

                    {/* Guest Browsing Option */}
                    {authSettings.allowGuestBrowsing && (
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
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{mode === 'login' ? t.auth.signIn : t.auth.register}</span>
                    </div>

                    {errorMsg && (
                      <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed">
                        {errorMsg}
                      </div>
                    )}

                    <div className="relative">
                      <Phone className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        autoFocus
                        dir={phoneInput ? 'ltr' : isRtl ? 'rtl' : 'ltr'}
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder={t.auth.phonePlaceholder}
                        className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      <span>{t.auth.nextStep}</span>
                      <ForwardIcon className="w-4 h-4" />
                    </button>

                    {authSettings.allowLogin && (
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
                    )}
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
                        {phoneInput}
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
                            className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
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
                          className="w-full h-12 ps-11 pe-12 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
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

                    {mode === 'register' && (
                      <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] leading-relaxed cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => {
                            setAcceptedTerms(e.target.checked);
                            if (e.target.checked) setErrorMsg(null);
                          }}
                          className="mt-0.5 w-4 h-4 accent-[var(--brand-primary)] shrink-0 cursor-pointer"
                        />
                        <span>
                          {isRtl ? 'أوافق على ' : 'I agree to the '}
                          <a
                            href="?p=terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[var(--text-primary)] underline underline-offset-2"
                          >
                            {isRtl ? 'شروط الاستخدام' : 'Terms of Use'}
                          </a>
                          {isRtl ? ' و' : ' and '}
                          <a
                            href="?p=privacy"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[var(--text-primary)] underline underline-offset-2"
                          >
                            {isRtl ? 'سياسة الخصوصية' : 'Privacy Policy'}
                          </a>
                          {isRtl ? '.' : '.'}
                        </span>
                      </label>
                    )}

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

                    {authSettings.allowLogin && (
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
                    )}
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
                      dir={email ? 'ltr' : isRtl ? 'rtl' : 'ltr'}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="w-full h-12 px-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                    />

                    <button
                      type="submit"
                      className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      <span>{t.auth.nextStep}</span>
                      <ForwardIcon className="w-4 h-4" />
                    </button>

                    {authSettings.allowLogin && (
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
                    )}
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
                            className="w-full h-12 ps-11 pe-5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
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
                          className="w-full h-12 ps-11 pe-12 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-base text-[var(--text-primary)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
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

                    {mode === 'register' && (
                      <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] leading-relaxed cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => {
                            setAcceptedTerms(e.target.checked);
                            if (e.target.checked) setErrorMsg(null);
                          }}
                          className="mt-0.5 w-4 h-4 accent-[var(--brand-primary)] shrink-0 cursor-pointer"
                        />
                        <span>
                          {isRtl ? 'أوافق على ' : 'I agree to the '}
                          <a
                            href="?p=terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[var(--text-primary)] underline underline-offset-2"
                          >
                            {isRtl ? 'شروط الاستخدام' : 'Terms of Use'}
                          </a>
                          {isRtl ? ' و' : ' and '}
                          <a
                            href="?p=privacy"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[var(--text-primary)] underline underline-offset-2"
                          >
                            {isRtl ? 'سياسة الخصوصية' : 'Privacy Policy'}
                          </a>
                          {isRtl ? '.' : '.'}
                        </span>
                      </label>
                    )}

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

                    {authSettings.allowLogin && (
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
                    )}
                  </motion.form>
                )}

                {/* DYNAMIC LOCATION STAGE: Mandatory Current GPS Activation */}
                {stage === 'gps' && (
                  <motion.div
                    key="stage-gps"
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <LocationStepPills
                      steps={orderedLocationSteps}
                      activeStage="gps"
                      isRtl={isRtl}
                    />

                    <div className="rounded-3xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-5 sm:p-6 space-y-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0 shadow-xs">
                          <Navigation className="w-6 h-6" />
                        </div>
                        <div className="space-y-1.5 min-w-0">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-[11px] font-bold">
                            <ShieldCheck className="w-3.5 h-3.5 text-[var(--brand-ink)]" />
                            <span>{t.auth.enableGpsRequiredBadge}</span>
                          </span>
                          <h2 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)]">
                            {t.auth.enableGpsTitle}
                          </h2>
                          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                            {t.map.gpsConsent}
                          </p>
                        </div>
                      </div>

                      {gpsError && (
                        <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p>{gpsError}</p>
                            {gpsDenied && (
                              <p className="text-[11px] opacity-85">
                                {isRtl
                                  ? 'بعد السماح بإذن الموقع في المتصفح، اضغط على زر "إعادة المحاولة" بالأسفل للمتابعة.'
                                  : 'After allowing location permission in your browser settings, tap Retry below to continue.'}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {gpsLocation && !gpsLocation.inCoverage && (
                        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 space-y-2">
                          <div className="flex items-start gap-2.5 text-red-800 dark:text-red-200">
                            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <p className="text-xs sm:text-sm font-extrabold">
                                {t.auth.enableGpsOutsideAreaTitle}
                              </p>
                              <p className="text-xs leading-relaxed">
                                {t.auth.enableGpsOutsideAreaDesc}
                              </p>
                            </div>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-red-700/85 dark:text-red-300/85" dir="ltr">
                            {gpsLocation.lat.toFixed(5)}, {gpsLocation.lng.toFixed(5)}
                            {gpsLocation.accuracy !== undefined ? ` · ~${gpsLocation.accuracy}m` : ''}
                          </div>
                        </div>
                      )}

                      {gpsLocation && gpsLocation.inCoverage && (
                        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-200">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>{t.auth.enableGpsSuccess}</span>
                            </span>
                            {gpsLocation.accuracy !== undefined && (
                              <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                                ~{gpsLocation.accuracy}m
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
                            <span className="font-mono tabular-nums" dir="ltr">
                              {gpsLocation.lat.toFixed(5)}, {gpsLocation.lng.toFixed(5)}
                            </span>
                            {gpsLocation.matchedGovCode && (
                              <span className="font-bold">
                                {(() => {
                                  const matchedGov = activeCountries.find(
                                    (c) => c.code === gpsLocation.matchedGovCode
                                  );
                                  if (!matchedGov) return null;
                                  const govLabel = isRtl ? matchedGov.nameAr : matchedGov.nameEn;
                                  return gpsLocation.matchedPlace
                                    ? `${govLabel} · ${gpsLocation.matchedPlace}`
                                    : govLabel;
                                })()}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        {!isGpsVerifiedInArea ? (
                          <button
                            type="button"
                            disabled={gpsLoading}
                            onClick={handleRequestMandatoryGps}
                            className={`w-full h-12 rounded-full text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 active:scale-[0.99] shadow-xs ${
                              gpsLocation && !gpsLocation.inCoverage
                                ? 'bg-red-600 hover:bg-red-700 text-white'
                                : 'bg-[var(--brand-primary)] hover:opacity-95 text-[var(--brand-on-primary)]'
                            }`}
                          >
                            {gpsLoading ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>{t.map.locating}</span>
                              </>
                            ) : (
                              <>
                                <Crosshair className="w-4 h-4" />
                                <span>
                                  {gpsError || (gpsLocation && !gpsLocation.inCoverage)
                                    ? t.auth.enableGpsRetryBtn
                                    : t.auth.enableGpsBtn}
                                </span>
                              </>
                            )}
                          </button>
                        ) : (
                          <>
                            {(() => {
                              const nextStage = getNextRegistrationStep('gps', orderedLocationSteps);
                              return (
                                <button
                                  type="button"
                                  disabled={savingLocation}
                                  onClick={() =>
                                    nextStage
                                      ? goStage(nextStage, 1)
                                      : void handleCompleteOnboarding()
                                  }
                                  className="w-full sm:flex-1 h-12 min-h-[48px] px-5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.99] shrink-0"
                                >
                                  <span>
                                    {nextStage
                                      ? t.auth.enableGpsContinue
                                      : savingLocation
                                      ? t.auth.pleaseWait
                                      : t.auth.saveLocationFinish}
                                  </span>
                                  <ForwardIcon className="w-4 h-4" />
                                </button>
                              );
                            })()}
                            <button
                              type="button"
                              disabled={gpsLoading}
                              onClick={handleRequestMandatoryGps}
                              className="w-full sm:w-auto h-12 min-h-[48px] px-4 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                            >
                              {gpsLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3.5 h-3.5" />
                              )}
                              <span>{isRtl ? 'تحديث الموقع' : 'Refresh GPS'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* DYNAMIC LOCATION STAGE: Select Governorate */}
                {stage === 'country' && (
                  <motion.div
                    key="stage-gov"
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <LocationStepPills
                      steps={orderedLocationSteps}
                      activeStage="country"
                      isRtl={isRtl}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeCountries.map((c) => {
                        const active = c.code === draftGov.code;
                        const isGpsMatched = gpsLocation?.matchedGovCode === c.code;
                        const placesCount = parseGovernoratePlaces(c.deliveryZones).length;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleSelectGov(c.code)}
                            className={`min-h-[64px] p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center justify-between gap-3 active:scale-[0.99] ${
                              active
                                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] shadow-xs'
                                : 'border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 h-10 rounded-full bg-[var(--brand-primary)]/15 text-[var(--brand-ink)] flex items-center justify-center shrink-0">
                                <Building2 className="w-5 h-5" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                                    {isRtl ? c.nameAr : c.nameEn}
                                  </p>
                                  {isGpsMatched && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                                      {isRtl ? 'موقعك' : 'Near you'}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--text-secondary)] truncate">
                                  {isRtl
                                    ? `${placesCount} بلد متاحة`
                                    : `${placesCount} places available`}
                                </p>
                              </div>
                            </div>
                            <ChevronForward className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          </button>
                        );
                      })}
                    </div>

                    {(() => {
                      const nextStage = getNextRegistrationStep('country', orderedLocationSteps);
                      return (
                        <button
                          type="button"
                          disabled={savingLocation}
                          onClick={() =>
                            nextStage
                              ? goStage(nextStage, 1)
                              : void handleCompleteOnboarding()
                          }
                          className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <span>
                            {nextStage
                              ? t.auth.nextStep
                              : savingLocation
                              ? t.auth.pleaseWait
                              : t.auth.saveLocationFinish}
                          </span>
                          <ForwardIcon className="w-4 h-4" />
                        </button>
                      );
                    })()}
                  </motion.div>
                )}

                {/* DYNAMIC LOCATION STAGE: Select Town / Place (البلد) */}
                {stage === 'region' && (
                  <motion.div
                    key="stage-place"
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <LocationStepPills
                      steps={orderedLocationSteps}
                      activeStage="region"
                      isRtl={isRtl}
                    />

                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                        <span>{isRtl ? draftGov.nameAr : draftGov.nameEn}</span>
                      </span>
                      {orderedLocationSteps.includes('country') && (
                        <button
                          type="button"
                          onClick={() => goStage('country', -1)}
                          className="font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 cursor-pointer min-h-[36px] px-1"
                        >
                          {t.auth.changeCountry}
                        </button>
                      )}
                    </div>

                    {govPlaces.length > 6 && (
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

                    {filteredPlaces.length === 0 ? (
                      <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                        {t.auth.noZonesMatch}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto pe-1">
                        {filteredPlaces.map((place) => {
                          const active = draftPlace === place;
                          const isGpsMatched = gpsLocation?.matchedPlace === place;
                          return (
                            <button
                              key={place}
                              type="button"
                              onClick={() => handleSelectPlace(place)}
                              className={`min-h-[52px] px-4 py-3 rounded-2xl border text-sm font-bold text-start transition-all cursor-pointer flex items-center justify-between gap-2 active:scale-[0.99] ${
                                active
                                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] border-[var(--btn-ink-bg)] shadow-xs'
                                  : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <span className="truncate flex items-center gap-1.5">
                                <span className="truncate">{place}</span>
                                {isGpsMatched && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                      active
                                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                                        : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                    }`}
                                  >
                                    {isRtl ? 'موقعك' : 'GPS'}
                                  </span>
                                )}
                              </span>
                              {active ? (
                                <CheckCircle2 className="w-4 h-4 text-[var(--brand-primary)] dark:text-[#121211] shrink-0" />
                              ) : (
                                <ChevronForward className="w-4 h-4 shrink-0 opacity-60" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {draftPlace &&
                      (() => {
                        const nextStage = getNextRegistrationStep('region', orderedLocationSteps);
                        return (
                          <button
                            type="button"
                            disabled={savingLocation}
                            onClick={() =>
                              nextStage
                                ? goStage(nextStage, 1)
                                : void handleCompleteOnboarding({ place: draftPlace })
                            }
                            className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <span>
                              {nextStage === 'location'
                                ? t.auth.continueToMap
                                : nextStage
                                ? t.auth.nextStep
                                : savingLocation
                                ? t.auth.pleaseWait
                                : t.auth.saveLocationFinish}
                            </span>
                            <ForwardIcon className="w-4 h-4" />
                          </button>
                        );
                      })()}
                  </motion.div>
                )}

                {/* DYNAMIC LOCATION STAGE: Pick Location on Map & Complete Registration */}
                {stage === 'location' && (
                  <motion.div
                    key="stage-location"
                    initial={{ opacity: 0, x: slideOffset }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -slideOffset }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <LocationStepPills
                      steps={orderedLocationSteps}
                      activeStage="location"
                      isRtl={isRtl}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>
                            {isRtl ? draftGov.nameAr : draftGov.nameEn}
                            {draftPlace ? ` · ${draftPlace}` : ''}
                          </span>
                        </div>
                        {gpsLocation && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isRtl ? 'الموقع الحالي مفعّل' : 'GPS Active'}</span>
                          </span>
                        )}
                      </div>

                      {orderedLocationSteps.includes('region') && govPlaces.length > 0 && (
                        <button
                          type="button"
                          onClick={() => goStage('region', -1)}
                          className="text-xs font-bold text-[var(--text-primary)] underline decoration-[var(--brand-primary)] decoration-2 underline-offset-4 cursor-pointer"
                        >
                          {isRtl ? 'تغيير البلد' : 'Change place'}
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-[var(--text-secondary)]">
                        {isRtl ? 'نوع العنوان' : 'Address Type'}
                      </p>
                      <div className="flex items-center gap-1.5">
                        {(['Home', 'Work', 'Other'] as const).map((preset) => {
                          const labelText = isRtl
                            ? preset === 'Home'
                              ? 'المنزل (Home)'
                              : preset === 'Work'
                              ? 'العمل (Work)'
                              : 'أخرى (Other)'
                            : preset;
                          return (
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
                              {labelText}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <Suspense
                      fallback={
                        <div className="h-72 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] flex items-center justify-center">
                          <Loader2 className="w-6 h-6 animate-spin text-[var(--brand-primary)]" />
                        </div>
                      }
                    >
                      <LazyLocationMapPicker
                        key={`${draftGov.code}-${draftPlace}`}
                        country={draftGov}
                        initialLat={gpsLocation?.lat}
                        initialLng={gpsLocation?.lng}
                        initialCity={draftPlace}
                        onChange={setPickedLocation}
                        onGpsCaptured={(coords) => {
                          const detected = matchGpsToAllowedAreas(
                            coords.lat,
                            coords.lng,
                            activeCountries
                          );
                          setGpsLocation((prev) => ({
                            ...(prev || {}),
                            lat: coords.lat,
                            lng: coords.lng,
                            inCoverage: detected.inCoverage,
                            matchType: detected.matchType,
                            matchedGovCode: detected.govCode,
                            matchedPlace: detected.placeName,
                          }));
                        }}
                        quotaExceeded={quotaExceeded}
                      />
                    </Suspense>

                    <div className="pt-2">
                      {(() => {
                        const nextStage = getNextRegistrationStep(
                          'location',
                          orderedLocationSteps
                        );
                        return (
                          <button
                            type="button"
                            disabled={
                              savingLocation ||
                              !isGpsVerifiedInArea ||
                              !pickedLocation ||
                              !pickedLocation.withinZone
                            }
                            onClick={() => void handleProceedFromLocation()}
                            className="w-full h-12 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {nextStage ? (
                              <>
                                <span>{t.auth.nextStep}</span>
                                <ForwardIcon className="w-4 h-4" />
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-4 h-4" />
                                <span>
                                  {savingLocation ? t.auth.pleaseWait : t.auth.saveLocationFinish}
                                </span>
                              </>
                            )}
                          </button>
                        );
                      })()}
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

const LocationStepPills: React.FC<{
  steps: RegistrationStepId[];
  activeStage: RegistrationStepId;
  isRtl: boolean;
}> = ({ steps, activeStage, isRtl }) => {
  if (steps.length === 0) return null;
  const activeIdx = steps.indexOf(activeStage);
  const toLabel = (id: RegistrationStepId, num: number) => {
    const prefix = isRtl ? `${num.toLocaleString('ar-EG')}.` : `${num}.`;
    switch (id) {
      case 'gps':
        return `${prefix} ${isRtl ? 'موقعك' : 'GPS'}`;
      case 'country':
        return `${prefix} ${isRtl ? 'المحافظة' : 'Gov'}`;
      case 'region':
        return `${prefix} ${isRtl ? 'البلد' : 'Town'}`;
      case 'location':
        return `${prefix} ${isRtl ? 'الخريطة' : 'Map'}`;
    }
  };
  const colsClass =
    steps.length === 1
      ? 'grid-cols-1'
      : steps.length === 2
      ? 'grid-cols-2'
      : steps.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-4';
  return (
    <div
      className={`grid ${colsClass} gap-1.5 p-1.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)]`}
    >
      {steps.map((stepId, idx) => {
        const done = activeIdx > idx;
        const current = activeIdx === idx;
        return (
          <div
            key={stepId}
            className={`py-2 px-1.5 rounded-xl text-center text-[11px] font-bold transition-colors truncate ${
              current
                ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-xs'
                : done
                ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {toLabel(stepId, idx + 1)}
          </div>
        );
      })}
    </div>
  );
};
