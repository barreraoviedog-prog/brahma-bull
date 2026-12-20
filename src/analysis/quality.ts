import { LM, bodyHeightPx, type Landmark, type Mask } from './metrics';

export type View = 'front' | 'side' | 'back';
export type Code = 'no-person' | 'many-people' | 'not-visible' | 'cropped' | 'too-far' | 'posture';
export interface Reason { code: Code; msg: string }
export interface Verdict { ok: boolean; reasons: Reason[] }
export interface PhotoInput { persons: number; landmarks: Landmark[]; mask: Mask; view: View }

const MSG: Record<Code, string> = {
  'no-person': 'No se ve a nadie en la foto. Párate frente a la cámara con el cuerpo entero a la vista.',
  'many-people': 'Hay más de una persona en la foto. Debe salir solo quien se mide.',
  'not-visible': 'No se ve el cuerpo completo, de la cabeza a los pies. Aléjate un poco y mejora la luz.',
  'cropped': 'El cuerpo sale cortado en el borde de la foto. Deja espacio sobre la cabeza, bajo los pies y a los lados.',
  'too-far': 'Estás muy lejos. Acércate hasta que el cuerpo ocupe casi todo el alto de la pantalla.',
  'posture': 'La postura no está derecha. Párate recto, con los hombros parejos y los brazos algo separados del cuerpo.',
};
const VIS = 0.6;
const PAIRS: [number, number][] = [[LM.lShoulder, LM.rShoulder], [LM.lHip, LM.rHip], [LM.lKnee, LM.rKnee], [LM.lAnkle, LM.rAnkle], [LM.lHeel, LM.rHeel]];

/** Rejects a photo with a clear reason (SPEC §7.2 step 1). Several reasons can apply at once. */
export function validatePhoto({ persons, landmarks: lm, mask, view }: PhotoInput): Verdict {
  const codes: Code[] = [];
  if (persons < 1) return done(['no-person']);
  if (persons > 1) return done(['many-people']);
  const v = (i: number) => (lm[i].visibility ?? 0) > VIS;
  const seen = v(LM.nose) && PAIRS.every(([a, b]) => (view === 'side' ? v(a) || v(b) : v(a) && v(b)));
  if (!seen) codes.push('not-visible');

  let top = -1; let bottom = -1; let edge = false;
  for (let y = 0; y < mask.h; y++) {
    const o = y * mask.w; let any = false;
    for (let x = 0; x < mask.w; x++) if (mask.data[o + x]) { any = true; if (x === 0 || x === mask.w - 1) edge = true; }
    if (any) { if (top < 0) top = y; bottom = y; }
  }
  const m = 0.01 * mask.h;
  if (top < 0 || top < m || bottom > mask.h - 1 - m || edge) codes.push('cropped');
  if (top >= 0 && bodyHeightPx(mask, lm) < 0.6 * mask.h) codes.push('too-far');

  const avg = (a: number, b: number, k: 'x' | 'y') => (lm[a][k] + lm[b][k]) / 2;
  const lean = Math.abs(avg(LM.lShoulder, LM.rShoulder, 'x') - avg(LM.lHip, LM.rHip, 'x'));
  const tilt = view === 'side' ? 0 : Math.max(Math.abs(lm[LM.lShoulder].y - lm[LM.rShoulder].y), Math.abs(lm[LM.lHip].y - lm[LM.rHip].y));
  if (lean > 0.08 || tilt > 0.03) codes.push('posture');
  return done(codes);
}
const done = (codes: Code[]): Verdict => ({ ok: codes.length === 0, reasons: codes.map((code) => ({ code, msg: MSG[code] })) });
