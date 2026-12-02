import type { Student } from '../types/student';

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;

/**
 * Standard Arabic alphabet ordering table to guarantee deterministic sorting
 * across all browsers, operating systems, and runtimes (including minimal ICU builds).
 */
const ARABIC_CHAR_ORDER: Record<string, number> = {
  'ا': 1,
  'ب': 2,
  'ت': 3,
  'ث': 4,
  'ج': 5,
  'ح': 6,
  'خ': 7,
  'د': 8,
  'ذ': 9,
  'ر': 10,
  'ز': 11,
  'س': 12,
  'ش': 13,
  'ص': 14,
  'ض': 15,
  'ط': 16,
  'ظ': 17,
  'ع': 18,
  'غ': 19,
  'ف': 20,
  'ق': 21,
  'ك': 22,
  'ل': 23,
  'م': 24,
  'ن': 25,
  'ه': 26,
  'ة': 26,
  'و': 27,
  'ؤ': 27,
  'ي': 28,
  'ى': 28,
  'ئ': 28,
  'ء': 0,
};

const fallbackCollator = new Intl.Collator('ar', {
  sensitivity: 'base',
  numeric: true,
  ignorePunctuation: true,
});

/**
 * Normalizes Arabic text for alphabetical ordering:
 * - Removes diacritics (tashkeel) and tatweel
 * - Collapses extra whitespace
 * - Unifies Alef variants (أ إ آ ٱ -> ا) and Alef Maqsura (ى -> ي)
 */
export function normalizeArabicForSort(value: string): string {
  return value
    .trim()
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

/**
 * Normalizes Arabic text for duplicate detection and instant search:
 * - Same as sort normalization plus unifying ة -> ه and lowercasing Latin characters
 */
export function normalizeArabicForMatch(value: string): string {
  return normalizeArabicForSort(value).replace(/ة/g, 'ه').toLowerCase();
}

/**
 * Compares two Arabic student names using explicit Arabic alphabetical order
 * (أ ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي),
 * with Intl.Collator('ar') fallback for non-Arabic characters and numerals.
 */
export function compareArabicNames(nameA: string, nameB: string): number {
  const normA = normalizeArabicForSort(nameA);
  const normB = normalizeArabicForSort(nameB);

  const minLen = Math.min(normA.length, normB.length);
  for (let i = 0; i < minLen; i++) {
    const chA = normA[i];
    const chB = normB[i];
    if (chA === chB) continue;

    // Spaces sort before letters so shorter first names come before longer compound ones
    if (chA === ' ') return -1;
    if (chB === ' ') return 1;

    const rankA = ARABIC_CHAR_ORDER[chA];
    const rankB = ARABIC_CHAR_ORDER[chB];

    if (rankA !== undefined && rankB !== undefined) {
      if (rankA !== rankB) return rankA - rankB;
      continue;
    }

    // Arabic letters always appear before Latin/other characters in an Arabic register
    if (rankA !== undefined && rankB === undefined) return -1;
    if (rankA === undefined && rankB !== undefined) return 1;

    const cmp = fallbackCollator.compare(chA, chB);
    if (cmp !== 0) return cmp;
  }

  if (normA.length !== normB.length) {
    return normA.length - normB.length;
  }

  return fallbackCollator.compare(nameA.trim(), nameB.trim());
}

/**
 * Returns a new array of students sorted strictly in Arabic alphabetical order,
 * independent of insertion order.
 */
export function sortStudentsAlphabetically(students: readonly Student[]): Student[] {
  return [...students].sort((a, b) => {
    const nameDiff = compareArabicNames(a.fullName, b.fullName);
    if (nameDiff !== 0) return nameDiff;

    const numDiff = fallbackCollator.compare(a.studentNumber || '', b.studentNumber || '');
    if (numDiff !== 0) return numDiff;

    return a.id.localeCompare(b.id);
  });
}

/**
 * Extracts the normalized Arabic initial letter of a student name (e.g. "أحمد" -> "ا").
 */
export function getArabicInitialLetter(name: string): string {
  const norm = normalizeArabicForSort(name);
  if (!norm) return '#';
  const first = norm[0];
  if (ARABIC_CHAR_ORDER[first] !== undefined) {
    if (first === 'ة') return 'ه';
    if (first === 'ى' || first === 'ئ') return 'ي';
    if (first === 'ؤ') return 'و';
    return first;
  }
  return '#';
}

/**
 * Instant search helper supporting normalized Arabic names, student numbers, classrooms, and notes.
 */
export function matchesArabicSearch(student: Student, query: string): boolean {
  const normalizedQuery = normalizeArabicForMatch(query);
  if (!normalizedQuery) return true;

  const haystack = [
    student.fullName,
    student.studentNumber,
    student.classroom,
    student.grade || '',
    student.stage || '',
    student.religion || '',
    student.gender || '',
    student.notes,
    ...Object.values(student.extraFields || {}),
  ]
    .map(normalizeArabicForMatch)
    .join(' ');

  return normalizedQuery
    .split(' ')
    .filter(Boolean)
    .every((token) => haystack.includes(token));
}

/**
 * Checks if a name duplicates an existing student (optionally scoped to the same grade).
 */
export function findDuplicateStudent(
  students: readonly Student[],
  candidateName: string,
  excludeId?: string,
  gradeScope?: string
): Student | undefined {
  const normalizedCandidate = normalizeArabicForMatch(candidateName);
  if (!normalizedCandidate) return undefined;

  return students.find((s) => {
    if (s.id === excludeId) return false;
    if (gradeScope !== undefined && (s.grade || '') !== gradeScope) return false;
    return normalizeArabicForMatch(s.fullName) === normalizedCandidate;
  });
}
