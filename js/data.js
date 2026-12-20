// Catalog + sample plans (F2). Real calendar/engine arrives in F3 (SPEC §10).
// Numbers in the mockups are examples; anything the owner has not given is marked [FALTA: …].

import { ALL_EXERCISES } from '../src/engine/exercises.ts';

// Exercise images are discovered via public/assets/ex/manifest.json (`npm run frames`), not listed here (SPEC §9.3, §14).
export const CATALOG = Object.fromEntries(ALL_EXERCISES.map((e) => [e.id, { id: e.id, nombre: e.nombre, corto: e.corto, tempo_s: e.tempo_s }]));


export const PROFILES = {
  memo: {
    id: 'memo', name: 'MEMO', theme: 'memo',
    banner: 'assets/brand/banner-memo.jpg', card: 'assets/brand/card-memo.jpg',
    panel: 'assets/brand/panel-memo.jpg', bull: 'assets/brand/bull-memo.jpg',
    celebra: 'assets/brand/celebra-memo.jpg',
    congrats: ['¡LO HICISTE,', 'MEMO!'],
  },
  jahziel: {
    id: 'jahziel', name: 'JAHZIEL', theme: 'jahziel',
    banner: 'assets/brand/banner-jahziel.jpg', card: 'assets/brand/card-jahziel.jpg',
    panel: 'assets/brand/panel-jahziel.jpg', bull: 'assets/brand/bull-jahziel.jpg',
    celebra: 'assets/brand/celebra-jahziel.jpg',
    congrats: ['¡SUPER CHANCHITA', 'GUAGUIS!'],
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
