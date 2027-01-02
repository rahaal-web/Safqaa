import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  ImagePlus,
  MapPin,
  Package,
  Play,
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
import { extractFirebaseErrorDetails } from '../lib/firebase';
import {
  deleteProductAdmin,
  diagnoseMerchantProductWriteFailure,
  fetchMerchantOrders,
  fetchMerchantPendingEdits,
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
import { getCanonicalYouTubeUrl, parseYouTubeUrl } from '../utils/youtube';
import { StatusLabel } from './OrdersPage';
import { ProductDeleteConfirmModal } from './ProductDeleteConfirmModal';
import { SneakerImage } from './SneakerImage';

type MerchantTab = 'products' | 'orders' | 'notifications';

export const MerchantDashboard: React.FC = () => {
  const {
    user,
    userProfile,
    isAdmin,
    isActiveMerchant,
    merchantAccount,
    categories,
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

  const normalizedAllowedIds = useMemo(
    () =>
      (merchantAccount?.allowedCategoryIds || [])
        .map((id) => id.trim())
        .filter(Boolean),
    [merchantAccount?.allowedCategoryIds]
  );

  const allowedCategories = useMemo(
    () =>
      activeCategories.filter((c) => normalizedAllowedIds.includes(c.id.trim())),
    [activeCategories, normalizedAllowedIds]
  );

  const inactiveAllowedCategories = useMemo(
    () =>
      categories.filter(
        (c) => !c.active && normalizedAllowedIds.includes(c.id.trim())
      ),
    [categories, normalizedAllowedIds]
  );

  const loadMerchantWorkspace = useCallback(async () => {
    if (!user || !isActiveMerchant) return;
    setLoading(true);
    try {
      const [prods, orders, pendingMap] = await Promise.all([
        fetchMerchantProducts(user.uid),
        fetchMerchantOrders(user.uid),
        fetchMerchantPendingEdits(user.uid),
      ]);
      setMyProducts(
        prods.map((p) => {
          const pe = pendingMap[p.id];
          return pe ? { ...p, pendingEdit: pe } : p;
        })
      );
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
  const [pYoutubeUrl, setPYoutubeUrl] = useState('');
  const [pYoutubeError, setPYoutubeError] = useState('');
  const [pDynamicAttrs, setPDynamicAttrs] = useState<Record<string, string>>({});
  const [savingProduct, setSavingProduct] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [diagnosticJson, setDiagnosticJson] = useState<string | null>(null);

  const [deleteTargetProduct, setDeleteTargetProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  useHistoryOverlay('merchant-product-form', showProductForm, () =>
    setShowProductForm(false)
  );

  useEffect(() => {
    if (
      allowedCategories.length > 0 &&
      !allowedCategories.some((c) => c.id === pCategoryId)
    ) {
      setPCategoryId(allowedCategories[0].id);
    }
  }, [allowedCategories, pCategoryId]);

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
    setFormError(null);
    setDiagnosticJson(null);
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
    setPYoutubeUrl('');
    setPYoutubeError('');
    setPDynamicAttrs({});
    setShowProductForm(true);
    window.scrollTo(0, 0);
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
    setPYoutubeUrl(
      source.youtube_url ||
        (source.youtubeVideoId ? getCanonicalYouTubeUrl(source.youtubeVideoId) : '')
    );
    setPYoutubeError('');
    const nextAttrs: Record<string, string> = {};
    if (source.attributes) {
      Object.entries(source.attributes).forEach(([k, v]) => {
        if (typeof v === 'string' && v.trim() && k !== 'customTypeId') {
          nextAttrs[k] = v;
        }
      });
    }
    setPDynamicAttrs(nextAttrs);
    setFormError(null);
    setDiagnosticJson(null);
    setShowProductForm(true);
    window.scrollTo(0, 0);
  };

  const reportFormError = (msg: string, debugDetails?: Record<string, unknown> | null) => {
    setFormError(msg);
    setDiagnosticJson(debugDetails ? JSON.stringify(debugDetails, null, 2) : null);
    showToast(msg, 'error');
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadPct(0);
    setFormError(null);
    try {
      const url = await uploadMerchantProductImage(file, (pct) => setUploadPct(pct));
      setPImages((prev) => [...prev.slice(0, 7), url]);
      showToast(isRtl ? 'تم رفع الصورة بنجاح.' : 'Image uploaded.', 'success');
    } catch (err) {
      const { code, message } = extractFirebaseErrorDetails(err);
      console.error('[MerchantImageUploadFailed]', {
        code,
        message,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        userUid: user?.uid || null,
        userRole: userProfile?.role || (isAdmin ? 'admin' : 'customer'),
        isAnonymous: user?.isAnonymous ?? null,
        merchantStatus: merchantAccount?.status || null,
        allowedCategoryIds: normalizedAllowedIds,
      });

      let exactMsg = isRtl
        ? `تعذر رفع الصورة (${code}): ${message}`
        : `Failed to upload image (${code}): ${message}`;
      if (message.includes('too large') || message.includes('empty')) {
        exactMsg = isRtl
          ? 'حجم الصورة كبير جداً أو الملف فارغ. اختر صورة أصغر.'
          : 'Image file is too large or empty. Select a smaller image.';
      } else if (code === 'permission-denied' || message.includes('insufficient permissions')) {
        exactMsg = isRtl
          ? `رفضت قاعدة البيانات رفع الصورة (permission-denied). تأكد أن حساب التاجر نشط وأن قواعد Firestore محدثة.`
          : `Permission denied while uploading product image (${code}). Ensure merchant status is active and Firestore rules are published.`;
      }
      reportFormError(exactMsg);
    } finally {
      setUploadPct(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !merchantAccount) return;
    setFormError(null);

    const userRoleLabel = userProfile?.role || (isAdmin ? 'admin' : 'customer');

    if (!selectedCategoryObj) {
      const msg =
        inactiveAllowedCategories.length > 0
          ? isRtl
            ? `القسم المصرح لك (${inactiveAllowedCategories.map((c) => c.nameAr).join('، ')}) معطل حالياً من الإدارة.`
            : `Your allowed category (${inactiveAllowedCategories.map((c) => c.nameEn).join(', ')}) is currently inactive.`
          : isRtl
          ? `لا يوجد قسم مصرح به متاح لحسابك (allowedCategoryIds: ${normalizedAllowedIds.join(', ') || 'فارغ'}).`
          : `No allowed category available for your merchant account.`;
      reportFormError(msg);
      return;
    }

    if (!normalizedAllowedIds.includes(selectedCategoryObj.id.trim())) {
      reportFormError(
        isRtl
          ? `القسم المختار "${selectedCategoryObj.nameAr}" (ID: ${selectedCategoryObj.id}) غير مصرح به في قائمة أقسامك (${normalizedAllowedIds.join(', ') || 'لا يوجد'}).`
          : `Selected category "${selectedCategoryObj.nameEn}" (${selectedCategoryObj.id}) is not in your allowed categories.`
      );
      return;
    }

    if (!pName.trim()) {
      reportFormError(
        isRtl ? 'يرجى إدخال الحقل المطلوب: اسم المنتج (name).' : 'Required field missing: Product Name (name).'
      );
      return;
    }
    if (pName.trim().length > 140) {
      reportFormError(
        isRtl
          ? 'حقل "اسم المنتج (name)" يجب ألا يتجاوز 140 حرفاً.'
          : 'Field "name" must be 140 characters or fewer.'
      );
      return;
    }

    if (pSubtitle.trim().length > 160) {
      reportFormError(
        isRtl
          ? 'حقل "الوصف المختصر (subtitle)" يجب ألا يتجاوز 160 حرفاً.'
          : 'Field "subtitle" must be 160 characters or fewer.'
      );
      return;
    }

    if (!pDescription.trim()) {
      reportFormError(
        isRtl
          ? 'يرجى إدخال الحقل المطلوب: الوصف الكامل للمنتج (description).'
          : 'Required field missing: Full Description (description).'
      );
      return;
    }
    if (pDescription.trim().length > 3000) {
      reportFormError(
        isRtl
          ? 'حقل "الوصف الكامل (description)" يجب ألا يتجاوز 3000 حرف.'
          : 'Field "description" must be 3000 characters or fewer.'
      );
      return;
    }

    const parsedPrice = Number(pPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 1000000) {
      reportFormError(
        isRtl
          ? 'حقل "السعر (price)" يجب أن يكون رقماً أكبر من 0 وحتى 1,000,000.'
          : 'Field "price" must be a number between 0.01 and 1,000,000.'
      );
      return;
    }

    const parsedComparePrice = pComparePrice.trim() ? Number(pComparePrice) : 0;
    if (
      !Number.isFinite(parsedComparePrice) ||
      parsedComparePrice < 0 ||
      parsedComparePrice > 1000000
    ) {
      reportFormError(
        isRtl
          ? 'حقل "السعر قبل الخصم (compareAtPrice)" يجب أن يكون بين 0 و 1,000,000.'
          : 'Field "compareAtPrice" must be between 0 and 1,000,000.'
      );
      return;
    }

    const parsedStock = Number(pStock);
    if (
      pStock.trim() === '' ||
      !Number.isFinite(parsedStock) ||
      parsedStock < 0 ||
      parsedStock > 100000 ||
      !Number.isInteger(parsedStock)
    ) {
      reportFormError(
        isRtl
          ? 'حقل "المخزون (stock)" يجب أن يكون رقماً صحيحاً بين 0 و 100,000.'
          : 'Field "stock" must be a whole integer between 0 and 100,000.'
      );
      return;
    }

    if (pImages.length === 0) {
      reportFormError(
        isRtl
          ? 'يرجى إضافة صورة واحدة على الأقل في حقل "صور المنتج (images)".'
          : 'Required field missing: at least 1 product image (images).'
      );
      return;
    }

    const tooLongImgIdx = pImages.findIndex((img) => img.trim().length > 1000);
    if (tooLongImgIdx !== -1) {
      reportFormError(
        isRtl
          ? `الصورة رقم ${tooLongImgIdx + 1} تتجاوز 1000 حرف. استخدم زر "رفع صورة" بدلاً من لصق كود الصورة.`
          : `Image #${tooLongImgIdx + 1} exceeds 1000 characters. Use "Upload Image" instead of raw base64.`
      );
      return;
    }

    const trimmedYoutubeUrl = pYoutubeUrl.trim();
    const parsedYoutube = trimmedYoutubeUrl ? parseYouTubeUrl(trimmedYoutubeUrl) : null;
    if (trimmedYoutubeUrl && !parsedYoutube?.valid) {
      const ytErr = isRtl
        ? 'الرابط غير صحيح، تأكد إنه رابط يوتيوب'
        : 'Invalid URL, please make sure it is a YouTube link';
      setPYoutubeError(ytErr);
      reportFormError(ytErr);
      return;
    }
    setPYoutubeError('');

    for (const field of activeFields) {
      if (!field.required) continue;
      if ((field.type === 'sizes' || field.id === 'sizes') && pSizes.length === 0) {
        reportFormError(
          isRtl
            ? `الحقل المطلوب ناقص: "${field.labelAr}" (${field.id}).`
            : `Required category field missing: "${field.labelEn}" (${field.id}).`
        );
        return;
      }
      if ((field.type === 'colors' || field.id === 'colors') && pColors.length === 0) {
        reportFormError(
          isRtl
            ? `الحقل المطلوب ناقص: "${field.labelAr}" (لون واحد على الأقل).`
            : `Required category field missing: "${field.labelEn}" (at least one color).`
        );
        return;
      }
      if ((field.type === 'brand' || field.id === 'brand') && !pBrand.trim()) {
        reportFormError(
          isRtl
            ? `الحقل المطلوب ناقص: "${field.labelAr}" (brand).`
            : `Required category field missing: "${field.labelEn}" (brand).`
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
        reportFormError(
          isRtl
            ? `الحقل المطلوب ناقص: "${field.labelAr}" (attributes.${field.id}).`
            : `Required category field missing: "${field.labelEn}" (attributes.${field.id}).`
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
    const safeUidPrefix = user.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 6) || 'user';
    const id =
      editingProduct?.id ||
      `merch-${safeUidPrefix}-${Date.now().toString(36)}`;

    const productPayload: Omit<Product, 'createdAt' | 'updatedAt'> = {
      id,
      name: pName.trim(),
      subtitle:
        pSubtitle.trim() ||
        (isRtl ? selectedCategoryObj.nameAr : selectedCategoryObj.nameEn) ||
        selectedCategoryObj.nameEn ||
        'Safqah',
      description: pDescription.trim(),
      category: pSubcategory.trim() || selectedCategoryObj.nameEn || selectedCategoryObj.nameAr,
      categoryId: selectedCategoryObj.id,
      subcategory: pSubcategory.trim(),
      brand: pBrand.trim(),
      sku: pSku.trim(),
      productType: selectedCategoryObj.productType || 'general',
      attributes: cleanAttributes,
      status: editingProduct?.status || 'draft',
      availability: parsedStock > 0 ? 'in_stock' : 'out_of_stock',
      sortOrder: editingProduct?.sortOrder ?? 100,
      price: parsedPrice,
      compareAtPrice: parsedComparePrice,
      stock: parsedStock,
      images: pImages,
      youtube_url: parsedYoutube?.valid ? parsedYoutube.normalizedUrl : '',
      youtubeVideoId: parsedYoutube?.videoId || '',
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
    };

    setSavingProduct(true);
    setDiagnosticJson(null);
    try {
      await saveMerchantProduct({
        product: productPayload,
        isNew,
        existingApproved,
        diagnosticContext: {
          userRole: userRoleLabel,
          merchantStatus: merchantAccount.status,
          allowedCategoryIds: normalizedAllowedIds,
          selectedCategoryName: isRtl ? selectedCategoryObj.nameAr : selectedCategoryObj.nameEn,
          selectedSubcategory: pSubcategory.trim(),
        },
      });
    } catch (err) {
      const { code, message } = extractFirebaseErrorDetails(err);
      const diagnosis = await diagnoseMerchantProductWriteFailure({
        product: productPayload,
        isNew,
        existingApproved,
      });

      const debugDetails = {
        code,
        message,
        diagnosis,
        clientContext: {
          userRole: userRoleLabel,
          isActiveMerchant,
          merchantStatus: merchantAccount.status,
          allowedCategoryIds: normalizedAllowedIds,
          selectedCategoryId: selectedCategoryObj.id,
          selectedSubcategory: pSubcategory.trim(),
        },
        productSummary: {
          id: productPayload.id,
          categoryId: productPayload.categoryId,
          productType: productPayload.productType,
          price: productPayload.price,
          stock: productPayload.stock,
          active: productPayload.active,
          approvalStatus: productPayload.approvalStatus,
          isDemo: productPayload.isDemo,
          merchantId: productPayload.merchantId,
          imagesCount: productPayload.images.length,
          firstImageLen: productPayload.images[0]?.length || 0,
        },
      };

      console.error('[MerchantDashboardSaveCatch]', debugDetails);

      let friendlyError: string;
      if (code === 'permission-denied' || message.toLowerCase().includes('insufficient permissions')) {
        friendlyError = isRtl
          ? `${diagnosis.likelyCauseAr} (${code})`
          : `${diagnosis.likelyCauseEn} (${code})`;
      } else if (code === 'invalid-argument') {
        friendlyError = isRtl
          ? `خطأ في صيغة أحد الحقول (${code}): ${message}`
          : `Invalid field value (${code}): ${message}`;
      } else if (code === 'unavailable' || code === 'deadline-exceeded') {
        friendlyError = isRtl
          ? `تعذر الاتصال بـ Firestore (${code}). تحقق من الإنترنت وحاول مرة أخرى.`
          : `Firestore unavailable (${code}). Check connection and retry.`;
      } else {
        friendlyError = isRtl
          ? `تعذر حفظ المنتج (${code}): ${message}`
          : `Failed to save product (${code}): ${message}`;
      }

      reportFormError(friendlyError, debugDetails);
      setSavingProduct(false);
      return;
    }

    try {
      await Promise.all([loadMerchantWorkspace(), refreshCatalog()]);
    } catch {
      // Save already succeeded; ignore post-save refresh warning
    }

    setShowProductForm(false);
    window.scrollTo(0, 0);
    setFormError(null);
    setDiagnosticJson(null);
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
    setSavingProduct(false);
  };

  const confirmDelete = async () => {
    if (!deleteTargetProduct) return;
    setDeletingProduct(true);
    try {
      await deleteProductAdmin(deleteTargetProduct.id);
      setDeleteTargetProduct(null);
      await Promise.all([loadMerchantWorkspace(), refreshCatalog()]);
      showToast(isRtl ? 'تم حذف المنتج بنجاح.' : 'Product deleted successfully.', 'success');
    } catch {
      showToast(isRtl ? 'تعذر حذف المنتج.' : 'Failed to delete product.', 'error');
    } finally {
      setDeletingProduct(false);
    }
  };

  if (!user || !isActiveMerchant || !merchantAccount) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 mx-auto flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          {isRtl ? 'لوحة التاجر للمعتمدين فقط' : 'Approved Merchants Only'}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {isRtl
            ? 'هذه الصفحة متاحة للتجار النشطين فقط بعد موافقة الإدارة.'
            : 'This workspace is only available to active approved merchants.'}
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('sell')}
            className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-semibold cursor-pointer transition-colors"
          >
            {t.profile.sellOnSafqa}
          </button>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-6 py-3 rounded-full border border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] text-sm font-semibold cursor-pointer transition-colors"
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
            className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.product.back}</span>
          </button>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)] flex items-center gap-2">
              <Store className="w-6 h-6 text-[var(--brand-primary)]" />
              <span>{merchantAccount.storeName}</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
              {isRtl ? 'تاجر نشط' : 'Active Merchant'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <span>{isRtl ? 'الأقسام المسموحة:' : 'Allowed categories:'}</span>
            {allowedCategories.map((c) => (
              <span
                key={c.id}
                className="px-2 py-0.5 rounded-md bg-[var(--bg-secondary)] text-[var(--text-primary)] font-semibold"
              >
                {isRtl ? c.nameAr : c.nameEn}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void Promise.all([loadMerchantWorkspace(), refreshMerchantState()])}
          className="px-4 py-2 rounded-full border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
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
          className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
            tab === 'products'
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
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
          className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
            tab === 'orders'
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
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
          className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
            tab === 'notifications'
              ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>{isRtl ? 'الإشعارات' : 'Notifications'}</span>
          {unreadNotificationsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold tabular-nums">
              {unreadNotificationsCount}
            </span>
          )}
        </button>
      </div>

      {/* TAB: PRODUCTS */}
      {tab === 'products' && (
        <div className="space-y-5">
          {!showProductForm && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {isRtl
                  ? 'أي منتج جديد أو تعديل على منتج معتمد يمر بمراجعة الإدارة قبل الظهور للعملاء.'
                  : 'New products and edits to approved products are reviewed by Admin before going live.'}
              </p>
              <button
                type="button"
                disabled={allowedCategories.length === 0}
                onClick={openNewProduct}
                className="px-5 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{isRtl ? 'إضافة منتج جديد' : 'Add Product'}</span>
              </button>
            </div>
          )}

          {showProductForm && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 bg-[var(--bg-card)] rounded-2xl p-3.5 sm:p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProductForm(false);
                      window.scrollTo(0, 0);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <BackIcon className="w-4 h-4" />
                    <span>{isRtl ? 'رجوع لمنتجاتي' : 'Back to My Products'}</span>
                  </button>
                  <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
                    {editingProduct
                      ? isRtl
                        ? 'تعديل المنتج'
                        : 'Edit Product'
                      : isRtl
                      ? 'إضافة منتج جديد'
                      : 'New Product'}
                  </h2>
                </div>
              </div>
              <form
                onSubmit={(e) => void handleSave(e)}
                className="bg-[var(--bg-secondary)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] space-y-4"
              >

              {editingProduct?.approvalStatus === 'approved' && (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    {isRtl
                      ? 'هذا المنتج معتمد وظاهر حالياً للعملاء. أي تعديل سيبقى بانتظار موافقة الإدارة مع بقاء النسخة القديمة ظاهرة.'
                      : 'This product is currently live. Your changes will remain pending Admin review while the live version stays visible.'}
                  </span>
                </div>
              )}

              {formError && (
                <div className="rounded-2xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/25 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{formError}</span>
                  </div>
                  {diagnosticJson && (
                    <div className="space-y-1.5 pt-1 border-t border-red-200/70 dark:border-red-500/25">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-red-900 dark:text-red-200">
                          {isRtl ? 'التقرير التشخيصي من الخادم:' : 'Live Server Diagnostic Report:'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(diagnosticJson);
                            showToast(
                              isRtl ? 'تم نسخ تقرير التشخيص.' : 'Diagnostic report copied.',
                              'info'
                            );
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-red-200 dark:border-red-500/30 text-[11px] font-bold text-[var(--text-primary)] cursor-pointer hover:bg-red-100/40 dark:hover:bg-red-500/20"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{isRtl ? 'نسخ التفاصيل' : 'Copy Details'}</span>
                        </button>
                      </div>
                      <pre
                        dir="ltr"
                        className="max-h-48 overflow-auto rounded-xl bg-[var(--bg-card)] border border-red-100 dark:border-red-500/25 p-2.5 text-[10px] font-mono text-[var(--text-primary)] whitespace-pre-wrap break-all"
                      >
                        {diagnosticJson}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm font-bold"
                  >
                    {allowedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isRtl ? c.nameAr : c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isRtl ? 'القسم الفرعي' : 'Subcategory'}
                  </label>
                  <input
                    type="text"
                    list="merchant-subcat-list"
                    value={pSubcategory}
                    onChange={(e) => setPSubcategory(e.target.value)}
                    placeholder={isRtl ? 'اختياري' : 'Optional'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                  />
                  <datalist id="merchant-subcat-list">
                    {(selectedCategoryObj?.subcategories || []).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="MER-001"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm font-mono"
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
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
                <input
                  type="text"
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  placeholder={isRtl ? 'وصف مختصر' : 'Short subtitle'}
                  className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isRtl ? 'السعر (EGP) *' : 'Price (EGP) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isRtl ? 'السعر قبل الخصم' : 'Compare Price'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pComparePrice}
                    onChange={(e) => setPComparePrice(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    {isRtl ? 'المخزون *' : 'Stock *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] text-sm tabular-nums"
                  />
                </div>
              </div>

              <textarea
                rows={3}
                required
                value={pDescription}
                onChange={(e) => setPDescription(e.target.value)}
                placeholder={isRtl ? 'الوصف الكامل للمنتج *' : 'Full description *'}
                className="w-full px-4 py-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
              />

              {/* Category-specific fields */}
              {activeFields.length > 0 && (
                <div className="bg-[var(--bg-card)] rounded-2xl p-4 space-y-3 border border-[var(--border-color)]">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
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
                              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                {label}
                                {field.required ? ' *' : ''}
                              </label>
                              <input
                                type="text"
                                value={pBrand}
                                onChange={(e) => setPBrand(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs"
                              />
                            </div>
                          );
                        }
                        if (field.type === 'select') {
                          return (
                            <div key={field.id}>
                              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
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
                                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-semibold"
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
                            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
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
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs"
                            />
                          </div>
                        );
                      })}
                  </div>

                  {activeFields
                    .filter((f) => f.type === 'sizes' || f.id === 'sizes')
                    .map((sizesField) => (
                      <div key={sizesField.id} className="space-y-1.5 pt-1 border-t border-[var(--border-color)]">
                        <span className="text-xs font-semibold text-[var(--text-secondary)] block">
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
                                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                  selected
                                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                                    : 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                                }`}
                              >
                                {sz}
                              </button>
                            );
                          })}
                          <div className="inline-flex items-center gap-1 bg-[var(--bg-secondary)] border border-[var(--border-color)] px-2.5 py-1 rounded-xl">
                            <input
                              type="text"
                              value={customSizeInput}
                              onChange={(e) => setCustomSizeInput(e.target.value)}
                              placeholder={isRtl ? 'خيار مخصص' : 'Custom'}
                              className="text-xs w-20 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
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
                              className="text-xs font-bold text-[var(--text-primary)] cursor-pointer"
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
                      <div key={colorsField.id} className="space-y-1.5 pt-1 border-t border-[var(--border-color)]">
                        <span className="text-xs font-semibold text-[var(--text-secondary)] block">
                          {isRtl ? colorsField.labelAr : colorsField.labelEn}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {pColors.map((col, idx) => (
                            <span
                              key={`${col.name}-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs font-semibold"
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-black/15 dark:border-white/20"
                                style={{ backgroundColor: col.hex }}
                              />
                              <span>{col.name}</span>
                              <button
                                type="button"
                                onClick={() => setPColors((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <div className="inline-flex items-center gap-1.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] px-2.5 py-1 rounded-xl">
                            <input
                              type="color"
                              value={newColorHex}
                              onChange={(e) => setNewColorHex(e.target.value)}
                              className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                            />
                            <input
                              type="text"
                              value={newColorName}
                              onChange={(e) => setNewColorName(e.target.value)}
                              placeholder={isRtl ? 'اسم اللون' : 'Color'}
                              className="text-xs w-20 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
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
                              className="text-xs font-bold text-[var(--text-primary)] cursor-pointer"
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
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {isRtl ? `صور المنتج (${pImages.length}/8) *` : `Images (${pImages.length}/8) *`}
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold cursor-pointer transition-colors">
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
                        className="relative w-20 h-16 rounded-xl bg-[var(--bg-card)] overflow-hidden border border-[var(--border-color)]"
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
                    className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmedUrl = imageUrlInput.trim();
                      if (!trimmedUrl) return;
                      if (trimmedUrl.length > 1000 || trimmedUrl.startsWith('data:')) {
                        reportFormError(
                          isRtl
                            ? 'رابط الصورة يتجاوز 1000 حرف أو بصيغة Base64. يرجى استخدام زر "رفع صورة".'
                            : 'Image URL exceeds 1000 characters or is a data URI. Use "Upload Image" instead.'
                        );
                        return;
                      }
                      if (pImages.length < 8) {
                        setFormError(null);
                        setPImages((prev) => [...prev, trimmedUrl]);
                        setImageUrlInput('');
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <ImagePlus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Optional Product YouTube Video URL */}
              {(() => {
                const ytPreview = pYoutubeUrl.trim()
                  ? parseYouTubeUrl(pYoutubeUrl.trim())
                  : null;
                return (
                  <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="merchant-product-youtube-url"
                        className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 text-[#FEB401] fill-[#FEB401]" />
                        <span>
                          {isRtl
                            ? 'رابط فيديو يوتيوب للمنتج'
                            : 'Product YouTube Video URL'}
                        </span>
                      </label>
                      {pYoutubeUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setPYoutubeUrl('');
                            setPYoutubeError('');
                          }}
                          className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          {isRtl ? 'إزالة الفيديو' : 'Remove video'}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 space-y-1">
                        <input
                          id="merchant-product-youtube-url"
                          name="youtube_url"
                          type="url"
                          dir="ltr"
                          value={pYoutubeUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPYoutubeUrl(val);
                            if (!val.trim() || parseYouTubeUrl(val).valid) {
                              setPYoutubeError('');
                            }
                          }}
                          onBlur={() => {
                            if (pYoutubeUrl.trim() && !parseYouTubeUrl(pYoutubeUrl).valid) {
                              setPYoutubeError(
                                isRtl
                                  ? 'الرابط غير صحيح، تأكد إنه رابط يوتيوب'
                                  : 'Invalid URL, please make sure it is a YouTube link'
                              );
                            }
                          }}
                          placeholder="https://www.youtube.com/watch?v=... أو https://youtu.be/..."
                          aria-invalid={Boolean(pYoutubeError)}
                          className={`w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs font-mono ${
                            pYoutubeError ? 'border-red-500' : 'border-[var(--border-color)]'
                          }`}
                        />
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {isRtl
                            ? 'اختياري - لو أضفته هيظهر زر فيديو في صفحة المنتج'
                            : 'Optional - if added, a video button will appear on the product page'}
                        </p>
                        {pYoutubeError && (
                          <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                            {pYoutubeError}
                          </p>
                        )}
                      </div>
                      {ytPreview?.valid && ytPreview.videoId && (
                        <div className="flex items-center gap-2 shrink-0 rounded-xl bg-[var(--bg-secondary)] border border-[#FEB401]/50 p-1.5 pe-2.5">
                          <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-black shrink-0">
                            <img
                              src={ytPreview.thumbnailUrl}
                              alt="YouTube preview"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <Play className="w-3.5 h-3.5 text-white fill-white" />
                            </span>
                          </div>
                          <span dir="ltr" className="text-[11px] font-mono text-[var(--text-secondary)]">
                            {ytPreview.videoId}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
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
            </div>
          )}

          {!showProductForm && (myProducts.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center space-y-3">
              <Package className="w-10 h-10 text-[var(--text-muted)] mx-auto" />
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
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
                    className="bg-[var(--bg-card)] rounded-3xl p-4 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3 flex flex-col justify-between"
                  >
                    <div className="flex gap-3.5 items-start">
                      <div className="w-20 h-16 rounded-2xl bg-[var(--bg-secondary)] overflow-hidden shrink-0">
                        <SneakerImage
                          src={prod.images[0] || ''}
                          alt={prod.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <h3 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                          {prod.name}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {getCategoryLabel(prod.categoryId || prod.category)} · {formatPrice(prod.price)}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                              st === 'approved'
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : st === 'rejected'
                                ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
                                : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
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
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                              {isRtl ? 'تعديل قيد المراجعة' : 'Edit Pending'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {prod.rejectionReason && (
                      <div className="rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-100 dark:border-red-500/25 p-2.5 text-[11px] font-medium text-red-700 dark:text-red-300 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {isRtl ? 'سبب الرفض: ' : 'Reason: '}
                          {prod.rejectionReason}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)] text-xs">
                      <span className="text-[var(--text-secondary)] tabular-nums">
                        {isRtl ? `المخزون: ${prod.stock}` : `Stock: ${prod.stock}`}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          className="font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetProduct(prod)}
                          className="font-semibold text-[var(--text-muted)] hover:text-red-500 inline-flex items-center gap-1 cursor-pointer transition-colors"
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
          ))}
        </div>
      )}

      {/* TAB: MERCHANT ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[var(--text-muted)] mx-auto" />
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                {isRtl ? 'لا توجد طلبات لمنتجاتك حتى الآن.' : 'No orders for your products yet.'}
              </p>
            </div>
          ) : (
            myOrders.map((mo) => (
              <div
                key={mo.id}
                className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] shadow-xs dark:shadow-none space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                      {mo.orderNumber}
                    </span>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {mo.customerName}
                      {mo.customerPhone ? (
                        <span className="ms-2 text-[var(--text-muted)]" dir="ltr">
                          {mo.customerPhone}
                        </span>
                      ) : null}
                      {mo.city ? ` · ${mo.city}` : ''}
                    </p>
                  </div>
                  <StatusLabel status={mo.status} />
                </div>

                {(mo.street ||
                  mo.city ||
                  mo.country ||
                  (typeof mo.lat === 'number' && typeof mo.lng === 'number')) && (
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                        <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
                        <span>{isRtl ? 'عنوان التوصيل' : 'Delivery Location'}</span>
                      </div>
                      {(mo.street || mo.city || mo.country) && (
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          {[
                            mo.street,
                            mo.building
                              ? `${isRtl ? 'مبنى' : 'Bldg'} ${mo.building}`
                              : '',
                            mo.apartment
                              ? `${isRtl ? 'شقة' : 'Apt'} ${mo.apartment}`
                              : '',
                            mo.city,
                            mo.country,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {mo.landmark && (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {isRtl ? 'علامة مميزة:' : 'Landmark:'} {mo.landmark}
                        </p>
                      )}
                    </div>

                    {typeof mo.lat === 'number' && typeof mo.lng === 'number' && (
                      <a
                        href={`https://www.google.com/maps?q=${mo.lat},${mo.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary)]/30 text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-bold shrink-0 transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {isRtl ? 'فتح الموقع على الخريطة' : 'Open Location on Map'}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                <div className="divide-y divide-[var(--border-color)]">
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
                        <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] overflow-hidden shrink-0">
                          <SneakerImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-xs sm:text-sm text-[var(--text-primary)] truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">{meta}</p>
                        </div>
                        <span className="font-bold text-xs sm:text-sm text-[var(--text-primary)] tabular-nums">
                          {formatPrice(item.price * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[var(--border-color)] flex justify-between items-center text-xs sm:text-sm">
                  <span className="text-[var(--text-secondary)]">
                    {isRtl ? 'إجمالي منتجاتك في الطلب' : 'Your items subtotal'}
                  </span>
                  <span className="font-display font-extrabold text-[var(--text-primary)] tabular-nums">
                    {formatPrice(mo.subtotal)}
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
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-3xl p-10 text-center space-y-2">
              <Bell className="w-10 h-10 text-[var(--text-muted)] mx-auto" />
              <p className="text-sm text-[var(--text-secondary)]">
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
                    ? 'bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-secondary)]'
                    : 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)]/40 text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm text-[var(--text-primary)]">{isRtl ? n.titleAr : n.titleEn}</p>
                  {!n.read && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-[10px] font-bold">
                      {isRtl ? 'جديد' : 'New'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {isRtl ? n.messageAr : n.messageEn}
                </p>
              </button>
            ))
          )}
        </div>
      )}

      <ProductDeleteConfirmModal
        product={deleteTargetProduct}
        overlayId="merchant-delete-confirm"
        deleting={deletingProduct}
        isAr={isRtl}
        formatPrice={formatPrice}
        getCategoryLabel={getCategoryLabel}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetProduct(null)}
      />
    </div>
  );
};
