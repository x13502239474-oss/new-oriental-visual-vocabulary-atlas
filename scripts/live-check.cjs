const { chromium } = require('playwright-core');
const BASE = 'https://x13502239474-oss.github.io/new-oriental-visual-vocabulary-atlas/';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const home = await page.evaluate(() => ({
    title: document.title,
    ready: document.querySelector('.hero-mosaic-foot')?.innerText.replace(/\s+/g, ' '),
    sw: !!navigator.serviceWorker.controller,
  }));
  await page.goto(BASE + '#/atlas?unit=1&page=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const atlas = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.word-card')];
    return { cards: cards.length, imgs: cards.filter((c) => c.querySelector('img')).length };
  });
  await page.waitForTimeout(1500);
  const loaded = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('.word-card img')];
    return { total: imgs.length, ok: imgs.filter((i) => i.complete && i.naturalWidth > 0).length };
  });
  await page.goto(BASE + '#/word/u01-001', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const detail = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.innerText.trim(),
    hasVisual: !!document.querySelector('.detail-visual img'),
    cap: document.querySelector('.cap-right')?.innerText.trim(),
  }));
  console.log(JSON.stringify({ home, atlas, loaded, detail, errors: errors.slice(0, 5) }, null, 1));
  await page.screenshot({ path: 'audit/screens/live-home.png' });
  await browser.close();
})();
