# دليل نشر تحديثات الأمان وأكواد الخصم من الموبايل — تطبيق صفقة

> **تحذير مهم جداً قبل البدء:**
> **لا تنشر قواعد `firestore.rules` الجديدة الآن!**
> يجب أولاً نشر **Cloudflare Worker** ثم نشر **نسخة التطبيق الجديدة** والتأكد من أنهما يعملان بالكامل، ثم نقل البيانات القديمة (الأكواد والتعديلات المعلقة)، وبعدها فقط تنشر قواعد Firestore الجديدة في الخطوة الأخيرة.

---

## البيانات الأساسية للمشروع
- **GitHub Repository:** `rahaal-web/Safqaa`
- **رابط الموقع (GitHub Pages):** `https://rahaal-web.github.io`
- **Firebase Project ID:** `long-mariner-w5v9p`
- **Firestore Database ID:** `ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4` *(انتبه: ليست `(default)`)*
- **اسم Cloudflare Worker:** `safqah-orders-worker`

---

## الخطوة 1: إنشاء مفتاح Firebase Service Account (بدون وضعه في GitHub أبداً)
1. افتح متصفح الموبايل وادخل إلى: **Firebase Console** → اختر مشروع `long-mariner-w5v9p`.
2. اضغط على أيقونة الترس (Settings) → **Project settings** → **Service accounts**.
3. اضغط **Generate new private key** ثم **Generate key**.
4. سينزل ملف JSON على الموبايل.
5. افتح الملف بأي محرر نصوص وانسخ **كامل محتواه** (من `{` إلى `}`).
6. **ممنوع** رفع هذا الملف إلى GitHub أو إرساله لأي شخص أو وضعه داخل كود التطبيق. ستلصقه فقط في **Cloudflare Secrets** في الخطوة التالية، ثم **تحذف الملف من هاتفك فوراً**.

---

## الخطوة 2: نشر Cloudflare Worker من الموبايل (بدون كمبيوتر)
يمكنك النشر بالكامل من متصفح الموبايل عبر ربط GitHub بحساب Cloudflare:

1. ادخل على **Cloudflare Dashboard** (`dash.cloudflare.com`) من المتصفح وسجّل الدخول.
2. من القائمة الجانبية اضغط **Workers & Pages** → **Create** → **Import a repository** (أو Connect to Git).
3. اختر ريبو GitHub: `rahaal-web/Safqaa`.
4. في إعدادات البناء ضع التالي بدقة:
   - **Root directory (مسار المجلد):** `worker`
   - **Deploy command:** `npx wrangler deploy`
   - اترك Build command فارغاً (لا يحتاج خطوة بناء مسبقة).
5. بعد إنشاء الـ Worker، ادخل على صفحة `safqah-orders-worker` → **Settings** → **Variables and Secrets**:
   - **أضف متغيرات بيئة (Plain text Variables):**
     - `FIREBASE_PROJECT_ID` = `long-mariner-w5v9p`
     - `FIREBASE_DATABASE_ID` = `ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4`
     - `ALLOWED_ORIGINS` = `https://rahaal-web.github.io,http://localhost:3000,http://127.0.0.1:3000`
     - `MAX_ORDER_ITEMS` = `5`
     - `MAX_OPEN_ORDERS` = `3`
     - `MAX_ORDERS_PER_HOUR` = `10`
     - `MAX_PROMO_CHECKS_PER_HOUR` = `30`
     - `AWAITING_RECEIPT_TIMEOUT_HOURS` = `24`
     - `BOOTSTRAPPED_ADMIN_EMAILS` = `mfeshmeny2@gmail.com,voar44@gmail.com,cicadac03@gmail.com`
   - **أضف سرّ (Secret — Add Secret):**
     - الاسم: `FIREBASE_SERVICE_ACCOUNT_JSON`
     - القيمة: الصق محتوى ملف الـ JSON الذي نسخته في الخطوة 1 بالكامل، ثم اضغط **Encrypt / Deploy**.
6. تأكد من تفعيل **Cron Trigger** التلقائي (موجود بالفعل في `worker/wrangler.toml`):
   - من **Settings** → **Triggers** → تأكد من وجود جدول زمني `0 * * * *` (يعمل كل ساعة لإلغاء الطلبات التي مر عليها أكثر من 24 ساعة بدون إيصال دفع وإرجاع المخزون تلقائياً).
7. انسخ رابط الـ Worker الذي أعطتك إياه Cloudflare (مثال: `https://safqah-orders-worker.<your-subdomain>.workers.dev`).
8. **امسح ملف الـ JSON الخاص بـ Service Account من مجلد التنزيلات في موبايلك الآن.**

---

## الخطوة 3: التأكد من أن السيرفر يعمل
افتح في متصفح الموبايل الرابط التالي (مع استبدال `<URL>` برابط الـ Worker):
```
https://<URL>/health
```
يجب أن ترى رسالة JSON مشابهة لـ:
```json
{ "ok": true, "service": "safqah-orders-worker" }
```
إذا ظهر خطأ، راجع **Observability / Logs** داخل صفحة الـ Worker في Cloudflare.

---

## الخطوة 4: ربط التطبيق الجديد برابط السيرفر وإعادة النشر على GitHub Pages
1. افتح ريبو `rahaal-web/Safqaa` على GitHub من المتصفح (أو تطبيق GitHub Mobile → Open in browser).
2. ادخل على **Settings** → **Secrets and variables** → **Actions**.
3. في تبويب **Variables** أضف متغيراً جديداً:
   - الاسم: `VITE_ORDERS_WORKER_URL`
   - القيمة: رابط الـ Worker بدون `/` في النهاية (مثال: `https://safqah-orders-worker.example.workers.dev`).
4. تأكد أن ملف `.github/workflows/deploy-pages.yml` يمرّر `VITE_ORDERS_WORKER_URL` أثناء البناء (في خطوة `npm run build` عبر `env:`).
   ```yaml
   env:
     VITE_ORDERS_WORKER_URL: ${{ vars.VITE_ORDERS_WORKER_URL }}
   ```
5. ادخل على تبويب **Actions** → اختر آخر workflow للنشر → اضغط **Re-run all jobs** (أو ادفع تحديثاً جديداً لفرع `main`).

---

## الخطوة 5: تجربة التطبيق الجديد قبل قفل قواعد Firestore
بعد انتهاء النشر على `https://rahaal-web.github.io`:
1. افتح التطبيق وسجّل الدخول بحسابك الأدمن.
2. ادخل على **لوحة الأدمن → أكواد الخصم**:
   - أنشئ كود خصم تجريبي (مثلاً `TEST10` بنسبة 10%).
   - اضغط زر **نقل الأكواد من العروض** لنقل أي أكواد قديمة من `offers` إلى `promoCodes` وحذف حقل `code` من `offers`.
3. ادخل على **لوحة الأدمن → التجار → مراجعة المنتجات**:
   - اضغط زر **نقل التعديلات المعلقة القديمة للمخزن الخاص** لنقل أي `pendingEdit` قديمة من `products` إلى `productPendingEdits`.
4. جرّب من حساب عميل:
   - إضافة منتج للسلة، تجربة الكود `TEST10` في صفحة إتمام الطلب والتأكد أن الخصم يُحسب من السيرفر.
   - إنشاء طلب تجريبي والتأكد أن المخزون نقص بمقدار الكمية المطلوبة.
   - إلغاء الطلب والتأكد أن المخزون رجع **مرة واحدة فقط** وأن استخدام الكود رجع.

---

## الخطوة 6: نشر قواعد `firestore.rules` الجديدة (الخطوة الأخيرة فقط!)
**لا تنفذ هذه الخطوة إلا بعد نجاح الخطوات 1–5 بالكامل:**

1. افتح `firebase.google.com` → **Firebase Console** → مشروع `long-mariner-w5v9p`.
2. من القائمة افتح **Firestore Database**.
3. **خطوة حرجة:** من أعلى الصفحة اختر قاعدة البيانات المسمّاة:
   `ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4`
   *(لا تنشر القواعد على `(default)`!)*
4. افتح تبويب **Rules**.
5. افتح ملف `firestore.rules` من ريبو GitHub → اضغط **Copy raw file**.
6. امسح القواعد القديمة في Firebase Console والصق القواعد الجديدة، ثم اضغط **Publish**.
7. بعد النشر، راجع التطبيق سريعاً (تصفح المنتجات، لوحة الأدمن، أكواد الخصم، وإنشاء/إلغاء طلب) للتأكد من عدم وجود أي خطأ `permission-denied`.

---

## الخطوة 7: تشغيل الاختبارات الآلية (اختياري عبر GitHub Codespaces من الموبايل)
إذا أردت تشغيل اختبارات السيرفر أو القواعد من الموبايل بدون كمبيوتر، افتح ريبو GitHub → اضغط زر **Code** → **Codespaces** → **Create codespace**:
- لاختبارات السيرفر (Worker):
  ```bash
  npx tsx --test worker/test/worker.test.ts
  ```
- لفحص قواعد Firestore بالـ ESLint:
  ```bash
  npx eslint firestore.rules
  ```
- لاختبارات قواعد Firestore على الـ Emulator:
  ```bash
  npx firebase-tools emulators:exec --only firestore "node tests/firestore.rules.test.mjs"
  ```

---

## قائمة أمان سريعة قبل الإطلاق العام
- [ ] ملف Service Account JSON **غير موجود** في GitHub وتم حذفه من الموبايل بعد إضافته لـ Cloudflare Secrets.
- [ ] تم التأكد من وجود `ALLOWED_ORIGINS` يشمل رابط `https://rahaal-web.github.io` فقط (بدون `*`).
- [ ] تم التأكد أن `VITE_ORDERS_WORKER_URL` مفعّل في GitHub Pages قبل نشر القواعد الجديدة.
- [ ] تم نقل أكواد الخصم القديمة من `offers` وحذف حقل `code` منها.
- [ ] تم نقل التعديلات المعلقة `pendingEdit` من `products` إلى `productPendingEdits`.
- [ ] تم مراجعة `firestore.rules` ونشرها على قاعدة البيانات المسمّاة `ai-studio-b6175fb1-75e8-49c6-bb95-8121d57794a4`.
