import { describe, it, expect } from 'vitest';
import { coupleDay } from './couple';
import { generateProgram, defaultProfile } from './generate';
import { EXERCISES } from './exercises';
import { DAYS } from './calendar';
import { buildPairs, buildPairSteps } from '../../js/pair.js';
import type { DayPlan, ProfileData } from './types';

const CATALOG: any = Object.fromEntries(Object.values(EXERCISES).map((e) => [e.id, { id: e.id, nombre: e.nombre, tempo_s: e.tempo_s }]));
const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 2, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] as [number, number] };
const P = (id: 'memo' | 'jahziel'): ProfileData => ({ ...defaultProfile(id), level: 'intermedio', equipment: eq, onboardedAt: 'x' });
const A = generateProgram(P('memo'), '2026-12-21'); const B = generateProgram(P('jahziel'), '2026-12-21');
const ids = (d: DayPlan) => d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId));

describe('calentamiento compartido por nivel', () => {
  it('mismos ejercicios para los dos; flexiones normales para intermedio y de rodillas para principiante', () => {
    const r = coupleDay(A.weeks[0].days.lun, B.weeks[0].days.lun, { memo: 'intermedio', jahziel: 'principiante' });
    const warmA = r.plans!.memo.blocks[0].items.map((i) => i.exerciseId); const warmB = r.plans!.jahziel.blocks[0].items.map((i) => i.exerciseId);
    expect(warmA).toEqual(warmB);
    const pairs = buildPairs(r.plans!.memo, r.plans!.jahziel, CATALOG);
    const fl = pairs.find((p: any) => p.block === 'calentamiento' && p.a.exerciseId.startsWith('flexiones'));
    expect([fl!.a.exerciseId, fl!.b.exerciseId]).toEqual(['flexiones', 'flexiones-rodillas']);
  });
  it('si los dos son del mismo nivel no hay variante por carril', () => {
    const r = coupleDay(A.weeks[0].days.lun, B.weeks[0].days.lun, { memo: 'intermedio', jahziel: 'intermedio' });
    for (const i of r.plans!.memo.blocks[0].items) expect(i.perLane).toBeUndefined();
  });
});

describe('coupleDay', () => {
  it('un perfil en descanso total ⇒ no hay sesión de pareja y dice quién descansa', () => {
    const r = coupleDay(A.weeks[0].days.dom, B.weeks[0].days.lun);
    expect(r.ok).toBe(false); expect(r.resting).toEqual(['memo']);
    expect(coupleDay(A.weeks[0].days.lun, B.weeks[0].days.dom).resting).toEqual(['jahziel']);
    expect(coupleDay(A.weeks[0].days.dom, B.weeks[0].days.dom).resting).toEqual(['memo', 'jahziel']);
  });
  it('movilidad de un lado también impide emparejar fuerza (cada uno en su día)', () => {
    const r = coupleDay(A.weeks[0].days.jue, B.weeks[0].days.lun);
    expect(r.ok).toBe(false); expect(r.resting).toEqual(['memo']);
  });
  it('filtro de espacio: nada que no quepa en 1,5 × 1,5 m; se reemplaza por la variante de pareja y se avisa', () => {
    const r = coupleDay(A.weeks[0].days.sab, B.weeks[0].days.mie);
    expect(r.ok).toBe(true);
    for (const d of [r.plans!.memo, r.plans!.jahziel]) for (const id of ids(d)) expect(EXERCISES[id].espacioPareja, id).toBe(true);
  });
  it('zancadas (no caben) se cambian por sentadilla sumo con nota', () => {
    const day: DayPlan = { key: 'x', focus: 'x', kind: 'training', blocks: [{ key: 'fuerza', label: 'FUERZA', items: [{ exerciseId: 'zancada-atras', sets: 3, reps: 10, restSec: 60, loadKg: 6, load: 'Mancuernas 2 × 6 kg' }] }] };
    const r = coupleDay(A.weeks[0].days.lun, day);
    expect(ids(r.plans!.jahziel)).toEqual(['sentadilla-sumo']);
    expect(r.plans!.jahziel.blocks[0].items[0].loadKg).toBe(6);
    expect(r.notes.join(' ')).toMatch(/Zancadas/);
  });
  it('si la variante ya está en el día, se quita el duplicado en vez de repetirla', () => {
    const it = (id: string) => ({ exerciseId: id, sets: 3, reps: 10, restSec: 60 });
    const day: DayPlan = { key: 'x', focus: 'x', kind: 'training', blocks: [{ key: 'fuerza', label: 'FUERZA', items: [it('sentadilla-sumo'), it('zancada-atras')] }] };
    const r = coupleDay(A.weeks[0].days.lun, day);
    expect(ids(r.plans!.jahziel)).toEqual(['sentadilla-sumo']);
  });
  it('los programas no se mezclan: cada perfil conserva su foco y sus ejercicios de fuerza', () => {
    const r = coupleDay(A.weeks[0].days.lun, B.weeks[0].days.lun);
    expect(r.plans!.memo.focus).toBe('Pecho y brazos'); expect(r.plans!.jahziel.focus).toBe('Glúteos y abdomen');
    expect(ids(r.plans!.memo)).toContain('press-banca-suelo');
  });
  it('la sesión de pareja se arma sin errores para todos los días de entrenamiento de las 4 semanas', () => {
    for (let w = 0; w < 4; w++) for (const d of DAYS) {
      const r = coupleDay(A.weeks[w].days[d], B.weeks[w].days[d]);
      if (!r.ok) continue;
      const pairs = buildPairs(r.plans!.memo, r.plans!.jahziel, CATALOG);
      expect(buildPairSteps(pairs, CATALOG).length, `${w}${d}`).toBeGreaterThan(2);
    }
  });
});
