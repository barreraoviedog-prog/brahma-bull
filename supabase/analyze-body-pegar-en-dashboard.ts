// Edge Function analyze-body (archivo único para pegar en el editor del dashboard de Supabase). GENERADO por scripts/bundle-function.mjs
import { z } from 'npm:zod@4';
import { createClient } from 'npm:@supabase/supabase-js@2';

/** Texts that must never appear (SPEC §7.4): body-fat %, BMI, weight, diagnoses. */
export const FORBIDDEN = /\d+(?:[.,]\d+)?\s*%\s*(?:de\s+)?(?:grasa|masa\s+grasa)|grasa\s+corporal|\bIMC\b|índice\s+de\s+masa|\d+(?:[.,]\d+)?\s*(?:kg|kilos?)\b|diagn[oó]stic/i;
const text = (max: number) => z.string().min(1).max(max).refine((s) => !FORBIDDEN.test(s), { message: 'texto no permitido (grasa, IMC, peso o diagnóstico)' });

const ZONAS = ['abdomen', 'cintura', 'pecho', 'espalda', 'brazos', 'gluteos', 'piernas'] as const;
export const VISTAS = ['frontal', 'lateral', 'trasera'] as const;
export const HALLAZGOS = ['hombros_desnivelados', 'pelvis_desnivelada', 'cabeza_adelantada', 'hombros_redondeados', 'hiperlordosis_lumbar', 'rodillas_hacia_adentro'] as const;
export const GRUPOS_MUSCULO = ['pecho', 'espalda', 'hombros', 'brazos', 'core', 'gluteos', 'piernas'] as const;
const emph = z.number().min(0.5).max(2);
export const ReportSchema = z.object({
  resumen: text(700),
  // nivel_relativo: 0–100 estimate of how much that zone deserves work, relative to the person's own proportions. NOT a body-fat percentage.
  zonas: z.array(z.object({ zona: z.enum(ZONAS), nivel_relativo: z.number().int().min(0).max(100), vista: z.enum(VISTAS), prioridad: z.enum(['alta', 'media']).optional(), tipo: z.enum(['reducir', 'crecer', 'tonificar']).optional() })).max(7),
  postura: z.array(z.object({ hallazgo: z.enum(HALLAZGOS), severidad: z.enum(['leve', 'moderada', 'marcada']), grados: z.number().min(0).max(45).optional() })).max(6).default([]),
  musculo: z.array(z.object({ grupo: z.enum(GRUPOS_MUSCULO), nivel: z.enum(['bajo', 'medio', 'bueno']) })).max(7).default([]),
  observaciones_postura: z.array(text(240)).max(5).default([]),
  enfasis_sugerido: z.object({ pecho: emph, espalda: emph, brazos: emph, gluteos: emph, core: emph }).partial(),
  advertencias: z.array(text(240)).max(5),
});
export type Report = z.infer<typeof ReportSchema>;
export type ParseResult = { ok: true; report: Report } | { ok: false; error: string };

/** Finds the JSON object in the model's answer (it may come inside a code fence) and validates it. */
export function parseReport(raw: string): ParseResult {
  const a = raw.indexOf('{'); const b = raw.lastIndexOf('}');
  if (a < 0 || b <= a) return { ok: false, error: 'La respuesta no trae JSON' };
  let json: unknown;
  try { json = JSON.parse(raw.slice(a, b + 1)); } catch { return { ok: false, error: 'JSON inválido' }; }
  const r = ReportSchema.safeParse(json);
  return r.success ? { ok: true, report: r.data } : { ok: false, error: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
}

/** Structural subsets, so this file has no imports besides zod and can be copied verbatim into the Edge Function. */
export interface PromptProfile { goal: string; level: string; heightCm?: number; limitations?: string; equipment: { dumbbells: { kg: number }[]; bench: boolean } }
export interface PromptMeasurement { date: string; reliable: boolean; indices: Record<string, number | null> }
export interface PromptInput { profile: PromptProfile; current: PromptMeasurement; history: PromptMeasurement[] }
export const SYSTEM_PROMPT = `Eres un entrenador personal que describe proporciones visibles a partir de 3 fotos (frontal, lateral, trasera) y de métricas relativas.
Reglas estrictas:
- No haces diagnósticos médicos y no hablas de enfermedades.
- No estimas el porcentaje de grasa corporal ni el IMC, y no comentas el peso ni la masa en kilos.
- No haces comentarios despectivos sobre el cuerpo. Tono motivador, honesto y breve, en español de Chile.
- Describe solo lo que se ve: proporciones, simetrías y postura. Si una foto está mal tomada, dilo en "advertencias".
- Basa las zonas en las proporciones y en el objetivo de la persona; sugiere "enfasis_sugerido" entre 0.8 y 1.3 solo para pecho, espalda, brazos, gluteos y core.
- "nivel_relativo" (0 a 100) es una estimación visual de cuánto trabajo merece esa zona respecto a las proporciones de la propia persona. No es un porcentaje de grasa. Evita escribir porcentajes.
- Es una estimación visual con fines de entrenamiento, no un diagnóstico médico. Usa "aparente" cuando la postura no sea clara.
Responde SOLO con un objeto JSON con estas claves: "resumen" (texto breve), "zonas" (lista de {zona: abdomen|cintura|pecho|espalda|brazos|gluteos|piernas, nivel_relativo: entero 0-100, vista: frontal|lateral|trasera (la foto donde mejor se ve), prioridad: alta|media, tipo: reducir|crecer|tonificar}), "postura" (lista de {hallazgo: hombros_desnivelados|pelvis_desnivelada|cabeza_adelantada|hombros_redondeados|hiperlordosis_lumbar|rodillas_hacia_adentro, severidad: leve|moderada|marcada, grados: número opcional}; solo lo que se ve), "musculo" (lista de {grupo: pecho|espalda|hombros|brazos|core|gluteos|piernas, nivel: bajo|medio|bueno}), "observaciones_postura" (lista de textos, puede ir vacía), "enfasis_sugerido" (objeto con números) y "advertencias" (lista de textos, vacía si no hay).`;

const fmt = (v: number | null | undefined) => (v == null ? 'sin dato' : String(Math.round(v * 1000) / 1000));
const line = (m: PromptMeasurement) => `${m.date}${m.reliable ? '' : ' (dato poco confiable)'}: ` + Object.entries(m.indices).map(([k, v]) => `${k}=${fmt(v)}`).join(', ');
/** User message. Only goal, level, equipment and numbers: never name, email or ids. */
export function buildPrompt({ profile: p, current, history }: PromptInput): { system: string; user: string } {
  const eq = p.equipment;
  const user = [
    `Objetivo: ${p.goal}. Nivel: ${p.level}.${p.heightCm ? ` Estatura: ${p.heightCm} cm.` : ''}${p.limitations ? ` Limitaciones: ${p.limitations}.` : ''}`,
    `Equipamiento: mancuernas ${eq.dumbbells.map((d) => `${d.kg} kg`).join(', ') || 'sin dato'}; ${eq.bench ? 'banco' : 'sin banco'}.`,
    `Métricas de esta semana (relativas a la altura del cuerpo; "sin dato" = no medible):`, line(current),
    `Historial:`, history.length ? history.map(line).join('\n') : 'sin mediciones anteriores',
    `Las imágenes adjuntas son la vista frontal, lateral y trasera, en ese orden.`,
  ].join('\n');
  return { system: SYSTEM_PROMPT, user };
}


/** Self-contained (only imports report-core): copied verbatim into the Edge Function by scripts/sync-function.mjs. */
export interface AnalyzeRequest extends PromptInput { images: { front: string; side: string; back: string } }
export type ModelCall = (a: { system: string; user: string; images: string[] }) => Promise<string>;
export type AnalyzeResult =
  | { ok: true; report: Report }
  | { ok: false; code: 'bad_request' | 'invalid_report' | 'model_error'; message: string };

const MAX_B64 = 2_000_000; // ~1.5 MB per photo, after the phone shrinks it to ~1024 px
const JPEG_B64 = /^\/9j\/[A-Za-z0-9+/]*={0,2}$/;
const bad = (message: string): AnalyzeResult => ({ ok: false, code: 'bad_request', message });

function validate(r: AnalyzeRequest): string | null {
  if (!r || typeof r !== 'object' || !r.images || !r.profile || !r.current) return 'Petición incompleta';
  for (const v of ['front', 'side', 'back'] as const) {
    const s = r.images[v];
    if (typeof s !== 'string' || !s) return `Falta la foto ${v}`;
    if (s.length > MAX_B64) return `La foto ${v} es demasiado grande`;
    if (!JPEG_B64.test(s)) return `La foto ${v} debe ser JPEG`;
  }
  if (!Array.isArray(r.history) || r.history.length > 12) return 'Historial inválido';
  return null;
}

/** Validate → ask the model → validate its JSON (one retry with the error) → report. Never throws. */
export async function handleAnalyze(req: AnalyzeRequest, call: ModelCall): Promise<AnalyzeResult> {
  const problem = validate(req); if (problem) return bad(problem);
  const { system, user } = buildPrompt(req);
  const images = [req.images.front, req.images.side, req.images.back];
  let lastError = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    let raw: string;
    try {
      raw = await call({ system, user: attempt ? `${user}\n\nTu respuesta anterior no cumplió el formato (${lastError}). Responde solo con el JSON válido.` : user, images });
    } catch {
      return { ok: false, code: 'model_error', message: 'No se pudo generar el informe ahora.' };
    }
    const p = parseReport(raw);
    if (p.ok) return { ok: true, report: p.report };
    lastError = p.error;
  }
  return { ok: false, code: 'invalid_report', message: 'El informe no salió en el formato esperado.' };
}

// Edge Function `analyze-body` (SPEC §7.4, §15). Secrets: ANTHROPIC_API_KEY (required), ANTHROPIC_MODEL (optional).
// Photos arrive in the request body, go to Anthropic and are discarded here. Only the JSON report is saved.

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

