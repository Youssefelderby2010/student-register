import type {
  Student,
  StudentGender,
  StudentReligion,
  StudentStatistics,
} from '../types/student';
import { normalizeArabicForMatch } from './arabicSort';
import { resolveStudentGrade } from './grades';

export function normalizeReligionValue(value: unknown): StudentReligion {
  if (typeof value !== 'string') return '';
  const norm = normalizeArabicForMatch(value);
  if (
    norm === 'مسلم' ||
    norm === 'مسلمه' ||
    norm === 'اسلام' ||
    norm === 'الاسلام' ||
    norm === 'muslim'
  ) {
    return 'مسلم';
  }
  if (
    norm === 'مسيحي' ||
    norm === 'مسيحيه' ||
    norm === 'مسيحى' ||
    norm === 'المسيحيه' ||
    norm === 'christian'
  ) {
    return 'مسيحي';
  }
  return '';
}

export function normalizeGenderValue(value: unknown): StudentGender {
  if (typeof value !== 'string') return '';
  const norm = normalizeArabicForMatch(value);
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

function inferLegacyExtraValue(
  extraFields: Record<string, string> | undefined,
  candidateKeys: string[]
): string {
  if (!extraFields) return '';
  for (const [key, val] of Object.entries(extraFields)) {
    const normKey = normalizeArabicForMatch(key);
    if (candidateKeys.includes(normKey) && val.trim()) {
      return val.trim();
    }
  }
  return '';
}

export function resolveStudentReligion(student: Student): StudentReligion {
  const direct = normalizeReligionValue(student.religion);
  if (direct) return direct;
  const legacy = inferLegacyExtraValue(student.extraFields, [
    'الديانه',
    'الديانة',
    'الدين',
    'ديانه',
    'religion',
  ]);
  return normalizeReligionValue(legacy);
}

export function resolveStudentGender(student: Student): StudentGender {
  const direct = normalizeGenderValue(student.gender);
  if (direct) return direct;
  const legacy = inferLegacyExtraValue(student.extraFields, [
    'النوع',
    'الجنس',
    'نوع الطالب',
    'بنين/بنات',
    'بنون/بنات',
    'gender',
    'sex',
  ]);
  return normalizeGenderValue(legacy);
}

/**
 * Computes live student statistics strictly from actual student records,
 * deduplicating by student ID and grade-scoped normalized identity so no student is counted twice
 * while allowing identical names across different grades.
 */
export function computeStudentStatistics(
  students: readonly Student[]
): StudentStatistics {
  const seenIds = new Set<string>();
  const seenIdentityKeys = new Set<string>();

  let total = 0;
  let boys = 0;
  let girls = 0;
  let muslims = 0;
  let christians = 0;
  let duplicateExcludedCount = 0;

  for (const student of students) {
    if (!student || !student.fullName?.trim()) continue;

    if (seenIds.has(student.id)) {
      duplicateExcludedCount++;
      continue;
    }
    seenIds.add(student.id);

    const resolvedGrade = resolveStudentGrade(student);
    const scopeKey = resolvedGrade || student.stage || '';
    const normalizedName = normalizeArabicForMatch(student.fullName);
    const normalizedNumber = normalizeArabicForMatch(student.studentNumber || '');
    const identityKey = `${scopeKey}::${normalizedName}::${normalizedNumber}`;

    if (seenIdentityKeys.has(identityKey)) {
      duplicateExcludedCount++;
      continue;
    }
    seenIdentityKeys.add(identityKey);

    total++;

    const gender = resolveStudentGender(student);
    if (gender === 'بنون') boys++;
    else if (gender === 'بنات') girls++;

    const religion = resolveStudentReligion(student);
    if (religion === 'مسلم') muslims++;
    else if (religion === 'مسيحي') christians++;
  }

  return {
    total,
    boys,
    girls,
    muslims,
    christians,
    duplicateExcludedCount,
  };
}
