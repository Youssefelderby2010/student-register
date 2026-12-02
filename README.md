# سجل الطلاب الأبجدي (Alphabetical Student Register)

تطبيق ويب عربي احترافي (RTL) مبني بـ **React + Vite + TypeScript** وقابل للتثبيت كتطبيق **PWA** على Android وWindows وiOS، ومصمم للنشر المجاني التلقائي من GitHub إلى **Cloudflare Pages + Cloudflare Pages Functions + Cloudflare D1** بدون أي خادم Express أو Node.js تقليدي.

## الوظائف الرئيسية

- **نظام الكشوف المدرسية لـ 11 صفًا مستقلًا (مدرسة الصفوة الخاصة — 2026–2027):** تقسيم الطلاب إلى 11 صفًا دراسيًا (`KG1`، `KG2`، `الصف الأول الابتدائي` حتى `الصف السادس الابتدائي`، و`الصف الأول الإعدادي` حتى `الصف الثالث الإعدادي`) بترقيم أبجدي عربي مستقل يبدأ من الرقم `1` داخل كل صف دون دمج أرقام الصفوف، مع إعادة الترقيم تلقائيًا عند الإضافة أو التعديل أو الحذف أو النقل بين الصفوف (`migrations/0004_add_grade.sql`).
- **بيانات الطالب والإحصائيات التلقائية أسفل كل كشف:** دعم الاسم بالكامل، الصف الدراسي، النوع (`بنون` / `بنات` مع توافق كامل مع البيانات القديمة)، والديانة (`مسلم` / `مسيحي`)، مع جدول إحصائيات تلقائي أسفل كل صف وتقرير إجمالي شامل للمدرسة بالكامل (`البنين`، `البنات`، `المسلمون`، `المسيحيون`، `الإجمالي`).
- **استيراد وتصدير Excel متعدد الأوراق (`XLSX` / `XLS`):** استيراد مع اختيار الصف الدراسي أو قراءته من الملف واكتشاف التكرار داخل نفس الصف، وتصدير ملف Excel يحتوي على ورقة مستقلة لكل صف دراسي (بترقيم يبدأ من 1 وجدول إحصائيات أسفل الكشف) بالإضافة إلى ورقة **التقرير الإجمالي للمدرسة**.
- **الطباعة وحفظ PDF بمقاس A4 عربي RTL:** طباعة كشف صف واحد، أو مرحلة كاملة، أو جميع الصفوف (صفحة مستقلة لكل صف مع جدول الإحصائيات أسفل الكشف)، أو طباعة التقرير الإجمالي للمدرسة.
- **تطبيق PWA جاهز للعمل دون إنترنت:** قابل للتثبيت على Android وWindows وiOS مع حفظ دائم في IndexedDB وتزامن سحابي مع Cloudflare D1.

---

## التشغيل المحلي والاختبار

```bash
# 1. تثبيت الاعتماديات
npm install

# 2. تشغيل بيئة التطوير (الواجهة)
npm run dev

# 3. التحقق من صحة الأنواع (TypeScript)
npm run lint
npx tsc -p functions/tsconfig.json --noEmit

# 4. تشغيل اختبارات الترتيب العربي واستيراد وتصدير Excel
npx tsx scripts/verify-core.ts

# 5. بناء نسخة الإنتاج
npm run build
```

### التشغيل المحلي مع Cloudflare Pages Functions وD1 (اختياري)

```bash
# تطبيق جدول قاعدة البيانات محليًا
npx wrangler d1 migrations apply student-register-db --local

# تشغيل النسخة المبنية مع Cloudflare Functions وD1 محليًا
npm run build
npx wrangler pages dev dist --d1 DB=student-register-db
```

---

## النشر المجاني على Cloudflare Pages وربط GitHub

### الخطوة 1: إنشاء قاعدة بيانات Cloudflare D1

```bash
npx wrangler login
npx wrangler d1 create student-register-db
```

1. انسخ قيمة `database_id` التي تظهر في الطرفية وضعها داخل ملف `wrangler.toml` بدل `REPLACE_WITH_YOUR_D1_DATABASE_ID`.
2. طبّق ملف الجداول على قاعدة البيانات السحابية:

```bash
npx wrangler d1 migrations apply student-register-db --remote
```

### الخطوة 2: رفع المشروع إلى GitHub

```bash
git init
git add .
git commit -m "Initial commit: سجل الطلاب الأبجدي"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/alphabetical-student-register.git
git push -u origin main
```

### الخطوة 3: ربط GitHub مع Cloudflare Pages

1. افتح لوحة تحكم Cloudflare ← **Workers & Pages** ← **Create** ← **Pages** ← **Connect to Git**.
2. اختر المستودع `alphabetical-student-register`.
3. اضبط إعدادات البناء:
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. بعد النشر الأول، اذهب إلى **Settings** ← **Bindings** ← **Add** ← **D1 database**:
   - **Variable name:** `DB`
   - **D1 database:** `student-register-db`
5. *(اختياري — لحماية السجل برمز دخول على الخادم)*: اذهب إلى **Settings** ← **Variables and Secrets** وأضف المتغيرات السرية (Encrypted Secrets):
   - `ACCESS_PASSCODE`: رمز الدخول المطلوب من المستخدمين.
   - `SESSION_SECRET`: نص عشوائي طويل لتوقيع جلسات الدخول (مثلاً ناتج `openssl rand -hex 32`).
6. أعد النشر (Retry deployment) ليتم تفعيل الربط. بعد ذلك، أي `git push` إلى الفرع `main` يُحدّث التطبيق تلقائيًا.

---

## شفافية حدود الباقة المجانية في Cloudflare

- **Cloudflare Pages:** طلبات ثابتة غير محدودة (حتى 500 عملية Build شهريًا) مجانًا.
- **Cloudflare Pages Functions:** حتى 100,000 طلب يوميًا مجانًا.
- **Cloudflare D1:** حتى 5 ملايين قراءة يوميًا، و100,000 كتابة يوميًا، و5 جيجابايت تخزين مجانًا.
- لا يعتمد التطبيق على أي خدمة مدفوعة أو بطاقة ائتمان للعمل على الخطة المجانية.
