/* SchachArena Service Worker – App offline verfügbar, API immer frisch */
const CACHE = "schacharena-v10";
const ASSETS = ["./", "index.html", "style.css", "extra.css", "app.js", "extra.js", "arena2.js", "arena2.css", "icons.js", "icons.css", "engine.js", "manifest.json", "icon.svg", "datenschutz.html", "impressum.html"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.startsWith("/api/")) return; // API nie cachen
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match("index.html")))
  );
});
