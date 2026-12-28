import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  CheckCircle2,
  Eye,
  KeyRound,
  LogIn,
  Mail,
  MapPin,
  MapPinned,
  Navigation,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCT_TYPES,
} from '../../data/storeDefaults';
import {
  formatFirestoreRealError,
  updateStoreConfigAdmin,
} from '../../services/firestoreService';
import {
  AuthMethodId,
  AuthSettingsConfig,
  RegistrationStepId,
} from '../../types/store';
import {
  DEFAULT_AUTH_SETTINGS,
  getEnabledRegistrationSteps,
  normalizeAuthSettings,
} from '../../utils/authSettings';

const STEP_META: Record<
  RegistrationStepId,
  {
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  gps: {
    titleAr: 'تفعيل الموقع الحالي (GPS)',
    titleEn: 'Current GPS Location',
    descAr: 'يطلب من العميل تفعيل إذن الموقع الجغرافي لاكتشاف المحافظة والبلد تلقائياً.',
    descEn: 'Requests browser geolocation permission to detect governorate & town automatically.',
    Icon: Navigation,
  },
  country: {
    titleAr: 'اختيار المحافظة',
    titleEn: 'Select Governorate',
    descAr: 'يختار العميل المحافظة المتاح فيها خدمة التوصيل.',
    descEn: 'Customer picks an active delivery governorate.',
    Icon: Building2,
  },
  region: {
    titleAr: 'اختيار البلد / القرية',
    titleEn: 'Select Town / Village',
    descAr: 'يختار العميل البلد أو القرية التابعة للمحافظة (يُتخطى تلقائياً إن لم توجد مناطق).',
    descEn: 'Customer chooses a town/village inside the governorate (auto-skipped if none).',
    Icon: MapPin,
  },
  location: {
    titleAr: 'تحديد الموقع على الخريطة والعنوان',
    titleEn: 'Pin Location on Map & Address',
    descAr: 'تحديد الدبوس بدقة على الخريطة مع نوع العنوان (المنزل / العمل / أخرى) وحفظه في الحساب.',
    descEn: 'Customer pins exact delivery coordinates on the map and saves address label.',
    Icon: MapPinned,
  },
};

const METHOD_META: Record<
  AuthMethodId,
  {
    labelAr: string;
    labelEn: string;
    subAr: string;
    subEn: string;
    isGoogle?: boolean;
  }
> = {
  phone: {
    labelAr: 'رقم الهاتف وكلمة المرور',
    labelEn: 'Phone Number & Password',
    subAr: 'دخول أو تسجيل برقم الموبايل',
    subEn: 'Sign in or sign up with mobile number',
  },
  email: {
    labelAr: 'البريد الإلكتروني وكلمة المرور',
    labelEn: 'Email & Password',
    subAr: 'دخول أو تسجيل بالإيميل',
    subEn: 'Sign in or sign up with email address',
  },
  google: {
    labelAr: 'حساب Google السريع',
    labelEn: 'Google Account (One-Tap)',
    subAr: 'متابعة مباشرة عبر حساب جوجل',
    subEn: 'Continue directly with Google OAuth',
    isGoogle: true,
  },
};

const ToggleSwitch: React.FC<{
  checked: boolean;
  onToggle: () => void;
  isAr: boolean;
  ariaLabel: string;
}> = ({ checked, onToggle, isAr, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={onToggle}
    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
      checked ? 'bg-[var(--brand-primary)]' : 'bg-neutral-300 dark:bg-white/20'
    }`}
  >
    <span
      className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-xs transition-all ${
        checked ? (isAr ? 'left-1' : 'right-1') : isAr ? 'right-1' : 'left-1'
      }`}
    />
  </button>
);

export const AdminAuthSettingsTab: React.FC = () => {
  const { storeConfig, catalogSeeded, refreshCatalog, showToast, lang } = useStore();
  const isAr = lang === 'ar';
  const FlowArrow = isAr ? ArrowLeft : ArrowRight;

  const [draft, setDraft] = useState<AuthSettingsConfig>(() =>
    normalizeAuthSettings(storeConfig.authSettings)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(normalizeAuthSettings(storeConfig.authSettings));
  }, [storeConfig.authSettings]);

  const enabledStepsPreview = useMemo(
    () => getEnabledRegistrationSteps(draft, { hasPlaces: true }),
    [draft]
  );

  const enabledLoginCount = (['phone', 'email', 'google'] as AuthMethodId[]).filter(
    (m) => draft.loginMethods[m]
  ).length;
  const enabledRegisterCount = (['phone', 'email', 'google'] as AuthMethodId[]).filter(
    (m) => draft.registerMethods[m]
  ).length;

  const handleToggleModeFlag = (
    key: 'allowLogin' | 'allowRegistration' | 'allowGuestBrowsing'
  ) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.allowLogin && next.allowRegistration) {
        next.defaultMode = 'register';
      } else if (!next.allowRegistration && next.allowLogin) {
        next.defaultMode = 'login';
      }
      return next;
    });
  };

  const handleToggleMethod = (
    bucket: 'loginMethods' | 'registerMethods',
    method: AuthMethodId
  ) => {
    setDraft((prev) => ({
      ...prev,
      [bucket]: {
        ...prev[bucket],
        [method]: !prev[bucket][method],
      },
    }));
  };

  const handleToggleStep = (stepId: RegistrationStepId) => {
    setDraft((prev) => ({
      ...prev,
      registrationSteps: prev.registrationSteps.map((s) =>
        s.id === stepId ? { ...s, enabled: !s.enabled } : s
      ),
    }));
  };

  const handleMoveStep = (idx: number, delta: -1 | 1) => {
    setDraft((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.registrationSteps.length) return prev;
      const copy = [...prev.registrationSteps];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return {
        ...prev,
        registrationSteps: copy.map((s, i) => ({ ...s, sortOrder: i + 1 })),
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const clean = normalizeAuthSettings(draft);
      setDraft(clean);
      await updateStoreConfigAdmin({
        ...storeConfig,
        shippingFee: storeConfig.shippingFee,
        freeShippingThreshold: storeConfig.freeShippingThreshold,
        seeded: catalogSeeded,
        homeSections:
          storeConfig.homeSections && storeConfig.homeSections.length > 0
            ? storeConfig.homeSections
            : DEFAULT_HOME_SECTIONS,
        productTypes:
          storeConfig.productTypes && storeConfig.productTypes.length > 0
            ? storeConfig.productTypes
            : DEFAULT_PRODUCT_TYPES,
        paymentMethods:
          storeConfig.paymentMethods && storeConfig.paymentMethods.length > 0
            ? storeConfig.paymentMethods
            : DEFAULT_PAYMENT_METHODS,
        authSettings: clean,
      });
      await refreshCatalog();
      showToast(
        isAr
          ? 'تم حفظ إعدادات تسجيل الدخول والتسجيل وخطواتها بنجاح.'
          : 'Login, registration & onboarding step settings saved.',
        'success'
      );
    } catch (err) {
      showToast(formatFirestoreRealError(err, isAr), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft(normalizeAuthSettings(DEFAULT_AUTH_SETTINGS));
    showToast(
      isAr
        ? 'تمت استعادة الإعدادات الافتراضية في المعاينة. اضغط "حفظ الإعدادات" لتطبيقها.'
        : 'Default settings loaded. Click Save to apply.',
      'info'
    );
  };

  const noLoginWaysWarning =
    !draft.allowLogin || enabledLoginCount === 0;
  const noRegisterWaysWarning =
    draft.allowRegistration && enabledRegisterCount === 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
            <KeyRound className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display font-bold text-lg sm:text-xl text-[var(--text-primary)]">
              {isAr
                ? 'إدارة تسجيل الدخول والتسجيل وخطواته'
                : 'Login, Registration & Onboarding Flow'}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {isAr
                ? 'تحكم في تفعيل أو تعطيل تسجيل الدخول، إنشاء الحساب، التصفح كزائر، طرق المصادقة، وترتيب خطوات التسجيل كما تظهر للعميل.'
                : 'Enable or disable login, sign-up, guest mode, authentication methods, and reorder registration steps.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="min-h-[42px] px-4 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'استعادة الافتراضي' : 'Reset Default'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="min-h-[42px] px-5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ الإعدادات'
                : 'Save Settings'}
            </span>
          </button>
        </div>
      </div>

      {/* Safety Warnings */}
      {(noLoginWaysWarning || noRegisterWaysWarning) && (
        <div className="rounded-3xl p-4 sm:p-5 bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
            {noLoginWaysWarning && (
              <p className="font-semibold">
                {isAr
                  ? 'تنبيه: تسجيل الدخول أو كل طرق الدخول معطّلة حالياً. إذا قمت بتسجيل الخروج لن يتمكن أحد (بما في ذلك المديرون) من الدخول إلا بعد إعادة تفعيل طريقة دخول من قاعدة البيانات.'
                  : 'Warning: Login or all login methods are currently disabled. Signing out will prevent anyone (including admins) from signing back in.'}
              </p>
            )}
            {noRegisterWaysWarning && (
              <p className="font-semibold">
                {isAr
                  ? 'ملاحظة: إنشاء الحساب مفعّل لكن كل طرق التسجيل (الهاتف / الإيميل / Google) معطّلة.'
                  : 'Note: Registration is enabled, but all sign-up methods (Phone / Email / Google) are disabled.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 1. General Access & Default Mode */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--brand-ink)]" />
            <span>{isAr ? 'التحكم العام في البوابة' : 'Portal Access Controls'}</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Allow Login */}
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <LogIn className="w-4 h-4 shrink-0" />
                <span className="truncate">{isAr ? 'تسجيل الدخول' : 'Sign In (Login)'}</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                {draft.allowLogin
                  ? isAr
                    ? 'مفعّل: يمكن للحسابات الحالية تسجيل الدخول.'
                    : 'Enabled: existing users can sign in.'
                  : isAr
                  ? 'معطّل: إخفاء خيار تسجيل الدخول.'
                  : 'Disabled: login screen is hidden.'}
              </p>
            </div>
            <ToggleSwitch
              checked={draft.allowLogin}
              onToggle={() => handleToggleModeFlag('allowLogin')}
              isAr={isAr}
              ariaLabel={isAr ? 'تفعيل تسجيل الدخول' : 'Enable login'}
            />
          </div>

          {/* Allow Registration */}
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <UserPlus className="w-4 h-4 shrink-0" />
                <span className="truncate">{isAr ? 'إنشاء حساب جديد' : 'New Registration'}</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                {draft.allowRegistration
                  ? isAr
                    ? 'مفعّل: يُسمح للعملاء الجدد بإنشاء حسابات.'
                    : 'Enabled: new visitors can create accounts.'
                  : isAr
                  ? 'معطّل: إغلاق التسجيل الجديد مؤقتاً.'
                  : 'Disabled: new sign-ups are closed.'}
              </p>
            </div>
            <ToggleSwitch
              checked={draft.allowRegistration}
              onToggle={() => handleToggleModeFlag('allowRegistration')}
              isAr={isAr}
              ariaLabel={isAr ? 'تفعيل إنشاء حساب جديد' : 'Enable registration'}
            />
          </div>

          {/* Allow Guest Browsing */}
          <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Eye className="w-4 h-4 shrink-0" />
                <span className="truncate">{isAr ? 'التصفح كزائر' : 'Guest Browsing'}</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                {draft.allowGuestBrowsing
                  ? isAr
                    ? 'مفعّل: يمكن تصفح المتجر بدون حساب.'
                    : 'Enabled: browse store without signing in.'
                  : isAr
                  ? 'معطّل: يلزم تسجيل الدخول قبل التصفح.'
                  : 'Disabled: visitors must authenticate first.'}
              </p>
            </div>
            <ToggleSwitch
              checked={draft.allowGuestBrowsing}
              onToggle={() => handleToggleModeFlag('allowGuestBrowsing')}
              isAr={isAr}
              ariaLabel={isAr ? 'تفعيل التصفح كزائر' : 'Enable guest browsing'}
            />
          </div>
        </div>

        {/* Default Mode Selector */}
        <div className="pt-1 space-y-2">
          <label className="text-xs font-bold text-[var(--text-secondary)] block">
            {isAr
              ? 'التبويب الافتراضي عند فتح صفحة الدخول/التسجيل'
              : 'Default Screen When Opening Auth Page'}
          </label>
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] max-w-md">
            <button
              type="button"
              disabled={!draft.allowLogin}
              onClick={() => setDraft((prev) => ({ ...prev, defaultMode: 'login' }))}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                draft.defaultMode === 'login' && draft.allowLogin
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isAr ? 'تسجيل الدخول (Login)' : 'Sign In (Login)'}
            </button>
            <button
              type="button"
              disabled={!draft.allowRegistration}
              onClick={() => setDraft((prev) => ({ ...prev, defaultMode: 'register' }))}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                draft.defaultMode === 'register' && draft.allowRegistration
                  ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isAr ? 'إنشاء حساب (Register)' : 'Create Account (Register)'}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Authentication Methods (Login vs Registration) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(['loginMethods', 'registerMethods'] as const).map((bucket) => {
          const isLoginBucket = bucket === 'loginMethods';
          const sectionActive = isLoginBucket ? draft.allowLogin : draft.allowRegistration;
          return (
            <div
              key={bucket}
              className={`bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-4 transition-opacity ${
                sectionActive ? '' : 'opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
                    {isLoginBucket
                      ? isAr
                        ? 'طرق تسجيل الدخول'
                        : 'Sign-In Methods'
                      : isAr
                      ? 'طرق إنشاء الحساب الجديد'
                      : 'Registration Methods'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {isLoginBucket
                      ? isAr
                        ? 'اختر الطرق المسموح بها عند تسجيل الدخول لحساب موجود.'
                        : 'Choose which methods appear on the Sign In screen.'
                      : isAr
                      ? 'اختر الطرق المسموح بها عند تسجيل عميل جديد.'
                      : 'Choose which methods appear on the Create Account screen.'}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] tabular-nums shrink-0">
                  {isLoginBucket ? enabledLoginCount : enabledRegisterCount} / 3
                </span>
              </div>

              <div className="space-y-2.5">
                {(['phone', 'email', 'google'] as AuthMethodId[]).map((method) => {
                  const meta = METHOD_META[method];
                  const active = draft[bucket][method];
                  return (
                    <div
                      key={`${bucket}-${method}`}
                      className={`p-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-[var(--bg-secondary)] border-[var(--border-color)]'
                          : 'bg-[var(--bg-primary)] border-[var(--border-color)] opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center shrink-0 text-[var(--text-primary)]">
                          {method === 'phone' ? (
                            <Phone className="w-4 h-4" />
                          ) : method === 'email' ? (
                            <Mail className="w-4 h-4" />
                          ) : (
                            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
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
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                            {isAr ? meta.labelAr : meta.labelEn}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {isAr ? meta.subAr : meta.subEn}
                          </p>
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={active}
                        onToggle={() => handleToggleMethod(bucket, method)}
                        isAr={isAr}
                        ariaLabel={isAr ? meta.labelAr : meta.labelEn}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Registration Steps Order & Enable/Disable */}
      <div className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
              {isAr
                ? 'ترتيب وتفعيل خطوات التسجيل'
                : 'Registration Steps Order & Activation'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {isAr
                ? 'فعّل أو ألغِ أي خطوة بعد إنشاء الحساب، وغيّر ترتيبها بالأسهم لتظهر للعميل بالترتيب الذي تختاره.'
                : 'Enable/disable any post-account onboarding step and reorder the customer sequence with arrows.'}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold self-start sm:self-auto tabular-nums">
            {isAr
              ? `${enabledStepsPreview.length} خطوات مفعّلة`
              : `${enabledStepsPreview.length} active steps`}
          </span>
        </div>

        <div className="space-y-3">
          {draft.registrationSteps.map((step, idx) => {
            const meta = STEP_META[step.id];
            const StepIcon = meta.Icon;
            const activeRank = step.enabled
              ? enabledStepsPreview.indexOf(step.id) + 1
              : null;
            return (
              <div
                key={step.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  step.enabled
                    ? 'bg-[var(--bg-secondary)] border-[var(--border-color)]'
                    : 'bg-[var(--bg-primary)] border-[var(--border-color)] opacity-65'
                }`}
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 ${
                      step.enabled
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                        : 'bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)]'
                    }`}
                  >
                    {activeRank ?? '—'}
                  </div>

                  <div className="w-10 h-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center shrink-0 text-[var(--text-primary)]">
                    <StepIcon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {isAr ? meta.titleAr : meta.titleEn}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          step.enabled
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-neutral-200 dark:bg-white/10 text-[var(--text-muted)]'
                        }`}
                      >
                        {step.enabled
                          ? isAr
                            ? 'مفعّلة'
                            : 'Enabled'
                          : isAr
                          ? 'ملغاة'
                          : 'Disabled'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {isAr ? meta.descAr : meta.descEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveStep(idx, -1)}
                      aria-label={isAr ? 'تحريك لأعلى' : 'Move step up'}
                      className="w-9 h-9 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.registrationSteps.length - 1}
                      onClick={() => handleMoveStep(idx, 1)}
                      aria-label={isAr ? 'تحريك لأسفل' : 'Move step down'}
                      className="w-9 h-9 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--border-strong)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>

                  <ToggleSwitch
                    checked={step.enabled}
                    onToggle={() => handleToggleStep(step.id)}
                    isAr={isAr}
                    ariaLabel={isAr ? meta.titleAr : meta.titleEn}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Flow Preview */}
        <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-2.5">
          <p className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {isAr
                ? 'معاينة مسار العميل بعد إنشاء الحساب:'
                : 'Live Customer Journey Preview:'}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] text-xs font-bold">
              {isAr ? 'بيانات الحساب' : 'Account'}
            </span>
            {enabledStepsPreview.map((stepId, i) => (
              <React.Fragment key={`preview-${stepId}`}>
                <FlowArrow className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span className="px-3 py-1.5 rounded-full bg-[var(--brand-primary-soft)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-bold tabular-nums">
                  {i + 1}. {isAr ? STEP_META[stepId].titleAr : STEP_META[stepId].titleEn}
                </span>
              </React.Fragment>
            ))}
            <FlowArrow className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span className="px-3 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
              {isAr ? 'دخول المتجر' : 'Storefront'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="w-full py-3.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>
            {saving
              ? isAr
                ? 'جاري حفظ الإعدادات...'
                : 'Saving Settings...'
              : isAr
              ? 'حفظ إعدادات تسجيل الدخول والتسجيل'
              : 'Save Auth & Registration Settings'}
          </span>
        </button>
      </div>
    </div>
  );
};
