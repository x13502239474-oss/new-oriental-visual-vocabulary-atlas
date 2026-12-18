const { chromium } = require('playwright-core');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const BASE = 'http://127.0.0.1:4173/';
const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond), detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  :: ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-title');

  // Manifest
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return null;
    const res = await fetch(link.href);
    return { href: link.href, status: res.status, body: await res.json() };
  });
  check('manifest linked & fetched 200', manifest && manifest.status === 200, manifest?.href);
  const m = manifest?.body || {};
  check('manifest name / short_name', /Visual Vocabulary Atlas/.test(m.name || '') && /VVA|Visual/.test(m.short_name || ''), `${m.name} / ${m.short_name}`);
  check('manifest display standalone', m.display === 'standalone' && m.start_url === './' && m.scope === './', `start=${m.start_url} scope=${m.scope}`);
  check('manifest theme/background colors', m.theme_color === '#0E2238' && m.background_color === '#FAFBF8', `${m.theme_color} / ${m.background_color}`);
  const icons = m.icons || [];
  const sizes = icons.map((i) => `${i.sizes}:${i.purpose || 'any'}`).join(',');
  check('manifest has 192, 512, maskable icons', icons.some((i) => i.sizes === '192x192') && icons.some((i) => i.sizes === '512x512' && /any/.test(i.purpose || 'any')) && icons.some((i) => /maskable/.test(i.purpose || '')), sizes);
  check('manifest shortcuts to atlas/study/review', (m.shortcuts || []).length >= 3, (m.shortcuts || []).map((s) => s.url).join(','));
  const iconStatuses = await page.evaluate(async (list) => {
    const out = {};
    for (const i of list) { const r = await fetch(i.src); out[i.src] = r.status; }
    return out;
  }, icons);
  check('all manifest icons reachable', Object.values(iconStatuses).every((s) => s === 200), JSON.stringify(iconStatuses));
  const appleIconHref = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const appleIconStatus = await page.evaluate(async (h) => (await fetch(h)).status, appleIconHref);
  check('apple-touch-icon linked & reachable', Boolean(appleIconHref) && appleIconStatus === 200, `${appleIconHref} -> ${appleIconStatus}`);

  // SW registration
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return null;
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => setTimeout(() => resolve(null), 15000)),
    ]);
    if (!reg) return { timeout: true };
    return { scope: reg.scope, active: Boolean(reg.active), state: reg.active?.state, script: reg.active?.scriptURL, controller: Boolean(navigator.serviceWorker.controller) };
  });
  check('service worker active', sw && sw.active && sw.state === 'activated', JSON.stringify(sw));
  check('service worker scope is site root', sw && sw.scope === BASE, sw?.scope);
  if (sw && !sw.controller) {
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    const ctrl = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
    check('page controlled after reload', ctrl);
  } else {
    check('page controlled by SW', true);
  }

  // Cache contents
  await sleep(800);
  const cacheInfo = await page.evaluate(async () => {
    const keys = await caches.keys();
    const out = {};
    for (const k of keys) {
      const c = await caches.open(k);
      const reqs = await c.keys();
      out[k] = reqs.map((r) => new URL(r.url).pathname);
    }
    return out;
  });
  const cacheNames = Object.keys(cacheInfo);
  check('exactly one versioned cache', cacheNames.length === 1 && /^vva-v/.test(cacheNames[0]), cacheNames.join(','));
  const cached = cacheInfo[cacheNames[0]] || [];
  check('core shell precached', ['./', '/index.html', '/styles.css', '/js/app.js', '/js/store.js', '/js/ui.js', '/data/words.json', '/data/image-manifest.json', '/manifest.webmanifest'].every((p) => cached.includes(p) || (p === './' && cached.includes('/'))), `cached=${cached.length}`);
  check('fonts precached', cached.filter((p) => p.includes('/assets/fonts/')).length === 3);
  const cachedImgs = cached.filter((p) => p.includes('/images/words/'));
  check('160 word images precached (capped)', cachedImgs.length === 160, String(cachedImgs.length));
  check('precache mixes photos and diagrams', cachedImgs.some((p) => p.endsWith('.webp')) && cachedImgs.some((p) => p.endsWith('.svg')), `webp=${cachedImgs.filter((p) => p.endsWith('.webp')).length} svg=${cachedImgs.filter((p) => p.endsWith('.svg')).length}`);

  // Offline
  await ctx.setOffline(true);
  await page.waitForTimeout(300);
  check('offline bar visible when offline', await page.locator('#offline-bar').isVisible(), (await page.locator('#offline-bar').innerText()).replace(/\s+/g, ' ').slice(0, 40));
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.hero-title', { timeout: 15000 });
  const stat = await page.locator('.stat-num').first().innerText();
  check('offline reload renders home with 1842 words', stat.replace(/\s+/g, '') === '1,842', stat);
  await page.goto(BASE + '#/atlas?unit=1&page=1', { waitUntil: 'load' });
  await page.waitForSelector('.word-card');
  await page.waitForTimeout(600);
  const offlineCards = await page.locator('.word-card').count();
  check('offline atlas lists cards', offlineCards === 20, String(offlineCards));
  const offlineImg = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('.word-card img')];
    return imgs.map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }));
  });
  check('offline atlas cached images load', offlineImg.length > 0 && offlineImg.every((i) => i.ok), JSON.stringify(offlineImg.slice(0, 3)));
  // open a word detail offline
  await page.locator('.word-card:has(img)').first().click();
  await page.waitForSelector('.detail-word');
  await page.waitForTimeout(400);
  const offDetailImg = await page.locator('.detail-visual img').evaluate((i) => i.complete && i.naturalWidth);
  check('offline detail image loads', offDetailImg === 800, String(offDetailImg));
  // offline study visual mode works
  await page.goto(BASE + '#/study', { waitUntil: 'load' });
  await page.waitForSelector('.study-modes');
  await page.click('[data-action="study-mode"][data-mode="visual"]');
  await page.waitForTimeout(100);
  await page.click('[data-action="study-start"]');
  await page.waitForSelector('.session');
  await page.waitForTimeout(400);
  const offStudyImg = await page.locator('.study-media img').evaluate((i) => i.complete && i.naturalWidth);
  check('offline visual study image loads', offStudyImg === 800, String(offStudyImg));
  await page.click('[data-action="study-exit"]');
  await page.waitForSelector('.study-modes');

  // Back online
  await ctx.setOffline(false);
  await page.waitForTimeout(400);
  check('offline bar hidden after reconnect', await page.locator('#offline-bar').isHidden());
  const onlineOk = await page.evaluate(async () => { const r = await fetch('./data/words.json', { cache: 'no-store' }); return r.ok; });
  check('network restored', onlineOk);

  // Theme color & apple meta
  const metas = await page.evaluate(() => ({
    theme: document.querySelector('meta[name="theme-color"]')?.content,
    appleCapable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content,
    appleStatus: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.content,
    appleTitle: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content,
    appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'),
  }));
  check('iOS PWA meta tags present', metas.appleCapable === 'yes' && metas.appleTitle && metas.appleIcon, JSON.stringify(metas));

  const realErrors = errors.filter((e) => !/Failed to load resource|net::ERR_INTERNET_DISCONNECTED|ERR_INTERNET_DISCONNECTED|favicon/i.test(e));
  check('no unexpected console/page errors', realErrors.length === 0, realErrors.join(' ; '));
  console.log('offline-time console errors (expected network failures):', errors.length - realErrors.length);
  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) console.log('FAILED:\n  ' + failed.map((f) => f.name + (f.detail ? ' [' + f.detail + ']' : '')).join('\n  '));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error('SCRIPT ERROR', err); process.exit(2); });
