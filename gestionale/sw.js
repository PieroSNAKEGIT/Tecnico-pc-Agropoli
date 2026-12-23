/* Gestionale Interventi — service worker per il funzionamento offline.
   Al primo caricamento da HTTPS salva app, manifest e icone nella cache:
   da quel momento l'app si apre anche senza internet. */
var CACHE = 'gestionale-interventi-v6';
var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  /* interventi.enc.json (dati criptati di Sam): sempre dalla rete, mai dalla cache vecchia.
     Se sei offline la richiesta fallisce e l'app usa i dati gia' sul telefono. */
  if (url.pathname.endsWith('/interventi.enc.json')) {
    event.respondWith(fetch(event.request));
    return;
  }

  /* Pagine: prima la rete (così gli aggiornamenti arrivano subito),
     se sei offline usa la copia salvata. */
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
          return res;
        })
        .catch(function () { return caches.match('./index.html'); })
    );
    return;
  }

  /* Icone e manifest: prima la cache, poi la rete. */
  event.respondWith(
    caches.match(event.request).then(function (hit) {
      return hit || fetch(event.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(event.request, copy); });
        return res;
      });
    })
  );
});
