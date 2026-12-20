// Rest-day "Plan de hoy" (SPEC §16.14): never empty, three options, EMPEZAR starts an animated exercise.
const { chromium } = require('playwright');
const S = process.env.S || '.'; let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch();
  for (const fecha of ['2026-12-20', '2026-12-24'])
  for (const [tag, vp] of [['tv', { width: 1920, height: 1080 }], ['ph', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: tag === 'ph' ? 2 : 1, isMobile: tag === 'ph', hasTouch: tag === 'ph' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:4173/#fecha=${fecha}`);
    await p.evaluate(() => { const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
      for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' })); });
    await p.reload(); await p.waitForTimeout(600);
    const txt = () => p.evaluate(() => document.querySelector('#stage').innerText.replace(/\s+/g, ' '));
    const scr = () => p.evaluate(() => window.__bb.S.screen);
    const firstAnimated = async () => { await p.waitForTimeout(500); return p.evaluate(() => !!document.querySelector('#stage video, #stage img.ex, #stage .anim video')) };
    for (const id of ['memo', 'jahziel']) {
      const L = `${fecha} ${tag} ${id}`;
      await p.goto(`http://localhost:4173/#fecha=${fecha}`); await p.reload(); await p.waitForTimeout(500);
      await p.click(`[data-id=${id}]`); await p.waitForTimeout(400);
      if (await p.$('#g-ov')) await p.evaluate(() => document.querySelector('[data-act=gLater]').click());
      const kind = await p.evaluate(() => window.__bb.S.today.day.kind);
      if (kind === 'training') { console.log(L, 'es día de fuerza, se omite'); continue; }
      // path A: seePlan (the buggy route), path B: actions.plan
      for (const path of ['seePlan', 'plan']) {
        await p.evaluate((a) => window.__bb.actions[a](), path);
        const t = await txt();
        ok(/descanso/i.test(t) && !/0 MIN/.test(t), `${L} ${path}: muestra descanso, no "0 MIN"`);
        ok(['MOVILIDAD SUAVE', 'ENTRENAR IGUAL', 'ELEGIR RUTINA'].every((x) => t.includes(x)), `${L} ${path}: 3 opciones`);
        ok(!(await p.$('[data-act=start]')), `${L} ${path}: sin EMPEZAR vacío`);
      }
      await p.screenshot({ path: `${S}/rest-${fecha}-${tag}-${id}.png` });
      for (const [opt, act] of [['MOVILIDAD', 'restMobility'], ['ENTRENAR IGUAL', 'restTrain'], ['ELEGIR', 'chooseRoutine']]) {
        await p.evaluate(() => window.__bb.actions.plan());
        await p.click(`[data-act=${act}]`); await p.waitForTimeout(200);
        if (act === 'chooseRoutine') { ok(await p.$('[data-act=pickRoutine]') != null, `${L}: lista de rutinas`); await p.click('[data-act=pickRoutine]'); await p.waitForTimeout(200); }
        const t = await txt(); const mm = t.match(/(\d+) min/i);
        ok(!!(await p.$('[data-act=start]')) && mm && +mm[1] > 0, `${L} ${opt}: EMPEZAR con ${mm && mm[1]} min`);
        if (opt === 'MOVILIDAD' && tag === 'ph') await p.screenshot({ path: `${S}/rest-plan-${fecha}-ph-${id}.png` });
        await p.click('[data-act=start]'); await p.waitForTimeout(700);
        ok((await scr()) === 'session', `${L} ${opt}: pantalla session`);
        ok(await firstAnimated(), `${L} ${opt}: primer ejercicio animado`);
        if (opt === 'MOVILIDAD') await p.screenshot({ path: `${S}/first-ex-${fecha}-${tag}-${id}.png` });
        await p.evaluate(() => window.__bb.actions.exit()); await p.waitForTimeout(200);
        await p.evaluate(() => { window.__bb.S.over = null; window.__bb.S.overKey = null; });
      }
    }
    // PAREJA
    {
      const L = `${fecha} ${tag} PAREJA`;
      await p.goto(`http://localhost:4173/#fecha=${fecha}`); await p.reload(); await p.waitForTimeout(500);
      await p.evaluate(() => window.__bb.actions.pickPair()); await p.waitForTimeout(300);
      await p.evaluate(() => window.__bb.actions.pairPlan());
      if ((await scr()) === 'pairRest') {
        const t = await txt(); ok(['MOVILIDAD SUAVE', 'ENTRENAR IGUAL', 'ELEGIR RUTINA'].every((x) => t.includes(x)), `${L}: 3 opciones`);
        for (const act of ['pairMobility', 'pairTrain', 'pairChoose']) {
          await p.evaluate(() => { window.__bb.S.screen = 'pairRest'; window.__bb.render(); });
          await p.click(`[data-act=${act}]`); await p.waitForTimeout(200);
          if (act === 'pairChoose') { await p.click('[data-act=pairPick]'); await p.waitForTimeout(300); }
          ok((await scr()) === 'pairPlan' && !!(await p.$('[data-act=startPair]')), `${L} ${act}: plan con EMPEZAR`);
          await p.click('[data-act=startPair]'); await p.waitForTimeout(700);
          ok((await scr()) === 'pairSession' && (await firstAnimated()), `${L} ${act}: primer ejercicio animado`);
          if (act === 'pairMobility') await p.screenshot({ path: `${S}/first-ex-${fecha}-${tag}-pareja.png` });
          await p.evaluate(() => window.__bb.actions.exit()); await p.waitForTimeout(200);
        }
      } else console.log(L, 'día de fuerza para ambos, se omite');
    }
    ok(errs.length === 0, `${fecha} ${tag}: sin errores de página ${errs.join('|')}`);
    await ctx.close();
  }
  await b.close(); console.log(fail ? `FALLAS: ${fail}` : 'TODO OK'); process.exit(fail ? 1 : 0);
})();
