import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Globe,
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
import { DEFAULT_PAYMENT_METHODS } from '../data/catalogSeed';
import { useStore } from '../context/StoreContext';
import { createSupportTicket } from '../services/firestoreService';
import { Address, PaymentMethod } from '../types/store';
import { isSyntheticPhoneEmail } from '../utils/whatsapp';
import { LocationMapPicker, PickedLocationData } from './LocationMapPicker';

interface ProfilePageProps {
  quotaExceeded?: boolean;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ quotaExceeded = false }) => {
  const {
    user,
    userProfile,
    isAdmin,
    isActiveMerchant,
    merchantAccount,
    merchantApplication,
    notificationFeed,
    unreadNotificationsCount,
    markNotificationItemRead,
    setNotificationsDrawerOpen,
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
        <h1 className="font-display font-extrabold text-2xl text-[#111114]">
          {t.profile.accountTitle} · {activeBrand}
        </h1>
        <p className="text-sm text-neutral-500">{t.profile.accountDesc}</p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-8 py-3.5 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white text-sm font-semibold cursor-pointer transition-colors"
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
      phone: addrPhone.trim() || userProfile?.phone || selectedCountry.dialCode,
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

  if (profileSubView !== 'menu') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <button
          type="button"
          onClick={() => setProfileSubView('menu')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-[#111114] cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t.profile.backProfile}</span>
        </button>

        {profileSubView === 'addresses' && (
          <div className="space-y-6">
            <h1 className="font-display font-bold text-2xl text-[#111114]">
              {t.profile.savedAddresses}
            </h1>

            <div className="space-y-3">
              {(userProfile?.addresses || []).map((addr) => (
                <div
                  key={addr.id}
                  className={`bg-white rounded-2xl p-4 border flex items-start justify-between gap-4 ${
                    addr.isDefault ? 'border-[var(--brand-primary)]' : 'border-neutral-200'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-[#111114]">
                        {addr.label} · {addr.fullName}
                      </p>
                      {addr.isDefault && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
                          {isRtl ? 'الافتراضي' : 'Default'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-neutral-500">
                      {addr.street}
                      {addr.building ? `, ${addr.building}` : ''}
                      {addr.apartment ? `, ${addr.apartment}` : ''}
                      , {addr.city}, {addr.country}
                    </p>
                    {addr.landmark && (
                      <p className="text-[11px] text-neutral-400">{addr.landmark}</p>
                    )}
                    <p className="text-xs text-neutral-400">{addr.phone}</p>
                    {typeof addr.lat === 'number' && typeof addr.lng === 'number' && (
                      <p className="text-[11px] font-mono text-neutral-400">
                        {addr.lat.toFixed(4)}, {addr.lng.toFixed(4)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefaultAddress(addr.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F5F7] text-[11px] font-semibold text-[#111114] cursor-pointer"
                      >
                        {t.checkout.useAddr}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(addr.id)}
                      aria-label="Delete address"
                      className="p-2 rounded-full hover:bg-red-50 text-neutral-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-200 space-y-4"
            >
              <h2 className="font-display font-bold text-base text-[#111114] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#121211]" />
                <span>{t.profile.addNewAddress}</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex items-center gap-1.5">
                  {['Home', 'Work', 'Other'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAddrLabel(preset)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                        addrLabel === preset
                          ? 'bg-[#111114] text-white'
                          : 'bg-[#F5F5F7] text-neutral-700'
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
                  className="px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm"
                />
                <input
                  type="tel"
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder={t.checkout.phone}
                  className="px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm"
                />
              </div>

              <LocationMapPicker
                country={selectedCountry}
                onChange={setPickedLocation}
                quotaExceeded={quotaExceeded}
              />

              <button
                type="submit"
                className="px-6 py-3 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {t.profile.saveAddress}
              </button>
            </form>
          </div>
        )}

        {profileSubView === 'payments' && (
          <div className="bg-white rounded-3xl p-6 border border-neutral-200 space-y-4">
            <h1 className="font-display font-bold text-2xl text-[#111114]">
              {t.profile.defaultPayment}
            </h1>
            <div className="space-y-2.5">
              {enabledPaymentMethods.map((method) => (
                <label
                  key={method.id}
                  className="flex items-center gap-3 p-3.5 rounded-2xl border border-neutral-200 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="defaultPay"
                    checked={prefPayment === method.id}
                    onChange={() => setPrefPayment(method.id)}
                    className="accent-[#121211]"
                  />
                  <div className="min-w-0">
                    <span className="text-sm font-semibold block text-[#111114]">
                      {isRtl ? method.nameAr : method.nameEn}
                    </span>
                    {method.accountNumber && (
                      <span className="text-[11px] font-mono text-neutral-500">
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
              className="px-6 py-3 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              {t.profile.savePayment}
            </button>
          </div>
        )}

        {profileSubView === 'settings' && (
          <div className="bg-white rounded-3xl p-6 border border-neutral-200 space-y-5">
            <h1 className="font-display font-bold text-2xl text-[#111114]">
              {t.profile.profileSettings}
            </h1>

            {/* Store Language Switcher */}
            {storeConfig.allowLanguageSwitch !== false && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-neutral-500 flex items-center gap-1.5">
                  <Languages className="w-3.5 h-3.5" />
                  <span>{t.profile.language}</span>
                </label>
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F5F5F7]">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'en' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
                    }`}
                  >
                    English (LTR)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('ar')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'ar' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
                    }`}
                  >
                    العربية (RTL)
                  </button>
                </div>
              </div>
            )}

            {/* Active Country & Delivery Region Switcher */}
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-neutral-500 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t.profile.country}</span>
                </label>
                <select
                  value={selectedCountry.code}
                  onChange={(e) => void selectCountry(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                >
                  {activeCountries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {isRtl ? c.nameAr : c.nameEn} ({c.currencySymbol})
                    </option>
                  ))}
                </select>
              </div>

              {selectedCountry.deliveryZones && selectedCountry.deliveryZones.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-neutral-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{t.profile.region}</span>
                  </label>
                  <select
                    value={selectedZone || selectedCountry.deliveryZones[0]}
                    onChange={(e) => void selectRegion(selectedCountry.code, e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                  >
                    {selectedCountry.deliveryZones.map((zone) => (
                      <option key={zone} value={zone}>
                        {zone}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-neutral-500 block">
                {t.profile.displayName}
              </label>
              <input
                type="text"
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm"
              />
            </div>

            <label className="flex items-center justify-between p-4 rounded-2xl bg-[#F5F5F7] cursor-pointer">
              <span className="text-sm font-medium text-[#111114]">
                {t.profile.notifications}
              </span>
              <input
                type="checkbox"
                checked={notifEnabled}
                onChange={(e) => setNotifEnabled(e.target.checked)}
                className="accent-[#121211] w-4 h-4"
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
              className="px-6 py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
            >
              {t.profile.saveSettings}
            </button>
          </div>
        )}

        {profileSubView === 'support' && (
          <form
            onSubmit={handleSendTicket}
            className="bg-white rounded-3xl p-6 border border-neutral-200 space-y-4"
          >
            <h1 className="font-display font-bold text-2xl text-[#111114]">
              {t.profile.helpSupport}
            </h1>
            <p className="text-sm text-neutral-500">{t.profile.supportDesc}</p>
            <input
              type="text"
              required
              minLength={2}
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder={t.profile.subjectPlaceholder}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm"
            />
            <textarea
              required
              minLength={5}
              rows={4}
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              placeholder={t.profile.messagePlaceholder}
              className="w-full px-4 py-3 rounded-xl bg-[#F5F5F7] text-sm"
            />
            <button
              type="submit"
              disabled={sendingTicket}
              className="px-6 py-3 rounded-full bg-[var(--brand-ink)] hover:bg-[var(--brand-ink-hover)] text-white text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors"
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
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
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
            className="w-24 h-24 rounded-full object-cover border-4 border-[#F5F5F7] shadow-sm"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-[#111114] text-white font-display font-bold text-2xl flex items-center justify-center border-4 border-[#F5F5F7]">
            {initials}
          </div>
        )}
        <div>
          <h1 className="font-display font-bold text-xl text-[#111114]">
            {userProfile?.displayName || user.displayName || activeBrand}
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {(!isSyntheticPhoneEmail(user.email) ? user.email : '') ||
              userProfile?.phone ||
              user.phoneNumber}
          </p>
          <span className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-[#F5F5F7] text-[11px] font-semibold text-[#111114]">
            <span>{selectedCountry.flag}</span>
            <span>
              {isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}
              {selectedZone ? ` · ${selectedZone}` : ''}
            </span>
          </span>
        </div>
      </div>

      {/* Menu List */}
      <div className="bg-white rounded-3xl border border-neutral-100 shadow-[0_6px_24px_rgba(0,0,0,0.04)] divide-y divide-neutral-100 overflow-hidden">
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
              className="w-full px-5 py-4 flex items-center justify-between text-start hover:bg-[#FAFAFB] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3.5 text-sm font-medium text-[#111114]">
                <Icon className="w-5 h-5 text-neutral-700" />
                <span>{row.label}</span>
              </span>
              <RowChevron className="w-4 h-4 text-neutral-400" />
            </button>
          );
        })}

        {isActiveMerchant || merchantAccount ? (
          <button
            type="button"
            onClick={() => navigate('merchant')}
            className="w-full px-5 py-4 flex items-center justify-between text-start bg-emerald-50/70 hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3.5 text-sm font-bold text-[#111114]">
              <Store className="w-5 h-5 text-emerald-600" />
              <span>{t.profile.merchantDashboard}</span>
              {unreadNotificationsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </span>
            <RowChevron className="w-4 h-4 text-emerald-700" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('sell')}
            className="w-full px-5 py-4 flex items-center justify-between text-start hover:bg-[#FAFAFB] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3.5 text-sm font-semibold text-[#111114]">
              <Store className="w-5 h-5 text-[#121211]" />
              <span>{t.profile.sellOnSafqa}</span>
              {merchantApplication && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    merchantApplication.status === 'pending'
                      ? 'bg-amber-50 text-amber-700'
                      : merchantApplication.status === 'rejected'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-emerald-50 text-emerald-700'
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
            <RowChevron className="w-4 h-4 text-neutral-400" />
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate('admin')}
            className="w-full px-5 py-4 flex items-center justify-between text-start bg-neutral-50 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3.5 text-sm font-bold text-[#111114]">
              <ShieldCheck className="w-5 h-5 text-[#121211]" />
              <span>{t.profile.adminStudio}</span>
            </span>
            <RowChevron className="w-4 h-4 text-[#121211]" />
          </button>
        )}

        <button
          type="button"
          onClick={() => void signOutUser()}
          className="w-full px-5 py-4 flex items-center gap-3.5 text-start hover:bg-red-50/50 transition-colors cursor-pointer text-red-600 font-semibold text-sm"
        >
          <LogOut className="w-5 h-5" />
          <span>{t.profile.logOut}</span>
        </button>
      </div>

      {/* Recent Notifications */}
      {notificationFeed.length > 0 && (
        <div className="bg-white rounded-3xl border border-neutral-100 shadow-[0_6px_24px_rgba(0,0,0,0.04)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-sm text-[#111114] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#121211]" />
              <span>{t.notifications.title}</span>
            </h2>
            <div className="flex items-center gap-2">
              {unreadNotificationsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold tabular-nums">
                  {unreadNotificationsCount} {isRtl ? 'جديد' : 'new'}
                </span>
              )}
              <button
                type="button"
                onClick={() => setNotificationsDrawerOpen(true)}
                className="text-xs font-bold text-[#111114] hover:underline cursor-pointer"
              >
                {t.home.viewAll}
              </button>
            </div>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {notificationFeed.slice(0, 6).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.read) void markNotificationItemRead(n);
                  if (n.type === 'order_update') {
                    navigate('orders');
                  } else if (n.type === 'promotion' && n.relatedId) {
                    navigate('offer', { offerId: n.relatedId });
                  } else if (n.type === 'price_drop' && n.relatedId) {
                    navigate('product', { productId: n.relatedId, layoutOrigin: 'profile' });
                  }
                }}
                className={`w-full text-start p-3 rounded-2xl border transition-colors cursor-pointer ${
                  n.read
                    ? 'bg-[#FAFAFB] border-neutral-100 text-neutral-600'
                    : 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)]/40 text-[#111114]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold">{isRtl ? n.titleAr : n.titleEn}</p>
                  {!n.read && <span className="w-2 h-2 rounded-full bg-[var(--brand-primary)] shrink-0" />}
                </div>
                <p className="text-[11px] text-neutral-500 mt-0.5 leading-relaxed">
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
