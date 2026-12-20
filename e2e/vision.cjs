// BULL VISION e2e: menu → camera (Chromium fake device) → model loads → manual correction → end → saved → history; camera is off after ending.
// Usage: S=<dir> node e2e/vision.cjs   (needs `npx vite preview --port 4173`)
const { chromium } = require('playwright');
(async () => {
  const S = process.env.S || '.'; let bad = 0; const ok = (c, m) => { console.log(c ? 'OK ' : 'FALLA', m); if (!c) bad++; };
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, permissions: ['camera'] });
  const page = await ctx.newPage(); page.on('pageerror', (e) => { console.log('ERR', e.message); bad++; });
  const logs = []; page.on('console', (m) => logs.push(m.text()));
  await page.goto('http://localhost:4173/#fecha=2026-12-21');
  await page.evaluate(() => { const eq = { dumbbells: [8].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
    for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' })); });
  await page.reload(); await page.waitForTimeout(800);
  await page.click('[data-id=memo]'); await page.waitForTimeout(400);
  if (await page.$('#g-ov')) await page.evaluate(() => document.querySelector('[data-act=gLater]').click());
  await page.screenshot({ path: `${S}/v-home.png` });
  await page.click('[data-act=vision]'); await page.waitForSelector('#vis-root');
  await page.screenshot({ path: `${S}/v-menu.png` });
  await page.click('[data-vis=prep][data-ex=sentadilla]'); await page.screenshot({ path: `${S}/v-prep.png` }); await page.click('[data-vis=start]');
  await page.waitForFunction(() => /fps/.test(document.querySelector('#v-stat')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
  const stat = await page.textContent('#v-stat'); console.log('estado:', stat, '| fase:', await page.textContent('#v-ph'));
  ok(/fps/.test(stat), 'el modelo carga y el bucle de cámara corre');
  ok(await page.evaluate(() => !!document.querySelector('#vis-root video').srcObject), 'cámara encendida durante la serie');
  await page.screenshot({ path: `${S}/v-live.png` });
  await page.click('[data-vis=cal]'); await page.waitForFunction(() => /No se pudo calibrar/.test(document.querySelector('#v-cal')?.textContent || ''), null, { timeout: 30000 }).then(() => ok(true, 'calibrar sin persona a la vista se rechaza y no cambia los umbrales'), () => ok(false, 'calibración sin persona debía rechazarse'));
  await page.click('[data-vis=adj][data-d="1"]'); await page.click('[data-vis=adj][data-d="1"]'); await page.click('[data-vis=adj][data-d="1"]'); await page.click('[data-vis=adj][data-d="-1"]');
  ok((await page.textContent('#v-n')) === '2', 'corrección manual +3 −1 = 2');
  let tracks = await page.evaluate(() => { window.__t = document.querySelector('#vis-root video').srcObject.getTracks(); return window.__t.length; });
  await page.click('[data-vis=end]'); await page.waitForSelector('.vis-big');
  ok(await page.evaluate(() => window.__t.every((t) => t.readyState === 'ended')), 'la cámara se apaga al terminar (pistas en "ended")');
  ok((await page.textContent('.vis-big')).trim() === '2', 'resumen muestra 2 repeticiones');
  await page.screenshot({ path: `${S}/v-summary.png` });
  await page.click('[data-vis=history]'); await page.waitForSelector('.vis-r');
  ok(/Sentadilla/i.test(await page.textContent('.vis-list')), 'el resultado quedó guardado y se ve en "Mis resultados"');
  await page.screenshot({ path: `${S}/v-history.png` });
  // Back closes overlay; manual mode saves too
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); ok(!!(await page.$('#vis-root')), 'Atrás vuelve al menú de visión (no cierra todo)');
  await page.click('[data-vis=history]').catch(() => {}); await page.click('[data-vis=menu]'); await page.click('[data-vis=prep][data-ex=curl]'); await page.click('[data-vis=manual]'); await page.click('[data-vis=adj][data-d="1"]'); await page.keyboard.press('Escape'); await page.waitForSelector('.vis-big');
  ok((await page.textContent('.vis-big')).trim() === '1', 'conteo manual (sin cámara) guarda 1');
  await page.click('[data-vis=close]'); await page.waitForTimeout(200); ok(!(await page.$('#vis-root')), 'Cerrar vuelve a la app');
  // memo/jahziel separated
  const n = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('bb-memory'); r.onsuccess = () => { const t = r.result.transaction('visionSessions').objectStore('visionSessions').getAll(); t.onsuccess = () => res(t.result.map((x) => x.profile + ':' + x.exercise + ':' + x.reps)); }; }));
  console.log('guardado:', JSON.stringify(n)); ok(n.length === 2 && n.every((x) => x.startsWith('memo:')), 'dos registros, ambos de MEMO');
  console.log(bad ? `FALLAS: ${bad}` : 'TODO OK'); await b.close(); process.exit(bad ? 1 : 0);
})();
