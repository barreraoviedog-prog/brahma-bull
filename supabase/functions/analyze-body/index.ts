// Edge Function `analyze-body` (SPEC §7.4, §15). Secrets: ANTHROPIC_API_KEY (required), ANTHROPIC_MODEL (optional).
// Photos arrive in the request body, go to Anthropic and are discarded here. Only the JSON report is saved.
import { createClient } from '@supabase/supabase-js';
import { handleAnalyze, type AnalyzeRequest, type ModelCall } from '../_shared/handler-core.ts';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const MODEL = () => Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-5-5';

const callAnthropic: ModelCall = async ({ system, user, images }) => {
  const key = Deno.env.get('ANTHROPIC_API_KEY'); if (!key) throw new Error('missing key');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: MODEL(), max_tokens: 1200, system,
      messages: [{ role: 'user', content: [...images.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })), { type: 'text', text: user }] }],
    }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}`); // status only: never echo bodies or keys
  const out = await res.json();
  return (out.content ?? []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('');
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, code: 'bad_request', message: 'Método no permitido' }, 405);
  const auth = req.headers.get('Authorization'); if (!auth) return json({ ok: false, code: 'unauthorized', message: 'Inicia sesión' }, 401);
  if (Number(req.headers.get('content-length') ?? 0) > 8_000_000) return json({ ok: false, code: 'bad_request', message: 'Petición demasiado grande' }, 413);

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser(); if (!user) return json({ ok: false, code: 'unauthorized', message: 'Sesión inválida' }, 401);

  let body: { profile?: string; measurementId?: string; request?: AnalyzeRequest; ping?: boolean };
  try { body = await req.json(); } catch { return json({ ok: false, code: 'bad_request', message: 'JSON inválido' }, 400); }
  // Health check for the app's "Primeros pasos": reports only whether the secret exists, never its value.
  if (body.ping === true) return json({ ok: true, pong: true, hasKey: !!Deno.env.get('ANTHROPIC_API_KEY') });
  const result = await handleAnalyze(body.request as AnalyzeRequest, callAnthropic);
  if (!result.ok) return json(result, result.code === 'bad_request' ? 400 : 502);

  // Save the report (RLS applies: the caller's household only). A failed save does not lose the report for the user.
  let saved = false;
  if ((body.profile === 'memo' || body.profile === 'jahziel') && body.measurementId) {
    const p = await sb.from('profiles').select('id').eq('slug', body.profile).maybeSingle();
    if (p.data?.id) {
      const ins = await sb.from('analyses').upsert({ profile_id: p.data.id, measurement_client_id: body.measurementId, report: result.report, model: MODEL() }, { onConflict: 'profile_id,measurement_client_id' });
      saved = !ins.error;
    }
  }
  return json({ ok: true, report: result.report, saved });
});
