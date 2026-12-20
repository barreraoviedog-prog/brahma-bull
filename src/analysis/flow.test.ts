import { describe, it, expect, vi } from 'vitest';
import { runAnalysisFlow, needsReplaceConfirm, fitSize } from './flow';
import { createLocalRepo } from '../store/repo';
import { defaultProfile, generateProgram } from '../engine/generate';
import type { Report } from './report';
import type { AnalyzeRequest } from './handler-core';
import type { Measurement } from '../engine/types';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] as [number, number] };
const profile = () => ({ ...defaultProfile('memo'), equipment: eq, onboardedAt: '2026-12-01' });
const m = (id: string, date: string): Measurement => ({ id, profile: 'memo', date, front: null, side: null, back: null, reliable: true, indices: { hombroCintura: 1.5 } });
const report: Report = { resumen: 'Buen avance.', zonas: [{ zona: 'espalda', nivel_relativo: 70, vista: 'trasera', prioridad: 'alta', tipo: 'crecer' }], postura: [], musculo: [], observaciones_postura: [], enfasis_sugerido: { espalda: 1.2 }, advertencias: [] };
const photos = async () => ({ front: '/9j/AA', side: '/9j/AA', back: '/9j/AA' });

function setup() { const repo = createLocalRepo(mem()); repo.saveProfile(profile()); repo.saveMeasurement(m('old', '2026-12-07')); repo.saveMeasurement(m('cur', '2026-12-21')); return repo; }

describe('runAnalysisFlow', () => {
  it('con IA: recorre las etapas en orden, guarda el informe y arma un plan con el énfasis sugerido', async () => {
    const repo = setup(); const stages: number[] = []; const ai = vi.fn(async (_r: AnalyzeRequest) => ({ ok: true as const, report }));
    const r = await runAnalysisFlow({ repo, profileId: 'memo', measurementId: 'cur', getPhotos: photos, ai, today: '2026-12-21', onStage: (i) => stages.push(i) });
    expect(stages).toEqual([0, 1, 2, 3, 4]); expect(r.report).toEqual(report); expect(r.aiError).toBeUndefined();
    expect(repo.getProfile('memo')!.emphasis.espalda).toBeGreaterThan(profile().emphasis.espalda ?? 1);
    expect(repo.getProgram('memo')!.startDate).toBe('2026-12-21'); expect(repo.getAnalysis('cur')!.report.resumen).toBe('Buen avance.');
    const req = ai.mock.calls[0][0]; expect(req.history.map((h) => h.date)).toEqual(['2026-12-07']); expect(req.current.date).toBe('2026-12-21');
  });
  it('si la IA falla: igual hay plan (énfasis por defecto), sin informe y con el motivo', async () => {
    const repo = setup(); const before = repo.getProfile('memo')!.emphasis;
    const r = await runAnalysisFlow({ repo, profileId: 'memo', measurementId: 'cur', getPhotos: photos, ai: async () => ({ ok: false as const, code: 'model_error', message: 'No se pudo generar el informe ahora.' }), today: '2026-12-21' });
    expect(r.report).toBeNull(); expect(r.aiError).toMatch(/informe/); expect(repo.getProfile('memo')!.emphasis).toEqual(before);
    expect(repo.getProgram('memo')).not.toBeNull(); expect(repo.getAnalysis('cur')).toBeNull();
  });
  it('si ai lanza una excepción (sin red) o no hay fotos en el dispositivo: no se rompe', async () => {
    const a = await runAnalysisFlow({ repo: setup(), profileId: 'memo', measurementId: 'cur', getPhotos: photos, ai: async () => { throw new Error('offline'); }, today: '2026-12-21' });
    expect(a.report).toBeNull(); expect(a.aiError).toMatch(/conexión/i);
    const ai = vi.fn(); const b = await runAnalysisFlow({ repo: setup(), profileId: 'memo', measurementId: 'cur', getPhotos: async () => null, ai, today: '2026-12-21' });
    expect(ai).not.toHaveBeenCalled(); expect(b.report).toBeNull(); expect(b.aiError).toMatch(/fotos/i); expect(b.plan).toBeTruthy();
  });
  it('replace=false conserva el programa vigente y no cambia el énfasis del perfil', async () => {
    const repo = setup(); const prog = generateProgram(profile(), '2026-12-14'); repo.saveProgram(prog);
    const r = await runAnalysisFlow({ repo, profileId: 'memo', measurementId: 'cur', getPhotos: photos, ai: async () => ({ ok: true as const, report }), today: '2026-12-21', replace: false });
    expect(repo.getProgram('memo')!.startDate).toBe('2026-12-14'); expect(r.report).toEqual(report); expect(repo.getProfile('memo')!.emphasis).toEqual(profile().emphasis);
  });
  it('medición inexistente ⇒ error claro', async () => { await expect(runAnalysisFlow({ repo: setup(), profileId: 'memo', measurementId: 'nope', getPhotos: photos, ai: vi.fn(), today: '2026-12-21' })).rejects.toThrow(/medición/i); });
});

describe('needsReplaceConfirm', () => {
  it('pregunta solo si el programa vigente lleva menos de 3 semanas', () => {
    const prog = generateProgram(profile(), '2026-12-14');
    expect(needsReplaceConfirm(null, '2026-12-21')).toBe(false);
    expect(needsReplaceConfirm(prog, '2026-12-21')).toBe(true);   // semana 2
    expect(needsReplaceConfirm(prog, '2027-01-04')).toBe(false);  // semana 4
    expect(needsReplaceConfirm(prog, '2027-02-01')).toBe(false);  // vencido
  });
});
describe('fitSize', () => {
  it('reduce al lado mayor sin agrandar y sin deformar', () => {
    expect(fitSize(3000, 4000, 1024)).toEqual({ w: 768, h: 1024 }); expect(fitSize(800, 600, 1024)).toEqual({ w: 800, h: 600 }); expect(fitSize(4000, 3000, 1024)).toEqual({ w: 1024, h: 768 });
  });
});
