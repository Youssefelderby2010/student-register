import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type {
  ColumnMapping,
  GradeLevel,
  ImportPreviewRow,
  ParsedExcelWorkbook,
  Student,
  StudentInput,
} from '../types/student';
import {
  buildImportPreview,
  detectDefaultColumnMapping,
  parseExcelFile,
} from '../utils/excel';
import {
  deriveStageFromGrade,
  getGradeLabel,
  STAGE_GRADE_GROUPS,
} from '../utils/grades';

interface ImportExcelModalProps {
  isOpen: boolean;
  existingStudents: readonly Student[];
  defaultGrade?: GradeLevel;
  onClose: () => void;
  onImport: (students: StudentInput[]) => Promise<void>;
}

export const ImportExcelModal: React.FC<ImportExcelModalProps> = ({
  isOpen,
  existingStudents,
  defaultGrade = '',
  onClose,
  onImport,
}) => {
  const [workbook, setWorkbook] = useState<ParsedExcelWorkbook | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [mapping, setMapping] = useState<ColumnMapping>({
    fullNameColumn: '',
    studentNumberColumn: '',
    classroomColumn: '',
    gradeColumn: '',
    stageColumn: '',
    religionColumn: '',
    genderColumn: '',
    notesColumn: '',
    defaultGrade: defaultGrade,
    defaultStage: deriveStageFromGrade(defaultGrade),
    preserveExtraColumns: true,
  });
  const [selectionOverrides, setSelectionOverrides] = useState<Record<number, boolean>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSheet = workbook?.sheets[sheetIndex] || null;

  const basePreviewRows = useMemo<ImportPreviewRow[]>(() => {
    if (!activeSheet) return [];
    return buildImportPreview(activeSheet, mapping, existingStudents);
  }, [activeSheet, mapping, existingStudents]);

  const previewRows = useMemo<ImportPreviewRow[]>(() => {
    return basePreviewRows.map((row) => ({
      ...row,
      selected:
        selectionOverrides[row.rowIndex] !== undefined
          ? selectionOverrides[row.rowIndex]
          : row.selected,
    }));
  }, [basePreviewRows, selectionOverrides]);

  const stats = useMemo(() => {
    let selectedCount = 0;
    let duplicateExisting = 0;
    let duplicateInFile = 0;
    let freshCount = 0;

    for (const row of previewRows) {
      if (row.selected) selectedCount++;
      if (row.duplicateStatus === 'existing') duplicateExisting++;
      else if (row.duplicateStatus === 'in-file') duplicateInFile++;
      else freshCount++;
    }

    return {
      total: previewRows.length,
      selectedCount,
      duplicateExisting,
      duplicateInFile,
      totalDuplicates: duplicateExisting + duplicateInFile,
      freshCount,
    };
  }, [previewRows]);

  if (!isOpen) return null;

  const resetState = () => {
    setWorkbook(null);
    setSheetIndex(0);
    setSelectionOverrides({});
    setError('');
    setIsDragging(false);
    setParsing(false);
    setImporting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const buildInitialMapping = (headers: string[], sheetName: string): ColumnMapping => {
    const detected = detectDefaultColumnMapping(headers, sheetName);
    if (!detected.defaultGrade && defaultGrade) {
      return {
        ...detected,
        defaultGrade,
        defaultStage: deriveStageFromGrade(defaultGrade),
      };
    }
    return detected;
  };

  const processFile = async (file: File) => {
    setError('');
    setParsing(true);
    try {
      const parsed = await parseExcelFile(file);
      setWorkbook(parsed);
      setSheetIndex(0);
      setMapping(buildInitialMapping(parsed.sheets[0].headers, parsed.sheets[0].name));
      setSelectionOverrides({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر قراءة ملف Excel.');
    } finally {
      setParsing(false);
    }
  };

  const handleSheetChange = (nextIndex: number) => {
    if (!workbook || !workbook.sheets[nextIndex]) return;
    const sheet = workbook.sheets[nextIndex];
    setSheetIndex(nextIndex);
    setMapping(buildInitialMapping(sheet.headers, sheet.name));
    setSelectionOverrides({});
  };

  const handleMappingChange = (patch: Partial<ColumnMapping>) => {
    setMapping((prev) => {
      const next = { ...prev, ...patch };
      if (patch.defaultGrade !== undefined) {
        next.defaultStage = deriveStageFromGrade(patch.defaultGrade);
      }
      return next;
    });
    setSelectionOverrides({});
  };

  const handleSelectNewOnly = () => {
    const next: Record<number, boolean> = {};
    for (const row of basePreviewRows) {
      next[row.rowIndex] = row.duplicateStatus === 'none';
    }
    setSelectionOverrides(next);
  };

  const handleSelectAll = () => {
    const next: Record<number, boolean> = {};
    for (const row of basePreviewRows) {
      next[row.rowIndex] = true;
    }
    setSelectionOverrides(next);
  };

  const handleClearSelection = () => {
    const next: Record<number, boolean> = {};
    for (const row of basePreviewRows) {
      next[row.rowIndex] = false;
    }
    setSelectionOverrides(next);
  };

  const handleToggleRow = (rowIndex: number, currentSelected: boolean) => {
    setSelectionOverrides((prev) => ({
      ...prev,
      [rowIndex]: !currentSelected,
    }));
  };

  const handleConfirmImport = async () => {
    const chosen = previewRows.filter((r) => r.selected);
    if (chosen.length === 0) {
      setError('يرجى تحديد طالب واحد على الأقل للاستيراد.');
      return;
    }

    setError('');
    setImporting(true);
    try {
      await onImport(
        chosen.map((row) => ({
          fullName: row.fullName,
          studentNumber: row.studentNumber,
          classroom: row.classroom,
          grade: row.grade,
          stage: row.stage,
          religion: row.religion,
          gender: row.gender,
          notes: row.notes,
          extraFields: row.extraFields,
        }))
      );
      resetState();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء استيراد البيانات.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-excel-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !importing) handleClose();
      }}
    >
      <div className="my-auto flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 shrink-0">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
            <h2 id="import-excel-title" className="text-lg font-bold text-slate-900">
              استيراد الطلاب من ملف Excel
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {!workbook ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void processFile(dropped);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                isDragging
                  ? 'border-teal-700 bg-teal-50/60'
                  : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
              }`}
            >
              <Upload className="h-10 w-10 text-teal-700" aria-hidden="true" />
              <p className="mt-4 text-base font-semibold text-slate-900">
                اسحب ملف Excel إلى هنا أو اختره من جهازك
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                يدعم الصيغ المعتمدة <span className="font-mono-num font-medium">XLSX</span> و{' '}
                <span className="font-mono-num font-medium">XLS</span> مع قراءة الصف الدراسي والنوع والديانة ومعاينة التكرارات قبل الحفظ.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) void processFile(chosen);
                }}
                className="sr-only"
                id="excel-file-upload"
              />
              <label
                htmlFor="excel-file-upload"
                className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 min-h-[44px]"
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                <span>{parsing ? 'جاري قراءة الملف...' : 'اختيار ملف Excel'}</span>
              </label>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">{workbook.fileName}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="tabular-nums">{activeSheet?.rows.length || 0} صف مقروء</span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {workbook.sheets.length > 1 && (
                    <div className="flex items-center gap-2">
                      <label htmlFor="excel-sheet-select" className="text-xs font-medium text-slate-600">
                        ورقة العمل:
                      </label>
                      <select
                        id="excel-sheet-select"
                        value={sheetIndex}
                        onChange={(e) => handleSheetChange(Number(e.target.value))}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        {workbook.sheets.map((s, i) => (
                          <option key={s.name} value={i}>
                            {s.name} ({s.rows.length})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={resetState}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    اختيار ملف آخر
                  </button>
                </div>
              </div>

              {activeSheet && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">تعيين أعمدة الملف والصف الدراسي</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      اختر عمود الصف الدراسي من الملف أو حدّد الصف الدراسي الافتراضي ليُضاف جميع طلاب هذه الورقة إليه مباشرة.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label htmlFor="map-name" className="block text-xs font-semibold text-slate-800">
                        عمود الاسم بالكامل <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="map-name"
                        value={mapping.fullNameColumn}
                        onChange={(e) => handleMappingChange({ fullNameColumn: e.target.value })}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">-- اختر العمود --</option>
                        {activeSheet.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="map-grade" className="block text-xs font-semibold text-slate-800">
                        عمود الصف الدراسي
                      </label>
                      <select
                        id="map-grade"
                        value={mapping.gradeColumn}
                        onChange={(e) => handleMappingChange({ gradeColumn: e.target.value })}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">بدون (استخدام الصف الافتراضي)</option>
                        {activeSheet.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="map-default-grade" className="block text-xs font-semibold text-slate-800">
                        الصف الدراسي الافتراضي
                      </label>
                      <select
                        id="map-default-grade"
                        value={mapping.defaultGrade}
                        onChange={(e) =>
                          handleMappingChange({
                            defaultGrade: e.target.value as GradeLevel,
                          })
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">غير محدد</option>
                        {STAGE_GRADE_GROUPS.map((stageGroup) => (
                          <optgroup key={stageGroup.stage} label={stageGroup.stage}>
                            {stageGroup.grades.map((def) => (
                              <option key={def.grade} value={def.grade}>
                                {def.grade}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="map-gender" className="block text-xs font-semibold text-slate-800">
                        عمود النوع (بنون / بنات)
                      </label>
                      <select
                        id="map-gender"
                        value={mapping.genderColumn}
                        onChange={(e) => handleMappingChange({ genderColumn: e.target.value })}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">بدون</option>
                        {activeSheet.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="map-religion" className="block text-xs font-semibold text-slate-800">
                        عمود الديانة (مسلم / مسيحي)
                      </label>
                      <select
                        id="map-religion"
                        value={mapping.religionColumn}
                        onChange={(e) => handleMappingChange({ religionColumn: e.target.value })}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">بدون</option>
                        {activeSheet.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="map-number" className="block text-xs font-semibold text-slate-800">
                        عمود رقم الطالب
                      </label>
                      <select
                        id="map-number"
                        value={mapping.studentNumberColumn}
                        onChange={(e) => handleMappingChange({ studentNumberColumn: e.target.value })}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">بدون</option>
                        {activeSheet.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="map-classroom" className="block text-xs font-semibold text-slate-800">
                        عمود الفصل / المجموعة
                      </label>
                      <select
                        id="map-classroom"
                        value={mapping.classroomColumn}
                        onChange={(e) => handleMappingChange({ classroomColumn: e.target.value })}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">بدون</option>
                        {activeSheet.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="map-notes" className="block text-xs font-semibold text-slate-800">
                        عمود الملاحظات
                      </label>
                      <select
                        id="map-notes"
                        value={mapping.notesColumn}
                        onChange={(e) => handleMappingChange({ notesColumn: e.target.value })}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                      >
                        <option value="">بدون</option>
                        {activeSheet.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mapping.preserveExtraColumns}
                      onChange={(e) =>
                        handleMappingChange({ preserveExtraColumns: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span>الاحتفاظ بباقي أعمدة ملف Excel كبيانات إضافية لتصديرها لاحقًا</span>
                  </label>
                </div>
              )}

              {stats.totalDuplicates > 0 && (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
                >
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      تم اكتشاف {stats.totalDuplicates} اسم مكرر في نفس الصف (
                      {stats.duplicateExisting > 0 ? `${stats.duplicateExisting} موجود في السجل` : ''}
                      {stats.duplicateExisting > 0 && stats.duplicateInFile > 0 ? ' و' : ''}
                      {stats.duplicateInFile > 0 ? `${stats.duplicateInFile} مكرر داخل الملف` : ''})
                    </p>
                    <p className="text-xs text-amber-900">
                      تم إلغاء تحديد الأسماء المكررة تلقائيًا لمنع التكرار داخل نفس الصف. يمكنك تحديد أي صف يدويًا إذا رغبت في استيراده.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                  <span>إجمالي الأسماء: <strong className="text-slate-900">{stats.total}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>جدد: <strong className="text-emerald-700">{stats.freshCount}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>مكرر: <strong className="text-amber-700">{stats.totalDuplicates}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>محدد للاستيراد: <strong className="text-teal-800">{stats.selectedCount}</strong></span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectNewOnly}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    تحديد الجدد فقط
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    تحديد الكل
                  </button>
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    إلغاء التحديد
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-700">
                    <tr>
                      <th className="w-12 px-3 py-2.5 text-center">اختيار</th>
                      <th className="w-14 px-3 py-2.5">صف</th>
                      <th className="px-3 py-2.5">الاسم بالكامل</th>
                      <th className="px-3 py-2.5">الصف الدراسي</th>
                      <th className="px-3 py-2.5">النوع</th>
                      <th className="px-3 py-2.5">الديانة</th>
                      <th className="px-3 py-2.5">رقم الطالب</th>
                      <th className="px-3 py-2.5">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {previewRows.slice(0, 200).map((row) => (
                      <tr
                        key={row.rowIndex}
                        className={
                          row.duplicateStatus !== 'none'
                            ? 'bg-amber-50/50'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={() => handleToggleRow(row.rowIndex, row.selected)}
                            aria-label={`تحديد ${row.fullName}`}
                            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                          />
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-500 font-mono-num">
                          {row.rowIndex}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {row.fullName}
                        </td>
                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {getGradeLabel(row.grade)}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {row.gender || '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {row.religion || '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-600 font-mono-num">
                          {row.studentNumber || '—'}
                        </td>
                        <td className="px-3 py-2 text-xs whitespace-nowrap">
                          {row.duplicateStatus === 'none' ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              جديد
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              {row.duplicateReason}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {previewRows.length > 200 && (
                  <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
                    يتم عرض أول 200 صف في المعاينة، وسيتم استيراد جميع الصفوف المحددة ({stats.selectedCount} طالب) وترتيب كل صف دراسي أبجديًا بدءًا من الرقم 1.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 shrink-0">
          <span className="text-xs text-slate-500">
            تُرتّب وتُرقّم جميع الأسماء المستوردة تلقائيًا داخل كل صف دراسي بدءًا من الرقم 1.
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={importing}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[42px]"
            >
              إلغاء
            </button>
            {workbook && (
              <button
                type="button"
                onClick={() => {
                  void handleConfirmImport();
                }}
                disabled={importing || stats.selectedCount === 0}
                className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap min-h-[42px]"
              >
                {importing
                  ? 'جاري الاستيراد...'
                  : `استيراد ${stats.selectedCount} طالب`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
