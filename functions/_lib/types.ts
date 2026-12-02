export interface Env {
  DB?: D1Database;
  ACCESS_PASSCODE?: string;
  SESSION_SECRET?: string;
}

export type StudentReligion = '' | 'مسلم' | 'مسيحي';
export type StudentGender = '' | 'بنون' | 'بنات';
export type EducationStage = '' | 'رياض الأطفال' | 'المرحلة الابتدائية' | 'المرحلة الإعدادية';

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

export interface StudentRow {
  id: string;
  full_name: string;
  normalized_name: string;
  student_number: string;
  classroom: string;
  grade?: string;
  stage?: string;
  religion?: string;
  gender?: string;
  notes: string;
  extra_fields_json: string;
  created_at: string;
  updated_at: string;
}

export interface StudentDTO {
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

export interface StudentInput {
  fullName: string;
  studentNumber?: string;
  classroom?: string;
  grade?: GradeLevel;
  stage?: EducationStage;
  religion?: StudentReligion;
  gender?: StudentGender;
  notes?: string;
  extraFields?: Record<string, string>;
}
