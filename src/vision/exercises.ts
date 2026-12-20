import { IDX } from './geometry';

/**
 * Per-exercise detector settings. All angles in degrees; effort = the joint angle DECREASES (knee in a squat, elbow in a curl).
 * These are starting values meant to be calibrated per person (`withThresholds`).
 */
export interface RepConfig {
  id: 'sentadilla' | 'curl' | 'saltos' | 'flexiones' | 'puente';
  label: string;
  /** body part names for messages */
  parts: [string, string, string];
  /** joint triples per side (angle measured at the middle one) */
  sides: { l: [number, number, number]; r: [number, number, number] };
  /** fully extended: angle ≥ top ends a repetition */
  top: number;
  /** full range reached: angle ≤ bottom */
  bottom: number;
  /** leaving the top zone needs angle < top − startDelta (hysteresis on the way out) */
  startDelta: number;
  /** leaving the bottom zone needs angle > bottom + hyst */
  hyst: number;
  /** moved down to at least this angle but never reached `bottom` → counted as a partial repetition */
  partialAt: number;
  minRepMs: number;
  maxRepMs: number;
  /** a joint below this visibility is not trusted */
  minVis: number;
  /** if the joints stay hidden this long in the middle of a repetition, it is discarded */
  lostMs: number;
  tauMs: number;
  /** the signal is 180 − angle (for movements where the joint angle INCREASES with effort) so every exercise is a "goes down and comes back" cycle */
  invert?: boolean;
  /** camera placement tip shown before starting */
  tip: string;
}

export const SENTADILLA: RepConfig = {
  id: 'sentadilla', label: 'Sentadilla', parts: ['cadera', 'rodilla', 'tobillo'],
  sides: { l: [IDX.lHip, IDX.lKnee, IDX.lAnkle], r: [IDX.rHip, IDX.rKnee, IDX.rAnkle] },
  top: 160, bottom: 105, startDelta: 12, hyst: 10, partialAt: 135, minRepMs: 800, maxRepMs: 9000, minVis: 0.55, lostMs: 1500, tauMs: 70,
  tip: 'De lado o en diagonal, de cuerpo entero.',
};
export const CURL: RepConfig = {
  id: 'curl', label: 'Curl de bíceps', parts: ['hombro', 'codo', 'muñeca'],
  sides: { l: [IDX.lShoulder, IDX.lElbow, IDX.lWrist], r: [IDX.rShoulder, IDX.rElbow, IDX.rWrist] },
  top: 150, bottom: 65, startDelta: 12, hyst: 10, partialAt: 105, minRepMs: 600, maxRepMs: 9000, minVis: 0.55, lostMs: 1500, tauMs: 60,
  tip: 'De frente o de lado; el brazo completo a la vista.',
};
/** Jumping jacks: arm elevation (hip–shoulder–wrist). Arms down ≈ 20° → signal 160; arms overhead ≈ 160° → signal 20. Arms only: leg spread is NOT checked. */
export const SALTOS: RepConfig = {
  id: 'saltos', label: 'Saltos de tijera', parts: ['cadera', 'hombro', 'muñeca'], invert: true,
  sides: { l: [IDX.lHip, IDX.lShoulder, IDX.lWrist], r: [IDX.rHip, IDX.rShoulder, IDX.rWrist] },
  top: 140, bottom: 55, startDelta: 15, hyst: 12, partialAt: 100, minRepMs: 350, maxRepMs: 5000, minVis: 0.5, lostMs: 1000, tauMs: 40,
  tip: 'De frente, de cuerpo entero, con espacio para abrir los brazos.',
};
/** Push-ups: elbow angle, camera at the side so one full arm is visible. */
export const FLEXIONES: RepConfig = {
  id: 'flexiones', label: 'Flexiones', parts: ['hombro', 'codo', 'muñeca'],
  sides: { l: [IDX.lShoulder, IDX.lElbow, IDX.lWrist], r: [IDX.rShoulder, IDX.rElbow, IDX.rWrist] },
  top: 155, bottom: 100, startDelta: 12, hyst: 10, partialAt: 130, minRepMs: 700, maxRepMs: 8000, minVis: 0.5, lostMs: 1500, tauMs: 60,
  tip: 'De lado, a la altura del suelo, con el cuerpo completo a la vista.',
};
/** Glute bridge: hip angle (shoulder–hip–knee), lying on the back, camera at the side. Hips down ≈ 125° → signal 55; hips up ≈ 170° → signal 10. */
export const PUENTE: RepConfig = {
  id: 'puente', label: 'Puente de glúteos', parts: ['hombro', 'cadera', 'rodilla'], invert: true,
  sides: { l: [IDX.lShoulder, IDX.lHip, IDX.lKnee], r: [IDX.rShoulder, IDX.rHip, IDX.rKnee] },
  top: 50, bottom: 22, startDelta: 8, hyst: 6, partialAt: 36, minRepMs: 900, maxRepMs: 9000, minVis: 0.5, lostMs: 1500, tauMs: 80,
  tip: 'De lado, a la altura del suelo; hombro, cadera y rodilla a la vista. Calibra una vez.',
};
export const VISION_ORDER: RepConfig['id'][] = ['sentadilla', 'curl', 'saltos', 'flexiones', 'puente'];
export const VISION_EXERCISES: Record<RepConfig['id'], RepConfig> = { sentadilla: SENTADILLA, curl: CURL, saltos: SALTOS, flexiones: FLEXIONES, puente: PUENTE };
export const withThresholds = (c: RepConfig, over: Partial<RepConfig>): RepConfig => ({ ...c, ...over });
