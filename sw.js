// Offline copy of the app. Raise the number in VERSION with every upload.
// PREFIX must be unique per app: all apps on one github.io address share the same cache storage,
// so this file may only ever delete caches that start with its own PREFIX.
const PREFIX = "aag-accounts-";
const VERSION = PREFIX + "6";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
// cache:"reload" skips the browser's HTTP cache, so a new version never stores old files.
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // The page: network first (so uploads show at once), saved copy when offline or slower than 4 seconds.
  if (req.mode === "navigate") {
    e.respondWith(caches.open(VERSION).then(async c => {
      const saved = () => c.match("index.html").then(r => r || c.match("./"));
      try {
        const r = await Promise.race([fetch(req, {cache: "no-store"}), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 4000))]);
        if (r && r.ok) { c.put("index.html", r.clone()); return r; }
        return (await saved()) || r;
      } catch (err) { return (await saved()) || Response.error(); }
    }));
    return;
  }
  // Everything else: saved copy first, refreshed in the background.
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(req, {ignoreSearch: true});
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit || Response.error());
    return hit || net;
  }));
});
