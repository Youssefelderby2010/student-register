-- Migration: 0002_add_religion_and_gender.sql
-- Safely adds religion and gender columns to existing Cloudflare D1 students table
-- without losing any previously stored student records.

ALTER TABLE students ADD COLUMN religion TEXT NOT NULL DEFAULT '';
ALTER TABLE students ADD COLUMN gender TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_students_religion ON students(religion);
CREATE INDEX IF NOT EXISTS idx_students_gender ON students(gender);
