import type { Env, StudentDTO } from '../../_lib/types';
import {
  jsonResponse,
  normalizeArabicName,
  requireAuthIfEnabled,
  validateStudentInput,
} from '../../_lib/security';

const MAX_BULK_ITEMS = 2000;
const D1_BATCH_CHUNK = 100;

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

  const rawItems =
    body && typeof body === 'object' && Array.isArray((body as Record<string, unknown>).students)
      ? (body as { students: unknown[] }).students
      : null;

  if (!rawItems || rawItems.length === 0) {
    return jsonResponse({ error: 'لا توجد بيانات طلاب للاستيراد.' }, 400);
  }

  if (rawItems.length > MAX_BULK_ITEMS) {
    return jsonResponse({ error: `الحد الأقصى للاستيراد في الدفعة الواحدة هو ${MAX_BULK_ITEMS} طالب.` }, 400);
  }

  const now = new Date().toISOString();
  const inserted: StudentDTO[] = [];
  const statements: D1PreparedStatement[] = [];

  for (const item of rawItems) {
    const validated = validateStudentInput(item);
    if (!validated.ok) {
      continue;
    }

    const id = crypto.randomUUID();
    const normalizedName = normalizeArabicName(validated.data.fullName);
    const extraJson = JSON.stringify(validated.data.extraFields);

    statements.push(
      env.DB.prepare(
        `INSERT INTO students (
          id, full_name, normalized_name, student_number, classroom, grade, stage, religion, gender, notes, extra_fields_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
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
    );

    inserted.push({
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
    });
  }

  if (statements.length === 0) {
    return jsonResponse({ error: 'لم يتم العثور على أسماء صالحة للاستيراد.' }, 400);
  }

  try {
    for (let i = 0; i < statements.length; i += D1_BATCH_CHUNK) {
      await env.DB.batch(statements.slice(i, i + D1_BATCH_CHUNK));
    }

    return jsonResponse({ students: inserted, count: inserted.length }, 201);
  } catch {
    return jsonResponse({ error: 'حدث خطأ أثناء حفظ البيانات المستوردة.' }, 500);
  }
};
