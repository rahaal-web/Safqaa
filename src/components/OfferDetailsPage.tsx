import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Copy,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BannerMedia } from './BannerMedia';
import { ProductCard } from './ProductCard';
import { SneakerImage } from './SneakerImage';

interface OfferDetailsPageProps {
  offerId?: string;
}

export const OfferDetailsPage: React.FC<OfferDetailsPageProps> = ({ offerId: propOfferId }) => {
  const {
    offers,
    products,
    selectedOfferId,
    goBack,
    navigate,
    getCategoryLabel,
    productMatchesCategory,
    formatPrice,
    showToast,
    t,
    isRtl,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const effectiveOfferId = propOfferId ?? selectedOfferId;
  const offer = offers.find((o) => o.id === effectiveOfferId) || offers[0];

  if (!offer) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="font-display font-bold text-xl text-[var(--text-primary)]">
          {isRtl ? 'العرض غير متوفر' : 'Offer not found'}
        </p>
        <button
          type="button"
          onClick={goBack}
          className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer"
        >
          {t.offer.back}
        </button>
      </div>
    );
  }

  const linkedIds = Array.from(
    new Set([
      ...(offer.productIds || []),
      ...(offer.productId ? [offer.productId] : []),
    ])
  );
  const linkedProducts = products.filter(
    (p) =>
      p.active &&
      (linkedIds.includes(p.id) ||
        (offer.offerType !== 'standalone' &&
          linkedIds.length === 0 &&
          offer.category !== 'All' &&
          productMatchesCategory(p, offer.category)))
  );

  const handleCopyCode = async () => {
    if (!offer.code) return;
    try {
      await navigator.clipboard.writeText(offer.code);
      showToast(t.offer.codeCopied, 'success');
    } catch {
      showToast(`${offer.code}`, 'info');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.offer.back}</span>
        </button>
        <span
          className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
            offer.active
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
              : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-color)]'
          }`}
        >
          {offer.active ? t.offer.activeBadge : t.offer.inactiveBadge}
        </span>
      </div>

      {/* Hero Banner Card */}
      <section className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {offer.discountPercent > 0
                ? `${offer.discountPercent}% ${t.home.off}`
                : offer.specialPrice
                ? `${t.offer.specialPrice}: ${formatPrice(offer.specialPrice)}`
                : t.offer.standaloneTitle}
            </span>
          </div>

          <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[var(--text-primary)] tracking-tight">
            {offer.title}
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            {offer.subtitle}
          </p>

          {(offer.startDate || offer.endDate) && (
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Calendar className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>
                {t.offer.validPeriod}: {offer.startDate || '—'} → {offer.endDate || '—'}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {offer.code && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-5 py-3 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] hover:border-[var(--brand-primary)] text-sm font-bold text-[var(--text-primary)] inline-flex items-center gap-2.5 cursor-pointer"
              >
                <Tag className="w-4 h-4 text-[var(--brand-primary)]" />
                <span className="font-mono">{offer.code}</span>
                <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('collections', { category: offer.category || 'All' })}
              className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--brand-primary)] text-[var(--btn-ink-text)] hover:text-[var(--brand-on-primary)] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>
                {t.offer.shopCategory} ({getCategoryLabel(offer.category)})
              </span>
              <ArrowIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="aspect-[4/3] w-full bg-[var(--bg-elevated)] border border-[var(--border-color)] rounded-3xl overflow-hidden flex items-center justify-center p-4 shadow-sm">
          {offer.bannerImage ? (
            <BannerMedia
              src={offer.bannerImage}
              alt={offer.title}
              className="w-full h-full object-contain"
            />
          ) : (
            <SneakerImage
              src={linkedProducts[0]?.images[0] || ''}
              alt={offer.title}
              fallbackLabel={offer.title}
              className="w-full h-full object-contain"
            />
          )}
        </div>
      </section>

      {/* Linked Products Section */}
      {linkedProducts.length > 0 && (
        <section className="space-y-5">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)]">
            {t.offer.linkedProducts}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {linkedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
