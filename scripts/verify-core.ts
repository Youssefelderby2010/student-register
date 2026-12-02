import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import type { GradeLevel, Student } from '../src/types/student';
import {
  matchesArabicSearch,
  sortStudentsAlphabetically,
} from '../src/utils/arabicSort';
import {
  buildImportPreview,
  buildStudentsWorkbook,
  detectDefaultColumnMapping,
  parseExcelBuffer,
  SCHOOL_SUMMARY_SHEET_NAME,
} from '../src/utils/excel';
import {
  computeStudentStatistics,
  normalizeGenderValue,
} from '../src/utils/statistics';
import {
  ALL_GRADE_LEVELS,
  buildGradeGroups,
  buildGradeNumberMap,
  computeSchoolSummaryReport,
  deriveStageFromGrade,
  normalizeGradeValue,
} from '../src/utils/grades';
import {
  mapRowToStudent,
  validateStudentInput,
} from '../functions/_lib/security';

function makeStudent(
  id: string,
  fullName: string,
  grade: GradeLevel = 'الصف الأول الابتدائي',
  gender: Student['gender'] = 'بنون',
  religion: Student['religion'] = 'مسلم',
  studentNumber = '',
  classroom = ''
): Student {
  return {
    id,
    fullName,
    studentNumber,
    classroom,
    grade,
    stage: deriveStageFromGrade(grade),
    religion,
    gender,
    notes: '',
    extraFields: {},
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

// 1. Verify exact 11 independent grade levels grouped under 3 stages
assert.equal(ALL_GRADE_LEVELS.length, 11);
assert.deepEqual([...ALL_GRADE_LEVELS], [
  'KG1',
  'KG2',
  'الصف الأول الابتدائي',
  'الصف الثاني الابتدائي',
  'الصف الثالث الابتدائي',
  'الصف الرابع الابتدائي',
  'الصف الخامس الابتدائي',
  'الصف السادس الابتدائي',
  'الصف الأول الإعدادي',
  'الصف الثاني الإعدادي',
  'الصف الثالث الإعدادي',
]);
assert.equal(deriveStageFromGrade('KG1'), 'رياض الأطفال');
assert.equal(deriveStageFromGrade('KG2'), 'رياض الأطفال');
assert.equal(deriveStageFromGrade('الصف الرابع الابتدائي'), 'المرحلة الابتدائية');
assert.equal(deriveStageFromGrade('الصف الثالث الإعدادي'), 'المرحلة الإعدادية');
assert.equal(normalizeGradeValue('kg 1'), 'KG1');
assert.equal(normalizeGradeValue('كي جي 2'), 'KG2');
assert.equal(normalizeGradeValue('أولى ابتدائي'), 'الصف الأول الابتدائي');
assert.equal(normalizeGradeValue('ثالثة إعدادي'), 'الصف الثالث الإعدادي');

// 2. Verify independent 1-based Arabic alphabetical numbering per grade (zero merging across grades)
let roster: Student[] = [
  makeStudent('kg1-1', 'ياسمين طارق', 'KG1', 'بنات', 'مسلم'),
  makeStudent('kg1-2', 'أحمد كريم', 'KG1', 'بنون', 'مسلم'),
  makeStudent('kg1-3', 'مريم مينا', 'KG1', 'بنات', 'مسيحي'),
  makeStudent('kg2-1', 'مينا يوسف', 'KG2', 'بنون', 'مسيحي'),
  makeStudent('kg2-2', 'أحمد كريم', 'KG2', 'بنون', 'مسلم'), // Same name in different grade is allowed!
  makeStudent('p1-1', 'محمود سعيد', 'الصف الأول الابتدائي', 'بنون', 'مسلم'),
  makeStudent('p1-2', 'آدم وائل', 'الصف الأول الابتدائي', 'بنون', 'مسلم'),
  makeStudent('p1-3', 'إبراهيم خالد', 'الصف الأول الابتدائي', 'بنون', 'مسلم'),
  makeStudent('prep3-1', 'يوسف سامي', 'الصف الثالث الإعدادي', 'بنون', 'مسلم'),
  makeStudent('prep3-2', 'سارة جرجس', 'الصف الثالث الإعدادي', 'بنات', 'مسيحي'),
];

const initialGroups = buildGradeGroups(roster);
assert.equal(initialGroups.length, 4);

// KG1: 1. أحمد كريم, 2. مريم مينا, 3. ياسمين طارق
assert.equal(initialGroups[0].grade, 'KG1');
assert.deepEqual(
  initialGroups[0].students.map((s) => `${s.gradeOrderNumber}. ${s.fullName}`),
  ['1. أحمد كريم', '2. مريم مينا', '3. ياسمين طارق']
);
// KG1 bottom statistics table
assert.deepEqual(initialGroups[0].statistics, {
  total: 3,
  boys: 1,
  girls: 2,
  muslims: 2,
  christians: 1,
  duplicateExcludedCount: 0,
});

// KG2 restarts strictly at 1 (never continues from 4!)
assert.equal(initialGroups[1].grade, 'KG2');
assert.deepEqual(
  initialGroups[1].students.map((s) => `${s.gradeOrderNumber}. ${s.fullName}`),
  ['1. أحمد كريم', '2. مينا يوسف']
);

// الصف الأول الابتدائي restarts strictly at 1
assert.equal(initialGroups[2].grade, 'الصف الأول الابتدائي');
assert.deepEqual(
  initialGroups[2].students.map((s) => `${s.gradeOrderNumber}. ${s.fullName}`),
  ['1. إبراهيم خالد', '2. آدم وائل', '3. محمود سعيد']
);

// الصف الثالث الإعدادي restarts strictly at 1
assert.equal(initialGroups[3].grade, 'الصف الثالث الإعدادي');
assert.deepEqual(
  initialGroups[3].students.map((s) => `${s.gradeOrderNumber}. ${s.fullName}`),
  ['1. سارة جرجس', '2. يوسف سامي']
);

// 3. Auto re-numbering on ADD, RENAME, DELETE, and GRADE TRANSFER
// 3a. ADD into KG1
roster = [
  ...roster,
  makeStudent('kg1-4', 'باسم هاني', 'KG1', 'بنون', 'مسلم'),
];
let numMap = buildGradeNumberMap(roster);
assert.equal(numMap.get('kg1-2'), 1); // أحمد
assert.equal(numMap.get('kg1-4'), 2); // باسم
assert.equal(numMap.get('kg1-3'), 3); // مريم
assert.equal(numMap.get('kg1-1'), 4); // ياسمين

// 3b. TRANSFER kg1-4 (باسم هاني) from KG1 to KG2 -> BOTH KG1 and KG2 re-number automatically from 1
roster = roster.map((s) =>
  s.id === 'kg1-4'
    ? { ...s, grade: 'KG2', stage: deriveStageFromGrade('KG2') }
    : s
);
numMap = buildGradeNumberMap(roster);
// KG1 back to 1..3
assert.equal(numMap.get('kg1-2'), 1); // أحمد
assert.equal(numMap.get('kg1-3'), 2); // مريم
assert.equal(numMap.get('kg1-1'), 3); // ياسمين
// KG2 now 1..3: أحمد(1), باسم(2), مينا(3)
assert.equal(numMap.get('kg2-2'), 1);
assert.equal(numMap.get('kg1-4'), 2);
assert.equal(numMap.get('kg2-1'), 3);

// 3c. DELETE kg2-2 (أحمد كريم in KG2) -> KG2 re-numbers to 1..2
roster = roster.filter((s) => s.id !== 'kg2-2');
numMap = buildGradeNumberMap(roster);
assert.equal(numMap.get('kg1-4'), 1); // باسم
assert.equal(numMap.get('kg2-1'), 2); // مينا

// 4. Backwards-compatible legacy gender ('ذكر'/'أنثى') -> canonical ('بنون'/'بنات') + School Summary Report
assert.equal(normalizeGenderValue('ذكر'), 'بنون');
assert.equal(normalizeGenderValue('أنثى'), 'بنات');
assert.equal(normalizeGenderValue('بنون'), 'بنون');
assert.equal(normalizeGenderValue('بنات'), 'بنات');

const schoolSummary = computeSchoolSummaryReport(roster);
assert.equal(schoolSummary.stages.length, 3);
assert.equal(schoolSummary.stages[0].stage, 'رياض الأطفال');
assert.equal(schoolSummary.stages[0].subtotal.total, 5); // KG1(3) + KG2(2)
assert.equal(schoolSummary.stages[1].subtotal.total, 3); // P1(3)
assert.equal(schoolSummary.stages[2].subtotal.total, 2); // Prep3(2)
assert.equal(schoolSummary.grandTotal.total, 10);
assert.equal(
  schoolSummary.grandTotal.boys + schoolSummary.grandTotal.girls,
  schoolSummary.grandTotal.total
);
assert.equal(
  schoolSummary.grandTotal.muslims + schoolSummary.grandTotal.christians,
  schoolSummary.grandTotal.total
);

// Duplicate exclusion inside same grade vs allowing identical names across different grades
const dupCheckStats = computeStudentStatistics([
  makeStudent('d1', 'علي حسن', 'KG1', 'بنون', 'مسلم'),
  makeStudent('d2', 'علي حسن', 'KG1', 'بنون', 'مسلم'), // same-grade duplicate -> excluded
  makeStudent('d3', 'علي حسن', 'KG2', 'بنون', 'مسلم'), // different grade -> counted!
]);
assert.equal(dupCheckStats.total, 2);
assert.equal(dupCheckStats.duplicateExcludedCount, 1);

// 5. Excel Multi-Sheet Export (separate sheet per grade + School Summary sheet) & Clean Re-Import
const workbook = buildStudentsWorkbook(roster);
assert.deepEqual(workbook.SheetNames, [
  'KG1',
  'KG2',
  'الصف الأول الابتدائي',
  'الصف الثالث الإعدادي',
  SCHOOL_SUMMARY_SHEET_NAME,
]);

const xlsxBytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
const reparsed = parseExcelBuffer(xlsxBytes, 'قوائم-الصفوة.xlsx');

// Re-importing KG1 sheet must return ONLY the 3 KG1 students (never footer stats rows!)
const kg1Sheet = reparsed.sheets.find((s) => s.name === 'KG1');
assert.ok(kg1Sheet, 'KG1 worksheet should exist');
assert.equal(kg1Sheet.rows.length, 3);
const mapping = detectDefaultColumnMapping(kg1Sheet.headers, kg1Sheet.name);
assert.equal(mapping.defaultGrade, 'KG1');
assert.equal(mapping.fullNameColumn, 'الاسم بالكامل');
assert.equal(mapping.gradeColumn, 'الصف الدراسي');
assert.equal(mapping.genderColumn, 'النوع');
assert.equal(mapping.religionColumn, 'الديانة');

const previewAgainstExisting = buildImportPreview(kg1Sheet, mapping, roster);
assert.equal(previewAgainstExisting.length, 3);
// All 3 already exist in KG1 -> detected as existing duplicates
assert.ok(previewAgainstExisting.every((r) => r.duplicateStatus === 'existing'));

// Importing KG1 sheet into an empty register -> all 3 are fresh with KG1 grade + بنون/بنات + مسلم/مسيحي preserved!
const previewFresh = buildImportPreview(kg1Sheet, mapping, []);
assert.equal(previewFresh.length, 3);
assert.ok(previewFresh.every((r) => r.duplicateStatus === 'none' && r.grade === 'KG1'));

// Search includes grade name
assert.equal(matchesArabicSearch(roster[0], 'KG1'), true);
const prep3Student = roster.find((s) => s.id === 'prep3-2');
assert.ok(prep3Student);
assert.equal(matchesArabicSearch(prep3Student, 'الثالث الاعدادي'), true);

// 6. Cloudflare D1 backend validation & legacy row hydration
const validRes = validateStudentInput({
  fullName: '  كريم   سعيد  ',
  grade: 'الصف الخامس الابتدائي',
  gender: 'ذكر', // legacy input normalized to بنون
  religion: 'مسلم',
});
assert.equal(validRes.ok, true);
if (validRes.ok) {
  assert.equal(validRes.data.fullName, 'كريم سعيد');
  assert.equal(validRes.data.grade, 'الصف الخامس الابتدائي');
  assert.equal(validRes.data.stage, 'المرحلة الابتدائية');
  assert.equal(validRes.data.gender, 'بنون');
  assert.equal(validRes.data.religion, 'مسلم');
}

const legacyHydrated = mapRowToStudent({
  id: 'legacy-1',
  full_name: 'ندى أشرف',
  normalized_name: 'ندي اشرف',
  student_number: '100',
  classroom: 'KG2',
  grade: '',
  stage: 'رياض الأطفال',
  religion: 'مسلم',
  gender: 'أنثى',
  notes: '',
  extra_fields_json: '{}',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
});
assert.equal(legacyHydrated.grade, 'KG2');
assert.equal(legacyHydrated.stage, 'رياض الأطفال');
assert.equal(legacyHydrated.gender, 'بنات');

// Verify sort helper still deterministic
const sortedNames = sortStudentsAlphabetically([
  makeStudent('s1', 'يوسف', 'KG1'),
  makeStudent('s2', 'أحمد', 'KG1'),
  makeStudent('s3', 'خالد', 'KG1'),
]).map((s) => s.fullName);
assert.deepEqual(sortedNames, ['أحمد', 'خالد', 'يوسف']);

console.log('ALL_VERIFY_CORE_TESTS_PASSED');
