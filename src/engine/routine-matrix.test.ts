import { describe, it, expect } from 'vitest';
import { defaultProfile, generateProgram, isCurrentProgram } from './generate';
import { EXERCISES } from './exercises';
import { planMinutes } from './duration';
import { limitedJoints } from './limits';
import { primaryGroups, validateDay } from './validate';
import { WEEK } from './generate';
import type { DayPlan, Equipment, ProfileData, SessionLog } from './types';

const tempo = (id: string) => EXERCISES[id].tempo_s;
const dumbbells = (...kg: number[]) => kg.map((k) => ({ kg: k, pairs: 1, adjustable: false }));
const EQUIPMENT: Record<string, Partial<Equipment>> = {
  nada: { dumbbells: [], mat: false, bench: false, chair: false },
  'solo colchoneta': { dumbbells: [], mat: true, bench: false, chair: false },
  'colchoneta + silla': { dumbbells: [], mat: true, bench: false, chair: true },
  'mancuerna 8 kg': { dumbbells: dumbbells(8), mat: true, bench: false, chair: false },
  'mancuernas 4–12 + banco': { dumbbells: dumbbells(4, 6, 8, 10, 12), mat: true, bench: true, chair: true },
  'barra + mancuernas': { dumbbells: dumbbells(10), barbell: { barKg: 10, plates: [{ kg: 5, count: 2 }] }, mat: true, bench: true, chair: true },
};
const prof = (id: 'memo' | 'jahziel', e: string, over: Partial<ProfileData> = {}): ProfileData => ({
  ...defaultProfile(id), onboardedAt: '2026-12-20', equipment: { dumbbells: [], barbell: null, mat: true, bench: false, chair: false, space: [3, 1.5], ...EQUIPMENT[e] }, ...over,
});
const START = '2026-12-21';
const training = (days: Record<string, DayPlan>) => Object.entries(days).filter(([, d]) => d.kind === 'training');

describe('matriz: perfil × equipamiento × nivel — invariantes del validador', () => {
  for (const id of ['memo', 'jahziel'] as const) for (const e of Object.keys(EQUIPMENT)) for (const level of ['principiante', 'intermedio'] as const) {
    it(`${id} · ${e} · ${level}`, () => {
      const p = generateProgram(prof(id, e, { level }), START);
      for (const w of p.weeks) for (const [key, d] of training(w.days)) {
        const slots = WEEK[id][key as 'lun'].slots!;
        expect(d.status, `${key} sin estado`).toBeDefined();
        const main = d.blocks.find((b) => b.key === 'fuerza')?.items ?? [];
        if (d.status === 'insuficiente') {
          expect(main, `${key}: insuficiente no entrega bloque principal`).toHaveLength(0);
          expect(d.notes?.length, `${key}: debe explicar`).toBeGreaterThan(0);
        } else {
          // bloque principal compatible con el objetivo del día
          const target = new Set(slots), primary = primaryGroups(slots);
          expect(main.length, key).toBeGreaterThan(0);
          for (const i of main) expect(EXERCISES[i.exerciseId].musculos.some((m) => target.has(m)), `${key}: ${i.exerciseId} fuera de objetivo`).toBe(true);
          expect(main.some((i) => EXERCISES[i.exerciseId].musculos.some((m) => primary.includes(m))), `${key}: no cubre ${primary}`).toBe(true);
        }
        if (d.status === 'reducida') expect(d.notes?.join(' ')).toMatch(/Faltan ejercicios|dura/);
        // sin repetidos, equipo real, duración consistente
        const ids = d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId));
        expect(new Set(ids).size).toBe(ids.length);
        expect(d.estMin).toBeCloseTo(planMinutes(d, tempo), 5);
        for (const i of d.blocks.flatMap((b) => b.items)) {
          const ex = EXERCISES[i.exerciseId];
          if (ex.equipo.includes('mancuernas')) expect(prof(id, e).equipment.dumbbells.length).toBeGreaterThan(0);
          if (ex.equipo.includes('colchoneta')) expect(prof(id, e).equipment.mat).toBe(true);
          if (ex.requiereBanco) expect(prof(id, e).equipment.bench || prof(id, e).equipment.chair).toBe(true);
        }
      }
    });
  }
});

describe('bug reportado: MEMO · lunes PECHO Y BRAZOS sin mancuernas', () => {
  const lun = (e: string) => generateProgram(prof('memo', e), START).weeks[0].days.lun;
  const strength = (d: DayPlan) => d.blocks.find((b) => b.key === 'fuerza')?.items.map((i) => i.exerciseId) ?? [];
  it('ya no entrega solo Superman: incluye flexiones (pecho) y avisa lo que falta', () => {
    const d = lun('solo colchoneta');
    expect(strength(d)).not.toEqual(['superman']);
    expect(strength(d)).toContain('flexiones');
    expect(d.status).toBe('reducida');
    expect(d.notes?.join(' ')).toMatch(/bíceps/);
    expect(d.notes?.join(' ')).toMatch(/mancuernas/);
  });
  it('con dos sillas suma los fondos de tríceps', () => { expect(strength(lun('colchoneta + silla'))).toEqual(expect.arrayContaining(['flexiones', 'fondos-banco'])); });
  it('sin silla ni banco, los fondos no aparecen', () => { expect(strength(lun('solo colchoneta'))).not.toContain('fondos-banco'); });
  it('con mancuernas de 8 kg: cinco ejercicios de fuerza y ≥ 40 min reales', () => {
    const d = lun('mancuerna 8 kg');
    expect(strength(d)).toHaveLength(5);
    expect(d.status).toBe('ok');
    expect(d.estMin!).toBeGreaterThanOrEqual(40);
    expect(d.notes).toBeUndefined();
  });
  it('la duración incluye series, descansos y transiciones (más que solo trabajo + descanso)', () => {
    const d = lun('mancuerna 8 kg');
    const base = planMinutes({ blocks: [] }, tempo);
    expect(base).toBe(0);
    const n = d.blocks.flatMap((b) => b.items).length;
    const withoutTransitions = planMinutes(d, tempo) - ((n - 1) * 10) / 60;
    expect(planMinutes(d, tempo)).toBeGreaterThan(withoutTransitions);
  });
  it('sin ningún ejercicio de fuerza posible, el día es "insuficiente" y no entrega bloque principal', () => {
    const p = prof('memo', 'nada', { excluded: ['flexiones', 'superman', 'fondos-banco'] });
    const d = generateProgram(p, START).weeks[0].days.lun;
    expect(d.status).toBe('insuficiente');
    expect(d.blocks.some((b) => b.key === 'fuerza')).toBe(false);
    expect(d.notes?.join(' ')).toMatch(/Opciones/);
    expect(d.blocks.flatMap((b) => b.items).length).toBeGreaterThan(0); // aun así se puede entrenar la versión corta
  });
});

describe('validador', () => {
  const cat = EXERCISES;
  it('rechaza un bloque principal que no trabaja el objetivo', () => {
    const day = { blocks: [{ key: 'fuerza' as const, label: 'FUERZA', items: [{ exerciseId: 'superman', sets: 3, reps: 10, restSec: 60 }] }] };
    const issues = validateDay({ day, slots: ['pecho', 'pecho', 'biceps'], missing: [], catalog: cat, minutes: 40, targetMin: 40 });
    expect(issues.some((i) => i.code === 'OFF_TARGET' && i.severity === 'error')).toBe(true);
  });
  it('marca bloque vacío y sesión corta', () => {
    const e = validateDay({ day: { blocks: [] }, slots: ['pecho'], missing: ['pecho'], catalog: cat, minutes: 5, targetMin: 40 });
    expect(e.map((i) => i.code)).toEqual(expect.arrayContaining(['EMPTY_MAIN', 'MISSING_GROUP', 'TOO_SHORT']));
  });
});

describe('preferencias, exclusiones, limitaciones e historial', () => {
  const ids = (p: ProfileData) => generateProgram(p, START).weeks[0].days.lun.blocks.flatMap((b) => b.items.map((i) => i.exerciseId));
  it('un ejercicio excluido nunca aparece (4 semanas)', () => {
    const p = generateProgram(prof('memo', 'mancuernas 4–12 + banco', { excluded: ['curl-biceps', 'press-banca-suelo'] }), START);
    for (const w of p.weeks) for (const d of Object.values(w.days)) for (const b of d.blocks) for (const i of b.items) expect(['curl-biceps', 'press-banca-suelo']).not.toContain(i.exerciseId);
  });
  it('limitación declarada: "rodilla" deja fuera sentadillas y zancadas; "hombro" fuera presses', () => {
    expect(limitedJoints('Me duele la rodilla izquierda')).toEqual(['rodilla']);
    const j = ids(prof('jahziel', 'mancuernas 4–12 + banco', { limitations: 'molestia de rodilla' }));
    for (const x of ['zancada-atras', 'sentadilla-salto', 'sentadilla-profunda', 'zancada-cruzada', 'zancada-lateral-alcance']) expect(j).not.toContain(x);
    const m = ids(prof('memo', 'mancuernas 4–12 + banco', { limitations: 'dolor de hombro' }));
    for (const x of ['press-banca-suelo', 'flexiones', 'press-hombro-sentado', 'elevaciones-laterales']) expect(m).not.toContain(x);
    expect(generateProgram(prof('memo', 'mancuernas 4–12 + banco', { limitations: 'dolor de hombro' }), START).weeks[0].days.lun.notes?.join(' ')).toMatch(/molestias|limitaciones/);
  });
  it('preferido: gana entre equivalentes (curl martillo antes que curl de bíceps)', () => {
    const base = prof('memo', 'mancuernas 4–12 + banco');
    expect(ids(base)).toContain('curl-biceps');
    const pref = ids({ ...base, preferred: ['curl-martillo'] });
    expect(pref).toContain('curl-martillo'); expect(pref).not.toContain('curl-biceps');
  });
  it('historial: entre equivalentes elige el que se hizo hace más tiempo', () => {
    const base = prof('memo', 'mancuernas 4–12 + banco');
    const log: SessionLog = { date: '2026-12-14', profile: 'memo', day: 'lun', week: 0, completed: true, mode: 'solo', sets: [{ exerciseId: 'curl-biceps', planned: 3, done: 3 }] };
    expect(ids(base)).toContain('curl-biceps');
    const w = generateProgram(base, START, { history: [log] }).weeks[0].days.lun.blocks.flatMap((b) => b.items.map((i) => i.exerciseId));
    expect(w).toContain('curl-martillo'); expect(w).not.toContain('curl-biceps');
  });
  it('es determinista con historial y reconoce programas antiguos', () => {
    const p = prof('memo', 'solo colchoneta');
    expect(generateProgram(p, START)).toEqual(generateProgram(p, START));
    const prog = generateProgram(p, START);
    expect(isCurrentProgram(prog)).toBe(true);
    const old = JSON.parse(JSON.stringify(prog)); for (const w of old.weeks) for (const d of Object.values<any>(w.days)) delete d.status;
    expect(isCurrentProgram(old)).toBe(false);
  });
});
