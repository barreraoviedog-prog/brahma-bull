import { describe, it, expect } from 'vitest';
import { heatColor, zoneBlobs, measurePosture, frontPosture, sidePosture, guideLines, zoneRanking, tiltDeg, ZONE_VIEWS, type Raw } from './overlay';
import { synthLandmarks, synthMask } from './synth';
import type { Landmark } from './metrics';

const W = 400, H = 800;
const body = (): Raw => ({
  landmarks: synthLandmarks(W, H, { shoulderY: 200, hipY: 420, kneeY: 600, ankleY: 740, heelY: 750, noseY: 120 }),
  mask: synthMask(W, H, 100, 750, (y) => (y < 260 ? 160 : y < 450 ? 120 : 100)),
});
const set = (r: Raw, i: number, p: Partial<Landmark>): Raw => { const lm = r.landmarks.map((l) => ({ ...l })); lm[i] = { ...lm[i], ...p }; return { ...r, landmarks: lm }; };

describe('heatColor', () => {
  it('rojo ≥66, naranja 33–65, nada debajo; más nivel = más opaco', () => {
    expect(heatColor(80)!.rgb).toEqual([225, 6, 0]); expect(heatColor(66)!.rgb).toEqual([225, 6, 0]);
    expect(heatColor(50)!.rgb).toEqual([255, 140, 0]); expect(heatColor(33)!.rgb).toEqual([255, 140, 0]);
    expect(heatColor(32)).toBeNull(); expect(heatColor(NaN)).toBeNull();
    expect(heatColor(90)!.alpha).toBeGreaterThan(heatColor(40)!.alpha);
  });
});

describe('zoneBlobs', () => {
  it('frontal: pecho, cintura, abdomen, brazos y piernas; sin espalda ni glúteos; todo dentro de la imagen', () => {
    const z = zoneBlobs(body(), 'front').map((b) => b.zone);
    expect(z).toEqual(expect.arrayContaining(['pecho', 'cintura', 'abdomen', 'brazos', 'piernas'])); expect(z).not.toContain('espalda'); expect(z).not.toContain('gluteos');
    for (const b of zoneBlobs(body(), 'front')) { expect(b.x).toBeGreaterThan(0); expect(b.x).toBeLessThan(W); expect(b.y).toBeGreaterThan(0); expect(b.y).toBeLessThan(H); }
  });
  it('trasera: espalda y glúteos; lateral: abdomen y glúteos', () => {
    expect(zoneBlobs(body(), 'back').map((b) => b.zone)).toEqual(expect.arrayContaining(['espalda', 'gluteos']));
    expect(zoneBlobs(body(), 'side').map((b) => b.zone)).toEqual(expect.arrayContaining(['abdomen', 'gluteos']));
  });
  it('los blobs del torso se centran en la silueta y siguen su ancho (abdomen más angosto que pecho)', () => {
    const f = zoneBlobs(body(), 'front'); const pecho = f.find((b) => b.zone === 'pecho')!; const abd = f.find((b) => b.zone === 'abdomen')!;
    expect(Math.abs(pecho.x - W / 2)).toBeLessThan(5); expect(abd.rx).toBeLessThan(pecho.rx);
  });
  it('sin pose utilizable devuelve []', () => { expect(zoneBlobs({ landmarks: [], mask: { w: 1, h: 1, data: new Uint8Array(1) } }, 'front')).toEqual([]); });
  it('ZONE_VIEWS cubre las 7 zonas', () => { expect(Object.keys(ZONE_VIEWS).sort()).toEqual(['abdomen', 'brazos', 'cintura', 'espalda', 'gluteos', 'pecho', 'piernas']); });
});

describe('postura medida', () => {
  it('hombros parejos y pelvis pareja: sin hallazgos', () => { expect(frontPosture(body())).toEqual([]); });
  it('hombro derecho 30 px más bajo (≈ 8,5°): hombros desnivelados, marcada, con grados', () => {
    const r = body(); const l = r.landmarks[12]; const out = frontPosture(set(r, 12, { y: l.y + 30 / H }));
    const f = out.find((x) => x.hallazgo === 'hombros_desnivelados')!; expect(f.severidad).toBe('marcada'); expect(f.grados).toBeGreaterThan(7);
  });
  it('umbrales: ~2° leve, ~5° moderada', () => {
    const r = body(); const dx = 0.2 * W; // shoulders are 0.2 W apart
    const at = (deg: number) => frontPosture(set(r, 12, { y: r.landmarks[12].y + (Math.tan((deg * Math.PI) / 180) * dx) / H })).find((x) => x.hallazgo === 'hombros_desnivelados')?.severidad;
    expect(at(1)).toBeUndefined(); expect(at(2.5)).toBe('leve'); expect(at(5)).toBe('moderada');
  });
  it('pelvis inclinada se detecta aparte', () => {
    const r = body(); const out = frontPosture(set(r, 24, { y: r.landmarks[24].y + 25 / H }));
    expect(out.some((x) => x.hallazgo === 'pelvis_desnivelada')).toBe(true); expect(out.some((x) => x.hallazgo === 'hombros_desnivelados')).toBe(false);
  });
  it('rodillas hacia adentro: rodilla fuera de la línea cadera–tobillo hacia el centro', () => {
    const r = body(); const k = r.landmarks[25]; // left knee at cx-0.05
    const out = frontPosture(set(r, 25, { x: k.x + 0.04 }));
    expect(out.find((x) => x.hallazgo === 'rodillas_hacia_adentro')?.severidad).toBeDefined();
    expect(frontPosture(set(r, 25, { x: k.x - 0.04 })).some((x) => x.hallazgo === 'rodillas_hacia_adentro')).toBe(false);
  });
  it('landmarks poco visibles no generan hallazgos (nunca se adivina)', () => {
    const r = body(); const bad = set(set(r, 12, { y: r.landmarks[12].y + 40 / H, visibility: 0.2 }), 11, { visibility: 0.2 });
    expect(frontPosture(bad).some((x) => x.hallazgo === 'hombros_desnivelados')).toBe(false);
  });
  it('lateral: oreja adelantada respecto al hombro = cabeza adelantada; hombro adelantado respecto a la cadera = hombros redondeados', () => {
    let r = body();
    r = set(r, 0, { x: 0.5 + 0.1 }); // nose to the right → facing right
    r = set(r, 7, { x: 0.5 + 0.12, y: 150 / H, visibility: 0.9 }); r = set(r, 8, { visibility: 0.1 });
    r = set(r, 11, { x: 0.5, y: 200 / H }); r = set(r, 23, { x: 0.5 - 0.08, y: 420 / H });
    const out = sidePosture(r);
    expect(out.find((x) => x.hallazgo === 'cabeza_adelantada')).toMatchObject({ severidad: 'marcada' });
    expect(out.find((x) => x.hallazgo === 'hombros_redondeados')).toBeDefined();
  });
  it('lateral alineado: sin hallazgos; mirando a la izquierda funciona igual (simetría)', () => {
    let r = set(body(), 0, { x: 0.5 + 0.1 }); r = set(r, 7, { x: 0.5, y: 150 / H, visibility: 0.9 }); r = set(r, 8, { visibility: 0.1 }); r = set(r, 11, { x: 0.5, y: 200 / H }); r = set(r, 23, { x: 0.5, y: 420 / H });
    expect(sidePosture(r)).toEqual([]);
    let l = set(body(), 0, { x: 0.5 - 0.1 }); l = set(l, 7, { x: 0.5 - 0.12, y: 150 / H, visibility: 0.9 }); l = set(l, 8, { visibility: 0.1 }); l = set(l, 11, { x: 0.5, y: 200 / H });
    expect(sidePosture(l).some((x) => x.hallazgo === 'cabeza_adelantada')).toBe(true);
  });
  it('measurePosture une vistas y conserva la peor severidad', () => {
    const r = body(); const worse = set(r, 12, { y: r.landmarks[12].y + 30 / H }); const mild = set(r, 12, { y: r.landmarks[12].y + 8 / H });
    expect(measurePosture({ front: mild, back: worse }).find((x) => x.hallazgo === 'hombros_desnivelados')!.severidad).toBe('marcada');
    expect(measurePosture({})).toEqual([]);
  });
  it('tiltDeg usa píxeles (aspecto) y no depende del sentido', () => {
    expect(tiltDeg({ x: 0.2, y: 0.5 }, { x: 0.4, y: 0.5 }, 400, 800)).toBe(0);
    expect(tiltDeg({ x: 0.4, y: 0.5 }, { x: 0.2, y: 0.5 + 40 / 800 }, 400, 800)).toBeCloseTo(Math.atan2(40, 80) * 180 / Math.PI, 5);
  });
  it('guideLines: una o dos líneas por hallazgo medible; la hiperlordosis (solo IA) no dibuja', () => {
    const r = body();
    expect(guideLines({ hallazgo: 'hombros_desnivelados', severidad: 'leve' }, r)).toHaveLength(1);
    expect(guideLines({ hallazgo: 'rodillas_hacia_adentro', severidad: 'leve' }, r)).toHaveLength(2);
    expect(guideLines({ hallazgo: 'hiperlordosis_lumbar', severidad: 'leve' }, r)).toEqual([]);
  });
});

describe('zoneRanking', () => {
  const cur = [{ zona: 'abdomen', nivel_relativo: 70 }, { zona: 'pecho', nivel_relativo: 40 }, { zona: 'brazos', nivel_relativo: 55 }];
  it('ordena de mayor a menor y calcula puntos contra la semana anterior y contra la base', () => {
    const r = zoneRanking(cur, [{ zona: 'abdomen', nivel_relativo: 75 }, { zona: 'pecho', nivel_relativo: 40 }], [{ zona: 'abdomen', nivel_relativo: 80 }]);
    expect(r.map((x) => x.zona)).toEqual(['abdomen', 'brazos', 'pecho']);
    expect(r[0]).toMatchObject({ vsPrev: -5, vsBase: -10 }); expect(r[1]).toMatchObject({ vsPrev: null, vsBase: null }); expect(r[2].vsPrev).toBe(0);
  });
  it('informes antiguos sin nivel_relativo se ignoran; sin historial → null', () => {
    expect(zoneRanking([{ zona: 'abdomen' }], null, null)).toEqual([]);
    expect(zoneRanking(cur, null, null).every((x) => x.vsPrev == null && x.vsBase == null)).toBe(true);
  });
});
