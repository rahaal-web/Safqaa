import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';

const SITE = 'https://safqah.rahaal712.workers.dev/';

const KINDS = [
  ['none', '🚫', 'بدون'],
  ['product', '🛍️', 'منتج'],
  ['category', '🗂️', 'قسم'],
  ['offer', '🏷️', 'عرض'],
  ['page', '📱', 'صفحة'],
  ['url', '🔗', 'رابط'],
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

export const PushTargetPicker: React.FC<{ link: string; onChange: (v: string) => void }> = ({ link, onChange }) => {
  const { allProducts, categories, offers } = useStore();
  const [kind, setKind] = useState<Kind>('none');
  const [query, setQuery] = useState('');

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
  const field = 'w-full rounded-xl border border-gray-300 bg-white text-gray-900 p-3';

  return (
    <div className="space-y-2">
      <p className="text-sm font-bold">لما يدوس على الإشعار يفتح:</p>
      <div className="grid grid-cols-3 gap-2">
        {KINDS.map(([id, icon, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setKind(id);
              setQuery('');
              onChange('');
            }}
            className={`rounded-xl border-2 p-2 text-sm font-bold ${kind === id ? 'border-[#FEB401] bg-[#FEB401]/20' : 'border-gray-300'}`}
          >
            <span className="block text-xl">{icon}</span>
            {label}
          </button>
        ))}
      </div>

      {kind === 'url' && (
        <input className={field} dir="ltr" placeholder="https://..." value={link} onChange={(e) => onChange(e.target.value)} />
      )}

      {(kind === 'product' || kind === 'category' || kind === 'offer') && (
        <input className={field} placeholder="بحث..." value={query} onChange={(e) => setQuery(e.target.value)} />
      )}

      {kind !== 'none' && kind !== 'url' && (
        <div className="max-h-64 overflow-y-auto rounded-xl border border-gray-300">
          {found.length === 0 && <p className="p-3 text-sm">مفيش نتايج</p>}
          {found.map((i) => (
            <button
              key={i.url}
              type="button"
              onClick={() => onChange(i.url)}
              className={`flex w-full items-center gap-3 border-b border-gray-200 p-2 text-right ${link === i.url ? 'bg-[#FEB401]/25' : ''}`}
            >
              {i.image && <img src={i.image} alt="" loading="lazy" className="h-12 w-12 rounded-lg object-cover" />}
              <span className="flex-1 min-w-0">
                <span className="block truncate font-bold text-sm">{i.name}</span>
                {i.note && <span className="block truncate text-xs opacity-70">{i.note}</span>}
              </span>
              {link === i.url && <span>✅</span>}
            </button>
          ))}
        </div>
      )}

      {selected && <p className="text-sm">هيفتح: <b>{selected.name}</b></p>}
    </div>
  );
};
