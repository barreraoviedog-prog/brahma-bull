// PAREJA music (SPEC §16.14): the first song and every change are never a tema-entrada*. Needs t.mp3/t2.mp3 in $S.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const S = process.env.S; let bad = 0;
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } }); const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:4173/');
  const data = [fs.readFileSync(S + '/t.mp3').toString('base64'), fs.readFileSync(S + '/t2.mp3').toString('base64')];
  await p.evaluate(() => { const eq = { dumbbells: [4, 6].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
    for (const id of ['memo', 'jahziel']) localStorage.setItem('bb.profile.' + id, JSON.stringify({ id, goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' })); });
  await p.reload(); await p.waitForTimeout(600);
  await p.evaluate(async ([a, c]) => {
    const blob = (x) => new Blob([Uint8Array.from(atob(x), (y) => y.charCodeAt(0))], { type: 'audio/mpeg' });
    const put = (id, name, profile, d) => window.__bb.music.cache.put({ id, name, mimeType: 'audio/mpeg', modifiedTime: '1', profile }, blob(d));
    await put('mt', 'tema-entrada.mp3', 'memo', a); await put('jt', 'tema-entrada.mp3', 'jahziel', a);
    for (const [i, pr] of [[1, 'memo'], [2, 'memo'], [3, 'jahziel'], [4, 'jahziel']]) await put('s' + i, `Cancion ${i}.mp3`, pr, c);
  }, data);
  const titles = [];
  for (let i = 0; i < 10; i++) {
    await p.evaluate(() => { window.__bb.S.screen === 'select' || window.__bb.actions.switch(); });
    await p.waitForTimeout(300);
    await p.evaluate(() => window.__bb.actions.pickPair()); await p.waitForTimeout(900);
    titles.push(await p.textContent('#song-toast'));
  }
  for (let i = 0; i < 30; i++) { await p.keyboard.press('n'); await p.waitForTimeout(150); titles.push(await p.textContent('#song-toast')); }
  const themes = titles.filter((t) => /Tema de entrada|tema-entrada/i.test(t || ''));
  console.log('primeros 10:', titles.slice(0, 10).join(' | ')); console.log('temas de entrada sonados:', themes.length);
  if (themes.length || titles.slice(0, 10).some((t) => !t)) bad = 1; console.log(bad ? 'FALLA' : 'OK');
  await b.close(); process.exit(bad);
})();
