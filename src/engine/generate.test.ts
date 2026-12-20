import { describe, it, expect } from 'vitest';
import { generateProgram, defaultProfile } from './generate';
import { EXERCISES } from './exercises';
import { ladder } from './progression';
import { buildSteps } from '../../js/session.js';
import type { Equipment, ProfileData, Program, Item } from './types';

const CATALOG: any = Object.fromEntries(Object.values(EXERCISES).map((e) => [e.id, { id: e.id, nombre: e.nombre, tempo_s: e.tempo_s }]));
const eq = (over: Partial<Equipment> = {}): Equipment => ({
  dumbbells: [4, 6, 8, 10, 12].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5], ...over,
});
const prof = (id: 'memo' | 'jahziel', over: Partial<ProfileData> = {}, e: Partial<Equipment> = {}): ProfileData => ({ ...defaultProfile(id), equipment: eq(e), onboardedAt: '2026-12-20', ...over });
const items = (p: Program) => p.weeks.flatMap((w) => Object.values(w.days).flatMap((d) => d.blocks.flatMap((b) => b.items)));
const dayItems = (p: Program, w: number, d: string) => p.weeks[w].days[d].blocks.flatMap((b) => b.items);
const START = '2026-12-21';

describe('estructura', () => {
  const p = generateProgram(prof('memo'), START);
  it('4 semanas, 7 días, la 4 es de descarga', () => {
    expect(p.weeks).toHaveLength(4);
    expect(p.weeks.map((w) => w.deload)).toEqual([false, false, false, true]);
    for (const w of p.weeks) expect(Object.keys(w.days)).toEqual(['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']);
  });
  it('MEMO: lunes pecho y brazos, jueves movilidad 20 min, domingo descanso total', () => {
    const d = p.weeks[0].days;
    expect(d.lun.focus).toBe('Pecho y brazos');
    expect(d.jue.kind).toBe('active-rest');
    expect(d.dom.kind).toBe('rest');
    expect(d.dom.blocks).toEqual([]);
    const mob = buildSteps(d.jue, CATALOG).steps.reduce((a: number, s: any) => a + (s.kind === 'work' ? s.targetMs : s.durationMs ?? 0), 0) / 60000;
    expect(mob).toBeGreaterThanOrEqual(15); expect(mob).toBeLessThanOrEqual(25);
  });
  it('JAHZIEL: lunes glúteos y abdomen', () => { expect(generateProgram(prof('jahziel'), START).weeks[0].days.lun.focus).toBe('Glúteos y abdomen'); });
  it('días de entrenamiento: calentamiento + 4–5 de fuerza + HIIT; 30–45 min (sin contar el sábado)', () => {
    for (const day of ['lun', 'mar', 'mie', 'vie']) {
      const d = p.weeks[0].days[day];
      expect(d.blocks.map((b) => b.key)).toEqual(['calentamiento', 'fuerza', 'hiit']);
      const n = d.blocks[1].items.length; expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(5);
      const min = buildSteps(d, CATALOG).steps.reduce((a: number, s: any) => a + (s.kind === 'work' ? s.targetMs : s.durationMs ?? 0), 0) / 60000;
      expect(min, day).toBeGreaterThanOrEqual(30); expect(min, day).toBeLessThanOrEqual(46);
    }
  });
  it('sin ejercicios repetidos dentro de un día', () => {
    for (const w of p.weeks) for (const d of Object.values(w.days)) { const ids = d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)); expect(new Set(ids).size, d.focus).toBe(ids.length); }
  });
});

describe('sin repetidos (también intermedio: flexiones en calentamiento y en fuerza)', () => {
  it('ningún ejercicio se repite en un día para ningún nivel ni perfil', () => {
    for (const id of ['memo', 'jahziel'] as const) for (const level of ['principiante', 'intermedio'] as const) {
      const p = generateProgram(prof(id, { level }), START);
      for (const w of p.weeks) for (const d of Object.values(w.days)) { const ids = d.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)); expect(new Set(ids).size, `${id} ${level} ${d.focus}`).toBe(ids.length); }
    }
  });
});

describe('equipamiento', () => {
  it('nunca propone un peso que no existe en equipment', () => {
    const l = [5, 9, 14];
    const p = generateProgram(prof('memo', {}, { dumbbells: l.map((kg) => ({ kg, pairs: 1, adjustable: false })) }), START);
    const kgs = items(p).map((i) => i.loadKg).filter((k): k is number => k != null);
    expect(kgs.length).toBeGreaterThan(0);
    for (const k of kgs) expect(l).toContain(k);
  });
  it('sin mancuernas: ningún ejercicio que las requiera y no hay carga', () => {
    const p = generateProgram(prof('memo', {}, { dumbbells: [] }), START);
    for (const i of items(p)) { expect(EXERCISES[i.exerciseId].equipo).not.toContain('mancuernas'); expect(i.loadKg).toBeUndefined(); }
    expect(dayItems(p, 0, 'lun').length).toBeGreaterThan(0);
  });
  it('sin banco ni silla: remo inclinado a dos manos en vez de remo con banco', () => {
    const p = generateProgram(prof('memo', {}, { bench: false, chair: false }), START);
    const ids = items(p).map((i) => i.exerciseId);
    expect(ids).not.toContain('remo-mancuerna'); expect(ids).not.toContain('press-hombro-sentado');
    expect(ids).toContain('remo-inclinado-dos-manos');
    const q = generateProgram(prof('memo'), START);
    expect(items(q).map((i) => i.exerciseId)).toContain('remo-mancuerna');
  });
  it('sin barra no hay remo con barra; sin colchoneta no hay ejercicios de suelo', () => {
    expect(items(generateProgram(prof('memo'), START)).map((i) => i.exerciseId)).not.toContain('remo-inclinado-barra');
    const p = generateProgram(prof('memo', {}, { mat: false }), START);
    for (const i of items(p)) expect(EXERCISES[i.exerciseId].equipo).not.toContain('colchoneta');
  });
  it('principiante no recibe ejercicios de nivel intermedio y usa flexiones de rodillas', () => {
    const p = generateProgram(prof('memo', { level: 'principiante' }), START);
    for (const i of items(p)) expect(EXERCISES[i.exerciseId].nivel).toBe('principiante');
    expect(items(p).map((i) => i.exerciseId)).toContain('flexiones-rodillas');
  });
});

describe('progresión por semana', () => {
  const p = generateProgram(prof('memo'), START);
  it('reps suben 10→12→14 con la misma carga; la semana 4 baja las series −40 % y conserva la carga', () => {
    const get = (w: number) => dayItems(p, w, 'lun').find((i) => i.exerciseId === 'press-banca-suelo')!;
    expect([0, 1, 2, 3].map((w) => get(w).reps)).toEqual([10, 12, 14, 14]);
    expect(new Set([0, 1, 2, 3].map((w) => get(w).loadKg)).size).toBe(1);
    expect(get(0).sets).toBeGreaterThanOrEqual(3);
    expect(get(3).sets).toBe(Math.max(1, Math.round(get(0).sets * 0.6)));
  });
  it('el énfasis suma una serie (MEMO: pecho, espalda y brazos)', () => {
    const memo = generateProgram(prof('memo'), START).weeks[0].days.lun.blocks[1].items;
    const none = generateProgram(prof('memo', { emphasis: {} }), START).weeks[0].days.lun.blocks[1].items;
    expect(memo.reduce((a, i) => a + i.sets, 0)).toBeGreaterThan(none.reduce((a, i) => a + i.sets, 0));
  });
  it('el programa es determinista', () => { expect(generateProgram(prof('memo'), START)).toEqual(generateProgram(prof('memo'), START)); });
});

describe('Review Focus', () => {
  it('equipo mínimo (nada) igual genera días de entrenamiento con calentamiento y HIIT', () => {
    const p = generateProgram(prof('jahziel', {}, { dumbbells: [], mat: false, bench: false, chair: false }), START);
    const d = p.weeks[0].days.lun;
    expect(d.blocks.length).toBeGreaterThanOrEqual(2);
    expect(d.blocks.flatMap((b) => b.items).length).toBeGreaterThan(0);
  });
  it('una sola mancuerna: todas las cargas son ese peso', () => {
    const p = generateProgram(prof('memo', {}, { dumbbells: [{ kg: 7, pairs: 1, adjustable: false }] }), START);
    for (const k of items(p).map((i) => i.loadKg).filter((k) => k != null)) expect(k).toBe(7);
  });
  it('ladder y la carga: items cargados llevan etiqueta "Mancuernas 2 × N kg"', () => {
    const p = generateProgram(prof('memo'), START);
    const it = dayItems(p, 0, 'lun').find((i) => i.loadKg != null) as Item;
    expect(it.load).toMatch(/^Mancuernas 2 × \d/);
    expect(ladder(eq())).toContain(it.loadKg);
  });
});

describe('correctivos de postura en el calentamiento', () => {
  const warm = (p: Program, w: number, d: string) => p.weeks[w].days[d].blocks.find((b) => b.key === 'calentamiento')!.items.map((i) => i.exerciseId);
  it('agrega los correctivos del perfil al calentamiento de los días de entrenamiento (4 semanas), al final', () => {
    const p = generateProgram(prof('memo', { correctives: ['gato-vaca', 'rotacion-toracica'] }), START);
    for (let w = 0; w < 4; w++) for (const d of ['lun', 'mar', 'mie', 'vie']) { const ids = warm(p, w, d); expect(ids.slice(-2)).toEqual(['gato-vaca', 'rotacion-toracica']); }
  });
  it('sin colchoneta se omiten los que la requieren; sin correctivos nada cambia; máximo 2', () => {
    const noMat = generateProgram(prof('memo', { correctives: ['gato-vaca'] }, { mat: false }), START);
    expect(warm(noMat, 0, 'lun')).not.toContain('gato-vaca');
    const none = generateProgram(prof('memo'), START);
    expect(warm(generateProgram(prof('memo', { correctives: [] }), START), 0, 'lun')).toEqual(warm(none, 0, 'lun'));
    expect(warm(generateProgram(prof('memo', { correctives: ['gato-vaca', 'rotacion-toracica', 'circulos-hombros'] }), START), 0, 'lun').length).toBe(warm(none, 0, 'lun').length + 2);
  });
  it('un id desconocido no rompe el plan', () => { expect(() => generateProgram(prof('memo', { correctives: ['no-existe'] }), START)).not.toThrow(); });
});
