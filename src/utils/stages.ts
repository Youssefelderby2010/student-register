import type {
  EducationStage,
  EducationStageValue,
  NumberedStudent,
  StageGroup,
  Student,
} from '../types/student';
import {
  normalizeArabicForMatch,
  sortStudentsAlphabetically,
} from './arabicSort';
import {
  deriveStageFromGrade,
  normalizeGradeValue,
  resolveStudentGrade,
} from './grades';

export const EDUCATION_STAGES: readonly EducationStageValue[] = [
  'رياض الأطفال',
  'المرحلة الابتدائية',
  'المرحلة الإعدادية',
];

export const UNSPECIFIED_STAGE_LABEL = 'غير محددة';

export function isEducationStageValue(value: string): value is EducationStageValue {
  return (EDUCATION_STAGES as readonly string[]).includes(value);
}

export function getStageLabel(stage: EducationStage): string {
  return stage || UNSPECIFIED_STAGE_LABEL;
}

/**
 * Normalizes Arabic/English education stage strings into one of the 3 official stages.
 */
export function normalizeStageValue(value: unknown): EducationStage {
  if (typeof value !== 'string') return '';
  const fromGrade = normalizeGradeValue(value);
  if (fromGrade) {
    return deriveStageFromGrade(fromGrade);
  }
  const norm = normalizeArabicForMatch(value);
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

export function resolveStudentStage(student: Student): EducationStage {
  const grade = resolveStudentGrade(student);
  if (grade) {
    return deriveStageFromGrade(grade);
  }

  const direct = normalizeStageValue(student.stage);
  if (direct) return direct;

  if (student.extraFields) {
    for (const [key, val] of Object.entries(student.extraFields)) {
      const normKey = normalizeArabicForMatch(key);
      if (
        normKey === 'المرحله الدراسيه' ||
        normKey === 'المرحله' ||
        normKey === 'مرحله' ||
        normKey === 'stage'
      ) {
        const parsed = normalizeStageValue(val);
        if (parsed) return parsed;
      }
    }
  }
  return '';
}

/**
 * Builds independent alphabetically sorted groups per education stage.
 */
export function buildStageGroups(students: readonly Student[]): StageGroup[] {
  const buckets = new Map<EducationStage, Student[]>();

  for (const stage of EDUCATION_STAGES) {
    buckets.set(stage, []);
  }
  buckets.set('', []);

  for (const student of students) {
    const resolvedStage = resolveStudentStage(student);
    const list = buckets.get(resolvedStage);
    if (list) {
      list.push({ ...student, stage: resolvedStage });
    }
  }

  const orderedStages: EducationStage[] = [...EDUCATION_STAGES, ''];
  const groups: StageGroup[] = [];

  for (const stage of orderedStages) {
    const rawList = buckets.get(stage) || [];
    if (rawList.length === 0) continue;

    const sorted = sortStudentsAlphabetically(rawList);
    const numbered: NumberedStudent[] = sorted.map((student, idx) => ({
      ...student,
      stage,
      gradeOrderNumber: idx + 1,
      stageOrderNumber: idx + 1,
    }));

    groups.push({
      stage,
      label: getStageLabel(stage),
      students: numbered,
    });
  }

  return groups;
}

/**
 * Computes a fast lookup map of studentId -> independent 1-based stage alphabetical number.
 */
export function buildStageNumberMap(students: readonly Student[]): Map<string, number> {
  const groups = buildStageGroups(students);
  const map = new Map<string, number>();
  for (const group of groups) {
    for (const student of group.students) {
      map.set(student.id, student.stageOrderNumber);
    }
  }
  return map;
}

/**
 * Returns total counts per stage (including unspecified legacy count if any).
 */
export function computeStageCounts(students: readonly Student[]): {
  byStage: Record<EducationStageValue, number>;
  unspecified: number;
  total: number;
} {
  const byStage: Record<EducationStageValue, number> = {
    'رياض الأطفال': 0,
    'المرحلة الابتدائية': 0,
    'المرحلة الإعدادية': 0,
  };
  let unspecified = 0;

  for (const student of students) {
    const stage = resolveStudentStage(student);
    if (stage === '') {
      unspecified++;
    } else {
      byStage[stage]++;
    }
  }

  return {
    byStage,
    unspecified,
    total: students.length,
  };
}
