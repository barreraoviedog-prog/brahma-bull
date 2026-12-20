// Post-build: lists dist/, writes dist/sw.js (from scripts/sw.template.js) and dist/precache.json (heavy files for the page).
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { classify, versionOf, renderSw } from './sw-lib.mjs';

const DIST = 'dist';
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(DIST).map((p) => ({ path: relative(DIST, p).split('\\').join('/'), data: readFileSync(p) }));
const shell = files.filter((f) => classify(f.path) === 'shell');
const heavy = files.filter((f) => classify(f.path) === 'heavy');
const template = readFileSync('scripts/sw.template.js', 'utf8');
const version = versionOf([...shell, { path: 'sw.template.js', data: Buffer.from(template) }]); // a change in the worker itself also ships a new cache
const shellList = ['./', ...shell.map((f) => f.path)];
writeFileSync(join(DIST, 'sw.js'), renderSw(template, { version, shell: shellList, heavy: [] }));
writeFileSync(join(DIST, 'precache.json'), JSON.stringify({ version, heavy: heavy.map((f) => ({ url: f.path, bytes: f.data.length })) }));
console.log(`sw: version ${version}, ${shellList.length} shell files (${(shell.reduce((s, f) => s + f.data.length, 0) / 1048576).toFixed(1)} MB), ${heavy.length} heavy files (${(heavy.reduce((s, f) => s + f.data.length, 0) / 1048576).toFixed(1)} MB)`);
