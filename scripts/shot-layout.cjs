const { chromium } = require('playwright-core');
const path = require('path');
const BASE = 'http://127.0.0.1:4173/';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  for (const [name, w, h] of [['1366', 1366, 900], ['1920', 1920, 1080]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    for (const [tag, hash] of [['atlas-p1', '#/atlas?unit=1&page=1'], ['atlas-p3', '#/atlas?unit=1&page=3'], ['library', '#/library']]) {
      await page.goto(BASE + hash, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      const info = await page.evaluate(() => {
        const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height) }; };
        return { docH: document.documentElement.scrollHeight, vw: innerWidth, grid: r('.word-grid'), pager: r('.pager'), wrap: r('.wrap'), lastCard: r('.word-grid .word-card:last-child') };
      });
      console.log(name, tag, JSON.stringify(info));
      await page.screenshot({ path: path.join('audit', 'screens', `layout-${name}-${tag}.png`), fullPage: true });
    }
    await ctx.close();
  }
  await browser.close();
})();
