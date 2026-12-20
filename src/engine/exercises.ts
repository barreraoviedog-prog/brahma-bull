import type { Equip, Exercise, Group, Level, ProfileId, Tipo } from './types';

const B: ProfileId[] = ['memo', 'jahziel'];
const M: ProfileId[] = ['memo'];
const J: ProfileId[] = ['jahziel'];

function ex(id: string, nombre: string, tipo: Tipo, musculos: Group[], o: Partial<Exercise> & { equipo?: Equip[] } = {}): Exercise {
  return { id, nombre, tipo, musculos, equipo: [], requiereBanco: false, nivel: 'principiante', tempo_s: 3, espacioPareja: true, perfiles: B, ...o };
}
const DB: Equip[] = ['mancuernas', 'colchoneta'];

const LIST: Exercise[] = [
  // Calentamiento / HIIT (ambos)
  ex('flexiones', 'Flexiones', 'fuerza', ['pecho', 'triceps'], { equipo: ['colchoneta'] }),
  ex('puente-gluteo', 'Puente de glúteo sin peso', 'calentamiento', ['gluteos'], { equipo: ['colchoneta'] }),
  ex('sentadilla-salto', 'Sentadilla con salto', 'hiit', ['piernas', 'cuerpo'], { tempo_s: 1.5, espacioPareja: false, variantes: { pareja: 'zancada-lateral-alcance' } }),
  // MEMO · fuerza
  ex('press-banca-suelo', 'Press de banca en el suelo', 'fuerza', ['pecho', 'triceps'], { equipo: DB, corto: 'Press en el suelo', perfiles: M }),
  ex('aperturas-suelo', 'Aperturas en el suelo', 'fuerza', ['pecho'], { equipo: DB, perfiles: M }),
  ex('remo-mancuerna', 'Remo con mancuerna', 'fuerza', ['espalda', 'biceps'], { equipo: ['mancuernas'], requiereBanco: true, variantes: { sinBanco: 'remo-inclinado-dos-manos' } }),
  ex('remo-inclinado-dos-manos', 'Remo inclinado a dos manos', 'fuerza', ['espalda', 'biceps'], { equipo: ['mancuernas'], corto: 'Remo inclinado' }),
  ex('remo-inclinado-barra', 'Remo inclinado con barra', 'fuerza', ['espalda'], { equipo: ['barra'], nivel: 'intermedio', perfiles: M }),
  ex('pullover-suelo', 'Pullover con mancuerna en el suelo', 'fuerza', ['espalda', 'pecho'], { equipo: DB, corto: 'Pullover', perfiles: M }),
  ex('press-hombro-sentado', 'Press de hombro con mancuernas', 'fuerza', ['hombros', 'triceps'], { equipo: ['mancuernas'], requiereBanco: true, corto: 'Press de hombro', variantes: { sinBanco: 'press-hombro-de-pie' } }),
  ex('press-hombro-de-pie', 'Press de hombro de pie', 'fuerza', ['hombros', 'triceps'], { equipo: ['mancuernas'], corto: 'Press hombro de pie' }),
  ex('elevaciones-laterales', 'Elevaciones laterales', 'fuerza', ['hombros'], { equipo: ['mancuernas'], espacioPareja: false, perfiles: M, variantes: { pareja: 'press-hombro-de-pie' } }),
  ex('curl-biceps', 'Curl de bíceps', 'fuerza', ['biceps'], { equipo: ['mancuernas'], perfiles: M }),
  ex('curl-martillo', 'Curl martillo', 'fuerza', ['biceps'], { equipo: ['mancuernas'], perfiles: M }),
  ex('fondos-banco', 'Fondos de tríceps entre dos sillas o bancos', 'fuerza', ['triceps', 'pecho'], { equipo: ['colchoneta'], requiereBanco: true, corto: 'Fondos de tríceps', tempo_s: 3 }),
  ex('extension-triceps', 'Extensión de tríceps', 'fuerza', ['triceps'], { equipo: ['mancuernas'], perfiles: M }),
  ex('sentadilla-goblet', 'Sentadilla goblet', 'fuerza', ['piernas', 'gluteos'], { equipo: ['mancuernas'], perfiles: M }),
  ex('peso-muerto-rumano', 'Peso muerto rumano', 'fuerza', ['gluteos', 'piernas', 'espalda'], { equipo: ['mancuernas'], corto: 'Peso muerto rumano' }),
  // JAHZIEL · fuerza
  ex('hip-thrust', 'Hip thrust', 'fuerza', ['gluteos'], { equipo: ['mancuernas'], requiereBanco: true, perfiles: J, variantes: { sinBanco: 'zancada-cruzada' } }),
  ex('zancada-atras', 'Zancadas', 'fuerza', ['gluteos', 'piernas'], { equipo: ['mancuernas'], espacioPareja: false, perfiles: J, variantes: { pareja: 'zancada-cruzada' } }),
  ex('patada-gluteo', 'Patada de glúteo', 'fuerza', ['gluteos'], { equipo: ['colchoneta'], perfiles: J }),
  ex('dead-bug', 'Dead bug', 'fuerza', ['core'], { equipo: ['colchoneta'] }),
  // Movilidad (jueves, descanso activo)
  ex('rotacion-toracica', 'Rotación torácica', 'movilidad', ['espalda'], { equipo: ['colchoneta'], tempo_s: 4 }),
  // Reemplazos con animación real (CC0 namnq/workout-free-videos), v1.4
  ex('sentadilla-profunda', 'Sentadilla profunda con apoyo', 'movilidad', ['piernas', 'gluteos'], { tempo_s: 4 }),
  ex('zancada-lateral-alcance', 'Zancada lateral con alcance', 'hiit', ['piernas', 'cuerpo'], { tempo_s: 2.5 }),
  ex('zancada-cruzada', 'Zancada cruzada', 'fuerza', ['gluteos', 'piernas'], { equipo: ['colchoneta'], perfiles: J }),
  ex('circulos-cadera', 'Círculos de cadera en cuatro apoyos', 'fuerza', ['gluteos'], { equipo: ['colchoneta'], perfiles: J, tempo_s: 3 }),
  ex('abdominales', 'Abdominales', 'fuerza', ['core'], { equipo: ['colchoneta'], tempo_s: 2.5 }),
  ex('elevacion-piernas-suelo', 'Elevación de piernas en el suelo', 'fuerza', ['core'], { equipo: ['colchoneta'], tempo_s: 3 }),
  ex('plancha-lateral-cadera', 'Plancha lateral con descenso de cadera', 'fuerza', ['core'], { equipo: ['colchoneta'], tempo_s: 3 }),
  ex('superman', 'Superman', 'fuerza', ['espalda', 'core'], { equipo: ['colchoneta'], tempo_s: 3 }),
  ex('cruce-cadera-90-90', 'Cruce de cadera 90/90', 'movilidad', ['gluteos', 'piernas'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('balanceo-rana', 'Balanceo de rana', 'movilidad', ['gluteos', 'piernas'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('caminata-cuna', 'Caminata de cuna a zancada', 'movilidad', ['gluteos', 'piernas'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('movilidad-cadera-rodillas', 'Movilidad de cadera de rodillas', 'movilidad', ['gluteos', 'piernas'], { equipo: ['colchoneta'], tempo_s: 4 }),
];

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(LIST.map((e) => [e.id, e]));
export const ALL_EXERCISES = LIST;
export const levelRank = (l: Level) => (l === 'principiante' ? 0 : 1);
