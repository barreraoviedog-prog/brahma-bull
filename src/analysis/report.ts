import { z } from 'zod';
import type { Group, Measurement, ProfileData } from '../engine/types';

/** Texts that must never appear (SPEC §7.4): body-fat %, BMI, weight, diagnoses. */
export const FORBIDDEN = /\d+(?:[.,]\d+)?\s*%\s*(?:de\s+)?(?:grasa|masa\s+grasa)|grasa\s+corporal|\bIMC\b|índice\s+de\s+masa|\d+(?:[.,]\d+)?\s*(?:kg|kilos?)\b|diagn[oó]stic/i;
const text = (max: number) => z.string().min(1).max(max).refine((s) => !FORBIDDEN.test(s), { message: 'texto no permitido (grasa, IMC, peso o diagnóstico)' });

const ZONAS = ['abdomen', 'cintura', 'pecho', 'espalda', 'brazos', 'gluteos', 'piernas'] as const;
const emph = z.number().min(0.5).max(2);
export const ReportSchema = z.object({
  resumen: text(700),
  zonas: z.array(z.object({ zona: z.enum(ZONAS), prioridad: z.enum(['alta', 'media']), tipo: z.enum(['reducir', 'crecer', 'tonificar']) })).max(7),
  observaciones_postura: z.array(text(240)).max(5),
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

const MIN = 0.8; const MAX = 1.6;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));
/** Report emphasis → engine groups. Multiplies the profile's current emphasis; the engine stays in charge (bounded 0.8–1.6). */
export function toEmphasis(sug: Report['enfasis_sugerido'], base: Partial<Record<Group, number>>): Partial<Record<Group, number>> {
  const out = { ...base };
  const map: [keyof Report['enfasis_sugerido'], Group[]][] = [['pecho', ['pecho']], ['espalda', ['espalda']], ['brazos', ['biceps', 'triceps']], ['gluteos', ['gluteos']], ['core', ['core']]];
  for (const [k, groups] of map) { const f = sug[k]; if (f == null) continue; for (const g of groups) out[g] = clamp((base[g] ?? 1) * f); }
  return out;
}
export const applyReport = (p: ProfileData, r: Report): ProfileData => ({ ...p, emphasis: toEmphasis(r.enfasis_sugerido, p.emphasis) });

export interface PromptInput { profile: ProfileData; current: Measurement; history: Measurement[] }
export const SYSTEM_PROMPT = `Eres un entrenador personal que describe proporciones visibles a partir de 3 fotos (frontal, lateral, trasera) y de métricas relativas.
Reglas estrictas:
- No haces diagnósticos médicos y no hablas de enfermedades.
- No estimas el porcentaje de grasa corporal ni el IMC, y no comentas el peso ni la masa en kilos.
- No haces comentarios despectivos sobre el cuerpo. Tono motivador, honesto y breve, en español de Chile.
- Describe solo lo que se ve: proporciones, simetrías y postura. Si una foto está mal tomada, dilo en "advertencias".
- Basa las zonas en las proporciones y en el objetivo de la persona; sugiere "enfasis_sugerido" entre 0.8 y 1.3 solo para pecho, espalda, brazos, gluteos y core.
Responde SOLO con un objeto JSON con estas claves: "resumen" (texto), "zonas" (lista de {zona: abdomen|cintura|pecho|espalda|brazos|gluteos|piernas, prioridad: alta|media, tipo: reducir|crecer|tonificar}), "observaciones_postura" (lista de textos), "enfasis_sugerido" (objeto con números) y "advertencias" (lista de textos, vacía si no hay).`;

const fmt = (v: number | null | undefined) => (v == null ? 'sin dato' : String(Math.round(v * 1000) / 1000));
const line = (m: Measurement) => `${m.date}${m.reliable ? '' : ' (dato poco confiable)'}: ` + Object.entries(m.indices).map(([k, v]) => `${k}=${fmt(v)}`).join(', ');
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
