const { chromium } = require('playwright-core');
const BASE = 'http://127.0.0.1:4173/';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  :: ' + detail : ''}`);
}

// Inject spies before any page script runs: capture speech + audio oscillators.
async function makePage(browser, viewport) {
  const ctx = await browser.newContext({ viewport });
  await ctx.addInitScript(() => {
    window.__spoken = [];
    window.__tones = [];
    const origSpeak = window.speechSynthesis && window.speechSynthesis.speak.bind(window.speechSynthesis);
    if (window.speechSynthesis) {
      window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); if (origSpeak) origSpeak(u); };
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const OrigOsc = AC.prototype.createOscillator;
      AC.prototype.createOscillator = function () {
        const o = OrigOsc.call(this);
        const origSet = o.frequency.setValueAtTime.bind(o.frequency);
        o.frequency.setValueAtTime = (v, t) => { window.__tones.push(v); return origSet(v, t); };
        return o;
      };
      // Resume is a no-op in headless; ensure state isn't 'suspended' blocking nodes.
      try { const c = new AC(); if (c.state === 'suspended') c.resume(); } catch (e) {}
    }
  });
  const page = await ctx.newPage();
  return { ctx, page };
}

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  });

  // ---- 1. Auto-pronounce after paging to the next word ----
  {
    const { ctx, page } = await makePage(browser, { width: 1440, height: 900 });
    await page.goto(BASE + '#/word/u01-002', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const before = await page.evaluate(() => window.__spoken.length);
    await page.click('.detail-pager a.next');
    await page.waitForTimeout(700);
    const after = await page.evaluate(() => ({ n: window.__spoken.length, spoken: window.__spoken, hash: location.hash }));
    check('翻页后自动发音一次', after.n === before + 1, `before=${before} after=${after.n} spoken=${JSON.stringify(after.spoken)}`);
    check('翻页后 URL 为目标词', after.hash === '#/word/u01-003', after.hash);
    check('发音的是目标词 dentist', after.spoken.some((t) => /dentist/i.test(t)), JSON.stringify(after.spoken));
    await ctx.close();
  }

  // ---- 2. No auto-pronounce on direct entry (no paging) ----
  {
    const { ctx, page } = await makePage(browser, { width: 1440, height: 900 });
    await page.goto(BASE + '#/word/u01-002', { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const n = await page.evaluate(() => window.__spoken.length);
    check('直接进入词条不自动发音', n === 0, `spoken=${n}`);
    await ctx.close();
  }

  // ---- 3. Dictation correct: feedback + tone + record ----
  {
    const { ctx, page } = await makePage(browser, { width: 1440, height: 900 });
    await page.goto(BASE + '#/word/u01-002', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const hasBox = await page.$('.dictation');
    check('详情页含默写区', !!hasBox);
    const prompt = await page.textContent('.dictation-prompt');
    check('默写提示为中文释义', /季节/.test(prompt), prompt.trim());
    await page.fill('#detail-dictation-input', 'season');
    await page.press('#detail-dictation-input', 'Enter');
    await page.waitForTimeout(400);
    const fb = await page.textContent('.dict-feedback');
    check('默写正确反馈', /拼写正确/.test(fb), fb.trim());
    const tones = await page.evaluate(() => window.__tones.slice());
    check('正确播放上行三音', tones.length >= 3 && tones[0] < tones[1] && tones[1] < tones[2], JSON.stringify(tones));
    const hist = await page.textContent('.detail-history');
    check('正确写入学习记录', /认识 [1-9]/.test(hist), hist.trim());
    await ctx.close();
  }

  // ---- 4. Dictation wrong: feedback + tone + record ----
  {
    const { ctx, page } = await makePage(browser, { width: 1440, height: 900 });
    await page.goto(BASE + '#/word/u01-002', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.fill('#detail-dictation-input', 'sezon');
    await page.click('[data-action="dictation-check"]');
    await page.waitForTimeout(400);
    const fb = await page.textContent('.dict-feedback');
    check('默写错误反馈含正确拼写', /拼写有误/.test(fb) && /season/.test(fb), fb.trim());
    const tones = await page.evaluate(() => window.__tones.slice());
    check('错误播放下行两音', tones.length >= 2 && tones[0] > tones[1], JSON.stringify(tones));
    const hist = await page.textContent('.detail-history');
    check('错误写入学习记录', /不认识 [1-9]/.test(hist), hist.trim());
    await ctx.close();
  }

  // ---- 5. Reset clears dictation ----
  {
    const { ctx, page } = await makePage(browser, { width: 1440, height: 900 });
    await page.goto(BASE + '#/word/u01-002', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.fill('#detail-dictation-input', 'wrong');
    await page.click('[data-action="dictation-check"]');
    await page.waitForTimeout(300);
    await page.click('[data-action="dictation-reset"]');
    await page.waitForTimeout(300);
    const val = await page.inputValue('#detail-dictation-input');
    const fb = await page.$('.dict-feedback');
    check('重置清空输入与反馈', val === '' && !fb, `val=${val} fb=${!!fb}`);
    await ctx.close();
  }

  // ---- 6. Dictation state isolated per word (switch word resets) ----
  {
    const { ctx, page } = await makePage(browser, { width: 1440, height: 900 });
    await page.goto(BASE + '#/word/u01-002', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.fill('#detail-dictation-input', 'season');
    await page.click('[data-action="dictation-check"]');
    await page.waitForTimeout(300);
    await page.click('.detail-pager a.next');
    await page.waitForTimeout(600);
    const val = await page.inputValue('#detail-dictation-input');
    check('切词后默写状态重置', val === '', `val=${val}`);
    await ctx.close();
  }

  // ---- 7. No horizontal overflow / console errors ----
  {
    const { ctx, page } = await makePage(browser, { width: 390, height: 844 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(BASE + '#/word/u01-002', { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.fill('#detail-dictation-input', 'season');
    await page.press('#detail-dictation-input', 'Enter');
    await page.waitForTimeout(300);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    check('移动端默写无横向溢出', !ov);
    check('默写流程无页面错误', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log(`\nSUMMARY: ${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
