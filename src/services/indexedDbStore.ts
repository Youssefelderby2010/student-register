import type { Student } from '../types/student';
import {
  normalizeGenderValue,
  normalizeReligionValue,
} from '../utils/statistics';
import { deriveStageFromGrade, normalizeGradeValue } from '../utils/grades';
import { normalizeStageValue } from '../utils/stages';

const DB_NAME = 'ArabicStudentRegisterDB';
const DB_VERSION = 1;
const STORE_NAME = 'students';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('تعذر فتح التخزين المحلي IndexedDB.'));
  });
}

export async function idbGetAllStudents(): Promise<Student[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result || []) as Partial<Student>[];
      resolve(
        rows
          .filter((row): row is Partial<Student> & { id: string; fullName: string } =>
            Boolean(row && row.id && row.fullName)
          )
          .map((row) => {
            const grade =
              normalizeGradeValue(row.grade) || normalizeGradeValue(row.classroom);
            const stage = grade
              ? deriveStageFromGrade(grade)
              : normalizeStageValue(row.stage);
            return {
              id: row.id,
              fullName: row.fullName,
              studentNumber: row.studentNumber || '',
              classroom: row.classroom || '',
              grade,
              stage,
              religion: normalizeReligionValue(row.religion),
              gender: normalizeGenderValue(row.gender),
              notes: row.notes || '',
              extraFields: row.extraFields || {},
              createdAt: row.createdAt || new Date().toISOString(),
              updatedAt: row.updatedAt || new Date().toISOString(),
            };
          })
      );
    };
    req.onerror = () => reject(req.error || new Error('تعذر قراءة بيانات الطلاب.'));
    tx.oncomplete = () => db.close();
  });
}

export async function idbPutStudent(student: Student): Promise<Student> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(student);
    tx.oncomplete = () => {
      db.close();
      resolve(student);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('تعذر حفظ بيانات الطالب.'));
    };
  });
}

export async function idbPutManyStudents(students: Student[]): Promise<Student[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const student of students) {
      store.put(student);
    }
    tx.oncomplete = () => {
      db.close();
      resolve(students);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('تعذر استيراد بيانات الطلاب.'));
    };
  });
}

export async function idbDeleteStudent(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('تعذر حذف بيانات الطالب.'));
    };
  });
}
