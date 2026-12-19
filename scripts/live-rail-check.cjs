const { chromium } = require('playwright-core');
const BASE = 'https://x13502239474-oss.github.io/new-oriental-visual-vocabulary-atlas/';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1707, height: 960 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '#/atlas?unit=1&page=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const before = await page.evaluate(() => {
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width) }; };
    return { pager: r('.pager'), grid: r('.word-grid'), pos: getComputedStyle(document.querySelector('.pager')).position, css: [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => r.cssText.includes('min-width: 1440px')); } catch { return false; } }) };
  });
  await page.locator('.pager button').last().click();
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ hash: location.hash, first: document.querySelector('.word-card .card-no')?.textContent.trim() }));
  const sw = await page.evaluate(async () => {
    const r = await Promise.race([navigator.serviceWorker.ready.then((r) => r), new Promise((res) => setTimeout(() => res(null), 15000))]);
    return r ? r.active?.scriptURL : null;
  });
  const caches = await page.evaluate(async () => await caches.keys());
  console.log(JSON.stringify({ before, after, sw, caches, errors }));
  await browser.close();
})();
