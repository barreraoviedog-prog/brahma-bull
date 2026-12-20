import { buildPrompt, parseReport, type PromptInput, type Report } from './report-core';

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
