/**
 * Declared limitations → exercises to leave out. This is NOT a medical assessment: the person writes
 * "rodilla", "hombro", … in their profile and the engine simply avoids the exercises that load that joint.
 */
export type Joint = 'hombro' | 'rodilla' | 'espalda' | 'muneca' | 'cuello';

const KEYWORDS: Record<Joint, string[]> = {
  hombro: ['hombro', 'manguito', 'clavícula', 'clavicula'],
  rodilla: ['rodilla', 'menisco', 'ligamento cruzado', 'rótula', 'rotula'],
  espalda: ['espalda', 'lumbar', 'columna', 'hernia', 'ciática', 'ciatica', 'disco'],
  muneca: ['muñeca', 'muneca', 'túnel carpiano', 'tunel carpiano'],
  cuello: ['cuello', 'cervical'],
};

/** Joints each exercise loads noticeably. */
export const JOINTS: Record<string, Joint[]> = {
  'flexiones': ['hombro', 'muneca'], 'fondos-banco': ['hombro', 'muneca'], 'press-banca-suelo': ['hombro'], 'aperturas-suelo': ['hombro'],
  'press-hombro-sentado': ['hombro'], 'press-hombro-de-pie': ['hombro', 'espalda'], 'elevaciones-laterales': ['hombro'], 'pullover-suelo': ['hombro'],
  'remo-mancuerna': ['espalda'], 'remo-inclinado-dos-manos': ['espalda'], 'remo-inclinado-barra': ['espalda'], 'peso-muerto-rumano': ['espalda'],
  'superman': ['espalda'], 'abdominales': ['espalda', 'cuello'],
  'sentadilla-salto': ['rodilla'], 'sentadilla-goblet': ['rodilla'], 'sentadilla-profunda': ['rodilla'], 'zancada-atras': ['rodilla'],
  'zancada-cruzada': ['rodilla'], 'zancada-lateral-alcance': ['rodilla'], 'plancha-lateral-cadera': ['hombro', 'muneca'],
  'curl-biceps': ['muneca'], 'curl-martillo': ['muneca'], 'extension-triceps': ['hombro'],
};

export function limitedJoints(text?: string): Joint[] {
  const t = (text ?? '').toLowerCase();
  if (!t.trim()) return [];
  return (Object.keys(KEYWORDS) as Joint[]).filter((j) => KEYWORDS[j].some((k) => t.includes(k)));
}
export const blockedByLimitations = (id: string, text?: string): boolean => {
  const lim = limitedJoints(text);
  return !!lim.length && (JOINTS[id] ?? []).some((j) => lim.includes(j));
};
