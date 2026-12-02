import type { Env } from '../../_lib/types';
import {
  createSessionToken,
  isAuthEnabled,
  jsonResponse,
  timingSafeStringEqual,
} from '../../_lib/security';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!isAuthEnabled(env)) {
    return jsonResponse({ ok: true, authRequired: false });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'تعذر قراءة بيانات الطلب.' }, 400);
  }

  const passcode =
    body && typeof body === 'object' && typeof (body as Record<string, unknown>).passcode === 'string'
      ? (body as Record<string, string>).passcode.trim()
      : '';

  if (!passcode) {
    return jsonResponse({ error: 'يرجى إدخال رمز الدخول.' }, 400);
  }

  const expected = (env.ACCESS_PASSCODE || '').trim();
  const isValid = await timingSafeStringEqual(passcode, expected);
  if (!isValid) {
    return jsonResponse({ error: 'رمز الدخول غير صحيح.' }, 401);
  }

  const session = await createSessionToken(env);
  return jsonResponse({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
  });
};
