import {
  Category,
  CategoryFieldDefinition,
  Product,
  ProductColor,
  ProductType,
} from '../types/store';

export const NO_SIZE_SENTINEL = 'N/A';
export const NO_COLOR_SENTINEL: ProductColor = { name: 'Default', hex: '#111114' };

const HIDDEN_OPTION_VALUES = new Set([
  '',
  'n/a',
  'na',
  'standard',
  'none',
  '-',
  '—',
  'default',
  'افتراضي',
  'قياسي',
]);

export function isHiddenOptionValue(value?: string | null): boolean {
  if (!value) return true;
  return HIDDEN_OPTION_VALUES.has(value.trim().toLowerCase());
}

export function isHiddenColorName(colorName?: string | null): boolean {
  if (!colorName) return true;
  return HIDDEN_OPTION_VALUES.has(colorName.trim().toLowerCase());
}

export function getDefaultFieldsForProductType(
  productType: ProductType = 'general'
): CategoryFieldDefinition[] {
  switch (productType) {
    case 'shoes':
      return [
        {
          id: 'sizes',
          labelEn: 'Shoe Sizes',
          labelAr: 'مقاسات الأحذية',
          type: 'sizes',
          options: ['38', '39', '40', '41', '42', '43', '44', '45', '8', '9', '10', '11'],
          required: true,
          isBuiltIn: true,
        },
        {
          id: 'colors',
          labelEn: 'Colors',
          labelAr: 'الألوان',
          type: 'colors',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'brand',
          labelEn: 'Brand',
          labelAr: 'الماركة',
          type: 'brand',
          placeholderEn: 'e.g. Nike, Adidas, JMDA',
          placeholderAr: 'مثال: نايكي، أديداس، صفقة',
          required: false,
          isBuiltIn: true,
        },
      ];

    case 'clothing':
      return [
        {
          id: 'gender',
          labelEn: 'Department / Audience',
          labelAr: 'الفئة',
          type: 'select',
          options: ['رجالي', 'حريمي', 'أطفال', 'للجنسين'],
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'sizes',
          labelEn: 'Clothing Sizes',
          labelAr: 'مقاسات الملابس',
          type: 'sizes',
          options: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
          required: true,
          isBuiltIn: true,
        },
        {
          id: 'colors',
          labelEn: 'Colors',
          labelAr: 'الألوان',
          type: 'colors',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'material',
          labelEn: 'Material',
          labelAr: 'الخامة',
          type: 'text',
          placeholderEn: 'e.g. 100% Cotton, Linen',
          placeholderAr: 'مثال: قطن 100%، كتان',
          required: false,
          isBuiltIn: true,
        },
      ];

    case 'supermarket':
      return [
        {
          id: 'weightVolume',
          labelEn: 'Weight or Volume',
          labelAr: 'الوزن أو الحجم',
          type: 'text',
          placeholderEn: 'e.g. 500g, 1L, 250ml',
          placeholderAr: 'مثال: 500 جم، 1 لتر، 250 مل',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'unit',
          labelEn: 'Unit',
          labelAr: 'الوحدة',
          type: 'select',
          options: ['قطعة', 'كيلو', 'لتر', 'عبوة', 'كرتونة', 'جرام', 'مل'],
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'brand',
          labelEn: 'Brand',
          labelAr: 'الماركة',
          type: 'brand',
          placeholderEn: 'e.g. Almarai, Safqa Fresh',
          placeholderAr: 'مثال: المراعي، جهينة، صفقة',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'expiryDate',
          labelEn: 'Expiry Date',
          labelAr: 'تاريخ الانتهاء',
          type: 'date',
          required: false,
          isBuiltIn: true,
        },
      ];

    case 'electronics':
      return [
        {
          id: 'brand',
          labelEn: 'Brand',
          labelAr: 'الماركة',
          type: 'brand',
          placeholderEn: 'e.g. Apple, Samsung, Xiaomi',
          placeholderAr: 'مثال: أبل، سامسونج، شاومي',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'ram',
          labelEn: 'RAM',
          labelAr: 'الرام',
          type: 'select',
          options: ['4GB', '6GB', '8GB', '12GB', '16GB', '24GB'],
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'storage',
          labelEn: 'Storage',
          labelAr: 'مساحة التخزين',
          type: 'select',
          options: ['64GB', '128GB', '256GB', '512GB', '1TB'],
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'colors',
          labelEn: 'Color',
          labelAr: 'اللون',
          type: 'colors',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'condition',
          labelEn: 'Device Condition',
          labelAr: 'حالة الجهاز',
          type: 'select',
          options: ['جديد', 'مستعمل كسر زيرو', 'مجدد'],
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'warranty',
          labelEn: 'Warranty',
          labelAr: 'الضمان',
          type: 'text',
          placeholderEn: 'e.g. 12 Months Official',
          placeholderAr: 'مثال: ضمان سنة الوكيل',
          required: false,
          isBuiltIn: true,
        },
      ];

    case 'home':
      return [
        {
          id: 'brand',
          labelEn: 'Brand',
          labelAr: 'الماركة',
          type: 'brand',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'material',
          labelEn: 'Material',
          labelAr: 'الخامة',
          type: 'text',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'weightVolume',
          labelEn: 'Capacity / Dimensions',
          labelAr: 'السعة / الأبعاد',
          type: 'text',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'colors',
          labelEn: 'Color',
          labelAr: 'اللون',
          type: 'colors',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'warranty',
          labelEn: 'Warranty',
          labelAr: 'الضمان',
          type: 'text',
          required: false,
          isBuiltIn: true,
        },
      ];

    case 'beauty':
      return [
        {
          id: 'brand',
          labelEn: 'Brand',
          labelAr: 'الماركة',
          type: 'brand',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'weightVolume',
          labelEn: 'Volume / Size',
          labelAr: 'الحجم / السعة',
          type: 'text',
          placeholderEn: 'e.g. 50ml, 100ml',
          placeholderAr: 'مثال: 50 مل، 100 مل',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'expiryDate',
          labelEn: 'Expiry / PAO',
          labelAr: 'تاريخ الصلاحية',
          type: 'date',
          required: false,
          isBuiltIn: true,
        },
      ];

    case 'accessories':
      return [
        {
          id: 'brand',
          labelEn: 'Brand',
          labelAr: 'الماركة',
          type: 'brand',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'colors',
          labelEn: 'Colors',
          labelAr: 'الألوان',
          type: 'colors',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'material',
          labelEn: 'Material',
          labelAr: 'الخامة',
          type: 'text',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'warranty',
          labelEn: 'Warranty',
          labelAr: 'الضمان',
          type: 'text',
          required: false,
          isBuiltIn: true,
        },
      ];

    case 'general':
    default:
      return [
        {
          id: 'brand',
          labelEn: 'Brand',
          labelAr: 'الماركة',
          type: 'brand',
          required: false,
          isBuiltIn: true,
        },
        {
          id: 'colors',
          labelEn: 'Colors',
          labelAr: 'الألوان',
          type: 'colors',
          required: false,
          isBuiltIn: true,
        },
      ];
  }
}

export const FIELD_LIBRARY_SUGGESTIONS: CategoryFieldDefinition[] = [
  {
    id: 'sizes',
    labelEn: 'Sizes',
    labelAr: 'المقاسات',
    type: 'sizes',
    options: ['S', 'M', 'L', 'XL'],
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'colors',
    labelEn: 'Colors',
    labelAr: 'الألوان',
    type: 'colors',
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'brand',
    labelEn: 'Brand',
    labelAr: 'الماركة',
    type: 'brand',
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'gender',
    labelEn: 'Audience (Men/Women/Kids)',
    labelAr: 'الفئة (رجالي/حريمي/أطفال)',
    type: 'select',
    options: ['رجالي', 'حريمي', 'أطفال', 'للجنسين'],
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'material',
    labelEn: 'Material',
    labelAr: 'الخامة',
    type: 'text',
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'weightVolume',
    labelEn: 'Weight or Volume',
    labelAr: 'الوزن أو الحجم',
    type: 'text',
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'unit',
    labelEn: 'Unit',
    labelAr: 'الوحدة',
    type: 'select',
    options: ['قطعة', 'كيلو', 'لتر', 'عبوة', 'كرتونة', 'جرام', 'مل'],
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'expiryDate',
    labelEn: 'Expiry Date',
    labelAr: 'تاريخ الانتهاء',
    type: 'date',
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'ram',
    labelEn: 'RAM',
    labelAr: 'الرام',
    type: 'select',
    options: ['4GB', '6GB', '8GB', '12GB', '16GB', '24GB'],
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'storage',
    labelEn: 'Storage',
    labelAr: 'مساحة التخزين',
    type: 'select',
    options: ['64GB', '128GB', '256GB', '512GB', '1TB'],
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'condition',
    labelEn: 'Condition',
    labelAr: 'حالة الجهاز',
    type: 'select',
    options: ['جديد', 'مستعمل', 'مجدد'],
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'warranty',
    labelEn: 'Warranty',
    labelAr: 'الضمان',
    type: 'text',
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'model',
    labelEn: 'Model',
    labelAr: 'الموديل',
    type: 'text',
    required: false,
    isBuiltIn: true,
  },
  {
    id: 'specs',
    labelEn: 'Additional Specs',
    labelAr: 'مواصفات إضافية',
    type: 'text',
    required: false,
    isBuiltIn: true,
  },
];

export function resolveCategoryForProduct(
  product: Pick<Product, 'categoryId' | 'category' | 'productType'>,
  categories: Category[]
): Category | undefined {
  return categories.find(
    (c) =>
      c.id === product.categoryId ||
      c.id === product.category ||
      c.nameEn.toLowerCase() === (product.category || '').toLowerCase() ||
      c.nameAr === product.category
  );
}

export function resolveCategoryFields(
  category?: Category | null,
  fallbackType: ProductType = 'general'
): CategoryFieldDefinition[] {
  if (category && Array.isArray(category.fieldSchema)) {
    return category.fieldSchema;
  }
  return getDefaultFieldsForProductType(category?.productType || fallbackType);
}

export function categoryHasSizesField(
  category?: Category | null,
  fallbackType: ProductType = 'general'
): boolean {
  const fields = resolveCategoryFields(category, fallbackType);
  return fields.some((f) => f.type === 'sizes' || f.id === 'sizes');
}

export function categoryRequiresSizes(
  category?: Category | null,
  fallbackType: ProductType = 'general'
): boolean {
  const fields = resolveCategoryFields(category, fallbackType);
  const sizeField = fields.find((f) => f.type === 'sizes' || f.id === 'sizes');
  return Boolean(sizeField?.required);
}

export function categoryHasColorsField(
  category?: Category | null,
  fallbackType: ProductType = 'general'
): boolean {
  const fields = resolveCategoryFields(category, fallbackType);
  return fields.some((f) => f.type === 'colors' || f.id === 'colors');
}

export function getMeaningfulProductSizes(
  product: Product,
  category?: Category | null
): string[] {
  const resolvedType = category?.productType || product.productType || 'general';
  if (category) {
    if (!categoryHasSizesField(category, resolvedType)) {
      return [];
    }
  } else if (resolvedType === 'supermarket' || resolvedType === 'electronics') {
    return [];
  }
  return (product.sizes || []).filter((s) => !isHiddenOptionValue(s));
}

export function getMeaningfulProductColors(
  product: Product,
  category?: Category | null
): ProductColor[] {
  const resolvedType = category?.productType || product.productType || 'general';
  if (category && !categoryHasColorsField(category, resolvedType)) {
    return [];
  }
  return (product.colors || []).filter((c) => !isHiddenColorName(c.name));
}

export function getDefaultCartVariant(
  product: Product,
  category?: Category | null
): { size: string; color: ProductColor } {
  const sizes = getMeaningfulProductSizes(product, category);
  const colors = getMeaningfulProductColors(product, category);
  return {
    size: sizes[0] || NO_SIZE_SENTINEL,
    color: colors[0] || NO_COLOR_SENTINEL,
  };
}

export interface ProductSpecDisplayRow {
  id: string;
  label: string;
  value: string;
}

export function readProductAttributeValue(product: Product, fieldId: string): string {
  if (fieldId === 'brand') return product.brand || '';
  const attrs = product.attributes || {};
  if (fieldId === 'weightVolume') {
    return [attrs.weight, attrs.volume].filter(Boolean).join(' · ');
  }
  return attrs[fieldId] || '';
}

export function getVisibleSpecsForProduct(
  product: Product,
  category: Category | undefined,
  isRtl: boolean
): ProductSpecDisplayRow[] {
  const fields = resolveCategoryFields(category, product.productType || 'general');
  const rows: ProductSpecDisplayRow[] = [];
  const seenIds = new Set<string>();

  for (const field of fields) {
    if (field.type === 'sizes' || field.type === 'colors' || field.type === 'brand') continue;
    const raw = readProductAttributeValue(product, field.id).trim();
    if (!raw) continue;
    seenIds.add(field.id);
    if (field.id === 'weightVolume') {
      seenIds.add('weight');
      seenIds.add('volume');
    }
    rows.push({
      id: field.id,
      label: isRtl ? field.labelAr || field.labelEn : field.labelEn || field.labelAr,
      value: raw,
    });
  }

  // Backward compatibility: include any populated legacy attribute fields not covered by schema
  const attrs = product.attributes || {};
  const fallbackLabels: Array<{ key: string; en: string; ar: string }> = [
    { key: 'gender', en: 'Audience', ar: 'الفئة' },
    { key: 'material', en: 'Material', ar: 'الخامة' },
    { key: 'weight', en: 'Weight', ar: 'الوزن' },
    { key: 'volume', en: 'Volume', ar: 'الحجم' },
    { key: 'unit', en: 'Unit', ar: 'الوحدة' },
    { key: 'expiryDate', en: 'Expiry Date', ar: 'تاريخ الانتهاء' },
    { key: 'ram', en: 'RAM', ar: 'الرام' },
    { key: 'storage', en: 'Storage', ar: 'التخزين' },
    { key: 'condition', en: 'Condition', ar: 'الحالة' },
    { key: 'model', en: 'Model', ar: 'الموديل' },
    { key: 'warranty', en: 'Warranty', ar: 'الضمان' },
    { key: 'specs', en: 'Specifications', ar: 'المواصفات' },
  ];

  for (const item of fallbackLabels) {
    if (seenIds.has(item.key)) continue;
    const val = (attrs[item.key] || '').trim();
    if (!val) continue;
    rows.push({
      id: item.key,
      label: isRtl ? item.ar : item.en,
      value: val,
    });
  }

  return rows;
}

export function formatCartItemVariantParts(
  item: { size?: string; colorName?: string; colorHex?: string },
  isRtl: boolean
): {
  showSize: boolean;
  sizeText: string;
  showColor: boolean;
  colorName: string;
  colorHex: string;
} {
  const showSize = !isHiddenOptionValue(item.size);
  const showColor = !isHiddenColorName(item.colorName);
  return {
    showSize,
    sizeText: showSize ? (item.size || '').trim() : '',
    showColor,
    colorName: showColor ? (item.colorName || '').trim() : isRtl ? 'افتراضي' : 'Default',
    colorHex: item.colorHex || '#111114',
  };
}
