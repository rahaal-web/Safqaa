import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Address } from '../types/store';
import {
  DEFAULT_LOCAL_DIAL_CODE,
  parseGovernoratePlaces,
} from '../utils/locations';
import { LocationMapPicker, PickedLocationData } from './LocationMapPicker';

interface LocationSelectorPageProps {
  quotaExceeded?: boolean;
}

export const LocationSelectorPage: React.FC<LocationSelectorPageProps> = ({
  quotaExceeded = false,
}) => {
  const {
    user,
    userProfile,
    isUserVerified,
    activeCountries,
    selectedCountry,
    selectedZone,
    selectRegion,
    saveProfileChanges,
    formatPrice,
    goBack,
    showToast,
    t,
    isRtl,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const existingAddr =
    userProfile?.addresses?.find((a) => a.isDefault) || userProfile?.addresses?.[0];

  const [label, setLabel] = useState(existingAddr?.label || (isRtl ? 'المنزل' : 'Home'));
  const [fullName, setFullName] = useState(
    existingAddr?.fullName || userProfile?.displayName || user?.displayName || ''
  );
  const [phone, setPhone] = useState(
    existingAddr?.phone || userProfile?.phone || user?.phoneNumber || ''
  );
  const [picked, setPicked] = useState<PickedLocationData | null>(null);
  const [saving, setSaving] = useState(false);

  const placesForGov = useMemo(
    () => parseGovernoratePlaces(selectedCountry.deliveryZones),
    [selectedCountry.deliveryZones]
  );

  const activePlace = useMemo(() => {
    if (placesForGov.length === 0) return '';
    if (selectedZone && placesForGov.includes(selectedZone)) {
      return selectedZone;
    }
    return placesForGov[0] || '';
  }, [placesForGov, selectedZone]);

  const handleSave = async () => {
    if (!picked) return;
    const resolvedCity = picked.city.trim() || activePlace || (isRtl ? selectedCountry.nameAr : selectedCountry.nameEn);
    if (!picked.withinZone) {
      showToast(
        isRtl
          ? `المكان المحدد خارج نطاق التوصيل لـ ${resolvedCity}، ولا يمكن الحفظ قبل تحديد موقع داخل الحدود.`
          : `Selected location is outside the delivery boundary for ${resolvedCity}.`,
        'error'
      );
      return;
    }
    const resolvedStreet = picked.street.trim() || resolvedCity;

    const newAddr: Address = {
      id: `addr-${Date.now()}`,
      label: label.trim() || (isRtl ? 'المنزل' : 'Home'),
      fullName: fullName.trim() || userProfile?.displayName || 'Customer',
      phone: phone.trim() || DEFAULT_LOCAL_DIAL_CODE,
      street: resolvedStreet,
      building: picked.building.trim(),
      apartment: picked.apartment.trim(),
      landmark: picked.landmark.trim(),
      city: resolvedCity,
      postalCode: picked.postalCode.trim(),
      country: picked.country,
      countryCode: picked.countryCode,
      lat: picked.lat,
      lng: picked.lng,
      isDefault: true,
    };

    try {
      localStorage.setItem('safqa_guest_address_v1', JSON.stringify(newAddr));
    } catch {
      // ignore storage failure
    }

    if (user && isUserVerified) {
      setSaving(true);
      try {
        const rest = (userProfile?.addresses || [])
          .slice(0, 9)
          .map((a) => ({ ...a, isDefault: false }));
        await saveProfileChanges({
          countryCode: selectedCountry.code,
          countryName: isRtl ? selectedCountry.nameAr : selectedCountry.nameEn,
          selectedZone: selectedZone || picked.city.trim(),
          addresses: [newAddr, ...rest],
        });
      } finally {
        setSaving(false);
      }
    } else {
      showToast(
        isRtl ? 'تم تحديث موقع التوصيل المفضل.' : 'Delivery location updated.',
        'success'
      );
    }
    goBack();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.product.back}</span>
        </button>
        <span className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
          <span>{t.nav.deliverTo}</span>
        </span>
      </div>

      {/* Governorate -> Place Selector */}
      <section className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[var(--brand-primary)]" />
          <h1 className="font-display font-bold text-lg text-[var(--text-primary)]">
            {t.auth.chooseCountryTitle}
          </h1>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {activeCountries.map((c) => {
            const active = c.code === selectedCountry.code;
            const cPlaces = parseGovernoratePlaces(c.deliveryZones);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => void selectRegion(c.code, cPlaces[0] || '')}
                className={`p-3.5 rounded-2xl border text-start transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] shadow-xs'
                    : 'border-[var(--border-color)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                      {isRtl ? c.nameAr : c.nameEn}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isRtl
                        ? `${cPlaces.length} بلد · شحن ${formatPrice(c.shippingFee)}`
                        : `${cPlaces.length} places · Ship ${formatPrice(c.shippingFee)}`}
                    </p>
                  </div>
                </div>
                {active && <CheckCircle2 className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Place (البلد) Selector */}
        {placesForGov.length > 0 && (
          <div className="space-y-2.5 pt-3 border-t border-[var(--border-color)]">
            <span className="text-xs font-bold text-[var(--text-primary)] block">
              {t.auth.selectZoneLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              {placesForGov.map((place) => {
                const active = activePlace === place;
                return (
                  <button
                    key={place}
                    type="button"
                    onClick={() => void selectRegion(selectedCountry.code, place)}
                    className={`px-3.5 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] border-transparent shadow-xs'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span>{place}</span>
                    {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3 text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] rounded-2xl p-3">
          <span>
            {t.cart.shipping}: <strong className="text-[var(--text-primary)]">{formatPrice(selectedCountry.shippingFee)}</strong>
          </span>
          <span>·</span>
          <span>
            {t.cart.freeShippingHint} <strong className="text-[var(--text-primary)]">{formatPrice(selectedCountry.freeShippingThreshold)}</strong>
          </span>
          <span>·</span>
          <span>
            {t.checkout.minOrderWarning} <strong className="text-[var(--text-primary)]">{formatPrice(selectedCountry.minOrderAmount)}</strong>
          </span>
        </div>
      </section>

      {/* Interactive Delivery Map */}
      <section className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex items-center gap-2">
            {['Home', 'Work', 'Other'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLabel(preset)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  label === preset
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t.checkout.fullName}
            className="px-4 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={isRtl ? 'رقم الهاتف (مثال: 010xxxxxxxx)' : 'Phone (e.g. 010xxxxxxxx)'}
            className="px-4 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <LocationMapPicker
          country={selectedCountry}
          initialLat={existingAddr?.lat}
          initialLng={existingAddr?.lng}
          initialStreet={existingAddr?.street || ''}
          initialCity={existingAddr?.city || selectedZone || ''}
          initialBuilding={existingAddr?.building || ''}
          initialApartment={existingAddr?.apartment || ''}
          initialLandmark={existingAddr?.landmark || ''}
          initialPostalCode={existingAddr?.postalCode || ''}
          onChange={setPicked}
          quotaExceeded={quotaExceeded}
        />

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={saving || !picked || !picked.withinZone}
            onClick={() => void handleSave()}
            className="px-7 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
          >
            {saving ? t.auth.pleaseWait : t.profile.saveAddress}
          </button>
        </div>
      </section>
    </div>
  );
};
