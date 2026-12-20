import type { DayPlan, Exercise, Group, PlanIssue } from './types';

export const MIN_STRENGTH_ITEMS = 3;
/** A day shorter than this share of the target duration is reported as shortened. */
export const SHORT_RATIO = 0.75;

const NAME: Record<Group, string> = { pecho: 'pecho', espalda: 'espalda', hombros: 'hombros', biceps: 'bíceps', triceps: 'tríceps', piernas: 'piernas', gluteos: 'glúteos', core: 'abdomen', cuerpo: 'cuerpo completo' };
export const groupName = (g: Group) => NAME[g];

/** The groups that define the day: the ones that appear most often in the template's slots. */
export function primaryGroups(slots: Group[]): Group[] {
  const n = new Map<Group, number>();
  for (const g of slots) n.set(g, (n.get(g) ?? 0) + 1);
  const max = Math.max(0, ...n.values());
  return [...n].filter(([, c]) => c === max).map(([g]) => g);
}

export interface ValidateInput {
  day: Pick<DayPlan, 'blocks'>;
  slots: Group[];
  /** Slot groups the selector could not fill. */
  missing: Group[];
  catalog: Record<string, Exercise>;
  /** Real estimated minutes (duration.ts). */
  minutes: number;
  targetMin: number;
  /** Exercises left out because of a declared limitation (ids). */
  limited?: string[];
}

/** Checks a training day. Rule: the main (strength) block must be compatible with the day's goal; never deliver otherwise. */
export function validateDay(v: ValidateInput): PlanIssue[] {
  const out: PlanIssue[] = [];
  const main = v.day.blocks.find((b) => b.key === 'fuerza')?.items ?? [];
  const target = new Set(v.slots);
  const primary = primaryGroups(v.slots);
  const ex = (id: string) => v.catalog[id];
  if (!main.length) {
    out.push({ code: 'EMPTY_MAIN', severity: 'error', message: 'No hay ejercicios de fuerza compatibles con tu equipamiento para este día.', groups: primary });
  } else {
    const on = main.filter((i) => ex(i.exerciseId)?.musculos.some((m) => target.has(m)));
    const coversPrimary = main.some((i) => ex(i.exerciseId)?.musculos.some((m) => primary.includes(m)));
    if (on.length < main.length) out.push({ code: 'OFF_TARGET', severity: 'error', message: 'El bloque principal incluye ejercicios que no corresponden al objetivo del día.' });
    if (!coversPrimary) out.push({ code: 'OFF_TARGET', severity: 'error', message: `El bloque principal no trabaja ${primary.map(groupName).join(' ni ')}, que es el objetivo del día.`, groups: primary });
    if (main.length < MIN_STRENGTH_ITEMS) out.push({ code: 'TOO_FEW', severity: 'warning', message: `Solo hay ${main.length} ejercicio${main.length === 1 ? '' : 's'} de fuerza compatible${main.length === 1 ? '' : 's'}.` });
  }
  if (v.missing.length) {
    const g = [...new Set(v.missing)];
    out.push({ code: 'MISSING_GROUP', severity: 'warning', message: `Faltan ejercicios compatibles con tu equipamiento para: ${g.map(groupName).join(', ')}.`, groups: g });
  }
  if (v.limited?.length) out.push({ code: 'LIMITATION', severity: 'warning', message: 'Se omitieron ejercicios por las molestias o limitaciones que declaraste.' });
  if (v.minutes < v.targetMin * SHORT_RATIO) out.push({ code: 'TOO_SHORT', severity: 'warning', message: `La sesión dura ${Math.round(v.minutes)} min (objetivo ${v.targetMin}).` });
  return out;
}

/** User-facing notes (Spanish) with alternatives, built from the issues. */
export function notesFor(issues: PlanIssue[], hints: { noDumbbells: boolean; noBench: boolean; minutes: number }): string[] {
  const n: string[] = [];
  for (const i of issues) {
    if (i.code === 'EMPTY_MAIN') n.push(i.message);
    else if (i.code === 'MISSING_GROUP') n.push(i.message);
    else if (i.code === 'TOO_SHORT') n.push(i.message);
    else if (i.code === 'LIMITATION') n.push(i.message);
  }
  if (issues.some((i) => i.code === 'MISSING_GROUP' || i.code === 'EMPTY_MAIN' || i.code === 'TOO_FEW')) {
    const alt: string[] = [];
    if (hints.noDumbbells) alt.push('agrega mancuernas en Ajustes › Equipamiento');
    if (hints.noBench) alt.push('indica si tienes una silla o banco firme');
    alt.push(`entrena la sesión corta de hoy (${Math.round(hints.minutes)} min)`);
    n.push(`Opciones: ${alt.join(', o ')}.`);
  }
  return n;
}
