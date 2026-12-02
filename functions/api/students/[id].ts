import type { Env, StudentRow } from '../../_lib/types';
import {
  jsonResponse,
  mapRowToStudent,
  normalizeArabicName,
  requireAuthIfEnabled,
  validateStudentInput,
} from '../../_lib/security';

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  const authError = await requireAuthIfEnabled(request, env);
  if (authError) return authError;

  if (!env.DB) {
    return jsonResponse({ error: 'قاعدة بيانات Cloudflare D1 غير مربوطة.' }, 503);
  }

  const id = typeof params.id === 'string' ? params.id.trim() : '';
  if (!id || id.length > 100) {
    return jsonResponse({ error: 'معرف الطالب غير صالح.' }, 400);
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
  const normalizedName = normalizeArabicName(validated.data.fullName);
  const extraJson = JSON.stringify(validated.data.extraFields);

  try {
    const existing = await env.DB.prepare(
      'SELECT id, created_at FROM students WHERE id = ?'
    )
      .bind(id)
      .first<Pick<StudentRow, 'id' | 'created_at'>>();

    if (!existing) {
      return jsonResponse({ error: 'الطالب غير موجود في السجل.' }, 404);
    }

    await env.DB.prepare(
      `UPDATE students
       SET full_name = ?, normalized_name = ?, student_number = ?, classroom = ?, grade = ?, stage = ?, religion = ?, gender = ?, notes = ?, extra_fields_json = ?, updated_at = ?
       WHERE id = ?`
    )
      .bind(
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
        id
      )
      .run();

    const updated = await env.DB.prepare(
      'SELECT id, full_name, normalized_name, student_number, classroom, grade, stage, religion, gender, notes, extra_fields_json, created_at, updated_at FROM students WHERE id = ?'
    )
      .bind(id)
      .first<StudentRow>();

    if (!updated) {
      return jsonResponse({ error: 'تعذر استرجاع بيانات الطالب بعد التعديل.' }, 500);
    }

    return jsonResponse({ student: mapRowToStudent(updated) });
  } catch {
    return jsonResponse({ error: 'حدث خطأ أثناء تعديل بيانات الطالب.' }, 500);
  }
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  const authError = await requireAuthIfEnabled(request, env);
  if (authError) return authError;

  if (!env.DB) {
    return jsonResponse({ error: 'قاعدة بيانات Cloudflare D1 غير مربوطة.' }, 503);
  }

  const id = typeof params.id === 'string' ? params.id.trim() : '';
  if (!id || id.length > 100) {
    return jsonResponse({ error: 'معرف الطالب غير صالح.' }, 400);
  }

  try {
    const res = await env.DB.prepare('DELETE FROM students WHERE id = ?').bind(id).run();
    if (!res.meta || res.meta.changes === 0) {
      return jsonResponse({ error: 'الطالب غير موجود في السجل.' }, 404);
    }
    return jsonResponse({ ok: true, id });
  } catch {
    return jsonResponse({ error: 'حدث خطأ أثناء حذف الطالب.' }, 500);
  }
};
