import React from 'react';
import type { GradeGroup, PrintOptions, Student } from '../types/student';
import { computeSchoolSummaryReport } from '../utils/grades';
import {
  resolveStudentGender,
  resolveStudentReligion,
} from '../utils/statistics';

interface PrintableRosterProps {
  gradeGroups: readonly GradeGroup[];
  allStudents: readonly Student[];
  options: PrintOptions;
  classroomLabel: string;
}

export const PrintableRoster: React.FC<PrintableRosterProps> = ({
  gradeGroups,
  allStudents,
  options,
  classroomLabel,
}) => {
  const formattedDate = new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const includeSchoolSummary =
    options.scope === 'school-summary' || options.scope === 'all';
  const schoolReport = includeSchoolSummary
    ? computeSchoolSummaryReport(allStudents)
    : null;

  const hasAnyExtraCodeOrClass = (group: GradeGroup) =>
    group.students.some((s) => s.studentNumber.trim() || s.classroom.trim());

  return (
    <section className="print-only" aria-label="نسخة الطباعة">
      {/* Independent A4 Grade Rosters — each starts numbering at 1 and ends with its own per-grade statistics table */}
      {gradeGroups.map((group, groupIndex) => {
        const showCodeAndClass = hasAnyExtraCodeOrClass(group);

        return (
          <article
            key={group.label}
            className={
              groupIndex > 0
                ? options.pageBreakBetweenGrades
                  ? 'print-stage-break'
                  : 'mt-8 pt-6 border-t-2 border-slate-400'
                : ''
            }
          >
            {/* Official Roster Header per Grade */}
            <div className="border-b-2 border-slate-900 pb-3 mb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-lg font-bold text-slate-950">
                    {options.reportTitle || 'مدرسة الصفوة الخاصة — قوائم أسماء الطلاب'}
                  </h1>
                  {options.subtitle && (
                    <p className="mt-0.5 text-sm font-medium text-slate-700">
                      {options.subtitle}
                    </p>
                  )}
                  <p className="mt-1.5 text-base font-bold text-slate-950">
                    كشف طلاب: {group.label}
                    {group.stage ? ` (${group.stage})` : ''}
                  </p>
                </div>

                <div className="text-left text-xs leading-6 text-slate-700 shrink-0">
                  <div>تاريخ الطباعة: {formattedDate}</div>
                  <div>
                    إجمالي الصف:{' '}
                    <strong className="font-mono-num text-slate-950">
                      {group.statistics.total}
                    </strong>
                  </div>
                  {classroomLabel && <div>الفصل: {classroomLabel}</div>}
                </div>
              </div>
            </div>

            {/* Alphabetically Sorted Student Table (1..N independent per grade) */}
            <table className="print-table" style={{ marginTop: 0 }}>
              <thead>
                <tr>
                  <th style={{ width: '42px', textAlign: 'center' }}>م</th>
                  <th>الاسم بالكامل</th>
                  <th style={{ width: '74px', textAlign: 'center' }}>النوع</th>
                  <th style={{ width: '78px', textAlign: 'center' }}>الديانة</th>
                  {showCodeAndClass && (
                    <>
                      <th style={{ width: '92px', textAlign: 'center' }}>رقم الطالب</th>
                      <th style={{ width: '96px', textAlign: 'center' }}>الفصل</th>
                    </>
                  )}
                  {options.includeNotes && <th style={{ width: '130px' }}>ملاحظات</th>}
                </tr>
              </thead>
              <tbody>
                {group.students.map((student) => (
                  <tr key={student.id}>
                    <td
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      className="font-mono-num"
                    >
                      {student.gradeOrderNumber}
                    </td>
                    <td className="font-medium">{student.fullName}</td>
                    <td style={{ textAlign: 'center' }}>
                      {resolveStudentGender(student) || '—'}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {resolveStudentReligion(student) || '—'}
                    </td>
                    {showCodeAndClass && (
                      <>
                        <td style={{ textAlign: 'center' }} className="font-mono-num">
                          {student.studentNumber || '—'}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {student.classroom || '—'}
                        </td>
                      </>
                    )}
                    {options.includeNotes && <td>{student.notes || '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Per-Grade Automatic Statistics Table at Bottom of Every Roster */}
            <div className="mt-4" style={{ breakInside: 'avoid' }}>
              <h2 className="text-xs font-bold text-slate-900 mb-1.5">
                إحصائيات كشف {group.label}
              </h2>
              <table className="print-table" style={{ marginTop: 0 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'center' }}>عدد البنين</th>
                    <th style={{ textAlign: 'center' }}>عدد البنات</th>
                    <th style={{ textAlign: 'center' }}>عدد المسلمين</th>
                    <th style={{ textAlign: 'center' }}>عدد المسيحيين</th>
                    <th style={{ textAlign: 'center' }}>إجمالي الطلاب</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      className="font-mono-num"
                    >
                      {group.statistics.boys}
                    </td>
                    <td
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      className="font-mono-num"
                    >
                      {group.statistics.girls}
                    </td>
                    <td
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      className="font-mono-num"
                    >
                      {group.statistics.muslims}
                    </td>
                    <td
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      className="font-mono-num"
                    >
                      {group.statistics.christians}
                    </td>
                    <td
                      style={{ textAlign: 'center', fontWeight: 800 }}
                      className="font-mono-num"
                    >
                      {group.statistics.total}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {options.includeSignatureLine && (
              <div
                className="mt-8 grid grid-cols-2 gap-12 pt-3 text-xs text-slate-800"
                style={{ breakInside: 'avoid' }}
              >
                <div>
                  <p className="font-semibold">مسؤول شؤون الطلاب:</p>
                  <div className="mt-7 border-b border-dotted border-slate-500 w-44" />
                </div>
                <div>
                  <p className="font-semibold">اعتماد مدير المدرسة:</p>
                  <div className="mt-7 border-b border-dotted border-slate-500 w-44" />
                </div>
              </div>
            )}
          </article>
        );
      })}

      {/* School-Wide Summary Report Page (all 11 grades + 3 stage subtotals + school grand total) */}
      {schoolReport && (
        <article
          className={gradeGroups.length > 0 ? 'print-stage-break' : ''}
        >
          <div className="border-b-2 border-slate-900 pb-3 mb-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-lg font-bold text-slate-950">
                  {options.reportTitle || 'مدرسة الصفوة الخاصة'} — التقرير الإجمالي للمدرسة
                </h1>
                {options.subtitle && (
                  <p className="mt-0.5 text-sm font-medium text-slate-700">
                    {options.subtitle}
                  </p>
                )}
              </div>
              <div className="text-left text-xs leading-6 text-slate-700 shrink-0">
                <div>تاريخ الطباعة: {formattedDate}</div>
                <div>
                  الإجمالي العام:{' '}
                  <strong className="font-mono-num text-slate-950">
                    {schoolReport.grandTotal.total}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <table className="print-table" style={{ marginTop: 0 }}>
            <thead>
              <tr>
                <th>الصف الدراسي / المرحلة</th>
                <th style={{ width: '78px', textAlign: 'center' }}>عدد البنين</th>
                <th style={{ width: '78px', textAlign: 'center' }}>عدد البنات</th>
                <th style={{ width: '82px', textAlign: 'center' }}>عدد المسلمين</th>
                <th style={{ width: '86px', textAlign: 'center' }}>عدد المسيحيين</th>
                <th style={{ width: '86px', textAlign: 'center' }}>إجمالي الطلاب</th>
              </tr>
            </thead>
            <tbody>
              {schoolReport.stages.map((stageRow) => (
                <React.Fragment key={stageRow.stage}>
                  {stageRow.grades.map((item) => (
                    <tr key={item.grade}>
                      <td className="font-medium">{item.grade}</td>
                      <td style={{ textAlign: 'center' }} className="font-mono-num">
                        {item.statistics.boys}
                      </td>
                      <td style={{ textAlign: 'center' }} className="font-mono-num">
                        {item.statistics.girls}
                      </td>
                      <td style={{ textAlign: 'center' }} className="font-mono-num">
                        {item.statistics.muslims}
                      </td>
                      <td style={{ textAlign: 'center' }} className="font-mono-num">
                        {item.statistics.christians}
                      </td>
                      <td
                        style={{ textAlign: 'center', fontWeight: 700 }}
                        className="font-mono-num"
                      >
                        {item.statistics.total}
                      </td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 700 }}>
                    <td>إجمالي {stageRow.stage}</td>
                    <td style={{ textAlign: 'center' }} className="font-mono-num">
                      {stageRow.subtotal.boys}
                    </td>
                    <td style={{ textAlign: 'center' }} className="font-mono-num">
                      {stageRow.subtotal.girls}
                    </td>
                    <td style={{ textAlign: 'center' }} className="font-mono-num">
                      {stageRow.subtotal.muslims}
                    </td>
                    <td style={{ textAlign: 'center' }} className="font-mono-num">
                      {stageRow.subtotal.christians}
                    </td>
                    <td style={{ textAlign: 'center' }} className="font-mono-num">
                      {stageRow.subtotal.total}
                    </td>
                  </tr>
                </React.Fragment>
              ))}

              {schoolReport.unspecifiedGradeStats.total > 0 && (
                <tr>
                  <td>سجلات بدون صف محدد</td>
                  <td style={{ textAlign: 'center' }} className="font-mono-num">
                    {schoolReport.unspecifiedGradeStats.boys}
                  </td>
                  <td style={{ textAlign: 'center' }} className="font-mono-num">
                    {schoolReport.unspecifiedGradeStats.girls}
                  </td>
                  <td style={{ textAlign: 'center' }} className="font-mono-num">
                    {schoolReport.unspecifiedGradeStats.muslims}
                  </td>
                  <td style={{ textAlign: 'center' }} className="font-mono-num">
                    {schoolReport.unspecifiedGradeStats.christians}
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }} className="font-mono-num">
                    {schoolReport.unspecifiedGradeStats.total}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#e2e8f0', fontWeight: 800 }}>
                <td>الإجمالي العام للمدرسة</td>
                <td style={{ textAlign: 'center' }} className="font-mono-num">
                  {schoolReport.grandTotal.boys}
                </td>
                <td style={{ textAlign: 'center' }} className="font-mono-num">
                  {schoolReport.grandTotal.girls}
                </td>
                <td style={{ textAlign: 'center' }} className="font-mono-num">
                  {schoolReport.grandTotal.muslims}
                </td>
                <td style={{ textAlign: 'center' }} className="font-mono-num">
                  {schoolReport.grandTotal.christians}
                </td>
                <td style={{ textAlign: 'center' }} className="font-mono-num">
                  {schoolReport.grandTotal.total}
                </td>
              </tr>
            </tfoot>
          </table>

          {options.includeSignatureLine && (
            <div
              className="mt-10 grid grid-cols-2 gap-12 pt-4 text-xs text-slate-800"
              style={{ breakInside: 'avoid' }}
            >
              <div>
                <p className="font-semibold">مسؤول شؤون الطلاب:</p>
                <div className="mt-8 border-b border-dotted border-slate-500 w-48" />
              </div>
              <div>
                <p className="font-semibold">اعتماد مدير المدرسة:</p>
                <div className="mt-8 border-b border-dotted border-slate-500 w-48" />
              </div>
            </div>
          )}
        </article>
      )}
    </section>
  );
};
