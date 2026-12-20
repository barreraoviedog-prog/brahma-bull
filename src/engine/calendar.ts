/** Calendar maths on ISO dates (YYYY-MM-DD). The "today" of the app is the date in America/Santiago (SPEC §10.2). */
export const TZ = 'America/Santiago';
export type DayKey = 'lun' | 'mar' | 'mie' | 'jue' | 'vie' | 'sab' | 'dom';
export const DAYS: DayKey[] = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
export const PROGRAM_WEEKS = 4;

export function todayISO(now: Date = new Date(), tz = TZ): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

const toUTC = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUTC = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => fromUTC(toUTC(iso) + n * 86400000);
export const daysBetween = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / 86400000);

export function dayKey(iso: string): DayKey {
  const dow = new Date(toUTC(iso)).getUTCDay(); // 0 = domingo
  return DAYS[(dow + 6) % 7];
}
export const mondayOf = (iso: string) => addDays(iso, -DAYS.indexOf(dayKey(iso)));

/** Where `iso` falls in a program that starts (its week 1) on the Monday of `startISO`. Missed days never shift the plan. */
export function programPosition(startISO: string, iso: string): { week: number; day: DayKey; expired: boolean } {
  const n = Math.max(0, daysBetween(mondayOf(startISO), iso));
  const weekAbs = Math.floor(n / 7);
  return { week: weekAbs % PROGRAM_WEEKS, day: dayKey(iso), expired: weekAbs >= PROGRAM_WEEKS };
}
