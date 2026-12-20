// If a TV's <video> cannot play, the animated WebP takes over within ~3 s (SPEC §16.15).
const { chromium } = require('playwright'); let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } }); const p = await ctx.newPage();
  await ctx.route('**/exercises/vid/*.mp4', (r) => r.abort()); // the TV cannot load videos
  await p.goto('http://localhost:4173/#fecha=2026-12-21');
  await p.evaluate(() => { const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
    for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' })); });
  await p.reload(); await p.waitForTimeout(600);
  await p.click('[data-id=jahziel]'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#g-ov') && window.__bb.actions.gLater());
  await p.click('[data-act=plan]'); await p.click('[data-act=start]'); await p.waitForTimeout(5800);
  const r = await p.evaluate(() => ({ vid: !!document.querySelector('.wcard video'), img: document.querySelector('.wcard .anim.gif img')?.getAttribute('src') }));
  ok(!r.vid && /exercises\/webp\/.+\.webp$/.test(r.img || ''), `fallback a WebP animado: ${JSON.stringify(r)}`);
  const loaded = await p.evaluate(() => { const i = document.querySelector('.wcard .anim.gif img'); return i && i.complete && i.naturalWidth > 0; });
  ok(!!loaded, 'el WebP carga'); await p.screenshot({ path: `${process.env.S || '.'}/tv-fallback-webp.png` });
  await b.close(); process.exit(fail ? 1 : 0);
})();
