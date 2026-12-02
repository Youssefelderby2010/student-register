import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import type {
  GradeLevel,
  Student,
  StudentGender,
  StudentInput,
  StudentReligion,
} from '../types/student';
import { normalizeArabicForMatch } from '../utils/arabicSort';
import {
  deriveStageFromGrade,
  resolveStudentGrade,
  STAGE_GRADE_GROUPS,
} from '../utils/grades';
import { resolveStudentGender, resolveStudentReligion } from '../utils/statistics';

interface StudentFormModalProps {
  isOpen: boolean;
  editingStudent: Student | null;
  defaultGrade?: GradeLevel;
  existingStudents: readonly Student[];
  existingClassrooms: readonly string[];
  onClose: () => void;
  onSubmit: (input: StudentInput) => Promise<void>;
}

interface ExtraFieldRow {
  id: string;
  key: string;
  value: string;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  isOpen,
  editingStudent,
  defaultGrade = 'الصف الأول الابتدائي',
  existingStudents,
  existingClassrooms,
  onClose,
  onSubmit,
}) => {
  const [fullName, setFullName] = useState('');
  const [grade, setGrade] = useState<GradeLevel>('الصف الأول الابتدائي');
  const [studentNumber, setStudentNumber] = useState('');
  const [classroom, setClassroom] = useState('');
  const [religion, setReligion] = useState<StudentReligion>('');
  const [gender, setGender] = useState<StudentGender>('');
  const [notes, setNotes] = useState('');
  const [extraRows, setExtraRows] = useState<ExtraFieldRow[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingStudent) {
      setFullName(editingStudent.fullName);
      setGrade(resolveStudentGrade(editingStudent));
      setStudentNumber(editingStudent.studentNumber);
      setClassroom(editingStudent.classroom);
      setReligion(resolveStudentReligion(editingStudent));
      setGender(resolveStudentGender(editingStudent));
      setNotes(editingStudent.notes);
      setExtraRows(
        Object.entries(editingStudent.extraFields || {}).map(([key, value], index) => ({
          id: `${index}-${key}`,
          key,
          value,
        }))
      );
    } else {
      setFullName('');
      setGrade(defaultGrade || 'الصف الأول الابتدائي');
      setStudentNumber('');
      setClassroom('');
      setReligion('');
      setGender('');
      setNotes('');
      setExtraRows([]);
    }
    setError('');
    setSubmitting(false);

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [isOpen, editingStudent, defaultGrade]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, submitting, onClose]);

  const duplicateMatch = useMemo(() => {
    const normalizedCandidate = normalizeArabicForMatch(fullName);
    if (!normalizedCandidate) return undefined;
    return existingStudents.find(
      (s) =>
        s.id !== editingStudent?.id &&
        resolveStudentGrade(s) === grade &&
        normalizeArabicForMatch(s.fullName) === normalizedCandidate
    );
  }, [existingStudents, fullName, grade, editingStudent?.id]);

  const isGradeTransfer = Boolean(
    editingStudent && resolveStudentGrade(editingStudent) !== grade
  );

  const derivedStage = deriveStageFromGrade(grade);

  if (!isOpen) return null;

  const handleAddExtraRow = () => {
    setExtraRows((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, key: '', value: '' },
    ]);
  };

  const handleUpdateExtraRow = (id: string, field: 'key' | 'value', val: string) => {
    setExtraRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: val } : row))
    );
  };

  const handleRemoveExtraRow = (id: string) => {
    setExtraRows((prev) => prev.filter((row) => row.id !== id));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = fullName.trim().replace(/\s+/g, ' ');
    if (!cleanedName) {
      setError('يرجى إدخال الاسم بالكامل.');
      nameInputRef.current?.focus();
      return;
    }
    if (!grade) {
      setError('يرجى اختيار الصف الدراسي.');
      return;
    }

    const extraFields: Record<string, string> = {};
    for (const row of extraRows) {
      const k = row.key.trim();
      if (k) {
        extraFields[k] = row.value.trim();
      }
    }

    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        fullName: cleanedName,
        studentNumber: studentNumber.trim(),
        classroom: classroom.trim(),
        grade,
        stage: deriveStageFromGrade(grade),
        religion,
        gender,
        notes: notes.trim(),
        extraFields,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ بيانات الطالب.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="student-form-title" className="text-lg font-bold text-slate-900">
            {editingStudent ? 'تعديل بيانات الطالب' : 'إضافة طالب جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="student-full-name" className="block text-sm font-semibold text-slate-800">
              الاسم بالكامل <span className="text-red-600">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="student-full-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: أحمد محمد محمود"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              يُرتّب الطالب أبجديًا ويُمنح رقمه المستقل داخل صفه الدراسي تلقائيًا بدءًا من الرقم 1.
            </p>

            {duplicateMatch && (
              <div
                role="status"
                className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <span className="font-semibold">تنبيه تكرار في نفس الصف:</span> يوجد طالب مسجل بنفس الاسم (
                  {duplicateMatch.fullName}
                  {duplicateMatch.classroom ? ` — ${duplicateMatch.classroom}` : ''}
                  {duplicateMatch.studentNumber ? ` — رقم ${duplicateMatch.studentNumber}` : ''}).
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="student-grade" className="block text-sm font-semibold text-slate-800">
              الصف الدراسي <span className="text-red-600">*</span>
            </label>
            <select
              id="student-grade"
              required
              value={grade}
              onChange={(e) => setGrade(e.target.value as GradeLevel)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            >
              <option value="">-- اختر الصف الدراسي --</option>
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
            {derivedStage && (
              <p className="mt-1 text-xs text-slate-500">
                المرحلة الدراسية: <span className="font-semibold text-slate-700">{derivedStage}</span>
              </p>
            )}
            {isGradeTransfer && (
              <p className="mt-1 text-xs font-medium text-teal-800">
                سيتم نقل الطالب وإعادة الترقيم الأبجدي تلقائيًا في كل من الصف السابق والصف الجديد بدءًا من الرقم 1.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="student-gender" className="block text-sm font-semibold text-slate-800">
                النوع
              </label>
              <select
                id="student-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as StudentGender)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              >
                <option value="">غير محدد</option>
                <option value="بنون">بنون</option>
                <option value="بنات">بنات</option>
              </select>
            </div>

            <div>
              <label htmlFor="student-religion" className="block text-sm font-semibold text-slate-800">
                الديانة
              </label>
              <select
                id="student-religion"
                value={religion}
                onChange={(e) => setReligion(e.target.value as StudentReligion)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              >
                <option value="">غير محدد</option>
                <option value="مسلم">مسلم</option>
                <option value="مسيحي">مسيحي</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="student-number" className="block text-sm font-semibold text-slate-800">
                رقم الطالب / الكود (اختياري)
              </label>
              <input
                id="student-number"
                type="text"
                value={studentNumber}
                onChange={(e) => setStudentNumber(e.target.value)}
                placeholder="مثال: 202601"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono-num placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>

            <div>
              <label htmlFor="student-classroom" className="block text-sm font-semibold text-slate-800">
                الفصل / المجموعة (اختياري)
              </label>
              <input
                id="student-classroom"
                type="text"
                list="classroom-suggestions"
                value={classroom}
                onChange={(e) => setClassroom(e.target.value)}
                placeholder="مثال: فصل 1/أ"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
              <datalist id="classroom-suggestions">
                {existingClassrooms.map((cls) => (
                  <option key={cls} value={cls} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="student-notes" className="block text-sm font-semibold text-slate-800">
              ملاحظات إضافية (اختياري)
            </label>
            <textarea
              id="student-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="أي ملاحظات إضافية اختيارية..."
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div className="border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                حقول إضافية اختيارية (تُحفظ وتُصدّر مع Excel)
              </span>
              <button
                type="button"
                onClick={handleAddExtraRow}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-50 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إضافة حقل</span>
              </button>
            </div>

            {extraRows.length > 0 && (
              <div className="mt-2.5 space-y-2">
                {extraRows.map((row) => (
                  <div key={row.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) => handleUpdateExtraRow(row.id, 'key', e.target.value)}
                      placeholder="اسم الحقل (مثل: الهاتف)"
                      className="w-2/5 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => handleUpdateExtraRow(row.id, 'value', e.target.value)}
                      placeholder="القيمة"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveExtraRow(row.id)}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                      aria-label="حذف الحقل"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap min-h-[42px]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap min-h-[42px]"
            >
              {submitting
                ? 'جاري الحفظ...'
                : editingStudent
                  ? 'حفظ التعديلات'
                  : 'إضافة إلى السجل'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
