import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  BookmarkCheck,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ImagePlus,
  MapPin,
  MessageCircle,
  Navigation,
  Smartphone,
  Tag,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { DEFAULT_PAYMENT_METHODS } from '../data/catalogSeed';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { uploadReceiptImage } from '../services/firestoreService';
import { Address, Order, PaymentMethodConfig } from '../types/store';
import { formatCartItemVariantParts } from '../utils/categoryFields';
import { getAllVillageZonesForGovernorate } from '../utils/locations';
import {
  buildWhatsAppUrl,
  formatCartWhatsAppMessage,
  formatConfirmedOrderWhatsAppMessage,
} from '../utils/whatsapp';
import {
  LocationMapPicker,
  PickedLocationData,
  StaticOrderMapPreview,
} from './LocationMapPicker';
import { SneakerImage } from './SneakerImage';

interface CheckoutPageProps {
  quotaExceeded?: boolean;
}

function renderPaymentMethodIcon(iconName: string, className = 'w-4 h-4') {
  switch (iconName) {
    case 'Smartphone':
      return <Smartphone className={className} />;
    case 'Building2':
      return <Building2 className={className} />;
    case 'CreditCard':
      return <CreditCard className={className} />;
    case 'Wallet':
      return <Wallet className={className} />;
    case 'Banknote':
    default:
      return <Banknote className={className} />;
  }
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ quotaExceeded = false }) => {
  const {
    user,
    userProfile,
    cart,
    cartSubtotal,
    offers,
    selectedCountry,
    selectedZone,
    storeConfig,
    activeCountries,
    selectCountry,
    selectRegion,
    formatPrice,
    effectiveShippingFee,
    effectiveFreeShippingThreshold,
    effectiveMinOrderAmount,
    placeOrder,
    saveProfileChanges,
    navigate,
    goBack,
    showToast,
    t,
    isRtl,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const accountDefaultAddr = useMemo(() => {
    if (!userProfile?.addresses || userProfile.addresses.length === 0) return undefined;
    return (
      userProfile.addresses.find(
        (a) => a.isDefault && typeof a.lat === 'number' && typeof a.lng === 'number'
      ) ||
      userProfile.addresses.find(
        (a) => typeof a.lat === 'number' && typeof a.lng === 'number'
      ) ||
      userProfile.addresses.find((a) => a.isDefault) ||
      userProfile.addresses[0]
    );
  }, [userProfile?.addresses]);

  const hasAccountSavedLocation = Boolean(
    accountDefaultAddr &&
      typeof accountDefaultAddr.lat === 'number' &&
      Number.isFinite(accountDefaultAddr.lat) &&
      typeof accountDefaultAddr.lng === 'number' &&
      Number.isFinite(accountDefaultAddr.lng)
  );

  const defaultAddr = accountDefaultAddr;

  const enabledPaymentMethods = useMemo<PaymentMethodConfig[]>(() => {
    const raw =
      storeConfig.paymentMethods && storeConfig.paymentMethods.length > 0
        ? storeConfig.paymentMethods
        : DEFAULT_PAYMENT_METHODS;
    return raw.filter((m) => m.enabled).sort((a, b) => a.sortOrder - b.sortOrder);
  }, [storeConfig.paymentMethods]);

  const villageZonesForGov = useMemo(
    () => getAllVillageZonesForGovernorate(selectedCountry),
    [selectedCountry]
  );

  const [editingAddress, setEditingAddress] = useState(!hasAccountSavedLocation);
  const [addressLabel, setAddressLabel] = useState(defaultAddr?.label || 'Home');
  const [fullName, setFullName] = useState(
    defaultAddr?.fullName || userProfile?.displayName || user?.displayName || ''
  );
  const [phone, setPhone] = useState(
    defaultAddr?.phone || userProfile?.phone || user?.phoneNumber || ''
  );
  const [street, setStreet] = useState(defaultAddr?.street || '');
  const [building, setBuilding] = useState(defaultAddr?.building || '');
  const [apartment, setApartment] = useState(defaultAddr?.apartment || '');
  const [landmark, setLandmark] = useState(defaultAddr?.landmark || '');
  const [city, setCity] = useState(
    defaultAddr?.city || selectedZone || villageZonesForGov[0] || ''
  );
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [countryName, setCountryName] = useState(
    defaultAddr?.country || (isRtl ? selectedCountry.nameAr : selectedCountry.nameEn)
  );
  const [lat, setLat] = useState<number | undefined>(defaultAddr?.lat);
  const [lng, setLng] = useState<number | undefined>(defaultAddr?.lng);
  const [withinZone, setWithinZone] = useState(hasAccountSavedLocation);
  const [hasConfirmedLocation, setHasConfirmedLocation] = useState(hasAccountSavedLocation);
  const [hasInteractedWithMap, setHasInteractedWithMap] = useState(false);
  const [isOneTimeOverride, setIsOneTimeOverride] = useState(false);
  const [savingLocationChoice, setSavingLocationChoice] = useState<'primary' | 'once' | null>(null);

  const [draftLabel, setDraftLabel] = useState(defaultAddr?.label || 'Home');
  const [draftFullName, setDraftFullName] = useState(
    defaultAddr?.fullName || userProfile?.displayName || user?.displayName || ''
  );
  const [draftPhone, setDraftPhone] = useState(
    defaultAddr?.phone || userProfile?.phone || user?.phoneNumber || ''
  );
  const [draftLocation, setDraftLocation] = useState<PickedLocationData | null>(null);

  const syncedAddrIdRef = useRef<string | null>(defaultAddr?.id || null);
  useEffect(() => {
    if (!accountDefaultAddr) return;
    if (isOneTimeOverride) return;
    if (syncedAddrIdRef.current === accountDefaultAddr.id && hasConfirmedLocation) return;
    syncedAddrIdRef.current = accountDefaultAddr.id;
    setAddressLabel(accountDefaultAddr.label || 'Home');
    setFullName(
      accountDefaultAddr.fullName || userProfile?.displayName || user?.displayName || ''
    );
    setPhone(accountDefaultAddr.phone || userProfile?.phone || user?.phoneNumber || '');
    setStreet(accountDefaultAddr.street || '');
    setBuilding(accountDefaultAddr.building || '');
    setApartment(accountDefaultAddr.apartment || '');
    setLandmark(accountDefaultAddr.landmark || '');
    setCity(accountDefaultAddr.city || selectedZone || villageZonesForGov[0] || '');
    setPostalCode(accountDefaultAddr.postalCode || '');
    setCountryName(
      accountDefaultAddr.country || (isRtl ? selectedCountry.nameAr : selectedCountry.nameEn)
    );
    if (
      typeof accountDefaultAddr.lat === 'number' &&
      Number.isFinite(accountDefaultAddr.lat) &&
      typeof accountDefaultAddr.lng === 'number' &&
      Number.isFinite(accountDefaultAddr.lng)
    ) {
      setLat(accountDefaultAddr.lat);
      setLng(accountDefaultAddr.lng);
      setWithinZone(true);
      setHasConfirmedLocation(true);
      setEditingAddress(false);
    }
  }, [
    accountDefaultAddr,
    hasConfirmedLocation,
    isOneTimeOverride,
    isRtl,
    selectedCountry.nameAr,
    selectedCountry.nameEn,
    selectedZone,
    user?.displayName,
    user?.phoneNumber,
    userProfile?.displayName,
    userProfile?.phone,
    villageZonesForGov,
  ]);

  const [selectedMethodId, setSelectedMethodId] = useState<string>(() => {
    const pref = userProfile?.preferredPayment;
    if (pref && enabledPaymentMethods.some((m) => m.id === pref)) {
      return pref;
    }
    return enabledPaymentMethods[0]?.id || 'cod';
  });

  useEffect(() => {
    if (
      enabledPaymentMethods.length > 0 &&
      !enabledPaymentMethods.some((m) => m.id === selectedMethodId)
    ) {
      setSelectedMethodId(enabledPaymentMethods[0].id);
    }
  }, [enabledPaymentMethods, selectedMethodId]);

  const activePaymentMethod = useMemo(
    () =>
      enabledPaymentMethods.find((m) => m.id === selectedMethodId) ||
      enabledPaymentMethods[0] ||
      DEFAULT_PAYMENT_METHODS[0],
    [enabledPaymentMethods, selectedMethodId]
  );

  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('');
  const [receiptUploadPct, setReceiptUploadPct] = useState<number | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);

  const resolvedReceiptPreview = useResolvedAssetUrl(paymentReceiptUrl);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const brandName = isRtl ? storeConfig.brandNameAr || 'صفقة' : storeConfig.brandNameEn || 'Safqah';

  if (confirmedOrder) {
    const isAwaitingConfirm = confirmedOrder.status === 'AwaitingConfirmation';
    const confirmedWaUrl = buildWhatsAppUrl(
      storeConfig,
      formatConfirmedOrderWhatsAppMessage({
        isRtl,
        brandName,
        order: confirmedOrder,
        zone: selectedZone,
      })
    );
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="bg-[var(--bg-card)] rounded-3xl p-8 border border-[var(--border-color)] shadow-[var(--shadow-elevated)] text-center space-y-5"
        >
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.08 }}
            className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
              isAwaitingConfirm
                ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
                : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
            }`}
          >
            {isAwaitingConfirm ? (
              <Clock className="w-8 h-8" />
            ) : (
              <CheckCircle2 className="w-8 h-8" />
            )}
          </motion.div>

          <div>
            <h1 className="font-display font-extrabold text-2xl text-[var(--text-primary)]">
              {t.checkout.confirmedTitle} · {confirmedOrder.orderNumber}
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              {t.checkout.preparingTo} {confirmedOrder.shippingAddress.street},{' '}
              {confirmedOrder.shippingAddress.city}
            </p>
          </div>

          {isAwaitingConfirm && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:border-amber-500/25 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300 text-start flex items-start gap-2.5">
              <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>
                {isRtl
                  ? 'طلبك قيد المراجعة — في انتظار تأكيد الإدارة لإيصال التحويل المرفق.'
                  : 'Your order is awaiting payment confirmation from our store team.'}
              </span>
            </div>
          )}

          <div className="bg-[var(--bg-elevated)] rounded-2xl p-4 text-start text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">{t.checkout.payment}</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {confirmedOrder.paymentSummary}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">{t.checkout.items}</span>
              <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                {confirmedOrder.items.reduce((s, i) => s + i.quantity, 0)} {t.checkout.pairs}
              </span>
            </div>
            <div className="flex justify-between border-t border-[var(--border-color)] pt-2">
              <span className="font-bold text-[var(--text-primary)]">{t.checkout.totalPaid}</span>
              <span className="font-extrabold text-[var(--text-primary)] tabular-nums">
                {formatPrice(confirmedOrder.total)}
              </span>
            </div>
          </div>

          {confirmedWaUrl && (
            <a
              href={confirmedWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-6 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.whatsapp.shareOrder}</span>
            </a>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('orders')}
              className="flex-1 py-3 px-6 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
            >
              {t.checkout.trackOrder}
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex-1 py-3 px-6 rounded-full border border-[var(--border-strong)] text-[var(--text-primary)] text-sm font-semibold hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {t.checkout.continueShopping}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.product.back}</span>
        </button>
        <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          {t.checkout.signInRequired}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">{t.checkout.signInDesc}</p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
        >
          {t.nav.signInRegister}
        </button>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.product.back}</span>
        </button>
        <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          {t.cart.emptyTitle}
        </h1>
        <button
          type="button"
          onClick={() => navigate('collections')}
          className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
        >
          {t.orders.browse}
        </button>
      </div>
    );
  }

  const matchedOffer = offers.find(
    (o) => o.active && o.code?.toUpperCase() === appliedPromo.toUpperCase()
  );
  const discount =
    matchedOffer && matchedOffer.discountPercent > 0
      ? Math.round((cartSubtotal * matchedOffer.discountPercent) / 100)
      : 0;
  const afterDiscount = Math.max(0, cartSubtotal - discount);
  const shippingFee =
    afterDiscount >= effectiveFreeShippingThreshold ? 0 : effectiveShippingFee;
  const total = Math.max(1, afterDiscount + shippingFee);

  const countryOrdersDisabled = !selectedCountry.active || !selectedCountry.allowOrders;
  const belowMinimum = effectiveMinOrderAmount > 0 && cartSubtotal < effectiveMinOrderAmount;

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      return;
    }
    const found = offers.find((o) => o.active && o.code?.toUpperCase() === code);
    if (!found) {
      showToast(
        isRtl ? 'كود الخصم غير صحيح أو منتهي.' : 'Invalid or expired promo code.',
        'error'
      );
      return;
    }
    setAppliedPromo(code);
    showToast(
      isRtl
        ? `تم تطبيق كود ${code} (خصم ${found.discountPercent}%)`
        : `Promo ${code} applied (${found.discountPercent}% off)!`,
      'success'
    );
  };

  const handleMapPicked = (data: PickedLocationData) => {
    setDraftLocation(data);
    if (!hasAccountSavedLocation) {
      setStreet(data.street);
      setBuilding(data.building);
      setApartment(data.apartment);
      setLandmark(data.landmark);
      setCity(data.city);
      setPostalCode(data.postalCode);
      setCountryName(data.country);
      setLat(data.lat);
      setLng(data.lng);
      setWithinZone(data.withinZone);
    }
  };

  const openChangeLocation = () => {
    setDraftLabel(addressLabel || 'Home');
    setDraftFullName(fullName || userProfile?.displayName || user?.displayName || '');
    setDraftPhone(phone || userProfile?.phone || user?.phoneNumber || '');
    setDraftLocation(null);
    setHasInteractedWithMap(false);
    setEditingAddress(true);
  };

  const applyDraftLocationChoice = async (mode: 'primary' | 'once') => {
    const chosen = draftLocation;
    if (!chosen || typeof chosen.lat !== 'number' || typeof chosen.lng !== 'number') {
      const msg = isRtl
        ? 'يرجى تحديد موقعك على الخريطة أو عبر GPS أولاً.'
        : 'Please pin your location on the map or via GPS first.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }
    if (!chosen.withinZone) {
      setErrorMsg(t.checkout.outsideZoneWarning);
      showToast(t.checkout.outsideZoneWarning, 'error');
      return;
    }
    const cleanName = (draftFullName || fullName || userProfile?.displayName || user?.displayName || '').trim();
    const cleanPhone = (draftPhone || phone || userProfile?.phone || user?.phoneNumber || '').trim();
    const cleanCity = (chosen.city || city || selectedZone || villageZonesForGov[0] || '').trim();
    const cleanStreet = (chosen.street || cleanCity || (isRtl ? 'موقع محدد على الخريطة' : 'Pinned Location')).trim();

    if (!cleanName || !cleanPhone || !cleanCity) {
      const msg = isRtl
        ? 'يرجى استكمال الاسم ورقم الهاتف والبلد قبل حفظ الموقع.'
        : 'Please complete your name, phone, and city before confirming location.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    setErrorMsg(null);

    if (mode === 'primary' && userProfile) {
      setSavingLocationChoice('primary');
      try {
        const newPrimary: Address = {
          id: `addr-${Date.now()}`,
          label: draftLabel || 'Home',
          fullName: cleanName,
          phone: cleanPhone,
          street: cleanStreet,
          building: chosen.building.trim(),
          apartment: chosen.apartment.trim(),
          landmark: chosen.landmark.trim(),
          city: cleanCity,
          postalCode: chosen.postalCode.trim(),
          country: chosen.country || (isRtl ? selectedCountry.nameAr : selectedCountry.nameEn),
          countryCode: selectedCountry.code,
          lat: Number(chosen.lat.toFixed(6)),
          lng: Number(chosen.lng.toFixed(6)),
          isDefault: true,
        };
        const existingOthers = (userProfile.addresses || [])
          .filter((a) => typeof a.lat === 'number' && typeof a.lng === 'number')
          .map((a) => ({ ...a, isDefault: false }));
        const nextAddresses = [newPrimary, ...existingOthers].slice(0, 10);

        await saveProfileChanges({
          countryCode: selectedCountry.code,
          countryName: selectedCountry.nameAr || selectedCountry.nameEn,
          selectedZone: cleanCity,
          addresses: nextAddresses,
        });
        if (villageZonesForGov.includes(cleanCity)) {
          await selectRegion(selectedCountry.code, cleanCity);
        }
        syncedAddrIdRef.current = newPrimary.id;
      } finally {
        setSavingLocationChoice(null);
      }
    } else if (mode === 'once') {
      showToast(
        isRtl ? 'تم اعتماد هذا الموقع للطلب الحالي فقط.' : 'Location applied for this order only.',
        'info'
      );
    }

    setAddressLabel(draftLabel || 'Home');
    setFullName(cleanName);
    setPhone(cleanPhone);
    setStreet(cleanStreet);
    setBuilding(chosen.building.trim());
    setApartment(chosen.apartment.trim());
    setLandmark(chosen.landmark.trim());
    setCity(cleanCity);
    setPostalCode(chosen.postalCode.trim());
    setCountryName(chosen.country || (isRtl ? selectedCountry.nameAr : selectedCountry.nameEn));
    setLat(Number(chosen.lat.toFixed(6)));
    setLng(Number(chosen.lng.toFixed(6)));
    setWithinZone(true);
    setHasConfirmedLocation(true);
    setIsOneTimeOverride(mode === 'once');
    setEditingAddress(false);
  };

  const handleUploadReceiptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptUploadPct(0);
    try {
      const url = await uploadReceiptImage(file, (pct) => setReceiptUploadPct(pct));
      setPaymentReceiptUrl(url);
      setErrorMsg(null);
      showToast(isRtl ? 'تم رفع صورة الإيصال بنجاح.' : 'Receipt uploaded successfully.', 'success');
    } catch {
      showToast(
        isRtl ? 'تعذر رفع صورة الإيصال. حاول بصورة أخرى.' : 'Failed to upload receipt image.',
        'error'
      );
    } finally {
      setReceiptUploadPct(null);
      e.target.value = '';
    }
  };

  const handleCopyTransferNumber = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedAccount(true);
      showToast(isRtl ? 'تم نسخ رقم التحويل.' : 'Account number copied.', 'success');
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      // ignore
    }
  };

  const effectiveWithinZone = editingAddress
    ? draftLocation
      ? draftLocation.withinZone
      : withinZone
    : withinZone;

  const validateBeforeOrder = (): boolean => {
    setErrorMsg(null);
    if (countryOrdersDisabled) {
      setErrorMsg(t.checkout.countryDisabled);
      showToast(t.checkout.countryDisabled, 'error');
      return false;
    }
    if (belowMinimum) {
      const msg = `${t.checkout.minOrderWarning} ${formatPrice(effectiveMinOrderAmount)}`;
      setErrorMsg(msg);
      showToast(msg, 'error');
      return false;
    }
    if (editingAddress && hasConfirmedLocation) {
      const msg = isRtl
        ? 'اختر أولاً: "حفظه كعنواني الأساسي" أو "للطلب ده بس" لتأكيد الموقع الجديد.'
        : 'Please choose "Save as primary address" or "For this order only" first.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return false;
    }
    if (!hasAccountSavedLocation && !hasConfirmedLocation && !hasInteractedWithMap) {
      const msg = isRtl
        ? 'يرجى تحديد موقعك أولاً عبر GPS أو على الخريطة داخل نطاق بلدك.'
        : 'Please pin your delivery location via GPS or on the map within your town first.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return false;
    }

    const activeLat = editingAddress ? draftLocation?.lat ?? lat : lat;
    const activeLng = editingAddress ? draftLocation?.lng ?? lng : lng;
    const activeZoneOk = editingAddress
      ? Boolean(draftLocation?.withinZone ?? withinZone)
      : withinZone;

    if (!activeZoneOk) {
      setErrorMsg(t.checkout.outsideZoneWarning);
      showToast(t.checkout.outsideZoneWarning, 'error');
      return false;
    }
    if (
      typeof activeLat !== 'number' ||
      !Number.isFinite(activeLat) ||
      typeof activeLng !== 'number' ||
      !Number.isFinite(activeLng)
    ) {
      setEditingAddress(true);
      const msg = isRtl
        ? 'يرجى تحديد موقع التوصيل على الخريطة قبل إتمام الطلب.'
        : 'Please select a delivery pin on the map before placing your order.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return false;
    }

    const activeName = (editingAddress ? draftFullName : fullName).trim();
    const activePhone = (editingAddress ? draftPhone : phone).trim();
    const activeCity = (editingAddress ? draftLocation?.city || city : city).trim();
    const activeStreet = (
      editingAddress ? draftLocation?.street || activeCity || street : street || activeCity
    ).trim();

    if (!activeName || !activePhone || !activeStreet || !activeCity) {
      setEditingAddress(true);
      const msg = isRtl
        ? 'يرجى استكمال الاسم ورقم الهاتف والشارع والمدينة قبل تأكيد الطلب.'
        : 'Please complete Full Name, Phone, Street, and City before ordering.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return false;
    }
    if (activePaymentMethod.requiresReceipt && !paymentReceiptUrl) {
      const msg = isRtl
        ? 'يرجى رفع صورة إيصال التحويل لتأكيد الطلب.'
        : 'Please upload a payment receipt image to confirm your order.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return false;
    }
    return true;
  };

  const executeOrderConfirmation = async (): Promise<boolean> => {
    if (submitting) return false;
    if (!validateBeforeOrder()) return false;

    const activeName = (editingAddress ? draftFullName : fullName).trim();
    const activePhone = (editingAddress ? draftPhone : phone).trim();
    const activeCity = (editingAddress ? draftLocation?.city || city : city).trim();
    const activeStreet = (
      (editingAddress ? draftLocation?.street : street) ||
      activeCity ||
      (isRtl ? 'موقع محدد على الخريطة' : 'Pinned Location')
    ).trim();
    const activeBuilding = (editingAddress ? draftLocation?.building ?? building : building).trim();
    const activeApartment = (
      editingAddress ? draftLocation?.apartment ?? apartment : apartment
    ).trim();
    const activeLandmark = (editingAddress ? draftLocation?.landmark ?? landmark : landmark).trim();
    const activePostalCode = (
      editingAddress ? draftLocation?.postalCode ?? postalCode : postalCode
    ).trim();
    const activeCountry = (
      (editingAddress ? draftLocation?.country : countryName) ||
      (isRtl ? selectedCountry.nameAr : selectedCountry.nameEn)
    ).trim();
    const activeLat = Number((editingAddress ? draftLocation?.lat ?? lat : lat)!.toFixed(6));
    const activeLng = Number((editingAddress ? draftLocation?.lng ?? lng : lng)!.toFixed(6));

    const methodLabel = isRtl ? activePaymentMethod.nameAr : activePaymentMethod.nameEn;
    const paymentSummary = paymentReference.trim()
      ? `${methodLabel} (${paymentReference.trim()})`
      : methodLabel;

    setSubmitting(true);
    try {
      if (userProfile && !hasAccountSavedLocation) {
        const firstAddr: Address = {
          id: `addr-${Date.now()}`,
          label: (editingAddress ? draftLabel : addressLabel) || 'Home',
          fullName: activeName,
          phone: activePhone,
          street: activeStreet,
          building: activeBuilding,
          apartment: activeApartment,
          landmark: activeLandmark,
          city: activeCity,
          postalCode: activePostalCode,
          country: activeCountry,
          countryCode: selectedCountry.code,
          lat: activeLat,
          lng: activeLng,
          isDefault: true,
        };
        await saveProfileChanges({
          countryCode: selectedCountry.code,
          countryName: selectedCountry.nameAr || selectedCountry.nameEn,
          selectedZone: activeCity || selectedZone,
          addresses: [firstAddr],
        });
      }

      const order = await placeOrder({
        shippingAddress: {
          fullName: activeName,
          phone: activePhone,
          street: activeStreet,
          building: activeBuilding,
          apartment: activeApartment,
          landmark: activeLandmark,
          city: activeCity,
          postalCode: activePostalCode,
          country: activeCountry,
          countryCode: selectedCountry.code,
          lat: activeLat,
          lng: activeLng,
        },
        paymentMethod: activePaymentMethod.type,
        paymentMethodId: activePaymentMethod.id,
        paymentSummary,
        paymentReceiptUrl: activePaymentMethod.requiresReceipt ? paymentReceiptUrl : '',
        paymentReference: paymentReference.trim(),
        initialStatus: activePaymentMethod.requiresReceipt ? 'AwaitingConfirmation' : 'Pending',
        promoCode: appliedPromo,
      });

      setConfirmedOrder(order);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to place order.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.product.back}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCountry.code}
            onChange={(e) => {
              const next = activeCountries.find((c) => c.code === e.target.value);
              if (next) {
                void selectCountry(next.code);
                setCountryName(isRtl ? next.nameAr : next.nameEn);
                setCity(getAllVillageZonesForGovernorate(next)[0] || '');
              }
            }}
            aria-label={t.checkout.country}
            className="px-3.5 py-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
          >
            {activeCountries.map((c) => (
              <option key={c.id} value={c.code}>
                {isRtl ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>

          {villageZonesForGov.length > 0 && (
            <select
              value={selectedZone && villageZonesForGov.includes(selectedZone) ? selectedZone : villageZonesForGov[0]}
              onChange={(e) => {
                void selectRegion(selectedCountry.code, e.target.value);
                setCity(e.target.value);
              }}
              aria-label={t.profile.region}
              className="px-3.5 py-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer max-w-[190px] truncate"
            >
              {villageZonesForGov.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)]">
            {t.checkout.title}
          </h1>

          {(errorMsg || countryOrdersDisabled || belowMinimum || !effectiveWithinZone) && (
            <div className="bg-red-50 border border-red-200 text-red-700 dark:bg-red-500/15 dark:border-red-500/25 dark:text-red-300 text-xs sm:text-sm font-medium rounded-2xl px-4 py-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {errorMsg ||
                  (countryOrdersDisabled
                    ? t.checkout.countryDisabled
                    : belowMinimum
                    ? `${t.checkout.minOrderWarning} ${formatPrice(effectiveMinOrderAmount)}`
                    : t.checkout.outsideZoneWarning)}
              </span>
            </div>
          )}

          {/* Section 1: Saved Delivery Location Card (with Static Mini-Map) & Map Picker */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>{t.checkout.shippingAddress}</span>
              </h2>
              {!editingAddress && (
                <button
                  type="button"
                  onClick={openChangeLocation}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span>{isRtl ? 'تغيير الموقع' : 'Change Location'}</span>
                </button>
              )}
            </div>

            {!editingAddress && typeof lat === 'number' && typeof lng === 'number' ? (
              <div className="bg-[var(--bg-card)] rounded-3xl p-4 border border-[var(--border-color)] shadow-xs space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-7 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-[11px] font-bold">
                        {addressLabel}
                      </span>
                      {isOneTimeOverride ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-[11px] font-bold">
                          {isRtl ? 'للطلب ده بس' : 'This order only'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{isRtl ? 'العنوان الأساسي' : 'Primary Address'}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <p className="font-bold text-sm text-[var(--text-primary)]">{fullName}</p>
                      <span className="text-xs text-[var(--text-muted)]" dir="ltr">
                        {phone}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {street}
                      {building ? `, ${building}` : ''}
                      {apartment ? ` / ${apartment}` : ''}
                      {city ? `, ${city}` : ''}
                      {countryName ? `, ${countryName}` : ''}
                    </p>

                    {landmark && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {t.checkout.landmark}: {landmark}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-5">
                    <StaticOrderMapPreview
                      lat={lat}
                      lng={lng}
                      city={city || countryName}
                      quotaExceeded={quotaExceeded}
                      heightClassName="h-32 sm:h-36"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] space-y-4">
                {!hasAccountSavedLocation && !hasConfirmedLocation && (
                  <div className="p-3.5 rounded-2xl bg-[var(--brand-primary-soft)] border border-[var(--brand-primary)]/40 text-xs font-semibold text-[var(--text-primary)] flex items-start gap-2.5">
                    <Navigation className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                    <span>
                      {isRtl
                        ? 'حسابك لا يحتوي على موقع توصيل محفوظ حتى الآن. حدد موقعك على الخريطة أو عبر GPS ضمن حدود بلدك لأول مرة، وسيتم حفظه في حسابك لطلباتك القادمة.'
                        : 'No delivery location is saved on your account yet. Pin your location via GPS or on the map within your town once, and it will be saved for future orders.'}
                    </span>
                  </div>
                )}

                {hasConfirmedLocation && userProfile?.addresses && userProfile.addresses.length > 1 && (
                  <div className="flex flex-wrap gap-2 pb-1">
                    {userProfile.addresses
                      .filter((a) => typeof a.lat === 'number' && typeof a.lng === 'number')
                      .map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            setAddressLabel(addr.label || 'Home');
                            setFullName(addr.fullName);
                            setPhone(addr.phone);
                            setStreet(addr.street);
                            setBuilding(addr.building || '');
                            setApartment(addr.apartment || '');
                            setLandmark(addr.landmark || '');
                            setCity(addr.city);
                            setPostalCode(addr.postalCode || '');
                            setCountryName(addr.country);
                            setLat(addr.lat);
                            setLng(addr.lng);
                            setWithinZone(true);
                            setIsOneTimeOverride(!addr.isDefault);
                            setEditingAddress(false);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          {t.checkout.useAddr} {addr.label}: {addr.street}
                        </button>
                      ))}
                  </div>
                )}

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
                          onClick={() => setDraftLabel(preset)}
                          className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                            draftLabel === preset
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={draftFullName}
                    onChange={(e) => setDraftFullName(e.target.value)}
                    placeholder={t.checkout.fullName}
                    className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                  />
                  <input
                    type="tel"
                    required
                    value={draftPhone}
                    onChange={(e) => setDraftPhone(e.target.value)}
                    placeholder={t.checkout.phone}
                    className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                  />
                </div>

                <LocationMapPicker
                  key={`checkout-map-${selectedCountry.code}-${editingAddress ? 'open' : 'closed'}`}
                  country={selectedCountry}
                  initialLat={lat}
                  initialLng={lng}
                  initialStreet={street}
                  initialCity={city || selectedZone || villageZonesForGov[0] || ''}
                  initialBuilding={building}
                  initialApartment={apartment}
                  initialLandmark={landmark}
                  initialPostalCode={postalCode}
                  onChange={handleMapPicked}
                  onUserInteract={() => setHasInteractedWithMap(true)}
                  quotaExceeded={quotaExceeded}
                />

                {hasConfirmedLocation ? (
                  <div className="pt-2 border-t border-[var(--border-color)] space-y-3">
                    <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                      {isRtl
                        ? 'تحفظه كعنوانك الأساسي؟ ولا للطلب ده بس؟'
                        : 'Save this as your primary address or use for this order only?'}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        disabled={!draftLocation?.withinZone || savingLocationChoice !== null}
                        onClick={() => void applyDraftLocationChoice('primary')}
                        className="flex-1 py-2.5 px-4 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <BookmarkCheck className="w-4 h-4" />
                        <span>
                          {savingLocationChoice === 'primary'
                            ? isRtl
                              ? 'جاري الحفظ...'
                              : 'Saving...'
                            : isRtl
                            ? 'حفظه كعنواني الأساسي'
                            : 'Save as Primary Address'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={!draftLocation?.withinZone || savingLocationChoice !== null}
                        onClick={() => void applyDraftLocationChoice('once')}
                        className="flex-1 py-2.5 px-4 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                        <span>{isRtl ? 'للطلب ده بس' : 'For This Order Only'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={savingLocationChoice !== null}
                        onClick={() => setEditingAddress(false)}
                        className="py-2.5 px-4 rounded-full text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {isRtl ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-[var(--border-color)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {isRtl
                        ? 'سيتم حفظ الموقع تلقائياً في حسابك عند التأكيد ولن يُطلب منك مرة أخرى.'
                        : 'Your pinned location will be saved to your account for future orders.'}
                    </p>
                    <button
                      type="button"
                      disabled={!draftLocation?.withinZone || savingLocationChoice !== null}
                      onClick={() => void applyDraftLocationChoice('primary')}
                      className="py-2.5 px-5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {savingLocationChoice === 'primary'
                          ? isRtl
                            ? 'جاري الحفظ...'
                            : 'Saving...'
                          : isRtl
                          ? 'تأكيد وحفظ الموقع في حسابي'
                          : 'Confirm & Save Location'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Section 2: Dynamic Payment Methods */}
          <section className="space-y-3">
            <h2 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>{t.checkout.paymentMethod}</span>
            </h2>

            {enabledPaymentMethods.length === 0 ? (
              <div className="rounded-2xl p-4 bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:border-amber-500/25 text-xs text-amber-800 dark:text-amber-300">
                {isRtl
                  ? 'لا توجد طرق دفع مفعلة حالياً من الإدارة.'
                  : 'No payment methods are currently enabled.'}
              </div>
            ) : (
              <div className="space-y-3">
                {enabledPaymentMethods.map((method) => {
                  const selected = activePaymentMethod.id === method.id;
                  const title = isRtl ? method.nameAr : method.nameEn;
                  const instructions = isRtl ? method.instructionsAr : method.instructionsEn;

                  return (
                    <div
                      key={method.id}
                      onClick={() => setSelectedMethodId(method.id)}
                      className={`rounded-2xl p-4 border transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--brand-primary)] bg-[var(--bg-card)] shadow-xs'
                          : 'border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={selected}
                            onChange={() => setSelectedMethodId(method.id)}
                            className="accent-[var(--brand-primary)] w-4 h-4 shrink-0"
                          />
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              selected
                                ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {renderPaymentMethodIcon(method.iconName, 'w-4 h-4')}
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-sm text-[var(--text-primary)] block truncate">
                              {title}
                            </span>
                            {method.requiresReceipt && (
                              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                {isRtl
                                  ? 'تحويل يدوي — يتطلب رفع صورة الإيصال'
                                  : 'Manual transfer — receipt image required'}
                              </span>
                            )}
                          </div>
                        </label>
                      </div>

                      {selected && (instructions || method.accountNumber || method.requiresReceipt) && (
                        <div
                          className="mt-3 pt-3 border-t border-[var(--border-color)] space-y-3 cursor-default"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {instructions && (
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-elevated)] rounded-xl p-3">
                              {instructions}
                            </p>
                          )}

                          {method.accountNumber && (
                            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                              <div className="min-w-0">
                                <span className="text-[10px] text-[var(--text-muted)] block">
                                  {isRtl ? 'رقم / حساب التحويل' : 'Transfer Account / Number'}
                                </span>
                                <span
                                  dir="ltr"
                                  className="font-mono font-bold text-sm text-[var(--text-primary)] select-all"
                                >
                                  {method.accountNumber}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCopyTransferNumber(method.accountNumber!)}
                                className="px-3 py-1.5 rounded-xl bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                              >
                                {copiedAccount ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{isRtl ? 'نسخ' : 'Copy'}</span>
                              </button>
                            </div>
                          )}

                          {method.requiresReceipt && (
                            <div className="space-y-3">
                              <input
                                type="text"
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder={
                                  isRtl
                                    ? 'رقم المحفظة المحوّل منها أو رقم المرجع (اختياري)'
                                    : 'Sender wallet number / transaction reference (optional)'
                                }
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                              />

                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[var(--text-primary)]">
                                    {isRtl ? 'صورة إيصال التحويل *' : 'Transfer Receipt Image *'}
                                  </span>
                                  {paymentReceiptUrl && (
                                    <button
                                      type="button"
                                      onClick={() => setPaymentReceiptUrl('')}
                                      className="text-[11px] font-semibold text-red-500 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>{isRtl ? 'حذف' : 'Remove'}</span>
                                    </button>
                                  )}
                                </div>

                                {paymentReceiptUrl ? (
                                  <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 dark:bg-emerald-500/15 dark:border-emerald-500/25">
                                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--bg-elevated)] border border-emerald-200 dark:border-emerald-500/30 shrink-0">
                                      {resolvedReceiptPreview ? (
                                        <img
                                          src={resolvedReceiptPreview}
                                          alt="Payment receipt"
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                          <ImagePlus className="w-5 h-5" />
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                                        {isRtl ? 'تم إرفاق الإيصال بنجاح' : 'Receipt attached'}
                                      </p>
                                      <label className="text-[11px] font-semibold text-[var(--text-primary)] underline cursor-pointer inline-block mt-1">
                                        <span>{isRtl ? 'تغيير الصورة' : 'Replace image'}</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          onChange={handleUploadReceiptFile}
                                          className="hidden"
                                        />
                                      </label>
                                    </div>
                                  </div>
                                ) : (
                                  <label className="w-full p-4 rounded-2xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--brand-primary)] bg-[var(--bg-secondary)] flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors">
                                    <Upload className="w-5 h-5 text-[var(--brand-primary)]" />
                                    <span className="text-xs font-bold text-[var(--text-primary)]">
                                      {receiptUploadPct !== null
                                        ? `${isRtl ? 'جاري رفع الإيصال' : 'Uploading receipt'} ${receiptUploadPct}%`
                                        : isRtl
                                        ? 'اضغط هنا لرفع صورة إيصال التحويل'
                                        : 'Tap here to upload transfer receipt'}
                                    </span>
                                    <span className="text-[11px] text-[var(--text-muted)]">
                                      {isRtl
                                        ? 'سيبقى الطلب في انتظار التأكيد حتى مراجعة الإيصال'
                                        : 'Order stays awaiting confirmation until receipt review'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={handleUploadReceiptFile}
                                      className="hidden"
                                    />
                                  </label>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Itemized Order Summary & Confirm Order */}
        <div className="lg:col-span-5 bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] shadow-[var(--shadow-card)] space-y-5">
          <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
            {t.cart.orderSummary}
          </h2>

          {/* Itemized Product Summary */}
          <div className="space-y-2.5 max-h-56 overflow-y-auto pe-1">
            {cart.map((item) => {
              const variant = formatCartItemVariantParts(item, isRtl);
              const variantMeta = [
                variant.showSize ? variant.sizeText : '',
                variant.showColor ? variant.colorName : '',
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] overflow-hidden"
                >
                  <div className="w-12 h-10 rounded-xl bg-[var(--bg-elevated)] overflow-hidden shrink-0">
                    <SneakerImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-xs leading-snug text-[var(--text-primary)] line-clamp-2 break-words">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                      {variantMeta ? `${variantMeta} × ${item.quantity}` : `× ${item.quantity}`}
                    </p>
                  </div>
                  <span className="font-display font-bold text-xs text-[var(--text-primary)] tabular-nums shrink-0">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Tag
                className={`w-3.5 h-3.5 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 ${
                  isRtl ? 'right-3.5' : 'left-3.5'
                }`}
              />
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder={t.checkout.promoPlaceholder}
                className={`w-full py-2.5 rounded-full bg-[var(--bg-input)] border border-[var(--border-color)] text-xs font-medium uppercase text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] ${
                  isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'
                }`}
              />
            </div>
            <button
              type="button"
              onClick={handleApplyPromo}
              className="px-4 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer"
            >
              {t.checkout.apply}
            </button>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)]">
              <span>
                {t.cart.subtotal} ({cart.reduce((s, i) => s + i.quantity, 0)} {t.checkout.pairs})
              </span>
              <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                {formatPrice(cartSubtotal)}
              </span>
            </div>
            {discount > 0 && (
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                <span>
                  {t.checkout.discount} ({appliedPromo})
                </span>
                <span className="font-semibold tabular-nums">
                  - {formatPrice(discount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-[var(--text-secondary)]">
              <span>{t.cart.shipping}</span>
              <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                {shippingFee === 0 ? t.cart.free : formatPrice(shippingFee)}
              </span>
            </div>
            <div className="border-t border-[var(--border-color)] pt-3 flex items-center justify-between">
              <span className="font-display font-bold text-base text-[var(--text-primary)]">
                {t.cart.total}
              </span>
              <span className="font-display font-extrabold text-xl text-[var(--text-primary)] tabular-nums">
                {formatPrice(total)}
              </span>
            </div>
          </div>

          <motion.button
            type="button"
            disabled={
              countryOrdersDisabled ||
              belowMinimum ||
              !effectiveWithinZone ||
              submitting ||
              enabledPaymentMethods.length === 0 ||
              receiptUploadPct !== null
            }
            whileTap={
              countryOrdersDisabled || belowMinimum || !effectiveWithinZone || submitting
                ? undefined
                : { scale: 0.97 }
            }
            onClick={() => void executeOrderConfirmation()}
            className={`w-full py-4 px-6 rounded-full font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors shadow-lg cursor-pointer ${
              countryOrdersDisabled ||
              belowMinimum ||
              !effectiveWithinZone ||
              enabledPaymentMethods.length === 0
                ? 'bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-not-allowed shadow-none'
                : 'bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] shadow-black/15'
            }`}
          >
            {submitting ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-current/40 border-t-current animate-spin" />
                <span>{t.checkout.confirming}</span>
              </>
            ) : (
              <span>{t.checkout.placeOrder}</span>
            )}
          </motion.button>

          <a
            href={
              buildWhatsAppUrl(
                storeConfig,
                formatCartWhatsAppMessage({
                  isRtl,
                  brandName,
                  items: cart,
                  formatPrice,
                  subtotal: cartSubtotal,
                  discount,
                  promoCode: appliedPromo,
                  shippingFee,
                  total,
                  country: selectedCountry,
                  zone: selectedZone,
                  customerName: editingAddress ? draftFullName : fullName,
                  customerPhone: editingAddress ? draftPhone : phone,
                  address: {
                    street: (editingAddress ? draftLocation?.street : street) || street,
                    building: (editingAddress ? draftLocation?.building : building) || building,
                    apartment: (editingAddress ? draftLocation?.apartment : apartment) || apartment,
                    city: (editingAddress ? draftLocation?.city : city) || city,
                    country: (editingAddress ? draftLocation?.country : countryName) || countryName,
                    lat: editingAddress ? draftLocation?.lat ?? lat : lat,
                    lng: editingAddress ? draftLocation?.lng ?? lng : lng,
                  },
                })
              ) || '#'
            }
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-6 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.whatsapp.orderCheckout}</span>
          </a>
        </div>
      </div>
    </div>
  );
};
