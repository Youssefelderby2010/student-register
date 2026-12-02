import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { Student } from '../types/student';

interface DeleteConfirmModalProps {
  student: Student | null;
  onClose: () => void;
  onConfirm: (student: Student) => Promise<void>;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  student,
  onClose,
  onConfirm,
}) => {
  const [deleting, setDeleting] = useState(false);

  if (!student) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm(student);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 id="delete-modal-title" className="text-base font-bold text-slate-900">
              تأكيد حذف الطالب
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-6 text-slate-600">
          هل أنت متأكد من حذف الطالب{' '}
          <strong className="font-semibold text-slate-900">{student.fullName}</strong>
          {student.classroom ? ` (${student.classroom})` : ''} من السجل؟ لا يمكن التراجع عن هذه العملية.
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[42px]"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => {
              void handleConfirm();
            }}
            disabled={deleting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 whitespace-nowrap min-h-[42px]"
          >
            {deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
          </button>
        </div>
      </div>
    </div>
  );
};
