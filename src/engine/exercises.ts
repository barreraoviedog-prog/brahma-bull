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
  ex('sentadilla', 'Sentadillas', 'calentamiento', ['piernas']),
  ex('flexiones-rodillas', 'Flexiones de rodillas', 'calentamiento', ['pecho', 'triceps'], { equipo: ['colchoneta'], corto: 'Flexiones rodillas' }),
  ex('flexiones', 'Flexiones', 'fuerza', ['pecho', 'triceps'], { equipo: ['colchoneta'], nivel: 'intermedio', perfiles: M }),
  ex('jumping-jacks', 'Jumping jacks', 'hiit', ['cuerpo'], { tempo_s: 1.5, espacioPareja: false, variantes: { pareja: 'rodillas-altas' } }),
  ex('rodillas-altas', 'Rodillas altas', 'hiit', ['cuerpo'], { tempo_s: 1 }),
  ex('circulos-brazos', 'Círculos de brazos', 'calentamiento', ['hombros'], { tempo_s: 2 }),
  ex('puente-gluteo', 'Puente de glúteo sin peso', 'calentamiento', ['gluteos'], { equipo: ['colchoneta'] }),
  ex('escaladores', 'Escaladores', 'hiit', ['core', 'cuerpo'], { tempo_s: 1, equipo: ['colchoneta'] }),
  ex('sentadilla-salto', 'Sentadilla con salto', 'hiit', ['piernas', 'cuerpo'], { tempo_s: 1.5, espacioPareja: false, variantes: { pareja: 'sentadilla-rapida' } }),
  ex('sentadilla-rapida', 'Sentadilla rápida', 'hiit', ['piernas', 'cuerpo'], { tempo_s: 1.5 }),
  ex('burpee-sin-salto', 'Burpee sin salto', 'hiit', ['cuerpo'], { tempo_s: 2.5, equipo: ['colchoneta'], nivel: 'intermedio', espacioPareja: false, variantes: { pareja: 'escaladores' } }),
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
  ex('extension-triceps', 'Extensión de tríceps', 'fuerza', ['triceps'], { equipo: ['mancuernas'], perfiles: M }),
  ex('sentadilla-goblet', 'Sentadilla goblet', 'fuerza', ['piernas', 'gluteos'], { equipo: ['mancuernas'], perfiles: M }),
  ex('peso-muerto-rumano', 'Peso muerto rumano', 'fuerza', ['gluteos', 'piernas', 'espalda'], { equipo: ['mancuernas'], corto: 'Peso muerto rumano' }),
  // JAHZIEL · fuerza
  ex('puente-gluteo-mancuerna', 'Puente de glúteo con mancuerna', 'fuerza', ['gluteos'], { equipo: DB, corto: 'Puente de glúteo', perfiles: J }),
  ex('hip-thrust', 'Hip thrust', 'fuerza', ['gluteos'], { equipo: ['mancuernas'], requiereBanco: true, perfiles: J, variantes: { sinBanco: 'puente-gluteo-mancuerna' } }),
  ex('sentadilla-sumo', 'Sentadilla sumo', 'fuerza', ['gluteos', 'piernas'], { equipo: ['mancuernas'], perfiles: J }),
  ex('zancada-atras', 'Zancadas', 'fuerza', ['gluteos', 'piernas'], { equipo: ['mancuernas'], espacioPareja: false, perfiles: J, variantes: { pareja: 'sentadilla-sumo' } }),
  ex('patada-gluteo', 'Patada de glúteo', 'fuerza', ['gluteos'], { equipo: ['colchoneta'], perfiles: J }),
  ex('abduccion-lateral', 'Abducción de cadera', 'fuerza', ['gluteos'], { equipo: ['colchoneta'], perfiles: J }),
  ex('bicicleta-abdominal', 'Bicicleta abdominal', 'fuerza', ['core'], { equipo: ['colchoneta'], tempo_s: 2 }),
  ex('plancha', 'Plancha', 'fuerza', ['core'], { equipo: ['colchoneta'] }),
  ex('dead-bug', 'Dead bug', 'fuerza', ['core'], { equipo: ['colchoneta'] }),
  // Movilidad (jueves, descanso activo)
  ex('gato-vaca', 'Gato–vaca', 'movilidad', ['espalda', 'core'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('rotacion-toracica', 'Rotación torácica', 'movilidad', ['espalda'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('apertura-cadera', 'Apertura de cadera', 'movilidad', ['gluteos', 'piernas'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('postura-nino', 'Postura del niño', 'movilidad', ['espalda'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('estiramiento-isquios', 'Estiramiento de isquios', 'movilidad', ['piernas'], { equipo: ['colchoneta'], tempo_s: 4 }),
  ex('circulos-hombros', 'Círculos de hombros', 'movilidad', ['hombros'], { tempo_s: 4 }),
];

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(LIST.map((e) => [e.id, e]));
export const ALL_EXERCISES = LIST;
export const levelRank = (l: Level) => (l === 'principiante' ? 0 : 1);
