import React from 'react';
import type { StorageBackendMode } from '../types/student';

interface DeploymentGuideViewProps {
  backendMode: StorageBackendMode;
}

export const DeploymentGuideView: React.FC<DeploymentGuideViewProps> = ({
  backendMode,
}) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
      <div className="px-6 py-5">
        <h2 className="text-lg font-bold text-slate-900">
          دليل النشر المجاني على Cloudflare Pages وقاعدة بيانات D1
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          التطبيق مبني بالكامل على React + Vite + TypeScript مع Cloudflare Pages Functions وCloudflare D1 بدون أي خادم Express أو Node.js تقليدي.
          الوضع النشط حاليًا:{' '}
          <strong className="text-slate-900">
            {backendMode === 'cloudflare-d1'
              ? 'متصل بقاعدة بيانات Cloudflare D1 السحابية'
              : 'التخزين المحلي الدائم على المتصفح (IndexedDB — يعمل دون إنترنت)'}
          </strong>
          .
        </p>
      </div>

      <div className="px-6 py-5 space-y-6 text-sm leading-7 text-slate-700">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            1. رفع المشروع إلى GitHub
          </h3>
          <p className="mt-1">
            ارفع جميع ملفات المشروع إلى مستودع GitHub جديد (يتضمن الملفات الجاهزة:{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">wrangler.toml</code> و{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">migrations/0001_init.sql</code> و{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">migrations/0002_add_religion_and_gender.sql</code> و{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">migrations/0003_add_education_stage.sql</code> و{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">migrations/0004_add_grade.sql</code> و{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">functions/api/*</code>).
          </p>
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-900">
            2. إنشاء قاعدة بيانات Cloudflare D1 وتطبيق الجداول
          </h3>
          <p className="mt-1">من الطرفية بعد تسجيل الدخول عبر Wrangler:</p>
          <pre
            dir="ltr"
            className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-4 text-left text-xs leading-6 text-slate-100"
          >{`npx wrangler login
npx wrangler d1 create student-register-db
# انسخ database_id الناتج وضعه داخل ملف wrangler.toml
npx wrangler d1 migrations apply student-register-db --remote`}</pre>
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-900">
            3. ربط GitHub مع Cloudflare Pages للنشر التلقائي
          </h3>
          <ol className="mt-2 list-decimal list-inside space-y-1.5">
            <li>افتح لوحة تحكم Cloudflare ثم اختر Workers &amp; Pages &larr; Create &larr; Pages &larr; Connect to Git.</li>
            <li>اختر مستودع GitHub وحدد إعدادات البناء:</li>
          </ol>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <span className="text-slate-500">Build command:</span>{' '}
              <code className="font-semibold text-slate-900" dir="ltr">npm run build</code>
            </div>
            <div>
              <span className="text-slate-500">Build output directory:</span>{' '}
              <code className="font-semibold text-slate-900" dir="ltr">dist</code>
            </div>
          </div>
          <ol start={3} className="mt-2.5 list-decimal list-inside space-y-1.5">
            <li>
              من إعدادات المشروع: Settings &larr; Bindings &larr; Add &larr; D1 database، واجعل اسم الربط{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">DB</code> واختر{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">student-register-db</code>.
            </li>
            <li>
              (اختياري لحماية السجل بكلمة مرور): من Variables and Secrets أضف المتغيرات السرية{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">ACCESS_PASSCODE</code> و{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">SESSION_SECRET</code>.
            </li>
            <li>
              بعدها أي تحديث يُرفع إلى GitHub سيُبنى ويُنشر تلقائيًا على رابط Cloudflare المستقل.
            </li>
          </ol>
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-900">
            4. حدود الباقة المجانية في Cloudflare (بشفافية)
          </h3>
          <ul className="mt-2 list-disc list-inside space-y-1 text-slate-600">
            <li>Cloudflare Pages: استضافة ملفات الواجهة وطلبات غير محدودة مجانًا (حتى 500 عملية بناء شهريًا).</li>
            <li>Cloudflare Pages Functions: حتى 100,000 طلب يوميًا على الخطة المجانية.</li>
            <li>Cloudflare D1: حتى 5 ملايين عملية قراءة يوميًا، و100,000 عملية كتابة يوميًا، وسعة تخزين 5 جيجابايت مجانًا.</li>
            <li>لا يتطلب المشروع أي خدمة خارجية مدفوعة أو بطاقة بنكية للعمل على الخطة المجانية.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
