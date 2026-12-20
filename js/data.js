// Catalog + sample plans (F2). Real calendar/engine arrives in F3 (SPEC §10).
// Numbers in the mockups are examples; anything the owner has not given is marked [FALTA: …].

const frames = (who, id) => [1, 2, 3].map((n) => `assets/ex/${who}/${id}_${n}.jpg`);

// `frames` only exists for exercises whose images were delivered (SPEC §9.3, §14).
export const CATALOG = {
  'sentadilla': { id: 'sentadilla', nombre: 'Sentadillas', tempo_s: 3 },
  'flexiones': { id: 'flexiones', nombre: 'Flexiones', tempo_s: 3 },
  'jumping-jacks': { id: 'jumping-jacks', nombre: 'Jumping jacks', tempo_s: 1.5 },
  'press-banca-suelo': {
    id: 'press-banca-suelo', nombre: 'Press de banca en el suelo', corto: 'Press en el suelo', tempo_s: 3,
    frames: { memo: frames('memo', 'press-banca-suelo'), jahziel: frames('jahziel', 'press-banca-suelo') },
  },
  'remo-mancuerna': { id: 'remo-mancuerna', nombre: 'Remo con mancuerna', tempo_s: 3 },
  'curl-biceps': { id: 'curl-biceps', nombre: 'Curl de bíceps', tempo_s: 3 },
  'extension-triceps': { id: 'extension-triceps', nombre: 'Extensión de tríceps', tempo_s: 3 },
  'escaladores': { id: 'escaladores', nombre: 'Escaladores', tempo_s: 1 },
  'rodillas-altas': { id: 'rodillas-altas', nombre: 'Rodillas altas', tempo_s: 1 },
  'puente-gluteo-mancuerna': { id: 'puente-gluteo-mancuerna', nombre: 'Puente de glúteo con mancuerna', tempo_s: 3 },
  'sentadilla-sumo': { id: 'sentadilla-sumo', nombre: 'Sentadilla sumo', tempo_s: 3 },
  'zancada-atras': { id: 'zancada-atras', nombre: 'Zancadas', tempo_s: 3 },
  'bicicleta-abdominal': { id: 'bicicleta-abdominal', nombre: 'Bicicleta abdominal', tempo_s: 2 },
};

const LOAD_DB = 'Mancuernas 2 × [FALTA]';
const warm = (exerciseId, sets, reps) => ({ exerciseId, sets, reps, restSec: 15 });
const str = (exerciseId, sets, reps, load) => ({ exerciseId, sets, reps, restSec: 60, load });
const hiit = (exerciseId, sets) => ({ exerciseId, sets, workSec: 30, restSec: 20 });

export const PROFILES = {
  memo: {
    id: 'memo', name: 'MEMO', theme: 'memo',
    banner: 'assets/brand/banner-memo.jpg', card: 'assets/brand/card-memo.jpg',
    panel: 'assets/brand/panel-memo.jpg', bull: 'assets/brand/bull-memo.jpg',
    celebra: 'assets/brand/celebra-memo.jpg',
    congrats: ['¡LO HICISTE,', 'MEMO!'],
    plan: {
      focus: 'Pecho y brazos',
      blocks: [
        { key: 'calentamiento', label: 'CALENTAMIENTO', items: [warm('sentadilla', 2, 12), warm('flexiones', 2, 8), warm('jumping-jacks', 2, 20)] },
        { key: 'fuerza', label: 'FUERZA', items: [
          str('press-banca-suelo', 4, 12, LOAD_DB), str('remo-mancuerna', 4, 12, LOAD_DB),
          str('curl-biceps', 3, 12, LOAD_DB), str('extension-triceps', 3, 12, LOAD_DB),
        ] },
        { key: 'hiit', label: 'FINAL HIIT', items: [hiit('escaladores', 3), hiit('rodillas-altas', 3)] },
      ],
    },
  },
  jahziel: {
    id: 'jahziel', name: 'JAHZIEL', theme: 'jahziel',
    banner: 'assets/brand/banner-jahziel.jpg', card: 'assets/brand/card-jahziel.jpg',
    panel: 'assets/brand/panel-jahziel.jpg', bull: 'assets/brand/bull-jahziel.jpg',
    celebra: 'assets/brand/celebra-jahziel.jpg',
    congrats: ['¡SUPER CHANCHITA', 'GUAGUIS!'],
    plan: {
      focus: 'Glúteos y abdomen',
      blocks: [
        { key: 'calentamiento', label: 'CALENTAMIENTO', items: [warm('sentadilla', 2, 12), warm('jumping-jacks', 2, 20)] },
        { key: 'fuerza', label: 'FUERZA', items: [
          str('puente-gluteo-mancuerna', 4, 12, LOAD_DB), str('sentadilla-sumo', 4, 12, 'Mancuerna · [FALTA]'),
          str('zancada-atras', 3, 12), str('bicicleta-abdominal', 3, 12),
        ] },
        { key: 'hiit', label: 'FINAL HIIT', items: [hiit('escaladores', 3), hiit('rodillas-altas', 3)] },
      ],
    },
  },
};

export const TIPS = [
  'Respira profundo y toma agua',
  'Hombros abajo y abdomen firme',
  'Controla la bajada, sin rebotes',
  'Mira al frente y no sueltes el core',
];

// Couple mode: not a profile with its own plan, it only combines MEMO + JAHZIEL (SPEC §3.5).
export const PAIR = { id: 'pair', name: 'MEMO & JAHZIEL', theme: 'pareja' };
export const LANES = ['memo', 'jahziel']; // lane 0 = left half, lane 1 = right half
