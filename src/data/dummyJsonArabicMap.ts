import { Category, ProductType } from '../types/store';

export interface DummyJsonRawProduct {
  id: number;
  title: string;
  description: string;
  category: string;
  price: number;
  discountPercentage?: number;
  stock?: number;
  brand?: string;
  sku?: string;
  weight?: number;
  warrantyInformation?: string;
  availabilityStatus?: string;
  images?: string[];
  thumbnail?: string;
}

export interface DemoCategoryTarget {
  /** Preferred existing Safqah category ID (or new demo category ID when isNewDemoCategory is true) */
  targetCategoryId: string;
  /** ProductType used to match an existing category if the user renamed/recreated it */
  fallbackProductType?: ProductType;
  /** Arabic subcategory name added under the target category */
  subcategoryAr: string;
  /** English subcategory label for fallback matching */
  subcategoryEn: string;
  /** True only when no existing Safqah category fits */
  isNewDemoCategory?: boolean;
  /** Definition used ONLY when creating a new isDemo: true category */
  newCategoryDef?: Omit<Category, 'createdAt' | 'updatedAt'>;
}

export const DEMO_SPORTS_CATEGORY: Omit<Category, 'createdAt' | 'updatedAt'> = {
  id: 'cat-demo-sports',
  nameEn: 'Sports & Fitness',
  nameAr: 'رياضة ولياقة',
  descriptionEn: 'Sports equipment, balls, rackets & training accessories',
  descriptionAr: 'معدات رياضية، كرات، مضارب ومستلزمات التمرين',
  iconName: 'Dumbbell',
  iconUrl: '',
  bannerImage: '',
  accentColor: '#059669',
  productType: 'general',
  designVariant: 'layout_1',
  backgroundMode: 'preset',
  backgroundPreset: 'auto',
  subcategories: ['معدات وإكسسوارات رياضية'],
  sortOrder: 8,
  active: true,
  showOnHome: true,
  isDemo: true,
};

export const DEMO_VEHICLES_CATEGORY: Omit<Category, 'createdAt' | 'updatedAt'> = {
  id: 'cat-demo-vehicles',
  nameEn: 'Vehicles & Motorcycles',
  nameAr: 'سيارات ودراجات',
  descriptionEn: 'Cars, scooters & motorcycles showcase',
  descriptionAr: 'سيارات، سكوترات ودراجات نارية متنوعة',
  iconName: 'Car',
  iconUrl: '',
  bannerImage: '',
  accentColor: '#475569',
  productType: 'general',
  designVariant: 'layout_3',
  backgroundMode: 'preset',
  backgroundPreset: 'auto',
  subcategories: ['سيارات', 'دراجات نارية'],
  sortOrder: 9,
  active: true,
  showOnHome: true,
  isDemo: true,
};

export const DUMMYJSON_CATEGORY_MAP: Record<string, DemoCategoryTarget> = {
  // Existing: cat-fashion (صفقة ملابس)
  'mens-shirts': {
    targetCategoryId: 'cat-fashion',
    fallbackProductType: 'clothing',
    subcategoryAr: 'قمصان رجالي',
    subcategoryEn: 'Men Shirts',
  },
  'womens-dresses': {
    targetCategoryId: 'cat-fashion',
    fallbackProductType: 'clothing',
    subcategoryAr: 'فساتين نسائية',
    subcategoryEn: 'Women Dresses',
  },
  tops: {
    targetCategoryId: 'cat-fashion',
    fallbackProductType: 'clothing',
    subcategoryAr: 'بلوزات وتوبات',
    subcategoryEn: 'Tops',
  },

  // Existing: cat-supermarket (صفقة سوبر ماركت)
  groceries: {
    targetCategoryId: 'cat-supermarket',
    fallbackProductType: 'supermarket',
    subcategoryAr: 'بقالة ومواد غذائية',
    subcategoryEn: 'Groceries',
  },

  // Existing: cat-shoes (صفقة أحذية)
  'mens-shoes': {
    targetCategoryId: 'cat-shoes',
    fallbackProductType: 'shoes',
    subcategoryAr: 'أحذية رجالي',
    subcategoryEn: 'Men Shoes',
  },
  'womens-shoes': {
    targetCategoryId: 'cat-shoes',
    fallbackProductType: 'shoes',
    subcategoryAr: 'أحذية نسائية',
    subcategoryEn: 'Women Shoes',
  },

  // Existing: cat-electronics (صفقة جوال)
  smartphones: {
    targetCategoryId: 'cat-electronics',
    fallbackProductType: 'electronics',
    subcategoryAr: 'هواتف ذكية',
    subcategoryEn: 'Smartphones',
  },
  tablets: {
    targetCategoryId: 'cat-electronics',
    fallbackProductType: 'electronics',
    subcategoryAr: 'أجهزة تابلت',
    subcategoryEn: 'Tablets',
  },
  laptops: {
    targetCategoryId: 'cat-electronics',
    fallbackProductType: 'electronics',
    subcategoryAr: 'لابتوب',
    subcategoryEn: 'Laptops',
  },
  'mobile-accessories': {
    targetCategoryId: 'cat-electronics',
    fallbackProductType: 'electronics',
    subcategoryAr: 'إكسسوارات الموبايل',
    subcategoryEn: 'Mobile Accessories',
  },

  // Existing: cat-home (صفقة أدوات منزلية)
  'kitchen-accessories': {
    targetCategoryId: 'cat-home',
    fallbackProductType: 'home',
    subcategoryAr: 'أدوات المطبخ',
    subcategoryEn: 'Kitchen Accessories',
  },
  'home-decoration': {
    targetCategoryId: 'cat-home',
    fallbackProductType: 'home',
    subcategoryAr: 'ديكور منزلي',
    subcategoryEn: 'Home Decoration',
  },
  furniture: {
    targetCategoryId: 'cat-home',
    fallbackProductType: 'home',
    subcategoryAr: 'أثاث منزلي',
    subcategoryEn: 'Furniture',
  },

  // Existing: cat-beauty (صفقة عناية شخصية)
  beauty: {
    targetCategoryId: 'cat-beauty',
    fallbackProductType: 'beauty',
    subcategoryAr: 'مكياج وتجميل',
    subcategoryEn: 'Beauty',
  },
  'skin-care': {
    targetCategoryId: 'cat-beauty',
    fallbackProductType: 'beauty',
    subcategoryAr: 'العناية بالبشرة',
    subcategoryEn: 'Skin Care',
  },
  fragrances: {
    targetCategoryId: 'cat-beauty',
    fallbackProductType: 'beauty',
    subcategoryAr: 'عطور',
    subcategoryEn: 'Fragrances',
  },

  // Existing: cat-accessories (صفقة إكسسوارات)
  'mens-watches': {
    targetCategoryId: 'cat-accessories',
    fallbackProductType: 'accessories',
    subcategoryAr: 'ساعات رجالي',
    subcategoryEn: 'Men Watches',
  },
  'womens-watches': {
    targetCategoryId: 'cat-accessories',
    fallbackProductType: 'accessories',
    subcategoryAr: 'ساعات نسائية',
    subcategoryEn: 'Women Watches',
  },
  'womens-bags': {
    targetCategoryId: 'cat-accessories',
    fallbackProductType: 'accessories',
    subcategoryAr: 'حقائب نسائية',
    subcategoryEn: 'Women Bags',
  },
  'womens-jewellery': {
    targetCategoryId: 'cat-accessories',
    fallbackProductType: 'accessories',
    subcategoryAr: 'مجوهرات نسائية',
    subcategoryEn: 'Women Jewellery',
  },
  sunglasses: {
    targetCategoryId: 'cat-accessories',
    fallbackProductType: 'accessories',
    subcategoryAr: 'نظارات شمسية',
    subcategoryEn: 'Sunglasses',
  },

  // New demo-only categories (when nothing in Safqah fits)
  'sports-accessories': {
    targetCategoryId: DEMO_SPORTS_CATEGORY.id,
    subcategoryAr: 'معدات وإكسسوارات رياضية',
    subcategoryEn: 'Sports Accessories',
    isNewDemoCategory: true,
    newCategoryDef: DEMO_SPORTS_CATEGORY,
  },
  vehicle: {
    targetCategoryId: DEMO_VEHICLES_CATEGORY.id,
    subcategoryAr: 'سيارات',
    subcategoryEn: 'Vehicles',
    isNewDemoCategory: true,
    newCategoryDef: DEMO_VEHICLES_CATEGORY,
  },
  motorcycle: {
    targetCategoryId: DEMO_VEHICLES_CATEGORY.id,
    subcategoryAr: 'دراجات نارية',
    subcategoryEn: 'Motorcycles',
    isNewDemoCategory: true,
    newCategoryDef: DEMO_VEHICLES_CATEGORY,
  },
};

const ARABIC_PRODUCT_COPY: Record<number, { name: string; desc: string }> = {
  // Beauty
  1: {
    name: 'ماسكارا إيسنس لاش برينسيس',
    desc: 'ماسكارا تمنح الرموش كثافة وطولاً واضحاً مع ثبات طويل دون تكتل لإطلالة جذابة طوال اليوم.',
  },
  2: {
    name: 'باليت ظلال عيون مع مرآة',
    desc: 'مجموعة ظلال عيون بألوان متنوعة وملمس ناعم سهل الدمج مع مرآة مدمجة للاستخدام اليومي والمناسبات.',
  },
  3: {
    name: 'بودرة تثبيت للوجه بلمسة ناعمة',
    desc: 'بودرة خفيفة تساعد على تثبيت المكياج وتقليل اللمعان لمنح البشرة مظهراً متجانساً وطبيعياً.',
  },
  4: {
    name: 'أحمر شفاه كلاسيكي أحمر',
    desc: 'أحمر شفاه بلون غني وتركيبة كريمية مرطبة تمنح شفتيك تغطية كاملة ومظهراً أنيقاً يدوم طويلاً.',
  },
  5: {
    name: 'طلاء أظافر أحمر لامع',
    desc: 'طلاء أظافر سريع الجفاف بلمعة جذابة وتغطية متساوية من أول طبقة مع ثبات ممتاز.',
  },

  // Fragrances
  6: {
    name: 'عطر كالفن كلاين سي كيه ون',
    desc: 'عطر منعش يناسب الجنسين بنفحات حمضية وزهرية متوازنة مثالي للاستخدام اليومي.',
  },
  7: {
    name: 'عطر شانيل كوكو نوار أو دو بارفيوم',
    desc: 'عطر فاخر بنفحات شرقية دافئة وأنيقة تمنحك حضوراً راقياً يدوم لساعات طويلة.',
  },
  8: {
    name: 'عطر ديور جادور للنساء',
    desc: 'عطر زهري أنيق يجمع بين الرقة والفخامة بمزيج متناغم من الزهور البيضاء والفواكه المنعشة.',
  },
  9: {
    name: 'عطر دولتشي شاين للنساء',
    desc: 'عطر صيفي مشرق بنفحات الفواكه الاستوائية والزهور لإحساس بالحيوية والانتعاش.',
  },
  10: {
    name: 'عطر غوتشي بلوم للنساء',
    desc: 'عطر زهري غني بنفحات الياسمين ومسك الروم يترك أثراً ناعماً ومميزاً طوال اليوم.',
  },

  // Furniture
  11: {
    name: 'سرير أنيبالي كولومبو الفاخر',
    desc: 'سرير بتصميم إيطالي أنيق وخامات متينة عالية الجودة يوفر راحة مثالية ويضفي فخامة على غرفة النوم.',
  },
  12: {
    name: 'أريكة أنيبالي كولومبو العصرية',
    desc: 'كنبة مريحة بتصميم فاخر وتنجيد متين تناسب غرف المعيشة العصرية وتجمع بين الأناقة والعملية.',
  },
  13: {
    name: 'طاولة جانبية للسرير من خشب الكرز',
    desc: 'كومودينو عملي من الخشب الطبيعي بتشطيب أنيق ودرج تخزين مرتب لإضافة لمسة دافئة لغرفتك.',
  },
  14: {
    name: 'كرسي مكتب واجتماعات نول سارينين',
    desc: 'كرسي تنفيذي مريح بتصميم عصري ودعم ممتاز للظهر مثالي للمكاتب وقاعات الاجتماعات.',
  },
  15: {
    name: 'وحدة حوض حمام خشبية مع مرآة',
    desc: 'طقم حوض حمام متكامل بخزانة خشبية عملية ومرآة أنيقة لتنظيم مثالي ومظهر عصري.',
  },

  // Groceries
  16: { name: 'تفاح طازج', desc: 'تفاح طازج ومقرمش بنكهة حلوة ومنعشة مثالي للأكل المباشر أو تحضير العصائر والسلطات.' },
  17: { name: 'شريحة لحم بقري طازجة', desc: 'قطعة لحم بقري طازجة عالية الجودة مناسبة للشواء أو الطهي اليومي بوجباتك المفضلة.' },
  18: { name: 'طعام قطط مغذٍ', desc: 'طعام متوازن وغني بالفيتامينات والمعادن لدعم صحة ونشاط القطط اليومية.' },
  19: { name: 'لحم دجاج طازج', desc: 'دجاج طازج نظيف جاهز للطهي والشواء والتحضير لمختلف الوصفات اليومية.' },
  20: { name: 'زيت طهي نباتي', desc: 'زيت طهي نقي وخفيف مناسب للقلي والتحمير وإعداد جميع الأطباق المنزلية.' },
  21: { name: 'خيار طازج', desc: 'خيار أخضر طازج ومقرمش مثالي للسلطات والسندويتشات اليومية.' },
  22: { name: 'طعام كلاب متوازن', desc: 'وجبة غذائية متكاملة للكلاب غنية بالبروتين والعناصر الضرورية للطاقة والنشاط.' },
  23: { name: 'بيض مائدة طازج', desc: 'بيض طازج عالي الجودة غني بالبروتين مثالي للإفطار والوصفات المنزلية والمخبوزات.' },
  24: { name: 'فيليه سمك طازج', desc: 'شريحة سمك طازجة غنية بالأوميجا 3 مناسبة للشواء أو القلي السريع.' },
  25: { name: 'فلفل رومي أخضر', desc: 'فلفل أخضر طازج بطعم منعش مثالي للسلطات والطهي والمحاشي.' },
  26: { name: 'فلفل أخضر حار', desc: 'فلفل حار طازج لإضافة نكهة مميزة وحيوية لأطباقك وتتبيلاتك.' },
  27: { name: 'برطمان عسل طبيعي', desc: 'عسل طبيعي صافي بقوام غني ومذاق حلو مناسب للإفطار والتحلية اليومية.' },
  28: { name: 'آيس كريم كريمي', desc: 'آيس كريم لذيذ بقوام غني ومنعش للاستمتاع به في الأوقات الدافئة والمناسبات.' },
  29: { name: 'عصير فواكه منعش', desc: 'عصير طبيعي المذاق ومنعش مثالي للتقديم بارداً في أي وقت من اليوم.' },
  30: { name: 'كيوي طازج', desc: 'ثمرة كيوي طازجة غنية بفيتامين سي بمذاق متوازن بين الحلاوة والحموضة.' },
  31: { name: 'ليمون طازج', desc: 'ليمون أصفر طازج غني بالعصير والنكهة المنعشة للمشروبات والأطباق والسلطات.' },
  32: { name: 'حليب طازج', desc: 'حليب مغذٍ غني بالكالسيوم والبروتين مثالي للشرب المباشر والمشروبات والمخبوزات.' },
  33: { name: 'توت بري طازج', desc: 'توت طازج غني بمضادات الأكسدة بمذاق لذيذ مناسب للسلطات والحلويات.' },
  34: { name: 'قهوة نسكافيه سريعة التحضير', desc: 'قهوة غنية النكهة وسريعة التحضير لبداية يوم مفعمة بالنشاط والتركيز.' },
  35: { name: 'بطاطس طازجة', desc: 'بطاطس منتقاة عالية الجودة مناسبة للقلي والسلق والخبز في الفرن.' },
  36: { name: 'مسحوق بروتين للرياضيين', desc: 'مكمل بروتين سريع الامتصاص لدعم بناء العضلات والتعافي بعد التمرين.' },
  37: { name: 'بصل أحمر طازج', desc: 'بصل أحمر طازج بنكهة قوية ومتوازنة أساسي لتحضير جميع الأكلات والسلطات.' },
  38: { name: 'أرز أبيض فاخر', desc: 'أرز حبة نظيفة يسهل طهيه ويمنحك قواماً مثالياً مع مختلف الأطباق الرئيسية.' },
  39: { name: 'مشروبات غازية منعشة', desc: 'مشروب غازي بارد ومنعش مناسب للوجبات والتجمعات اليومية.' },
  40: { name: 'فراولة طازجة', desc: 'فراولة حمراء طازجة وحلوة المذاق مثالية للأكل المباشر والعصائر والحلويات.' },
  41: { name: 'علبة مناديل ورقية', desc: 'مناديل ورقية ناعمة وقوية الامتصاص مناسبة للاستخدام المنزلي واليومي.' },
  42: { name: 'مياه شرب نقية', desc: 'زجاجة مياه معدنية نقية ومنعشة للحفاظ على الترطيب طوال اليوم.' },

  // Home Decoration
  43: { name: 'قطعة ديكور أرجوحة أنيقة', desc: 'تحفة ديكور عصرية بتصميم أرجوحة تضفي لمسة جمالية هادئة على الرفوف والمكاتب.' },
  44: { name: 'إطار صور شجرة العائلة', desc: 'برواز صور مميز بتصميم شجرة العائلة لحفظ وعرض أجمل الذكريات بطريقة أنيقة.' },
  45: { name: 'نبتة زينة منزلية للديكور', desc: 'نبتة ديكور صناعية بمظهر طبيعي تضفي حيوية وجمالاً على أي ركن دون عناء عناية.' },
  46: { name: 'أصيص زرع أنيق', desc: 'أصيص زراعة بتصميم عصري يناسب النباتات المنزلية الداخلية والخارجية.' },
  47: { name: 'أباجورة طاولة عصرية', desc: 'مصباح طاولة أنيق بإضاءة دافئة ومريحة مثالي لغرف النوم ومكاتب العمل.' },

  // Kitchen Accessories
  48: { name: 'ملعقة تقليب من خشب البامبو', desc: 'سباتولا من خشب الخيزران الطبيعي آمنة على أواني الطهي غير اللاصقة ومتينة للاستخدام اليومي.' },
  49: { name: 'كوب ألومنيوم أسود', desc: 'كوب أنيق ومتين بلون أسود عصري مناسب للمشروبات اليومية في المنزل أو المكتب.' },
  50: { name: 'خفاقة يدوية سوداء', desc: 'مضرب يدوي عملي بمقبض مريح لخفق البيض والصلصات والعجائن بسهولة وسرعة.' },
  51: { name: 'خلاط كهربائي متكامل', desc: 'خلاط قوي لتحضير العصائر والسموذي والصلصات بسرعة وكفاءة في مطبخك.' },
  52: { name: 'مقلاة ووك من الفولاذ الكربوني', desc: 'مقلاة عميقة بتوزيع حرارة سريع ومتساوٍ مثالية للتقليب السريع والأكلات الآسيوية.' },
  53: { name: 'لوح تقطيع عملي للمطبخ', desc: 'لوح تقطيع متين وسهل التنظيف مناسب لتحضير الخضار واللحوم والفواكه بأمان.' },
  54: { name: 'عصارة حمضيات يدوية صفراء', desc: 'عصارة عملية وسهلة الاستخدام لاستخلاص عصير الليمون والبرتقال بسرعة دون بذور.' },
  55: { name: 'قطاعة بيض مسلوق', desc: 'أداة مطبخ عملية لتقطيع البيض المسلوق إلى شرائح متساوية خلال ثوانٍ.' },
  56: { name: 'موقد كهربائي عملي', desc: 'بوتاجاز كهربائي مدمج وسهل التحكم بالحرارة مثالي للمطابخ الصغيرة والرحلات.' },
  57: { name: 'مصفاة شبك ناعمة', desc: 'مصفاة دقيقة لتصفية السوائل ونخل الدقيق والأعشاب بسهولة ونظافة.' },
  58: { name: 'شوكة مائدة استانلس', desc: 'شوكة طعام متينة بتصميم بسيط وأنيق مناسبة للاستخدام اليومي.' },
  59: { name: 'كوب زجاجي شفاف', desc: 'كوب زجاجي أنيق مناسب للمياه والعصائر والمشروبات الباردة.' },
  60: { name: 'مبشرة يدوية سوداء', desc: 'مبشرة حادة وعملية لبشر الجبن والخضار والثوم بسهولة ومجهود أقل.' },
  61: { name: 'هاند بلندر يدوي', desc: 'خلاط يدوي عملي لتحضير الشوربات والصلصات والعصائر مباشرة داخل الأواني.' },
  62: { name: 'قالب مكعبات ثلج', desc: 'قالب مرن وعملي لتحضير مكعبات الثلج وإخراجها بسهولة تامة.' },
  63: { name: 'مصفاة مطبخ متعددة الاستخدام', desc: 'مصفاة عملية لغسل الخضار والفواكه وتصفية المعكرونة بسرعة وكفاءة.' },
  64: { name: 'سكين مطبخ حاد', desc: 'سكين تقطيع بشفرة متينة ومقبض مريح لتقطيع الخضار واللحوم بدقة.' },
  65: { name: 'لانش بوكس محكم الإغلاق', desc: 'علبة حفظ طعام عملية محكمة الإغلاق مناسبة للعمل والمدرسة والرحلات.' },
  66: { name: 'فرن ميكروويف عصري', desc: 'ميكروويف سهل التشغيل لتسخين الطعام وإذابة المجمدات بسرعة وأمان.' },
  67: { name: 'حامل أكواب شجري أنيق', desc: 'منظم أكواب عملي يساعد على ترتيب الأكواب وتوفير مساحة على سطح المطبخ.' },
  68: { name: 'مقلاة طهي متينة', desc: 'طاسة عملية بتوزيع حرارة متوازن مثالية للقلي والطهي اليومي.' },
  69: { name: 'طبق تقديم أنيق', desc: 'طبق طعام بتصميم عصري بسيط مناسب للتقديم اليومي والمناسبات.' },
  70: { name: 'ملقط طعام أحمر عملي', desc: 'ملقط مطبخ مريح لتقليب وتقديم الأطعمة الساخنة والسلطات بأمان.' },
  71: { name: 'حلة طهي فضية بغطاء زجاجي', desc: 'إناء طهي متين مزود بغطاء زجاجي شفاف لمتابعة الطعام أثناء الطهي.' },
  72: { name: 'مقصوصة تقليب مثقبة', desc: 'ملعقة تقليب مثقبة عملية لتصفية الزيت والسوائل أثناء تقديم الطعام.' },
  73: { name: 'منظم توابل أنيق', desc: 'رف توابل مرتب لحفظ البهارات والتوابل في متناول يدك بشكل منظم وجذاب.' },
  74: { name: 'ملعقة طعام معدنية', desc: 'ملعقة مائدة أنيقة ومتينة بتشطيب ناعم مناسبة للاستخدام اليومي.' },
  75: { name: 'صينية تقديم عملية', desc: 'صينية أنيقة وخفيفة الوزن لتقديم المشروبات والضيافة بسهولة.' },
  76: { name: 'نشابة عجين خشبية', desc: 'نشابة من الخشب الطبيعي بمقابض مريحة لفرد العجين والمخبوزات بسلاسة.' },
  77: { name: 'قشارة خضار وفواكه صفراء', desc: 'قشارة حادة ومريحة لتقشير البطاطس والخيار والفواكه بسرعة وأمان.' },

  // Laptops
  78: { name: 'لابتوب أبل ماك بوك برو 14 إنش رمادي', desc: 'جهاز ماك بوك برو بشاشة مذهلة وأداء احترافي فائق لتطبيقات التصميم والبرمجة والمونتاج.' },
  79: { name: 'لابتوب أسوس زين بوك برو بشاشتين', desc: 'لابتوب مبتكر بشاشة مزدوجة ومواصفات قوية لزيادة الإنتاجية وتعدد المهام.' },
  80: { name: 'لابتوب هواوي ميت بوك إكس برو', desc: 'تصميم نحيف وأنيق مع شاشة عالية الدقة وأداء سريع للعمل والدراسة.' },
  81: { name: 'لابتوب لينوفو يوجا 920 قابل للطي', desc: 'جهاز مرن 2 في 1 بشاشة لمس عالية الوضوح ومناسب للعمل والتنقل اليومي.' },
  82: { name: 'لابتوب ديل XPS 13 9300', desc: 'لابتوب فائق النحافة بإطار شاشة نحيف وأداء موثوق لرواد الأعمال والطلاب.' },

  // Men's Shirts
  83: { name: 'قميص رجالي كاروهات أزرق وأسود', desc: 'قميص كاجوال مريح بنقشة كاروهات كلاسيكية مناسب للخروجات اليومية.' },
  84: { name: 'تيشيرت رجالي جيجابايت أوروس', desc: 'تيشيرت قطني مريح بطبعة عصرية مناسب للارتداء اليومي والكاجوال.' },
  85: { name: 'قميص رجالي منقوش كاجوال', desc: 'قميص بقماش ناعم وتصميم عصري سهل التنسيق مع البنطلونات الجينز والكاجوال.' },
  86: { name: 'قميص رجالي نصف كم', desc: 'قميص صيفي خفيف يسمح بالتهوية مثالي للأجواء الدافئة والإطلالات اليومية.' },
  87: { name: 'قميص رجالي كاروهات أنيق', desc: 'قميص متقن الصنع بخامة مريحة وقصة عصرية لإطلالة كاجوال مرتبة.' },

  // Men's Shoes
  88: { name: 'حذاء نايك إير جوردن 1 أحمر وأسود', desc: 'حذاء رياضي أيقوني بتصميم كلاسيكي وتوسيد مريح يمنحك إطلالة جريئة وأداء مميزاً.' },
  89: { name: 'حذاء نايك رياضي للتدريب', desc: 'حذاء رياضي متين بنعل مانع للانزلاق يمنحك ثباتاً وراحة أثناء التمارين والحركة.' },
  90: { name: 'حذاء بوما فيوتشر رايدر الرياضي', desc: 'سنيكرز خفيف الوزن بألوان عصرية وتوسيد ناعم مناسب للمشي والاستخدام اليومي.' },
  91: { name: 'حذاء رياضي أوف وايت وأحمر', desc: 'حذاء سنيكرز عصري بنعل مرن ومريح مثالي للجري الخفيف والإطلالات اليومية.' },
  92: { name: 'سنيكرز رياضي أوف وايت مع أحمر', desc: 'تصميم شبابي أنيق مع تهوية جيدة وبطانة مريحة لارتداء طويل دون إرهاق.' },

  // Men's Watches
  93: { name: 'ساعة رجالي بسوار جلد بني', desc: 'ساعة يد كلاسيكية أنيقة بحزام جلدي بني مريح تناسب الملابس الرسمية والكاجوال.' },
  94: { name: 'ساعة لونجين ماستر كوليكشن', desc: 'ساعة فاخرة بتصميم سويسري دقيق وإطار معدني أنيق لإطلالة رسمية راقية.' },
  95: { name: 'ساعة رولكس تشيليني ديت ميناء أسود', desc: 'ساعة فاخرة بميناء أسود أنيق وحرفية عالية مثالية للمناسبات الخاصة.' },
  96: { name: 'ساعة رولكس تشيليني مونفيز', desc: 'تصميم كلاسيكي فريد مع مؤشر أطوار القمر وتشطيب فاخر يعكس الأناقة الرفيعة.' },
  97: { name: 'ساعة رولكس ديت جست', desc: 'واحدة من أشهر الساعات الفاخرة بتصميم خالد وميناء واضح ومقاومة ممتازة.' },
  98: { name: 'ساعة رولكس صبمارينر', desc: 'ساعة رياضية فاخرة بتصميم جريء وهيكل معدني متين يناسب الإطلالات الرسمية واليومية.' },

  // Mobile Accessories
  99: { name: 'مكبر صوت ذكي أمازون إيكو بلس', desc: 'سماعة ذكية بصوت نقي وواضح وتكامل سهل مع الأجهزة المنزلية الذكية.' },
  100: { name: 'سماعات أبل إيربودز لاسلكية', desc: 'سماعات أذن لاسلكية بصوت متوازن واتصال سريع وسهل مع هواتفك وأجهزتك.' },
  101: { name: 'سماعة أبل إيربودز ماكس فضي', desc: 'سماعة رأس فاخرة بعزل ضوضاء متقدم وصوت محيطي مذهل وتصميم معدني أنيق.' },
  102: { name: 'شاحن أبل لاسلكي إير باور', desc: 'قاعدة شحن لاسلكي عملية تتيح شحن أجهزتك بسهولة ودون فوضى أسلاك.' },
  103: { name: 'سماعة أبل هوم بود ميني رمادي', desc: 'مكبر صوت ذكي بحجم مدمج وصوت محيطي غني يناسب الغرف والمكاتب.' },
  104: { name: 'شاحن أبل أصلي للآيفون', desc: 'رأس شحن سريع وموثوق بتصميم مدمج آمن لحماية بطارية جهازك.' },
  105: { name: 'بطارية أبل ماجسيف المحمولة', desc: 'باور بانك مغناطيسي أنيق يلتصق بهاتفك بسهولة لشحن إضافي أثناء التنقل.' },
  106: { name: 'ساعة أبل الذكية الإصدار 4 ذهبي', desc: 'ساعة ذكية أنيقة لمتابعة اللياقة والنشاط اليومي واستقبال الإشعارات بسهولة.' },
  107: { name: 'سماعات بيتس فليكس اللاسلكية', desc: 'سماعات رياضية خفيفة بعمر بطارية طويل وجودة صوت واضحة للاستخدام اليومي.' },
  108: { name: 'جراب آيفون 12 سيليكون ماجسيف', desc: 'حافظة سيليكون ناعمة الملمس مع دعم الشحن المغناطيسي وحماية ممتازة من الصدمات.' },
  109: { name: 'حامل تصوير أحادي مونوبود', desc: 'عصا تصوير خفيفة ومتينة تساعدك على التقاط صور وفيديوهات أكثر ثباتاً.' },
  110: { name: 'إضاءة سيلفي مع حامل للهاتف', desc: 'مصباح سيلفي عملي لإضاءة متوازنة وواضحة أثناء التصوير والمكالمات المرئية.' },
  111: { name: 'عصا سيلفي قابلة للتمديد', desc: 'حامل سيلفي عملي قابل للطي والتعديل لالتقاط صور جماعية وفيديوهات بسهولة.' },
  112: { name: 'حامل كاميرا استوديو احترافي', desc: 'قاعدة كاميرا متينة ومستقرة مناسبة للتصوير الاحترافي والبث المباشر.' },

  // Motorcycles
  113: { name: 'دراجة نارية كلاسيكية', desc: 'دراجة نارية عملية بأداء متوازن ومناسبة للتنقل اليومي داخل المدينة.' },
  114: { name: 'دراجة نارية كاواساكي Z800', desc: 'دراجة رياضية قوية بمحرك عالي الأداء وتصميم هجومي لعشاق السرعة.' },
  115: { name: 'دراجة سباق MotoGP CI.H1', desc: 'دراجة نارية رياضية بمواصفات سباق احترافية وانسيابية هوائية متقدمة.' },
  116: { name: 'سكوتر عملي للمدينة', desc: 'سكوتر اقتصادي وسهل القيادة مثالي للمشاوير اليومية والازدحام المروري.' },
  117: { name: 'دراجة نارية سبورت بايك', desc: 'دراجة رياضية بتصميم انسيابي وتحكم دقيق وأداء مميز على الطرق السريعة.' },

  // Skin Care
  118: { name: 'غسول يدين أتيتود سوبر ليفز', desc: 'صابون يدين لطيف بمكونات طبيعية ينظف بفعالية ويحافظ على نعومة البشرة.' },
  119: { name: 'غسول جسم أولاي بزبدة الشيا', desc: 'غسول جسم مرطب وغني بزبدة الشيا يمنح بشرتك نعومة وترطيباً يدومان طوال اليوم.' },
  120: { name: 'لوشن فازلين للرجال للجسم والوجه', desc: 'مرطب سريع الامتصاص غير دهني يحمي البشرة من الجفاف ويمنحها ملمساً صحياً.' },

  // Smartphones
  121: { name: 'آيفون 5s', desc: 'هاتف ذكي مدمج الحجم بتصميم معدني كلاسيكي وأداء عملي للمكالمات والتطبيقات الأساسية.' },
  122: { name: 'آيفون 6', desc: 'هاتف آيفون نحيف بشاشة واضحة وكاميرا جيدة ومناسب للاستخدام اليومي.' },
  123: { name: 'آيفون 13 برو', desc: 'هاتف رائد بكاميرا احترافية ثلاثية وشاشة عالية السلاسة وأداء قوي جداً.' },
  124: { name: 'آيفون X', desc: 'هاتف بتصميم زجاجي أنيق وشاشة كاملة واضحة وكاميرا مزدوجة ممتازة.' },
  125: { name: 'أوبو A57', desc: 'هاتف عملي ببطارية قوية وشاشة واضحة مناسب للاستخدام اليومي بسعر اقتصادي.' },
  126: { name: 'أوبو F19 برو بلس', desc: 'هاتف أنيق بشاشة أموليد وكاميرا متقدمة وشحن سريع يناسب عشاق التصوير.' },
  127: { name: 'أوبو K1', desc: 'هاتف متوازن بأداء جيد وشاشة واسعة وتصميم عصري بألوان جذابة.' },
  128: { name: 'ريلمي C35', desc: 'هاتف اقتصادي بتصميم نحيف وبطارية كبيرة تدوم طوال اليوم.' },
  129: { name: 'ريلمي X', desc: 'هاتف ذكي بشاشة كاملة وكاميرا عالية الدقة وأداء سلس للألعاب والتطبيقات.' },
  130: { name: 'ريلمي XT', desc: 'هاتف بكاميرا خلفية عالية الدقة وشاشة أموليد واضحة وأداء قوي.' },
  131: { name: 'سامسونج جالاكسي S7', desc: 'هاتف أنيق بكاميرا سريعة الالتقاط وشاشة حادة الألوان وتصميم مقاوم للماء.' },
  132: { name: 'سامسونج جالاكسي S8', desc: 'هاتف بشاشة منحنية كاملة وتصميم زجاجي فاخر وأداء سلس.' },
  133: { name: 'سامسونج جالاكسي S10', desc: 'هاتف رائد بكاميرات متعددة وشاشة سينمائية مذهلة وأداء موثوق.' },
  134: { name: 'فيفو S1', desc: 'هاتف أنيق بكاميرا سيلفي واضحة وبطارية تدوم طويلاً طوال اليوم.' },
  135: { name: 'فيفو V9', desc: 'هاتف بتصميم عصري وشاشة كبيرة ومناسبة لمشاهدة الفيديوهات والتصفح.' },
  136: { name: 'فيفو X21', desc: 'هاتف مميز بتصميم نحيف وأداء متوازن وتجربة استخدام سلسة.' },

  // Sports Accessories
  137: { name: 'كرة قدم أمريكية', desc: 'كرة متينة بملمس مانع للانزلاق مناسبة للتدريبات واللعب الخارجي.' },
  138: { name: 'كرة بيسبول', desc: 'كرة بيسبول قياسية بخياطة متقنة ومتانة عالية للتمارين والمباريات.' },
  139: { name: 'قفاز بيسبول جلدي', desc: 'قفاز مريح ومرن يوفر تحكماً وحماية ممتازة لليد أثناء اللعب.' },
  140: { name: 'كرة سلة رياضية', desc: 'كرة سلة متوازنة ذات ارتداد ممتاز ومناسبة للملاعب الداخلية والخارجية.' },
  141: { name: 'طوق كرة سلة معدني', desc: 'حلقة سلة متينة سهلة التركيب مناسبة للتمارين المنزلية والملاعب.' },
  142: { name: 'كرة كريكت', desc: 'كرة كريكت قياسية بتصميم متين مثالية للتمارين واللعب التنافسي.' },
  143: { name: 'مضرب كريكت خشبي', desc: 'مضرب متوازن وخفيف الوزن بمقبض مريح لتحكم أفضل أثناء اللعب.' },
  144: { name: 'خوذة حماية للكريكت', desc: 'خوذة واقية قوية مزودة بشبكة أمامية لتوفير أقصى درجات الأمان.' },
  145: { name: 'مجموعة أوتاد كريكت', desc: 'طقم أوتاد متين وسهل التثبيت مناسب للتمارين والمباريات الودية.' },
  146: { name: 'ريشة تنس ريشة', desc: 'كرة ريشة خفيفة ذات طيران مستقر مناسبة لمباريات البادمنتون والترفيه.' },
  147: { name: 'كرة قدم قياسية', desc: 'كرة قدم عالية الجودة بخياطة قوية وتوازن ممتاز على الملاعب.' },
  148: { name: 'كرة جولف', desc: 'كرة جولف مصممة لدقة الطيران ومسافة ضرب أطول في الملعب.' },
  149: { name: 'مضرب جولف حديدي', desc: 'مضرب جولف متوازن ودقيق بمقبض مريح لتحسين جودة الضربات.' },
  150: { name: 'مضرب بيسبول معدني', desc: 'مضرب خفيف ومتين يوفر سرعة تأرجح عالية وتحكماً ممتازاً.' },
  151: { name: 'كرة تنس أرضي', desc: 'كرة تنس عالية المرونة والارتداد مناسبة للملاعب المختلفة والتدريب اليومي.' },
  152: { name: 'مضرب تنس أرضي', desc: 'مضرب خفيف الوزن بإطار قوي يجمع بين القوة والتحكم أثناء اللعب.' },
  153: { name: 'كرة طائرة رياضية', desc: 'كرة طائرة ناعمة الملمس ومتوازنة مثالية للتمارين واللعب على الشاطئ أو الملعب.' },

  // Sunglasses
  154: { name: 'نظارة شمسية سوداء أنيقة', desc: 'نظارة شمسية عصرية بعدسات داكنة تحمي العين من الأشعة الضارة وتكمل إطلالتك.' },
  155: { name: 'نظارة شمسية كلاسيكية', desc: 'تصميم كلاسيكي خفيف يناسب جميع أشكال الوجوه ويوفر حماية مريحة تحت الشمس.' },
  156: { name: 'نظارة شمسية أخضر وأسود', desc: 'إطار جريء بلونين متناسقين يجمع بين الحماية البصرية والأناقة العصرية.' },
  157: { name: 'نظارة شمسية للحفلات والإطلالات الجريئة', desc: 'نظارة بتصميم شبابي مرح مثالية للخروجات الصيفية والمناسبات غير الرسمية.' },
  158: { name: 'نظارة شمسية عصرية', desc: 'نظارة عملية خفيفة الوزن بعدسات عالية الوضوح للاستخدام اليومي.' },

  // Tablets
  159: { name: 'آيباد ميني 2021 ستارلايت', desc: 'تابلت مدمج وقوي بشاشة عالية الدقة مثالي للقراءة والدراسة والعمل أثناء التنقل.' },
  160: { name: 'تابلت سامسونج جالاكسي تاب S8 بلس رمادي', desc: 'جهاز تابلت رائد بشاشة كبيرة مذهلة وأداء فائق مناسب للإنتاجية والترفيه.' },
  161: { name: 'تابلت سامسونج جالاكسي تاب أبيض', desc: 'تابلت عملي بشاشة واضحة وعمر بطارية ممتاز مناسب للعائلة والدراسة.' },

  // Tops
  162: { name: 'فستان كاجوال أزرق قصير', desc: 'تصميم ناعم وخفيف بلون أزرق هادئ مثالي للإطلالات اليومية والصيفية.' },
  163: { name: 'فستان صيفي بناتي', desc: 'فستان مريح بخامة خفيفة يسمح بحرية الحركة ومثالي للأجواء الدافئة.' },
  164: { name: 'فستان رمادي أنيق', desc: 'فستان بقصة بسيطة وعصرية يسهل تنسيقه مع الإكسسوارات اليومية.' },
  165: { name: 'فستان قصير كاجوال', desc: 'قطعة عملية وأنيقة بتفاصيل ناعمة تناسب الخروجات اليومية.' },
  166: { name: 'فستان بنقشة كاروهات', desc: 'فستان عصري بنقشة ترتان جذابة يجمع بين الأسلوب الكلاسيكي والعصري.' },

  // Vehicles
  167: { name: 'سيارة كرايسلر 300 تورينج', desc: 'سيارة سيدان فاخرة بمقصورة واسعة وأداء قوي وتجربة قيادة هادئة ومريحة.' },
  168: { name: 'سيارة دودج تشارجر SXT', desc: 'سيدان رياضية جريئة بتصميم أيقوني وأداء ديناميكي مميز على الطرق السريعة.' },
  169: { name: 'سيارة دودج هورنت GT بلس', desc: 'سيارة كروس أوفر رياضية تجمع بين التكنولوجيا الحديثة والكفاءة والأداء الرشيق.' },
  170: { name: 'سيارة دودج دورانجو SXT', desc: 'سيارة عائلية SUV واسعة وقوية مثالية للسفر والرحلات الطويلة.' },
  171: { name: 'سيارة كرايسلر باسيفيكا تورينج', desc: 'سيارة ميني فان عائلية مريحة بمساحات تخزين كبيرة وتجهيزات أمان متكاملة.' },

  // Women's Bags
  172: { name: 'حقيبة يد نسائية زرقاء', desc: 'حقيبة أنيقة بلون أزرق جذاب ومساحة عملية لتنظيم مستلزماتك اليومية.' },
  173: { name: 'حقيبة يد نسائية جلد طبيعي Heshe', desc: 'حقيبة فاخرة من الجلد المتين بتفاصيل دقيقة تناسب العمل والمناسبات.' },
  174: { name: 'حقيبة برادا نسائية فاخرة', desc: 'حقيبة راقية بتصميم أيقوني وتشطيب فاخر تضيف لمسة فخامة لإطلالتك.' },
  175: { name: 'حقيبة ظهر بيضاء جلد صناعي', desc: 'شنطة ظهر عملية وخفيفة الوزن بلون أبيض أنيق مثالية للجامعة والخروجات.' },
  176: { name: 'حقيبة يد نسائية سوداء كلاسيكية', desc: 'شنطة سوداء متعددة الاستخدامات سهلة التنسيق مع مختلف الأزياء اليومية والرسمية.' },

  // Women's Dresses
  177: { name: 'فستان سهرة نسائي أسود', desc: 'فستان طويل فاخر بتصميم أنيق وقصة راقية مثالي للحفلات والمناسبات الخاصة.' },
  178: { name: 'طقم كورسيه جلد مع تنورة', desc: 'إطلالة عصرية جريئة تجمع بين الأناقة والتميز بتفاصيل متقنة.' },
  179: { name: 'كورسيه أنيق مع تنورة سوداء', desc: 'تصميم أنثوي أنيق مناسب للسهرات والمناسبات بإطلالة متكاملة.' },
  180: { name: 'فستان كاجوال بتصميم كلاسيكي', desc: 'فستان مريح وأنيق بقصة انسيابية مثالي للخروجات اليومية.' },
  181: { name: 'بدلة نسائية مارني أحمر وأسود', desc: 'طقم رسمي فاخر بألوان متباينة وقصة متقنة يمنحك حضوراً مميزاً.' },

  // Women's Jewellery
  182: { name: 'قرط كريستال أخضر أنيق', desc: 'حلق نسائي لامع بفصوص كريستال خضراء تضيف لمسة فاخرة لإطلالتك.' },
  183: { name: 'قرط بيضاوي أخضر', desc: 'تصميم ناعم وخفيف بلون أخضر جذاب مناسب للاستخدام اليومي والمناسبات.' },
  184: { name: 'قرط بتصميم استوائي', desc: 'حلق عصري بتفاصيل صيفية مميزة يمنح إطلالتك لمسة حيوية ومختلفة.' },

  // Women's Shoes
  185: { name: 'سليبر نسائي أسود وبني', desc: 'سليبر يومي مريح بنعل ناعم وتصميم بسيط مناسب للمنزل والخروجات السريعة.' },
  186: { name: 'حذاء كعب عالٍ كالفن كلاين', desc: 'حذاء نسائي فاخر بكعب أنيق وتشطيب متقن مثالي للسهرات والمناسبات الرسمية.' },
  187: { name: 'حذاء نسائي ذهبي لامع', desc: 'حذاء أنيق بلون ذهبي جذاب يضفي لمسة احتفالية مميزة على إطلالتك.' },
  188: { name: 'حذاء نسائي يومي مريح', desc: 'حذاء خفيف وعملي مناسب للمشي اليومي لساعات طويلة براحة تامة.' },
  189: { name: 'حذاء نسائي أحمر أنيق', desc: 'حذاء بلون أحمر جريء وتصميم أنثوي جذاب يبرز أناقتك في كل مناسبة.' },

  // Women's Watches
  190: { name: 'ساعة IWC إنجينيور أوتوماتيك ستيل', desc: 'ساعة فاخرة بهيكل معدني مصقول وآلية أوتوماتيكية دقيقة لعشاق الأناقة الرفيعة.' },
  191: { name: 'ساعة رولكس تشيليني مونفيز نسائية', desc: 'ساعة استثنائية بتفاصيل فاخرة ومؤشر أطوار القمر لإطلالة كلاسيكية لا تُنسى.' },
  192: { name: 'ساعة رولكس ديت جست نسائية', desc: 'ساعة يد راقية تجمع بين التصميم الخالد والدقة السويسرية العالية.' },
  193: { name: 'ساعة نسائية ذهبية أنيقة', desc: 'ساعة فخمة بلمعة ذهبية راقية تناسب السهرات والمناسبات الخاصة.' },
  194: { name: 'ساعة يد نسائية كلاسيكية', desc: 'ساعة يومية أنيقة بتصميم ناعم يسهل تنسيقها مع الإكسسوارات والملابس المختلفة.' },
};

const CATEGORY_AR_FALLBACK_LABEL: Record<string, string> = {
  beauty: 'منتج تجميل',
  fragrances: 'عطر',
  furniture: 'قطعة أثاث',
  groceries: 'منتج غذائي',
  'home-decoration': 'قطعة ديكور منزلي',
  'kitchen-accessories': 'أداة مطبخ',
  laptops: 'جهاز لابتوب',
  'mens-shirts': 'قميص رجالي',
  'mens-shoes': 'حذاء رجالي',
  'mens-watches': 'ساعة رجالي',
  'mobile-accessories': 'إكسسوار موبايل',
  motorcycle: 'دراجة نارية',
  'skin-care': 'منتج عناية بالبشرة',
  smartphones: 'هاتف ذكي',
  'sports-accessories': 'معدة رياضية',
  sunglasses: 'نظارة شمسية',
  tablets: 'جهاز تابلت',
  tops: 'بلوزة نسائية',
  vehicle: 'سيارة',
  'womens-bags': 'حقيبة نسائية',
  'womens-dresses': 'فستان نسائي',
  'womens-jewellery': 'قطعة مجوهرات',
  'womens-shoes': 'حذاء نسائي',
  'womens-watches': 'ساعة نسائية',
};

export function getArabicProductCopy(item: DummyJsonRawProduct): {
  name: string;
  description: string;
} {
  const mapped = ARABIC_PRODUCT_COPY[item.id];
  if (mapped) {
    return { name: mapped.name, description: mapped.desc };
  }
  const catLabel = CATEGORY_AR_FALLBACK_LABEL[item.category] || 'منتج متنوع';
  const brandSuffix = item.brand ? ` من ${item.brand}` : '';
  return {
    name: `${catLabel}${brandSuffix} - ${item.title}`.slice(0, 140),
    description: `${catLabel} بجودة عالية${brandSuffix} للاستخدام اليومي، متوفر الآن ببيانات تجريبية للمعاينة.`,
  };
}

/**
 * Converts DummyJSON USD-like prices into sensible EGP prices,
 * cleanly rounded and guaranteed within Firestore rules (0 < price <= 990000).
 */
export function convertUsdToSensibleEgp(
  usdPrice: number,
  category: string,
  discountPercentage = 0
): { price: number; compareAtPrice?: number } {
  const base = Number.isFinite(usdPrice) && usdPrice > 0 ? usdPrice : 1;

  // Approximate realistic Egyptian retail scale by category
  const multiplierByCategory: Record<string, number> = {
    groceries: 42,
    beauty: 35,
    'skin-care': 35,
    'kitchen-accessories': 38,
    'home-decoration': 38,
    'sports-accessories': 38,
    sunglasses: 32,
    'womens-jewellery': 35,
    'mens-shirts': 34,
    tops: 34,
    'womens-dresses': 36,
    'mens-shoes': 36,
    'womens-shoes': 36,
    'womens-bags': 38,
    fragrances: 42,
    'mobile-accessories': 40,
    smartphones: 42,
    tablets: 42,
    laptops: 42,
    furniture: 35,
    'mens-watches': 45,
    'womens-watches': 45,
    motorcycle: 36,
    vehicle: 26, // keeps high-ticket cars sensible & within Firestore <= 1,000,000 rule
  };

  const multiplier = multiplierByCategory[category] ?? 40;
  let egp = base * multiplier;

  // Nice clean rounding based on magnitude
  if (egp < 100) {
    egp = Math.max(10, Math.round(egp / 5) * 5);
  } else if (egp < 1000) {
    egp = Math.round(egp / 10) * 10;
  } else if (egp < 20000) {
    egp = Math.round(egp / 50) * 50;
  } else {
    egp = Math.round(egp / 500) * 500;
  }

  // Ensure strictly within Firestore rule limit (0 < price <= 1,000,000)
  const price = Math.min(990000, Math.max(10, egp));

  const pct = Number(discountPercentage);
  if (Number.isFinite(pct) && pct >= 5 && pct <= 70) {
    const rawOriginal = price / (1 - pct / 100);
    let roundedOriginal =
      rawOriginal < 1000
        ? Math.round(rawOriginal / 10) * 10
        : rawOriginal < 20000
        ? Math.round(rawOriginal / 50) * 50
        : Math.round(rawOriginal / 500) * 500;
    if (roundedOriginal > price && roundedOriginal <= 1000000) {
      return { price, compareAtPrice: roundedOriginal };
    }
  }

  return { price };
}

export function getDefaultSizesForCategory(category: string): string[] {
  if (category === 'mens-shoes') return ['40', '41', '42', '43', '44'];
  if (category === 'womens-shoes') return ['37', '38', '39', '40', '41'];
  if (category === 'mens-shirts' || category === 'womens-dresses' || category === 'tops') {
    return ['S', 'M', 'L', 'XL'];
  }
  return [];
}

/**
 * Resolve which existing Safqah category fits a DummyJSON category target.
 * Returns the matched existing Category, or null if a new demo category should be created.
 */
export function findMatchingExistingCategory(
  target: DemoCategoryTarget,
  existingCategories: Category[]
): Category | null {
  if (target.isNewDemoCategory) {
    return existingCategories.find((c) => c.id === target.targetCategoryId) || null;
  }
  const byId = existingCategories.find((c) => c.id === target.targetCategoryId);
  if (byId) return byId;

  if (target.fallbackProductType) {
    const byType = existingCategories.find(
      (c) => !c.isDemo && c.productType === target.fallbackProductType
    );
    if (byType) return byType;
  }
  return null;
}
