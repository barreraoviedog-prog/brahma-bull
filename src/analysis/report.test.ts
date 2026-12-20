import { describe, it, expect } from 'vitest';
import { parseReport, buildPrompt, toEmphasis, applyReport, musculoEmphasis, FORBIDDEN, type Report } from './report';
import { EXERCISES } from '../engine/exercises';
import { defaultProfile } from '../engine/generate';
import type { Measurement } from '../engine/types';

const good: Report = {
  resumen: 'Tus hombros se ven más anchos que la cintura. Sigue con la rutina y cuida la postura.',
  zonas: [{ zona: 'espalda', nivel_relativo: 72, vista: 'trasera', prioridad: 'alta', tipo: 'crecer' }, { zona: 'abdomen', nivel_relativo: 48, vista: 'lateral', prioridad: 'media', tipo: 'reducir' }],
  postura: [{ hallazgo: 'hombros_desnivelados', severidad: 'leve', grados: 3 }, { hallazgo: 'cabeza_adelantada', severidad: 'moderada' }],
  musculo: [{ grupo: 'pecho', nivel: 'medio' }, { grupo: 'espalda', nivel: 'bajo' }],
  observaciones_postura: ['Hombros algo adelantados en la vista lateral.'],
  enfasis_sugerido: { pecho: 1.2, espalda: 1.2, brazos: 1.1, core: 1.1 }, advertencias: [],
};

describe('parseReport', () => {
  it('acepta JSON válido, también dentro de un bloque ```json', () => {
    expect(parseReport(JSON.stringify(good))).toEqual({ ok: true, report: good });
    expect(parseReport('Aquí va:\n```json\n' + JSON.stringify(good) + '\n```')).toEqual({ ok: true, report: good });
  });
  it('rechaza JSON roto, campos faltantes y zonas inventadas', () => {
    expect(parseReport('no es json').ok).toBe(false);
    expect(parseReport(JSON.stringify({ ...good, resumen: undefined })).ok).toBe(false);
    expect(parseReport(JSON.stringify({ ...good, zonas: [{ zona: 'cerebro', nivel_relativo: 50, vista: 'frontal' }] })).ok).toBe(false);
    expect(parseReport(JSON.stringify({ ...good, enfasis_sugerido: { pecho: 9 } })).ok).toBe(false);
  });
  it('rechaza % de grasa, IMC, kilos y diagnósticos en cualquier texto', () => {
    for (const bad of ['Tienes un 25% de grasa corporal.', 'Tu IMC es alto.', 'Pesas 82 kg.', 'Esto es un diagnóstico de sobrepeso.', 'Estimo 18 % de grasa']) {
      expect(parseReport(JSON.stringify({ ...good, resumen: bad })).ok, bad).toBe(false);
      expect(parseReport(JSON.stringify({ ...good, observaciones_postura: [bad] })).ok, bad).toBe(false);
    }
    expect(FORBIDDEN.test('Baja la cintura relativa un 3 %')).toBe(false);
  });
  it('nivel_relativo debe estar entre 0 y 100; hallazgos, vistas y niveles fuera del catálogo se rechazan', () => {
    const z = good.zonas[0];
    expect(parseReport(JSON.stringify({ ...good, zonas: [{ ...z, nivel_relativo: 101 }] })).ok).toBe(false);
    expect(parseReport(JSON.stringify({ ...good, zonas: [{ ...z, vista: 'arriba' }] })).ok).toBe(false);
    expect(parseReport(JSON.stringify({ ...good, postura: [{ hallazgo: 'escoliosis', severidad: 'leve' }] })).ok).toBe(false);
    expect(parseReport(JSON.stringify({ ...good, musculo: [{ grupo: 'pecho', nivel: 'enorme' }] })).ok).toBe(false);
  });
  it('postura, musculo y observaciones son opcionales (respuesta parcial → listas vacías)', () => {
    const { postura, musculo, observaciones_postura, ...rest } = good; void postura; void musculo; void observaciones_postura;
    const r = parseReport(JSON.stringify(rest)); expect(r.ok).toBe(true);
    if (r.ok) { expect(r.report.postura).toEqual([]); expect(r.report.musculo).toEqual([]); expect(r.report.observaciones_postura).toEqual([]); }
  });
  it('el prompt pide los campos nuevos y mantiene el descargo médico y la prohibición de % de grasa', () => {
    const sys = buildPrompt({ profile: defaultProfile('memo'), current: meas('2026-12-21', 1.5), history: [] }).system;
    for (const k of ['nivel_relativo', 'postura', 'musculo', 'No es un porcentaje de grasa', 'no un diagnóstico médico']) expect(sys).toContain(k);
  });
  it('listas largas se rechazan (acotadas)', () => { expect(parseReport(JSON.stringify({ ...good, zonas: Array(20).fill(good.zonas[0]) })).ok).toBe(false); });
});

describe('toEmphasis / applyReport', () => {
  it('traduce a grupos del motor: brazos → bíceps y tríceps; acota a 0,8–1,6', () => {
    const e = toEmphasis({ brazos: 1.3, core: 0.5 + 0.3, gluteos: 2 }, {});
    expect(e.biceps).toBeCloseTo(1.3, 6); expect(e.triceps).toBeCloseTo(1.3, 6); expect(e.core).toBeCloseTo(0.8, 6); expect(e.gluteos).toBeCloseTo(1.6, 6);
  });
  it('multiplica sobre el énfasis actual del perfil y no toca lo no sugerido', () => {
    const e = toEmphasis({ pecho: 1.2 }, { pecho: 1.5, espalda: 1.5 });
    expect(e.pecho).toBeCloseTo(1.6, 6); expect(e.espalda).toBe(1.5); expect(Object.keys(e).sort()).toEqual(['espalda', 'pecho']);
  });
  it('applyReport devuelve un perfil nuevo con el énfasis ajustado y el objetivo intacto', () => {
    const p = defaultProfile('memo'); const out = applyReport(p, good);
    expect(out.goal).toBe(p.goal); expect(out.emphasis.espalda).toBeGreaterThanOrEqual(p.emphasis.espalda ?? 1); expect(p.emphasis).toEqual(defaultProfile('memo').emphasis);
  });
});

describe('músculo bajo y postura → plan', () => {
  it('músculo "bajo" sube el énfasis semanal de ese grupo (×1,2, acotado); medio/bueno no lo tocan', () => {
    const e = musculoEmphasis([{ grupo: 'espalda', nivel: 'bajo' }, { grupo: 'brazos', nivel: 'bajo' }, { grupo: 'pecho', nivel: 'bueno' }, { grupo: 'core', nivel: 'medio' }], { espalda: 1.5, pecho: 1 });
    expect(e.espalda).toBeCloseTo(1.6, 6); expect(e.biceps).toBeCloseTo(1.2, 6); expect(e.triceps).toBeCloseTo(1.2, 6); expect(e.pecho).toBe(1); expect(e.core).toBeUndefined();
  });
  it('applyReport suma el énfasis por músculo bajo y deja 1–2 correctivos del catálogo, los más severos primero', () => {
    const p = defaultProfile('memo');
    const out = applyReport(p, { ...good, enfasis_sugerido: {}, musculo: [{ grupo: 'hombros', nivel: 'bajo' }],
      postura: [{ hallazgo: 'hombros_desnivelados', severidad: 'leve' }, { hallazgo: 'hiperlordosis_lumbar', severidad: 'marcada' }, { hallazgo: 'cabeza_adelantada', severidad: 'moderada' }] });
    expect(out.emphasis.hombros).toBeCloseTo((p.emphasis.hombros ?? 1) * 1.2, 6);
    expect(out.correctives).toEqual(['gato-vaca', 'rotacion-toracica']);
    expect(out.correctives!.every((id) => !!EXERCISES[id])).toBe(true);
  });
  it('sin hallazgos: correctivos vacíos (se limpian los anteriores)', () => {
    expect(applyReport({ ...defaultProfile('memo'), correctives: ['gato-vaca'] }, { ...good, postura: [] }).correctives).toEqual([]);
  });
});

const meas = (date: string, v: number): Measurement => ({ id: date, profile: 'memo', date, front: null, side: null, back: null, reliable: true, indices: { hombroCintura: v, cinturaRelativa: 0.3, perfilGluteo: null } });
describe('buildPrompt', () => {
  const p = { ...defaultProfile('memo'), heightCm: 172, limitations: 'rodilla izquierda' };
  const { system, user } = buildPrompt({ profile: p, current: meas('2026-12-21', 1.5), history: [meas('2026-12-07', 1.4)] });
  it('el sistema fija las reglas: sin diagnóstico, sin % de grasa, sin peso, sin burlas, solo JSON', () => {
    for (const w of ['diagnóstic', 'grasa', 'peso', 'JSON']) expect(system.toLowerCase()).toContain(w.toLowerCase());
  });
  it('el usuario incluye objetivo, métricas e historial; los datos faltantes van como "sin dato"', () => {
    expect(user).toContain(p.goal); expect(user).toContain('1.5'); expect(user).toContain('2026-12-07'); expect(user).toContain('sin dato'); expect(user).toContain('rodilla izquierda');
  });
  it('no filtra datos personales (correo, nombre)', () => { expect(user + system).not.toMatch(/@|barrera|guillermo/i); });
});
