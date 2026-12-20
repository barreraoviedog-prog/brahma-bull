// Scans public/assets/ex, writes manifest.json and prints which frames are still missing for each exercise.
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest, missingFrames } from '../src/anim/manifest.mjs';
import { CATALOG } from '../js/data.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'ex');
const files = ['memo', 'jahziel'].flatMap((w) => (existsSync(join(root, w)) ? readdirSync(join(root, w)).map((f) => `${w}/${f}`) : []));
const manifest = buildManifest(files);
writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifest, null, 1));
const miss = missingFrames(Object.keys(CATALOG), manifest);
console.log(`Ejercicios con cuadros completos: ${Object.keys(manifest).length} de ${Object.keys(CATALOG).length}`);
if (miss.length) {
  console.log(`Faltan ${miss.length * 3} cuadros (${miss.length} combinaciones ejercicio/perfil):`);
  for (const m of miss) console.log(`  ${m.who}/  ${m.files.join(', ')}  (.jpg|.png|.webp)`);
}
