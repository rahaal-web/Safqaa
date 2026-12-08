import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  ImagePlus,
  Package,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useHistoryOverlay, useStore } from '../context/StoreContext';
import {
  deleteProductAdmin,
  fetchMerchantOrders,
  fetchMerchantProducts,
  saveMerchantProduct,
  uploadMerchantProductImage,
} from '../services/firestoreService';
import {
  MerchantOrder,
  Product,
  ProductAttributes,
  ProductColor,
} from '../types/store';
import { formatCartItemVariantParts, resolveCategoryFields } from '../utils/categoryFields';
import { StatusLabel } from './OrdersPage';
import { SneakerImage } from './SneakerImage';

type MerchantTab = 'products' | 'orders' | 'notifications';

export const MerchantDashboard: React.FC = () => {
  const {
    user,
    isActiveMerchant,
    merchantAccount,
    activeCategories,
    userNotifications,
    unreadNotificationsCount,
    markUserNotificationRead,
    refreshMerchantState,
    refreshCatalog,
    formatPrice,
    getCategoryLabel,
    navigate,
    goBack,
    showToast,
    isRtl,
    t,
  } = useStore();

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [tab, setTab] = useState<MerchantTab>('products');
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [myOrders, setMyOrders] = useState<MerchantOrder[]>([]);
  const [loading, setLoading] = useState(false);

  const allowedCategories = useMemo(
    () =>
      activeCategories.filter((c) =>
        merchantAccount?.allowedCategoryIds.includes(c.id)
      ),
    [activeCategories, merchantAccount?.allowedCategoryIds]
  );

  const loadMerchantWorkspace = useCallback(async () => {
    if (!user || !isActiveMerchant) return;
    setLoading(true);
    try {
      const [prods, orders] = await Promise.all([
        fetchMerchantProducts(user.uid),
        fetchMerchantOrders(user.uid),
      ]);
      setMyProducts(prods);
      setMyOrders(orders);
    } catch {
      showToast(
        isRtl ? 'تعذر تحميل بيانات لوحة التاجر.' : 'Failed to load merchant workspace.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [isActiveMerchant, isRtl, showToast, user]);

  useEffect(() => {
    void loadMerchantWorkspace();
  }, [loadMerchantWorkspace]);

  // Product Form State
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pCategoryId, setPCategoryId] = useState(allowedCategories[0]?.id || '');
  const [pSubcategory, setPSubcategory] = useState('');
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPrice, setPPrice] = useState('250');
  const [pComparePrice, setPComparePrice] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pSizes, setPSizes] = useState<string[]>([]);
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [pColors, setPColors] = useState<ProductColor[]>([]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#111114');
  const [pImages, setPImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [pDynamicAttrs, setPDynamicAttrs] = useState<Record<string, string>>({});
  const [savingProduct, setSavingProduct] = useState(false);

  const [deleteTargetProduct, setDeleteTargetProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  useHistoryOverlay('merchant-product-form', showProductForm, () =>
    setShowProductForm(false)
  );
  useHistoryOverlay('merchant-delete-confirm', Boolean(deleteTargetProduct), () =>
    setDeleteTargetProduct(null)
  );

  const selectedCategoryObj = useMemo(
    () => allowedCategories.find((c) => c.id === pCategoryId) || allowedCategories[0],
    [allowedCategories, pCategoryId]
  );

  const activeFields = useMemo(
    () =>
      resolveCategoryFields(
        selectedCategoryObj,
        selectedCategoryObj?.productType || 'general'
      ),
    [selectedCategoryObj]
  );

  const openNewProduct = () => {
    const defCat = allowedCategories[0];
    setEditingProduct(null);
    setPCategoryId(defCat?.id || '');
    setPSubcategory(defCat?.subcategories?.[0] || '');
    setPName('');
    setPSubtitle('');
    setPDescription('');
    setPBrand('');
    setPSku('');
    setPPrice('250');
    setPComparePrice('');
    setPStock('10');
    const sizesField = resolveCategoryFields(defCat, defCat?.productType || 'general').find(
      (f) => f.type === 'sizes' || f.id === 'sizes'
    );
    setPSizes(sizesField?.options?.slice(0, 3) || []);
    setPColors([]);
    setPImages([]);
    setPDynamicAttrs({});
    setShowProductForm(true);
  };

  const openEditProduct = (prod: Product) => {
    const source = prod.hasPendingEdit && prod.pendingEdit ? { ...prod, ...prod.pendingEdit } : prod;
    const matchedCat =
      allowedCategories.find((c) => c.id === source.categoryId || c.nameEn === source.category) ||
      allowedCategories[0];
    setEditingProduct(prod);
    setPCategoryId(matchedCat?.id || source.categoryId || '');
    setPSubcategory(source.subcategory || '');
    setPName(source.name || '');
    setPSubtitle(source.subtitle || '');
    setPDescription(source.description || '');
    setPBrand(source.brand || '');
    setPSku(source.sku || '');
    setPPrice(String(source.price ?? 100));
    setPComparePrice(source.compareAtPrice ? String(source.compareAtPrice) : '');
    setPStock(String(source.stock ?? 0));
    setPSizes(source.sizes || []);
    setPColors(source.colors || []);
    setPImages(source.images || []);
    const nextAttrs: Record<string, string> = {};
    if (source.attributes) {
      Object.entries(source.attributes).forEach(([k, v]) => {
        if (typeof v === 'string' && v.trim() && k !== 'customTypeId') {
          nextAttrs[k] = v;
        }
      });
    }
    setPDynamicAttrs(nextAttrs);
    setShowProductForm(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadPct(0);
    try {
      const url = await uploadMerchantProductImage(file, (pct) => setUploadPct(pct));
      setPImages((prev) => [...prev.slice(0, 7), url]);
      showToast(isRtl ? 'تم رفع الصورة بنجاح.' : 'Image uploaded.', 'success');
    } catch {
      showToast(
        isRtl ? 'تعذر رفع الصورة. حاول بصورة أصغر.' : 'Failed to upload image.',
        'error'
      );
    } finally {
      setUploadPct(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !merchantAccount) return;

    if (!selectedCategoryObj || !merchantAccount.allowedCategoryIds.includes(selectedCategoryObj.id)) {
      showToast(
        isRtl ? 'القسم المختار غير مصرح به لحسابك.' : 'Selected category is not allowed for your account.',
        'error'
      );
      return;
    }

    if (!pName.trim() || !pDescription.trim() || pImages.length === 0) {
      showToast(
        isRtl
          ? 'يرجى إدخال اسم المنتج والوصف وإضافة صورة واحدة على الأقل.'
          : 'Please enter product name, description, and at least 1 image.',
        'error'
      );
      return;
    }

    for (const field of activeFields) {
      if (!field.required) continue;
      if ((field.type === 'sizes' || field.id === 'sizes') && pSizes.length === 0) {
        showToast(
          isRtl ? `يرجى تحديد "${field.labelAr}".` : `Please select "${field.labelEn}".`,
          'error'
        );
        return;
      }
      if ((field.type === 'colors' || field.id === 'colors') && pColors.length === 0) {
        showToast(
          isRtl ? `يرجى إضافة لون واحد على الأقل.` : `Please add at least one color.`,
          'error'
        );
        return;
      }
      if ((field.type === 'brand' || field.id === 'brand') && !pBrand.trim()) {
        showToast(
          isRtl ? `حقل "${field.labelAr}" مطلوب.` : `"${field.labelEn}" is required.`,
          'error'
        );
        return;
      }
      if (
        field.type !== 'sizes' &&
        field.type !== 'colors' &&
        field.type !== 'brand' &&
        field.id !== 'brand' &&
        !pDynamicAttrs[field.id]?.trim()
      ) {
        showToast(
          isRtl ? `حقل "${field.labelAr}" مطلوب.` : `"${field.labelEn}" is required.`,
          'error'
        );
        return;
      }
    }

    const cleanAttributes: ProductAttributes = {
      customTypeId: selectedCategoryObj.productType || 'general',
    };
    Object.entries(pDynamicAttrs).forEach(([k, v]) => {
      if (v.trim()) cleanAttributes[k] = v.trim();
    });

    const isNew = !editingProduct;
    const existingApproved = Boolean(
      editingProduct && editingProduct.approvalStatus === 'approved'
    );
    const id =
      editingProduct?.id ||
      `merch-${user.uid.slice(0, 6)}-${Date.now().toString(36)}`;

    setSavingProduct(true);
    try {
      await saveMerchantProduct({
        product: {
          id,
          name: pName.trim(),
          subtitle:
            pSubtitle.trim() ||
            (isRtl ? selectedCategoryObj.nameAr : selectedCategoryObj.nameEn),
          description: pDescription.trim(),
          category: pSubcategory.trim() || selectedCategoryObj.nameEn,
          categoryId: selectedCategoryObj.id,
          subcategory: pSubcategory.trim(),
          brand: pBrand.trim(),
          sku: pSku.trim(),
          productType: selectedCategoryObj.productType || 'general',
          attributes: cleanAttributes,
          status: editingProduct?.status || 'draft',
          availability: Number(pStock) > 0 ? 'in_stock' : 'out_of_stock',
          sortOrder: editingProduct?.sortOrder ?? 100,
          price: Math.max(1, Number(pPrice) || 100),
          compareAtPrice: Math.max(0, Number(pComparePrice) || 0),
          stock: Math.max(0, Math.floor(Number(pStock) || 0)),
          images: pImages,
          colors: pColors,
          sizes: pSizes,
          featured: false,
          bestSeller: false,
          active: existingApproved,
          soldCount: editingProduct?.soldCount ?? 0,
          isDemo: false,
          merchantId: user.uid,
          merchantName: merchantAccount.storeName,
          merchantActive: true,
          approvalStatus: existingApproved ? 'approved' : 'pending',
        },
        isNew,
        existingApproved,
      });

      await Promise.all([loadMerchantWorkspace(), refreshCatalog()]);
      setShowProductForm(false);
      showToast(
        existingApproved
          ? isRtl
            ? 'تم إرسال التعديلات للمراجعة — النسخة المعتمدة تظل ظاهرة حتى الموافقة.'
            : 'Edit submitted for admin review; existing product stays live meanwhile.'
          : isRtl
          ? 'تم إرسال المنتج للمراجعة وسيظهر بعد موافقة الإدارة.'
          : 'Product submitted for admin approval.',
        'success'
      );
    } catch {
      showToast(
        isRtl
          ? 'تعذر حفظ المنتج. تحقق من الحقول والأقسام المصرحة.'
          : 'Failed to save product.',
        'error'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetProduct) return;
    setDeletingProduct(true);
    try {
      await deleteProductAdmin(deleteTargetProduct.id);
      setDeleteTargetProduct(null);
      await Promise.all([loadMerchantWorkspace(), refreshCatalog()]);
      showToast(isRtl ? 'تم حذف المنتج.' : 'Product deleted.', 'info');
    } catch {
      showToast(isRtl ? 'تعذر حذف المنتج.' : 'Failed to delete product.', 'error');
    } finally {
      setDeletingProduct(false);
    }
  };

  if (!user || !isActiveMerchant || !merchantAccount) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-red-50 text-[#DF1B33] mx-auto flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-2xl text-[#111114]">
          {isRtl ? 'لوحة التاجر للمعتمدين فقط' : 'Approved Merchants Only'}
        </h1>
        <p className="text-sm text-neutral-500">
          {isRtl
            ? 'هذه الصفحة متاحة للتجار النشطين فقط بعد موافقة الإدارة.'
            : 'This workspace is only available to active approved merchants.'}
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('sell')}
            className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-semibold cursor-pointer"
          >
            {t.profile.sellOnSafqa}
          </button>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-6 py-3 rounded-full border border-neutral-200 text-sm font-semibold cursor-pointer"
          >
            {t.nav.home}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.product.back}</span>
          </button>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111114] flex items-center gap-2">
              <Store className="w-6 h-6 text-[#DF1B33]" />
              <span>{merchantAccount.storeName}</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              {isRtl ? 'تاجر نشط' : 'Active Merchant'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
            <span>{isRtl ? 'الأقسام المسموحة:' : 'Allowed categories:'}</span>
            {allowedCategories.map((c) => (
              <span
                key={c.id}
                className="px-2 py-0.5 rounded-md bg-[#F5F5F7] text-[#111114] font-semibold"
              >
                {isRtl ? c.nameAr : c.nameEn}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void Promise.all([loadMerchantWorkspace(), refreshMerchantState()])}
          className="px-4 py-2 rounded-full border border-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#F5F5F7] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isRtl ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {/* Merchant Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer ${
            tab === 'products'
              ? 'bg-[#111114] text-white'
              : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>
            {isRtl ? `منتجاتي (${myProducts.length})` : `My Products (${myProducts.length})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer ${
            tab === 'orders'
              ? 'bg-[#111114] text-white'
              : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>
            {isRtl ? `طلبات منتجاتي (${myOrders.length})` : `My Orders (${myOrders.length})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('notifications')}
          className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer ${
            tab === 'notifications'
              ? 'bg-[#111114] text-white'
              : 'bg-[#F5F5F7] text-neutral-700 hover:bg-neutral-200'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>{isRtl ? 'الإشعارات' : 'Notifications'}</span>
          {unreadNotificationsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#DF1B33] text-white text-[10px] font-bold tabular-nums">
              {unreadNotificationsCount}
            </span>
          )}
        </button>
      </div>

      {/* TAB: PRODUCTS */}
      {tab === 'products' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-neutral-500">
              {isRtl
                ? 'أي منتج جديد أو تعديل على منتج معتمد يمر بمراجعة الإدارة قبل الظهور للعملاء.'
                : 'New products and edits to approved products are reviewed by Admin before going live.'}
            </p>
            <button
              type="button"
              disabled={allowedCategories.length === 0}
              onClick={openNewProduct}
              className="px-5 py-2.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{isRtl ? 'إضافة منتج جديد' : 'Add Product'}</span>
            </button>
          </div>

          {showProductForm && (
            <form
              onSubmit={(e) => void handleSave(e)}
              className="bg-[#F5F5F7] rounded-3xl p-5 sm:p-6 border border-neutral-200 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-lg text-[#111114]">
                  {editingProduct
                    ? isRtl
                      ? 'تعديل المنتج'
                      : 'Edit Product'
                    : isRtl
                    ? 'إضافة منتج جديد'
                    : 'New Product'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="text-xs font-semibold text-neutral-500 hover:text-[#111114] cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
              </div>

              {editingProduct?.approvalStatus === 'approved' && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-800 flex items-start gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {isRtl
                      ? 'هذا المنتج معتمد وظاهر حالياً للعملاء. أي تعديل سيبقى بانتظار موافقة الإدارة مع بقاء النسخة القديمة ظاهرة.'
                      : 'This product is currently live. Your changes will remain pending Admin review while the live version stays visible.'}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isRtl ? 'القسم (المسموح لك) *' : 'Allowed Category *'}
                  </label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPCategoryId(nextId);
                      const nextCat = allowedCategories.find((c) => c.id === nextId);
                      setPSubcategory(nextCat?.subcategories?.[0] || '');
                      setPDynamicAttrs({});
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm font-bold"
                  >
                    {allowedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isRtl ? c.nameAr : c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isRtl ? 'القسم الفرعي' : 'Subcategory'}
                  </label>
                  <input
                    type="text"
                    list="merchant-subcat-list"
                    value={pSubcategory}
                    onChange={(e) => setPSubcategory(e.target.value)}
                    placeholder={isRtl ? 'اختياري' : 'Optional'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm"
                  />
                  <datalist id="merchant-subcat-list">
                    {(selectedCategoryObj?.subcategories || []).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="MER-001"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder={isRtl ? 'اسم المنتج *' : 'Product Name *'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
                <input
                  type="text"
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  placeholder={isRtl ? 'وصف مختصر' : 'Short subtitle'}
                  className="px-4 py-2.5 rounded-xl bg-white text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isRtl ? 'السعر (EGP) *' : 'Price (EGP) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isRtl ? 'السعر قبل الخصم' : 'Compare Price'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pComparePrice}
                    onChange={(e) => setPComparePrice(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isRtl ? 'المخزون *' : 'Stock *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white text-sm tabular-nums"
                  />
                </div>
              </div>

              <textarea
                rows={3}
                required
                value={pDescription}
                onChange={(e) => setPDescription(e.target.value)}
                placeholder={isRtl ? 'الوصف الكامل للمنتج *' : 'Full description *'}
                className="w-full px-4 py-3 rounded-xl bg-white text-sm"
              />

              {/* Category-specific fields */}
              {activeFields.length > 0 && (
                <div className="bg-white rounded-2xl p-4 space-y-3 border border-neutral-200/80">
                  <p className="text-xs font-bold text-[#111114]">
                    {isRtl ? 'حقول القسم المختار' : 'Category Fields'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeFields
                      .filter((f) => f.type !== 'sizes' && f.type !== 'colors')
                      .map((field) => {
                        const label = isRtl ? field.labelAr : field.labelEn;
                        if (field.type === 'brand' || field.id === 'brand') {
                          return (
                            <div key={field.id}>
                              <label className="text-xs font-semibold text-neutral-500 block mb-1">
                                {label}
                                {field.required ? ' *' : ''}
                              </label>
                              <input
                                type="text"
                                value={pBrand}
                                onChange={(e) => setPBrand(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                              />
                            </div>
                          );
                        }
                        if (field.type === 'select') {
                          return (
                            <div key={field.id}>
                              <label className="text-xs font-semibold text-neutral-500 block mb-1">
                                {label}
                                {field.required ? ' *' : ''}
                              </label>
                              <select
                                value={pDynamicAttrs[field.id] || ''}
                                onChange={(e) =>
                                  setPDynamicAttrs((prev) => ({
                                    ...prev,
                                    [field.id]: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs font-semibold"
                              >
                                <option value="">{isRtl ? 'اختر...' : 'Select...'}</option>
                                {(field.options || []).map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        }
                        return (
                          <div key={field.id}>
                            <label className="text-xs font-semibold text-neutral-500 block mb-1">
                              {label}
                              {field.required ? ' *' : ''}
                            </label>
                            <input
                              type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                              value={pDynamicAttrs[field.id] || ''}
                              onChange={(e) =>
                                setPDynamicAttrs((prev) => ({
                                  ...prev,
                                  [field.id]: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] text-xs"
                            />
                          </div>
                        );
                      })}
                  </div>

                  {activeFields
                    .filter((f) => f.type === 'sizes' || f.id === 'sizes')
                    .map((sizesField) => (
                      <div key={sizesField.id} className="space-y-1.5 pt-1 border-t border-neutral-100">
                        <span className="text-xs font-semibold text-neutral-600 block">
                          {isRtl ? sizesField.labelAr : sizesField.labelEn}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from(new Set([...(sizesField.options || []), ...pSizes])).map((sz) => {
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
                                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                                  selected ? 'bg-[#111114] text-white' : 'bg-[#F5F5F7] text-neutral-700'
                                }`}
                              >
                                {sz}
                              </button>
                            );
                          })}
                          <div className="inline-flex items-center gap-1 bg-[#F5F5F7] px-2.5 py-1 rounded-xl">
                            <input
                              type="text"
                              value={customSizeInput}
                              onChange={(e) => setCustomSizeInput(e.target.value)}
                              placeholder={isRtl ? 'خيار مخصص' : 'Custom'}
                              className="text-xs w-20 bg-transparent focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!customSizeInput.trim()) return;
                                setPSizes((prev) =>
                                  Array.from(new Set([...prev, customSizeInput.trim()]))
                                );
                                setCustomSizeInput('');
                              }}
                              className="text-xs font-bold text-[#DF1B33] cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}

                  {activeFields
                    .filter((f) => f.type === 'colors' || f.id === 'colors')
                    .map((colorsField) => (
                      <div key={colorsField.id} className="space-y-1.5 pt-1 border-t border-neutral-100">
                        <span className="text-xs font-semibold text-neutral-600 block">
                          {isRtl ? colorsField.labelAr : colorsField.labelEn}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {pColors.map((col, idx) => (
                            <span
                              key={`${col.name}-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F5F5F7] text-xs font-semibold"
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-black/10"
                                style={{ backgroundColor: col.hex }}
                              />
                              <span>{col.name}</span>
                              <button
                                type="button"
                                onClick={() => setPColors((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-neutral-400 hover:text-[#DF1B33] cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <div className="inline-flex items-center gap-1.5 bg-[#F5F5F7] px-2.5 py-1 rounded-xl">
                            <input
                              type="color"
                              value={newColorHex}
                              onChange={(e) => setNewColorHex(e.target.value)}
                              className="w-5 h-5 rounded cursor-pointer border-0"
                            />
                            <input
                              type="text"
                              value={newColorName}
                              onChange={(e) => setNewColorName(e.target.value)}
                              placeholder={isRtl ? 'اسم اللون' : 'Color'}
                              className="text-xs w-20 bg-transparent focus:outline-none"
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
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Product Images */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-neutral-600">
                    {isRtl ? `صور المنتج (${pImages.length}/8) *` : `Images (${pImages.length}/8) *`}
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadPct !== null
                        ? `${isRtl ? 'رفع' : 'Uploading'} ${uploadPct}%`
                        : isRtl
                        ? 'رفع صورة'
                        : 'Upload Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImage}
                      className="hidden"
                    />
                  </label>
                </div>

                {pImages.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {pImages.map((img, idx) => (
                      <div
                        key={`${img}-${idx}`}
                        className="relative w-20 h-16 rounded-xl bg-white overflow-hidden border border-neutral-200"
                      >
                        <SneakerImage src={img} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 end-1 w-5 h-5 rounded-full bg-black/70 text-white text-xs flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder={isRtl ? 'أو الصق رابط صورة مباشر...' : 'Or paste image URL...'}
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

              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-3 rounded-full bg-[#DF1B33] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {savingProduct
                  ? t.auth.pleaseWait
                  : editingProduct
                  ? isRtl
                    ? 'حفظ وإرسال للمراجعة'
                    : 'Save & Submit for Review'
                  : isRtl
                  ? 'إضافة المنتج للمراجعة'
                  : 'Submit Product for Review'}
              </button>
            </form>
          )}

          {myProducts.length === 0 ? (
            <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center space-y-3">
              <Package className="w-10 h-10 text-neutral-400 mx-auto" />
              <p className="text-sm font-semibold text-neutral-600">
                {isRtl ? 'لم تقم بإضافة منتجات بعد.' : 'You have not added any products yet.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myProducts.map((prod) => {
                const st = prod.approvalStatus || (prod.active ? 'approved' : 'pending');
                return (
                  <div
                    key={prod.id}
                    className="bg-white rounded-3xl p-4 border border-neutral-100 shadow-xs space-y-3 flex flex-col justify-between"
                  >
                    <div className="flex gap-3.5 items-start">
                      <div className="w-20 h-16 rounded-2xl bg-[#F5F5F7] overflow-hidden shrink-0">
                        <SneakerImage
                          src={prod.images[0] || ''}
                          alt={prod.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <h3 className="font-display font-bold text-sm text-[#111114] truncate">
                          {prod.name}
                        </h3>
                        <p className="text-xs text-neutral-500 truncate">
                          {getCategoryLabel(prod.categoryId || prod.category)} · {formatPrice(prod.price)}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                              st === 'approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : st === 'rejected'
                                ? 'bg-red-50 text-[#DF1B33]'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {st === 'approved' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : st === 'rejected' ? (
                              <XCircle className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            <span>
                              {st === 'approved'
                                ? isRtl
                                  ? 'مقبول'
                                  : 'Approved'
                                : st === 'rejected'
                                ? isRtl
                                  ? 'مرفوض'
                                  : 'Rejected'
                                : isRtl
                                ? 'في انتظار الموافقة'
                                : 'Pending Approval'}
                            </span>
                          </span>

                          {prod.hasPendingEdit && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                              {isRtl ? 'تعديل قيد المراجعة' : 'Edit Pending'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {prod.rejectionReason && (
                      <div className="rounded-xl bg-red-50 border border-red-100 p-2.5 text-[11px] font-medium text-[#DF1B33] flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {isRtl ? 'سبب الرفض: ' : 'Reason: '}
                          {prod.rejectionReason}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-xs">
                      <span className="text-neutral-500 tabular-nums">
                        {isRtl ? `المخزون: ${prod.stock}` : `Stock: ${prod.stock}`}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          className="font-semibold text-[#111114] hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetProduct(prod)}
                          className="font-semibold text-neutral-400 hover:text-[#DF1B33] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'حذف' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: MERCHANT ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-neutral-400 mx-auto" />
              <p className="text-sm font-semibold text-neutral-600">
                {isRtl ? 'لا توجد طلبات لمنتجاتك حتى الآن.' : 'No orders for your products yet.'}
              </p>
            </div>
          ) : (
            myOrders.map((mo) => (
              <div
                key={mo.id}
                className="bg-white rounded-3xl p-5 border border-neutral-100 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-sm text-[#111114]">
                      {mo.orderNumber}
                    </span>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {mo.customerName}
                      {mo.city ? ` · ${mo.city}` : ''}
                    </p>
                  </div>
                  <StatusLabel status={mo.status} />
                </div>

                <div className="divide-y divide-neutral-100">
                  {mo.items.map((item, idx) => {
                    const vp = formatCartItemVariantParts(item, isRtl);
                    const meta = [
                      vp.showSize ? vp.sizeText : '',
                      vp.showColor ? vp.colorName : '',
                      `× ${item.quantity}`,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <div key={`${mo.id}-${idx}`} className="py-2.5 flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-[#F5F5F7] overflow-hidden shrink-0">
                          <SneakerImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-xs sm:text-sm text-[#111114] truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-neutral-500">{meta}</p>
                        </div>
                        <span className="font-bold text-xs sm:text-sm text-[#111114] tabular-nums">
                          {mo.currencySymbol ? `${mo.currencySymbol} ` : ''}
                          {item.price * item.quantity}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-neutral-100 flex justify-between items-center text-xs sm:text-sm">
                  <span className="text-neutral-500">
                    {isRtl ? 'إجمالي منتجاتك في الطلب' : 'Your items subtotal'}
                  </span>
                  <span className="font-display font-extrabold text-[#DF1B33] tabular-nums">
                    {mo.currencySymbol ? `${mo.currencySymbol} ${mo.subtotal}` : formatPrice(mo.subtotal)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="space-y-3">
          {userNotifications.length === 0 ? (
            <div className="bg-[#F5F5F7] rounded-3xl p-10 text-center space-y-2">
              <Bell className="w-10 h-10 text-neutral-400 mx-auto" />
              <p className="text-sm text-neutral-500">
                {isRtl ? 'لا توجد إشعارات حالياً.' : 'No notifications yet.'}
              </p>
            </div>
          ) : (
            userNotifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.read) void markUserNotificationRead(n.id);
                }}
                className={`w-full text-start p-4 rounded-2xl border transition-colors cursor-pointer ${
                  n.read
                    ? 'bg-white border-neutral-100 text-neutral-600'
                    : 'bg-red-50/40 border-[#DF1B33]/30 text-[#111114]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm">{isRtl ? n.titleAr : n.titleEn}</p>
                  {!n.read && (
                    <span className="px-2 py-0.5 rounded-full bg-[#DF1B33] text-white text-[10px] font-bold">
                      {isRtl ? 'جديد' : 'New'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                  {isRtl ? n.messageAr : n.messageEn}
                </p>
              </button>
            ))
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetProduct && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTargetProduct(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full bg-white rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-[#111114]">
              {isRtl ? 'تأكيد حذف المنتج' : 'Delete Product'}
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600">
              {isRtl
                ? `هل تريد حذف "${deleteTargetProduct.name}" نهائياً؟`
                : `Permanently delete "${deleteTargetProduct.name}"?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetProduct(null)}
                className="px-4 py-2 rounded-full bg-[#F5F5F7] text-xs font-semibold cursor-pointer"
              >
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletingProduct}
                onClick={() => void confirmDelete()}
                className="px-5 py-2 rounded-full bg-[#DF1B33] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deletingProduct
                  ? t.auth.pleaseWait
                  : isRtl
                  ? 'حذف'
                  : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
