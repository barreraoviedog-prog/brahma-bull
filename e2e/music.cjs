const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const S = process.env.S;
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } }); const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(500);
  const mp3 = fs.readFileSync(S + '/t.mp3').toString('base64'), mp3b = fs.readFileSync(S + '/t2.mp3').toString('base64');
  // 1) no music: pick profile -> connect notice
  await p.evaluate(() => {
    const eq = { dumbbells: [4,6,8,10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] };
    localStorage.setItem('bb.profile.memo', JSON.stringify({ id: 'memo', goal: 'g', emphasis: {}, level: 'intermedio', heightCm: 170, equipment: eq, onboardedAt: '2026-12-01' }));
  });
  await p.reload(); await p.waitForTimeout(600);
  await p.click('[data-id=memo]'); await p.waitForTimeout(800);
  console.log('aviso conectar:', await p.$('#g-ov') ? 'sí' : 'NO');
  await p.screenshot({ path: S + '/m-connect.png' });
  console.log('barra de sonido en DOM:', await p.$$eval('.mp-vol,.mp-bar,[data-m=toggle]', e => e.length));
  await p.click('[data-act=gLater]');
  // 2) with music in cache
  await p.evaluate(async ([a, c]) => {
    const toBlob = (b64) => new Blob([Uint8Array.from(atob(b64), x => x.charCodeAt(0))], { type: 'audio/mpeg' });
    const put = (id, name) => window.__bb.music.cache.put({ id, name, mimeType: 'audio/mpeg', modifiedTime: '1', profile: 'memo' }, toBlob(id === 't' ? a : c));
    await put('t', 'tema-entrada.mp3'); await put('s1', 'Cancion Uno.MP3'); await put('s2', 'Cancion Dos.mp3');
  }, [mp3, mp3b]);
  await p.click('[data-act=switch]'); await p.waitForTimeout(300);
  const t0 = Date.now();
  await p.click('[data-id=memo]');
  await p.waitForFunction(() => [...document.querySelectorAll('audio')].some(a => !a.paused && a.currentTime > 0) || document.getElementById('song-toast')?.classList.contains('show'), null, { timeout: 5000 });
  console.log('suena en ms:', Date.now() - t0, 'toast:', await p.textContent('#song-toast'));
  await p.screenshot({ path: S + '/m-playing.png' });
  await p.keyboard.press('n'); await p.waitForTimeout(600);
  console.log('tras N:', await p.textContent('#song-toast'));
  await p.keyboard.press('m'); await p.waitForTimeout(300);
  console.log('tras M:', await p.textContent('#song-toast'));
  await p.keyboard.press('m');
  await p.evaluate(() => window.__bb.actions.settings()); await p.waitForTimeout(600);
  await p.screenshot({ path: S + '/m-settings.png' });
  await b.close();
})();
