import type { StorageBackendMode, Student, StudentInput } from '../types/student';
import {
  idbDeleteStudent,
  idbGetAllStudents,
  idbPutManyStudents,
  idbPutStudent,
} from './indexedDbStore';
import {
  normalizeGenderValue,
  normalizeReligionValue,
} from '../utils/statistics';
import { deriveStageFromGrade, normalizeGradeValue } from '../utils/grades';
import { normalizeStageValue } from '../utils/stages';

export interface BackendInitStatus {
  mode: StorageBackendMode;
  authRequired: boolean;
  authenticated: boolean;
}

// Held strictly in memory (never written to localStorage/sessionStorage)
let memoryAuthToken: string | null = null;
let activeMode: StorageBackendMode = 'local-indexeddb';

function buildHeaders(includeJson = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryAuthToken) {
    headers['Authorization'] = `Bearer ${memoryAuthToken}`;
  }
  return headers;
}

export function clearAuthToken(): void {
  memoryAuthToken = null;
}

export async function detectStorageBackend(): Promise<BackendInitStatus> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    const res = await fetch('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok?: boolean;
          backend?: string;
          d1Connected?: boolean;
          authRequired?: boolean;
        };
        if (data.ok && data.backend === 'cloudflare-d1' && data.d1Connected) {
          activeMode = 'cloudflare-d1';
          const authRequired = Boolean(data.authRequired);
          return {
            mode: 'cloudflare-d1',
            authRequired,
            authenticated: !authRequired || Boolean(memoryAuthToken),
          };
        }
      }
    }
  } catch {
    // Offline or running without Cloudflare Pages Functions; fall back cleanly to IndexedDB
  }

  activeMode = 'local-indexeddb';
  return {
    mode: 'local-indexeddb',
    authRequired: false,
    authenticated: true,
  };
}

export async function loginWithPasscode(passcode: string): Promise<void> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
  };

  if (!res.ok || !data.token) {
    throw new Error(data.error || 'فشل التحقق من رمز الدخول.');
  }

  memoryAuthToken = data.token;
}

async function parseApiError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

function hydrateStudent(raw: Student): Student {
  const grade = normalizeGradeValue(raw.grade) || normalizeGradeValue(raw.classroom);
  const stage = grade ? deriveStageFromGrade(grade) : normalizeStageValue(raw.stage);
  return {
    ...raw,
    grade,
    stage,
    religion: normalizeReligionValue(raw.religion),
    gender: normalizeGenderValue(raw.gender),
    extraFields: raw.extraFields || {},
  };
}

function sanitizeInput(input: StudentInput, fallbackExtra?: Record<string, string>): StudentInput {
  const grade = normalizeGradeValue(input.grade);
  const stage = grade ? deriveStageFromGrade(grade) : normalizeStageValue(input.stage);
  return {
    fullName: input.fullName.trim().replace(/\s+/g, ' '),
    studentNumber: input.studentNumber.trim(),
    classroom: input.classroom.trim(),
    grade,
    stage,
    religion: normalizeReligionValue(input.religion),
    gender: normalizeGenderValue(input.gender),
    notes: input.notes.trim(),
    extraFields: input.extraFields ?? fallbackExtra ?? {},
  };
}

export async function fetchAllStudents(): Promise<Student[]> {
  if (activeMode === 'cloudflare-d1') {
    const res = await fetch('/api/students', {
      method: 'GET',
      headers: buildHeaders(false),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'تعذر تحميل سجل الطلاب من الخادم.'));
    }
    const data = (await res.json()) as { students: Student[] };
    return (data.students || []).map(hydrateStudent);
  }

  return idbGetAllStudents();
}

export async function createStudent(input: StudentInput): Promise<Student> {
  const clean = sanitizeInput(input);

  if (activeMode === 'cloudflare-d1') {
    const res = await fetch('/api/students', {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify(clean),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'تعذر إضافة الطالب إلى قاعدة البيانات.'));
    }
    const data = (await res.json()) as { student: Student };
    return hydrateStudent(data.student);
  }

  const now = new Date().toISOString();
  const student: Student = {
    id: crypto.randomUUID(),
    fullName: clean.fullName,
    studentNumber: clean.studentNumber,
    classroom: clean.classroom,
    grade: clean.grade,
    stage: clean.stage,
    religion: clean.religion,
    gender: clean.gender,
    notes: clean.notes,
    extraFields: clean.extraFields || {},
    createdAt: now,
    updatedAt: now,
  };
  return idbPutStudent(student);
}

export async function updateStudent(
  existing: Student,
  input: StudentInput
): Promise<Student> {
  const clean = sanitizeInput(input, existing.extraFields);

  if (activeMode === 'cloudflare-d1') {
    const res = await fetch(`/api/students/${encodeURIComponent(existing.id)}`, {
      method: 'PUT',
      headers: buildHeaders(true),
      body: JSON.stringify(clean),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'تعذر حفظ تعديلات الطالب.'));
    }
    const data = (await res.json()) as { student: Student };
    return hydrateStudent(data.student);
  }

  const updated: Student = {
    ...existing,
    fullName: clean.fullName,
    studentNumber: clean.studentNumber,
    classroom: clean.classroom,
    grade: clean.grade,
    stage: clean.stage,
    religion: clean.religion,
    gender: clean.gender,
    notes: clean.notes,
    extraFields: clean.extraFields || {},
    updatedAt: new Date().toISOString(),
  };
  return idbPutStudent(updated);
}

export async function removeStudent(id: string): Promise<void> {
  if (activeMode === 'cloudflare-d1') {
    const res = await fetch(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildHeaders(false),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'تعذر حذف الطالب من السجل.'));
    }
    return;
  }

  await idbDeleteStudent(id);
}

export async function bulkImportStudents(inputs: StudentInput[]): Promise<Student[]> {
  if (inputs.length === 0) return [];

  const cleanedInputs: StudentInput[] = inputs.map((item) => sanitizeInput(item));

  if (activeMode === 'cloudflare-d1') {
    const res = await fetch('/api/students/bulk', {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify({ students: cleanedInputs }),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'تعذر استيراد البيانات إلى قاعدة البيانات.'));
    }
    const data = (await res.json()) as { students: Student[] };
    return (data.students || []).map(hydrateStudent);
  }

  const now = new Date().toISOString();
  const created: Student[] = cleanedInputs.map((item) => ({
    id: crypto.randomUUID(),
    fullName: item.fullName,
    studentNumber: item.studentNumber,
    classroom: item.classroom,
    grade: item.grade,
    stage: item.stage,
    religion: item.religion,
    gender: item.gender,
    notes: item.notes,
    extraFields: item.extraFields || {},
    createdAt: now,
    updatedAt: now,
  }));

  return idbPutManyStudents(created);
}
