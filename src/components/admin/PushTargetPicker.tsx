import React, { useEffect, useState } from 'react';
import { BellOff, FolderOpen, Link2, Search, ShoppingBag, Smartphone, Tag, Check } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const SITE = 'https://safqah.rahaal712.workers.dev/';

const KINDS = [
  ['none', 'بدون', BellOff],
  ['product', 'منتج', ShoppingBag],
  ['category', 'قسم', FolderOpen],
  ['offer', 'عرض', Tag],
  ['page', 'صفحة', Smartphone],
  ['url', 'رابط', Link2],
] as const;
type Kind = (typeof KINDS)[number][0];

const PAGES = [
  ['home', 'الرئيسية'],
  ['collections', 'كل الأقسام'],
  ['cart', 'السلة'],
  ['wishlist', 'المفضلة'],
  ['orders', 'طلباتي'],
];

type Item = { url: string; name: string; image?: string; note?: string };

function detectKindFromLink(link: string): Kind {
  const trimmed = link.trim();
  if (!trimmed) return 'none';
  if (trimmed.startsWith(`${SITE}?p=product&`)) return 'product';
  if (trimmed.startsWith(`${SITE}?p=collections&`)) return 'category';
  if (trimmed.startsWith(`${SITE}?p=offer&`)) return 'offer';
  if (PAGES.some(([page]) => trimmed === `${SITE}?p=${page}`)) return 'page';
  return 'url';
}

export const PushTargetPicker: React.FC<{ link: string; onChange: (v: string) => void }> = ({
  link,
  onChange,
}) => {
  const { allProducts, categories, offers } = useStore();
  const [kind, setKind] = useState<Kind>(() => detectKindFromLink(link));
  const [query, setQuery] = useState('');

  useEffect(() => {
    const detected = detectKindFromLink(link);
    if (link.trim() && detected !== kind) {
      setKind(detected);
    } else if (!link.trim() && kind !== 'none' && kind !== 'url' && kind !== 'product' && kind !== 'category' && kind !== 'offer' && kind !== 'page') {
      setKind('none');
    }
    // Only resync when external link value changes to non-empty or is explicitly cleared to match draft resets
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);

  const items: Item[] =
    kind === 'product'
      ? allProducts
          .filter((p) => p.status !== 'draft')
          .map((p: any) => ({
            url: `${SITE}?p=product&id=${encodeURIComponent(p.id)}`,
            name: p.name,
            image: p.image || p.images?.[0],
            note: `${p.price} ج.م`,
          }))
      : kind === 'category'
        ? categories.map((c) => ({
            url: `${SITE}?p=collections&cat=${encodeURIComponent(c.id)}`,
            name: c.nameAr || c.nameEn,
            image: c.iconUrl || c.bannerImage,
          }))
        : kind === 'offer'
          ? offers
              .filter((o) => o.active)
              .map((o) => ({
                url: `${SITE}?p=offer&offer=${encodeURIComponent(o.id)}`,
                name: o.title,
                image: o.bannerImage,
                note: o.subtitle,
              }))
          : kind === 'page'
            ? PAGES.map(([page, name]) => ({ url: `${SITE}?p=${page}`, name }))
            : [];

  const found = items.filter((i) => i.name?.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = items.find((i) => i.url === link);
  const field =
    'w-full rounded-2xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)]';

  return (
    <div className="space-y-2.5">
      <p className="text-sm font-bold text-[var(--text-primary)]">لما يدوس على الإشعار يفتح:</p>
      <div className="grid grid-cols-3 gap-2">
        {KINDS.map(([id, label, Icon]) => {
          const active = kind === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setKind(id);
                setQuery('');
                if (id === 'none' || id !== kind) {
                  onChange('');
                }
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--text-primary)]'
                  : 'border-[var(--border-color)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  active ? 'text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {kind === 'url' && (
        <input
          className={field}
          dir="ltr"
          placeholder="https://..."
          value={link}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {(kind === 'product' || kind === 'category' || kind === 'offer') && (
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className={`${field} pr-10`}
            placeholder="ابحث..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {kind !== 'none' && kind !== 'url' && (
        <div className="max-h-56 overflow-y-auto rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] divide-y divide-[var(--border-color)]">
          {found.length === 0 && (
            <p className="p-3 text-sm text-[var(--text-muted)] text-center">مفيش نتايج</p>
          )}
          {found.map((i) => {
            const isSelected = link === i.url;
            return (
              <button
                key={i.url}
                type="button"
                onClick={() => onChange(i.url)}
                className={`flex w-full items-center gap-3 p-2.5 text-right transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--brand-primary-soft)]'
                    : 'hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {i.image && (
                  <img
                    src={i.image}
                    alt=""
                    loading="lazy"
                    className="h-11 w-11 rounded-xl object-cover shrink-0 border border-[var(--border-color)]"
                  />
                )}
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-bold text-sm text-[var(--text-primary)]">
                    {i.name}
                  </span>
                  {i.note && (
                    <span className="block truncate text-xs text-[var(--text-muted)]">
                      {i.note}
                    </span>
                  )}
                </span>
                {isSelected && (
                  <span className="w-6 h-6 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-color)] rounded-xl px-3 py-2 truncate">
          هيفتح: <b className="text-[var(--text-primary)]">{selected.name}</b>
        </p>
      )}
    </div>
  );
};
