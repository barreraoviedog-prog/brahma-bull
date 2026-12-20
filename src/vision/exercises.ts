import { IDX } from './geometry';

/**
 * Per-exercise detector settings. All angles in degrees; effort = the joint angle DECREASES (knee in a squat, elbow in a curl).
 * These are starting values meant to be calibrated per person (`withThresholds`).
 */
export interface RepConfig {
  id: 'sentadilla' | 'curl';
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
}

export const SENTADILLA: RepConfig = {
  id: 'sentadilla', label: 'Sentadilla', parts: ['cadera', 'rodilla', 'tobillo'],
  sides: { l: [IDX.lHip, IDX.lKnee, IDX.lAnkle], r: [IDX.rHip, IDX.rKnee, IDX.rAnkle] },
  top: 160, bottom: 105, startDelta: 12, hyst: 10, partialAt: 135, minRepMs: 800, maxRepMs: 9000, minVis: 0.55, lostMs: 1500, tauMs: 70,
};
export const CURL: RepConfig = {
  id: 'curl', label: 'Curl de bíceps', parts: ['hombro', 'codo', 'muñeca'],
  sides: { l: [IDX.lShoulder, IDX.lElbow, IDX.lWrist], r: [IDX.rShoulder, IDX.rElbow, IDX.rWrist] },
  top: 150, bottom: 65, startDelta: 12, hyst: 10, partialAt: 105, minRepMs: 600, maxRepMs: 9000, minVis: 0.55, lostMs: 1500, tauMs: 60,
};
export const VISION_EXERCISES: Record<RepConfig['id'], RepConfig> = { sentadilla: SENTADILLA, curl: CURL };
export const withThresholds = (c: RepConfig, over: Partial<RepConfig>): RepConfig => ({ ...c, ...over });
