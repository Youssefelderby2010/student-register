-- Migration: 0003_add_education_stage.sql
-- Safely adds education stage column to existing Cloudflare D1 students table
-- without losing any previously stored student records.

ALTER TABLE students ADD COLUMN stage TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_students_stage ON students(stage);
