/* FoodMap service worker: app shell cached on install, map tiles cached as you browse,
   so the map and handover codes keep working with poor or no signal. */
const SHELL = "foodmap-shell-v2", TILES = "foodmap-tiles-v1";
const TILE_HOSTS = ["tiles.maps.eox.at", "server.arcgisonline.com", "s3.amazonaws.com", "tiles.openfreemap.org"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(["./", "./index.html", "./manifest.webmanifest"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ![SHELL, TILES].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (TILE_HOSTS.includes(url.hostname)) {
    // tiles: cache first, refresh in the background
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin === location.origin && url.pathname.includes("/api/")) return;   // account data always comes from the server
  if (url.origin === location.origin) {
    // app files: network first so updates arrive, cache as fallback offline
    e.respondWith(fetch(e.request).then(r => { if (r.ok) caches.open(SHELL).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html"))));
  }
});
