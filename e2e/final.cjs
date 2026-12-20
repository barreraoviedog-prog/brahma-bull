// Final verification (item 7): menus in 3 modes, Sunday rest options, Monday session with animation per exercise, at 1920x1080 and 390x844.
// Usage: S=<dir> node e2e/final.cjs
const { chromium } = require('playwright');
(async () => {
  const S = process.env.S || '.'; const b = await chromium.launch(); let bad = 0;
  for (const [tag, vp] of [['tv', { width: 1920, height: 1080 }], ['ph', { width: 390, height: 844 }]]) {
    const phone = tag === 'ph';
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
    const page = await ctx.newPage(); page.on('pageerror', (e) => { console.log('ERR', e.message); bad++; });
    const seed = () => page.evaluate(() => { const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
      for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' })); });
    const go = async (date) => { await page.goto(`http://localhost:4173/#fecha=${date}`); await seed(); await page.reload(); await page.waitForTimeout(700); };
    const later = async () => { await page.waitForTimeout(350); if (await page.$('#g-ov')) await page.evaluate(() => document.querySelector('[data-act=gLater]').click()); };
    const btns = () => page.$$eval('#stage button[data-act]', (e) => e.filter((x) => x.offsetParent).map((x) => x.textContent.trim().replace(/\s+/g, ' ')));
    // 1) menus in the 3 modes (Monday)
    await go('2026-12-21');
    for (const [name, sel] of [['memo', '[data-id=memo]'], ['jahziel', '[data-id=jahziel]'], ['pareja', '[data-act=pickPair]']]) {
      await page.click(sel); await later();
      const t = await btns(); const ok = t.some((x) => /^PROGRESO/.test(x)) && t.some((x) => /^EJERCICIOS/.test(x)) && !t.some((x) => /DESCANSO/.test(x));
      console.log(tag, 'menú', name, ok ? 'OK' : 'FALLA', JSON.stringify(t.slice(0, 4))); if (!ok) bad++;
      await page.screenshot({ path: `${S}/f-${tag}-menu-${name}.png` });
      await page.evaluate(() => window.__bb.actions.switch()); await page.waitForTimeout(250);
    }
    // 2) Sunday: rest options (never empty, never 0 MIN)
    await go('2026-12-27');
    await page.click('[data-id=memo]'); await later(); await page.click('[data-act=plan]'); await page.waitForTimeout(300);
    const rest = await page.textContent('#stage'); const okRest = /descanso/i.test(rest) && /MOVILIDAD SUAVE/.test(rest) && /ENTRENAR IGUAL/.test(rest) && !/0 MIN/.test(rest);
    console.log(tag, 'domingo', okRest ? 'OK' : 'FALLA'); if (!okRest) bad++; await page.screenshot({ path: `${S}/f-${tag}-domingo.png` });
    await page.click('[data-act=restTrain]'); await page.waitForTimeout(300); await page.screenshot({ path: `${S}/f-${tag}-domingo-entrenar.png` });
    // 3) Monday full session: animation/image in every exercise
    for (const who of ['memo', 'jahziel']) {
      await go('2026-12-21'); await page.click(`[data-id=${who}]`); await later(); await page.click('[data-act=plan]'); await page.waitForTimeout(300);
      const thumbs = await page.$$eval('.plan-list .row .th', (e) => e.map((x) => (!!x.querySelector('img, video')) && !x.querySelector('svg'))); const okT = thumbs.length > 0 && thumbs.every(Boolean);
      if (who === 'memo') await page.screenshot({ path: `${S}/f-${tag}-plan-${who}.png` });
      await page.click('[data-act=start]'); const seen = new Set(); let sil = 0, shot = 0;
      for (let i = 0; i < 90; i++) {
        await page.waitForTimeout(70);
        const st = await page.evaluate(() => ({ screen: window.__bb.S.screen, sil: !!document.querySelector('#stage .sil'), name: document.querySelector('#stage .exname')?.textContent?.trim() ?? '', img: !!document.querySelector('#stage .wcard .anim img, #stage .wcard .anim video') }));
        if (st.screen !== 'session') break; if (st.sil || !st.img) { sil++; console.log('  sin animación en', st.name); }
        if (st.name && !seen.has(st.name)) { seen.add(st.name); if (shot < 2 && who === 'memo') await page.screenshot({ path: `${S}/f-${tag}-sesion-${shot++}.png` }); }
        await page.keyboard.press('ArrowRight');
      }
      console.log(tag, 'lunes', who, `plan ${thumbs.filter(Boolean).length}/${thumbs.length} con imagen; ejercicios vistos ${seen.size}; sin animación ${sil}`, okT && sil === 0 && seen.size >= 8 ? 'OK' : 'FALLA'); if (!(okT && sil === 0 && seen.size >= 8)) bad++;
    }
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
