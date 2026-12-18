const { chromium } = require('playwright-core');
const BASE = 'http://127.0.0.1:4173/';
const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond), detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  :: ' + detail : ''}`);
}

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });

  // ---- 1. legacy key migration, non-destructive ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    // legacy record uses headword keys and boolean flags; u01-001 also exists in vva:v1 as mastered (must win)
    await page.evaluate(() => {
      localStorage.setItem('vva:v1', JSON.stringify({
        version: 1, words: { 'u01-001': { status: 'mastered', confidence: 'know', favorite: false, views: 3, correct: 3, wrong: 0, lastStudied: '2026-01-01T00:00:00.000Z', masteredAt: '2026-01-01T00:00:00.000Z', firstStudied: '2026-01-01T00:00:00.000Z' } },
        daily: {}, settings: { rate: 0.9, voice: 'en-US' }, meta: { createdAt: '2026-01-01T00:00:00.000Z', lastOpened: '2026-01-01T00:00:00.000Z', migratedLegacy: [] },
      }));
      localStorage.setItem('vva-progress', JSON.stringify({
        apple: { mastered: true, starred: true, studyCount: 4 },
        'u01-001': { learning: true, unknown: true },
        banana: { status: 'learning', confidence: 'unknown', lastStudied: '2026-02-02T00:00:00.000Z' },
        nonexistent: { mastered: true },
      }));
      localStorage.setItem('wordProgress', JSON.stringify([{ word: 'banana', mastered: true }]));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('vva:v1')));
    check('legacy: apple migrated (mastered + starred->favorite)', st.words['u20-018']?.status === 'mastered' && st.words['u20-018']?.favorite === true && st.words['u20-018']?.views === 4, JSON.stringify(st.words['u20-018']));
    check('legacy: banana migrated via headword lookup', st.words['u21-036']?.confidence === 'unknown', JSON.stringify(st.words['u21-036']));
    check('legacy: existing vva:v1 record wins over legacy', st.words['u01-001'].status === 'mastered' && st.words['u01-001'].views === 3, JSON.stringify(st.words['u01-001']));
    check('legacy: keys recorded in migratedLegacy', ['vva-progress', 'wordProgress'].every((k) => (st.meta.migratedLegacy || []).includes(k)), JSON.stringify(st.meta.migratedLegacy));
    check('legacy: legacy keys not deleted', await page.evaluate(() => Boolean(localStorage.getItem('vva-progress')) && Boolean(localStorage.getItem('wordProgress'))));
    // second load must not re-merge
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('vva:v1')); delete s.words['u20-018']; localStorage.setItem('vva:v1', JSON.stringify(s)); });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    const st2 = await page.evaluate(() => JSON.parse(localStorage.getItem('vva:v1')));
    check('legacy: no re-migration after record removed', !st2.words['u20-018'], Object.keys(st2.words).join(','));
    await page.goto(BASE + '#/progress', { waitUntil: 'networkidle' });
    await page.waitForSelector('.progress-metrics');
    const note = await page.locator('.storage-note').innerText();
    check('legacy: progress page notes migration', note.includes('兼容迁移旧版记录键'), note.replace(/\s+/g, ' ').slice(0, 80));
    check('legacy: no page errors', errors.length === 0, errors.join(';'));
    await ctx.close();
  }

  // ---- 2. localStorage unavailable -> in-memory mode, app still works ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (this === window.localStorage) throw new DOMException('QuotaExceededError', 'QuotaExceededError');
        return orig.call(this, k, v);
      };
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE + '#/progress', { waitUntil: 'networkidle' });
    await page.waitForSelector('.progress-metrics');
    const badge = await page.locator('.page-head-side .badge').innerText();
    check('no-storage: badge shows memory mode', badge.includes('仅内存模式'), badge.trim());
    await page.goto(BASE + '#/word/u01-003', { waitUntil: 'networkidle' });
    await page.waitForSelector('.detail-word');
    await page.click('.detail-actions [data-action="toggle-fav"]');
    await page.waitForTimeout(150);
    const pressed = await page.locator('.detail-actions [data-action="toggle-fav"]').getAttribute('aria-pressed');
    check('no-storage: favorite still works in memory', pressed === 'true', String(pressed));
    check('no-storage: no page errors', errors.length === 0, errors.join(';'));
    await ctx.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) console.log('FAILED:\n  ' + failed.map((f) => f.name + (f.detail ? ' [' + f.detail + ']' : '')).join('\n  '));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error('SCRIPT ERROR', err); process.exit(2); });
