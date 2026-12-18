const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on('console', (m) => console.log('[console]', m.type(), m.text()));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('requestfailed', (r) => console.log('[reqfail]', r.url(), r.failure()?.errorText));
  page.on('response', (r) => { if (r.url().includes('sw.js') || r.url().includes('manifest')) console.log('[resp]', r.status(), r.url()); });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load' });
  console.log('loaded');
  await page.waitForTimeout(1500);
  const info = await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.map((r) => ({ scope: r.scope, installing: r.installing?.state, waiting: r.waiting?.state, active: r.active?.state }));
  });
  console.log('regs after 1.5s:', JSON.stringify(info));
  const res = await Promise.race([
    page.evaluate(() => new Promise((resolve) => { navigator.serviceWorker.addEventListener('controllerchange', () => resolve('controllerchange')); setTimeout(() => resolve('timeout-5s'), 5000); })),
    new Promise((r) => setTimeout(() => r('outer-timeout'), 9000)),
  ]);
  console.log('wait:', res);
  const info2 = await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    const keys = await caches.keys();
    const out = {};
    for (const k of keys) { const c = await caches.open(k); out[k] = (await c.keys()).length; }
    return { regs: regs.map((r) => ({ scope: r.scope, installing: r.installing?.state, waiting: r.waiting?.state, active: r.active?.state })), keys, out, ctrl: Boolean(navigator.serviceWorker.controller) };
  });
  console.log('state:', JSON.stringify(info2));
  await browser.close();
})();
