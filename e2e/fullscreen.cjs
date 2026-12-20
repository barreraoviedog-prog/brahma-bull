// SPEC §16.15: once fullscreen, picking a profile / PROGRESO / EJERCICIOS / session never leaves it, never reloads, never goes portrait.
// Also: no cast button, 1920×1080 stage, video plays (TV screenshot). Needs `npx vite preview --port 4173`; S=<dir for screenshots>.
const { chromium } = require('playwright');
const S = process.env.S || '.'; let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const SEED = () => { const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
  for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' }));
  localStorage.setItem('bb.google.linked', '1'); }; // "linked before": the old code opened Google's popup on profile pick
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [tag, vp, mobile] of [['tv', { width: 1920, height: 1080 }, false], ['phone-landscape', { width: 844, height: 390 }, true], ['phone-portrait', { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    let popups = 0; ctx.on('page', () => popups++);
    await p.goto('http://localhost:4173/#fecha=2026-12-21'); await p.evaluate(SEED); await p.reload(); await p.waitForTimeout(700);
    await p.evaluate(() => { window.__marker = 'same-document'; });
    const fs = () => p.evaluate(() => !!document.fullscreenElement);
    const same = () => p.evaluate(() => window.__marker === 'same-document');
    ok(!(await p.$('[data-m=cast]')) && !(await p.$('#cast-ov')), `${tag}: sin botón de proyectar`);
    ok(!(await p.evaluate(() => !!document.querySelector('#stage.pt'))), `${tag}: sin diseño vertical`);
    await p.click('body', { position: { x: 5, y: 5 } }); await p.waitForTimeout(500); // FIRST touch → fullscreen
    ok(await fs(), `${tag}: primer toque → pantalla completa`);
    const step = async (name, fn) => { await p.evaluate(() => document.querySelector('#g-ov') && window.__bb.actions.gLater()); await fn(); await p.waitForTimeout(600); ok((await fs()) && (await same()), `${tag}: ${name}: sigue en pantalla completa, sin recarga`); };
    // solo MEMO
    await step('elegir perfil MEMO', () => p.click('[data-id=memo]'));
    await step('PROGRESO', () => p.click('[data-act=progress]')); await step('volver', () => p.evaluate(() => window.__bb.actions.progBack?.() ?? window.__bb.actions.switch()));
    await p.evaluate(() => window.__bb.actions.switch()); await p.waitForTimeout(300);
    await step('elegir perfil MEMO (2)', () => p.click('[data-id=memo]'));
    await step('EJERCICIOS', () => p.click('[data-act=plan]'));
    await step('EMPEZAR', () => p.click('[data-act=start]'));
    ok((await p.evaluate(() => window.__bb.S.screen)) === 'session', `${tag}: sesión iniciada`);
    if (tag === 'tv') {
      await p.waitForTimeout(6500); // intro 5 s → first work step
      const v = await p.evaluate(() => { const e = document.querySelector('.wcard video'); return e ? { t: e.currentTime, paused: e.paused, rs: e.readyState } : null; });
      console.log('video:', JSON.stringify(v)); ok(!!v && !v.paused && v.t > 0, 'tv: el video del ejercicio se reproduce'); await p.screenshot({ path: `${S}/tv-ejercicio-video.png` });
    }
    // PAREJA
    await p.evaluate(() => { window.__bb.actions.exit(); window.__bb.actions.switch(); }); await p.waitForTimeout(300);
    await step('PAREJA', () => p.click('[data-act=pickPair]'));
    await step('PROGRESO pareja', () => p.click('[data-act=pairProgress]')); await p.evaluate(() => window.__bb.actions.pairBack()); await p.waitForTimeout(300);
    await step('EJERCICIOS pareja', () => p.click('[data-act=pairPlan]'));
    await step('EMPEZAR JUNTOS', () => p.click('[data-act=startPair]'));
    ok((await p.evaluate(() => window.__bb.S.screen)) === 'pairSession', `${tag}: sesión pareja iniciada`);
    ok(popups === 0, `${tag}: ningún popup (Google) abierto`);
    // leave fullscreen → discreet button shows; button brings it back
    await p.evaluate(() => document.exitFullscreen()); await p.waitForTimeout(400);
    ok(await p.evaluate(() => { const e = document.querySelector('#fs-btn'); return !!e && !e.hidden; }), `${tag}: botón ⛶ Pantalla completa visible al salir`);
    await p.click('#fs-btn'); await p.waitForTimeout(400); ok(await fs(), `${tag}: el botón vuelve a pantalla completa`);
    ok(errs.length === 0, `${tag}: sin errores ${errs.join('|')}`);
    await ctx.close();
  }
  await b.close(); console.log(fail ? `FALLAS: ${fail}` : 'TODO OK'); process.exit(fail ? 1 : 0);
})();
