import { z } from 'zod';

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
