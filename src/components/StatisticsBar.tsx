import React from 'react';
import type { StudentStatistics } from '../types/student';

interface StatisticsBarProps {
  stats: StudentStatistics;
  isFiltered: boolean;
  classroomLabel?: string;
}

export const StatisticsBar: React.FC<StatisticsBarProps> = ({
  stats,
  isFiltered,
  classroomLabel,
}) => {
  const items = [
    { label: 'إجمالي الطلاب', value: stats.total, emphasis: true },
    { label: 'البنين', value: stats.boys, emphasis: false },
    { label: 'البنات', value: stats.girls, emphasis: false },
    { label: 'المسلمون', value: stats.muslims, emphasis: false },
    { label: 'المسيحيون', value: stats.christians, emphasis: false },
  ];

  return (
    <section
      aria-label="الإحصائيات التلقائية للطلاب"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-xs text-slate-600">
        <span className="font-semibold text-slate-800">
          {isFiltered
            ? classroomLabel
              ? `إحصائيات الفصل: ${classroomLabel}`
              : 'إحصائيات التصفية الحالية'
            : 'ملخص الإحصائيات التلقائية'}
        </span>
        {stats.duplicateExcludedCount > 0 && (
          <span className="text-amber-800 tabular-nums">
            تم استبعاد {stats.duplicateExcludedCount} سجل مكرر من الحساب لمنع التكرار
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 divide-slate-200 sm:divide-x sm:divide-x-reverse">
        {items.map((item, index) => (
          <div
            key={item.label}
            className={`px-4 py-3.5 ${
              index === 0 ? 'col-span-2 sm:col-span-1 bg-teal-50/35' : ''
            } ${index % 2 === 1 ? 'border-l border-slate-200 sm:border-l-0' : ''}`}
          >
            <div className="text-xs font-medium text-slate-600">{item.label}</div>
            <div
              className={`mt-1 text-xl sm:text-2xl font-bold font-mono-num ${
                item.emphasis ? 'text-teal-800' : 'text-slate-900'
              }`}
            >
              {item.value}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
