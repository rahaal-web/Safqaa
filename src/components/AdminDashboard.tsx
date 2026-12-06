import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Edit3,
  ImagePlus,
  Package,
  Palette,
  Plus,
  RefreshCw,
  ShieldAlert,
  Tag,
  Trash2,
  Type,
  Upload,
  Users,
} from 'lucide-react';
import { STUDIO_SNEAKER_IMAGES } from '../data/catalogSeed';
import { useStore } from '../context/StoreContext';
import {
  deleteOfferAdmin,
  deleteProductAdmin,
  fetchAllOrdersAdmin,
  fetchAllUsersAdmin,
  fetchSupportTicketsAdmin,
  saveOfferAdmin,
  saveProductAdmin,
  updateOrderStatusAdmin,
  updateStoreConfigAdmin,
  uploadProductImage,
  uploadStoreAsset,
} from '../services/firestoreService';
import {
  Offer,
  Order,
  OrderStatus,
  Product,
  ProductColor,
  SneakerCategory,
  SupportTicket,
  UserProfile,
} from '../types/store';
import { BrandLogo } from './BrandLogo';
import { StatusLabel } from './OrdersPage';
import { SneakerImage } from './SneakerImage';

type AdminTab = 'analytics' | 'products' | 'orders' | 'customers' | 'offers' | 'branding';

const DEFAULT_SIZES = ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'];

export const AdminDashboard: React.FC = () => {
  const {
    isAdmin,
    products,
    offers,
    storeConfig,
    catalogSeeded,
    publishLaunchCatalog,
    refreshCatalog,
    showToast,
    navigate,
    lang,
    t,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  // Product Editor State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pCategory, setPCategory] = useState<SneakerCategory>('Running');
  const [pPrice, setPPrice] = useState('200');
  const [pComparePrice, setPComparePrice] = useState('240');
  const [pStock, setPStock] = useState('25');
  const [pSizes, setPSizes] = useState<string[]>(['9', '9.5', '10', '10.5']);
  const [pColors, setPColors] = useState<ProductColor[]>([
    { name: 'Red', hex: '#DF1B33' },
    { name: 'Black', hex: '#111114' },
  ]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#2563EB');
  const [pImages, setPImages] = useState<string[]>([STUDIO_SNEAKER_IMAGES[0].url]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [pFeatured, setPFeatured] = useState(true);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pActive, setPActive] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  // Order Status Filter
  const [orderFilter, setOrderFilter] = useState<'All' | OrderStatus>('All');

  // Offer Form State
  const [oTitle, setOTitle] = useState('');
  const [oSubtitle, setOSubtitle] = useState('');
  const [oCode, setOCode] = useState('');
  const [oDiscount, setODiscount] = useState('15');
  const [oCategory, setOCategory] = useState<'All' | SneakerCategory>('All');
  const [oProductId, setOProductId] = useState(products[0]?.id || '');
  const [oBannerImage, setOBannerImage] = useState(STUDIO_SNEAKER_IMAGES[0].url);
  const [savingOffer, setSavingOffer] = useState(false);

  // Store Config & Branding State
  const [shippingFeeInput, setShippingFeeInput] = useState(String(storeConfig.shippingFee));
  const [freeThresholdInput, setFreeThresholdInput] = useState(
    String(storeConfig.freeShippingThreshold)
  );
  const [brandNameEn, setBrandNameEn] = useState(storeConfig.brandNameEn || 'Safqa');
  const [brandNameAr, setBrandNameAr] = useState(storeConfig.brandNameAr || 'صفقة');
  const [logoUrl, setLogoUrl] = useState(storeConfig.logoUrl || '');
  const [arabicFontName, setArabicFontName] = useState(storeConfig.arabicFontName || 'Cairo');
  const [arabicFontUrl, setArabicFontUrl] = useState(storeConfig.arabicFontUrl || '');
  const [englishFontName, setEnglishFontName] = useState(storeConfig.englishFontName || 'Outfit');
  const [englishFontUrl, setEnglishFontUrl] = useState(storeConfig.englishFontUrl || '');
  const [assetUploadPct, setAssetUploadPct] = useState<string | null>(null);
  const [savingBranding, setSavingBranding] = useState(false);

  const loadAdminRecords = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdminData(true);
    try {
      const [ord, usr, tkt] = await Promise.all([
        fetchAllOrdersAdmin(),
        fetchAllUsersAdmin(),
        fetchSupportTicketsAdmin(),
      ]);
      setAdminOrders(ord);
      setAdminUsers(usr);
      setTickets(tkt);
    } catch (err) {
      console.error('Failed loading admin records:', err);
      showToast('Failed to load some admin data.', 'error');
    } finally {
      setLoadingAdminData(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    void loadAdminRecords();
  }, [loadAdminRecords]);

  useEffect(() => {
    setShippingFeeInput(String(storeConfig.shippingFee));
    setFreeThresholdInput(String(storeConfig.freeShippingThreshold));
    setBrandNameEn(storeConfig.brandNameEn || 'Safqa');
    setBrandNameAr(storeConfig.brandNameAr || 'صفقة');
    setLogoUrl(storeConfig.logoUrl || '');
    setArabicFontName(storeConfig.arabicFontName || 'Cairo');
    setArabicFontUrl(storeConfig.arabicFontUrl || '');
    setEnglishFontName(storeConfig.englishFontName || 'Outfit');
    setEnglishFontUrl(storeConfig.englishFontUrl || '');
  }, [storeConfig]);

  const analytics = useMemo(() => {
    const validOrders = adminOrders.filter((o) => o.status !== 'Cancelled');
    const totalRevenue = validOrders.reduce((s, o) => s + (o.total || 0), 0);
    const avgOrder = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
    const lowStock = products.filter((p) => p.stock <= 5);

    const categorySales: Record<SneakerCategory, number> = {
      Running: 0,
      Lifestyle: 0,
      Gym: 0,
    };

    validOrders.forEach((order) => {
      order.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        if (prod) {
          categorySales[prod.category] += item.price * item.quantity;
        }
      });
    });

    const maxCatSale = Math.max(1, ...Object.values(categorySales));
    return {
      totalRevenue,
      totalOrders: adminOrders.length,
      pendingOrders: adminOrders.filter((o) => o.status === 'Pending').length,
      avgOrder,
      lowStock,
      categorySales,
      maxCatSale,
    };
  }, [adminOrders, products]);

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-red-50 text-[#DF1B33] mx-auto flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-2xl text-[#111114]">
          Admin Access Required
        </h1>
        <p className="text-sm text-neutral-500">
          This studio is restricted to verified Safqa · صفقة administrators.
        </p>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="px-6 py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
        >
          Return to Store
        </button>
      </div>
    );
  }

  const openNewProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPSubtitle("Men's shoes · Performance");
    setPDescription('');
    setPCategory('Running');
    setPPrice('200');
    setPComparePrice('240');
    setPStock('20');
    setPSizes(['9', '9.5', '10', '10.5']);
    setPColors([
      { name: 'Red', hex: '#DF1B33' },
      { name: 'Black', hex: '#111114' },
    ]);
    setPImages([STUDIO_SNEAKER_IMAGES[0].url]);
    setPFeatured(true);
    setPBestSeller(false);
    setPActive(true);
    setShowProductForm(true);
  };

  const openEditProductForm = (p: Product) => {
    setEditingProductId(p.id);
    setPName(p.name);
    setPSubtitle(p.subtitle);
    setPDescription(p.description);
    setPCategory(p.category);
    setPPrice(String(p.price));
    setPComparePrice(String(p.compareAtPrice || 0));
    setPStock(String(p.stock));
    setPSizes(p.sizes);
    setPColors(p.colors);
    setPImages(p.images);
    setPFeatured(p.featured);
    setPBestSeller(p.bestSeller);
    setPActive(p.active);
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pDescription.trim() || pSizes.length === 0 || pColors.length === 0 || pImages.length === 0) {
      showToast('Please complete product name, description, sizes, colors, and at least 1 image.', 'error');
      return;
    }

    const isNew = !editingProductId;
    const id =
      editingProductId ||
      `jmda-${pName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;

    const existingProd = products.find((p) => p.id === id);

    setSavingProduct(true);
    try {
      await saveProductAdmin(
        {
          id,
          name: pName.trim(),
          subtitle: pSubtitle.trim() || 'Safqa Original',
          description: pDescription.trim(),
          category: pCategory,
          price: Math.max(1, Number(pPrice) || 200),
          compareAtPrice: Math.max(0, Number(pComparePrice) || 0),
          stock: Math.max(0, Math.floor(Number(pStock) || 0)),
          images: pImages,
          colors: pColors,
          sizes: pSizes,
          featured: pFeatured,
          bestSeller: pBestSeller,
          active: pActive,
          rating: existingProd?.rating ?? 4.8,
          soldCount: existingProd?.soldCount ?? 0,
        },
        isNew
      );
      await refreshCatalog();
      setShowProductForm(false);
      showToast(isNew ? 'Product created in Firestore.' : 'Product updated.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to save product.', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetId = editingProductId || `draft-${Date.now()}`;
    setUploadPct(0);
    try {
      const url = await uploadProductImage(file, targetId, (pct) => setUploadPct(pct));
      setPImages((prev) => [...prev.slice(0, 7), url]);
      showToast('Image uploaded to Firebase Storage.', 'success');
    } catch (err) {
      console.error('Storage upload failed:', err);
      showToast(
        'Firebase Storage upload failed. Check Storage rules in Firebase Console or select a studio URL below.',
        'error'
      );
    } finally {
      setUploadPct(null);
      e.target.value = '';
    }
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oTitle.trim() || !oSubtitle.trim()) return;
    setSavingOffer(true);
    try {
      const id = `offer-${Date.now()}`;
      await saveOfferAdmin(
        {
          id,
          title: oTitle.trim(),
          subtitle: oSubtitle.trim(),
          code: oCode.trim().toUpperCase(),
          discountPercent: Math.min(90, Math.max(0, Number(oDiscount) || 0)),
          productId: oProductId,
          bannerImage: oBannerImage,
          category: oCategory,
          active: true,
        },
        true
      );
      await refreshCatalog();
      setOTitle('');
      setOSubtitle('');
      setOCode('');
      showToast('Offer published.', 'success');
    } catch {
      showToast('Failed to save offer.', 'error');
    } finally {
      setSavingOffer(false);
    }
  };

  const filteredOrders =
    orderFilter === 'All'
      ? adminOrders
      : adminOrders.filter((o) => o.status === orderFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114]">
            {t.admin.title}
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">{t.admin.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => void Promise.all([refreshCatalog(), loadAdminRecords()])}
            className="px-4 py-2 rounded-full border border-neutral-200 text-xs font-semibold text-[#111114] inline-flex items-center gap-1.5 hover:bg-[#F5F5F7] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAdminData ? 'animate-spin' : ''}`} />
            <span>{t.admin.sync}</span>
          </button>

          {!catalogSeeded && (
            <button
              type="button"
              onClick={() => void publishLaunchCatalog()}
              className="px-4 py-2 rounded-full bg-[#DF1B33] text-white text-xs font-semibold cursor-pointer"
            >
              {t.admin.publishCatalog}
            </button>
          )}
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'analytics' as const, label: t.admin.tabAnalytics, icon: BarChart3 },
          { id: 'products' as const, label: `${t.admin.tabProducts} (${products.length})`, icon: Package },
          { id: 'orders' as const, label: `${t.admin.tabOrders} (${adminOrders.length})`, icon: Check },
          { id: 'customers' as const, label: `${t.admin.tabCustomers} (${adminUsers.length})`, icon: Users },
          { id: 'offers' as const, label: t.admin.tabOffers, icon: Tag },
          { id: 'branding' as const, label: t.admin.tabBranding, icon: Palette },
        ].map((tabItem) => {
          const Icon = tabItem.icon;
          const active = tab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setTab(tabItem.id)}
              className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#111114] text-white'
                  : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tabItem.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">Total Revenue</span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] mt-1 tabular-nums">
                $ {analytics.totalRevenue.toLocaleString()}
              </p>
              <span className="text-[11px] text-neutral-400">Excludes cancelled</span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">Orders</span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] mt-1 tabular-nums">
                {analytics.totalOrders}
              </p>
              <span className="text-[11px] text-[#DF1B33] font-medium tabular-nums">
                {analytics.pendingOrders} awaiting fulfillment
              </span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">Avg. Order Value</span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] mt-1 tabular-nums">
                $ {analytics.avgOrder}
              </p>
              <span className="text-[11px] text-neutral-400">Per completed order</span>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs">
              <span className="text-xs text-neutral-500">Low Stock Alerts</span>
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#DF1B33] mt-1 tabular-nums">
                {analytics.lowStock.length}
              </p>
              <span className="text-[11px] text-neutral-400">Models with ≤ 5 pairs</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue by Department */}
            <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
              <h2 className="font-display font-bold text-lg text-[#111114]">
                Revenue by Department
              </h2>
              <div className="space-y-4">
                {(['Running', 'Lifestyle', 'Gym'] as SneakerCategory[]).map((cat) => {
                  const val = analytics.categorySales[cat];
                  const widthPct = Math.max(4, Math.round((val / analytics.maxCatSale) * 100));
                  return (
                    <div key={cat} className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold text-[#111114]">{cat}</span>
                        <span className="font-mono font-bold tabular-nums text-[#111114]">
                          $ {val.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#F5F5F7] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#DF1B33] transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top Inventory Overview */}
            <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
              <h2 className="font-display font-bold text-lg text-[#111114]">
                Catalog Performance
              </h2>
              <div className="divide-y divide-neutral-100">
                {products.slice(0, 6).map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111114] truncate">{p.name}</p>
                      <p className="text-xs text-neutral-500">
                        {p.category} · Stock: {p.stock}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold tabular-nums text-[#111114]">
                        {p.soldCount} sold
                      </p>
                      <p className="text-xs text-neutral-500 tabular-nums">$ {p.price}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-[#111114]">
              Sneakers Catalog
            </h2>
            <button
              type="button"
              onClick={openNewProductForm}
              className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Sneaker</span>
            </button>
          </div>

          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-[#F5F5F7] rounded-3xl p-6 space-y-5 border border-neutral-200"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-[#111114]">
                  {editingProductId ? 'Edit Sneaker' : 'New Sneaker'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Sneaker Name (e.g. Safqa Aero 02)"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  placeholder="Subtitle (e.g. Men's shoes)"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <select
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value as SneakerCategory)}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm font-semibold"
                >
                  <option value="Running">Running</option>
                  <option value="Lifestyle">Lifestyle</option>
                  <option value="Gym">Gym</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    Compare-At Price ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pComparePrice}
                    onChange={(e) => setPComparePrice(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    Stock Pairs
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
              </div>

              <textarea
                rows={3}
                required
                value={pDescription}
                onChange={(e) => setPDescription(e.target.value)}
                placeholder="Product engineering & materials description..."
                className="w-full px-4 py-3 rounded-xl bg-white text-sm"
              />

              {/* Sizes */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-500 block">
                  Available US Sizes
                </span>
                <div className="flex flex-wrap gap-2">
                  {DEFAULT_SIZES.map((sz) => {
                    const selected = pSizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          setPSizes((prev) =>
                            selected ? prev.filter((x) => x !== sz) : [...prev, sz]
                          )
                        }
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                          selected ? 'bg-[#111114] text-white' : 'bg-white text-neutral-600'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Colors */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-500 block">
                  Color Variants
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {pColors.map((col, idx) => (
                    <span
                      key={`${col.name}-${idx}`}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white text-xs font-semibold"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/10"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span>{col.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPColors((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-neutral-400 hover:text-[#DF1B33] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}

                  <div className="inline-flex items-center gap-2 bg-white px-2.5 py-1 rounded-xl">
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0"
                    />
                    <input
                      type="text"
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      placeholder="Color name"
                      className="text-xs w-24 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newColorName.trim()) return;
                        setPColors((prev) => [
                          ...prev,
                          { name: newColorName.trim(), hex: newColorHex },
                        ]);
                        setNewColorName('');
                      }}
                      className="text-xs font-bold text-[#DF1B33] cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Images (Firebase Storage Upload + Studio Gallery + URL) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-neutral-500">
                    Product Images ({pImages.length}/8)
                  </span>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer hover:bg-neutral-800">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadPct !== null
                        ? `Uploading ${uploadPct}%`
                        : 'Upload to Firebase Storage'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-3">
                  {pImages.map((img, idx) => (
                    <div
                      key={`${img}-${idx}`}
                      className="relative w-20 h-16 rounded-xl bg-white overflow-hidden border border-neutral-200"
                    >
                      <SneakerImage src={img} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setPImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white text-xs flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  <select
                    onChange={(e) => {
                      if (e.target.value && pImages.length < 8) {
                        setPImages((prev) => [...prev, e.target.value]);
                      }
                      e.target.value = '';
                    }}
                    defaultValue=""
                    className="px-3 py-2 rounded-xl bg-white text-xs font-medium"
                  >
                    <option value="">+ Add from Safqa Studio Library</option>
                    {STUDIO_SNEAKER_IMAGES.map((item) => (
                      <option key={item.url} value={item.url}>
                        {item.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
                    <input
                      type="url"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="Or paste image URL..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (imageUrlInput.trim() && pImages.length < 8) {
                          setPImages((prev) => [...prev, imageUrlInput.trim()]);
                          setImageUrlInput('');
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-white text-xs font-semibold cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-5 text-xs font-semibold text-[#111114]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pFeatured}
                    onChange={(e) => setPFeatured(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>Featured</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pBestSeller}
                    onChange={(e) => setPBestSeller(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>Best Seller</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pActive}
                    onChange={(e) => setPActive(e.target.checked)}
                    className="accent-[#DF1B33]"
                  />
                  <span>Active on Storefront</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingProduct ? 'Saving...' : editingProductId ? 'Update Sneaker' : 'Create Sneaker'}
              </button>
            </form>
          )}

          {/* Product List */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="bg-white rounded-3xl p-4 border border-neutral-100 shadow-xs flex gap-4 items-center"
              >
                <div className="w-20 h-16 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
                  <SneakerImage
                    src={prod.images[0] || ''}
                    alt={prod.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-display font-bold text-sm text-[#111114] truncate">
                    {prod.name}
                  </h3>
                  <p className="text-xs text-neutral-500 tabular-nums">
                    {prod.category} · $ {prod.price} · Stock: {prod.stock}
                  </p>
                  <div className="flex items-center gap-3 mt-2">
                    <button
                      type="button"
                      onClick={() => openEditProductForm(prod)}
                      className="text-xs font-semibold text-[#111114] hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteProductAdmin(prod.id);
                        await refreshCatalog();
                        showToast('Product deleted.', 'info');
                      }}
                      className="text-xs font-semibold text-neutral-400 hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderFilter(st)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    orderFilter === st
                      ? 'bg-[#DF1B33] text-white'
                      : 'bg-[#F5F5F7] text-neutral-600'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center text-sm text-neutral-500">
              No orders in this status yet.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-sm text-[#111114]">
                        {ord.orderNumber}
                      </span>
                      <StatusLabel status={ord.status} />
                    </div>
                    <p className="text-sm font-semibold text-[#111114]">
                      {ord.customerName} ({ord.customerEmail})
                    </p>
                    <p className="text-xs text-neutral-500">
                      {ord.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join(', ')}
                    </p>
                    <p className="text-xs text-neutral-400">
                      Ship to: {ord.shippingAddress.street}, {ord.shippingAddress.city} ·{' '}
                      {ord.paymentSummary}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-display font-extrabold text-lg text-[#DF1B33] tabular-nums">
                      $ {ord.total}
                    </span>
                    <select
                      value={ord.status}
                      onChange={async (e) => {
                        await updateOrderStatusAdmin(ord.id, e.target.value as OrderStatus);
                        await loadAdminRecords();
                        showToast(`Order ${ord.orderNumber} updated.`, 'success');
                      }}
                      className="px-4 py-2 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#111114] cursor-pointer"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CUSTOMERS & SUPPORT */}
      {tab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
            <h2 className="font-display font-bold text-lg text-[#111114]">
              Registered Customers ({adminUsers.length})
            </h2>
            <div className="divide-y divide-neutral-100">
              {adminUsers.map((u) => (
                <div key={u.uid} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-[#111114]">{u.displayName}</p>
                    <p className="text-xs text-neutral-500">{u.email}</p>
                  </div>
                  <span className="text-xs font-semibold text-neutral-600 uppercase">
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4">
            <h2 className="font-display font-bold text-lg text-[#111114]">
              Customer Support Tickets ({tickets.length})
            </h2>
            {tickets.length === 0 ? (
              <p className="text-sm text-neutral-500">No open support inquiries.</p>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div key={t.id} className="p-4 rounded-2xl bg-[#F5F5F7] space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{t.subject}</span>
                      <span className="text-[#DF1B33]">{t.status}</span>
                    </div>
                    <p className="text-xs text-neutral-600">{t.message}</p>
                    <p className="text-[11px] text-neutral-400">{t.email}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: OFFERS & STORE CONFIG */}
      {tab === 'offers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={handleSaveOffer}
              className="bg-[#F5F5F7] rounded-3xl p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg text-[#111114]">
                Create Promotional Offer / Banner
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={oTitle}
                  onChange={(e) => setOTitle(e.target.value)}
                  placeholder="Offer Title (e.g. Summer Drop)"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  value={oSubtitle}
                  onChange={(e) => setOSubtitle(e.target.value)}
                  placeholder="Subtitle"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={oCode}
                  onChange={(e) => setOCode(e.target.value)}
                  placeholder="Promo Code (e.g. RUN15)"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm uppercase"
                />
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={oDiscount}
                  onChange={(e) => setODiscount(e.target.value)}
                  placeholder="Discount %"
                  className="px-4 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                />
                <select
                  value={oCategory}
                  onChange={(e) => setOCategory(e.target.value as 'All' | SneakerCategory)}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                >
                  <option value="All">All</option>
                  <option value="Running">Running</option>
                  <option value="Lifestyle">Lifestyle</option>
                  <option value="Gym">Gym</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={oProductId}
                  onChange={(e) => setOProductId(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      Link: {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={oBannerImage}
                  onChange={(e) => setOBannerImage(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                >
                  {STUDIO_SNEAKER_IMAGES.map((img) => (
                    <option key={img.url} value={img.url}>
                      Banner: {img.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={savingOffer}
                className="px-6 py-2.5 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer"
              >
                {savingOffer ? 'Saving...' : 'Publish Offer'}
              </button>
            </form>

            <div className="space-y-3">
              {offers.map((o: Offer) => (
                <div
                  key={o.id}
                  className="bg-white rounded-2xl p-4 border border-neutral-100 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-bold text-sm text-[#111114]">
                      {o.title} {o.code ? `· Code: ${o.code} (${o.discountPercent}%)` : ''}
                    </p>
                    <p className="text-xs text-neutral-500">{o.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteOfferAdmin(o.id);
                      await refreshCatalog();
                      showToast('Offer deleted.', 'info');
                    }}
                    className="p-2 rounded-full hover:bg-red-50 text-neutral-400 hover:text-[#DF1B33] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-4 h-fit">
            <h2 className="font-display font-bold text-lg text-[#111114]">
              Shipping & Catalog Settings
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  Standard Shipping Fee ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={shippingFeeInput}
                  onChange={(e) => setShippingFeeInput(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  Free Shipping Threshold ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={freeThresholdInput}
                  onChange={(e) => setFreeThresholdInput(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await updateStoreConfigAdmin({
                    ...storeConfig,
                    shippingFee: Number(shippingFeeInput) || 20,
                    freeShippingThreshold: Number(freeThresholdInput) || 350,
                    seeded: catalogSeeded,
                  });
                  await refreshCatalog();
                  showToast(
                    lang === 'ar' ? 'تم حفظ إعدادات الشحن.' : 'Store shipping settings updated.',
                    'success'
                  );
                }}
                className="w-full py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'حفظ إعدادات المتجر' : 'Save Store Settings'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: BRANDING, LOGO & CUSTOM EN/AR FONTS */}
      {tab === 'branding' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Store Name & Logo Editor */}
          <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#DF1B33]" />
                <span>
                  {lang === 'ar' ? 'اسم المتجر والشعار (Logo)' : 'Store Name & Brand Logo'}
                </span>
              </h2>
            </div>

            <div className="p-5 rounded-2xl bg-[#F5F5F7] flex items-center justify-center">
              <BrandLogo size="md" showSubtitle />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {lang === 'ar' ? 'اسم المتجر (EN)' : 'Brand Name (English)'}
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={brandNameEn}
                  onChange={(e) => setBrandNameEn(e.target.value)}
                  placeholder="Safqa"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {lang === 'ar' ? 'اسم المتجر (عربي)' : 'Brand Name (Arabic)'}
                </label>
                <input
                  type="text"
                  maxLength={60}
                  dir="rtl"
                  value={brandNameAr}
                  onChange={(e) => setBrandNameAr(e.target.value)}
                  placeholder="صفقة"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-sm font-semibold"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neutral-500">
                  {lang === 'ar' ? 'شعار الموقع (صورة أو رابط)' : 'Custom Logo Image (Upload or URL)'}
                </label>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="text-xs font-semibold text-[#DF1B33] hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'استعادة الشعار الافتراضي' : 'Reset to Default'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer hover:bg-neutral-800">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {assetUploadPct?.startsWith('logo:')
                      ? `${lang === 'ar' ? 'جاري الرفع' : 'Uploading'} ${assetUploadPct.split(':')[1]}%`
                      : lang === 'ar'
                      ? 'رفع صورة الشعار'
                      : 'Upload Logo File'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const url = await uploadStoreAsset(file, 'branding', (pct) =>
                          setAssetUploadPct(`logo:${pct}`)
                        );
                        setLogoUrl(url);
                        showToast(
                          lang === 'ar' ? 'تم رفع الشعار بنجاح.' : 'Logo uploaded to Storage.',
                          'success'
                        );
                      } catch {
                        showToast(
                          lang === 'ar'
                            ? 'تعذر الرفع إلى Storage — تأكد من نشر storage.rules أو استخدم رابطاً مباشراً.'
                            : 'Storage upload failed. Check storage.rules or paste an image URL.',
                          'error'
                        );
                      } finally {
                        setAssetUploadPct(null);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>

                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder={lang === 'ar' ? 'أو الصق رابط صورة الشعار...' : 'Or paste logo image URL...'}
                  className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl bg-[#F5F5F7] text-xs"
                />
              </div>
            </div>
          </div>

          {/* Custom Arabic & English Font Uploaders */}
          <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-neutral-100 shadow-xs space-y-5">
            <h2 className="font-display font-bold text-lg text-[#111114] flex items-center gap-2">
              <Type className="w-5 h-5 text-[#DF1B33]" />
              <span>
                {lang === 'ar' ? 'الخطوط المخصصة (عربي / إنجليزي)' : 'Custom Typography (AR & EN)'}
              </span>
            </h2>

            {/* Arabic Font Section */}
            <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111114]">
                  {lang === 'ar' ? 'خط اللغة العربية' : 'Arabic Language Font (.woff2 / .ttf / .otf)'}
                </span>
                {arabicFontUrl && (
                  <button
                    type="button"
                    onClick={() => setArabicFontUrl('')}
                    className="text-[11px] font-semibold text-[#DF1B33] hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'إزالة الملف' : 'Clear file'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={arabicFontName}
                  onChange={(e) => setArabicFontName(e.target.value)}
                  placeholder="Cairo"
                  className="px-3.5 py-2 rounded-xl bg-white text-xs font-semibold"
                />
                <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#111114] text-white text-xs font-semibold cursor-pointer hover:bg-neutral-800">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {assetUploadPct?.startsWith('ar:')
                      ? `${assetUploadPct.split(':')[1]}%`
                      : lang === 'ar'
                      ? 'رفع ملف خط عربي'
                      : 'Upload Arabic Font'}
                  </span>
                  <input
                    type="file"
                    accept=".woff2,.woff,.ttf,.otf,font/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const url = await uploadStoreAsset(file, 'fonts', (pct) =>
                          setAssetUploadPct(`ar:${pct}`)
                        );
                        setArabicFontUrl(url);
                        if (!arabicFontName.trim()) {
                          setArabicFontName(file.name.replace(/\.[^.]+$/, ''));
                        }
                        showToast(
                          lang === 'ar' ? 'تم رفع الخط العربي بنجاح.' : 'Arabic font uploaded.',
                          'success'
                        );
                      } catch {
                        showToast(
                          lang === 'ar'
                            ? 'تعذر رفع ملف الخط. تأكد من قواعد Storage أو الصق رابط الخط.'
                            : 'Font upload failed. Check storage.rules or paste a font URL.',
                          'error'
                        );
                      } finally {
                        setAssetUploadPct(null);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>

              <input
                type="url"
                value={arabicFontUrl}
                onChange={(e) => setArabicFontUrl(e.target.value)}
                placeholder={lang === 'ar' ? 'رابط ملف الخط العربي (.woff2 / .ttf)...' : 'Arabic font file URL (.woff2 / .ttf)...'}
                className="w-full px-3.5 py-2 rounded-xl bg-white text-xs"
              />
              <p dir="rtl" className="text-xs text-neutral-600 bg-white/80 rounded-xl px-3 py-2">
                معاينة العربية: {brandNameAr || 'صفقة'} — أحذية رياضية أصلية بتصميم عصري 2025
              </p>
            </div>

            {/* English Font Section */}
            <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111114]">
                  {lang === 'ar' ? 'خط اللغة الإنجليزية' : 'English Language Font (.woff2 / .ttf / .otf)'}
                </span>
                {englishFontUrl && (
                  <button
                    type="button"
                    onClick={() => setEnglishFontUrl('')}
                    className="text-[11px] font-semibold text-[#DF1B33] hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'إزالة الملف' : 'Clear file'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={englishFontName}
                  onChange={(e) => setEnglishFontName(e.target.value)}
                  placeholder="Outfit"
                  className="px-3.5 py-2 rounded-xl bg-white text-xs font-semibold"
                />
                <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#111114] text-white text-xs font-semibold cursor-pointer hover:bg-neutral-800">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {assetUploadPct?.startsWith('en:')
                      ? `${assetUploadPct.split(':')[1]}%`
                      : lang === 'ar'
                      ? 'رفع ملف خط إنجليزي'
                      : 'Upload English Font'}
                  </span>
                  <input
                    type="file"
                    accept=".woff2,.woff,.ttf,.otf,font/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const url = await uploadStoreAsset(file, 'fonts', (pct) =>
                          setAssetUploadPct(`en:${pct}`)
                        );
                        setEnglishFontUrl(url);
                        if (!englishFontName.trim()) {
                          setEnglishFontName(file.name.replace(/\.[^.]+$/, ''));
                        }
                        showToast(
                          lang === 'ar' ? 'تم رفع الخط الإنجليزي بنجاح.' : 'English font uploaded.',
                          'success'
                        );
                      } catch {
                        showToast(
                          lang === 'ar'
                            ? 'تعذر رفع ملف الخط. تأكد من قواعد Storage أو الصق رابط الخط.'
                            : 'Font upload failed. Check storage.rules or paste a font URL.',
                          'error'
                        );
                      } finally {
                        setAssetUploadPct(null);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>

              <input
                type="url"
                value={englishFontUrl}
                onChange={(e) => setEnglishFontUrl(e.target.value)}
                placeholder={lang === 'ar' ? 'رابط ملف الخط الإنجليزي (.woff2 / .ttf)...' : 'English font file URL (.woff2 / .ttf)...'}
                className="w-full px-3.5 py-2 rounded-xl bg-white text-xs"
              />
              <p dir="ltr" className="text-xs text-neutral-600 bg-white/80 rounded-xl px-3 py-2">
                English Preview: {brandNameEn || 'Safqa'} — Step Into Style 2025
              </p>
            </div>

            <button
              type="button"
              disabled={savingBranding}
              onClick={async () => {
                setSavingBranding(true);
                try {
                  await updateStoreConfigAdmin({
                    shippingFee: Number(shippingFeeInput) || storeConfig.shippingFee,
                    freeShippingThreshold:
                      Number(freeThresholdInput) || storeConfig.freeShippingThreshold,
                    seeded: catalogSeeded,
                    brandNameEn: brandNameEn.trim() || 'Safqa',
                    brandNameAr: brandNameAr.trim() || 'صفقة',
                    logoUrl: logoUrl.trim(),
                    arabicFontName: arabicFontName.trim() || 'Cairo',
                    arabicFontUrl: arabicFontUrl.trim(),
                    englishFontName: englishFontName.trim() || 'Outfit',
                    englishFontUrl: englishFontUrl.trim(),
                  });
                  await refreshCatalog();
                  showToast(
                    lang === 'ar'
                      ? 'تم حفظ الهوية والخطوط وتطبيقها على الموقع.'
                      : 'Branding & custom fonts saved and applied live.',
                    'success'
                  );
                } catch {
                  showToast(
                    lang === 'ar' ? 'فشل حفظ الهوية.' : 'Failed to save branding.',
                    'error'
                  );
                } finally {
                  setSavingBranding(false);
                }
              }}
              className="w-full py-3.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingBranding
                ? lang === 'ar'
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                ? 'حفظ الهوية والخطوط'
                : 'Save Branding & Fonts'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
