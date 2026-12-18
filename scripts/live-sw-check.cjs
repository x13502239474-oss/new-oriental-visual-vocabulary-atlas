const { chromium } = require('playwright-core');
const BASE = 'https://x13502239474-oss.github.io/new-oriental-visual-vocabulary-atlas/';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const reg = await page.evaluate(async () => {
    const r = await Promise.race([
      navigator.serviceWorker.ready.then((r) => ({ scope: r.scope, active: r.active?.scriptURL })),
      new Promise((res) => setTimeout(() => res(null), 20000)),
    ]);
    return r;
  });
  await page.reload({ waitUntil: 'networkidle' });
  const ctrl = await page.evaluate(() => !!navigator.serviceWorker.controller);
  const cacheKeys = await page.evaluate(async () => {
    const keys = await caches.keys();
    const c = await caches.open(keys[0]);
    return { keys, count: (await c.keys()).length };
  });
  console.log(JSON.stringify({ reg, ctrl, cacheKeys }));
  await browser.close();
})();
