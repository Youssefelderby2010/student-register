-- Non-destructive migration: add independent grade level (الصف الدراسي) column for 11 school grades
-- Existing rows are preserved safely with default empty string ('')

ALTER TABLE students ADD COLUMN grade TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_students_grade ON students(grade);
