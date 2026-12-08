import { CategoryDesignVariant, ProductType } from '../types/store';

export interface CategoryDesignOption {
  id: CategoryDesignVariant;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  badgeAr: string;
  badgeEn: string;
}

export const CATEGORY_DESIGN_CATALOG: Record<ProductType, CategoryDesignOption[]> = {
  supermarket: [
    {
      id: 'layout_1',
      nameAr: 'شبكة البقالة السريعة',
      nameEn: 'Compact Quick-Shop Grid',
      descAr: 'كروت متقاربة مدمجة بأيقونات الممرات، شريط عروض اليوم وزر إضافة فوري (+).',
      descEn: 'Tight multi-column grocery cards, aisle icon chips, daily deals & instant + add.',
      badgeAr: 'الأكثر سرعة',
      badgeEn: 'High Density',
    },
    {
      id: 'layout_2',
      nameAr: 'رفوف الممرات المقسمة',
      nameEn: 'Aisle Shelves View',
      descAr: 'رفوف أفقية مقسمة تلقائياً حسب التصنيف الفرعي مع شريط عروض ترويجي علوي.',
      descEn: 'Horizontal curated shelves grouped per subcategory with flash market deals.',
      badgeAr: 'تصفح الممرات',
      badgeEn: 'Aisle Shelves',
    },
    {
      id: 'layout_3',
      nameAr: 'قائمة التسوق الفورية',
      nameEn: 'Express Fresh List',
      descAr: 'بطاقات أفقية مدمجة توضح الوزن وتاريخ الانتهاء مع أزرار + / - للكمية مباشرة.',
      descEn: 'Express rows displaying pack weight, expiry freshness badge & inline qty stepper.',
      badgeAr: 'تحكم بالكمية',
      badgeEn: 'Live Stepper',
    },
  ],
  clothing: [
    {
      id: 'layout_1',
      nameAr: 'مجلة الأزياء (Lookbook)',
      nameEn: 'Editorial Lookbook',
      descAr: 'صور طولية كبيرة بستايل مجلة أزياء مع فلاتر رجالي وحريمي وأطفال والمقاسات.',
      descEn: 'Tall portrait fashion magazine cards with Men/Women/Kids & size quick filters.',
      badgeAr: 'ستايل المجلة',
      badgeEn: 'Magazine',
    },
    {
      id: 'layout_2',
      nameAr: 'عرض المنصة غير المتماثل',
      nameEn: 'Runway Split Editorial',
      descAr: 'واجهة كبرى منقسمة لأبرز الإطلالات تليها شبكة أزياء طولية مع شريط المقاسات.',
      descEn: 'Asymmetric runway lead feature split paired with editorial lookbook cards.',
      badgeAr: 'إطلالة بارزة',
      badgeEn: 'Runway Split',
    },
    {
      id: 'layout_3',
      nameAr: 'واجهة البوتيك البسيطة',
      nameEn: 'Minimal Boutique Rack',
      descAr: 'تصميم بوتيك أنيق يبرز عينات الألوان والخامة تحت الصورة الطولية وفلتر المقاس.',
      descEn: 'Clean boutique grid showcasing fabric tags, color swatches & size pills.',
      badgeAr: 'بوتيك فاخر',
      badgeEn: 'Atelier',
    },
  ],
  shoes: [
    {
      id: 'layout_1',
      nameAr: 'سلايدر الإصدارات الرياضية',
      nameEn: 'Athletic Carousel Drops',
      descAr: 'ستايل رياضي جريء بالسلايدر التفاعلي الكبير مع اختيار سريع لمقاس الحذاء.',
      descEn: 'Bold athletic showcase with large interactive sneaker slider & US size filter.',
      badgeAr: 'الأكثر مبيعاً',
      badgeEn: 'Signature',
    },
    {
      id: 'layout_2',
      nameAr: 'كروت الأداء والمقاس المباشر',
      nameEn: 'Pro Size-Picker Cards',
      descAr: 'كروت رياضية كبيرة مع أزرار اختيار المقاس وإضافة فورية داخل كل كارت.',
      descEn: 'Oversized bold sport cards with clickable US size matrix directly on every card.',
      badgeAr: 'اختيار المقاس',
      badgeEn: 'Pro Grid',
    },
    {
      id: 'layout_3',
      nameAr: 'معرض المقتنين الرياضي',
      nameEn: 'Sneaker Vault Gallery',
      descAr: 'بانر رياضي داكن يبرز الإصدارات المميزة والتصنيفات الرياضية وتفاصيل النعل.',
      descEn: 'Vault showcase banner spotlighting Running, Lifestyle & Gym performance tiers.',
      badgeAr: 'إصدار خاص',
      badgeEn: 'Vault Style',
    },
  ],
  electronics: [
    {
      id: 'layout_1',
      nameAr: 'بطاقات المواصفات والمقارنة',
      nameEn: 'Tech Specs + Compare Bar',
      descAr: 'واجهة تقنية تبرز المواصفات والسعة والضمان مع زر مقارنة الأجهزة جنباً إلى جنب.',
      descEn: 'Tech-forward hardware cards with spec pills, warranty badges & device compare bar.',
      badgeAr: 'مقارنة ذكية',
      badgeEn: 'Spec Compare',
    },
    {
      id: 'layout_2',
      nameAr: 'جدول المقارنة المباشر',
      nameEn: 'Live Comparison Matrix',
      descAr: 'جدول مقارنة تفاعلي مباشر بين الموبايلات والأجهزة في أعلى القسم مع اختيار السعة.',
      descEn: 'Interactive side-by-side device spec matrix right on the department storefront.',
      badgeAr: 'جدول المواصفات',
      badgeEn: 'Matrix View',
    },
    {
      id: 'layout_3',
      nameAr: 'صفوف الكتالوج الهندسي',
      nameEn: 'Pro Spec-Sheet Rows',
      descAr: 'صفوف تقنية احترافية تعرض المعالج والشاشة والسعة التخزينية وزر الشراء والمقارنة.',
      descEn: 'Structured hardware spec-sheet rows with storage tier pills & compare toggle.',
      badgeAr: 'عرض تقني',
      badgeEn: 'Pro Catalog',
    },
  ],
  home: [
    {
      id: 'layout_1',
      nameAr: 'شبكة العرض العصرية',
      nameEn: 'Modern Home Grid',
      descAr: 'بانر رئيسي دافئ مع بطاقات عرض متوازنة للمنتجات وتصنيفات المنزل.',
      descEn: 'Warm living showcase header paired with balanced product studio cards.',
      badgeAr: 'افتراضي',
      badgeEn: 'Modern Grid',
    },
    {
      id: 'layout_2',
      nameAr: 'رفوف الغرف والأقسام',
      nameEn: 'Room & Aisle Shelves',
      descAr: 'واجهة مميزة تليها رفوف أفقية مقسمة حسب كل تصنيف فرعي في المنزل.',
      descEn: 'Featured hero card plus horizontal shelves grouped by subcategory.',
      badgeAr: 'رفوف مقسمة',
      badgeEn: 'Shelves',
    },
    {
      id: 'layout_3',
      nameAr: 'الكتالوج السريع المدمج',
      nameEn: 'Compact Home List',
      descAr: 'صفوف سريعة مدمجة مع المواصفات والخامة وزر الإضافة المباشرة.',
      descEn: 'Streamlined product rows highlighting material specs & instant cart add.',
      badgeAr: 'عرض مدمج',
      badgeEn: 'Compact List',
    },
  ],
  beauty: [
    {
      id: 'layout_1',
      nameAr: 'معرض الجمال العصري',
      nameEn: 'Modern Beauty Grid',
      descAr: 'بانر أنيق مع شبكة بطاقات مصقولة وإبراز الحجم والعلامة التجارية.',
      descEn: 'Polished studio cards highlighting product volume, scent notes & ratings.',
      badgeAr: 'عصري',
      badgeEn: 'Modern',
    },
    {
      id: 'layout_2',
      nameAr: 'واجهة العطور والعناية',
      nameEn: 'Curated Ritual Shelves',
      descAr: 'تقسيم المنتجات في رفوف أفقية حسب العطور والعناية بالبشرة.',
      descEn: 'Curated horizontal shelves organized by Skincare, Fragrance & Grooming.',
      badgeAr: 'رفوف مختارة',
      badgeEn: 'Ritual Shelves',
    },
    {
      id: 'layout_3',
      nameAr: 'القائمة الفاخرة السريعة',
      nameEn: 'Boutique Quick List',
      descAr: 'قائمة أفقية أنيقة مع تفاصيل الحجم وإضافة سريعة للسلة.',
      descEn: 'Refined boutique rows with volume pills and quick-add buttons.',
      badgeAr: 'قائمة أنيقة',
      badgeEn: 'Quick List',
    },
  ],
  accessories: [
    {
      id: 'layout_1',
      nameAr: 'شبكة الإكسسوارات العصرية',
      nameEn: 'Signature Accessories Grid',
      descAr: 'بانر داكن أنيق وشبكة بطاقات تبرز الخامة والألوان المتاحة.',
      descEn: 'Sleek showcase banner paired with multi-color variant studio cards.',
      badgeAr: 'عصري',
      badgeEn: 'Signature',
    },
    {
      id: 'layout_2',
      nameAr: 'رفوف القطع المختارة',
      nameEn: 'Curated Accessory Shelves',
      descAr: 'عرض قطعة بارزة في الأعلى مع رفوف أفقية للساعات والحقائب والنظارات.',
      descEn: 'Spotlight drop banner above horizontal subcategory shelves.',
      badgeAr: 'رفوف مختارة',
      badgeEn: 'Shelves',
    },
    {
      id: 'layout_3',
      nameAr: 'كتالوج التصفح السريع',
      nameEn: 'Compact Gear List',
      descAr: 'قائمة مدمجة واضحة توضح المواصفات والألوان وزر إضافة سريع.',
      descEn: 'Compact catalog rows with material specs and instant bag controls.',
      badgeAr: 'تصفح سريع',
      badgeEn: 'Compact',
    },
  ],
  general: [
    {
      id: 'layout_1',
      nameAr: 'التصميم العام 1 — شبكة عصرية',
      nameEn: 'General Layout 1 — Modern Grid',
      descAr: 'بانر القسم في الأعلى يليه شبكة منتجات منظمة بوضوح مع فلاتر فرعية.',
      descEn: 'Clean department hero banner followed by structured 4-column studio cards.',
      badgeAr: 'شبكة عصرية',
      badgeEn: 'Modern Grid',
    },
    {
      id: 'layout_2',
      nameAr: 'التصميم العام 2 — رفوف وعرض بارز',
      nameEn: 'General Layout 2 — Spotlight & Shelves',
      descAr: 'بطاقة منتج مميز منقسمة في الأعلى مع رفوف أفقية حسب الأقسام الفرعية.',
      descEn: 'Split spotlight hero plus horizontal shelves organized per subcategory.',
      badgeAr: 'رفوف أفقية',
      badgeEn: 'Shelves',
    },
    {
      id: 'layout_3',
      nameAr: 'التصميم العام 3 — قائمة كتالوج سريعة',
      nameEn: 'General Layout 3 — Express Catalog',
      descAr: 'صفوف أفقية مدمجة توضح المواصفات والخيارات مع إضافة مباشرة للسلة.',
      descEn: 'Compact horizontal catalog rows with instant variant & cart actions.',
      badgeAr: 'قائمة سريعة',
      badgeEn: 'Express List',
    },
  ],
};

export function getDesignOptionsForType(productType?: ProductType): CategoryDesignOption[] {
  if (productType && CATEGORY_DESIGN_CATALOG[productType]) {
    return CATEGORY_DESIGN_CATALOG[productType];
  }
  return CATEGORY_DESIGN_CATALOG.general;
}
