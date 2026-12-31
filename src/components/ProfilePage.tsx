import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  Heart,
  HelpCircle,
  Languages,
  LogOut,
  MapPin,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { DEFAULT_PAYMENT_METHODS } from '../data/storeDefaults';
import { useStore } from '../context/StoreContext';
import { createSupportTicket } from '../services/firestoreService';
import { Address, PaymentMethod, ProfileSubView } from '../types/store';
import {
  DEFAULT_LOCAL_DIAL_CODE,
  parseGovernoratePlaces,
} from '../utils/locations';
import { LEGAL_NAV_ITEMS } from '../utils/legalInfo';
import { isSyntheticPhoneEmail } from '../utils/whatsapp';
import { DeleteAccountSection } from './DeleteAccountSection';
import { LocationMapPicker, PickedLocationData } from './LocationMapPicker';
import { ThemeToggle } from './ThemeToggle';

interface ProfilePageProps {
  quotaExceeded?: boolean;
  subView?: ProfileSubView;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  quotaExceeded = false,
  subView: propSubView,
}) => {
  const {
    user,
    userProfile,
    isAdmin,
    isActiveMerchant,
    merchantAccount,
    merchantApplication,
    userNotifications,
    unreadNotificationsCount,
    markUserNotificationRead,
    activeCountries,
    selectedCountry,
    selectedZone,
    selectCountry,
    selectRegion,
    profileSubView,
    setProfileSubView,
    navigate,
    goBack,
    signOutUser,
    saveProfileChanges,
    showToast,
    t,
    lang,
    setLang,
    isRtl,
    storeConfig,
  } = useStore();

  const activeSubView = propSubView ?? profileSubView;

  const BackArrow = isRtl ? ArrowRight : ArrowLeft;
  const RowChevron = isRtl ? ChevronLeft : ChevronRight;
  const activeBrand = isRtl ? storeConfig.brandNameAr : storeConfig.brandNameEn;

  const enabledPaymentMethods = useMemo(
    () =>
      (storeConfig.paymentMethods && storeConfig.paymentMethods.length > 0
        ? storeConfig.paymentMethods
        : DEFAULT_PAYMENT_METHODS
      )
        .filter((m) => m.enabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [storeConfig.paymentMethods]
  );

  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState(userProfile?.displayName || '');
  const [addrPhone, setAddrPhone] = useState(
    userProfile?.phone || user?.phoneNumber || ''
  );
  const [pickedLocation, setPickedLocation] = useState<PickedLocationData | null>(null);

  const [displayNameInput, setDisplayNameInput] = useState(
    userProfile?.displayName || user?.displayName || ''
  );
  const [prefPayment, setPrefPayment] = useState<PaymentMethod>(
    userProfile?.preferredPayment || 'cod'
  );
  const cardHint = userProfile?.savedCardHint || '';
  const [notifEnabled, setNotifEnabled] = useState(
    userProfile?.notificationsEnabled ?? true
  );

  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [sendingTicket, setSendingTicket] = useState(false);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-extrabold text-2xl text-[var(--text-primary)]">
          {t.profile.accountTitle} · {activeBrand}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">{t.profile.accountDesc}</p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-8 py-3.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
        >
          {t.nav.signInRegister}
        </button>
      </div>
    );
  }

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const current = userProfile?.addresses || [];
    if (current.length >= 10) {
      showToast(
        isRtl ? 'الحد الأقصى 10 عناوين محفوظة.' : 'Maximum of 10 saved addresses reached.',
        'error'
      );
      return;
    }
    if (!pickedLocation || !pickedLocation.street.trim() || !pickedLocation.city.trim()) {
      showToast(
        isRtl ? 'يرجى تحديد الشارع والمدينة على الخريطة.' : 'Please select street and city on the map.',
        'error'
      );
      return;
    }
    if (!pickedLocation.withinZone) {
      showToast(t.checkout.outsideZoneWarning, 'error');
      return;
    }

    const newAddr: Address = {
      id: `addr-${Date.now()}`,
      label: addrLabel.trim() || 'Home',
      fullName: addrName.trim() || userProfile?.displayName || 'Customer',
      phone: addrPhone.trim() || userProfile?.phone || DEFAULT_LOCAL_DIAL_CODE,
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
      isDefault: current.length === 0,
    };
    await saveProfileChanges({ addresses: [...current, newAddr] });
  };

  const handleDeleteAddress = async (id: string) => {
    const filtered = (userProfile?.addresses || []).filter((a) => a.id !== id);
    await saveProfileChanges({ addresses: filtered });
  };

  const handleSetDefaultAddress = async (id: string) => {
    const updated = (userProfile?.addresses || []).map((a) => ({
      ...a,
      isDefault: a.id === id,
    }));
    await saveProfileChanges({ addresses: updated });
  };

  const handleSendTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim()) return;
    setSendingTicket(true);
    try {
      const contactIdentity =
        (!isSyntheticPhoneEmail(user.email) ? user.email : '') ||
        userProfile?.phone ||
        user.phoneNumber ||
        '';
      await createSupportTicket({
        userId: user.uid,
        email: contactIdentity,
        subject: ticketSubject.trim(),
        message: ticketMessage.trim(),
      });
      setTicketSubject('');
      setTicketMessage('');
      showToast(
        isRtl
          ? 'تم إرسال تذكرة الدعم بنجاح وسنرد قريباً.'
          : 'Support ticket submitted. Our team will respond soon.',
        'success'
      );
      setProfileSubView('menu');
    } catch {
      showToast(isRtl ? 'تعذر إرسال رسالة الدعم.' : 'Failed to send support message.', 'error');
    } finally {
      setSendingTicket(false);
    }
  };

  if (activeSubView !== 'menu') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <button
          type="button"
          onClick={() => setProfileSubView('menu')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t.profile.backProfile}</span>
        </button>

        {activeSubView === 'addresses' && (
          <div className="space-y-6">
            <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
              {t.profile.savedAddresses}
            </h1>

            <div className="space-y-3">
              {(userProfile?.addresses || []).map((addr) => (
                <div
                  key={addr.id}
                  className={`bg-[var(--bg-card)] rounded-2xl p-4 border flex items-start justify-between gap-4 ${
                    addr.isDefault ? 'border-[var(--brand-primary)]' : 'border-[var(--border-color)]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-[var(--text-primary)]">
                        {addr.label} · {addr.fullName}
                      </p>
                      {addr.isDefault && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
                          {isRtl ? 'الافتراضي' : 'Default'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {addr.street}
                      {addr.building ? `, ${addr.building}` : ''}
                      {addr.apartment ? `, ${addr.apartment}` : ''}
                      , {addr.city}, {addr.country}
                    </p>
                    {addr.landmark && (
                      <p className="text-[11px] text-[var(--text-muted)]">{addr.landmark}</p>
                    )}
                    <p className="text-xs text-[var(--text-muted)]">{addr.phone}</p>
                    {typeof addr.lat === 'number' && typeof addr.lng === 'number' && (
                      <p className="text-[11px] font-mono text-[var(--text-muted)]">
                        {addr.lat.toFixed(4)}, {addr.lng.toFixed(4)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefaultAddress(addr.id)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
                      >
                        {t.checkout.useAddr}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(addr.id)}
                      aria-label="Delete address"
                      className="p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-500/10 text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] space-y-4"
            >
              <h2 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>{t.profile.addNewAddress}</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex items-center gap-1.5">
                  {['Home', 'Work', 'Other'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAddrLabel(preset)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                        addrLabel === preset
                          ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                          : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={addrName}
                  onChange={(e) => setAddrName(e.target.value)}
                  placeholder={t.checkout.fullName}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <input
                  type="tel"
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder={t.checkout.phone}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <LocationMapPicker
                country={selectedCountry}
                onChange={setPickedLocation}
                quotaExceeded={quotaExceeded}
              />

              <button
                type="submit"
                disabled={Boolean(pickedLocation && !pickedLocation.withinZone)}
                className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
              >
                {t.profile.saveAddress}
              </button>
            </form>
          </div>
        )}

        {activeSubView === 'payments' && (
          <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] space-y-4">
            <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
              {t.profile.defaultPayment}
            </h1>
            <div className="space-y-2.5">
              {enabledPaymentMethods.map((method) => (
                <label
                  key={method.id}
                  className="flex items-center gap-3 p-3.5 rounded-2xl border border-[var(--border-color)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <input
                    type="radio"
                    name="defaultPay"
                    checked={prefPayment === method.id}
                    onChange={() => setPrefPayment(method.id)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <div className="min-w-0">
                    <span className="text-sm font-semibold block text-[var(--text-primary)]">
                      {isRtl ? method.nameAr : method.nameEn}
                    </span>
                    {method.accountNumber && (
                      <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                        {method.accountNumber}
                      </span>
                    )}
                  </div>
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                void saveProfileChanges({
                  preferredPayment: prefPayment,
                  savedCardHint: cardHint,
                })
              }
              className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
            >
              {t.profile.savePayment}
            </button>
          </div>
        )}

        {activeSubView === 'settings' && (
          <div className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] space-y-5">
            <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
              {t.profile.profileSettings}
            </h1>

            {/* المظهر: الوضع الفاتح والوضع الداكن */}
            <ThemeToggle variant="row" />

            {/* Store Language Switcher */}
            {storeConfig.allowLanguageSwitch !== false && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Languages className="w-3.5 h-3.5" />
                  <span>{t.profile.language}</span>
                </label>
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-color)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    English (LTR)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('ar')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'ar'
                        ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs border border-[var(--border-color)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    العربية (RTL)
                  </button>
                </div>
              </div>
            )}

            {/* Active Governorate & Place Switcher */}
            {(() => {
              const placesForGov = parseGovernoratePlaces(selectedCountry.deliveryZones);
              const activePlace =
                selectedZone && placesForGov.includes(selectedZone)
                  ? selectedZone
                  : placesForGov[0] || '';

              return (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{t.profile.country}</span>
                    </label>
                    <select
                      value={selectedCountry.code}
                      onChange={(e) => void selectCountry(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm font-semibold text-[var(--text-primary)]"
                    >
                      {activeCountries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {isRtl ? c.nameAr : c.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  {placesForGov.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{t.profile.region}</span>
                      </label>
                      <select
                        value={activePlace}
                        onChange={(e) =>
                          void selectRegion(selectedCountry.code, e.target.value)
                        }
                        className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm font-semibold text-[var(--text-primary)]"
                      >
                        {placesForGov.map((place) => (
                          <option key={place} value={place}>
                            {place}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--text-secondary)] block">
                {t.profile.displayName}
              </label>
              <input
                type="text"
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <label className="flex items-center justify-between p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] cursor-pointer">
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {t.profile.notifications}
              </span>
              <input
                type="checkbox"
                checked={notifEnabled}
                onChange={(e) => setNotifEnabled(e.target.checked)}
                className="accent-[var(--brand-primary)] w-4 h-4"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                void saveProfileChanges({
                  displayName: displayNameInput,
                  notificationsEnabled: notifEnabled,
                })
              }
              className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
            >
              {t.profile.saveSettings}
            </button>

            <div className="pt-4 border-t border-[var(--border-color)]">
              <DeleteAccountSection />
            </div>
          </div>
        )}

        {activeSubView === 'support' && (
          <form
            onSubmit={handleSendTicket}
            className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] space-y-4"
          >
            <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
              {t.profile.helpSupport}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">{t.profile.supportDesc}</p>
            <input
              type="text"
              required
              minLength={2}
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder={t.profile.subjectPlaceholder}
              className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <textarea
              required
              minLength={5}
              rows={4}
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              placeholder={t.profile.messagePlaceholder}
              className="w-full px-4 py-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <button
              type="submit"
              disabled={sendingTicket}
              className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {sendingTicket ? t.profile.sending : t.profile.submitTicket}
            </button>
          </form>
        )}
      </div>
    );
  }

  const initials = (userProfile?.displayName || user.displayName || 'S')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <div className="hidden md:flex items-center">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackArrow className="w-3.5 h-3.5" />
          <span>{t.product.back}</span>
        </button>
      </div>

      {/* Avatar & Identity Header */}
      <div className="flex flex-col items-center text-center space-y-3">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={userProfile?.displayName || 'Profile avatar'}
            referrerPolicy="no-referrer"
            className="w-24 h-24 rounded-full object-cover border-4 border-[var(--bg-secondary)] shadow-sm"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)] font-display font-bold text-2xl flex items-center justify-center border-4 border-[var(--bg-secondary)]">
            {initials}
          </div>
        )}
        <div>
          <h1 className="font-display font-bold text-xl text-[var(--text-primary)]">
            {userProfile?.displayName || user.displayName || activeBrand}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {(!isSyntheticPhoneEmail(user.email) ? user.email : '') ||
              userProfile?.phone ||
              user.phoneNumber}
          </p>
          <span className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-primary)]">
            <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>
              {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
              {selectedZone ? ` · ${selectedZone}` : ''}
            </span>
          </span>
        </div>
      </div>

      {/* Menu List */}
      <div className="bg-[var(--bg-card)] rounded-3xl border border-[var(--border-color)] shadow-[0_6px_24px_rgba(0,0,0,0.04)] dark:shadow-none divide-y divide-[var(--border-color)] overflow-hidden">
        {[
          {
            label: t.profile.myOrders,
            icon: Package,
            action: () => navigate('orders'),
          },
          {
            label: t.profile.wishlist,
            icon: Heart,
            action: () => navigate('wishlist'),
          },
          {
            label: t.profile.addresses,
            icon: MapPin,
            action: () => setProfileSubView('addresses'),
          },
          {
            label: t.profile.paymentMethods,
            icon: CreditCard,
            action: () => setProfileSubView('payments'),
          },
          {
            label: t.profile.settings,
            icon: Settings,
            action: () => setProfileSubView('settings'),
          },
          {
            label: t.profile.helpSupport,
            icon: HelpCircle,
            action: () => setProfileSubView('support'),
          },
        ].map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.label}
              type="button"
              onClick={row.action}
              className="w-full px-5 py-4 flex items-center justify-between text-start hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3.5 text-sm font-medium text-[var(--text-primary)]">
                <Icon className="w-5 h-5 text-[var(--text-secondary)]" />
                <span>{row.label}</span>
              </span>
              <RowChevron className="w-4 h-4 text-[var(--text-muted)]" />
            </button>
          );
        })}

        {isActiveMerchant || merchantAccount ? (
          <button
            type="button"
            onClick={() => navigate('merchant')}
            className="w-full px-5 py-4 flex items-center justify-between text-start bg-emerald-50/70 dark:bg-emerald-500/10 hover:bg-emerald-50 dark:hover:bg-emerald-500/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3.5 text-sm font-bold text-[var(--text-primary)]">
              <Store className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>{t.profile.merchantDashboard}</span>
              {unreadNotificationsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </span>
            <RowChevron className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('sell')}
            className="w-full px-5 py-4 flex items-center justify-between text-start hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3.5 text-sm font-semibold text-[var(--text-primary)]">
              <Store className="w-5 h-5 text-[var(--text-secondary)]" />
              <span>{t.profile.sellOnSafqa}</span>
              {merchantApplication && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    merchantApplication.status === 'pending'
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : merchantApplication.status === 'rejected'
                      ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                      : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {merchantApplication.status === 'pending'
                    ? isRtl
                      ? 'قيد المراجعة'
                      : 'Under Review'
                    : merchantApplication.status === 'rejected'
                    ? isRtl
                      ? 'مرفوض'
                      : 'Rejected'
                    : isRtl
                    ? 'مقبول'
                    : 'Approved'}
                </span>
              )}
            </span>
            <RowChevron className="w-4 h-4 text-[var(--text-muted)]" />
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate('admin')}
            className="w-full px-5 py-4 flex items-center justify-between text-start bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3.5 text-sm font-bold text-[var(--text-primary)]">
              <ShieldCheck className="w-5 h-5 text-[var(--brand-primary)]" />
              <span>{t.profile.adminStudio}</span>
            </span>
            <RowChevron className="w-4 h-4 text-[var(--text-muted)]" />
          </button>
        )}

        <button
          type="button"
          onClick={() => void signOutUser()}
          className="w-full px-5 py-4 flex items-center gap-3.5 text-start hover:bg-red-50/50 dark:hover:bg-red-500/10 transition-colors cursor-pointer text-red-600 dark:text-red-400 font-semibold text-sm"
        >
          <LogOut className="w-5 h-5" />
          <span>{t.profile.logOut}</span>
        </button>
      </div>

      {/* Legal & Policies Links */}
      <div className="bg-[var(--bg-card)] rounded-3xl border border-[var(--border-color)] shadow-[0_6px_24px_rgba(0,0,0,0.04)] dark:shadow-none overflow-hidden divide-y divide-[var(--border-color)]">
        <div className="px-5 py-3 bg-[var(--bg-secondary)]/60 flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
          <FileText className="w-3.5 h-3.5" />
          <span>{isRtl ? 'السياسات والمساعدة' : 'Policies & Help'}</span>
        </div>
        {LEGAL_NAV_ITEMS.map((item) => (
          <a
            key={item.page}
            href={item.href}
            onClick={(e) => {
              e.preventDefault();
              navigate(item.page);
            }}
            className={`w-full px-5 py-3.5 flex items-center justify-between text-start hover:bg-[var(--bg-hover)] transition-colors text-sm font-medium ${
              item.page === 'delete-account'
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--text-primary)]'
            }`}
          >
            <span>{isRtl ? item.labelAr : item.labelEn}</span>
            <RowChevron className="w-4 h-4 text-[var(--text-muted)]" />
          </a>
        ))}
      </div>

      {/* Recent Notifications */}
      {userNotifications.length > 0 && (
        <div className="bg-[var(--bg-card)] rounded-3xl border border-[var(--border-color)] shadow-[0_6px_24px_rgba(0,0,0,0.04)] dark:shadow-none p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>{isRtl ? 'الإشعارات' : 'Notifications'}</span>
            </h2>
            {unreadNotificationsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold tabular-nums">
                {unreadNotificationsCount} {isRtl ? 'جديد' : 'new'}
              </span>
            )}
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {userNotifications.slice(0, 6).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.read) void markUserNotificationRead(n.id);
                }}
                className={`w-full text-start p-3 rounded-2xl border transition-colors cursor-pointer ${
                  n.read
                    ? 'bg-[var(--bg-secondary)] border-[var(--border-color)] text-[var(--text-secondary)]'
                    : 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)]/40 text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold">{isRtl ? n.titleAr : n.titleEn}</p>
                  {!n.read && <span className="w-2 h-2 rounded-full bg-[var(--brand-primary)] shrink-0" />}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                  {isRtl ? n.messageAr : n.messageEn}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
