const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/data/words.json'), 'utf8')).words;
const unit1Images = words.filter((w) => w.unit === 1 && w.image);
const BASE = 'http://127.0.0.1:4173/';
const SHOT = path.join(ROOT, 'audit/screens');
const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond), detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  :: ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));

  // ---------- Study: setup ----------
  await page.goto(BASE + '#/study', { waitUntil: 'networkidle' });
  await page.waitForSelector('.study-modes');
  check('study setup has 3 mode cards', (await page.locator('.mode-card').count()) === 3);
  await page.click('[data-action="study-mode"][data-mode="en-zh"]');
  await page.waitForTimeout(100);
  check('en-zh mode active', (await page.locator('.mode-card.is-active').getAttribute('data-mode')) === 'en-zh');
  const startLabel = await page.locator('[data-action="study-start"]').innerText();
  check('study start shows 10 words', /10/.test(startLabel), startLabel.replace(/\s+/g, ' '));
  await page.click('[data-action="study-start"]');
  await page.waitForSelector('.session');
  check('en-zh session shows word', await page.locator('.study-textword .big').isVisible(), await page.locator('.study-textword .big').innerText());
  check('en-zh session count 01 / 10', (await page.locator('.session-count').innerText()).replace(/\s+/g, ' ') === '01 / 10');
  await page.screenshot({ path: path.join(SHOT, 'flow-study-en-zh.png') });

  // keyboard: Space reveals, 1 = unknown
  await page.keyboard.press('Space');
  await page.waitForSelector('.assess-buttons');
  check('space reveals answer (senses shown)', (await page.locator('.reveal-senses .sense-row').count()) >= 1);
  await page.keyboard.press('1');
  await page.waitForTimeout(120);
  check('after unknown -> next word 02 / 10', (await page.locator('.session-count').innerText()).replace(/\s+/g, ' ') === '02 / 10');
  // remaining 9: reveal + known
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Space');
    await page.waitForSelector('.assess-buttons');
    await page.keyboard.press('2');
    await page.waitForTimeout(80);
  }
  await page.waitForSelector('.session-summary');
  const sum1 = (await page.locator('.summary-stats div b').allInnerTexts()).map((s) => s.trim());
  check('en-zh summary 10/0/9/1', sum1.join(',') === '10,0,9,1', sum1.join(','));
  check('summary lists 1 missed word', (await page.locator('.missed-item').count()) === 1, await page.locator('.missed-item b').first().innerText());
  await page.screenshot({ path: path.join(SHOT, 'flow-summary.png') });
  const missedWord = (await page.locator('.missed-item b').first().innerText()).trim();
  await page.click('[data-action="study-review-missed"]');
  await page.waitForSelector('.session');
  check('review-missed session 01 / 01', (await page.locator('.session-count').innerText()).replace(/\s+/g, ' ') === '01 / 01', await page.locator('.study-textword .big').innerText());
  check('review-missed is en-zh mode', /EN.*ZH|English/i.test(await page.locator('.session-mode').innerText()), await page.locator('.session-mode').innerText());
  await page.click('[data-action="study-reveal"]');
  await page.waitForSelector('.assess-buttons');
  await page.click('[data-action="study-answer"][data-result="mastered"]');
  await page.waitForSelector('.session-summary');
  const sum2 = (await page.locator('.summary-stats div b').allInnerTexts()).map((s) => s.trim());
  check('missed review summary 1/1/0/0', sum2.join(',') === '1,1,0,0', sum2.join(','));
  check('no missed after mastering', (await page.locator('.missed-item').count()) === 0);
  await page.click('[data-action="study-again"]');
  await page.waitForSelector('.study-modes');

  // ---------- Study: visual mode, unit scope ----------
  await page.click('[data-action="study-mode"][data-mode="visual"]');
  await page.waitForTimeout(80);
  await page.click('[data-action="study-scope"][data-scope="unit"]');
  await page.waitForSelector('#study-unit');
  await page.selectOption('#study-unit', '1');
  await page.waitForTimeout(150);
  const hint = await page.locator('.study-note').innerText();
  check('visual unit 1 pool = 57 image words', /57/.test(hint), hint.replace(/\s+/g, ' '));
  await page.click('[data-action="study-start"]');
  await page.waitForSelector('.session');
  await page.waitForTimeout(250);
  const imgOk = await page.locator('.study-media img').evaluate((i) => i.complete && i.naturalWidth);
  check('visual session image loaded', imgOk === 800, 'naturalWidth=' + imgOk);
  check('visual session count 01 / 10', (await page.locator('.session-count').innerText()).replace(/\s+/g, ' ') === '01 / 10');
  await page.screenshot({ path: path.join(SHOT, 'flow-study-visual.png') });
  for (let i = 0; i < 10; i++) {
    await page.click('[data-action="study-reveal"]');
    await page.waitForSelector('.assess-buttons');
    if (i === 0) await page.screenshot({ path: path.join(SHOT, 'flow-study-visual-revealed.png') });
    await page.click('[data-action="study-answer"][data-result="known"]');
    await page.waitForTimeout(70);
  }
  await page.waitForSelector('.session-summary');
  const sum3 = (await page.locator('.summary-stats div b').allInnerTexts()).map((s) => s.trim());
  check('visual summary 10/0/10/0', sum3.join(',') === '10,0,10,0', sum3.join(','));
  await page.click('[data-action="study-again"]');
  await page.waitForSelector('.study-modes');

  // ---------- Study: image recognition / spelling ----------
  await page.click('[data-action="study-mode"][data-mode="image"]');
  await page.waitForTimeout(80);
  await page.click('[data-action="study-start"]');
  await page.waitForSelector('.session');
  const expected = unit1Images.map((w) => w.headword);
  console.log('unit1 image order:', expected.join(', '));
  check('image mode shows spell input', (await page.locator('#spell-input').count()) === 1);
  await page.fill('#spell-input', 'zzz');
  await page.click('[data-action="spell-check"]');
  check('wrong spelling feedback = no', (await page.locator('#spell-feedback').getAttribute('class')).includes('no'), await page.locator('#spell-feedback').innerText());
  await page.fill('#spell-input', expected[0]);
  await page.press('#spell-input', 'Enter');
  await page.waitForTimeout(80);
  check('correct spelling feedback = ok', (await page.locator('#spell-feedback').getAttribute('class')).includes('ok'), await page.locator('#spell-feedback').innerText());
  await page.screenshot({ path: path.join(SHOT, 'flow-study-image-spell.png') });
  await page.click('[data-action="study-reveal"]');
  await page.waitForSelector('.assess-buttons');
  check('image reveal confirms correct spelling', (await page.locator('.reveal-box').innerText()).includes('你的拼写正确'), (await page.locator('.reveal-box').innerText()).split('\n').slice(-1)[0]);
  await page.click('[data-action="study-answer"][data-result="mastered"]');
  await page.waitForTimeout(80);
  // word 2: unknown, word 3: unknown, rest known
  for (let i = 1; i < 10; i++) {
    await page.click('[data-action="study-reveal"]');
    await page.waitForSelector('.assess-buttons');
    const res = i <= 2 ? 'unknown' : 'known';
    await page.click(`[data-action="study-answer"][data-result="${res}"]`);
    await page.waitForTimeout(70);
  }
  await page.waitForSelector('.session-summary');
  const sum4 = (await page.locator('.summary-stats div b').allInnerTexts()).map((s) => s.trim());
  check('image summary 10/1/7/2', sum4.join(',') === '10,1,7,2', sum4.join(','));
  const missedNames = (await page.locator('.missed-item b').allInnerTexts()).map((s) => s.trim());
  check('missed words are expected #2 #3', missedNames.join(',') === [expected[1], expected[2]].join(','), missedNames.join(','));
  await page.click('[data-action="study-again"]');
  await page.waitForSelector('.study-modes');

  // ---------- Review ----------
  await page.goto(BASE + '#/review', { waitUntil: 'networkidle' });
  await page.waitForSelector('.review-tabs');
  const tabs = await page.locator('.review-tab').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  console.log('review tabs:', tabs.join(' | '));
  const counts = Object.fromEntries(tabs.map((t) => { const m = t.match(/^(.*?)(\d+)$/); return [m[1].trim(), Number(m[2])]; }));
  check('review pending count = 9 (2 unknown + 7 learning)', counts['待复习'] === 9, String(counts['待复习']));
  check('review mastered count = 1', counts['已掌握'] === 1, String(counts['已掌握']));
  check('review favorites count = 0', counts['收藏'] === 0, String(counts['收藏']));
  check('review recent count = 10', counts['最近学习'] === 10, String(counts['最近学习']));
  check('review new count = 1832', counts['未学习'] === 1832, String(counts['未学习']));
  check('review learning count = 9', counts['学习中'] === 9, String(counts['学习中']));
  const pendingRows = await page.locator('.review-row').evaluateAll((els) => els.map((e) => ({ word: e.querySelector('.rw b').innerText.trim(), st: e.querySelector('.rs').innerText.trim() })));
  check('pending has 9 rows, unknown first then learning', pendingRows.length === 9 && pendingRows[0].st.includes('不认识') && pendingRows[1].st.includes('不认识') && pendingRows.slice(2).every((r) => r.st === '学习中'), JSON.stringify(pendingRows.slice(0, 4)));
  check('pending unknown words are season, dentist', pendingRows.slice(0, 2).map((r) => r.word).join(',') === 'season,dentist', pendingRows.slice(0, 2).map((r) => r.word).join(','));
  await page.screenshot({ path: path.join(SHOT, 'flow-review-pending.png') });

  // favorite first pending row via bookmark button
  await page.locator('.review-row [data-action="toggle-fav"]').first().click();
  await page.waitForTimeout(150);
  check('favorite toggled in review', (await page.locator('.review-row [data-action="toggle-fav"]').first().getAttribute('aria-pressed')) === 'true');
  const tabs2 = await page.locator('.review-tab').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  check('favorites count now 1', /收藏\s*1$/.test(tabs2.find((t) => t.startsWith('收藏')) || ''), tabs2.join(' | '));

  // review session from pending: all pending have image -> visual mode
  await page.click('[data-action="review-start"]');
  await page.waitForSelector('.session');
  check('review session launched in visual mode (all words now have images)', /VISUAL|看图忆词/i.test(await page.locator('.session-mode').innerText()), await page.locator('.session-mode').innerText());
  check('review session count 01 / 09', (await page.locator('.session-count').innerText()).replace(/\s+/g, ' ') === '01 / 09');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.review-tabs');
  check('Escape from review session returns to review', (await page.evaluate(() => location.hash)).startsWith('#/review'), await page.evaluate(() => location.hash));
  await page.waitForTimeout(200);

  // favorites tab + review + summary
  await page.click('[data-action="review-tab"][data-tab="favorites"]');
  await page.waitForTimeout(150);
  check('favorites tab lists 1 row', (await page.locator('.review-row').count()) === 1, await page.locator('.review-row .rw b').innerText());
  check('favorites tab url', (await page.evaluate(() => location.hash)) === '#/review?tab=favorites');
  await page.click('[data-action="review-start"]');
  await page.waitForSelector('.session');
  check('favorite review session 01 / 01', (await page.locator('.session-count').innerText()).replace(/\s+/g, ' ') === '01 / 01');
  await page.click('[data-action="study-reveal"]');
  await page.waitForSelector('.assess-buttons');
  await page.click('[data-action="study-answer"][data-result="known"]');
  await page.waitForSelector('.session-summary');
  const primary = await page.locator('.summary-actions .btn').first().innerText();
  check('review session summary primary = 返回复习中心', primary.trim() === '返回复习中心', primary.trim());
  await page.screenshot({ path: path.join(SHOT, 'flow-review-summary.png') });
  await page.locator('.summary-actions .btn').first().click();
  await page.waitForSelector('.review-tabs');
  check('summary returns to review tab', (await page.evaluate(() => location.hash)) === '#/review?tab=favorites', await page.evaluate(() => location.hash));

  // learning tab -> start review -> exit button returns to review
  await page.click('[data-action="review-tab"][data-tab="learning"]');
  await page.waitForTimeout(150);
  check('learning tab rows', (await page.locator('.review-row').count()) === 9, String(await page.locator('.review-row').count()));
  await page.click('[data-action="review-start"]');
  await page.waitForSelector('.session');
  await page.click('[data-action="study-exit"]');
  await page.waitForSelector('.review-tabs');
  check('exit button from review session returns to review', (await page.evaluate(() => location.hash)).startsWith('#/review'), await page.evaluate(() => location.hash));

  // recent tab sorted desc by time
  await page.click('[data-action="review-tab"][data-tab="recent"]');
  await page.waitForTimeout(150);
  check('recent tab rows = 10', (await page.locator('.review-row').count()) === 10, String(await page.locator('.review-row').count()));
  await page.screenshot({ path: path.join(SHOT, 'flow-review-recent.png') });

  // ---------- Progress ----------
  await page.goto(BASE + '#/progress', { waitUntil: 'networkidle' });
  await page.waitForSelector('.progress-metrics');
  const pm = (await page.locator('.pm-cell').evaluateAll((els) => els.map((e) => ({ label: e.querySelector('span').innerText.trim(), val: e.querySelector('b').innerText.replace(/\s+/g, ' ').trim() }))));
  console.log('progress metrics:', pm.map((m) => `${m.label}=${m.val}`).join(' | '));
  const pmMap = Object.fromEntries(pm.map((m) => [m.label.split(' ')[0], m.val]));
  check('progress studied = 10 / 1842', pmMap['已学习'] === '10 / 1842', pmMap['已学习']);
  check('progress mastered = 1', pmMap['已掌握'] === '1', pmMap['已掌握']);
  check('progress learning = 9', pmMap['学习中'] === '9', pmMap['学习中']);
  check('progress pending = 9', pmMap['待复习'] === '9', pmMap['待复习']);
  check('progress favorites = 1', pmMap['收藏'] === '1', pmMap['收藏']);
  check('progress today = 10', pmMap['今日学习'] === '10', pmMap['今日学习']);
  const todayBar = await page.locator('.bar-col.is-today .bar-val').innerText();
  check('14-day chart today bar = 10', todayBar.trim() === '10', todayBar.trim());
  const unit1 = await page.locator('.unit-prog').first().innerText();
  check('unit 1 progress row has numbers', /\/\d+/.test(unit1), unit1.replace(/\s+/g, ' '));
  check('image production 1842 / 1842', (await page.locator('.production-box').innerText()).includes('1842 / 1842'), (await page.locator('.production-box').innerText()).replace(/\s+/g, ' ').slice(0, 60));
  await page.screenshot({ path: path.join(SHOT, 'flow-progress.png'), fullPage: true });

  // persistence: reload
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.progress-metrics');
  const pmAfter = await page.locator('.pm-cell b').first().innerText();
  check('progress persists after reload', pmAfter.replace(/\s+/g, ' ').trim() === '10 / 1842', pmAfter.replace(/\s+/g, ' ').trim());
  const rawStore = await page.evaluate(() => JSON.parse(localStorage.getItem('vva:v1')));
  check('localStorage has 10 word records', Object.keys(rawStore.words).length === 10, String(Object.keys(rawStore.words).length));
  const recSample = Object.values(rawStore.words)[0];
  check('record has full schema', ['status', 'confidence', 'favorite', 'views', 'correct', 'wrong', 'lastStudied', 'firstStudied'].every((k) => k in recSample), JSON.stringify(recSample));

  // export
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="export"]')]);
  const exportPath = path.join(ROOT, 'audit/test-export.json');
  await download.saveAs(exportPath);
  const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
  check('export file name', /^vva-progress-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()), download.suggestedFilename());
  check('export has 10 words + daily', Object.keys(exported.words).length === 10 && Object.keys(exported.daily).length >= 1, `words=${Object.keys(exported.words).length} daily=${Object.keys(exported.daily).length}`);

  // import merge: newer record for a new word (u05-001), older record for existing word must not override
  const existingId = Object.keys(exported.words)[0];
  const existingBefore = JSON.stringify(exported.words[existingId]);
  const imported = JSON.parse(JSON.stringify(exported));
  const future = new Date(Date.now() + 60000).toISOString();
  const past = new Date(Date.now() - 86400000 * 30).toISOString();
  imported.words['u05-001'] = { status: 'mastered', confidence: 'know', favorite: true, views: 2, correct: 2, wrong: 0, lastStudied: future, masteredAt: future, firstStudied: future };
  imported.words[existingId] = { ...imported.words[existingId], status: 'new', confidence: null, favorite: false, views: 0, correct: 0, wrong: 0, lastStudied: past, masteredAt: null, firstStudied: past };
  imported.words['not-a-real-id'] = { status: 'mastered', lastStudied: future };
  const importPath = path.join(ROOT, 'audit/test-import.json');
  fs.writeFileSync(importPath, JSON.stringify(imported, null, 2));
  await page.setInputFiles('#import-file', importPath);
  await page.waitForTimeout(500);
  const toastText = await page.locator('#toast-root').innerText();
  check('import toast reports 1 merged', /合并了\s*1\s*条/.test(toastText), toastText.replace(/\s+/g, ' '));
  const pmImport = await page.locator('.pm-cell b').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  check('after import studied 11 / mastered 2 / favorites 2', pmImport[0] === '11 / 1842' && pmImport[1] === '2' && pmImport[4] === '2', pmImport.join(' | '));
  const rawAfterImport = await page.evaluate(() => JSON.parse(localStorage.getItem('vva:v1')));
  check('older imported record did not override existing', JSON.stringify(rawAfterImport.words[existingId]) === existingBefore, `${existingId}`);
  check('unknown id ignored', !('not-a-real-id' in rawAfterImport.words));
  check('future record stored', rawAfterImport.words['u05-001']?.status === 'mastered');

  // invalid import
  const badPath = path.join(ROOT, 'audit/test-import-bad.json');
  fs.writeFileSync(badPath, '{ not valid json');
  await page.setInputFiles('#import-file', badPath);
  await page.waitForTimeout(400);
  check('invalid import shows failure toast', /导入失败/.test(await page.locator('#toast-root').innerText()), (await page.locator('#toast-root').innerText()).replace(/\s+/g, ' '));

  // reset modal: cancel then confirm
  await page.click('[data-action="reset-pick"]');
  await page.waitForSelector('.modal');
  await page.screenshot({ path: path.join(SHOT, 'flow-reset-modal.png') });
  await page.locator('.modal [data-action="close-modal"]').last().click();
  await page.waitForTimeout(150);
  check('reset modal closes on cancel', await page.locator('#modal-root').isHidden());
  check('progress kept after cancel', (await page.locator('.pm-cell b').first().innerText()).replace(/\s+/g, ' ').trim() === '11 / 1842');
  await page.click('[data-action="reset-pick"]');
  await page.waitForSelector('.modal');
  await page.click('[data-action="confirm-reset"]');
  await page.waitForTimeout(250);
  const pmReset = await page.locator('.pm-cell b').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  check('reset clears all metrics', pmReset.join(',') === '0 / 1842,0,0,0,0,0', pmReset.join(','));

  // install help modal
  await page.click('[data-action="install"]');
  await page.waitForSelector('.modal');
  check('install modal opens with steps', (await page.locator('.install-steps li').count()) >= 3, (await page.locator('.modal h2').innerText()).trim());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check('Escape closes modal', await page.locator('#modal-root').isHidden());

  check('no console/page errors', errors.length === 0, errors.join(' ; '));
  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) console.log('FAILED:', failed.map((f) => f.name + (f.detail ? ' [' + f.detail + ']' : '')).join('\n  '));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error('SCRIPT ERROR', err); process.exit(2); });
