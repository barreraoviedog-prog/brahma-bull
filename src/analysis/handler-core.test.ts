import { describe, it, expect, vi } from 'vitest';
import { handleAnalyze, type AnalyzeRequest } from './handler-core';

const img = '/9j/' + 'A'.repeat(100); // looks like a JPEG in base64
const req = (): AnalyzeRequest => ({
  profile: { goal: 'Perder grasa', level: 'intermedio', equipment: { dumbbells: [{ kg: 8 }], bench: false } },
  current: { date: '2026-12-21', reliable: true, indices: { hombroCintura: 1.5 } }, history: [],
  images: { front: img, side: img, back: img },
});
const goodJson = JSON.stringify({ resumen: 'Buen avance, sigue así.', zonas: [{ zona: 'espalda', nivel_relativo: 70, vista: 'trasera', prioridad: 'alta', tipo: 'crecer' }], observaciones_postura: [], enfasis_sugerido: { espalda: 1.2 }, advertencias: [] });

describe('handleAnalyze', () => {
  it('camino feliz: llama al modelo con las 3 imágenes en orden y devuelve el informe validado', async () => {
    const call = vi.fn(async (_a: { system: string; user: string; images: string[] }) => goodJson);
    const r = await handleAnalyze(req(), call);
    expect(r.ok).toBe(true); if (r.ok) expect(r.report.zonas[0].zona).toBe('espalda');
    expect(call).toHaveBeenCalledTimes(1);
    const arg = call.mock.calls[0][0]; expect(arg.images).toEqual([img, img, img]); expect(arg.system).toContain('JSON');
  });
  it('JSON inválido: reintenta UNA vez avisando el error; si sigue mal ⇒ invalid_report', async () => {
    const call = vi.fn<(a: { system: string; user: string; images: string[] }) => Promise<string>>().mockResolvedValueOnce('no json').mockResolvedValueOnce(goodJson);
    expect((await handleAnalyze(req(), call)).ok).toBe(true); expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls[1][0].user).toMatch(/no cumplió el formato/);
    const bad = vi.fn(async () => 'nada');
    const r = await handleAnalyze(req(), bad); expect(r).toMatchObject({ ok: false, code: 'invalid_report' }); expect(bad).toHaveBeenCalledTimes(2);
  });
  it('un informe que habla de % de grasa se trata como inválido', async () => {
    const bad = JSON.stringify({ ...JSON.parse(goodJson), resumen: 'Tienes 22% de grasa corporal' });
    const r = await handleAnalyze(req(), async () => bad); expect(r).toMatchObject({ ok: false, code: 'invalid_report' });
  });
  it('si el modelo falla (red, clave, cuota) ⇒ model_error sin filtrar detalles', async () => {
    const r = await handleAnalyze(req(), async () => { throw new Error('401 sk-ant-secreto'); });
    expect(r).toMatchObject({ ok: false, code: 'model_error' }); expect(JSON.stringify(r)).not.toContain('sk-ant');
  });
  it('valida la petición: faltan imágenes, no son JPEG, demasiado grandes o historial enorme', async () => {
    const call = vi.fn(async () => goodJson);
    const noBack = { ...req(), images: { front: img, side: img } } as unknown as AnalyzeRequest;
    expect(await handleAnalyze(noBack, call)).toMatchObject({ ok: false, code: 'bad_request' });
    expect(await handleAnalyze({ ...req(), images: { front: 'iVBORw0KGgo=', side: img, back: img } }, call)).toMatchObject({ ok: false, code: 'bad_request' });
    expect(await handleAnalyze({ ...req(), images: { front: '/9j/' + 'A'.repeat(2_100_000), side: img, back: img } }, call)).toMatchObject({ ok: false, code: 'bad_request' });
    expect(await handleAnalyze({ ...req(), history: Array(40).fill(req().current) }, call)).toMatchObject({ ok: false, code: 'bad_request' });
    expect(await handleAnalyze(null as unknown as AnalyzeRequest, call)).toMatchObject({ ok: false, code: 'bad_request' });
    expect(call).not.toHaveBeenCalled();
  });
});
