// Keeps the page itself, so that the emergency card opens in flight mode. It never keeps a photo, a reading or an answer.
const CACHE = 'baareek';
const FILES = /\/_next\/static\/[^"'\\\s<>)]+/g;

/** The page, its scripts and styles, and the fonts that the styles name. Files of an older version are removed. */
async function keepPage(response) {
  if (!response.ok) throw new Error('The page did not load, so the last good one is kept.');
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const files = new Set(html.match(FILES));
  await Promise.all(
    [...files].filter((file) => file.endsWith('.css')).map(async (file) => {
      const css = await (await fetch(file)).text();
      for (const [, font] of css.matchAll(/url\(["']?([^"')]+)/g)) files.add(new URL(font, new URL(file, location.href)).pathname);
    }),
  );
  const wanted = [...files].filter((file) => file.startsWith('/_next/static/'));
  const kept = (await cache.keys()).map(({ url }) => new URL(url).pathname);
  await cache.addAll(wanted.filter((file) => !kept.includes(file)));
  await cache.put('/', response);
  await Promise.all(kept.filter((file) => file !== '/' && !files.has(file)).map((file) => cache.delete(file)));
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(fetch('/', { cache: 'no-store' }).then(keepPage));
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== location.origin) return;
  if (request.mode === 'navigate' && pathname === '/') {
    event.respondWith(
      fetch(request).then(
        (response) => {
          if (response.ok) event.waitUntil(keepPage(response.clone()));
          return response;
        },
        () => caches.match('/'),
      ),
    );
  } else if (pathname.startsWith('/_next/static/')) {
    event.respondWith(caches.match(pathname).then((kept) => kept ?? fetch(request)));
  }
});
