const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SHOT = path.join(ROOT, 'audit/screens/mobile');
const BASE = 'http://127.0.0.1:4173/';
fs.mkdirSync(SHOT, { recursive: true });
const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond), detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  :: ' + detail : ''}`);
}

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));

  async function overflow(label) {
    const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth }));
    check(`${label}: no horizontal overflow`, r.sw <= r.iw + 1 && r.bw <= r.iw + 1, `scrollWidth=${r.sw} innerWidth=${r.iw}`);
  }
  async function bottomClearance(label) {
    const r = await page.evaluate(() => {
      const tab = document.getElementById('tabbar');
      const tb = tab.getBoundingClientRect();
      const app = document.getElementById('app');
      const pb = parseFloat(getComputedStyle(app).paddingBottom) || 0;
      const tabVisible = getComputedStyle(tab).display !== 'none' && tb.height > 0;
      return { tabVisible, tabTop: tb.top, tabH: tb.height, tabPos: getComputedStyle(tab).position, appPadBottom: pb, tabPadBottom: getComputedStyle(tab).paddingBottom };
    });
    check(`${label}: mobile tabbar visible & fixed`, r.tabVisible && r.tabPos === 'fixed', JSON.stringify(r));
    check(`${label}: app has bottom padding >= tabbar height`, r.appPadBottom >= r.tabH, `pad=${r.appPadBottom} tabH=${r.tabH}`);
  }
  async function scrollEndAndCheck(label) {
    const r = await page.evaluate(async () => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((res) => setTimeout(res, 120));
      const tab = document.getElementById('tabbar').getBoundingClientRect();
      const app = document.getElementById('app');
      const last = app.querySelector('.wrap > *:last-child') || app.lastElementChild;
      const lb = last ? last.getBoundingClientRect() : null;
      const footer = app.querySelector('.site-foot') || app.querySelector('footer');
      const fb = footer ? footer.getBoundingClientRect() : null;
      return { tabTop: tab.top, lastBottom: lb ? lb.bottom : null, footerBottom: fb ? fb.bottom : null, vh: window.innerHeight, scrollY: window.scrollY };
    });
    const bottom = r.footerBottom ?? r.lastBottom;
    check(`${label}: last content can scroll above tabbar`, bottom !== null && bottom <= r.tabTop + 2, JSON.stringify(r));
    await page.evaluate(() => window.scrollTo(0, 0));
  }

  // Home
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-title');
  await page.waitForTimeout(400);
  await overflow('home');
  await bottomClearance('home');
  await page.screenshot({ path: path.join(SHOT, '01-home.png'), fullPage: true });
  const topbar = await page.evaluate(() => { const t = document.getElementById('topbar'); const r = t.getBoundingClientRect(); return { h: r.height, pos: getComputedStyle(t).position, pt: getComputedStyle(t).paddingTop }; });
  console.log('mobile topbar:', JSON.stringify(topbar));
  check('home: topbar visible at top', topbar.h > 40 && topbar.pos === 'sticky', JSON.stringify(topbar));

  // Atlas
  await page.goto(BASE + '#/atlas', { waitUntil: 'networkidle' });
  await page.waitForSelector('.word-card');
  await page.waitForTimeout(500);
  await overflow('atlas');
  const grid = await page.evaluate(() => {
    const g = document.querySelector('.atlas-grid, .word-grid, .words-grid');
    if (!g) return null;
    const cs = getComputedStyle(g);
    const cards = [...g.querySelectorAll('.word-card')].slice(0, 3).map((c) => { const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left) }; });
    return { cls: g.className, cols: cs.gridTemplateColumns.split(' ').length, gap: cs.gap, cards };
  });
  check('atlas: 2 columns on phone', grid && grid.cols === 2, JSON.stringify(grid));
  const cardNo = await page.locator('.word-card .card-no').first().innerText();
  check('atlas: card shows number', /\d/.test(cardNo), cardNo.trim());
  const firstCardImg = await page.locator('.word-card img').first().evaluate((i) => i.complete && i.naturalWidth);
  check('atlas: first image loaded', firstCardImg === 800, String(firstCardImg));
  await page.screenshot({ path: path.join(SHOT, '02-atlas.png'), fullPage: true });
  await scrollEndAndCheck('atlas');
  await bottomClearance('atlas');

  // Atlas detail (tap a card that has a ready image)
  await page.locator('.word-card:has(img)').first().tap();
  await page.waitForSelector('.detail-word');
  await page.waitForTimeout(500);
  await overflow('detail');
  const dw = await page.locator('.detail-word').innerText();
  const dimg = await page.locator('.detail-visual img').evaluate((i) => i.complete && i.naturalWidth);
  check('detail: opens from card with image', dimg === 800, `${dw.trim()} img=${dimg}`);
  await page.screenshot({ path: path.join(SHOT, '03-detail.png'), fullPage: true });
  await bottomClearance('detail');
  const backBox = await page.locator('.detail-back').boundingBox();
  check('detail: back button touch target >= 40px', backBox && backBox.height >= 40 && backBox.width >= 44, JSON.stringify(backBox));
  await page.locator('.detail-back').tap();
  await page.waitForSelector('.word-card');
  check('detail: back returns to atlas', (await page.evaluate(() => location.hash)).startsWith('#/atlas'), await page.evaluate(() => location.hash));

  // Library
  await page.goto(BASE + '#/library', { waitUntil: 'networkidle' });
  await page.waitForSelector('.lib-row:not(.lib-head)');
  await page.waitForTimeout(300);
  await overflow('library');
  await page.screenshot({ path: path.join(SHOT, '04-library.png'), fullPage: true });
  await bottomClearance('library');
  const libRow = await page.locator('.lib-row:not(.lib-head)').first().boundingBox();
  console.log('library first row box:', JSON.stringify(libRow));

  // Study
  await page.goto(BASE + '#/study', { waitUntil: 'networkidle' });
  await page.waitForSelector('.study-modes');
  await page.waitForTimeout(300);
  await overflow('study');
  await page.screenshot({ path: path.join(SHOT, '05-study.png'), fullPage: true });
  await bottomClearance('study');
  await page.click('[data-action="study-mode"][data-mode="visual"]');
  await page.waitForTimeout(100);
  await page.click('[data-action="study-start"]');
  await page.waitForSelector('.session');
  await page.waitForTimeout(400);
  await overflow('study session');
  await page.screenshot({ path: path.join(SHOT, '06-study-session.png'), fullPage: true });
  const actBtn = await page.locator('[data-action="study-reveal"]').boundingBox();
  check('study: reveal button height >= 44px', actBtn && actBtn.height >= 44, JSON.stringify(actBtn));
  await page.click('[data-action="study-reveal"]');
  await page.waitForSelector('.assess-buttons');
  const assessBoxes = await page.locator('.assess-buttons button').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }));
  check('study: assess buttons height >= 44px', assessBoxes.every((b) => b.h >= 44), JSON.stringify(assessBoxes));
  await page.screenshot({ path: path.join(SHOT, '07-study-revealed.png'), fullPage: true });
  await page.click('.session-exit');
  await page.waitForSelector('.study-modes');

  // Review
  await page.goto(BASE + '#/review', { waitUntil: 'networkidle' });
  await page.waitForSelector('.review-tabs');
  await page.waitForTimeout(300);
  await overflow('review');
  await page.screenshot({ path: path.join(SHOT, '08-review.png'), fullPage: true });
  await bottomClearance('review');

  // Progress
  await page.goto(BASE + '#/progress', { waitUntil: 'networkidle' });
  await page.waitForSelector('.progress-metrics');
  await page.waitForTimeout(300);
  await overflow('progress');
  await page.screenshot({ path: path.join(SHOT, '09-progress.png'), fullPage: true });
  await scrollEndAndCheck('progress');

  // Tabbar navigation by tapping
  await page.locator('#tabbar a[href="#/atlas"]').tap();
  await page.waitForSelector('.word-card');
  check('tabbar tap navigates to atlas', (await page.evaluate(() => location.hash)).startsWith('#/atlas'));
  const tabSizes = await page.locator('#tabbar .tab-item').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }));
  check('tabbar: 5 items each >= 44px tall', tabSizes.length === 5 && tabSizes.every((t) => t.h >= 44), JSON.stringify(tabSizes));

  // install modal on iOS copy
  await page.locator('#topbar [data-action="install"]').tap();
  await page.waitForSelector('.modal');
  const modalTxt = await page.locator('.modal').innerText();
  check('install modal: iOS instructions', modalTxt.includes('Safari') && modalTxt.includes('添加到主屏幕'), modalTxt.replace(/\s+/g, ' ').slice(0, 80));
  await page.screenshot({ path: path.join(SHOT, '10-install-modal.png') });
  await page.locator('.modal [data-action="close-modal"]').last().tap();
  await page.waitForTimeout(150);

  // CSS safe-area check
  const css = fs.readFileSync(path.join(ROOT, 'site/styles.css'), 'utf8');
  check('css uses safe-area-inset-top', css.includes('env(safe-area-inset-top'));
  check('css uses safe-area-inset-bottom', css.includes('env(safe-area-inset-bottom'));
  check('css has viewport-fit=cover in html', fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8').includes('viewport-fit=cover'));

  check('no console/page errors', errors.length === 0, errors.join(' ; '));
  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) console.log('FAILED:\n  ' + failed.map((f) => f.name + (f.detail ? ' [' + f.detail + ']' : '')).join('\n  '));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error('SCRIPT ERROR', err); process.exit(2); });
