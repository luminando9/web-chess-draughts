// Keeps a copy of the game in the browser so that it works offline.

// Makes this file a module, so that `self` can be given its real type.
export {};

declare const self: ServiceWorkerGlobalScope;

/** Filled in by the build (see vite.config.ts) with every file the game needs. */
declare const __FILES__: readonly string[];
/** Filled in by the build. It changes whenever any of those files does. */
declare const __VERSION__: string;

/** Other projects may share this origin, so only caches with this prefix are ever touched. */
const PREFIX = 'web-chess-draughts-';
const CACHE = PREFIX + __VERSION__;
const HOME = self.registration.scope;

const ownCaches = async () => (await caches.keys()).filter((name) => name.startsWith(PREFIX));

self.addEventListener('install', (event) => {
  // `reload` skips the browser's own cache, which could still hold files from the last version.
  const files = [HOME, ...__FILES__.map((file) => new URL(file, HOME).href)];
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(files.map((file) => new Request(file, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // The previous version stays, in case a page still needs one of its files.
      const others = (await ownCaches()).filter((name) => name !== CACHE);
      await Promise.all(others.slice(0, -1).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data !== 'update') return;
  event.waitUntil(
    (async () => {
      // Another tab could be in the middle of a game, so wait until this is the only one.
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (pages.filter((page) => page.url.startsWith(HOME)).length <= 1) await self.skipWaiting();
    })(),
  );
});

async function respond(request: Request): Promise<Response> {
  // Pages are stored as folders, but can also be asked for as /es or /es/index.html.
  const pathname = new URL(request.url).pathname.replace(/\/index\.html$/, '/');
  const addresses = [pathname, `${pathname}/`].map((path) => new URL(path, HOME).href);
  for (const name of [CACHE, ...(await ownCaches())]) {
    const cache = await caches.open(name);
    for (const address of addresses) {
      const stored = await cache.match(address);
      if (stored) return stored;
    }
  }
  return fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && request.url.startsWith(HOME)) event.respondWith(respond(request));
});
