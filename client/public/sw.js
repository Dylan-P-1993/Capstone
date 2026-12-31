// Grimoire's service worker: keeps the app itself on the device, so it opens on a bad or no connection.
// API answers aren't cached here. The app saves its own copies of rules and characters (see src/offline).
const CACHE = 'grimoire-app-v1';
// On a bad connection, how long to wait for a fresh page before opening the saved one.
const SLOW_MS = 3000;

/** The built files a page loads, read from its HTML. */
const filesIn = (html) => [...html.matchAll(/(?:src|href)="(\/[^/"][^"]*)"/g)].map((m) => m[1]);

/** Saves the app page, and removes built files that the new page no longer uses. */
async function savePage(cache, res) {
  const html = await res.clone().text();
  await cache.put('/', res);
  const used = new Set(filesIn(html));
  for (const req of await cache.keys()) {
    const { pathname } = new URL(req.url);
    if (pathname.startsWith('/assets/') && !used.has(pathname)) await cache.delete(req);
  }
  return used;
}

// When installed, save the app page and everything it needs to open.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const res = await fetch('/', { cache: 'no-cache' });
      if (!res.ok) return;
      const files = await savePage(cache, res);
      // One missing file shouldn't stop the rest from being saved.
      await Promise.all(['/manifest.webmanifest', ...files].map((file) => cache.add(file).catch(() => {})));
    })().catch(() => {}),
  );
  self.skipWaiting();
});

// Delete app caches from older versions. The app's saved rules and characters are left alone.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('grimoire-app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Opens pages from the network to get updates, but uses the saved app if the network fails or is too slow. */
async function openPage(request) {
  const cache = await caches.open(CACHE);
  const live = fetch(request).then((res) => {
    // Pages with one rule's text filled in by the server aren't kept as the app's copy.
    const plainApp = !res.headers.get('X-Grimoire-Prerendered');
    if (res.ok && plainApp && (res.headers.get('content-type') || '').includes('text/html')) savePage(cache, res.clone());
    return res;
  });
  const saved = await cache.match('/');
  if (!saved) return live;
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, saved));
  const shown = await Promise.race([live.catch(() => saved), slow]);
  // The saved app opened, but the server sent a newer one after: tell the page, so it can offer to reload.
  if (shown === saved) {
    const old = filesIn(await saved.clone().text()).join(' ');
    live.then(async (res) => {
      if (!res.ok || filesIn(await res.clone().text()).join(' ') === old) return;
      for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage({ type: 'grimoire-updated' });
    }).catch(() => {});
  }
  return shown;
}

/** Built files have a fingerprint in their names, so a saved copy is always right. */
async function savedFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

/** Uses the saved copy straight away, and fetches a fresh one for next time. */
async function savedThenUpdate(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  const live = fetch(request).then((res) => {
    // Fonts from Google come back "opaque", which can't be checked, but are still safe to save.
    if (res.ok || res.type === 'opaque') cache.put(request, res.clone());
    return res;
  });
  if (!saved) return live;
  live.catch(() => {});
  return saved;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api')) return;
    if (request.mode === 'navigate') event.respondWith(openPage(request));
    else if (url.pathname.startsWith('/assets/')) event.respondWith(savedFirst(request));
    else event.respondWith(savedThenUpdate(request));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(savedThenUpdate(request));
  }
});
