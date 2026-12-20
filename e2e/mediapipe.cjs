// Regression: real MediaPipe (GPU delegate) must answer with a verdict, never abort. See src/analysis/mediapipe.ts. Needs `vite preview` on 4173.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const page = await (await b.newContext()).newPage();
  await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);
  for (const filter of ['none', 'saturate(.2)', 'grayscale(1)', 'saturate(.5)']) {
    const r = await page.evaluate(async (filter) => {
      const src = await createImageBitmap(await (await fetch('assets/brand/card-memo.jpg')).blob());
      const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d'); g.filter = filter; g.drawImage(src, 0, 0);
      const bm = await createImageBitmap(cv); const x = await window.__bb.measurePhoto(bm, 'front'); return JSON.stringify(x.verdict.reasons.map((r) => r.code));
    }, filter);
    console.log(filter, r);
  }
  await b.close();
})();
