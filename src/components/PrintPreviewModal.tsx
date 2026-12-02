import React from 'react';
import { Printer, X } from 'lucide-react';
import type {
  EducationStageValue,
  GradeLevelValue,
  PrintOptions,
  PrintScope,
  StudentStatistics,
} from '../types/student';
import { EDUCATION_STAGES } from '../utils/stages';
import { STAGE_GRADE_GROUPS } from '../utils/grades';

interface PrintPreviewModalProps {
  isOpen: boolean;
  options: PrintOptions;
  currentCount: number;
  totalCount: number;
  gradeCounts: Record<GradeLevelValue, number>;
  stageCounts: Record<EducationStageValue, number>;
  activeScopeLabel: string;
  stats: StudentStatistics;
  onChangeOptions: (next: PrintOptions) => void;
  onClose: () => void;
  onPrint: () => void;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  isOpen,
  options,
  currentCount,
  totalCount,
  gradeCounts,
  stageCounts,
  activeScopeLabel,
  stats,
  onChangeOptions,
  onClose,
  onPrint,
}) => {
  if (!isOpen) return null;

  const isFiltered = currentCount !== totalCount;
  const isMultiGradeScope =
    options.scope === 'all' ||
    options.scope === 'current' ||
    (EDUCATION_STAGES as readonly string[]).includes(options.scope);

  const handleScopeChange = (scope: PrintScope) => {
    onChangeOptions({ ...options, scope });
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Printer className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 id="print-modal-title" className="text-lg font-bold text-slate-900">
              إعدادات الطباعة وحفظ PDF (مقاس A4)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {/* Live statistical summary preview */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-xs font-semibold text-slate-700 mb-2">
              إحصائيات نطاق الطباعة المختار (تُطبع تلقائيًا أسفل كل كشف):
            </p>
            <div className="grid grid-cols-5 gap-2 text-center text-xs">
              <div>
                <div className="text-slate-500">البنين</div>
                <div className="mt-0.5 font-bold font-mono-num text-slate-900">{stats.boys}</div>
              </div>
              <div>
                <div className="text-slate-500">البنات</div>
                <div className="mt-0.5 font-bold font-mono-num text-slate-900">{stats.girls}</div>
              </div>
              <div>
                <div className="text-slate-500">المسلمون</div>
                <div className="mt-0.5 font-bold font-mono-num text-slate-900">{stats.muslims}</div>
              </div>
              <div>
                <div className="text-slate-500">المسيحيون</div>
                <div className="mt-0.5 font-bold font-mono-num text-slate-900">{stats.christians}</div>
              </div>
              <div>
                <div className="text-slate-500">الإجمالي</div>
                <div className="mt-0.5 font-bold font-mono-num text-teal-800">{stats.total}</div>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="print-scope-select" className="block text-sm font-semibold text-slate-800">
              نطاق الطباعة
            </label>
            <select
              id="print-scope-select"
              value={options.scope}
              onChange={(e) => handleScopeChange(e.target.value as PrintScope)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            >
              <option value="all">
                جميع الصفوف (كشف مستقل لكل صف + التقرير الإجمالي) — {totalCount} طالب
              </option>
              <option value="school-summary">
                التقرير الإجمالي للمدرسة فقط (ملخص الـ 11 صفًا)
              </option>
              {isFiltered && (
                <option value="current">
                  النتائج المعروضة حاليًا ({currentCount} طالب
                  {activeScopeLabel ? ` — ${activeScopeLabel}` : ''})
                </option>
              )}
              <optgroup label="طباعة مرحلة دراسية كاملة">
                {EDUCATION_STAGES.map((stageName) => (
                  <option key={stageName} value={stageName}>
                    {stageName} بالكامل ({stageCounts[stageName]} طالب)
                  </option>
                ))}
              </optgroup>
              {STAGE_GRADE_GROUPS.map((stageGroup) => (
                <optgroup key={stageGroup.stage} label={`صف مستقل — ${stageGroup.stage}`}>
                  {stageGroup.grades.map((def) => (
                    <option key={def.grade} value={def.grade}>
                      {def.grade} فقط ({gradeCounts[def.grade]} طالب)
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="print-title" className="block text-sm font-semibold text-slate-800">
              ترويسة المدرسة / عنوان الكشف
            </label>
            <input
              id="print-title"
              type="text"
              value={options.reportTitle}
              onChange={(e) => onChangeOptions({ ...options, reportTitle: e.target.value })}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div>
            <label htmlFor="print-subtitle" className="block text-sm font-semibold text-slate-800">
              العام الدراسي أو العنوان الفرعي
            </label>
            <input
              id="print-subtitle"
              type="text"
              value={options.subtitle}
              onChange={(e) => onChangeOptions({ ...options, subtitle: e.target.value })}
              placeholder="مثال: العام الدراسي 2026–2027"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            {isMultiGradeScope && (
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.pageBreakBetweenGrades}
                  onChange={(e) =>
                    onChangeOptions({
                      ...options,
                      pageBreakBetweenGrades: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>بدء كل صف دراسي في صفحة A4 مستقلة</span>
              </label>
            )}

            {options.scope !== 'school-summary' && (
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.includeNotes}
                  onChange={(e) =>
                    onChangeOptions({ ...options, includeNotes: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>إظهار عمود الملاحظات في الكشف المطبوع</span>
              </label>
            )}

            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeSignatureLine}
                onChange={(e) =>
                  onChangeOptions({ ...options, includeSignatureLine: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <span>إضافة خانة التوقيع والاعتماد أسفل الكشف</span>
            </label>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
            <strong className="text-slate-900">لحفظ الكشف بصيغة PDF:</strong> من نافذة الطباعة اختر الوجهة{' '}
            <span className="font-semibold text-slate-900">حفظ بتنسيق PDF / Save as PDF</span> ثم اضغط حفظ.
            كل صف دراسي يبدأ ترقيمه الأبجدي تلقائيًا من الرقم 1 وينتهي بجدول إحصائيات الصف.
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[42px]"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onPrint}
            disabled={stats.total === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap min-h-[42px]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>طباعة / حفظ PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
