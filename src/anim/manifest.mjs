// Frame manifest: the app discovers delivered exercise images instead of listing them by hand.
// Drop {id}_1|2|3.(jpg|png|webp) into public/assets/ex/{memo|jahziel}/ and run `npm run frames`.
const WHO = ['memo', 'jahziel'];
const RE = /^(memo|jahziel)\/(.+)_([123])\.(jpg|jpeg|png|webp)$/i;

/**
 * @param {string[]} files paths relative to public/assets/ex, e.g. "memo/curl_1.jpg"
 * @returns {Record<string, Record<string, string[]>>}
 */
export function buildManifest(files) {
  /** @type {Record<string, Record<string, Record<number, string>>>} */
  const acc = {};
  for (const f of files) {
    const m = RE.exec(f);
    if (!m) continue;
    const [, who, id, n] = m;
    ((acc[id] ??= {})[who] ??= {})[Number(n)] = `assets/ex/${f}`;
  }
  /** @type {Record<string, Record<string, string[]>>} */
  const out = {};
  for (const [id, byWho] of Object.entries(acc)) {
    for (const [who, byN] of Object.entries(byWho)) {
      if (byN[1] && byN[2] && byN[3]) ((out[id] ??= {})[who] = [byN[1], byN[2], byN[3]]);
    }
  }
  return out;
}

/**
 * JAHZIEL's own drawings: public/exercises/jahziel/{id}_1…N.(png|jpg|webp), N ≥ 6, consecutive from 1.
 * @param {string[]} files names inside public/exercises/jahziel
 * @returns {Record<string, string[]>} id → ordered frame URLs
 */
export function buildFemaleFrames(files, min = 6) {
  const acc = {};
  for (const f of files) { const m = /^(.+)_(\d+)\.(png|jpe?g|webp)$/i.exec(f); if (m) (acc[m[1]] ??= {})[Number(m[2])] = `exercises/jahziel/${f}`; }
  const out = {};
  for (const [id, byN] of Object.entries(acc)) {
    const list = []; for (let n = 1; byN[n]; n++) list.push(byN[n]);
    if (list.length >= min) out[id] = list;
  }
  return out;
}

export function missingFrames(ids, manifest) {
  const out = [];
  for (const id of ids) for (const who of WHO) {
    if (!manifest?.[id]?.[who]) out.push({ id, who, files: [1, 2, 3].map((n) => `${id}_${n}`) });
  }
  return out;
}

export const framesFor = (manifest, id, who) => manifest?.[id]?.[who] ?? null;
