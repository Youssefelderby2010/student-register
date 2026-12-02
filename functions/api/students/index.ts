import type { Env, StudentRow } from '../../_lib/types';
import {
  jsonResponse,
  mapRowToStudent,
  normalizeArabicName,
  requireAuthIfEnabled,
  validateStudentInput,
} from '../../_lib/security';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const authError = await requireAuthIfEnabled(request, env);
  if (authError) return authError;

  if (!env.DB) {
    return jsonResponse({ error: 'قاعدة بيانات Cloudflare D1 غير مربوطة.' }, 503);
  }

  try {
    const result = await env.DB.prepare(
      'SELECT id, full_name, normalized_name, student_number, classroom, grade, stage, religion, gender, notes, extra_fields_json, created_at, updated_at FROM students'
    ).all<StudentRow>();

    const students = (result.results || []).map(mapRowToStudent);
    return jsonResponse({ students });
  } catch {
    return jsonResponse({ error: 'تعذر قراءة سجل الطلاب من قاعدة البيانات.' }, 500);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const authError = await requireAuthIfEnabled(request, env);
  if (authError) return authError;

  if (!env.DB) {
    return jsonResponse({ error: 'قاعدة بيانات Cloudflare D1 غير مربوطة.' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'صيغة الطلب غير صالحة.' }, 400);
  }

  const validated = validateStudentInput(body);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const normalizedName = normalizeArabicName(validated.data.fullName);
  const extraJson = JSON.stringify(validated.data.extraFields);

  try {
    await env.DB.prepare(
      `INSERT INTO students (
        id, full_name, normalized_name, student_number, classroom, grade, stage, religion, gender, notes, extra_fields_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        validated.data.fullName,
        normalizedName,
        validated.data.studentNumber,
        validated.data.classroom,
        validated.data.grade,
        validated.data.stage,
        validated.data.religion,
        validated.data.gender,
        validated.data.notes,
        extraJson,
        now,
        now
      )
      .run();

    return jsonResponse(
      {
        student: {
          id,
          fullName: validated.data.fullName,
          studentNumber: validated.data.studentNumber,
          classroom: validated.data.classroom,
          grade: validated.data.grade,
          stage: validated.data.stage,
          religion: validated.data.religion,
          gender: validated.data.gender,
          notes: validated.data.notes,
          extraFields: validated.data.extraFields,
          createdAt: now,
          updatedAt: now,
        },
      },
      201
    );
  } catch {
    return jsonResponse({ error: 'حدث خطأ أثناء حفظ بيانات الطالب.' }, 500);
  }
};
