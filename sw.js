/* B.U.D.D.H.I. Code offline support: keeps the app and the language runners it has used,
   so you can write and run code without internet. */
const VERSION = "20261225070023";
const APP = "buddhi-code-" + VERSION, RT = "buddhi-code-rt-1";
const SHELL = ["./", "index.html", "config.js", "i18n.js", "editor.js", "app.js", "run-worker.js", "py-worker.mjs", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "licenses.txt"];
self.addEventListener("install", e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("buddhi-") && k !== APP && k !== RT).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/rt/") || /webllm(-worker)?\.js$/.test(url.pathname)) {
    // the runners never change within a version: keep them after the first use
    e.respondWith(caches.open(RT).then(async c => { const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit; const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }));
    return;
  }
  e.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(APP).then(c => c.put(req, copy)); } return r; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(h => h || caches.match("index.html"))));
});
