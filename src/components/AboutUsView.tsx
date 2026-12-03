import React, { useEffect, useRef, useState } from 'react';
import { Check, Code2, Copy, Mail, Phone, User } from 'lucide-react';

const CONTACT_NAME = 'Youssef Elderby';
const CONTACT_ROLE_EN = 'Software Engineering';
const CONTACT_ROLE_AR = 'مهندس برمجيات';
const CONTACT_PHONE = '01029988927';
const CONTACT_EMAIL = 'Yelderby@gmail.com';

type CopyTarget = 'phone' | 'email' | null;

export const AboutUsView: React.FC = () => {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (value: string, target: Exclude<CopyTarget, null>) => {
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        copied = true;
      } catch {
        copied = false;
      }
      document.body.removeChild(textarea);
    }

    if (copied) {
      setCopiedTarget(target);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopiedTarget(null);
      }, 2200);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">من نحن</h1>
        <p className="mt-1 text-sm text-slate-600">
          بيانات المطور ووسائل التواصل المباشر للدعم والاستفسارات حول تطبيق «سجل الطلاب الأبجدي».
        </p>
      </div>

      <section
        aria-label="البطاقة التعريفية"
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        {/* Profile Header */}
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
              <User className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500">الاسم</div>
              <h2
                dir="ltr"
                className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 text-right"
              >
                {CONTACT_NAME}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-teal-800 font-medium">
                <Code2 className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span dir="ltr">{CONTACT_ROLE_EN}</span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span>{CONTACT_ROLE_AR}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Structured Details & Contact Actions */}
        <dl className="divide-y divide-slate-200">
          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
            <dt className="text-xs font-semibold text-slate-500">المسمى / التخصص</dt>
            <dd className="sm:col-span-2 text-sm font-semibold text-slate-900">
              <span dir="ltr">{CONTACT_ROLE_EN}</span>{' '}
              <span className="font-normal text-slate-600">({CONTACT_ROLE_AR})</span>
            </dd>
          </div>

          <div className="px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-teal-700">
                <Phone className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500">رقم التواصل</dt>
                <dd className="mt-0.5">
                  <a
                    href={`tel:${CONTACT_PHONE}`}
                    dir="ltr"
                    className="inline-block text-base font-bold font-mono-num text-slate-900 hover:text-teal-800 transition-colors"
                  >
                    {CONTACT_PHONE}
                  </a>
                </dd>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`tel:${CONTACT_PHONE}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap min-h-[40px]"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>اتصال مباشر</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  void handleCopy(CONTACT_PHONE, 'phone');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap min-h-[40px]"
                aria-label="نسخ رقم التواصل"
              >
                {copiedTarget === 'phone' ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span className="text-emerald-800">تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                    <span>نسخ الرقم</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-teal-700">
                <Mail className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-slate-500">البريد الإلكتروني</dt>
                <dd className="mt-0.5 break-all">
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    dir="ltr"
                    className="inline-block text-base font-bold font-mono-num text-slate-900 hover:text-teal-800 transition-colors"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </dd>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap min-h-[40px]"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>إرسال بريد</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  void handleCopy(CONTACT_EMAIL, 'email');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap min-h-[40px]"
                aria-label="نسخ البريد الإلكتروني"
              >
                {copiedTarget === 'email' ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span className="text-emerald-800">تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                    <span>نسخ البريد</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </dl>
      </section>
    </div>
  );
};
