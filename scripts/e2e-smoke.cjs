const { chromium } = require('playwright-core');
const path = require('path');
(async()=>{
 const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
 const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
 const page = await ctx.newPage();
 const errors=[]; page.on('console', m=>{ if(m.type()==='error') errors.push('console: '+m.text()); }); page.on('pageerror', e=>errors.push('PAGEERR '+e.message));
 const base='http://127.0.0.1:4173/';
 await page.goto(base, { waitUntil:'networkidle' });
 await page.waitForSelector('.hero-title');
 console.log('HOME ok', await page.locator('.stat-num').first().innerText());

 // Atlas
 await page.click('a.btn[href="#/atlas"]');
 await page.waitForSelector('.word-card');
 console.log('ATLAS cards p1', await page.locator('.word-card').count(), 'page', await page.locator('.atlas-band-page').innerText());
 await page.click('[data-action="atlas-page"][data-page="2"]');
 await page.waitForTimeout(200);
 console.log('ATLAS p2 first no', await page.locator('.word-card .card-no').first().innerText(), 'cards', await page.locator('.word-card').count());
 await page.fill('#atlas-search', 'ancient');
 await page.waitForTimeout(700);
 console.log('SEARCH title', await page.locator('.atlas-unit-title').innerText(), 'cards', await page.locator('.word-card').count(), 'img', await page.locator('.word-card img').count());
 await page.locator('.word-card').first().click();
 await page.waitForSelector('.detail-word');
 console.log('DETAIL', await page.locator('.detail-word').innerText(), 'img', await page.locator('.detail-visual img').evaluate(i=>i.complete&&i.naturalWidth));
 // favorite
 await page.click('.detail-actions [data-action="toggle-fav"]');
 await page.waitForTimeout(100);
 console.log('fav pressed', await page.locator('.detail-actions [data-action="toggle-fav"]').getAttribute('aria-pressed'));
 // known
 await page.click('.assess-btn.is-known');
 await page.waitForTimeout(100);
 console.log('known active', await page.locator('.assess-btn.is-known').getAttribute('class'), 'badge', await page.locator('.detail-head .badge').last().innerText());
 // mastered
 await page.click('.assess-btn.is-mastered');
 await page.waitForTimeout(100);
 console.log('mastered active', await page.locator('.assess-btn.is-mastered').getAttribute('class'), 'badge', await page.locator('.detail-head .badge').last().innerText());
 // next
 await page.locator('.detail-pager a.next').click();
 await page.waitForTimeout(300);
 console.log('NEXT word', await page.locator('.detail-word').innerText(), 'back label', await page.locator('.detail-back').innerText());
 await page.locator('.detail-back').click();
 await page.waitForTimeout(400);
 console.log('BACK hash', await page.evaluate(()=>location.hash), 'title', await page.locator('.atlas-unit-title').innerText());

 // Library
 await page.goto(base+'#/library', { waitUntil:'networkidle' });
 await page.fill('#lib-search', '苹果');
 await page.waitForTimeout(600);
 console.log('LIB search 苹果 rows', await page.locator('.lib-row:not(.lib-head)').count(), 'first', await page.locator('.lib-row:not(.lib-head) .lib-word b').first().innerText());
 await page.fill('#lib-search', '');
 await page.waitForTimeout(600);
 await page.selectOption('#lib-pos', 'num.');
 await page.waitForTimeout(300);
 console.log('LIB num rows', await page.locator('.lib-row:not(.lib-head)').count(), 'first', await page.locator('.lib-row:not(.lib-head) .lib-word b').first().innerText());
 await page.selectOption('#lib-pos', 'all');
 await page.waitForTimeout(300);
 await page.click('[data-action="lib-toggle-fav"]');
 await page.waitForTimeout(300);
 console.log('LIB fav rows', await page.locator('.lib-row:not(.lib-head)').count(), 'first', await page.locator('.lib-row:not(.lib-head) .lib-word b').first().innerText());
 await page.click('[data-action="lib-toggle-fav"]');
 await page.waitForTimeout(300);
 console.log('LIB fav off rows', await page.locator('.lib-row:not(.lib-head)').count());

 // Progress after detail actions
 await page.goto(base+'#/progress', { waitUntil:'networkidle' });
 await page.waitForTimeout(300);
 console.log('PROGRESS metrics', (await page.locator('.pm-cell b').allInnerTexts()).map(s=>s.replace(/\s+/g,' ')));

 console.log('ERRORS', errors);
 await browser.close();
})();
