/* Buku Kas — service worker v1.9 (PWA).
   ATURAN UPDATE: PWA SELALU mengikuti update web tanpa install ulang.
   - index.html & navigasi: NETWORK-FIRST (selalu ambil versi terbaru dari
     server; cache hanya fallback bila offline).
   - Aset statis same-origin (ikon, manifest): cache-first, cache berversi
     "bukukas-v1.9"; cache lama dihapus saat SW baru aktif.
   - Cek update tiap halaman dibuka (registration.update() di halaman) +
     skipWaiting + clients.claim, supaya versi baru langsung aktif.
   - Respons Firestore / googleapis / gstatic TIDAK PERNAH di-cache
     (bukan same-origin, dilewati di sini). */
var CACHE = "bukukas-v1.9";
var STATIC_ASSETS = ["/tools/catatan-keuangan/manifest.webmanifest", "/tools/catatan-keuangan/icon-192.png", "/tools/catatan-keuangan/icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(STATIC_ASSETS); })
      .then(function () { return self.skipWaiting(); })
      .catch(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return; /* Firestore & CDN: jangan sentuh */
  var isNav = e.request.mode === "navigate" ||
    u.pathname === "/tools/catatan-keuangan/" ||
    u.pathname === "/tools/catatan-keuangan/index.html";
  var isStatic = STATIC_ASSETS.some(function (p) {
    return u.pathname === p;
  });

  if (isNav) {
    /* NETWORK-FIRST: versi terbaru selalu menang; cache hanya bila offline. */
    e.respondWith(
      fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(e.request, { ignoreSearch: true });
      })
    );
    return;
  }

  if (isStatic) {
    /* CACHE-FIRST berversi untuk aset statis. */
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
        return hit || fetch(e.request).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
          }
          return res;
        });
      })
    );
  }
  /* Selain itu (mis. font Google): biarkan jaringan apa adanya, tanpa cache. */
});
