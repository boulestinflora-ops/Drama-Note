// Drama notes · fonctionnement hors ligne de l'interface (les données, elles, viennent toujours du serveur).
const V = "dn-v58";
const SHELL = ["/", "/index.html", "/styles.css", "/js/early.js", "/js/config.js", "/js/calculs.js", "/js/cartes.js", "/js/boot.js", "/js/api.js", "/js/api-demo.js", "/js/app.js", "/vendor/supabase.js",
  "/fonts/black-han-sans.woff2", "/fonts/black-han-sans-ko-mini.woff2", "/fonts/bungee-latin-400-normal.woff2", "/fonts/gothic-a1-400.woff2", "/fonts/gothic-a1-700.woff2", "/fonts/gothic-a1-800.woff2", "/fonts/archivo-black.woff2", "/fonts/lexend-latin-400-normal.woff2", "/fonts/lexend-latin-600-normal.woff2", "/fonts/lexend-latin-700-normal.woff2", "/fonts/lexend-latin-800-normal.woff2", "/icons/icon-192.png", "/manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;   // Supabase, TMDB : jamais en cache
  // Réseau d'abord (pour avoir les mises à jour), cache si hors ligne.
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("/index.html"))));
});
