// Monday session (MEMO and JAHZIEL): every exercise must show a real animation (no silhouette). Usage: S=<shots dir> node e2e/monday.cjs
const { chromium } = require('playwright');
(async () => {
  const S = process.env.S || '.';
  const b = await chromium.launch();
  let bad = 0;
  for (const who of ['memo', 'jahziel']) {
    const page = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
    page.on('pageerror', (e) => { console.log('ERR', e.message); bad++; });
    await page.goto('http://localhost:4173/#fecha=2026-12-21'); await page.waitForTimeout(300);
    await page.evaluate(() => {
      const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
      for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' }));
    });
    await page.reload(); await page.waitForTimeout(800);
    await page.click(`[data-id=${who}]`); await page.waitForTimeout(500); if (await page.$('#g-ov')) await page.click('[data-act=gLater]'); await page.click('[data-act=plan]'); await page.waitForTimeout(300);
    const thumbs = await page.$$eval('.plan-list .row .th', (els) => els.map((e) => !!e.querySelector('img') && !e.querySelector('svg')));
    console.log(who, 'plan: miniaturas con imagen', thumbs.filter(Boolean).length, 'de', thumbs.length);
    bad += thumbs.filter((x) => !x).length;
    await page.screenshot({ path: `${S}/mon-${who}-plan.png` });
    await page.click('[data-act=start]');
    const seen = new Set(); let shot = 0;
    for (let i = 0; i < 80; i++) {
      await page.waitForTimeout(80);
      const st = await page.evaluate(() => ({ screen: window.__bb.S.screen, sil: !!document.querySelector('#stage .sil'), anim: !!document.querySelector('#stage .anim'),
        name: document.querySelector('#stage .ex-name, #stage .exname, #stage .nm')?.textContent?.trim() ?? '', idx: window.__bb.S.sess ? window.__bb.S.sess.idx ?? null : null }));
      if (st.screen !== 'session') break;
      if (st.sil) { bad++; console.log(who, 'SILUETA en', st.name); }
      if (st.anim && shot < 2 && !seen.has(st.name)) { seen.add(st.name); await page.screenshot({ path: `${S}/mon-${who}-ex${shot++}.png` }); }
      await page.keyboard.press('ArrowRight'); // skip
    }
    console.log(who, 'sesión recorrida; siluetas encontradas:', bad);
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
