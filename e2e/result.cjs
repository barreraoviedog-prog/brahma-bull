// Resultado screen with a real photo (the profile card image stands in for the user's photo), heat layer, ranking, posture, muscle.
// Usage: S=<dir> node e2e/result.cjs   (needs `vite preview` on 4173)
const { chromium } = require('playwright');
const REPORT = (n) => ({
  resumen: 'Tus hombros se ven más anchos que la cintura. Sigue con la rutina y cuida la postura.',
  zonas: [
    { zona: 'abdomen', nivel_relativo: 72 + n, vista: 'frontal' }, { zona: 'cintura', nivel_relativo: 55, vista: 'frontal' }, { zona: 'pecho', nivel_relativo: 38, vista: 'frontal' },
    { zona: 'brazos', nivel_relativo: 61, vista: 'frontal' }, { zona: 'piernas', nivel_relativo: 30, vista: 'frontal' }, { zona: 'espalda', nivel_relativo: 66, vista: 'trasera' }, { zona: 'gluteos', nivel_relativo: 58, vista: 'trasera' }],
  postura: [{ hallazgo: 'hiperlordosis_lumbar', severidad: 'leve' }, { hallazgo: 'cabeza_adelantada', severidad: 'moderada', grados: 18 }],
  musculo: [{ grupo: 'pecho', nivel: 'medio' }, { grupo: 'espalda', nivel: 'bajo' }, { grupo: 'brazos', nivel: 'bueno' }, { grupo: 'core', nivel: 'medio' }, { grupo: 'gluteos', nivel: 'bajo' }],
  observaciones_postura: [], enfasis_sugerido: { espalda: 1.2 }, advertencias: [],
});
(async () => {
  const S = process.env.S || '.'; const b = await chromium.launch(); let bad = 0;
  for (const [name, vp, withAi] of [['tv', { width: 1920, height: 1080 }, true], ['tv-noai', { width: 1920, height: 1080 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: name === 'phone' ? 2 : 1, hasTouch: name === 'phone', isMobile: name === 'phone' });
    const page = await ctx.newPage(); page.on('pageerror', (e) => { console.log('ERR', e.message); bad++; });
    await page.goto('http://localhost:4173/#fecha=2026-12-28'); await page.waitForTimeout(400);
    await page.evaluate(async ({ withAi, R0, R1 }) => {
      const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
      localStorage.setItem('bb.profile.memo', JSON.stringify({ id: 'memo', goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01', correctives: ['gato-vaca', 'rotacion-toracica'] }));
      const ms = ['2026-12-14', '2026-12-21'].map((date, i) => ({ id: 'm' + i, profile: 'memo', date, front: null, side: null, back: null, reliable: true, indices: { hombroCintura: 1.4 + i * 0.05, cinturaRelativa: 0.3 - i * 0.01 } }));
      localStorage.setItem('bb.measurements', JSON.stringify(ms));
      if (withAi) localStorage.setItem('bb.analyses', JSON.stringify([{ measurementId: 'm0', profile: 'memo', createdAt: 'x', report: R0 }, { measurementId: "m1", profile: "memo", createdAt: "y", report: R1 }]));
      const src = await createImageBitmap(await (await fetch('assets/brand/card-memo.jpg')).blob());
      const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d'); g.filter = 'saturate(.45)'; g.drawImage(src, 0, 0); // neutral grey so the red/orange layer is unmistakable
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.92));
      const db = await new Promise((ok, no) => { const r = indexedDB.open('bb-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => ok(r.result); r.onerror = no; });
      await new Promise((ok) => { const t = db.transaction('photos', 'readwrite'); const s = t.objectStore('photos'); for (const id of ['m0', 'm1']) for (const v of ['front', 'side', 'back']) s.put(blob, `${id}/${v}`); t.oncomplete = ok; });
    }, { withAi, R0: REPORT(5), R1: REPORT(0) });
    await page.reload(); await page.waitForTimeout(800);
    await page.click('[data-id=memo]'); await page.waitForTimeout(400); if (await page.$('#g-ov')) await page.evaluate(() => document.querySelector('[data-act=gLater]').click());
    await page.evaluate(() => { const b = window.__bb; b.S.resId = 'm1'; b.S.res = null; b.S.resView = 'front'; b.S.screen = 'result'; b.render(); });
    await page.waitForFunction(() => document.querySelector('#res-cv')?.dataset.ready, null, { timeout: 30000 }).catch(() => { console.log(name, 'canvas nunca quedó listo:', document_note()); bad++; });
    await page.waitForTimeout(2500);
    const info = await page.evaluate(() => {
      const cv = document.querySelector('#res-cv'); const c = cv.getContext('2d'); const d = c.getImageData(0, 0, cv.width, cv.height).data;
      let red = 0, orange = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60) red++; else if (d[i] > 200 && d[i + 1] > 100 && d[i + 1] < 170 && d[i + 2] < 60) orange++; }
      return { w: cv.width, h: cv.height, ready: cv.dataset.ready, red, orange, rank: [...document.querySelectorAll('.rk-r b')].map((e) => e.textContent), post: [...document.querySelectorAll('.pst b')].map((e) => e.textContent), mus: [...document.querySelectorAll('.mu')].map((e) => e.textContent.trim()), warn: !!document.querySelector('.res-warn'), disc: document.querySelector('.res-disc')?.textContent, note: document.querySelector('#res-note')?.textContent };
    });
    console.log(name, JSON.stringify(info));
    if (withAi && (!info.ready || info.red + info.orange < 500 || !info.rank.length || !info.mus.length)) { bad++; console.log(name, 'FALLA: sin capa de calor / ranking / músculo'); }
    if (!withAi && (!info.warn || info.rank.length)) { bad++; console.log(name, 'FALLA: sin IA debe avisar y no mostrar ranking'); }
    await page.screenshot({ path: `${S}/res-${name}.png` });
    if (name === 'phone') { await page.evaluate(() => { document.querySelector('.res').scrollTo(0, 99999); }); await page.waitForTimeout(200); await page.screenshot({ path: `${S}/res-${name}-2.png` }); }
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
function document_note() { return ''; }
