// E2E: wide-screen pagination rail beside the word grid / library table.
// Local server expected at http://127.0.0.1:4173/ (npm run serve).
const { chromium } = require('playwright-core');
const path = require('path');
const BASE = 'http://127.0.0.1:4173/';
const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond), detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  :: ' + detail : ''}`);
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];

  async function open(width, height, hash) {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
    await page.goto(BASE + hash, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    return { ctx, page };
  }
  const geo = (page) => page.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const pager = document.querySelector('.pager');
    return {
      pager: r('.pager'), grid: r('.word-grid, .lib-table'),
      pos: pager ? getComputedStyle(pager).position : null,
      dir: pager ? getComputedStyle(pager).flexDirection : null,
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      headerH: Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
    };
  });

  // ---------- 1707 CSS px (2560px monitor at 150% scaling) ----------
  {
    const { ctx, page } = await open(1707, 960, '#/atlas?unit=1&page=1');
    const g = await geo(page);
    check('atlas pager is sticky at 1707px', g.pos === 'sticky', g.pos);
    check('atlas pager is a vertical column', g.dir === 'column', g.dir);
    check('atlas pager sits right of the grid, not below', g.pager.x >= g.grid.x + g.grid.w + 10 && g.pager.y <= g.grid.y + 4, JSON.stringify({ pager: g.pager, grid: g.grid }));
    check('atlas pager fits viewport with no horizontal overflow', g.pager.x + g.pager.w <= g.cw && g.sw <= g.cw + 1, `right=${g.pager.x + g.pager.w} cw=${g.cw} sw=${g.sw}`);
    check('atlas pager starts at top of first word row', Math.abs(g.pager.y - g.grid.y) <= 6, `pager=${g.pager.y} grid=${g.grid.y}`);

    // Click the down arrow (last button) to go to page 2.
    await page.locator('.pager button').last().click();
    await page.waitForTimeout(400);
    const p2 = await page.evaluate(() => ({
      hash: location.hash,
      firstNo: document.querySelector('.word-card .card-no')?.textContent.trim(),
      active: document.querySelector('.pager button.is-active')?.textContent.trim(),
    }));
    check('down arrow advances atlas to page 2', /page=2/.test(p2.hash) && p2.firstNo === '21' && p2.active === '02', JSON.stringify(p2));

    // Click page 3 via the rail, then up arrow back to page 2.
    await page.locator('.pager button:not([aria-label])[data-page="3"]').click();
    await page.waitForTimeout(350);
    const p3 = await page.evaluate(() => ({ hash: location.hash, firstNo: document.querySelector('.word-card .card-no')?.textContent.trim() }));
    check('rail page number switches to page 3', /page=3/.test(p3.hash) && p3.firstNo === '41', JSON.stringify(p3));
    await page.locator('.pager button').first().click();
    await page.waitForTimeout(350);
    check('up arrow returns to page 2', /page=2/.test(await page.evaluate(() => location.hash)));

    // Sticky while scrolling.
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForTimeout(350);
    const sticky = await page.evaluate(() => ({ y: Math.round(document.querySelector('.pager').getBoundingClientRect().y), header: Math.round(document.querySelector('.topbar').getBoundingClientRect().height) }));
    check('pager stays below sticky header while scrolling', sticky.y >= sticky.header - 2 && sticky.y <= sticky.header + 40, JSON.stringify(sticky));
    await ctx.close();
  }

  // ---------- Library at 1707px ----------
  {
    const { ctx, page } = await open(1707, 960, '#/library');
    const g = await geo(page);
    check('library pager is sticky vertical rail', g.pos === 'sticky' && g.dir === 'column', `${g.pos}/${g.dir}`);
    check('library pager sits beside the table', g.pager.x >= g.grid.x + g.grid.w + 10 && g.pager.y <= g.grid.y + 4, JSON.stringify({ pager: g.pager, grid: g.grid }));
    const libBefore = await page.evaluate(() => document.querySelector('.lib-row:not(.lib-head) .lib-word b')?.textContent.trim());
    await page.locator('.pager button').last().click();
    await page.waitForTimeout(400);
    const lib = await page.evaluate(() => ({
      first: document.querySelector('.lib-row:not(.lib-head) .lib-word b')?.textContent.trim(),
      summary: document.querySelector('.lib-summary')?.innerText.replace(/\s+/g, ' '),
    }));
    check('library down arrow advances to page 2', lib.first !== libBefore && /PAGE 02 \/ 47/.test(lib.summary), JSON.stringify({ libBefore, ...lib }));
    // Many-page search: rail must stay inside the viewport.
    await page.locator('#lib-search').fill('a');
    await page.waitForTimeout(500);
    const many = await geo(page);
    check('many-page rail stays within viewport height', many.pager.y >= 0 && many.pager.y + many.pager.h <= 960, JSON.stringify(many.pager));
    check('many-page search has no horizontal overflow', many.sw <= many.cw + 1, `sw=${many.sw} cw=${many.cw}`);
    await ctx.close();
  }

  // ---------- Breakpoints: 1440 rail, 1439 legacy bottom, 1366 bottom, 390 mobile ----------
  for (const [w, h, expect] of [[1440, 900, 'sticky'], [1439, 900, 'static'], [1366, 900, 'static'], [390, 844, 'static']]) {
    const { ctx, page } = await open(w, h, '#/atlas?unit=1&page=1');
    const g = await geo(page);
    check(`pager position at ${w}px = ${expect}`, g.pos === expect, `${g.pos} (${JSON.stringify(g.pager)})`);
    if (expect === 'static') {
      check(`pager below grid at ${w}px`, g.pager.y >= g.grid.y + g.grid.h - 2, `pagerY=${g.pager.y} gridBottom=${g.grid.y + g.grid.h}`);
    } else {
      check(`no horizontal overflow at ${w}px`, g.sw <= g.cw + 1, `sw=${g.sw} cw=${g.cw}`);
    }
    await ctx.close();
  }

  check('no console/page errors', errors.length === 0, errors.slice(0, 3).join(' ; '));
  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) console.log('FAILED:/n  ' + failed.map((f) => f.name + (f.detail ? ' [' + f.detail + ']' : '')).join('\n  '));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error('SCRIPT ERROR', err); process.exit(2); });
