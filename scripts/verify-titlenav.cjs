const { chromium } = require('playwright-core');
const path = require('path');
const BASE = 'http://127.0.0.1:4173/';
const WORD = '#/word/u01-002';
const dir = path.join(__dirname, '..', 'audit', 'screens');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const results = [];

  // Wide viewport: pager should sit to the RIGHT of the title row, vertically stacked.
  for (const vw of [1707, 1440, 1200]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(BASE + WORD, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const row = document.querySelector('.detail-title-row');
      const main = document.querySelector('.detail-title-main');
      const pager = document.querySelector('.detail-pager');
      const word = document.querySelector('.detail-word');
      const rb = row.getBoundingClientRect();
      const mb = main.getBoundingClientRect();
      const pb = pager.getBoundingClientRect();
      const wb = word.getBoundingClientRect();
      return {
        rowDir: getComputedStyle(row).flexDirection,
        pagerDir: getComputedStyle(pager).flexDirection,
        pagerRightOfWord: pb.left >= wb.right - 2,
        pagerInTitleRow: pb.top >= rb.top - 2 && pb.bottom <= rb.bottom + 2,
        pagerTop: Math.round(pb.top),
        wordTop: Math.round(wb.top),
        hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      };
    });
    results.push({ vw, ...m });
    if (vw === 1707) await page.screenshot({ path: path.join(dir, 'titlenav-wide.png') });
    await ctx.close();
  }

  // Narrow viewport: pager should drop BELOW the title, horizontally (two columns).
  for (const vw of [980, 390]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(BASE + WORD, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const row = document.querySelector('.detail-title-row');
      const pager = document.querySelector('.detail-pager');
      const word = document.querySelector('.detail-word');
      const pb = pager.getBoundingClientRect();
      const wb = word.getBoundingClientRect();
      return {
        rowDir: getComputedStyle(row).flexDirection,
        pagerDir: getComputedStyle(pager).flexDirection,
        pagerBelowWord: pb.top >= wb.bottom - 2,
        pagerTop: Math.round(pb.top),
        wordBottom: Math.round(wb.bottom),
        hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      };
    });
    results.push({ vw, ...m });
    if (vw === 390) await page.screenshot({ path: path.join(dir, 'titlenav-mobile.png') });
    await ctx.close();
  }

  // Click-through on wide: next link still navigates.
  {
    const ctx = await browser.newContext({ viewport: { width: 1707, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(BASE + WORD, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const nextHref = await page.getAttribute('.detail-pager a.next', 'href');
    await page.click('.detail-pager a.next');
    await page.waitForTimeout(400);
    const hash = await page.evaluate(() => location.hash);
    results.push({ vw: 'click', nextHref, landed: hash });
    await ctx.close();
  }

  await browser.close();
  console.log(JSON.stringify(results, null, 2));

  // Assertions
  const wide = results.filter((r) => [1707, 1440, 1200].includes(r.vw));
  const narrow = results.filter((r) => [980, 390].includes(r.vw));
  const ok =
    wide.every((r) => r.rowDir === 'row' && r.pagerDir === 'column' && r.pagerRightOfWord && r.pagerInTitleRow && !r.hOverflow) &&
    narrow.every((r) => r.rowDir === 'column' && r.pagerDir === 'row' && r.pagerBelowWord && !r.hOverflow) &&
    results.find((r) => r.vw === 'click').landed === '#/word/u01-003';
  console.log(ok ? 'ALL PASS' : 'FAIL');
  process.exit(ok ? 0 : 1);
})();
