import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  MapPin,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, PaymentMethod } from '../types/store';

export const CheckoutPage: React.FC = () => {
  const {
    user,
    userProfile,
    cart,
    cartSubtotal,
    offers,
    storeConfig,
    placeOrder,
    saveProfileChanges,
    navigate,
    showToast,
    t,
    isRtl,
  } = useStore();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const defaultAddr =
    userProfile?.addresses?.find((a) => a.isDefault) ||
    userProfile?.addresses?.[0];

  const [editingAddress, setEditingAddress] = useState(!defaultAddr);
  const [fullName, setFullName] = useState(
    defaultAddr?.fullName || userProfile?.displayName || user?.displayName || ''
  );
  const [phone, setPhone] = useState(defaultAddr?.phone || '');
  const [street, setStreet] = useState(defaultAddr?.street || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [country, setCountry] = useState(defaultAddr?.country || 'United States');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    userProfile?.preferredPayment || 'card'
  );
  const [cardLast4, setCardLast4] = useState('4242');
  const [cardBrand, setCardBrand] = useState('Visa');
  const [paypalEmail, setPaypalEmail] = useState(user?.email || '');

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (confirmedOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl p-8 border border-neutral-100 shadow-[0_12px_36px_rgba(0,0,0,0.06)] text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-2xl text-[#111114]">
              {t.checkout.confirmedTitle} · {confirmedOrder.orderNumber}
            </h1>
            <p className="text-sm text-neutral-500 mt-1">
              {t.checkout.preparingTo} {confirmedOrder.shippingAddress.street},{' '}
              {confirmedOrder.shippingAddress.city}
            </p>
          </div>

          <div className="bg-[#F5F5F7] rounded-2xl p-4 text-start text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-neutral-500">{t.checkout.payment}</span>
              <span className="font-semibold text-[#111114]">
                {confirmedOrder.paymentSummary}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{t.checkout.items}</span>
              <span className="font-semibold text-[#111114] tabular-nums">
                {confirmedOrder.items.reduce((s, i) => s + i.quantity, 0)} {t.checkout.pairs}
              </span>
            </div>
            <div className="flex justify-between border-t border-neutral-200 pt-2">
              <span className="font-bold text-[#111114]">{t.checkout.totalPaid}</span>
              <span className="font-extrabold text-[#DF1B33] tabular-nums">
                $ {confirmedOrder.total}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('orders')}
              className="flex-1 py-3 px-6 rounded-full bg-[#111114] text-white text-sm font-semibold hover:bg-neutral-800 cursor-pointer"
            >
              {t.checkout.trackOrder}
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex-1 py-3 px-6 rounded-full border border-neutral-200 text-[#111114] text-sm font-semibold hover:bg-[#F5F5F7] cursor-pointer"
            >
              {t.checkout.continueShopping}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl text-[#111114]">
          {t.checkout.signInRequired}
        </h1>
        <p className="text-sm text-neutral-500">
          {t.checkout.signInDesc}
        </p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer"
        >
          {t.nav.signInRegister}
        </button>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl text-[#111114]">
          {t.cart.emptyTitle}
        </h1>
        <button
          type="button"
          onClick={() => navigate('collections')}
          className="px-6 py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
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
    afterDiscount >= storeConfig.freeShippingThreshold ? 0 : storeConfig.shippingFee;
  const total = Math.max(1, afterDiscount + shippingFee);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      return;
    }
    const found = offers.find((o) => o.active && o.code?.toUpperCase() === code);
    if (!found) {
      showToast(isRtl ? 'كود الخصم غير صحيح أو منتهي.' : 'Invalid or expired promo code.', 'error');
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

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim() || !phone.trim() || !street.trim() || !city.trim() || !postalCode.trim()) {
      setEditingAddress(true);
      setErrorMsg(
        isRtl ? 'يرجى استكمال جميع حقول عنوان التوصيل.' : 'Please complete all shipping address fields.'
      );
      return;
    }

    let paymentSummary = t.checkout.cod;
    if (paymentMethod === 'card') {
      const cleanLast4 = cardLast4.replace(/\D/g, '').slice(-4) || '4242';
      paymentSummary = `${cardBrand} •••• ${cleanLast4}`;
    } else if (paymentMethod === 'paypal') {
      paymentSummary = `PayPal (${paypalEmail || user.email})`;
    }

    setSubmitting(true);
    try {
      if (userProfile && (!userProfile.addresses || userProfile.addresses.length === 0)) {
        await saveProfileChanges({
          addresses: [
            {
              id: `addr-${Date.now()}`,
              label: 'Primary',
              fullName: fullName.trim(),
              phone: phone.trim(),
              street: street.trim(),
              city: city.trim(),
              postalCode: postalCode.trim(),
              country: country.trim() || 'United States',
              isDefault: true,
            },
          ],
        });
      }

      const order = await placeOrder({
        shippingAddress: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          street: street.trim(),
          city: city.trim(),
          postalCode: postalCode.trim(),
          country: country.trim() || 'United States',
        },
        paymentMethod,
        paymentSummary,
        promoCode: appliedPromo,
      });

      setConfirmedOrder(order);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to place order.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handlePlaceOrder}
      className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      <div className="lg:col-span-7 space-y-6">
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
          {t.checkout.title}
        </h1>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-[#DF1B33] text-sm font-medium rounded-2xl px-4 py-3">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Shipping Address */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-[#111114] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#111114]" />
              <span>{t.checkout.shippingAddress}</span>
            </h2>
            {!editingAddress && (
              <button
                type="button"
                onClick={() => setEditingAddress(true)}
                className="text-xs font-semibold text-[#DF1B33] hover:underline cursor-pointer"
              >
                {t.checkout.change}
              </button>
            )}
          </div>

          {!editingAddress ? (
            <div className="bg-white rounded-2xl p-4 border border-neutral-200/80 shadow-xs space-y-1">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-sm text-[#111114]">{fullName}</p>
                <span className="text-xs text-neutral-500">{phone}</span>
              </div>
              <p className="text-xs text-neutral-500">
                {street}, {city}, {postalCode}, {country}
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-5 border border-neutral-200 space-y-3.5">
              {userProfile?.addresses && userProfile.addresses.length > 0 && (
                <div className="flex flex-wrap gap-2 pb-1">
                  {userProfile.addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setFullName(addr.fullName);
                        setPhone(addr.phone);
                        setStreet(addr.street);
                        setCity(addr.city);
                        setPostalCode(addr.postalCode);
                        setCountry(addr.country);
                        setEditingAddress(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#F5F5F7] text-xs font-semibold text-[#111114] hover:bg-neutral-200 cursor-pointer"
                    >
                      {t.checkout.useAddr} {addr.label}: {addr.street}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.checkout.fullName}
                  className="px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.checkout.phone}
                  className="px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
              </div>
              <input
                type="text"
                required
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder={t.checkout.street}
                className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t.checkout.city}
                  className="px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder={t.checkout.postalCode}
                  className="px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder={t.checkout.country}
                  className="px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
                />
              </div>
              {street && city && (
                <button
                  type="button"
                  onClick={() => setEditingAddress(false)}
                  className="text-xs font-semibold text-[#111114] underline cursor-pointer"
                >
                  {t.checkout.doneEditing}
                </button>
              )}
            </div>
          )}
        </section>

        {/* Section 2: Payment Method */}
        <section className="space-y-3">
          <h2 className="font-display font-bold text-base text-[#111114] flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#111114]" />
            <span>{t.checkout.paymentMethod}</span>
          </h2>

          <div className="space-y-3">
            {/* Credit / Debit Card */}
            <div
              onClick={() => setPaymentMethod('card')}
              className={`rounded-2xl p-4 border transition-all cursor-pointer ${
                paymentMethod === 'card'
                  ? 'border-[#DF1B33] bg-white shadow-xs'
                  : 'border-neutral-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'card'}
                    onChange={() => setPaymentMethod('card')}
                    className="accent-[#DF1B33] w-4 h-4"
                  />
                  <span className="font-semibold text-sm text-[#111114]">
                    {t.checkout.creditCard}
                  </span>
                </label>
                <span className="text-xs font-bold tracking-wider text-neutral-500">
                  VISA · MC
                </span>
              </div>

              {paymentMethod === 'card' && (
                <div className="mt-3 pt-3 border-t border-neutral-100 grid grid-cols-2 gap-3">
                  <select
                    value={cardBrand}
                    onChange={(e) => setCardBrand(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs font-semibold text-[#111114]"
                  >
                    <option value="Visa">Visa</option>
                    <option value="Mastercard">Mastercard</option>
                  </select>
                  <input
                    type="text"
                    maxLength={4}
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                    placeholder="4242"
                    className="px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs font-mono tabular-nums"
                  />
                </div>
              )}
            </div>

            {/* PayPal */}
            <div
              onClick={() => setPaymentMethod('paypal')}
              className={`rounded-2xl p-4 border transition-all cursor-pointer ${
                paymentMethod === 'paypal'
                  ? 'border-[#DF1B33] bg-white shadow-xs'
                  : 'border-neutral-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'paypal'}
                    onChange={() => setPaymentMethod('paypal')}
                    className="accent-[#DF1B33] w-4 h-4"
                  />
                  <span className="font-semibold text-sm text-[#111114]">
                    {t.checkout.paypal}
                  </span>
                </label>
                <span className="text-xs font-bold text-[#003087]">PayPal</span>
              </div>

              {paymentMethod === 'paypal' && (
                <div className="mt-3 pt-3 border-t border-neutral-100">
                  <input
                    type="email"
                    value={paypalEmail}
                    onChange={(e) => setPaypalEmail(e.target.value)}
                    placeholder="PayPal account email"
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                  />
                </div>
              )}
            </div>

            {/* Cash on Delivery */}
            <div
              onClick={() => setPaymentMethod('cod')}
              className={`rounded-2xl p-4 border transition-all cursor-pointer ${
                paymentMethod === 'cod'
                  ? 'border-[#DF1B33] bg-white shadow-xs'
                  : 'border-neutral-200 bg-white'
              }`}
            >
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="accent-[#DF1B33] w-4 h-4"
                />
                <span className="font-semibold text-sm text-[#111114]">
                  {t.checkout.cod}
                </span>
              </label>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Order Summary & Promo Code */}
      <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-neutral-100 shadow-[0_8px_30px_rgba(0,0,0,0.05)] space-y-5">
        <h2 className="font-display font-bold text-lg text-[#111114]">
          {t.cart.orderSummary}
        </h2>

        {/* Promo Code */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Tag
              className={`w-3.5 h-3.5 text-neutral-400 absolute top-1/2 -translate-y-1/2 ${
                isRtl ? 'right-3.5' : 'left-3.5'
              }`}
            />
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder={t.checkout.promoPlaceholder}
              className={`w-full py-2.5 rounded-full bg-[#F5F5F7] text-xs font-medium uppercase focus:outline-none focus:ring-2 focus:ring-[#DF1B33] ${
                isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'
              }`}
            />
          </div>
          <button
            type="button"
            onClick={handleApplyPromo}
            className="px-4 py-2.5 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer"
          >
            {t.checkout.apply}
          </button>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between text-neutral-600">
            <span>
              {t.cart.subtotal} ({cart.reduce((s, i) => s + i.quantity, 0)} {t.checkout.pairs})
            </span>
            <span className="font-semibold text-[#111114] tabular-nums">
              $ {cartSubtotal}
            </span>
          </div>
          {discount > 0 && (
            <div className="flex items-center justify-between text-emerald-700">
              <span>
                {t.checkout.discount} ({appliedPromo})
              </span>
              <span className="font-semibold tabular-nums">- $ {discount}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-neutral-600">
            <span>{t.cart.shipping}</span>
            <span className="font-semibold text-[#111114] tabular-nums">
              {shippingFee === 0 ? t.cart.free : `$ ${shippingFee}`}
            </span>
          </div>
          <div className="border-t border-neutral-100 pt-3 flex items-center justify-between">
            <span className="font-display font-bold text-base text-[#111114]">
              {t.cart.total}
            </span>
            <span className="font-display font-extrabold text-xl text-[#DF1B33] tabular-nums">
              $ {total}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 px-6 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer disabled:opacity-60"
        >
          <span>{submitting ? t.checkout.confirming : t.checkout.placeOrder}</span>
          <ArrowIcon className="w-4 h-4" />
        </button>
      </div>
    </form>
  );
};
