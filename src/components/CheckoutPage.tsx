import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ImagePlus,
  Lock,
  MapPin,
  MessageCircle,
  Smartphone,
  Tag,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { DEFAULT_PAYMENT_METHODS } from '../data/storeDefaults';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { uploadReceiptImage } from '../services/firestoreService';
import { PromoValidationResult, validatePromoViaWorker } from '../services/workerApi';
import { Address, CountrySetting, MAX_ORDER_ITEMS, Order, PaymentMethodConfig } from '../types/store';
import { formatCartItemVariantParts } from '../utils/categoryFields';
import {
  getAllVillageZonesForGovernorate,
  isPointInPolygonRing,
  resolveZonePolygon,
} from '../utils/locations';
import {
  buildWhatsAppUrl,
  formatCartWhatsAppMessage,
  formatConfirmedOrderWhatsAppMessage,
} from '../utils/whatsapp';
import {
  haversineDistanceKm,
  LocationMapPicker,
  PickedLocationData,
  StaticOrderMapPreview,
} from './LocationMapPicker';
import { SneakerImage } from './SneakerImage';

interface CheckoutPageProps {
  quotaExceeded?: boolean;
}

type CheckoutFieldKey =
  | 'fullName'
  | 'phone'
  | 'location'
  | 'street'
  | 'building'
  | 'landmark'
  | 'paymentReceipt';

const EGYPT_PHONE_REGEX = /^(010|011|012|015)\d{8}$/;

function normalizeEgyptianPhoneInput(raw: string): string {
  const western = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  const cleaned = western.replace(/[\s\-()]/g, '');
  if (/^\+?20(1[0125]\d{8})$/.test(cleaned)) {
    return `0${cleaned.replace(/^\+?20/, '')}`;
  }
  if (/^0020(1[0125]\d{8})$/.test(cleaned)) {
    return `0${cleaned.slice(4)}`;
  }
  return cleaned;
}

function prefillEgyptianPhone(raw?: string | null): string {
  if (!raw) return '';
  const normalized = normalizeEgyptianPhoneInput(raw.trim());
  if (EGYPT_PHONE_REGEX.test(normalized)) {
    return normalized;
  }
  if (!normalized || normalized === '+20' || normalized === '20' || normalized === '0020') {
    return '';
  }
  return raw.trim();
}

function hasValidCoordinates(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    typeof lng === 'number' &&
    Number.isFinite(lng)
  );
}

function checkCoordinatesInZone(
  lat: number,
  lng: number,
  country: CountrySetting,
  place: string
): boolean {
  const poly = resolveZonePolygon(country, place);
  if (poly.length >= 3) {
    return isPointInPolygonRing(lat, lng, poly);
  }
  const dist = haversineDistanceKm(lat, lng, country.centerLat, country.centerLng);
  const radius =
    typeof country.deliveryRadiusKm === 'number' && Number.isFinite(country.deliveryRadiusKm)
      ? Math.max(0, country.deliveryRadiusKm)
      : 500;
  return dist <= radius;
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
      userProfile.addresses.find((a) => a.isDefault && hasValidCoordinates(a.lat, a.lng)) ||
      userProfile.addresses.find((a) => hasValidCoordinates(a.lat, a.lng)) ||
      userProfile.addresses.find((a) => a.isDefault) ||
      userProfile.addresses[0]
    );
  }, [userProfile?.addresses]);

  const hasAccountSavedLocation = Boolean(
    accountDefaultAddr && hasValidCoordinates(accountDefaultAddr.lat, accountDefaultAddr.lng)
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

  const lockedCountryName = isRtl ? selectedCountry.nameAr : selectedCountry.nameEn;
  const lockedCity = useMemo(() => {
    if (selectedZone && villageZonesForGov.includes(selectedZone)) {
      return selectedZone;
    }
    return villageZonesForGov[0] || selectedZone || lockedCountryName;
  }, [lockedCountryName, selectedZone, villageZonesForGov]);

  const [addressLabel, setAddressLabel] = useState(defaultAddr?.label || 'Home');
  const [selectedSavedAddrId, setSelectedSavedAddrId] = useState<string | null>(
    defaultAddr?.id || null
  );
  const [fullName, setFullName] = useState(
    defaultAddr?.fullName || userProfile?.displayName || user?.displayName || ''
  );
  const [phone, setPhone] = useState(
    prefillEgyptianPhone(defaultAddr?.phone || userProfile?.phone || user?.phoneNumber || '')
  );
  const [street, setStreet] = useState(defaultAddr?.street || '');
  const [building, setBuilding] = useState(defaultAddr?.building || '');
  const [apartment, setApartment] = useState(defaultAddr?.apartment || '');
  const [landmark, setLandmark] = useState(defaultAddr?.landmark || '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [lat, setLat] = useState<number | undefined>(
    hasValidCoordinates(defaultAddr?.lat, defaultAddr?.lng) ? defaultAddr?.lat : undefined
  );
  const [lng, setLng] = useState<number | undefined>(
    hasValidCoordinates(defaultAddr?.lat, defaultAddr?.lng) ? defaultAddr?.lng : undefined
  );
  const [withinZone, setWithinZone] = useState(hasAccountSavedLocation);

  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [modalPickedLocation, setModalPickedLocation] = useState<PickedLocationData | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Partial<Record<CheckoutFieldKey, string>>>({});
  const [locationShakeCount, setLocationShakeCount] = useState(0);

  const fullNameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const locationBoxRef = useRef<HTMLDivElement>(null);
  const streetRef = useRef<HTMLInputElement>(null);
  const buildingRef = useRef<HTMLInputElement>(null);
  const landmarkRef = useRef<HTMLInputElement>(null);
  const receiptSectionRef = useRef<HTMLDivElement>(null);

  const hasUserEditedRef = useRef(false);
  const syncedAddrIdRef = useRef<string | null>(defaultAddr?.id || null);
  const confirmedPinZoneKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hasValidCoordinates(lat, lng) || lat === undefined || lng === undefined) {
      setWithinZone(false);
      return;
    }
    const zoneKey = `${selectedCountry.code}::${lockedCity}`;
    if (confirmedPinZoneKeyRef.current === zoneKey) {
      return;
    }
    setWithinZone(checkCoordinatesInZone(lat, lng, selectedCountry, lockedCity));
  }, [lat, lng, lockedCity, selectedCountry]);

  const applyAddressFields = (addr: Address) => {
    confirmedPinZoneKeyRef.current = null;
    setSelectedSavedAddrId(addr.id);
    setAddressLabel(addr.label || 'Home');
    setFullName(addr.fullName || userProfile?.displayName || user?.displayName || '');
    setPhone(
      prefillEgyptianPhone(addr.phone || userProfile?.phone || user?.phoneNumber || '')
    );
    setStreet(addr.street || '');
    setBuilding(addr.building || '');
    setApartment(addr.apartment || '');
    setLandmark(addr.landmark || '');
    setPostalCode(addr.postalCode || '');
    if (hasValidCoordinates(addr.lat, addr.lng)) {
      setLat(addr.lat);
      setLng(addr.lng);
      setWithinZone(
        checkCoordinatesInZone(addr.lat!, addr.lng!, selectedCountry, addr.city || lockedCity)
      );
    } else {
      setLat(undefined);
      setLng(undefined);
      setWithinZone(false);
    }
    setFieldErrors({});
  };

  useEffect(() => {
    if (!accountDefaultAddr) return;
    if (hasUserEditedRef.current) return;
    if (syncedAddrIdRef.current === accountDefaultAddr.id) return;
    syncedAddrIdRef.current = accountDefaultAddr.id;
    applyAddressFields(accountDefaultAddr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountDefaultAddr]);

  const handleSelectSavedAddress = (addr: Address) => {
    hasUserEditedRef.current = true;
    syncedAddrIdRef.current = addr.id;
    applyAddressFields(addr);
    if (addr.countryCode && activeCountries.some((c) => c.code === addr.countryCode)) {
      void selectRegion(addr.countryCode, addr.city || '');
    }
  };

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
  const [validatedPromo, setValidatedPromo] = useState<PromoValidationResult | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const cartSignature = useMemo(
    () => cart.map((c) => `${c.productId}:${c.quantity}`).sort().join('|'),
    [cart]
  );

  useEffect(() => {
    setValidatedPromo((prev) => {
      if (!prev) return null;
      return null;
    });
    setAppliedPromo('');
  }, [cartSignature]);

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

  const discount =
    validatedPromo?.valid && validatedPromo.code === appliedPromo
      ? Math.max(0, Number(validatedPromo.discountAmount || 0))
      : 0;
  const afterDiscount = Math.max(0, cartSubtotal - discount);
  const shippingFee =
    afterDiscount >= effectiveFreeShippingThreshold ? 0 : effectiveShippingFee;
  const total = Math.max(1, afterDiscount + shippingFee);

  const countryOrdersDisabled = !selectedCountry.active || !selectedCountry.allowOrders;
  const belowMinimum = effectiveMinOrderAmount > 0 && cartSubtotal < effectiveMinOrderAmount;
  const exceedsMaxItems = cart.length > MAX_ORDER_ITEMS;
  const maxItemsMsg = isRtl
    ? `الحد الأقصى ${MAX_ORDER_ITEMS} منتجات مختلفة لكل طلب. يرجى العودة للسلة وإزالة ${cart.length - MAX_ORDER_ITEMS} منتج.`
    : `Maximum ${MAX_ORDER_ITEMS} distinct items per order. Please return to your cart and remove ${cart.length - MAX_ORDER_ITEMS} item(s).`;

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      setValidatedPromo(null);
      return;
    }
    if (promoLoading) return;
    setPromoLoading(true);
    try {
      const result = await validatePromoViaWorker(
        code,
        cart.map((c) => ({ productId: c.productId, quantity: c.quantity }))
      );
      if (!result.valid) {
        setAppliedPromo('');
        setValidatedPromo(null);
        showToast(
          (isRtl ? result.messageAr : result.messageEn) ||
            (isRtl ? 'كود الخصم غير صحيح أو منتهي.' : 'Invalid or expired promo code.'),
          'error'
        );
        return;
      }
      setAppliedPromo(result.code);
      setValidatedPromo(result);
      showToast(
        (isRtl ? result.messageAr : result.messageEn) ||
          (isRtl
            ? `تم تطبيق كود ${result.code} (خصم ${formatPrice(result.discountAmount)})`
            : `Promo ${result.code} applied (-${formatPrice(result.discountAmount)})!`),
        'success'
      );
    } catch (err) {
      setAppliedPromo('');
      setValidatedPromo(null);
      const msg =
        err instanceof Error
          ? err.message
          : isRtl
          ? 'تعذّر التحقق من كود الخصم حالياً.'
          : 'Could not validate promo code.';
      showToast(msg, 'error');
    } finally {
      setPromoLoading(false);
    }
  };

  const clearFieldError = (key: CheckoutFieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const openMapModal = () => {
    setModalPickedLocation(null);
    setMapModalOpen(true);
  };

  const handleConfirmMapModal = () => {
    if (!modalPickedLocation || !hasValidCoordinates(modalPickedLocation.lat, modalPickedLocation.lng)) {
      showToast(
        isRtl
          ? 'يرجى تحديد موقعك على الخريطة أو عبر GPS أولاً.'
          : 'Please pin your location on the map or via GPS first.',
        'error'
      );
      return;
    }
    if (!modalPickedLocation.withinZone) {
      showToast(t.checkout.outsideZoneWarning, 'error');
      return;
    }

    hasUserEditedRef.current = true;
    confirmedPinZoneKeyRef.current = `${selectedCountry.code}::${lockedCity}`;
    setLat(Number(modalPickedLocation.lat.toFixed(6)));
    setLng(Number(modalPickedLocation.lng.toFixed(6)));
    setWithinZone(true);

    if (!street.trim() && modalPickedLocation.street.trim()) {
      setStreet(modalPickedLocation.street.trim());
      clearFieldError('street');
    }
    if (!postalCode.trim() && modalPickedLocation.postalCode.trim()) {
      setPostalCode(modalPickedLocation.postalCode.trim());
    }
    clearFieldError('location');
    setErrorMsg(null);
    setMapModalOpen(false);
  };

  const handleUploadReceiptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptUploadPct(0);
    try {
      const url = await uploadReceiptImage(file, (pct) => setReceiptUploadPct(pct));
      setPaymentReceiptUrl(url);
      clearFieldError('paymentReceipt');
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

  const locationSelected = hasValidCoordinates(lat, lng);
  const effectiveWithinZone = locationSelected ? withinZone : true;

  const validateCheckoutForm = ({ requireReceipt }: { requireReceipt: boolean }): boolean => {
    setErrorMsg(null);

    if (exceedsMaxItems) {
      setErrorMsg(maxItemsMsg);
      showToast(maxItemsMsg, 'error');
      return false;
    }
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

    const nextErrors: Partial<Record<CheckoutFieldKey, string>> = {};
    const normalizedPhone = normalizeEgyptianPhoneInput(phone);

    if (!fullName.trim()) {
      nextErrors.fullName = isRtl ? 'يرجى إدخال الاسم الكامل.' : 'Please enter your full name.';
    }

    if (!normalizedPhone) {
      nextErrors.phone = isRtl ? 'يرجى إدخال رقم الهاتف.' : 'Please enter your phone number.';
    } else if (!EGYPT_PHONE_REGEX.test(normalizedPhone)) {
      nextErrors.phone = isRtl
        ? 'يجب أن يكون رقم الهاتف مصرياً مكوناً من 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.'
        : 'Phone number must be 11 Egyptian digits starting with 010, 011, 012, or 015.';
    }

    if (!hasValidCoordinates(lat, lng)) {
      nextErrors.location = isRtl
        ? 'يرجى تحديد موقعك على الخريطة (مطلوب).'
        : 'Please pin your location on the map (required).';
    } else if (!withinZone) {
      nextErrors.location = t.checkout.outsideZoneWarning;
    }

    if (!street.trim()) {
      nextErrors.street = isRtl ? 'يرجى إدخال اسم الشارع.' : 'Please enter the street name.';
    }

    if (!building.trim()) {
      nextErrors.building = isRtl ? 'يرجى إدخال رقم المبنى.' : 'Please enter the building number.';
    }

    if (!landmark.trim()) {
      nextErrors.landmark = isRtl
        ? 'يرجى إدخال أقرب علامة مميزة.'
        : 'Please enter the nearest landmark.';
    }

    if (requireReceipt && activePaymentMethod.requiresReceipt && !paymentReceiptUrl) {
      nextErrors.paymentReceipt = isRtl
        ? 'يرجى رفع صورة إيصال التحويل لتأكيد الطلب.'
        : 'Please upload a payment receipt image to confirm your order.';
    }

    setFieldErrors(nextErrors);

    if (nextErrors.location) {
      setLocationShakeCount((c) => c + 1);
    }

    const orderedKeys: CheckoutFieldKey[] = [
      'fullName',
      'phone',
      'location',
      'street',
      'building',
      'landmark',
      'paymentReceipt',
    ];
    const firstInvalidKey = orderedKeys.find((k) => Boolean(nextErrors[k]));

    if (firstInvalidKey) {
      const refMap: Record<CheckoutFieldKey, React.RefObject<HTMLElement | null>> = {
        fullName: fullNameRef,
        phone: phoneRef,
        location: locationBoxRef,
        street: streetRef,
        building: buildingRef,
        landmark: landmarkRef,
        paymentReceipt: receiptSectionRef,
      };
      const targetEl = refMap[firstInvalidKey]?.current;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (targetEl instanceof HTMLInputElement) {
          targetEl.focus({ preventScroll: true });
        }
      }
      return false;
    }

    return true;
  };

  const normalizedPhoneForOrder = normalizeEgyptianPhoneInput(phone);

  const executeOrderConfirmation = async (): Promise<boolean> => {
    if (submitting) return false;
    if (!validateCheckoutForm({ requireReceipt: true })) return false;

    const activeName = fullName.trim();
    const activePhone = normalizedPhoneForOrder;
    const activeStreet = street.trim();
    const activeBuilding = building.trim();
    const activeApartment = apartment.trim();
    const activeLandmark = landmark.trim();
    const activeCity = lockedCity.trim();
    const activePostalCode = postalCode.trim();
    const activeCountry = lockedCountryName.trim();
    const activeLat = Number(lat!.toFixed(6));
    const activeLng = Number(lng!.toFixed(6));

    const methodLabel = isRtl ? activePaymentMethod.nameAr : activePaymentMethod.nameEn;
    const paymentSummary = paymentReference.trim()
      ? `${methodLabel} (${paymentReference.trim()})`
      : methodLabel;

    setSubmitting(true);
    try {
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

      // حفظ العنوان والموقع على حساب العميل بعد أول طلب ناجح (أو إذا كان العنوان الأساسي غير مكتمل)
      if (userProfile) {
        const needsAccountAddressSave =
          !accountDefaultAddr ||
          !hasValidCoordinates(accountDefaultAddr.lat, accountDefaultAddr.lng) ||
          !accountDefaultAddr.building?.trim() ||
          !accountDefaultAddr.landmark?.trim() ||
          !EGYPT_PHONE_REGEX.test(normalizeEgyptianPhoneInput(accountDefaultAddr.phone || ''));

        if (needsAccountAddressSave) {
          try {
            const completePrimaryAddr: Address = {
              id: accountDefaultAddr?.id || `addr-${Date.now()}`,
              label: accountDefaultAddr?.label || addressLabel || 'Home',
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
            const existingOthers = (userProfile.addresses || [])
              .filter((a) => a.id !== completePrimaryAddr.id)
              .map((a) => ({ ...a, isDefault: false }));
            const nextAddresses = [completePrimaryAddr, ...existingOthers].slice(0, 10);

            await saveProfileChanges({
              phone: activePhone,
              countryCode: selectedCountry.code,
              countryName: selectedCountry.nameAr || selectedCountry.nameEn,
              selectedZone: activeCity || selectedZone,
              addresses: nextAddresses,
            });
          } catch (saveErr) {
            console.warn('Could not persist address to profile after order:', saveErr);
          }
        }
      }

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

  const whatsappCheckoutUrl =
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
        zone: lockedCity,
        customerName: fullName.trim(),
        customerPhone: normalizedPhoneForOrder || phone.trim(),
        address: {
          street: street.trim(),
          building: building.trim(),
          apartment: apartment.trim(),
          landmark: landmark.trim(),
          city: lockedCity,
          country: lockedCountryName,
          lat,
          lng,
        },
      })
    ) || '#';

  const handleWhatsAppOrderClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (submitting || receiptUploadPct !== null) {
      e.preventDefault();
      return;
    }
    if (!validateCheckoutForm({ requireReceipt: false })) {
      e.preventDefault();
    }
  };

  const inputBaseClass =
    'w-full px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 transition-colors';
  const inputNormalBorder =
    'border-[var(--border-color)] focus:ring-[var(--brand-primary)]';
  const inputErrorBorder =
    'border-red-500 ring-2 ring-red-500/20 focus:ring-red-500/40';
  const inputLockedClass =
    'w-full px-4 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-sm font-medium text-[var(--text-secondary)] opacity-85 cursor-not-allowed select-none';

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
              value={
                selectedZone && villageZonesForGov.includes(selectedZone)
                  ? selectedZone
                  : villageZonesForGov[0]
              }
              onChange={(e) => {
                void selectRegion(selectedCountry.code, e.target.value);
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

          {(errorMsg || exceedsMaxItems || countryOrdersDisabled || belowMinimum || !effectiveWithinZone) && (
            <div className="bg-red-50 border border-red-200 text-red-700 dark:bg-red-500/15 dark:border-red-500/25 dark:text-red-300 text-xs sm:text-sm font-medium rounded-2xl px-4 py-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {errorMsg ||
                  (exceedsMaxItems
                    ? maxItemsMsg
                    : countryOrdersDisabled
                    ? t.checkout.countryDisabled
                    : belowMinimum
                    ? `${t.checkout.minOrderWarning} ${formatPrice(effectiveMinOrderAmount)}`
                    : t.checkout.outsideZoneWarning)}
              </span>
            </div>
          )}

          {/* Section 1: Delivery Address & Mandatory Map Location */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>{t.checkout.shippingAddress}</span>
              </h2>
            </div>

            <div className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs space-y-4">
              {/* Saved Address Quick-Fill Chips */}
              {userProfile?.addresses && userProfile.addresses.length > 0 && (
                <div className="flex flex-wrap gap-2 pb-1">
                  {userProfile.addresses.map((addr) => {
                    const isSelected = selectedSavedAddrId === addr.id;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => handleSelectSavedAddress(addr)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-elevated)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                        <span>
                          {t.checkout.useAddr} {addr.label || 'Primary'}
                          {addr.street ? `: ${addr.street}` : addr.city ? `: ${addr.city}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Address Type */}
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
                        onClick={() => {
                          hasUserEditedRef.current = true;
                          setAddressLabel(preset);
                        }}
                        className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                          addressLabel === preset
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

              {/* Full Name & Phone Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-primary)]">
                    {t.checkout.fullName} <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={fullNameRef}
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setFullName(e.target.value);
                      if (e.target.value.trim()) clearFieldError('fullName');
                    }}
                    placeholder={t.checkout.fullName}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    className={`${inputBaseClass} ${
                      fieldErrors.fullName ? inputErrorBorder : inputNormalBorder
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-primary)]">
                    {t.checkout.phone} <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={phoneRef}
                    type="tel"
                    inputMode="numeric"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      const val = e.target.value;
                      setPhone(val);
                      if (EGYPT_PHONE_REGEX.test(normalizeEgyptianPhoneInput(val))) {
                        clearFieldError('phone');
                      }
                    }}
                    placeholder="01012345678"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    className={`${inputBaseClass} ${
                      fieldErrors.phone ? inputErrorBorder : inputNormalBorder
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              {/* Mandatory Map Location Button / Selected Green Card */}
              <div ref={locationBoxRef} className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--text-primary)]">
                  {isRtl ? 'الموقع على الخريطة' : 'Location on Map'}{' '}
                  <span className="text-red-500">*</span>
                </label>

                {locationSelected && typeof lat === 'number' && typeof lng === 'number' ? (
                  <div
                    className={`rounded-2xl p-3.5 border space-y-3 transition-colors ${
                      !withinZone || fieldErrors.location
                        ? 'bg-red-50 dark:bg-red-500/15 border-red-500'
                        : 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${
                          !withinZone || fieldErrors.location
                            ? 'text-red-700 dark:text-red-300'
                            : 'text-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {!withinZone ? (
                          <>
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>
                              {isRtl ? 'الموقع خارج نطاق التوصيل' : 'Location Outside Zone'}
                            </span>
                          </>
                        ) : (
                          <span>{isRtl ? 'تم تحديد الموقع ✓' : 'Location Selected ✓'}</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={openMapModal}
                        className="px-3.5 py-1.5 rounded-full bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                        <span>{isRtl ? 'تغيير' : 'Change'}</span>
                      </button>
                    </div>

                    <StaticOrderMapPreview
                      lat={lat}
                      lng={lng}
                      city={lockedCity || lockedCountryName}
                      quotaExceeded={quotaExceeded}
                      heightClassName="h-32 sm:h-36"
                    />
                  </div>
                ) : (
                  <motion.button
                    key={`map-btn-${locationShakeCount}`}
                    type="button"
                    onClick={openMapModal}
                    animate={
                      locationShakeCount > 0
                        ? { x: [0, -8, 8, -6, 6, -3, 3, 0] }
                        : { x: 0 }
                    }
                    transition={{ duration: 0.4 }}
                    className={`w-full py-3.5 px-5 rounded-2xl font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 cursor-pointer transition-colors ${
                      fieldErrors.location
                        ? 'bg-red-50 dark:bg-red-500/15 border-2 border-red-500 text-red-700 dark:text-red-300'
                        : 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] shadow-xs'
                    }`}
                  >
                    <MapPin className="w-5 h-5 shrink-0" />
                    <span>
                      {isRtl
                        ? 'حدد موقعك على الخريطة (مطلوب)'
                        : 'Pin Your Location on Map (Required)'}
                    </span>
                  </motion.button>
                )}

                {fieldErrors.location && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {fieldErrors.location}
                  </p>
                )}
              </div>

              {/* Detailed Address Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Street Name (Required) */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-primary)]">
                    {t.checkout.street} <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={streetRef}
                    type="text"
                    value={street}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setStreet(e.target.value);
                      if (e.target.value.trim()) clearFieldError('street');
                    }}
                    placeholder={t.checkout.street}
                    aria-invalid={Boolean(fieldErrors.street)}
                    className={`${inputBaseClass} ${
                      fieldErrors.street ? inputErrorBorder : inputNormalBorder
                    }`}
                  />
                  {fieldErrors.street && (
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                      {fieldErrors.street}
                    </p>
                  )}
                </div>

                {/* Building No. (Required) */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-primary)]">
                    {t.checkout.building} <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={buildingRef}
                    type="text"
                    value={building}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setBuilding(e.target.value);
                      if (e.target.value.trim()) clearFieldError('building');
                    }}
                    placeholder={t.checkout.building}
                    aria-invalid={Boolean(fieldErrors.building)}
                    className={`${inputBaseClass} ${
                      fieldErrors.building ? inputErrorBorder : inputNormalBorder
                    }`}
                  />
                  {fieldErrors.building && (
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                      {fieldErrors.building}
                    </p>
                  )}
                </div>

                {/* Apartment / Floor (Optional) */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    {t.checkout.apartment}
                  </label>
                  <input
                    type="text"
                    value={apartment}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setApartment(e.target.value);
                    }}
                    placeholder={t.checkout.apartment}
                    className={`${inputBaseClass} ${inputNormalBorder}`}
                  />
                </div>

                {/* Nearest Landmark (Required) */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-primary)]">
                    {t.checkout.landmark} <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={landmarkRef}
                    type="text"
                    value={landmark}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setLandmark(e.target.value);
                      if (e.target.value.trim()) clearFieldError('landmark');
                    }}
                    placeholder={t.checkout.landmark}
                    aria-invalid={Boolean(fieldErrors.landmark)}
                    className={`${inputBaseClass} ${
                      fieldErrors.landmark ? inputErrorBorder : inputNormalBorder
                    }`}
                  />
                  {fieldErrors.landmark && (
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                      {fieldErrors.landmark}
                    </p>
                  )}
                </div>

                {/* Governorate (Auto-filled & Locked) */}
                <div className="space-y-1">
                  <label className="flex items-center gap-1 text-xs font-bold text-[var(--text-primary)]">
                    <span>
                      {t.checkout.country} <span className="text-red-500">*</span>
                    </span>
                    <Lock className="w-3 h-3 text-[var(--text-muted)]" />
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    aria-readonly="true"
                    value={lockedCountryName}
                    className={inputLockedClass}
                  />
                </div>

                {/* City / Village (Auto-filled & Locked) */}
                <div className="space-y-1">
                  <label className="flex items-center gap-1 text-xs font-bold text-[var(--text-primary)]">
                    <span>
                      {t.checkout.city} <span className="text-red-500">*</span>
                    </span>
                    <Lock className="w-3 h-3 text-[var(--text-muted)]" />
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    aria-readonly="true"
                    value={lockedCity}
                    className={inputLockedClass}
                  />
                </div>

                {/* Postal Code (Optional) */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    {t.checkout.postalCode}
                  </label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setPostalCode(e.target.value);
                    }}
                    placeholder={t.checkout.postalCode}
                    className={`${inputBaseClass} ${inputNormalBorder}`}
                  />
                </div>
              </div>
            </div>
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
                      onClick={() => {
                        setSelectedMethodId(method.id);
                        clearFieldError('paymentReceipt');
                      }}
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
                            onChange={() => {
                              setSelectedMethodId(method.id);
                              clearFieldError('paymentReceipt');
                            }}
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
                            <div ref={receiptSectionRef} className="space-y-3">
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
                                    {isRtl ? 'صورة إيصال التحويل' : 'Transfer Receipt Image'}{' '}
                                    <span className="text-red-500">*</span>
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
                                  <label
                                    className={`w-full p-4 rounded-2xl border-2 border-dashed bg-[var(--bg-secondary)] flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors ${
                                      fieldErrors.paymentReceipt
                                        ? 'border-red-500 bg-red-50/50 dark:bg-red-500/10'
                                        : 'border-[var(--border-strong)] hover:border-[var(--brand-primary)]'
                                    }`}
                                  >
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

                                {fieldErrors.paymentReceipt && (
                                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                                    {fieldErrors.paymentReceipt}
                                  </p>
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
              onClick={() => void handleApplyPromo()}
              disabled={promoLoading}
              className="px-4 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] disabled:opacity-60 text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer"
            >
              {promoLoading ? (isRtl ? 'جارٍ...' : '...') : t.checkout.apply}
            </button>
          </div>
          {appliedPromo && validatedPromo?.valid && (
            <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <span>
                {isRtl
                  ? `تم تطبيق الكود ${appliedPromo} عبر السيرفر`
                  : `Code ${appliedPromo} verified by server`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAppliedPromo('');
                  setValidatedPromo(null);
                  setPromoInput('');
                }}
                className="underline cursor-pointer"
              >
                {isRtl ? 'إزالة' : 'Remove'}
              </button>
            </div>
          )}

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
              exceedsMaxItems ||
              countryOrdersDisabled ||
              belowMinimum ||
              submitting ||
              enabledPaymentMethods.length === 0 ||
              receiptUploadPct !== null
            }
            whileTap={
              exceedsMaxItems || countryOrdersDisabled || belowMinimum || submitting ? undefined : { scale: 0.97 }
            }
            onClick={() => void executeOrderConfirmation()}
            className={`w-full py-4 px-6 rounded-full font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors shadow-lg cursor-pointer ${
              exceedsMaxItems ||
              countryOrdersDisabled ||
              belowMinimum ||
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
            href={whatsappCheckoutUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWhatsAppOrderClick}
            className="w-full py-3 px-6 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.whatsapp.orderCheckout}</span>
          </a>
        </div>
      </div>

      {/* Interactive Map Picker Modal */}
      {mapModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={isRtl ? 'تحديد الموقع على الخريطة' : 'Pin Your Location on Map'}
        >
          <div className="w-full max-w-2xl bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl shadow-2xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-[var(--border-color)] flex items-center justify-between gap-3 bg-[var(--bg-elevated)]">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-5 h-5 text-[var(--brand-primary)] shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-base text-[var(--text-primary)] truncate">
                    {isRtl ? 'حدد موقعك على الخريطة' : 'Pin Your Location on Map'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {lockedCountryName} · {lockedCity}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                aria-label={isRtl ? 'إغلاق' : 'Close'}
                className="w-9 h-9 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <LocationMapPicker
                key={`checkout-modal-map-${selectedCountry.code}-${lockedCity}`}
                country={selectedCountry}
                initialLat={lat}
                initialLng={lng}
                initialStreet={street}
                initialCity={lockedCity}
                initialBuilding={building}
                initialApartment={apartment}
                initialLandmark={landmark}
                initialPostalCode={postalCode}
                onChange={setModalPickedLocation}
                quotaExceeded={quotaExceeded}
                hideAddressFields
                hideZoneChips
              />

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-color)]">
                <button
                  type="button"
                  onClick={() => setMapModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-xs sm:text-sm font-bold text-[var(--text-primary)] cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={!modalPickedLocation || !modalPickedLocation.withinZone}
                  onClick={handleConfirmMapModal}
                  className="px-6 py-2.5 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-on-primary)] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isRtl ? 'تأكيد الموقع' : 'Confirm Location'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

