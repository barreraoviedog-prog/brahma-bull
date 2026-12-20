// Phone portrait (390x844): select, home, plan, session (work+rest), rest day, done, pair home. Usage: S=<dir> node e2e/phone.cjs
const { chromium } = require('playwright');
(async () => {
  const S = process.env.S || '.';
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); let bad = 0;
  page.on('pageerror', (e) => { console.log('ERR', e.message); bad++; });
  const seed = () => page.evaluate(() => {
    const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
    for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' }));
  });
  const shot = (n) => page.screenshot({ path: `${S}/ph-${n}.png` });
  const overflow = () => page.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return { pt: document.querySelector('#stage').classList.contains('pt'), w: Math.round(s.width), h: Math.round(s.height) }; });
  await page.goto('http://localhost:4173/#fecha=2026-12-21'); await seed(); await page.reload(); await page.waitForTimeout(800);
  console.log('select', await overflow()); await shot('1-select');
  await page.tap('[data-id=memo]'); await page.waitForTimeout(500); if (await page.$('#g-ov')) await page.tap('[data-act=gLater]');
  await shot('2-home');
  await page.tap('[data-act=plan]'); await page.waitForTimeout(300); await shot('3-plan');
  await page.tap('[data-act=start]'); await page.waitForTimeout(1500); await shot('4-intro');
  await page.evaluate(() => window.__bb.S.sess && 0);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); }
  await shot('5-session');
  const hit = await page.evaluate(() => { const r = [...document.querySelectorAll('#stage .btn, #stage .listo, #stage .plus')].map((e) => { const b = e.getBoundingClientRect(); return [e.className, Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }); return r; });
  console.log('buttons (css px, viewport 390x844):', JSON.stringify(hit));
  for (const r of hit) if (r[1] < 0 || r[3] > 390 || r[4] > 844) { bad++; console.log('FUERA DE PANTALLA', r); }
  // finish quickly
  await page.evaluate(() => window.__bb.actions.exit && window.__bb.actions.exit());
  await page.waitForTimeout(400); await shot('6-after-exit');
  // rest day (Sunday)
  await page.goto('http://localhost:4173/#fecha=2026-12-27'); await page.reload(); await page.waitForTimeout(800);
  await page.tap('[data-id=jahziel]'); await page.waitForTimeout(400); if (await page.$('#g-ov')) await page.tap('[data-act=gLater]');
  await page.tap('[data-act=plan]'); await page.waitForTimeout(300); await shot('7-rest');
  await page.goto('http://localhost:4173/#fecha=2026-12-21'); await page.reload(); await page.waitForTimeout(800);
  await page.tap('[data-act=pickPair]'); await page.waitForTimeout(400); if (await page.$('#g-ov')) await page.tap('[data-act=gLater]'); await shot('8-pair-home');
  await b.close(); process.exit(bad ? 1 : 0);
})();
