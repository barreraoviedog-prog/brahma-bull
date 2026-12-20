const { chromium } = require('playwright');
(async () => {
  const S = process.env.S || '.'; const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); let bad = 0;
  page.on('pageerror', (e) => { console.log('ERR', e.message); bad++; });
  await page.goto('http://localhost:4173/'); await page.waitForTimeout(600);
  await page.click('[data-act=settings]'); await page.waitForTimeout(300); await page.click('[data-act=firstSteps]'); await page.waitForTimeout(800);
  console.log(await page.$$eval('.fs', (l) => l.map((e) => e.className + ' ' + e.querySelector('b').textContent)));
  await page.screenshot({ path: `${S}/firststeps.png` }); await b.close(); process.exit(bad ? 1 : 0);
})();
