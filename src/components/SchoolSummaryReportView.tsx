import React, { useMemo } from 'react';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import type { GradeLevelValue, Student } from '../types/student';
import { buildGradeGroups, computeSchoolSummaryReport } from '../utils/grades';
import { exportSingleGradeToExcel, exportStudentsToExcel } from '../utils/excel';

interface SchoolSummaryReportViewProps {
  students: readonly Student[];
  onSelectGrade: (grade: GradeLevelValue) => void;
  onPrintGrade: (grade: GradeLevelValue) => void;
  onPrintSchoolSummary: () => void;
}

export const SchoolSummaryReportView: React.FC<SchoolSummaryReportViewProps> = ({
  students,
  onSelectGrade,
  onPrintGrade,
  onPrintSchoolSummary,
}) => {
  const report = useMemo(() => computeSchoolSummaryReport(students), [students]);
  const gradeGroupMap = useMemo(() => {
    const groups = buildGradeGroups(students);
    return new Map(groups.map((g) => [g.grade, g]));
  }, [students]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            التقرير الإجمالي للمدرسة — العام الدراسي 2026–2027
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            إحصائيات تلقائية مجمعة لجميع الصفوف الدراسية الـ 11 والمراحل الثلاث من واقع السجلات الفعلية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportStudentsToExcel(students)}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap min-h-[40px]"
          >
            <Download className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>تصدير Excel (جميع الصفوف)</span>
          </button>
          <button
            type="button"
            onClick={onPrintSchoolSummary}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-45 whitespace-nowrap min-h-[40px]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>طباعة التقرير الإجمالي</span>
          </button>
        </div>
      </div>

      {/* Grand Total Quick Strip */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 divide-slate-200 sm:divide-x sm:divide-x-reverse">
          <div className="col-span-2 sm:col-span-1 bg-teal-50/40 px-4 py-3.5">
            <div className="text-xs font-medium text-slate-600">إجمالي المدرسة</div>
            <div className="mt-1 text-2xl font-bold font-mono-num text-teal-800">
              {report.grandTotal.total}
            </div>
          </div>
          <div className="px-4 py-3.5 border-l border-slate-200 sm:border-l-0">
            <div className="text-xs font-medium text-slate-600">إجمالي البنين</div>
            <div className="mt-1 text-2xl font-bold font-mono-num text-slate-900">
              {report.grandTotal.boys}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-xs font-medium text-slate-600">إجمالي البنات</div>
            <div className="mt-1 text-2xl font-bold font-mono-num text-slate-900">
              {report.grandTotal.girls}
            </div>
          </div>
          <div className="px-4 py-3.5 border-l border-slate-200 sm:border-l-0">
            <div className="text-xs font-medium text-slate-600">إجمالي المسلمين</div>
            <div className="mt-1 text-2xl font-bold font-mono-num text-slate-900">
              {report.grandTotal.muslims}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-xs font-medium text-slate-600">إجمالي المسيحيين</div>
            <div className="mt-1 text-2xl font-bold font-mono-num text-slate-900">
              {report.grandTotal.christians}
            </div>
          </div>
        </div>
      </div>

      {/* Complete 11-Grade School Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">
            بيان إحصائي تفصيلي للصفوف الدراسية (11 صفًا)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-700">
              <tr>
                <th className="px-4 py-3">الصف الدراسي</th>
                <th className="px-3 py-3 text-center">البنين</th>
                <th className="px-3 py-3 text-center">البنات</th>
                <th className="px-3 py-3 text-center">المسلمون</th>
                <th className="px-3 py-3 text-center">المسيحيون</th>
                <th className="px-3 py-3 text-center">الإجمالي</th>
                <th className="px-4 py-3 text-left">إجراءات الكشف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {report.stages.map((stageRow) => (
                <React.Fragment key={stageRow.stage}>
                  <tr className="bg-slate-50/75">
                    <td
                      colSpan={7}
                      className="px-4 py-2 text-xs font-bold text-teal-900"
                    >
                      {stageRow.stage}
                    </td>
                  </tr>

                  {stageRow.grades.map((item) => {
                    const group = gradeGroupMap.get(item.grade);
                    const hasStudents = item.statistics.total > 0;

                    return (
                      <tr key={item.grade} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                          {item.grade}
                        </td>
                        <td className="px-3 py-3 text-center font-mono-num text-slate-700">
                          {item.statistics.boys}
                        </td>
                        <td className="px-3 py-3 text-center font-mono-num text-slate-700">
                          {item.statistics.girls}
                        </td>
                        <td className="px-3 py-3 text-center font-mono-num text-slate-700">
                          {item.statistics.muslims}
                        </td>
                        <td className="px-3 py-3 text-center font-mono-num text-slate-700">
                          {item.statistics.christians}
                        </td>
                        <td className="px-3 py-3 text-center font-mono-num font-bold text-teal-800">
                          {item.statistics.total}
                        </td>
                        <td className="px-4 py-3 text-left whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectGrade(item.grade)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[32px]"
                            >
                              <span>عرض الكشف</span>
                              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            {hasStudents && group && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => exportSingleGradeToExcel(group)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[32px]"
                                  title={`تصدير ${item.grade}`}
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span className="hidden sm:inline">Excel</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onPrintGrade(item.grade)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[32px]"
                                  title={`طباعة ${item.grade}`}
                                >
                                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span className="hidden sm:inline">طباعة</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  <tr className="bg-slate-50 font-semibold text-slate-900">
                    <td className="px-4 py-2.5 text-xs">إجمالي {stageRow.stage}</td>
                    <td className="px-3 py-2.5 text-center font-mono-num text-xs">
                      {stageRow.subtotal.boys}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono-num text-xs">
                      {stageRow.subtotal.girls}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono-num text-xs">
                      {stageRow.subtotal.muslims}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono-num text-xs">
                      {stageRow.subtotal.christians}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono-num text-xs font-bold text-teal-900">
                      {stageRow.subtotal.total}
                    </td>
                    <td className="px-4 py-2.5" />
                  </tr>
                </React.Fragment>
              ))}

              {report.unspecifiedGradeStats.total > 0 && (
                <tr className="bg-amber-50/40">
                  <td className="px-4 py-3 font-medium text-amber-900">
                    سجلات بدون صف محدد (بيانات سابقة)
                  </td>
                  <td className="px-3 py-3 text-center font-mono-num">
                    {report.unspecifiedGradeStats.boys}
                  </td>
                  <td className="px-3 py-3 text-center font-mono-num">
                    {report.unspecifiedGradeStats.girls}
                  </td>
                  <td className="px-3 py-3 text-center font-mono-num">
                    {report.unspecifiedGradeStats.muslims}
                  </td>
                  <td className="px-3 py-3 text-center font-mono-num">
                    {report.unspecifiedGradeStats.christians}
                  </td>
                  <td className="px-3 py-3 text-center font-mono-num font-bold text-amber-900">
                    {report.unspecifiedGradeStats.total}
                  </td>
                  <td className="px-4 py-3" />
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-teal-50/60 font-bold text-slate-950">
                <td className="px-4 py-3.5">الإجمالي العام للمدرسة</td>
                <td className="px-3 py-3.5 text-center font-mono-num">
                  {report.grandTotal.boys}
                </td>
                <td className="px-3 py-3.5 text-center font-mono-num">
                  {report.grandTotal.girls}
                </td>
                <td className="px-3 py-3.5 text-center font-mono-num">
                  {report.grandTotal.muslims}
                </td>
                <td className="px-3 py-3.5 text-center font-mono-num">
                  {report.grandTotal.christians}
                </td>
                <td className="px-3 py-3.5 text-center font-mono-num text-base text-teal-900">
                  {report.grandTotal.total}
                </td>
                <td className="px-4 py-3.5" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
