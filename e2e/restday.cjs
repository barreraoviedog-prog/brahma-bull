const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  page.on('pageerror', e => console.log('ERR', e.message));
  await page.goto('http://localhost:4173/#fecha=2026-12-27'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
    for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: id==='memo'?{pecho:1.5,espalda:1.5}:{gluteos:1.5}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' }));
  });
  await page.reload(); await page.waitForTimeout(800);
  const S = process.env.S; const shot = async (n) => { await page.waitForTimeout(300); await page.screenshot({ path: `${S}/r-${n}.png` }); };
  await page.click('[data-id=memo]'); await page.waitForTimeout(500); await shot('home');
  console.log('botones', await page.$$eval('#stage .home-right .bigbtn', e => e.map(x => x.textContent)));
  await page.click('[data-act=plan]'); await shot('restPlan');
  await page.click('[data-act=restMobility]'); await shot('mobility');
  console.log('screen', await page.evaluate(() => window.__bb.S.screen), await page.$$eval('.row .nm', e => e.length), await page.textContent('.plan-head h2'));
  await page.keyboard.press('Escape'); await page.click('[data-act=plan]'); await page.click('[data-act=restTrain]'); await shot('train');
  console.log('train', await page.textContent('.plan-head h2'));
  // pair
  await page.evaluate(() => { window.__bb.actions.switch(); window.__bb.actions.pickPair(); }); await page.waitForTimeout(300); await shot('pairHome');
  console.log('pair btns', await page.$$eval('#stage .home-right .bigbtn', e => e.map(x => x.textContent)));
  await page.click('[data-act=pairPlan]'); await shot('pairRest');
  await page.click('[data-act=pairMobility]'); await shot('pairMob');
  console.log('pairscreen', await page.evaluate(() => window.__bb.S.screen));
  await b.close();
})();
