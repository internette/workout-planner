// The app's service worker: it lets Moonshot open with no connection.
//
// - The planner's pages (calendar, chronicle, spellbook, progress, profile and everything under them) are all the same
//   page: one planner that reads the address. Each one fetched from the network is kept as the "shell", and with no
//   connection any planner address gets the shell, which then opens on the plan saved on this device (see
//   frontend/data/offlinePlan.ts). The network always comes first, so an update or a sign-out is seen as soon as the
//   connection is back. A page that takes too long (a weak signal) gets the shell too, after a few seconds.
// - The build's own files (/_next/static, named by their contents, so never changed in place) come from the cache once
//   fetched. After each load the page sends the list of the files it used, and older builds' files are dropped.
// - Icons, the manifest and the like come from the cache and are refreshed behind the scenes.
// - Everything else (sign-in, /api, Supabase) goes to the network untouched. Only the page works with the plan's data.
// - Any other page with no connection gets the "No connection" page.
// Chrome only offers to install a site (our "Install Moonshot" prompt) that has a worker with a fetch handler.
const VERSION = 2;
const OFFLINE_CACHE = 'moonshot-offline-' + VERSION;
const SHELL_CACHE = 'moonshot-shell';
const STATIC_CACHE = 'moonshot-static';
const ASSET_CACHE = 'moonshot-assets';
const OFFLINE_PAGE = '/offline.html';
const SHELL_KEY = '/__shell';
const KEEP = [OFFLINE_CACHE, SHELL_CACHE, STATIC_CACHE, ASSET_CACHE];
// How long a page may take before the shell is shown instead. The network answer still lands in the cache.
const PAGE_TIMEOUT_MS = 6000;

const PLANNER = /^\/(calendar|chronicle|spellbook|progress|profile)(\/|$)/;
const isPlanner = (path) => path === '/' || PLANNER.test(path);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(OFFLINE_PAGE))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('moonshot-') && !KEEP.includes(k)).map((k) => caches.delete(k))))
      // The workout notification is gone; activating closes any still showing.
      .then(() => self.registration.getNotifications({ tag: 'moonshot-live' }))
      .then((list) => list.forEach((n) => n.close()))
      .catch(() => undefined)
      .then(() => self.clients.claim()),
  );
});

// The page says which build files it loaded (keep those, drop the rest), or that the person signed out (drop the shell,
// which has their name in it).
self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'keep' && Array.isArray(msg.urls)) {
    const keep = new Set(msg.urls.map((u) => new URL(u, self.location.origin).pathname));
    event.waitUntil(
      // The files the kept page names stay too: it may be newer than the page that sent the list.
      shellFiles()
        .then((named) => {
          named.forEach((u) => keep.add(u));
          return caches.open(STATIC_CACHE);
        })
        .then((cache) =>
          cache.keys().then((reqs) => Promise.all(reqs.filter((r) => !keep.has(new URL(r.url).pathname)).map((r) => cache.delete(r)))),
        )
        .catch(() => undefined),
    );
  } else if (msg.type === 'signedOut') {
    event.waitUntil(caches.delete(SHELL_CACHE).catch(() => undefined));
  }
});

const shell = () => caches.open(SHELL_CACHE).then((cache) => cache.match(SHELL_KEY));

// The build files a page names (scripts, styles, fonts), by path.
const filesIn = (html) => [...new Set((html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []))];
const shellFiles = () => shell().then((r) => (r ? r.text().then(filesIn) : []));

// A planner page from the network, kept as the shell when it's the real page (not a trip to the front door). The
// files it names are fetched now, so the page can open offline even if it never finishes loading here.
function plannerPage(request) {
  return fetch(request).then((res) => {
    if (res.ok && res.type === 'basic' && (res.headers.get('content-type') || '').includes('text/html')) {
      const copy = res.clone();
      caches
        .open(SHELL_CACHE)
        .then((cache) => cache.put(SHELL_KEY, copy.clone()))
        .then(() => copy.text())
        .then((html) =>
          caches.open(STATIC_CACHE).then((cache) =>
            Promise.all(filesIn(html).map((u) => cache.match(u).then((hit) => hit || cache.add(u)).catch(() => undefined))),
          ),
        )
        .catch(() => undefined);
    }
    return res;
  });
}
const offlinePage = () => caches.match(OFFLINE_PAGE).then((r) => r || Response.error());

function navigate(request) {
  const path = new URL(request.url).pathname;
  if (!isPlanner(path)) return fetch(request).catch(offlinePage);
  const network = plannerPage(request);
  return new Promise((resolve) => {
    let done = false;
    const answer = (res) => {
      if (done) return;
      done = true;
      resolve(res);
    };
    // Slow: the shell, if there is one. Without one, keep waiting for the network.
    const timer = setTimeout(() => shell().then((r) => r && answer(r)), PAGE_TIMEOUT_MS);
    network
      .then((res) => {
        clearTimeout(timer);
        answer(res);
      })
      .catch(() => {
        clearTimeout(timer);
        shell()
          .then((r) => r || offlinePage())
          .then(answer, () => answer(Response.error()));
      });
  });
}

// A build file: from the cache, or fetched and kept.
function staticFile(request) {
  return caches.open(STATIC_CACHE).then((cache) =>
    cache.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((res) => {
          if (res.ok) cache.put(request, res.clone()).catch(() => undefined);
          return res;
        }),
    ),
  );
}

// An icon or the manifest: from the cache at once, refreshed from the network for next time.
function asset(event) {
  const { request } = event;
  return caches.open(ASSET_CACHE).then((cache) =>
    cache.match(request).then((hit) => {
      const fresh = fetch(request).then((res) => {
        if (res.ok && res.type === 'basic') cache.put(request, res.clone()).catch(() => undefined);
        return res;
      });
      if (hit) {
        event.waitUntil(fresh.catch(() => undefined));
        return hit;
      }
      return fresh;
    }),
  );
}

const ASSETS = /^\/(icons\/|brand\/|icon\.svg$|favicon\.ico$|apple-icon\.png$|manifest\.webmanifest$|sounds\/)/;

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Chrome throws on this combination, and it is not ours to answer anyway.
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') return event.respondWith(navigate(request));
  if (url.pathname.startsWith('/_next/static/')) return event.respondWith(staticFile(request));
  if (ASSETS.test(url.pathname)) return event.respondWith(asset(event));
  // Anything else goes to the network as if there were no worker.
});
