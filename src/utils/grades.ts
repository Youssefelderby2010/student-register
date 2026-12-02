import type {
  EducationStage,
  EducationStageValue,
  GradeGroup,
  GradeLevel,
  GradeLevelValue,
  NumberedStudent,
  SchoolSummaryReport,
  StageReportRow,
  Student,
  StudentStatistics,
} from '../types/student';
import {
  normalizeArabicForMatch,
  sortStudentsAlphabetically,
} from './arabicSort';
import { computeStudentStatistics } from './statistics';

export interface GradeDefinition {
  grade: GradeLevelValue;
  stage: EducationStageValue;
  shortLabel: string;
}

export const GRADE_DEFINITIONS: readonly GradeDefinition[] = [
  { grade: 'KG1', stage: 'رياض الأطفال', shortLabel: 'KG1' },
  { grade: 'KG2', stage: 'رياض الأطفال', shortLabel: 'KG2' },
  { grade: 'الصف الأول الابتدائي', stage: 'المرحلة الابتدائية', shortLabel: 'أول ابتدائي' },
  { grade: 'الصف الثاني الابتدائي', stage: 'المرحلة الابتدائية', shortLabel: 'ثاني ابتدائي' },
  { grade: 'الصف الثالث الابتدائي', stage: 'المرحلة الابتدائية', shortLabel: 'ثالث ابتدائي' },
  { grade: 'الصف الرابع الابتدائي', stage: 'المرحلة الابتدائية', shortLabel: 'رابع ابتدائي' },
  { grade: 'الصف الخامس الابتدائي', stage: 'المرحلة الابتدائية', shortLabel: 'خامس ابتدائي' },
  { grade: 'الصف السادس الابتدائي', stage: 'المرحلة الابتدائية', shortLabel: 'سادس ابتدائي' },
  { grade: 'الصف الأول الإعدادي', stage: 'المرحلة الإعدادية', shortLabel: 'أول إعدادي' },
  { grade: 'الصف الثاني الإعدادي', stage: 'المرحلة الإعدادية', shortLabel: 'ثاني إعدادي' },
  { grade: 'الصف الثالث الإعدادي', stage: 'المرحلة الإعدادية', shortLabel: 'ثالث إعدادي' },
];

export const ALL_GRADE_LEVELS: readonly GradeLevelValue[] = GRADE_DEFINITIONS.map(
  (item) => item.grade
);

export const STAGE_GRADE_GROUPS: readonly {
  stage: EducationStageValue;
  grades: readonly GradeDefinition[];
}[] = [
  {
    stage: 'رياض الأطفال',
    grades: GRADE_DEFINITIONS.filter((g) => g.stage === 'رياض الأطفال'),
  },
  {
    stage: 'المرحلة الابتدائية',
    grades: GRADE_DEFINITIONS.filter((g) => g.stage === 'المرحلة الابتدائية'),
  },
  {
    stage: 'المرحلة الإعدادية',
    grades: GRADE_DEFINITIONS.filter((g) => g.stage === 'المرحلة الإعدادية'),
  },
];

export const UNSPECIFIED_GRADE_LABEL = 'صف غير محدد';

const GRADE_TO_STAGE_MAP: Record<GradeLevelValue, EducationStageValue> = Object.fromEntries(
  GRADE_DEFINITIONS.map((g) => [g.grade, g.stage])
) as Record<GradeLevelValue, EducationStageValue>;

export function isGradeLevelValue(value: string): value is GradeLevelValue {
  return value in GRADE_TO_STAGE_MAP;
}

export function deriveStageFromGrade(grade: GradeLevel): EducationStage {
  if (!grade) return '';
  return GRADE_TO_STAGE_MAP[grade] || '';
}

export function getGradeLabel(grade: GradeLevel): string {
  return grade || UNSPECIFIED_GRADE_LABEL;
}

export function normalizeGradeValue(value: unknown): GradeLevel {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw) return '';
  const norm = normalizeArabicForMatch(raw)
    .replace(/[-_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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

export function resolveStudentGrade(student: Student): GradeLevel {
  const direct = normalizeGradeValue(student.grade);
  if (direct) return direct;

  // Non-destructive inference for legacy records where grade might have been written in classroom or extraFields
  const fromClassroom = normalizeGradeValue(student.classroom);
  if (fromClassroom) return fromClassroom;

  if (student.extraFields) {
    for (const [key, val] of Object.entries(student.extraFields)) {
      const normKey = normalizeArabicForMatch(key);
      if (
        normKey === 'الصف الدراسي' ||
        normKey === 'الصف' ||
        normKey === 'السنه الدراسيه' ||
        normKey === 'grade' ||
        normKey === 'year'
      ) {
        const parsed = normalizeGradeValue(val);
        if (parsed) return parsed;
      }
    }
  }

  return '';
}

/**
 * Groups students into independent grade rosters (the 11 official grades + legacy unspecified if any).
 * Inside each grade:
 * - Students are sorted strictly alphabetically in Arabic.
 * - Numbering starts independently at 1 (1, 2, 3...) per grade with zero cross-grade merging.
 * - Per-grade statistics are calculated strictly from that grade's actual student records.
 */
export function buildGradeGroups(students: readonly Student[]): GradeGroup[] {
  const buckets = new Map<GradeLevel, Student[]>();

  for (const grade of ALL_GRADE_LEVELS) {
    buckets.set(grade, []);
  }
  buckets.set('', []);

  for (const student of students) {
    const resolvedGrade = resolveStudentGrade(student);
    const derivedStage = resolvedGrade ? deriveStageFromGrade(resolvedGrade) : student.stage;
    const list = buckets.get(resolvedGrade);
    if (list) {
      list.push({
        ...student,
        grade: resolvedGrade,
        stage: derivedStage,
      });
    }
  }

  const orderedGrades: GradeLevel[] = [...ALL_GRADE_LEVELS, ''];
  const groups: GradeGroup[] = [];

  for (const grade of orderedGrades) {
    const rawList = buckets.get(grade) || [];
    if (rawList.length === 0) continue;

    const sorted = sortStudentsAlphabetically(rawList);
    const stage: EducationStage = grade ? deriveStageFromGrade(grade) : '';
    const numbered: NumberedStudent[] = sorted.map((student, idx) => ({
      ...student,
      grade,
      stage: stage || student.stage,
      gradeOrderNumber: idx + 1,
      stageOrderNumber: idx + 1,
    }));

    groups.push({
      grade,
      stage,
      label: getGradeLabel(grade),
      stageLabel: stage || 'غير محددة',
      students: numbered,
      statistics: computeStudentStatistics(numbered),
    });
  }

  return groups;
}

/**
 * Fast lookup map: studentId -> independent 1-based alphabetical serial number inside its grade.
 */
export function buildGradeNumberMap(students: readonly Student[]): Map<string, number> {
  const groups = buildGradeGroups(students);
  const map = new Map<string, number>();
  for (const group of groups) {
    for (const student of group.students) {
      map.set(student.id, student.gradeOrderNumber);
    }
  }
  return map;
}

/**
 * Returns live student counts for every one of the 11 grades plus unspecified legacy count.
 */
export function computeGradeCounts(students: readonly Student[]): {
  byGrade: Record<GradeLevelValue, number>;
  unspecified: number;
  total: number;
} {
  const byGrade = Object.fromEntries(
    ALL_GRADE_LEVELS.map((g) => [g, 0])
  ) as Record<GradeLevelValue, number>;
  let unspecified = 0;

  for (const student of students) {
    const grade = resolveStudentGrade(student);
    if (grade === '') {
      unspecified++;
    } else {
      byGrade[grade]++;
    }
  }

  return {
    byGrade,
    unspecified,
    total: students.length,
  };
}

function sumStatistics(items: readonly StudentStatistics[]): StudentStatistics {
  return items.reduce<StudentStatistics>(
    (acc, cur) => ({
      total: acc.total + cur.total,
      boys: acc.boys + cur.boys,
      girls: acc.girls + cur.girls,
      muslims: acc.muslims + cur.muslims,
      christians: acc.christians + cur.christians,
      duplicateExcludedCount: acc.duplicateExcludedCount + cur.duplicateExcludedCount,
    }),
    {
      total: 0,
      boys: 0,
      girls: 0,
      muslims: 0,
      christians: 0,
      duplicateExcludedCount: 0,
    }
  );
}

/**
 * Computes the complete school-wide summary report covering all 11 grades,
 * 3 stage subtotals, any legacy unspecified-grade records, and the grand school total.
 */
export function computeSchoolSummaryReport(
  students: readonly Student[]
): SchoolSummaryReport {
  const gradeBuckets = new Map<GradeLevel, Student[]>();
  for (const grade of ALL_GRADE_LEVELS) {
    gradeBuckets.set(grade, []);
  }
  gradeBuckets.set('', []);

  for (const student of students) {
    const resolvedGrade = resolveStudentGrade(student);
    const list = gradeBuckets.get(resolvedGrade);
    if (list) {
      list.push(student);
    }
  }

  const stages: StageReportRow[] = STAGE_GRADE_GROUPS.map((stageGroup) => {
    const grades = stageGroup.grades.map((def) => ({
      grade: def.grade,
      statistics: computeStudentStatistics(gradeBuckets.get(def.grade) || []),
    }));
    const subtotal = sumStatistics(grades.map((g) => g.statistics));
    return {
      stage: stageGroup.stage,
      grades,
      subtotal,
    };
  });

  const unspecifiedGradeStats = computeStudentStatistics(gradeBuckets.get('') || []);
  const grandTotal = sumStatistics([
    ...stages.map((s) => s.subtotal),
    unspecifiedGradeStats,
  ]);

  return {
    stages,
    unspecifiedGradeStats,
    grandTotal,
  };
}
