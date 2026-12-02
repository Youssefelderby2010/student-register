import type { Env } from '../_lib/types';
import { isAuthEnabled, jsonResponse } from '../_lib/security';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  let d1Connected = false;

  if (env.DB) {
    try {
      await env.DB.prepare('SELECT 1 AS ok').first();
      d1Connected = true;
    } catch {
      d1Connected = false;
    }
  }

  return jsonResponse({
    ok: true,
    backend: 'cloudflare-d1',
    d1Connected,
    authRequired: isAuthEnabled(env),
  });
};
