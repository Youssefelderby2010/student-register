export type StudentReligion = '' | 'مسلم' | 'مسيحي';
export type StudentGender = '' | 'بنون' | 'بنات';
export type EducationStageValue =
  | 'رياض الأطفال'
  | 'المرحلة الابتدائية'
  | 'المرحلة الإعدادية';
export type EducationStage = '' | EducationStageValue;

export type GradeLevelValue =
  | 'KG1'
  | 'KG2'
  | 'الصف الأول الابتدائي'
  | 'الصف الثاني الابتدائي'
  | 'الصف الثالث الابتدائي'
  | 'الصف الرابع الابتدائي'
  | 'الصف الخامس الابتدائي'
  | 'الصف السادس الابتدائي'
  | 'الصف الأول الإعدادي'
  | 'الصف الثاني الإعدادي'
  | 'الصف الثالث الإعدادي';

export type GradeLevel = '' | GradeLevelValue;

export interface Student {
  id: string;
  fullName: string;
  studentNumber: string;
  classroom: string;
  grade: GradeLevel;
  stage: EducationStage;
  religion: StudentReligion;
  gender: StudentGender;
  notes: string;
  extraFields: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface NumberedStudent extends Student {
  /** Independent 1-based alphabetical serial number strictly within the student's grade */
  gradeOrderNumber: number;
  /** Alias kept for backward compatibility */
  stageOrderNumber: number;
}

export interface StudentStatistics {
  total: number;
  boys: number;
  girls: number;
  muslims: number;
  christians: number;
  duplicateExcludedCount: number;
}

export interface GradeGroup {
  grade: GradeLevel;
  stage: EducationStage;
  label: string;
  stageLabel: string;
  students: NumberedStudent[];
  statistics: StudentStatistics;
}

export interface StageGroup {
  stage: EducationStage;
  label: string;
  students: NumberedStudent[];
}

export interface StageReportRow {
  stage: EducationStageValue;
  grades: {
    grade: GradeLevelValue;
    statistics: StudentStatistics;
  }[];
  subtotal: StudentStatistics;
}

export interface SchoolSummaryReport {
  stages: StageReportRow[];
  unspecifiedGradeStats: StudentStatistics;
  grandTotal: StudentStatistics;
}

export interface StudentInput {
  fullName: string;
  studentNumber: string;
  classroom: string;
  grade: GradeLevel;
  stage: EducationStage;
  religion: StudentReligion;
  gender: StudentGender;
  notes: string;
  extraFields?: Record<string, string>;
}

export interface ParsedExcelSheet {
  name: string;
  headers: string[];
  rows: Record<string, string>[];
}

export interface ParsedExcelWorkbook {
  fileName: string;
  sheets: ParsedExcelSheet[];
}

export interface ColumnMapping {
  fullNameColumn: string;
  studentNumberColumn: string;
  classroomColumn: string;
  gradeColumn: string;
  stageColumn: string;
  religionColumn: string;
  genderColumn: string;
  notesColumn: string;
  defaultGrade: GradeLevel;
  defaultStage: EducationStage;
  preserveExtraColumns: boolean;
}

export type DuplicateStatus = 'none' | 'existing' | 'in-file';

export interface ImportPreviewRow {
  rowIndex: number;
  fullName: string;
  studentNumber: string;
  classroom: string;
  grade: GradeLevel;
  stage: EducationStage;
  religion: StudentReligion;
  gender: StudentGender;
  notes: string;
  extraFields: Record<string, string>;
  duplicateStatus: DuplicateStatus;
  duplicateReason: string;
  selected: boolean;
}

export type StorageBackendMode = 'cloudflare-d1' | 'local-indexeddb';

export type PrintScope =
  | 'current'
  | 'all'
  | 'school-summary'
  | EducationStageValue
  | GradeLevelValue;

export interface PrintOptions {
  reportTitle: string;
  subtitle: string;
  scope: PrintScope;
  includeNotes: boolean;
  includeSignatureLine: boolean;
  pageBreakBetweenGrades: boolean;
}
