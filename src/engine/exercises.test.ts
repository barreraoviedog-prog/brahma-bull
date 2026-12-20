import { describe, it, expect } from 'vitest';
import { ALL_EXERCISES, EXERCISES } from './exercises';

describe('catálogo', () => {
  it('ids únicos', () => { expect(new Set(ALL_EXERCISES.map((e) => e.id)).size).toBe(ALL_EXERCISES.length); });
  it('las variantes apuntan a ejercicios que existen', () => {
    for (const e of ALL_EXERCISES) for (const v of Object.values(e.variantes ?? {})) if (v) expect(EXERCISES[v], `${e.id} → ${v}`).toBeDefined();
  });
  it('un ejercicio que requiere banco tiene variante sinBanco; uno que no cabe en pareja tiene variante pareja', () => {
    for (const e of ALL_EXERCISES) {
      if (e.requiereBanco) expect(e.variantes?.sinBanco, e.id).toBeTruthy();
      if (!e.espacioPareja) expect(e.variantes?.pareja, e.id).toBeTruthy();
    }
  });
  it('la variante de pareja sí cabe en pareja y la sin banco no requiere banco', () => {
    for (const e of ALL_EXERCISES) {
      if (e.variantes?.pareja) expect(EXERCISES[e.variantes.pareja].espacioPareja, e.id).toBe(true);
      if (e.variantes?.sinBanco) expect(EXERCISES[e.variantes.sinBanco].requiereBanco, e.id).toBe(false);
    }
  });
  it('cubre todos los tipos y los ejercicios de las maquetas', () => {
    for (const t of ['calentamiento', 'fuerza', 'hiit', 'movilidad']) expect(ALL_EXERCISES.some((e) => e.tipo === t)).toBe(true);
    for (const id of ['press-banca-suelo', 'remo-mancuerna', 'curl-biceps', 'extension-triceps', 'puente-gluteo-mancuerna', 'sentadilla-sumo', 'zancada-atras', 'bicicleta-abdominal']) expect(EXERCISES[id]).toBeDefined();
  });
});
