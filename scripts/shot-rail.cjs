const { chromium } = require('playwright-core');
const path = require('path');
const BASE = 'http://127.0.0.1:4173/';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  for (const [name, w, h] of [['1707', 1707, 960], ['2560', 2560, 1300], ['1366', 1366, 900]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    for (const [tag, hash] of [['atlas-p1', '#/atlas?unit=1&page=1'], ['library', '#/library']]) {
      await page.goto(BASE + hash, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      const info = await page.evaluate(() => {
        const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
        return { vw: innerWidth, sw: document.documentElement.scrollWidth, grid: r('.word-grid, .lib-table'), pager: r('.pager'), pos: getComputedStyle(document.querySelector('.pager')).position };
      });
      console.log(name, tag, JSON.stringify(info));
      await page.screenshot({ path: path.join('audit', 'screens', `rail-${name}-${tag}.png`) });
    }
    // scrolled state for atlas at wide
    if (w >= 1440) {
      await page.goto(BASE + '#/atlas?unit=1&page=1', { waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      await page.evaluate(() => window.scrollTo(0, 700));
      await page.waitForTimeout(300);
      const after = await page.evaluate(() => { const b = document.querySelector('.pager').getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.h) }; });
      console.log(name, 'scrolled pager', JSON.stringify(after));
      await page.screenshot({ path: path.join('audit', 'screens', `rail-${name}-atlas-scrolled.png`) });
    }
    await ctx.close();
  }
  await browser.close();
})();
