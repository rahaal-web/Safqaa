import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  LEGAL_LAST_UPDATED_AR,
  LEGAL_LAST_UPDATED_EN,
  LEGAL_NAV_ITEMS,
  resolveBusinessInfo,
} from '../utils/legalInfo';
import { AppPage } from '../types/store';
import { DeleteAccountSection } from './DeleteAccountSection';

interface LegalPageProps {
  page: Extract<AppPage, 'privacy' | 'terms' | 'returns' | 'contact' | 'delete-account'>;
}

const SectionCard: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section className="bg-[var(--bg-card)] rounded-3xl p-5 sm:p-6 border border-[var(--border-color)] space-y-3">
    <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
      {title}
    </h2>
    <div className="text-xs sm:text-sm text-[var(--text-secondary)] leading-[1.9] space-y-2.5">
      {children}
    </div>
  </section>
);

export const LegalPages: React.FC<LegalPageProps> = ({ page }) => {
  const { user, isRtl, navigate, storeConfig } = useStore();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;
  const info = resolveBusinessInfo(storeConfig);
  const lastUpdated = isRtl ? LEGAL_LAST_UPDATED_AR : LEGAL_LAST_UPDATED_EN;

  const metaByPage: Record<
    LegalPageProps['page'],
    { titleAr: string; titleEn: string; subtitleAr: string; subtitleEn: string; icon: React.ElementType }
  > = {
    privacy: {
      titleAr: 'سياسة الخصوصية',
      titleEn: 'Privacy Policy',
      subtitleAr: `توضح هذه السياسة البيانات التي يجمعها تطبيق ${info.appDisplayName} وكيفية استخدامها وحمايتها وحقوقك.`,
      subtitleEn: `This policy explains what data ${info.appDisplayName} collects, why we use it, how we protect it, and your rights.`,
      icon: ShieldCheck,
    },
    terms: {
      titleAr: 'شروط الاستخدام',
      titleEn: 'Terms of Use',
      subtitleAr: `الشروط والأحكام المنظمة لاستخدام تطبيق ومتجر ${info.appDisplayName} وقواعد المحتوى.`,
      subtitleEn: `Rules and terms governing the use of ${info.appDisplayName}, purchases, and user-generated content.`,
      icon: FileText,
    },
    returns: {
      titleAr: 'سياسة الاستبدال والاسترجاع',
      titleEn: 'Returns & Refunds Policy',
      subtitleAr: `تفاصيل حقك في استبدال أو استرجاع المنتجات من ${info.appDisplayName}.`,
      subtitleEn: `Details about returning or exchanging items purchased through ${info.appDisplayName}.`,
      icon: RotateCcw,
    },
    contact: {
      titleAr: 'عن المتجر والتواصل',
      titleEn: 'About & Contact Us',
      subtitleAr: `تعرف على ${info.appDisplayName} وطرق التواصل الرسمية مع فريق الدعم.`,
      subtitleEn: `Learn about ${info.appDisplayName} and how to reach our support team.`,
      icon: Building2,
    },
    'delete-account': {
      titleAr: 'حذف الحساب والبيانات',
      titleEn: 'Delete Account & Data',
      subtitleAr: `يمكنك حذف حسابك وبياناتك الشخصية من تطبيق ${info.appDisplayName} نهائياً في أي وقت.`,
      subtitleEn: `Permanently delete your account and personal data from ${info.appDisplayName} at any time.`,
      icon: Trash2,
    },
  };

  const currentMeta = metaByPage[page];
  const HeaderIcon = currentMeta.icon;

  const deletionMailto = `mailto:${encodeURIComponent(info.supportEmail)}?subject=${encodeURIComponent(
    isRtl
      ? `طلب حذف حساب - ${info.appDisplayName}`
      : `Account Deletion Request - ${info.appDisplayName}`
  )}&body=${encodeURIComponent(
    isRtl
      ? `مرحباً فريق ${info.appDisplayName}،\nأرغب في حذف حسابي وبياناتي الشخصية نهائياً.\nالبريد الإلكتروني أو رقم الهاتف المرتبط بالحساب: `
      : `Hello ${info.appDisplayName} team,\nI would like to permanently delete my account and personal data.\nAccount email or phone number: `
  )}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{isRtl ? 'العودة إلى المتجر' : 'Back to Store'}</span>
        </button>

        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
          {isRtl ? `آخر تحديث: ${lastUpdated}` : `Last updated: ${lastUpdated}`}
        </span>
      </div>

      {/* Page Hero Header */}
      <header className="bg-[var(--bg-card)] rounded-3xl p-6 sm:p-8 border border-[var(--border-color)] space-y-4">
        <div className="flex items-start gap-4">
          <span className="w-12 h-12 rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
            <HeaderIcon className="w-6 h-6" />
          </span>
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-bold text-[var(--text-muted)]">
              {info.appDisplayName}
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[var(--text-primary)]">
              {isRtl ? currentMeta.titleAr : currentMeta.titleEn}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {isRtl ? currentMeta.subtitleAr : currentMeta.subtitleEn}
            </p>
          </div>
        </div>

        {/* Quick cross-links between all 5 public legal pages */}
        <nav
          aria-label={isRtl ? 'روابط السياسات' : 'Legal pages'}
          className="flex flex-wrap gap-2 pt-3 border-t border-[var(--border-color)]"
        >
          {LEGAL_NAV_ITEMS.map((item) => {
            const active = item.page === page;
            return (
              <a
                key={item.page}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.page);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                    : 'bg-[var(--bg-input)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isRtl ? item.labelAr : item.labelEn}
              </a>
            );
          })}
        </nav>
      </header>

      {/* ------------------------- PRIVACY POLICY ------------------------- */}
      {page === 'privacy' && (
        <div className="space-y-4">
          <SectionCard title={isRtl ? '1. البيانات التي نجمعها ولماذا' : '1. Data We Collect & Why'}>
            <p>
              {isRtl
                ? `يجمع تطبيق ${info.appDisplayName} فقط البيانات اللازمة لتشغيل المتجر وتنفيذ طلباتك وحماية المستخدمين:`
                : `${info.appDisplayName} collects only the data necessary to operate the store, fulfill orders, and protect users:`}
            </p>
            <ul className="list-disc ps-5 space-y-2">
              <li>
                <strong className="text-[var(--text-primary)]">
                  {isRtl ? 'بيانات الحساب:' : 'Account details:'}
                </strong>{' '}
                {isRtl
                  ? 'الاسم، البريد الإلكتروني، رقم الهاتف، صورة الحساب الاختيارية من Google، وتفضيلات اللغة والمظهر لإنشاء حسابك وإدارة تسجيل الدخول والتواصل معك.'
                  : 'Name, email address, phone number, optional Google profile photo, and language/theme preferences to create your account, sign you in, and communicate with you.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">
                  {isRtl ? 'الطلبات والعناوين:' : 'Orders & addresses:'}
                </strong>{' '}
                {isRtl
                  ? 'العناوين المحفوظة (الاسم، الهاتف، الشارع، المبنى، الشقة، المعلم المميز، المدينة، المحافظة، الرمز البريدي)، وتفاصيل الطلبات وطريقة الدفع والمرجع لتجهيز الطلبات وتوصيلها ومتابعتها.'
                  : 'Saved delivery addresses (name, phone, street, building, apartment, landmark, city, governorate, postal code), order history, payment method, and reference to prepare, deliver, and track your orders.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">
                  {isRtl ? 'موقع الجهاز (GPS):' : 'Device location (GPS):'}
                </strong>{' '}
                {isRtl
                  ? 'إحداثيات خطوط الطول والعرض تُجمع فقط عند اختيارك تحديد موقعك على الخريطة أو الضغط على استخدام موقعي الحالي لتحديد نطاق التوصيل وتوجيه مندوب التوصيل بدقة.'
                  : 'Latitude and longitude coordinates are collected only when you choose to pin your location on the map or tap current location to verify delivery coverage and guide the courier.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">
                  {isRtl ? 'الصور المرفوعة:' : 'Uploaded images:'}
                </strong>{' '}
                {isRtl
                  ? 'صور إيصالات التحويل اليدوي التي يرفعها العميل لتأكيد الدفع، وصور المنتجات التي يرفعها التجار المعتمدون أو الإدارة لعرضها في الكتالوج.'
                  : 'Transfer receipt screenshots uploaded by customers to confirm manual payments, and product images uploaded by approved merchants or store admins for catalog display.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">
                  {isRtl ? 'التقييمات والتقارير والدعم:' : 'Reviews, reports & support:'}
                </strong>{' '}
                {isRtl
                  ? 'تقييمات النجوم والتعليقات والاسم الظاهر، وتذاكر الدعم الفني، وطلبات انضمام التجار، والبلاغات عن المحتوى المخالف لمراجعتها وتحسين جودة المتجر.'
                  : 'Star ratings, comments, display names, support tickets, merchant applications, and user content reports so we can moderate content and provide support.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">
                  {isRtl ? 'بيانات الإشعارات والجهاز:' : 'Push notification & device data:'}
                </strong>{' '}
                {isRtl
                  ? 'رمز الإشعارات (Push Token)، طراز الجهاز، معرّف عشوائي خاص بالتطبيق (ليس IMEI أو معرّفاً عتادياً دائماً)، وما إذا كان الإشعار قد وصل إلى الجهاز أو تم فتحه، وذلك لإرسال إشعارات حالة الطلبات والعروض وقياس موثوقية التسليم.'
                  : 'Notification token, device model, a randomly generated app-specific device ID (not a hardware identifier like IMEI), and whether a notification was delivered or opened, used to send order/offer notifications and verify delivery reliability.'}
              </li>
            </ul>
            <p className="text-[var(--text-primary)] font-semibold">
              {isRtl
                ? 'نحن لا نجمع ولا نخزن أرقام بطاقاتك البنكية أو رمز CVV داخل التطبيق.'
                : 'We do not collect or store payment card numbers or CVV codes inside the app.'}
            </p>
          </SectionCard>

          <SectionCard title={isRtl ? '2. الأطراف الثالثة والخدمات الخارجية' : '2. Third-Party Services'}>
            <ul className="list-disc ps-5 space-y-2">
              <li>
                <strong className="text-[var(--text-primary)]">Google Firebase:</strong>{' '}
                {isRtl
                  ? 'للمصادقة وإدارة الحسابات (تسجيل الدخول بالبريد أو الهاتف أو Google)، وقاعدة بيانات Cloud Firestore، وتخزين الملفات والصور (Firebase Storage).'
                  : 'Used for Authentication (email, phone, and Google Sign-In), Cloud Firestore database, and Firebase Storage for images and media.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">Cloudflare Workers:</strong>{' '}
                {isRtl
                  ? 'يُستخدم لإرسال إشعارات الطلبات والإشعارات العامة للمستخدمين وتسجيل حالة وصول الإشعار أو فتحه.'
                  : 'Used to dispatch order and store push notifications and record notification delivery and open status.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">Google Maps Platform:</strong>{' '}
                {isRtl
                  ? 'لعرض الخرائط وتحديد عنوان التوصيل ومناطق التغطية.'
                  : 'Used to display maps, pin delivery addresses, and verify delivery zones.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">Google Fonts & YouTube:</strong>{' '}
                {isRtl
                  ? 'لتحميل خطوط الواجهة، وعند فتح فيديوهات المنتجات الاختيارية عبر مشغّل YouTube المدمج (youtube-nocookie.com).'
                  : 'Used to load interface fonts and, where included on a product, play embedded product videos via youtube-nocookie.com.'}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">WhatsApp:</strong>{' '}
                {isRtl
                  ? 'يُفتح فقط عندما يختار المستخدم بنفسه النقر على زر الطلب أو التواصل عبر واتساب.'
                  : 'Opened only when the user explicitly taps a WhatsApp order or support link.'}
              </li>
            </ul>
          </SectionCard>

          <SectionCard title={isRtl ? '3. الأمان وحماية البيانات' : '3. Security'}>
            <p>
              {isRtl
                ? 'نستخدم اتصالات مشفرة (HTTPS/TLS) بين التطبيق والخوادم، وقواعد أمان صارمة في Firebase تمنع وصول أي مستخدم إلى بيانات غيره أو حذفها، وتفصل صلاحيات الإدارة والتجار والعملاء. رغم ذلك، لا توجد وسيلة نقل عبر الإنترنت آمنة بنسبة 100%.'
                : 'We protect data using encrypted HTTPS/TLS connections and strict Firebase security rules that isolate each user’s personal data and separate customer, merchant, and admin permissions. While we apply strong safeguards, no internet transmission is 100% infallible.'}
            </p>
          </SectionCard>

          <SectionCard title={isRtl ? '4. مدة الاحتفاظ بالبيانات' : '4. Data Retention'}>
            <p>
              {isRtl
                ? 'نحتفظ ببيانات حسابك طالما بقي حسابك نشطاً. عند طلب حذف الحساب، تُحذف بياناتك الشخصية فوراً (الحساب، الملف الشخصي، العناوين، السلة، المفضلة، الإشعارات، التقييمات، تذاكر الدعم، والصور المرفوعة). قد نحتفظ بسجلات الطلبات بعد إخفاء هويتك تماماً (إزالة الاسم والبريد والهاتف والعنوان والإحداثيات) لأغراض محاسبية وضريبية وقانونية فقط.'
                : 'We retain account data while your account remains active. Upon account deletion, personal data (login account, profile, addresses, cart, wishlist, notifications, reviews, support tickets, and uploaded images) is deleted immediately. Completed order records may be kept in anonymized form (with name, email, phone, street address, and GPS removed) strictly for accounting, tax, and legal compliance.'}
            </p>
          </SectionCard>

          <SectionCard title={isRtl ? '5. حقوقك وحذف الحساب' : '5. Your Rights & Account Deletion'}>
            <ul className="list-disc ps-5 space-y-1.5">
              <li>
                {isRtl
                  ? 'الوصول إلى بياناتك وتعديلها من صفحة الملف الشخصي.'
                  : 'Access and update your account details from your profile page.'}
              </li>
              <li>
                {isRtl
                  ? 'إلغاء إذن الإشعارات أو الموقع في أي وقت من إعدادات جهازك.'
                  : 'Revoke notification or location permissions at any time from your device settings.'}
              </li>
              <li>
                {isRtl
                  ? 'الإبلاغ عن أي تقييم أو منتج أو تاجر مخالف.'
                  : 'Report abusive or policy-violating reviews, products, or merchants.'}
              </li>
              <li>
                {isRtl
                  ? 'حذف حسابك وبياناتك الشخصية نهائياً من إعدادات الحساب أو عبر صفحة حذف الحساب المباشرة.'
                  : 'Permanently delete your account and personal data from Profile Settings or the dedicated Delete Account page.'}
              </li>
            </ul>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('delete-account')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isRtl ? 'الانتقال إلى صفحة حذف الحساب' : 'Go to Delete Account Page'}</span>
              </button>
            </div>
          </SectionCard>

          <SectionCard title={isRtl ? '6. خصوصية الأطفال والتواصل' : '6. Children’s Privacy & Contact'}>
            <p>
              {isRtl
                ? `التطبيق غير موجّه للأطفال دون سن 13 عاماً، ولا نجمع بياناتهم عمداً. لأي استفسار متعلق بالخصوصية تواصل معنا عبر:`
                : `This app is not directed to children under 13 and we do not knowingly collect their data. For privacy questions, contact us at:`}
            </p>
            <p className="font-semibold text-[var(--text-primary)]" dir="ltr">
              {info.supportEmail}
              {info.phone ? ` · ${info.phone}` : ''}
            </p>
          </SectionCard>
        </div>
      )}

      {/* ------------------------- TERMS OF USE ------------------------- */}
      {page === 'terms' && (
        <div className="space-y-4">
          <SectionCard title={isRtl ? '1. قبول الشروط' : '1. Acceptance of Terms'}>
            <p>
              {isRtl
                ? `بإنشائك حساباً أو استخدامك لتطبيق ${info.appDisplayName}، فإنك توافق على هذه الشروط وعلى سياسة الخصوصية الخاصة بنا.`
                : `By creating an account or using ${info.appDisplayName}, you agree to these Terms of Use and our Privacy Policy.`}
            </p>
          </SectionCard>

          <SectionCard title={isRtl ? '2. الحسابات والطلبات' : '2. Accounts & Orders'}>
            <ul className="list-disc ps-5 space-y-1.5">
              <li>
                {isRtl
                  ? 'أنت مسؤول عن صحة بياناتك وسرية كلمة مرورك وعن جميع الطلبات الصادرة من حسابك.'
                  : 'You are responsible for keeping your account details accurate, securing your password, and all orders placed under your account.'}
              </li>
              <li>
                {isRtl
                  ? 'الأسعار وتوافر المنتجات قد تتغير قبل تأكيد الطلب، وتُؤكد الطلبات وفقاً لمنطقة التغطية ومراجعة إيصال التحويل إن وجد.'
                  : 'Prices and availability may change before order confirmation. Orders are confirmed based on delivery coverage and payment receipt verification where applicable.'}
              </li>
            </ul>
          </SectionCard>

          <SectionCard title={isRtl ? '3. قواعد المحتوى الذي ينشئه المستخدم' : '3. User-Generated Content Rules'}>
            <p>
              {isRtl
                ? 'ينشر المستخدمون والتجار تقييمات وتعليقات ومنتجات وبيانات متجر. يُحظر نشر أي محتوى يتضمن:'
                : 'Users and merchants may submit reviews, comments, product listings, and store descriptions. The following content is strictly prohibited:'}
            </p>
            <ul className="list-disc ps-5 space-y-1.5">
              <li>
                {isRtl
                  ? 'خطاب الكراهية أو المضايقة أو التهديد أو الألفاظ المسيئة أو المحتوى غير الأخلاقي.'
                  : 'Hate speech, harassment, threats, profanity, or sexually explicit / inappropriate content.'}
              </li>
              <li>
                {isRtl
                  ? 'المنتجات المقلدة أو غير القانونية أو الخطرة أو التي تنتهك حقوق الملكية الفكرية.'
                  : 'Counterfeit, illegal, unsafe, or intellectual-property-infringing products or listings.'}
              </li>
              <li>
                {isRtl
                  ? 'الاحتيال، التضليل، التقييمات الوهمية، أو الرسائل المزعجة (Spam).'
                  : 'Fraud, deceptive claims, fake reviews, or spam.'}
              </li>
              <li>
                {isRtl
                  ? 'مشاركة بيانات شخصية حساسة لأشخاص آخرين دون إذنهم.'
                  : 'Sharing another person’s private personal information without consent.'}
              </li>
            </ul>
            <p className="text-[var(--text-primary)] font-semibold">
              {isRtl
                ? 'يمكن لأي مستخدم الإبلاغ عن تقييم أو منتج أو تاجر مخالف من داخل التطبيق. يراجع فريق الإدارة البلاغات ويحتفظ بالحق في إخفاء أو حذف المحتوى المخالف أو حظر/تعليق الحساب المخالف فوراً.'
                : 'Users can report violating reviews, products, or merchants directly in the app. Our moderation team reviews reports and may hide or remove violating content and suspend or block offending accounts.'}
            </p>
          </SectionCard>

          <SectionCard title={isRtl ? '4. مسؤولية التجار والمنصة' : '4. Merchant & Platform Responsibility'}>
            <p>
              {isRtl
                ? 'تعمل الإدارة على مراجعة طلبات التجار والمنتجات المعروضة، ويلتزم التاجر بوصف المنتج بدقة وجودته وتوفره.'
                : 'We review merchant applications and listings; merchants are responsible for accurate descriptions, product quality, and availability.'}
            </p>
          </SectionCard>

          <SectionCard title={isRtl ? '5. التعديلات والتواصل' : '5. Changes & Contact'}>
            <p>
              {isRtl
                ? `قد نحدّث هذه الشروط عند الحاجة ويظهر تاريخ آخر تحديث أعلى الصفحة. للتواصل: `
                : `We may update these terms as needed, with the latest update date shown above. Contact: `}
              <span className="font-semibold text-[var(--text-primary)]" dir="ltr">
                {info.supportEmail}
              </span>
            </p>
          </SectionCard>
        </div>
      )}

      {/* ------------------------- RETURNS & REFUNDS ------------------------- */}
      {page === 'returns' && (
        <div className="space-y-4">
          <SectionCard title={isRtl ? '1. مدة الاستبدال والاسترجاع' : '1. Return & Exchange Window'}>
            <p>
              {isRtl
                ? 'يمكنك طلب استبدال أو استرجاع المنتج خلال 14 يوماً من تاريخ الاستلام، بشرط أن يكون المنتج بحالته الأصلية وغير مستخدم ومع جميع ملحقاته وتغليفه الأصلي.'
                : 'You may request a return or exchange within 14 days of delivery, provided the item is unused, in its original condition, with all accessories and packaging intact.'}
            </p>
          </SectionCard>

          <SectionCard title={isRtl ? '2. المنتجات غير القابلة للإرجاع' : '2. Non-Returnable Items'}>
            <ul className="list-disc ps-5 space-y-1.5">
              <li>
                {isRtl
                  ? 'المنتجات الغذائية سريعة التلف أو المنتجات المفتوحة من فئة العناية الشخصية لأسباب صحية (إلا في حالة وجود عيب أو خطأ في الطلب).'
                  : 'Perishable grocery items or opened personal-care items for hygiene reasons (unless defective or wrongly delivered).'}
              </li>
              <li>
                {isRtl
                  ? 'المنتجات المتضررة نتيجة سوء الاستخدام بعد الاستلام.'
                  : 'Items damaged through misuse after delivery.'}
              </li>
            </ul>
          </SectionCard>

          <SectionCard title={isRtl ? '3. كيفية تقديم الطلب واسترداد المبلغ' : '3. How to Request & Refunds'}>
            <ul className="list-disc ps-5 space-y-1.5">
              <li>
                {isRtl
                  ? 'يمكنك إلغاء الطلب قبل الشحن مباشرة من صفحة "طلباتي".'
                  : 'Orders can be cancelled before shipping directly from the "My Orders" page.'}
              </li>
              <li>
                {isRtl
                  ? 'بعد الاستلام، تواصل معنا عبر صفحة الدعم أو واتساب مع رقم الطلب وسبب الاسترجاع وصور للمنتج إن كان هناك عيب.'
                  : 'After delivery, contact us via Support or WhatsApp with your order number, reason, and photos if there is a defect.'}
              </li>
              <li>
                {isRtl
                  ? 'يُرد المبلغ بنفس وسيلة الدفع أو التحويل البنكي/المحفظة الإلكترونية خلال 3 إلى 7 أيام عمل بعد فحص المنتج المرتجع.'
                  : 'Refunds are issued via the original payment method or bank/wallet transfer within 3–7 business days after inspection of the returned item.'}
              </li>
            </ul>
          </SectionCard>
        </div>
      )}

      {/* ------------------------- ABOUT & CONTACT ------------------------- */}
      {page === 'contact' && (
        <div className="space-y-4">
          <SectionCard title={isRtl ? `عن ${info.appDisplayName}` : `About ${info.appDisplayName}`}>
            <p>
              {isRtl
                ? `${info.appDisplayName} منصة تسوق متعددة الأقسام تجمع الأحذية والملابس والسوبر ماركت والإلكترونيات ومستلزمات المنزل والعناية في مكان واحد مع توصيل محلي سريع ومتابعة سهلة للطلبات.`
                : `${info.appDisplayName} is a multi-category marketplace bringing footwear, fashion, groceries, electronics, home essentials, and personal care together with fast local delivery and easy order tracking.`}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {isRtl
                ? `المطور / النشاط التجاري: ${info.developerNameAr}`
                : `Developer / Business: ${info.developerNameEn}`}
            </p>
          </SectionCard>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a
              href={`mailto:${encodeURIComponent(info.supportEmail)}`}
              className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] hover:border-[var(--brand-primary)] transition-colors flex items-center gap-3.5"
            >
              <span className="w-11 h-11 rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text-muted)]">
                  {isRtl ? 'البريد الإلكتروني للدعم' : 'Support Email'}
                </p>
                <p dir="ltr" className="text-sm font-bold text-[var(--text-primary)] truncate">
                  {info.supportEmail}
                </p>
              </div>
            </a>

            {info.phone && (
              <a
                href={`tel:${info.phone.replace(/[^\d+]/g, '')}`}
                className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] hover:border-[var(--brand-primary)] transition-colors flex items-center gap-3.5"
              >
                <span className="w-11 h-11 rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-muted)]">
                    {isRtl ? 'الهاتف' : 'Phone'}
                  </p>
                  <p dir="ltr" className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {info.phone}
                  </p>
                </div>
              </a>
            )}

            {info.whatsappHref && (
              <a
                href={info.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] hover:border-emerald-500 transition-colors flex items-center gap-3.5"
              >
                <span className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-muted)]">
                    {isRtl ? 'واتساب' : 'WhatsApp'}
                  </p>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {isRtl ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'}
                  </p>
                </div>
              </a>
            )}

            {info.address && (
              <div className="bg-[var(--bg-card)] rounded-3xl p-5 border border-[var(--border-color)] flex items-center gap-3.5">
                <span className="w-11 h-11 rounded-2xl bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-muted)]">
                    {isRtl ? 'العنوان' : 'Address'}
                  </p>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {info.address}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------- DELETE ACCOUNT ------------------------- */}
      {page === 'delete-account' && (
        <div className="space-y-4">
          <SectionCard
            title={
              isRtl
                ? `ماذا يحدث عند حذف حسابك من ${info.appDisplayName}؟`
                : `What happens when you delete your ${info.appDisplayName} account?`
            }
          >
            <p>
              {isRtl
                ? 'عند تأكيد حذف الحساب، نقوم بحذف ما يلي نهائياً:'
                : 'When you confirm account deletion, we permanently delete:'}
            </p>
            <ul className="list-disc ps-5 space-y-1.5">
              <li>
                {isRtl
                  ? 'حساب تسجيل الدخول في Firebase Authentication.'
                  : 'Your Firebase Authentication login account.'}
              </li>
              <li>
                {isRtl
                  ? 'الملف الشخصي، العناوين المحفوظة، السلة، المفضلة، والإشعارات.'
                  : 'Your profile, saved addresses, cart, wishlist, and notifications.'}
              </li>
              <li>
                {isRtl
                  ? 'التقييمات والتعليقات، تذاكر الدعم، طلبات التجار، والصور المرفوعة التابعة لك.'
                  : 'Your reviews, support tickets, merchant application/account, and uploaded images.'}
              </li>
            </ul>
            <p>
              {isRtl
                ? 'تبقى سجلات الطلبات السابقة فقط بشكل مجهول الهوية (دون اسمك أو هاتفك أو بريدك أو عنوانك أو إحداثيات موقعك) لأغراض محاسبية وقانونية.'
                : 'Past order records are retained strictly in anonymized form (with your name, phone, email, address, and GPS coordinates removed) for accounting and legal compliance.'}
            </p>
          </SectionCard>

          {user ? (
            <DeleteAccountSection />
          ) : (
            <section className="bg-[var(--bg-card)] rounded-3xl p-6 border border-[var(--border-color)] space-y-4">
              <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
                {isRtl ? 'حذف حسابك الآن أو إرسال طلب' : 'Delete Your Account Now or Send a Request'}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {isRtl
                  ? `إذا لم يعد التطبيق مثبتاً لديك، يمكنك تسجيل الدخول هنا لحذف حسابك فوراً، أو إرسال طلب حذف إلى البريد الإلكتروني للدعم وسيتم تنفيذه بعد التحقق من هويتك.`
                  : `If you no longer have the app installed, you can sign in here to delete your account immediately, or email support to request deletion after identity verification.`}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('auth')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isRtl ? 'تسجيل الدخول وحذف الحساب' : 'Sign In & Delete Account'}</span>
                </button>
                <a
                  href={deletionMailto}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-[var(--text-primary)] text-xs sm:text-sm font-bold"
                >
                  <Mail className="w-4 h-4" />
                  <span>
                    {isRtl ? `إرسال طلب إلى ${info.supportEmail}` : `Email ${info.supportEmail}`}
                  </span>
                </a>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
