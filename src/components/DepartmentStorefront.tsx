import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Apple,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Coffee,
  Cpu,
  Flame,
  Heart,
  Layers,
  Minus,
  Package,
  Plus,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Timer,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';
import { Category, Product, ProductColor } from '../types/store';
import { getDesignOptionsForType } from '../utils/categoryDesigns';
import { renderCategoryIcon } from '../utils/categoryIcons';
import { DepartmentBackgroundLayer } from './DepartmentBackgroundLayer';
import { ProductCard } from './ProductCard';
import { QuickAddButton } from './QuickAddButton';
import { SneakerCarouselShowcase } from './SneakerCarouselShowcase';
import { SneakerImage } from './SneakerImage';

interface DepartmentStorefrontProps {
  category: Category;
  isPreview?: boolean;
  hideExitBar?: boolean;
}

const AISLE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Fresh Food': Apple,
  Beverages: Coffee,
  Pantry: Package,
  Snacks: Flame,
};

export const DepartmentStorefront: React.FC<DepartmentStorefrontProps> = ({
  category,
  isPreview = false,
  hideExitBar = false,
}) => {
  const {
    products,
    offers,
    cart,
    wishlistIds,
    toggleWishlist,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    selectedSubcategory,
    setSelectedSubcategory,
    selectDepartment,
    productMatchesCategory,
    formatPrice,
    navigate,
    t,
    isRtl,
  } = useStore();

  const accent = category.accentColor || '#DF1B33';
  const designVariant = category.designVariant || 'layout_1';
  const productType = category.productType || 'general';
  const resolvedIconUrl = useResolvedAssetUrl(category.iconUrl);

  const [localSubcat, setLocalSubcat] = useState<string>('All');
  const [sizeFilter, setSizeFilter] = useState<string>('All');
  const [selectedCardOptions, setSelectedCardOptions] = useState<Record<string, string>>({});
  const [selectedCardColors, setSelectedCardColors] = useState<Record<string, number>>({});
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareDrawer, setShowCompareDrawer] = useState(false);

  const activeSub = isPreview ? localSubcat : selectedSubcategory || 'All';
  const setActiveSub = (val: string) => {
    if (isPreview) {
      setLocalSubcat(val);
    } else {
      setSelectedSubcategory(val);
    }
  };

  useEffect(() => {
    setSizeFilter('All');
    setLocalSubcat('All');
  }, [category.id, designVariant]);

  const activeProducts = useMemo(
    () =>
      products
        .filter((p) => p.active && p.status !== 'draft')
        .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)),
    [products]
  );

  const departmentProducts = useMemo(
    () => activeProducts.filter((p) => productMatchesCategory(p, category.id)),
    [activeProducts, category.id, productMatchesCategory]
  );

  const filteredProducts = useMemo(() => {
    return departmentProducts.filter((p) => {
      const matchSub =
        activeSub === 'All' ||
        p.subcategory === activeSub ||
        p.category === activeSub;
      const matchSize =
        sizeFilter === 'All' || (p.sizes || []).includes(sizeFilter);
      return matchSub && matchSize;
    });
  }, [activeSub, departmentProducts, sizeFilter]);

  // Seed default comparison devices for Electronics layout_2 matrix
  useEffect(() => {
    if (productType === 'electronics' && departmentProducts.length >= 2) {
      setCompareIds((prev) => {
        const valid = prev.filter((id) => departmentProducts.some((p) => p.id === id));
        if (valid.length >= 2) return valid;
        return departmentProducts.slice(0, Math.min(3, departmentProducts.length)).map((p) => p.id);
      });
    } else {
      setCompareIds([]);
      setShowCompareDrawer(false);
    }
  }, [category.id, departmentProducts, productType]);

  const departmentOffers = useMemo(
    () =>
      offers.filter(
        (o) =>
          o.active &&
          (o.category === category.id ||
            o.category === category.nameEn ||
            o.category === 'All' ||
            departmentProducts.some((p) => p.id === o.productId))
      ),
    [category.id, category.nameEn, departmentProducts, offers]
  );

  const availableSizes = useMemo(() => {
    const all = new Set<string>();
    departmentProducts.forEach((p) => (p.sizes || []).forEach((s) => all.add(s)));
    return Array.from(all).slice(0, 8);
  }, [departmentProducts]);

  const designPreset = useMemo(
    () =>
      getDesignOptionsForType(productType).find((d) => d.id === designVariant) ||
      getDesignOptionsForType(productType)[0],
    [designVariant, productType]
  );

  const openProduct = (productId: string, originId = `dept-${category.id}`) => {
    if (isPreview) return;
    navigate('product', { productId, layoutOrigin: originId });
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const getProductCartState = (product: Product) => {
    const matches = cart.filter((c) => c.productId === product.id);
    const qty = matches.reduce((sum, item) => sum + item.quantity, 0);
    return { qty, firstItem: matches[0] };
  };

  const getPickedColor = (product: Product): ProductColor => {
    const idx = selectedCardColors[product.id] ?? 0;
    return product.colors?.[idx] || product.colors?.[0] || { name: 'Default', hex: '#111114' };
  };

  const getPickedSize = (product: Product): string => {
    return (
      selectedCardOptions[product.id] ||
      (product.sizes?.includes('10') ? '10' : product.sizes?.[0] || 'Standard')
    );
  };

  const subcats = category.subcategories || [];
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const deptName = isRtl ? category.nameAr : category.nameEn;
  const deptDesc = isRtl ? category.descriptionAr : category.descriptionEn;

  const renderCategoryLogo = (sizeClass = 'w-5 h-5', color = accent) => {
    if (resolvedIconUrl) {
      return <img src={resolvedIconUrl} alt={category.nameEn} className={`${sizeClass} object-contain`} />;
    }
    return renderCategoryIcon(category.iconName, sizeClass, { color });
  };

  const renderSubcategoryBar = (pillBg = '#FFFFFF') => {
    if (subcats.length === 0) return null;
    return (
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveSub('All')}
          style={{
            backgroundColor: activeSub === 'All' ? accent : pillBg,
            color: activeSub === 'All' ? '#FFFFFF' : '#111114',
          }}
          className="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer border border-neutral-200/70 shadow-2xs"
        >
          {t.collections.allSubcategories} ({departmentProducts.length})
        </button>

        {subcats.map((sub) => {
          const isSubActive = activeSub === sub;
          const SubIcon = AISLE_ICONS[sub];
          const subCount = departmentProducts.filter(
            (p) => p.subcategory === sub || p.category === sub
          ).length;
          return (
            <button
              key={sub}
              type="button"
              onClick={() => setActiveSub(sub)}
              style={{
                backgroundColor: isSubActive ? accent : pillBg,
                color: isSubActive ? '#FFFFFF' : '#374151',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer hover:opacity-90 border border-neutral-200/70 shadow-2xs"
            >
              {SubIcon && <SubIcon className="w-3.5 h-3.5" />}
              <span>{t.categories[sub] || sub}</span>
              <span className="opacity-70 tabular-nums">({subCount})</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderEmptyState = () => (
    <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center space-y-3">
      <div
        className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
        style={{ backgroundColor: `${accent}18` }}
      >
        {renderCategoryLogo('w-6 h-6', accent)}
      </div>
      <h3 className="font-display font-bold text-lg text-[#111114]">
        {isRtl ? `لا توجد منتجات مطابقة في ${deptName} حالياً` : `No matching items in ${deptName}`}
      </h3>
      <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">
        {activeSub !== 'All' || sizeFilter !== 'All'
          ? isRtl
            ? 'جرّب إلغاء الفلاتر لعرض جميع منتجات القسم.'
            : 'Clear the active filters to view every product in this department.'
          : isRtl
          ? 'يمكن للأدمن إضافة منتجات لهذا القسم من لوحة التحكم.'
          : 'Administrators can add products to this department from Admin Studio.'}
      </p>
      {(activeSub !== 'All' || sizeFilter !== 'All') && (
        <button
          type="button"
          onClick={() => {
            setActiveSub('All');
            setSizeFilter('All');
          }}
          style={{ backgroundColor: accent }}
          className="px-5 py-2.5 rounded-full text-white text-xs font-bold cursor-pointer"
        >
          {isRtl ? 'عرض كل منتجات القسم' : 'Show All Department Items'}
        </button>
      )}
    </div>
  );

  // =========================================================================
  // 1. SUPERMARKET LAYOUTS (Compact Grid / Aisle Shelves / Express List)
  // =========================================================================
  const renderSupermarket = () => {
    const dailyDealOffers = departmentOffers.slice(0, 3);

    const DealsStrip = () =>
      dailyDealOffers.length > 0 ? (
        <div
          style={{
            background: `linear-gradient(135deg, ${accent}14 0%, ${accent}06 100%)`,
            borderColor: `${accent}26`,
          }}
          className="rounded-3xl border p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                style={{ backgroundColor: accent }}
                className="w-7 h-7 rounded-xl text-white flex items-center justify-center"
              >
                <Flame className="w-4 h-4" />
              </span>
              <div>
                <h2 className="font-display font-extrabold text-sm sm:text-base text-[#111114]">
                  {isRtl ? 'عروض السوبر ماركت اليومية' : 'Today’s Fresh Market Deals'}
                </h2>
                <p className="text-[11px] text-neutral-500">
                  {isRtl ? 'خصومات فورية وتوصيل مبرد سريع' : 'Daily grocery savings & express cold delivery'}
                </p>
              </div>
            </div>
            <span
              style={{ color: accent }}
              className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-white shadow-2xs"
            >
              {dailyDealOffers.length} {isRtl ? 'عروض' : 'Deals'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {dailyDealOffers.map((offer) => (
              <button
                key={offer.id}
                type="button"
                onClick={() => !isPreview && navigate('offer', { offerId: offer.id })}
                className="bg-white rounded-2xl p-3 border border-neutral-100 hover:border-neutral-300 flex items-center gap-3 text-start cursor-pointer transition-all"
              >
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F5F5F7] shrink-0">
                  <SneakerImage src={offer.bannerImage || ''} alt={offer.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {offer.discountPercent > 0 && (
                      <span
                        style={{ backgroundColor: accent }}
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                      >
                        -{offer.discountPercent}%
                      </span>
                    )}
                    {offer.code && (
                      <span className="text-[10px] font-mono font-bold text-neutral-600 bg-neutral-100 px-1.5 py-0.5 rounded">
                        {offer.code}
                      </span>
                    )}
                  </div>
                  <p className="font-display font-bold text-xs text-[#111114] truncate mt-1">{offer.title}</p>
                  <p className="text-[11px] text-neutral-500 truncate">{offer.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null;

    return (
      <div className="space-y-5">
        {/* Market Header Banner */}
        <div
          style={{
            background: `linear-gradient(120deg, ${accent} 0%, #0F5132 100%)`,
          }}
          className="rounded-3xl p-5 sm:p-7 text-white relative overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-8 space-y-2.5 z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                {renderCategoryLogo('w-4 h-4', '#FFFFFF')}
                <span>{isRtl ? 'توصيل سريع طازج خلال 45 دقيقة' : 'Express Fresh Market Delivery'}</span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight">
                {deptName}
              </h1>
              <p className="text-xs sm:text-sm text-white/85 max-w-xl">{deptDesc}</p>
            </div>
            {category.bannerImage && (
              <div className="md:col-span-4 aspect-[16/10] rounded-2xl overflow-hidden bg-white/10 ring-1 ring-white/25">
                <SneakerImage src={category.bannerImage} alt={deptName} className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>

        {/* Subcategory Aisle Filter Icons */}
        {renderSubcategoryBar('#EEF7F0')}

        {/* Daily Deals Strip */}
        <DealsStrip />

        {filteredProducts.length === 0 ? (
          renderEmptyState()
        ) : designVariant === 'layout_2' ? (
          /* SUPERMARKET LAYOUT 2: Horizontal Aisle Shelves grouped by subcategory */
          <div className="space-y-7">
            {(activeSub === 'All' ? (subcats.length > 0 ? subcats : ['All']) : [activeSub]).map((aisle) => {
              const aisleItems =
                aisle === 'All'
                  ? filteredProducts
                  : filteredProducts.filter((p) => p.subcategory === aisle || p.category === aisle);
              if (aisleItems.length === 0) return null;
              const AisleIcon = AISLE_ICONS[aisle] || Package;

              return (
                <section key={aisle} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 bg-white/90 backdrop-blur-xs px-3 py-1.5 rounded-2xl border border-neutral-100/80 shadow-2xs">
                      <span
                        style={{ backgroundColor: `${accent}18`, color: accent }}
                        className="w-7 h-7 rounded-xl flex items-center justify-center"
                      >
                        <AisleIcon className="w-4 h-4" />
                      </span>
                      <h3 className="font-display font-extrabold text-base sm:text-lg text-[#111114]">
                        {aisle === 'All' ? deptName : t.categories[aisle] || aisle}
                      </h3>
                      <span className="text-xs text-neutral-400 tabular-nums">({aisleItems.length})</span>
                    </div>
                  </div>

                  <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar snap-x">
                    {aisleItems.map((product) => {
                      const packInfo = product.attributes?.weight || product.attributes?.volume || product.sizes?.[0];
                      return (
                        <div
                          key={product.id}
                          onClick={() => openProduct(product.id, `market-aisle-${aisle}`)}
                          className="w-44 sm:w-52 shrink-0 snap-start bg-white rounded-2xl border border-neutral-100 p-3 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2.5"
                        >
                          <div className="relative aspect-square rounded-xl bg-[#F6FAF7] overflow-hidden">
                            <SneakerImage src={product.images[0] || ''} alt={product.name} className="w-full h-full object-cover" />
                            {packInfo && (
                              <span className="absolute bottom-1.5 start-1.5 px-2 py-0.5 rounded-md bg-white/95 text-[10px] font-bold text-[#111114] shadow-2xs">
                                {packInfo}
                              </span>
                            )}
                          </div>
                          <div>
                            <h4 className="font-display font-bold text-xs sm:text-sm text-[#111114] line-clamp-1">
                              {product.name}
                            </h4>
                            <p className="text-[11px] text-neutral-500 line-clamp-1">{product.subtitle}</p>
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <span className="font-display font-extrabold text-sm text-[#111114] tabular-nums">
                              {formatPrice(product.price)}
                            </span>
                            <QuickAddButton
                              product={product}
                              size={getPickedSize(product)}
                              color={getPickedColor(product)}
                              variant="dark"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : designVariant === 'layout_3' ? (
          /* SUPERMARKET LAYOUT 3: Express Fresh List Rows with Inline +/- Quantity Stepper */
          <div className="bg-white rounded-3xl border border-neutral-100 divide-y divide-neutral-100 overflow-hidden shadow-2xs">
            {filteredProducts.map((product) => {
              const { qty, firstItem } = getProductCartState(product);
              const weightLabel =
                product.attributes?.weight || product.attributes?.volume || product.sizes?.[0];
              const expiryLabel = product.attributes?.expiryDate;

              return (
                <div
                  key={product.id}
                  onClick={() => openProduct(product.id, 'market-express-list')}
                  className="p-3.5 sm:p-4 flex items-center justify-between gap-3 sm:gap-4 hover:bg-[#FAFAFB] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#F6FAF7] overflow-hidden shrink-0 border border-neutral-100">
                      <SneakerImage src={product.images[0] || ''} alt={product.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {weightLabel && (
                          <span
                            style={{ backgroundColor: `${accent}14`, color: accent }}
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                          >
                            {weightLabel}
                          </span>
                        )}
                        {expiryLabel && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-semibold">
                            <Timer className="w-2.5 h-2.5" />
                            {expiryLabel}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-sm sm:text-base text-[#111114] truncate">
                        {product.name}
                      </h3>
                      <p className="text-xs text-neutral-500 truncate">{product.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <div className="text-end">
                      <p className="font-display font-extrabold text-sm sm:text-base text-[#111114] tabular-nums">
                        {formatPrice(product.price)}
                      </p>
                      {product.compareAtPrice && product.compareAtPrice > product.price && (
                        <p className="text-[11px] text-neutral-400 line-through tabular-nums">
                          {formatPrice(product.compareAtPrice)}
                        </p>
                      )}
                    </div>

                    {qty > 0 && firstItem ? (
                      <div
                        style={{ borderColor: accent }}
                        className="inline-flex items-center gap-1.5 rounded-full border-2 bg-white px-1.5 py-1"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            firstItem.quantity <= 1
                              ? void removeFromCart(firstItem.id)
                              : void updateCartQuantity(firstItem.id, -1)
                          }
                          aria-label="Decrease quantity"
                          className="w-7 h-7 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-[#111114] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-extrabold text-[#111114] min-w-[18px] text-center tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => void updateCartQuantity(firstItem.id, 1)}
                          aria-label="Increase quantity"
                          style={{ backgroundColor: accent }}
                          className="w-7 h-7 rounded-full text-white flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void addToCart(product, getPickedSize(product), getPickedColor(product), 1)
                        }
                        style={{ backgroundColor: accent }}
                        className="px-4 py-2 rounded-full text-white text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isRtl ? 'أضف' : 'Add'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* SUPERMARKET LAYOUT 1: Compact Tight Multi-Column Quick-Shop Grid */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {filteredProducts.map((product) => {
              const weightLabel =
                product.attributes?.weight || product.attributes?.volume || product.sizes?.[0];
              const discountPct =
                product.compareAtPrice && product.compareAtPrice > product.price
                  ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
                  : 0;

              return (
                <article
                  key={product.id}
                  onClick={() => openProduct(product.id, 'market-grid')}
                  className="bg-white rounded-2xl border border-neutral-100 p-2.5 sm:p-3 flex flex-col justify-between gap-2 hover:border-neutral-300 hover:shadow-md transition-all cursor-pointer"
                >
                  <div>
                    <div className="relative aspect-square rounded-xl bg-[#F6FAF7] overflow-hidden mb-2">
                      {discountPct > 0 && (
                        <span
                          style={{ backgroundColor: accent }}
                          className="absolute top-1.5 start-1.5 z-10 px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                        >
                          -{discountPct}%
                        </span>
                      )}
                      {weightLabel && (
                        <span className="absolute bottom-1.5 start-1.5 z-10 px-1.5 py-0.5 rounded bg-white/95 text-[10px] font-bold text-neutral-700 shadow-2xs">
                          {weightLabel}
                        </span>
                      )}
                      <SneakerImage
                        src={product.images[0] || ''}
                        alt={product.name}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <h3 className="font-display font-bold text-xs sm:text-sm text-[#111114] line-clamp-2 leading-snug">
                      {product.name}
                    </h3>
                    <p className="text-[10px] text-neutral-500 mt-0.5 truncate">{product.brand || product.subcategory}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-100">
                    <div>
                      <span className="font-display font-extrabold text-sm text-[#111114] tabular-nums block">
                        {formatPrice(product.price)}
                      </span>
                      {product.compareAtPrice && product.compareAtPrice > product.price && (
                        <span className="text-[10px] text-neutral-400 line-through tabular-nums">
                          {formatPrice(product.compareAtPrice)}
                        </span>
                      )}
                    </div>
                    <QuickAddButton
                      product={product}
                      size={getPickedSize(product)}
                      color={getPickedColor(product)}
                      variant="dark"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // 2. CLOTHING / FASHION LAYOUTS (Lookbook / Runway Split / Boutique Rack)
  // =========================================================================
  const renderClothing = () => {
    const FashionSizeFilterBar = () =>
      availableSizes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 bg-[#FAF7FB] border border-neutral-200/70 rounded-2xl px-4 py-2.5">
          <span className="text-xs font-bold text-neutral-500 me-1">
            {isRtl ? 'المقاس:' : 'Size:'}
          </span>
          <button
            type="button"
            onClick={() => setSizeFilter('All')}
            style={{
              backgroundColor: sizeFilter === 'All' ? accent : '#FFFFFF',
              color: sizeFilter === 'All' ? '#FFFFFF' : '#111114',
            }}
            className="px-3 py-1 rounded-lg text-xs font-bold border border-neutral-200 cursor-pointer"
          >
            {t.categories.All}
          </button>
          {availableSizes.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSizeFilter(sz)}
              style={{
                backgroundColor: sizeFilter === sz ? accent : '#FFFFFF',
                color: sizeFilter === sz ? '#FFFFFF' : '#111114',
                borderColor: sizeFilter === sz ? accent : '#E5E7EB',
              }}
              className="px-3 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer"
            >
              {sz}
            </button>
          ))}
        </div>
      ) : null;

    const PortraitFashionCard: React.FC<{ product: Product; showColorBar?: boolean }> = ({
      product,
      showColorBar = false,
    }) => {
      const isWishlisted = wishlistIds.includes(product.id);
      const pickedColor = getPickedColor(product);
      return (
        <article
          onClick={() => openProduct(product.id, 'fashion-lookbook')}
          className="group cursor-pointer flex flex-col justify-between space-y-2.5"
        >
          <div className="relative aspect-[3/4] rounded-[26px] overflow-hidden bg-[#F5F2F8] border border-neutral-100">
            {product.brand && (
              <span className="absolute top-3 start-3 z-10 px-2.5 py-1 rounded-full bg-white/90 text-[10px] font-extrabold tracking-wide text-[#111114] uppercase">
                {product.brand}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void toggleWishlist(product.id);
              }}
              aria-label="Wishlist"
              className="absolute top-3 end-3 z-10 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center shadow-2xs cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'text-[#DF1B33] fill-[#DF1B33]' : 'text-neutral-700'}`} />
            </button>

            <SneakerImage
              src={product.images[0] || ''}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />

            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {(product.sizes || []).slice(0, 4).map((sz) => (
                  <span
                    key={sz}
                    className="px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-bold backdrop-blur-xs"
                  >
                    {sz}
                  </span>
                ))}
              </div>
              <QuickAddButton
                product={product}
                size={getPickedSize(product)}
                color={pickedColor}
                variant="card"
              />
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-xs rounded-2xl p-2.5 border border-neutral-100/90 shadow-2xs space-y-1">
            {showColorBar && product.colors && product.colors.length > 0 && (
              <div className="flex items-center gap-1.5 pb-0.5" onClick={(e) => e.stopPropagation()}>
                {product.colors.map((c, idx) => (
                  <button
                    key={`${c.name}-${idx}`}
                    type="button"
                    onClick={() =>
                      setSelectedCardColors((prev) => ({ ...prev, [product.id]: idx }))
                    }
                    style={{ backgroundColor: c.hex }}
                    aria-label={c.name}
                    className={`w-3.5 h-3.5 rounded-full cursor-pointer ${
                      (selectedCardColors[product.id] ?? 0) === idx
                        ? 'ring-2 ring-offset-1 ring-[#111114]'
                        : 'opacity-80'
                    }`}
                  />
                ))}
              </div>
            )}
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display font-bold text-sm sm:text-base text-[#111114] leading-snug line-clamp-1">
                {product.name}
              </h3>
              <span className="font-display font-extrabold text-sm text-[#111114] tabular-nums shrink-0">
                {formatPrice(product.price)}
              </span>
            </div>
            <p className="text-[11px] text-neutral-500 line-clamp-1">
              {product.attributes?.material || product.subtitle}
            </p>
          </div>
        </article>
      );
    };

    return (
      <div className="space-y-6">
        {/* Editorial Magazine Header */}
        <div
          style={{
            background: `linear-gradient(135deg, #1E1328 0%, ${accent} 100%)`,
          }}
          className="rounded-[32px] p-6 sm:p-9 text-white overflow-hidden relative"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 space-y-3">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-white/80">
                <Sparkles className="w-3.5 h-3.5" />
                {isRtl ? 'إصدار مجلة الأزياء الموسمية' : 'Safqa Editorial Fashion Issue'}
              </span>
              <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight leading-none">
                {deptName}
              </h1>
              <p className="text-xs sm:text-base text-white/85 max-w-lg">{deptDesc}</p>
            </div>
            {category.bannerImage && (
              <div className="md:col-span-5 aspect-[4/3] rounded-3xl overflow-hidden bg-white/10 ring-1 ring-white/25">
                <SneakerImage src={category.bannerImage} alt={deptName} className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>

        {/* Audience Filter Bar (Men / Women / Kids / Activewear) + Sizes */}
        <div className="space-y-3">
          {renderSubcategoryBar('#F5F2F8')}
          <FashionSizeFilterBar />
        </div>

        {filteredProducts.length === 0 ? (
          renderEmptyState()
        ) : designVariant === 'layout_2' ? (
          /* CLOTHING LAYOUT 2: Asymmetric Runway Split Editorial + Lookbook Grid */
          <div className="space-y-7">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {filteredProducts[0] && (
                <div
                  onClick={() => openProduct(filteredProducts[0].id, 'fashion-runway-lead')}
                  className="lg:col-span-7 relative rounded-[30px] overflow-hidden bg-[#18141E] text-white min-h-[340px] cursor-pointer group"
                >
                  <SneakerImage
                    src={filteredProducts[0].images[0] || ''}
                    alt={filteredProducts[0].name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent p-6 flex flex-col justify-end">
                    <span
                      style={{ backgroundColor: accent }}
                      className="self-start px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-2"
                    >
                      {isRtl ? 'إطلالة المنصة الرئيسية' : 'Runway Lead Look'}
                    </span>
                    <h3 className="font-display font-extrabold text-2xl sm:text-3xl">
                      {filteredProducts[0].name}
                    </h3>
                    <div className="flex items-center justify-between gap-3 mt-2">
                      <p className="text-xs sm:text-sm text-white/80 line-clamp-1">
                        {filteredProducts[0].attributes?.material || filteredProducts[0].subtitle}
                      </p>
                      <span className="font-display font-extrabold text-lg tabular-nums">
                        {formatPrice(filteredProducts[0].price)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="lg:col-span-5 grid grid-cols-2 lg:grid-cols-1 gap-4">
                {filteredProducts.slice(1, 3).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => openProduct(item.id, 'fashion-runway-side')}
                    className="bg-[#FAF7FB] rounded-3xl border border-neutral-200/70 p-4 flex items-center gap-4 cursor-pointer hover:border-neutral-400 transition-colors"
                  >
                    <div className="w-24 aspect-[3/4] rounded-2xl overflow-hidden bg-white shrink-0">
                      <SneakerImage src={item.images[0] || ''} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        {t.categories[item.subcategory || ''] || item.subcategory || item.brand}
                      </span>
                      <h4 className="font-display font-bold text-sm sm:text-base text-[#111114] line-clamp-2">
                        {item.name}
                      </h4>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-display font-extrabold text-sm text-[#111114] tabular-nums">
                          {formatPrice(item.price)}
                        </span>
                        <QuickAddButton
                          product={item}
                          size={getPickedSize(item)}
                          color={getPickedColor(item)}
                          variant="dark"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {filteredProducts.length > 3 && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredProducts.slice(3).map((product) => (
                  <PortraitFashionCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        ) : designVariant === 'layout_3' ? (
          /* CLOTHING LAYOUT 3: Minimal Boutique Rack with Fabric & Color Swatches */
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-7">
            {filteredProducts.map((product) => (
              <PortraitFashionCard key={product.id} product={product} showColorBar />
            ))}
          </div>
        ) : (
          /* CLOTHING LAYOUT 1: Tall Portrait Editorial Lookbook Grid */
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {filteredProducts.map((product) => (
              <PortraitFashionCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // 3. SHOES / FOOTWEAR LAYOUTS (Carousel / Size-Picker Pro / Vault)
  // =========================================================================
  const renderShoes = () => {
    const ShoesSizeFilterBar = () =>
      availableSizes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 bg-white/90 backdrop-blur-xs border border-neutral-200/70 rounded-2xl px-3.5 py-2 shadow-2xs">
          <span className="text-xs font-extrabold text-[#111114] me-1">
            {isRtl ? 'مقاس الحذاء (US):' : 'Shoe Size (US):'}
          </span>
          <button
            type="button"
            onClick={() => setSizeFilter('All')}
            style={{
              backgroundColor: sizeFilter === 'All' ? '#111114' : '#F5F5F7',
              color: sizeFilter === 'All' ? '#FFFFFF' : '#111114',
            }}
            className="px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer"
          >
            {t.categories.All}
          </button>
          {availableSizes.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSizeFilter(sz)}
              style={{
                backgroundColor: sizeFilter === sz ? accent : '#F5F5F7',
                color: sizeFilter === sz ? '#FFFFFF' : '#111114',
              }}
              className="px-3 py-1.5 rounded-full text-xs font-bold tabular-nums cursor-pointer"
            >
              US {sz}
            </button>
          ))}
        </div>
      ) : null;

    return (
      <div className="space-y-6">
        {/* Bold Athletic Header */}
        <div
          style={{
            background:
              designVariant === 'layout_3'
                ? 'linear-gradient(135deg, #0D0E12 0%, #1F2430 100%)'
                : `linear-gradient(135deg, ${accent} 0%, #111114 100%)`,
          }}
          className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-7 space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                {renderCategoryLogo('w-4 h-4', '#FFFFFF')}
                <span>{isRtl ? 'إصدارات رياضية أصلية 100%' : 'Pro Athletic Drops'}</span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight">
                {deptName}
              </h1>
              <p className="text-xs sm:text-sm text-white/85 max-w-lg">{deptDesc}</p>
            </div>
            {category.bannerImage && (
              <div className="md:col-span-5 aspect-[16/10] rounded-2xl overflow-hidden bg-white/10 ring-1 ring-white/20">
                <SneakerImage src={category.bannerImage} alt={deptName} className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>

        {/* Sport Subcategories & US Size Pills */}
        <div className="space-y-3">
          {renderSubcategoryBar()}
          <ShoesSizeFilterBar />
        </div>

        {filteredProducts.length === 0 ? (
          renderEmptyState()
        ) : designVariant === 'layout_2' ? (
          /* SHOES LAYOUT 2: Pro Size-Picker Oversized Athletic Cards */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((product) => {
              const activeSize = getPickedSize(product);
              const activeColor = getPickedColor(product);
              return (
                <article
                  key={product.id}
                  onClick={() => openProduct(product.id, 'shoes-pro-grid')}
                  className="bg-white rounded-[28px] border border-neutral-200/80 p-5 flex flex-col justify-between gap-4 hover:shadow-xl transition-all cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          style={{ color: accent }}
                          className="text-[11px] font-extrabold uppercase tracking-wider"
                        >
                          {product.brand || 'JMDA'} · {t.categories[product.subcategory || ''] || product.subcategory}
                        </span>
                        <h3 className="font-display font-extrabold text-lg text-[#111114]">
                          {product.name}
                        </h3>
                      </div>
                      <span className="font-display font-extrabold text-lg text-[#111114] tabular-nums shrink-0">
                        {formatPrice(product.price)}
                      </span>
                    </div>

                    <div className="aspect-[4/3] rounded-2xl bg-[#F5F5F7] overflow-hidden">
                      <SneakerImage
                        src={product.images[0] || ''}
                        alt={product.name}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  </div>

                  {/* Direct US Size Selection Matrix on Card */}
                  <div className="space-y-3 pt-1" onClick={(e) => e.stopPropagation()}>
                    <div>
                      <span className="text-[11px] font-bold text-neutral-500 block mb-1.5">
                        {isRtl ? 'اختر المقاس فوراً:' : 'Select US Size:'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(product.sizes || []).slice(0, 6).map((sz) => {
                          const picked = activeSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() =>
                                setSelectedCardOptions((prev) => ({ ...prev, [product.id]: sz }))
                              }
                              style={{
                                backgroundColor: picked ? '#111114' : '#F5F5F7',
                                color: picked ? '#FFFFFF' : '#111114',
                              }}
                              className="px-2.5 py-1.5 rounded-xl text-xs font-extrabold tabular-nums transition-colors cursor-pointer"
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void addToCart(product, activeSize, activeColor, 1)}
                      style={{ backgroundColor: accent }}
                      className="w-full py-2.5 rounded-full text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {isRtl
                          ? `أضف مقاس ${activeSize} للسلة`
                          : `Add US ${activeSize} to Bag`}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : designVariant === 'layout_3' ? (
          /* SHOES LAYOUT 3: Sneaker Vault Gallery */
          <div className="bg-[#111114] rounded-[32px] p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between text-white px-1">
              <div className="flex items-center gap-2">
                <Award style={{ color: accent }} className="w-5 h-5" />
                <span className="font-display font-bold text-base sm:text-lg">
                  {isRtl ? 'خزانة الإصدارات الخاصة' : 'Collector Sneaker Vault'}
                </span>
              </div>
              <span className="text-xs text-neutral-400 tabular-nums">
                {filteredProducts.length} {t.home.itemsCount}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  onClick={() => openProduct(product.id, 'shoes-vault')}
                  className="bg-[#1A1B20] border border-white/10 rounded-3xl p-4 text-white space-y-3 hover:border-white/25 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {(product.rating || 4.8).toFixed(1)}
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      {product.attributes?.material || product.brand}
                    </span>
                  </div>
                  <div className="aspect-[4/3] rounded-2xl bg-[#F5F5F7] overflow-hidden">
                    <SneakerImage src={product.images[0] || ''} alt={product.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base truncate">{product.name}</h3>
                      <p className="font-display font-extrabold text-sm text-white/90 tabular-nums mt-0.5">
                        {formatPrice(product.price)}
                      </p>
                    </div>
                    <QuickAddButton
                      product={product}
                      size={getPickedSize(product)}
                      color={getPickedColor(product)}
                      variant="card"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* SHOES LAYOUT 1: Athletic Slider + Studio Cards */
          <div className="space-y-6">
            <SneakerCarouselShowcase products={filteredProducts} originId="shoes-dept-carousel" />
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} originId="shoes-dept-grid" />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // 4. ELECTRONICS / MOBILES LAYOUTS (Tech Cards / Live Compare Matrix / Spec Rows)
  // =========================================================================
  const renderElectronics = () => {
    const comparedProducts = departmentProducts.filter((p) => compareIds.includes(p.id));

    const ComparisonMatrixTable = ({ items }: { items: Product[] }) => (
      <div className="bg-[#0F172A] text-white rounded-3xl p-4 sm:p-6 space-y-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale style={{ color: accent }} className="w-5 h-5" />
            <h2 className="font-display font-extrabold text-base sm:text-lg">
              {isRtl ? 'مقارنة الأجهزة والمواصفات جنباً إلى جنب' : 'Side-by-Side Device Comparison'}
            </h2>
          </div>
          {designVariant === 'layout_1' && (
            <button
              type="button"
              onClick={() => setShowCompareDrawer(false)}
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              {isRtl ? 'إخفاء' : 'Close'}
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm min-w-[560px]">
            <thead>
              <tr className="border-b border-white/10">
                <th className="py-2.5 text-start text-neutral-400 font-semibold w-32">
                  {isRtl ? 'المواصفة' : 'Spec'}
                </th>
                {items.map((item, colIdx) => (
                  <th key={item.id} className="py-2.5 px-3 text-start font-bold">
                    {designVariant === 'layout_2' ? (
                      <select
                        value={item.id}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setCompareIds((prev) => prev.map((id, i) => (i === colIdx ? nextId : id)));
                        }}
                        className="w-full bg-white/10 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white font-bold"
                      >
                        {departmentProducts.map((opt) => (
                          <option key={opt.id} value={opt.id} className="text-[#111114]">
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>{item.name}</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              <tr>
                <td className="py-2.5 text-neutral-400">{isRtl ? 'السعر' : 'Price'}</td>
                {items.map((item) => (
                  <td key={item.id} className="py-2.5 px-3 font-extrabold text-emerald-400 tabular-nums">
                    {formatPrice(item.price)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 text-neutral-400">{isRtl ? 'الموديل' : 'Model'}</td>
                {items.map((item) => (
                  <td key={item.id} className="py-2.5 px-3 text-white/90">
                    {item.attributes?.model || item.sku || item.brand || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 text-neutral-400">{isRtl ? 'المعالج والشاشة' : 'Hardware Specs'}</td>
                {items.map((item) => (
                  <td key={item.id} className="py-2.5 px-3 text-white/85 text-xs">
                    {item.attributes?.specs || item.subtitle}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 text-neutral-400">{isRtl ? 'السعات / الإصدارات' : 'Options'}</td>
                {items.map((item) => (
                  <td key={item.id} className="py-2.5 px-3 text-white/85">
                    {(item.sizes || []).join(' · ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 text-neutral-400">{isRtl ? 'الضمان' : 'Warranty'}</td>
                {items.map((item) => (
                  <td key={item.id} className="py-2.5 px-3 text-white/85">
                    {item.attributes?.warranty || (isRtl ? 'ضمان سنة' : '1 Year Warranty')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 text-neutral-400">{isRtl ? 'التقييم' : 'Rating'}</td>
                {items.map((item) => (
                  <td key={item.id} className="py-2.5 px-3 text-amber-400 font-bold">
                    ★ {(item.rating || 4.8).toFixed(1)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );

    return (
      <div className="space-y-6">
        {/* Tech Header Banner */}
        <div
          style={{
            background: `linear-gradient(135deg, #0B1220 0%, ${accent} 100%)`,
          }}
          className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-7 space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                <Cpu className="w-3.5 h-3.5" />
                <span>{isRtl ? 'تقنية أصلية + مقارنة فورية للمواصفات' : 'Certified Tech + Spec Comparison'}</span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight">
                {deptName}
              </h1>
              <p className="text-xs sm:text-sm text-white/85 max-w-lg">{deptDesc}</p>
            </div>
            {category.bannerImage && (
              <div className="md:col-span-5 aspect-[16/10] rounded-2xl overflow-hidden bg-white/10 ring-1 ring-white/20">
                <SneakerImage src={category.bannerImage} alt={deptName} className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>

        {/* Subcategory & Storage Tier Filters */}
        <div className="space-y-3">
          {renderSubcategoryBar('#EFF4FF')}
          {availableSizes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 bg-white/90 backdrop-blur-xs border border-neutral-200/70 rounded-2xl px-3.5 py-2 shadow-2xs">
              <span className="text-xs font-bold text-neutral-600">
                {isRtl ? 'السعة / الإصدار:' : 'Storage / Edition:'}
              </span>
              <button
                type="button"
                onClick={() => setSizeFilter('All')}
                style={{
                  backgroundColor: sizeFilter === 'All' ? accent : '#F5F5F7',
                  color: sizeFilter === 'All' ? '#FFFFFF' : '#111114',
                }}
                className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
              >
                {t.categories.All}
              </button>
              {availableSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSizeFilter(sz)}
                  style={{
                    backgroundColor: sizeFilter === sz ? accent : '#F5F5F7',
                    color: sizeFilter === sz ? '#FFFFFF' : '#111114',
                  }}
                  className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                >
                  {sz}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Compare Drawer / Matrix */}
        {designVariant === 'layout_2' && comparedProducts.length >= 2 && (
          <ComparisonMatrixTable items={comparedProducts} />
        )}
        {designVariant === 'layout_1' && showCompareDrawer && comparedProducts.length >= 2 && (
          <ComparisonMatrixTable items={comparedProducts} />
        )}

        {filteredProducts.length === 0 ? (
          renderEmptyState()
        ) : designVariant === 'layout_3' ? (
          /* ELECTRONICS LAYOUT 3: Pro Spec-Sheet Catalog Rows */
          <div className="space-y-3">
            {filteredProducts.map((product) => {
              const activeStorage = getPickedSize(product);
              const activeColor = getPickedColor(product);
              const isCompared = compareIds.includes(product.id);

              return (
                <div
                  key={product.id}
                  onClick={() => openProduct(product.id, 'tech-spec-rows')}
                  className="bg-white rounded-3xl border border-neutral-200/80 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="w-24 h-24 rounded-2xl bg-[#F5F7FB] overflow-hidden shrink-0">
                      <SneakerImage src={product.images[0] || ''} alt={product.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {product.brand && (
                          <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[10px] font-extrabold text-[#111114]">
                            {product.brand}
                          </span>
                        )}
                        {product.attributes?.model && (
                          <span className="text-[11px] font-mono text-neutral-500">
                            {product.attributes.model}
                          </span>
                        )}
                        {product.attributes?.warranty && (
                          <span
                            style={{ backgroundColor: `${accent}14`, color: accent }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            {product.attributes.warranty}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-extrabold text-base sm:text-lg text-[#111114] truncate">
                        {product.name}
                      </h3>
                      <p className="text-xs text-neutral-600 line-clamp-1">
                        {product.attributes?.specs || product.description}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex flex-wrap md:flex-col items-center md:items-end justify-between gap-3 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5">
                      {(product.sizes || []).slice(0, 3).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() =>
                            setSelectedCardOptions((prev) => ({ ...prev, [product.id]: tier }))
                          }
                          style={{
                            backgroundColor: activeStorage === tier ? accent : '#F5F5F7',
                            color: activeStorage === tier ? '#FFFFFF' : '#111114',
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          {tier}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="font-display font-extrabold text-lg text-[#111114] tabular-nums">
                        {formatPrice(product.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCompare(product.id)}
                        className={`px-3 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                          isCompared
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#0F172A]'
                        }`}
                      >
                        {isCompared ? (isRtl ? 'مُختار للمقارنة' : 'Compared') : isRtl ? 'مقارنة' : 'Compare'}
                      </button>
                      <QuickAddButton
                        product={product}
                        size={activeStorage}
                        color={activeColor}
                        variant="dark"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ELECTRONICS LAYOUT 1 & 2 CARDS: Tech Spec Cards with Compare Toggle */
          <div className="space-y-4">
            {designVariant === 'layout_1' && compareIds.length > 0 && (
              <div className="bg-[#0F172A] text-white rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <Scale style={{ color: accent }} className="w-4 h-4 shrink-0" />
                  <span>
                    {isRtl
                      ? `تم تحديد ${compareIds.length} أجهزة للمقارنة`
                      : `${compareIds.length} device(s) selected for comparison`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {compareIds.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setShowCompareDrawer((v) => !v)}
                      style={{ backgroundColor: accent }}
                      className="px-4 py-1.5 rounded-full text-white text-xs font-bold cursor-pointer"
                    >
                      {showCompareDrawer
                        ? isRtl
                          ? 'إخفاء المقارنة'
                          : 'Hide Matrix'
                        : isRtl
                        ? 'اعرض جدول المقارنة'
                        : 'Compare Now'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setCompareIds([]);
                      setShowCompareDrawer(false);
                    }}
                    className="text-xs text-neutral-300 hover:text-white cursor-pointer"
                  >
                    {isRtl ? 'مسح' : 'Clear'}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filteredProducts.map((product) => {
                const isCompared = compareIds.includes(product.id);
                const activeStorage = getPickedSize(product);
                const activeColor = getPickedColor(product);

                return (
                  <article
                    key={product.id}
                    onClick={() => openProduct(product.id, 'tech-spec-card')}
                    className="bg-white rounded-3xl border border-neutral-200/80 p-4 sm:p-5 flex flex-col justify-between gap-3 hover:shadow-lg transition-all cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          style={{ backgroundColor: `${accent}14`, color: accent }}
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold"
                        >
                          {product.attributes?.model || product.brand || 'Tech'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCompare(product.id);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                            isCompared
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-neutral-50 text-neutral-600 border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          {isCompared && <Check className="w-3 h-3" />}
                          <span>{isRtl ? 'مقارنة' : 'Compare'}</span>
                        </button>
                      </div>

                      <div className="aspect-[4/3] rounded-2xl bg-[#F4F7FB] overflow-hidden">
                        <SneakerImage src={product.images[0] || ''} alt={product.name} className="w-full h-full object-cover" />
                      </div>

                      <div>
                        <h3 className="font-display font-extrabold text-base text-[#111114] truncate">
                          {product.name}
                        </h3>
                        <p className="text-xs text-neutral-600 line-clamp-2 mt-1 leading-relaxed">
                          {product.attributes?.specs || product.subtitle}
                        </p>
                      </div>

                      {product.attributes?.warranty && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{product.attributes.warranty}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100">
                      <div>
                        <span className="font-display font-extrabold text-lg text-[#111114] tabular-nums">
                          {formatPrice(product.price)}
                        </span>
                        <span className="text-[11px] text-neutral-400 block">
                          {(product.sizes || []).slice(0, 3).join(' / ')}
                        </span>
                      </div>
                      <QuickAddButton
                        product={product}
                        size={activeStorage}
                        color={activeColor}
                        variant="dark"
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // 5. UNIVERSAL / GENERAL LAYOUTS (Home / Beauty / Accessories / Any New Category)
  // =========================================================================
  const renderGeneralLayouts = () => (
    <div className="space-y-6">
      {/* Universal Department Banner */}
      <div
        style={{
          background: `linear-gradient(135deg, ${accent} 0%, #14151A 100%)`,
        }}
        className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
              {renderCategoryLogo('w-4 h-4', '#FFFFFF')}
              <span>
                {isRtl ? designPreset.nameAr : designPreset.nameEn}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight">
              {deptName}
            </h1>
            <p className="text-xs sm:text-sm text-white/85 max-w-lg">{deptDesc}</p>
          </div>
          {category.bannerImage && (
            <div className="md:col-span-5 aspect-[16/10] rounded-2xl overflow-hidden bg-white/10 ring-1 ring-white/20">
              <SneakerImage src={category.bannerImage} alt={deptName} className="w-full h-full object-cover" />
            </div>
          )}
        </div>
      </div>

      {renderSubcategoryBar()}

      {filteredProducts.length === 0 ? (
        renderEmptyState()
      ) : designVariant === 'layout_2' ? (
        /* GENERAL LAYOUT 2: Spotlight Hero + Horizontal Shelves per Subcategory */
        <div className="space-y-7">
          {filteredProducts[0] && (
            <div
              onClick={() => openProduct(filteredProducts[0].id, 'general-spotlight')}
              className="bg-[#F5F5F7] rounded-3xl p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-5 items-center cursor-pointer hover:shadow-md transition-all"
            >
              <div className="md:col-span-7 space-y-2.5">
                <span
                  style={{ backgroundColor: accent }}
                  className="inline-block px-3 py-1 rounded-full text-white text-[10px] font-bold uppercase"
                >
                  {isRtl ? 'المنتج المميز في القسم' : 'Department Spotlight'}
                </span>
                <h2 className="font-display font-extrabold text-xl sm:text-3xl text-[#111114]">
                  {filteredProducts[0].name}
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600 line-clamp-2">
                  {filteredProducts[0].description}
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <span className="font-display font-extrabold text-xl text-[#111114] tabular-nums">
                    {formatPrice(filteredProducts[0].price)}
                  </span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <QuickAddButton
                      product={filteredProducts[0]}
                      size={getPickedSize(filteredProducts[0])}
                      color={getPickedColor(filteredProducts[0])}
                      variant="dark"
                    />
                  </div>
                </div>
              </div>
              <div className="md:col-span-5 aspect-[4/3] rounded-2xl overflow-hidden bg-white">
                <SneakerImage
                  src={filteredProducts[0].images[0] || ''}
                  alt={filteredProducts[0].name}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}

          {(activeSub === 'All' && subcats.length > 0 ? subcats : ['All']).map((sub) => {
            const items =
              sub === 'All'
                ? filteredProducts
                : filteredProducts.filter((p) => p.subcategory === sub || p.category === sub);
            if (items.length === 0) return null;
            return (
              <section key={sub} className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-white/90 backdrop-blur-xs px-3 py-1.5 rounded-2xl border border-neutral-100/80 shadow-2xs">
                  <Layers style={{ color: accent }} className="w-4 h-4" />
                  <h3 className="font-display font-extrabold text-base sm:text-lg text-[#111114]">
                    {sub === 'All' ? deptName : t.categories[sub] || sub}
                  </h3>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                  {items.map((prod) => (
                    <div key={prod.id} className="w-60 sm:w-64 shrink-0">
                      <ProductCard product={prod} originId={`dept-shelf-${sub}`} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : designVariant === 'layout_3' ? (
        /* GENERAL LAYOUT 3: Express Catalog Rows */
        <div className="bg-white rounded-3xl border border-neutral-100 divide-y divide-neutral-100 overflow-hidden shadow-2xs">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              onClick={() => openProduct(product.id, 'general-express-rows')}
              className="p-4 flex items-center justify-between gap-4 hover:bg-[#FAFAFB] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-20 h-16 sm:w-24 sm:h-20 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
                  <SneakerImage src={product.images[0] || ''} alt={product.name} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      style={{ color: accent, backgroundColor: `${accent}14` }}
                      className="px-2 py-0.5 rounded text-[10px] font-bold"
                    >
                      {t.categories[product.subcategory || ''] || product.subcategory || deptName}
                    </span>
                    {(product.attributes?.material || product.attributes?.volume) && (
                      <span className="text-[11px] text-neutral-400 truncate">
                        {product.attributes.material || product.attributes.volume}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#111114] truncate">
                    {product.name}
                  </h3>
                  <p className="text-xs text-neutral-500 truncate">{product.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                <span className="font-display font-extrabold text-sm sm:text-base text-[#111114] tabular-nums">
                  {formatPrice(product.price)}
                </span>
                <QuickAddButton
                  product={product}
                  size={getPickedSize(product)}
                  color={getPickedColor(product)}
                  variant="dark"
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* GENERAL LAYOUT 1: Modern Studio Grid */
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} originId={`dept-grid-${category.id}`} />
          ))}
        </div>
      )}
    </div>
  );

  const renderBody = () => {
    if (productType === 'supermarket') return renderSupermarket();
    if (productType === 'clothing') return renderClothing();
    if (productType === 'shoes') return renderShoes();
    if (productType === 'electronics') return renderElectronics();
    return renderGeneralLayouts();
  };

  const content = (
    <motion.div
      key={`${category.id}-${designVariant}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 space-y-5"
    >
      {/* Department Navigation Status Bar */}
      {!hideExitBar && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white/90 backdrop-blur-xs border border-neutral-100/90 shadow-2xs rounded-2xl px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accent}18` }}
            >
              {renderCategoryLogo('w-4 h-4', accent)}
            </span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-extrabold text-[#111114] truncate">{deptName}</span>
              <span
                style={{ color: accent, backgroundColor: `${accent}15` }}
                className="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap"
              >
                {isRtl ? designPreset.nameAr : designPreset.nameEn}
              </span>
            </div>
          </div>

          {!isPreview && (
            <button
              type="button"
              onClick={() => selectDepartment('All', { navigateTo: 'home' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#111114] hover:text-white text-xs font-bold text-[#111114] border border-neutral-200 transition-colors cursor-pointer"
            >
              <BackIcon className="w-3.5 h-3.5" />
              <span>{isRtl ? 'كل الأقسام' : 'All Departments'}</span>
            </button>
          )}
        </div>
      )}

      {renderBody()}
    </motion.div>
  );

  if (isPreview) {
    return (
      <div className="relative rounded-3xl overflow-hidden p-4 sm:p-6 border border-neutral-200/70">
        <DepartmentBackgroundLayer category={category} variant="contained" />
        {content}
      </div>
    );
  }

  return content;
};
