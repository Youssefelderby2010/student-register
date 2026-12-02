import type {
  EducationStage,
  Env,
  GradeLevel,
  GradeLevelValue,
  StudentDTO,
  StudentGender,
  StudentInput,
  StudentReligion,
  StudentRow,
} from './types';

const MAX_NAME_LEN = 200;
const MAX_FIELD_LEN = 120;
const MAX_NOTES_LEN = 1000;
const MAX_EXTRA_KEYS = 25;
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const textEncoder = new TextEncoder();

export function normalizeArabicName(value: string): string {
  return value
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function normalizeReligion(value: unknown): StudentReligion {
  if (typeof value !== 'string') return '';
  const norm = normalizeArabicName(value);
  if (norm === 'مسلم' || norm === 'مسلمه' || norm === 'اسلام' || norm === 'muslim') {
    return 'مسلم';
  }
  if (
    norm === 'مسيحي' ||
    norm === 'مسيحيه' ||
    norm === 'مسيحى' ||
    norm === 'christian'
  ) {
    return 'مسيحي';
  }
  return '';
}

export function normalizeGender(value: unknown): StudentGender {
  if (typeof value !== 'string') return '';
  const norm = normalizeArabicName(value);
  if (
    norm === 'بنون' ||
    norm === 'بنين' ||
    norm === 'ذكر' ||
    norm === 'ذكور' ||
    norm === 'ولد' ||
    norm === 'طالب' ||
    norm === 'مذكر' ||
    norm === 'male' ||
    norm === 'm' ||
    norm === 'boy' ||
    norm === 'boys'
  ) {
    return 'بنون';
  }
  if (
    norm === 'بنات' ||
    norm === 'انثي' ||
    norm === 'انثى' ||
    norm === 'اناث' ||
    norm === 'بنت' ||
    norm === 'طالبه' ||
    norm === 'مؤنث' ||
    norm === 'female' ||
    norm === 'f' ||
    norm === 'girl' ||
    norm === 'girls'
  ) {
    return 'بنات';
  }
  return '';
}

const GRADE_TO_STAGE: Record<GradeLevelValue, Exclude<EducationStage, ''>> = {
  KG1: 'رياض الأطفال',
  KG2: 'رياض الأطفال',
  'الصف الأول الابتدائي': 'المرحلة الابتدائية',
  'الصف الثاني الابتدائي': 'المرحلة الابتدائية',
  'الصف الثالث الابتدائي': 'المرحلة الابتدائية',
  'الصف الرابع الابتدائي': 'المرحلة الابتدائية',
  'الصف الخامس الابتدائي': 'المرحلة الابتدائية',
  'الصف السادس الابتدائي': 'المرحلة الابتدائية',
  'الصف الأول الإعدادي': 'المرحلة الإعدادية',
  'الصف الثاني الإعدادي': 'المرحلة الإعدادية',
  'الصف الثالث الإعدادي': 'المرحلة الإعدادية',
};

export function deriveStageFromGrade(grade: GradeLevel): EducationStage {
  if (!grade) return '';
  return GRADE_TO_STAGE[grade] || '';
}

export function normalizeGrade(value: unknown): GradeLevel {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw) return '';
  const norm = normalizeArabicName(raw).replace(/[-_/]/g, ' ').replace(/\s+/g, ' ').trim();
  const compact = norm.replace(/\s+/g, '');

  if (
    compact === 'kg1' ||
    compact === 'k1' ||
    norm === 'كي جي 1' ||
    norm === 'كيجي 1' ||
    norm === 'كي جي اول' ||
    norm === 'رياض الاطفال 1' ||
    norm === 'المستوي الاول رياض الاطفال'
  ) {
    return 'KG1';
  }
  if (
    compact === 'kg2' ||
    compact === 'k2' ||
    norm === 'كي جي 2' ||
    norm === 'كيجي 2' ||
    norm === 'كي جي ثاني' ||
    norm === 'كي جي تاني' ||
    norm === 'رياض الاطفال 2' ||
    norm === 'المستوي الثاني رياض الاطفال'
  ) {
    return 'KG2';
  }

  const isPrep =
    norm.includes('اعدادي') ||
    norm.includes('اعداديه') ||
    norm.includes('متوسط') ||
    norm.includes('prep') ||
    norm.includes('middle');
  const isPrimary =
    norm.includes('ابتدائي') ||
    norm.includes('ابتدائيه') ||
    norm.includes('primary') ||
    norm.includes('prim') ||
    norm.includes('elementary');

  const isFirst =
    norm.includes('الاول') ||
    norm.includes('اول') ||
    norm.includes('اولي') ||
    /(^|\s|p|g)1($|\s)/.test(norm);
  const isSecond =
    norm.includes('الثاني') ||
    norm.includes('ثاني') ||
    norm.includes('ثانيه') ||
    norm.includes('تاني') ||
    norm.includes('تانيه') ||
    /(^|\s|p|g)2($|\s)/.test(norm);
  const isThird =
    norm.includes('الثالث') ||
    norm.includes('ثالث') ||
    norm.includes('ثالثه') ||
    norm.includes('تالت') ||
    norm.includes('تالته') ||
    /(^|\s|p|g)3($|\s)/.test(norm);
  const isFourth =
    norm.includes('الرابع') ||
    norm.includes('رابع') ||
    norm.includes('رابعه') ||
    /(^|\s|p|g)4($|\s)/.test(norm);
  const isFifth =
    norm.includes('الخامس') ||
    norm.includes('خامس') ||
    norm.includes('خامسه') ||
    /(^|\s|p|g)5($|\s)/.test(norm);
  const isSixth =
    norm.includes('السادس') ||
    norm.includes('سادس') ||
    norm.includes('سادسه') ||
    norm.includes('ساته') ||
    /(^|\s|p|g)6($|\s)/.test(norm);

  if (isPrep) {
    if (isFirst) return 'الصف الأول الإعدادي';
    if (isSecond) return 'الصف الثاني الإعدادي';
    if (isThird) return 'الصف الثالث الإعدادي';
  }

  if (isPrimary) {
    if (isFirst) return 'الصف الأول الابتدائي';
    if (isSecond) return 'الصف الثاني الابتدائي';
    if (isThird) return 'الصف الثالث الابتدائي';
    if (isFourth) return 'الصف الرابع الابتدائي';
    if (isFifth) return 'الصف الخامس الابتدائي';
    if (isSixth) return 'الصف السادس الابتدائي';
  }

  return '';
}

export function normalizeStage(value: unknown): EducationStage {
  if (typeof value !== 'string') return '';
  const grade = normalizeGrade(value);
  if (grade) {
    return deriveStageFromGrade(grade);
  }
  const norm = normalizeArabicName(value);
  if (
    norm === 'رياض الاطفال' ||
    norm === 'روضه' ||
    norm === 'الروضه' ||
    norm === 'تمهيدي' ||
    norm === 'حضانه' ||
    norm === 'كي جي' ||
    norm === 'kg' ||
    norm === 'kindergarten'
  ) {
    return 'رياض الأطفال';
  }
  if (
    norm === 'المرحله الابتدائيه' ||
    norm === 'مرحله ابتدائيه' ||
    norm === 'الابتدائيه' ||
    norm === 'ابتدائيه' ||
    norm === 'ابتدائي' ||
    norm === 'الابتدائي' ||
    norm === 'primary' ||
    norm === 'elementary'
  ) {
    return 'المرحلة الابتدائية';
  }
  if (
    norm === 'المرحله الاعداديه' ||
    norm === 'مرحله اعداديه' ||
    norm === 'الاعداديه' ||
    norm === 'اعداديه' ||
    norm === 'اعدادي' ||
    norm === 'الاعدادي' ||
    norm === 'متوسط' ||
    norm === 'المتوسطه' ||
    norm === 'preparatory' ||
    norm === 'middle'
  ) {
    return 'المرحلة الإعدادية';
  }
  return '';
}

export function mapRowToStudent(row: StudentRow): StudentDTO {
  let extraFields: Record<string, string> = {};
  try {
    const parsed = JSON.parse(row.extra_fields_json || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      extraFields = Object.fromEntries(
        Object.entries(parsed).map(([k, v]) => [String(k), String(v ?? '')])
      );
    }
  } catch {
    extraFields = {};
  }

  const grade = normalizeGrade(row.grade) || normalizeGrade(row.classroom);
  const stage = grade ? deriveStageFromGrade(grade) : normalizeStage(row.stage);

  return {
    id: row.id,
    fullName: row.full_name,
    studentNumber: row.student_number || '',
    classroom: row.classroom || '',
    grade,
    stage,
    religion: normalizeReligion(row.religion),
    gender: normalizeGender(row.gender),
    notes: row.notes || '',
    extraFields,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function validateStudentInput(raw: unknown): { ok: true; data: Required<StudentInput> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'صيغة البيانات غير صالحة.' };
  }

  const obj = raw as Record<string, unknown>;
  const fullName = typeof obj.fullName === 'string' ? obj.fullName.trim().replace(/\s+/g, ' ') : '';

  if (!fullName) {
    return { ok: false, error: 'اسم الطالب إلزامي.' };
  }
  if (fullName.length > MAX_NAME_LEN) {
    return { ok: false, error: 'اسم الطالب أطول من الحد المسموح.' };
  }

  const studentNumber = typeof obj.studentNumber === 'string' ? obj.studentNumber.trim().slice(0, MAX_FIELD_LEN) : '';
  const classroom = typeof obj.classroom === 'string' ? obj.classroom.trim().slice(0, MAX_FIELD_LEN) : '';
  const grade = normalizeGrade(obj.grade);
  const stage = grade ? deriveStageFromGrade(grade) : normalizeStage(obj.stage);
  const religion = normalizeReligion(obj.religion);
  const gender = normalizeGender(obj.gender);
  const notes = typeof obj.notes === 'string' ? obj.notes.trim().slice(0, MAX_NOTES_LEN) : '';

  const extraFields: Record<string, string> = {};
  if (obj.extraFields && typeof obj.extraFields === 'object' && !Array.isArray(obj.extraFields)) {
    const entries = Object.entries(obj.extraFields as Record<string, unknown>).slice(0, MAX_EXTRA_KEYS);
    for (const [k, v] of entries) {
      const cleanKey = String(k).trim().slice(0, 80);
      if (cleanKey) {
        extraFields[cleanKey] = String(v ?? '').trim().slice(0, 300);
      }
    }
  }

  return {
    ok: true,
    data: {
      fullName,
      studentNumber,
      classroom,
      grade,
      stage,
      religion,
      gender,
      notes,
      extraFields,
    },
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(value));
  return new Uint8Array(digest);
}

export async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i] ^ hashB[i];
  }
  return diff === 0;
}

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64));
  return bytesToBase64Url(new Uint8Array(sig));
}

export function isAuthEnabled(env: Env): boolean {
  return Boolean(env.ACCESS_PASSCODE && env.ACCESS_PASSCODE.trim().length > 0);
}

export async function createSessionToken(env: Env): Promise<{ token: string; expiresAt: string }> {
  const secret = (env.SESSION_SECRET || env.ACCESS_PASSCODE || '').trim();
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = JSON.stringify({ role: 'admin', exp });
  const payloadB64 = bytesToBase64Url(textEncoder.encode(payload));
  const signature = await signPayload(payloadB64, secret);
  return {
    token: `${payloadB64}.${signature}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export async function requireAuthIfEnabled(request: Request, env: Env): Promise<Response | null> {
  if (!isAuthEnabled(env)) {
    return null;
  }

  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
  if (!match) {
    return jsonResponse({ error: 'مطلوب تسجيل الدخول للوصول إلى السجل.' }, 401);
  }

  const [payloadB64, receivedSig] = match[1].split('.');
  const secret = (env.SESSION_SECRET || env.ACCESS_PASSCODE || '').trim();
  const expectedSig = await signPayload(payloadB64, secret);
  const validSig = await timingSafeStringEqual(receivedSig, expectedSig);
  if (!validSig) {
    return jsonResponse({ error: 'جلسة الدخول غير صالحة.' }, 401);
  }

  try {
    const padded = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(padded)) as { exp?: number };
    if (!decoded.exp || Date.now() > decoded.exp) {
      return jsonResponse({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجددًا.' }, 401);
    }
  } catch {
    return jsonResponse({ error: 'جلسة الدخول غير صالحة.' }, 401);
  }

  return null;
}
