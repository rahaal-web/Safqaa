import React from 'react';
import {
  Award,
  Baby,
  CheckCircle2,
  Clock,
  Cpu,
  Crown,
  Dumbbell,
  Flame,
  Footprints,
  Gift,
  Headphones,
  Heart,
  Home,
  Laptop,
  Layers,
  LayoutGrid,
  Leaf,
  Package,
  Percent,
  RefreshCw,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Truck,
  Tv,
  User,
  Users,
  Utensils,
  Watch,
  Zap,
} from 'lucide-react';

export const CATEGORY_ICON_OPTIONS: {
  name: string;
  labelEn: string;
  labelAr: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}[] = [
  { name: 'Footprints', labelEn: 'Footwear', labelAr: 'أحذية', Icon: Footprints },
  { name: 'ShoppingBasket', labelEn: 'Supermarket', labelAr: 'سوبر ماركت', Icon: ShoppingBasket },
  { name: 'Shirt', labelEn: 'Fashion', labelAr: 'ملابس', Icon: Shirt },
  { name: 'Smartphone', labelEn: 'Phones & Tech', labelAr: 'هواتف وتقنية', Icon: Smartphone },
  { name: 'Home', labelEn: 'Home', labelAr: 'أدوات منزلية', Icon: Home },
  { name: 'Sparkles', labelEn: 'Personal Care', labelAr: 'عناية شخصية', Icon: Sparkles },
  { name: 'Watch', labelEn: 'Accessories', labelAr: 'إكسسوارات', Icon: Watch },
  { name: 'Laptop', labelEn: 'Computers', labelAr: 'كمبيوتر', Icon: Laptop },
  { name: 'Headphones', labelEn: 'Audio', labelAr: 'صوتيات', Icon: Headphones },
  { name: 'Tv', labelEn: 'Appliances', labelAr: 'أجهزة', Icon: Tv },
  { name: 'Dumbbell', labelEn: 'Sports & Gym', labelAr: 'رياضة وجيم', Icon: Dumbbell },
  { name: 'Utensils', labelEn: 'Kitchen', labelAr: 'مطبخ', Icon: Utensils },
  { name: 'Gift', labelEn: 'Gifts', labelAr: 'هدايا', Icon: Gift },
  { name: 'ShoppingBag', labelEn: 'Deals', labelAr: 'صفقات', Icon: ShoppingBag },
  { name: 'Zap', labelEn: 'Flash', labelAr: 'سريع', Icon: Zap },
  { name: 'Package', labelEn: 'General', labelAr: 'عام', Icon: Package },
  { name: 'Tag', labelEn: 'Offers', labelAr: 'عروض', Icon: Tag },
  { name: 'Layers', labelEn: 'Collections', labelAr: 'تشكيلات', Icon: Layers },
  { name: 'Leaf', labelEn: 'Fresh & Natural', labelAr: 'طبيعي وطازج', Icon: Leaf },
  { name: 'Truck', labelEn: 'Delivery', labelAr: 'توصيل سريع', Icon: Truck },
  { name: 'ShieldCheck', labelEn: 'Warranty & Trust', labelAr: 'ضمان وجودة', Icon: ShieldCheck },
  { name: 'RefreshCw', labelEn: 'Easy Return', labelAr: 'استبدال مرن', Icon: RefreshCw },
  { name: 'Award', labelEn: 'Authentic', labelAr: 'أصلي 100%', Icon: Award },
  { name: 'CheckCircle2', labelEn: 'Verified', labelAr: 'موثوق', Icon: CheckCircle2 },
  { name: 'Cpu', labelEn: 'Tech Specs', labelAr: 'تقنية حديثة', Icon: Cpu },
  { name: 'Clock', labelEn: 'Express Time', labelAr: 'سرعة فائقة', Icon: Clock },
  { name: 'Percent', labelEn: 'Discount', labelAr: 'خصومات', Icon: Percent },
  { name: 'Star', labelEn: 'Top Rated', labelAr: 'تقييم عالي', Icon: Star },
  { name: 'LayoutGrid', labelEn: 'All', labelAr: 'الكل', Icon: LayoutGrid },
  { name: 'User', labelEn: 'Men / Single', labelAr: 'رجالي / فرد', Icon: User },
  { name: 'Users', labelEn: 'Family / Group', labelAr: 'عائلي / الكل', Icon: Users },
  { name: 'Baby', labelEn: 'Kids / Baby', labelAr: 'أطفال', Icon: Baby },
  { name: 'Heart', labelEn: 'Women / Favorites', labelAr: 'حريمي / مفضلة', Icon: Heart },
  { name: 'Crown', labelEn: 'Premium', labelAr: 'مميز', Icon: Crown },
  { name: 'Flame', labelEn: 'Trending', labelAr: 'الأكثر طلباً', Icon: Flame },
];

export const SUBCATEGORY_ALL_ICON_KEY = '_all';

export function inferSubcategoryIconName(subName: string): string {
  const key = (subName || '').trim().toLowerCase();
  if (
    !key ||
    key === 'all' ||
    key === SUBCATEGORY_ALL_ICON_KEY ||
    key === '__all__' ||
    key === 'الكل'
  ) {
    return 'LayoutGrid';
  }
  if (/kid|child|baby|junior|boy|girl|طفل|اطفال|أطفال|ولادي|بناتي/.test(key)) return 'Baby';
  if (/women|woman|female|lady|ladies|girl|حريمي|نسائي|بنات|ستات/.test(key)) return 'Heart';
  if (/men|man|male|gent|رجالي|شباب/.test(key)) return 'User';
  if (/active|sport|gym|fit|train|run|athle|رياض|جيم|تمرين|جري/.test(key)) return 'Dumbbell';
  if (/shoe|sneaker|boot|sandal|foot|حذاء|أحذية|جزمة|سنيكر/.test(key)) return 'Footprints';
  if (/cloth|shirt|hoodie|jacket|pant|wear|fashion|ملابس|تيشيرت|هودي|جاكيت/.test(key)) return 'Shirt';
  if (/phone|mobile|smart|موبايل|هاتف|جوال/.test(key)) return 'Smartphone';
  if (/laptop|pc|comput|كمبيوتر|لابتوب/.test(key)) return 'Laptop';
  if (/audio|head|ear|سماع|صوت/.test(key)) return 'Headphones';
  if (/tv|screen|appliance|شاشة|تلفزيون|أجهزة/.test(key)) return 'Tv';
  if (/watch|ساعة|ساعات/.test(key)) return 'Watch';
  if (/bag|access|شنط|اكسسوار|إكسسوار/.test(key)) return 'ShoppingBag';
  if (/food|market|groc|fresh|fruit|veg|snack|drink|سوبر|ماركت|طعام|أكل|مشروب|خضار|فاكهة/.test(key)) return 'ShoppingBasket';
  if (/kitchen|cook|مطبخ|أدوات/.test(key)) return 'Utensils';
  if (/home|living|decor|منزل|بيت|ديكور/.test(key)) return 'Home';
  if (/beauty|skin|care|perfume|makeup|عناية|تجميل|عطور/.test(key)) return 'Sparkles';
  if (/gift|هدية|هدايا/.test(key)) return 'Gift';
  if (/offer|deal|sale|discount|عرض|عروض|خصم|تخفيض/.test(key)) return 'Percent';
  if (/new|trend|hot|جديد|ترند/.test(key)) return 'Flame';
  if (/premium|luxury|vip|فخم|مميز/.test(key)) return 'Crown';
  if (/organic|natural|leaf|طبيعي|أورجانيك/.test(key)) return 'Leaf';
  return 'Tag';
}

export function renderCategoryIcon(
  iconName?: string,
  className = 'w-5 h-5',
  style?: React.CSSProperties
): React.ReactNode {
  const match = CATEGORY_ICON_OPTIONS.find((item) => item.name === iconName);
  const Icon = match ? match.Icon : Package;
  return <Icon className={className} style={style} />;
}
