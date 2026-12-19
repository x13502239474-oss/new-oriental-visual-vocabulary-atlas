/* Visual Vocabulary Atlas — service worker
 * App shell + vocabulary data + visited images are cached for offline study.
 * Bump VERSION when the shell changes; old caches are removed on activate.
 */
const VERSION = 'vva-v1.4.0-dictation';
const CORE = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './js/app.js',
  './js/store.js',
  './js/ui.js',
  './data/words.json',
  './data/image-manifest.json',
  './assets/fonts/fraunces-latin.woff2',
  './assets/fonts/manrope-latin.woff2',
  './assets/fonts/jetbrains-mono-latin.woff2',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];
const IMAGE_CACHE_LIMIT = 160; // keep install light even when all 1842 plates exist

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })));
    // Pre-cache the first batch of word images (all 1,842 plates exist; capped to keep install light).
    try {
      const res = await fetch('./data/image-manifest.json', { cache: 'reload' });
      if (res.ok) {
        const manifest = await res.json();
        const files = Object.values(manifest.images || {}).slice(0, IMAGE_CACHE_LIMIT).map((img) => `./${img.file}`);
        if (files.length) {
          await Promise.all(files.map(async (file) => {
            try {
              const r = await fetch(file);
              if (r.ok) await cache.put(file, r);
            } catch { /* one missing image must not break install */ }
          }));
        }
      }
    } catch { /* offline install of the core still succeeds */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isSameOrigin(url) { return new URL(url, self.location.href).origin === self.location.origin; }

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!isSameOrigin(url)) return;

  // 1. Navigations: network first, fall back to cached app shell (hash routes all use index.html).
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(VERSION);
        cache.put('./index.html', fresh.clone()).catch(() => {});
        return fresh;
      } catch {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  // 2. Vocabulary payload and manifest: network first so updates arrive, cached copy offline.
  if (url.pathname.endsWith('/data/words.json') || url.pathname.endsWith('/data/image-manifest.json')) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
        return fresh;
      } catch {
        return (await cache.match(req)) || Response.error();
      }
    })());
    return;
  }

  // 3. Word images: cache first, then network; cache what you view for offline study.
  if (url.pathname.includes('/images/words/')) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
        return fresh;
      } catch {
        return Response.error();
      }
    })());
    return;
  }

  // 4. Other same-origin static assets: cache first with background refresh.
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then((fresh) => {
      if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
      return fresh;
    }).catch(() => cached || Response.error());
    return cached || network;
  })());
});
