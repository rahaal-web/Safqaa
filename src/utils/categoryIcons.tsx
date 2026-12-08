import React from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  Dumbbell,
  Footprints,
  Gift,
  Headphones,
  Home,
  Laptop,
  Layers,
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
];

export function renderCategoryIcon(
  iconName?: string,
  className = 'w-5 h-5',
  style?: React.CSSProperties
): React.ReactNode {
  const match = CATEGORY_ICON_OPTIONS.find((item) => item.name === iconName);
  const Icon = match ? match.Icon : Package;
  return <Icon className={className} style={style} />;
}
