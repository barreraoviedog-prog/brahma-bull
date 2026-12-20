import { describe, it, expect } from 'vitest';
import { pose, REDUCED_FRAME } from './cycle';

const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));

describe('pose (ciclo 1→2→3→2→1)', () => {
  it('fase 0 = cuadro 1, fase 0.25 = cuadro 2, fase 0.5 = cuadro 3, fase 0.75 = cuadro 2', () => {
    near(pose(0).weights, [1, 0, 0]);
    near(pose(0.25).weights, [0, 1, 0]);
    near(pose(0.5).weights, [0, 0, 1]);
    near(pose(0.75).weights, [0, 1, 0]);
  });
  it('los pesos siempre suman 1 y nunca son negativos', () => {
    for (let i = 0; i <= 200; i++) {
      const w = pose(i / 200).weights;
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      expect(Math.min(...w)).toBeGreaterThanOrEqual(0);
    }
  });
  it('es simétrico (ida y vuelta) y periódico', () => {
    near(pose(0.1).weights, pose(0.9).weights);
    near(pose(1.25).weights, pose(0.25).weights);
    near(pose(-0.75).weights, pose(0.25).weights);
  });
  it('suave: se detiene en los extremos (curva con aceleración, no lineal)', () => {
    // linealmente w1(0.05)=0.8; con easing queda mucho más cerca del cuadro 1
    expect(pose(0.05).weights[0]).toBeGreaterThan(0.9);
    expect(pose(0.45).weights[2]).toBeGreaterThan(0.9);
  });
  it('desplazamiento leve acompaña el avance (0 en cuadro 1, máximo en cuadro 3)', () => {
    expect(pose(0).y).toBe(0);
    expect(pose(0.5).y).toBeLessThan(0);
    expect(Math.abs(pose(0.5).y)).toBeLessThanOrEqual(12);
    expect(pose(0.5).scale).toBeGreaterThan(pose(0).scale);
    expect(pose(0.5).scale).toBeLessThanOrEqual(1.04);
  });
  it('capas apiladas: el cuadro 1 siempre opaco, sin transparencias intermedias', () => {
    near(pose(0).opacity, [1, 0, 0]);
    near(pose(0.25).opacity, [1, 1, 0]);
    near(pose(0.5).opacity, [1, 1, 1]);
    for (let i = 0; i <= 100; i++) expect(pose(i / 100).opacity[0]).toBe(1);
  });
  it('reducir movimiento muestra el cuadro 3', () => { expect(REDUCED_FRAME).toBe(2); });
  it('NaN o infinito no rompen', () => {
    near(pose(NaN).weights, [1, 0, 0]);
    near(pose(Infinity).weights, [1, 0, 0]);
  });
});

import { seqIndex } from './cycle';
describe('seqIndex (flipbook de N cuadros)', () => {
  it('ida y vuelta 0→N-1→0', () => {
    const n = 6; const seq = [0, 0.1, 0.25, 0.5, 0.75, 0.9].map((p) => seqIndex(p, n));
    expect(seq[0]).toBe(0); expect(seq[3]).toBe(n - 1); expect(Math.max(...seq)).toBe(n - 1);
    expect(seqIndex(0.25, n)).toBe(seqIndex(0.75, n));
  });
  it('N<2 → 0', () => { expect(seqIndex(0.5, 1)).toBe(0); });
});
