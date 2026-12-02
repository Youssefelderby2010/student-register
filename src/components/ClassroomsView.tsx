import React, { useMemo } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import type { Student } from '../types/student';
import { compareArabicNames } from '../utils/arabicSort';
import { exportStudentsToExcel } from '../utils/excel';

interface ClassroomsViewProps {
  students: readonly Student[];
  onSelectClassroom: (classroom: string) => void;
}

interface ClassroomSummary {
  name: string;
  isUnassigned: boolean;
  count: number;
  students: Student[];
}

export const ClassroomsView: React.FC<ClassroomsViewProps> = ({
  students,
  onSelectClassroom,
}) => {
  const summaries = useMemo<ClassroomSummary[]>(() => {
    const map = new Map<string, Student[]>();
    for (const student of students) {
      const key = student.classroom.trim() || '__unassigned__';
      const list = map.get(key) || [];
      list.push(student);
      map.set(key, list);
    }

    const items: ClassroomSummary[] = Array.from(map.entries()).map(([key, list]) => ({
      name: key === '__unassigned__' ? 'بدون فصل محدد' : key,
      isUnassigned: key === '__unassigned__',
      count: list.length,
      students: list,
    }));

    return items.sort((a, b) => {
      if (a.isUnassigned) return 1;
      if (b.isUnassigned) return -1;
      return compareArabicNames(a.name, b.name);
    });
  }, [students]);

  if (students.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
        <p className="text-base font-semibold text-slate-900">لا توجد فصول أو مجموعات بعد</p>
        <p className="mt-1.5 text-sm text-slate-600">
          أضف طلابًا أو استورد ملف Excel ليظهر توزيع الفصول والمجموعات تلقائيًا هنا.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-base font-bold text-slate-900">توزيع الطلاب حسب الفصل أو المجموعة</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          اختر أي فصل لعرض طلابه مرتبين أبجديًا أو لتصدير كشف مستقل بصيغة Excel.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-700">
            <tr>
              <th className="w-14 px-5 py-3 text-center">م</th>
              <th className="px-5 py-3">الفصل / المجموعة</th>
              <th className="px-5 py-3">عدد الطلاب</th>
              <th className="px-5 py-3">النسبة من السجل</th>
              <th className="px-5 py-3 text-left">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {summaries.map((item, idx) => {
              const pct = Math.round((item.count / students.length) * 100);
              return (
                <tr key={item.name} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-3.5 text-center text-slate-500 font-mono-num">
                    {idx + 1}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    {item.name}
                  </td>
                  <td className="px-5 py-3.5 font-mono-num text-slate-700">
                    {item.count}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3 max-w-[180px]">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal-700"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-xs font-mono-num text-slate-600">{pct}%</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-left">
                    <div className="inline-flex items-center gap-2">
                      {!item.isUnassigned && (
                        <button
                          type="button"
                          onClick={() => onSelectClassroom(item.name)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[36px]"
                        >
                          <span>عرض القائمة</span>
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          exportStudentsToExcel(
                            item.students,
                            `كشف-${item.name.replace(/\s+/g, '-')}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700/25 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap min-h-[36px]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>تصدير Excel</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
