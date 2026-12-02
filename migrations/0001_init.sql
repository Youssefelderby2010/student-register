-- Migration: 0001_init.sql
-- Cloudflare D1 (SQLite) schema for سجل الطلاب الأبجدي

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  student_number TEXT NOT NULL DEFAULT '',
  classroom TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  extra_fields_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_students_normalized_name ON students(normalized_name);
CREATE INDEX IF NOT EXISTS idx_students_classroom ON students(classroom);
CREATE INDEX IF NOT EXISTS idx_students_number ON students(student_number);
