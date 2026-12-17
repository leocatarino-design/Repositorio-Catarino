/* Service worker: deixa o app funcionando offline depois da primeira abertura. */
const CACHE = 'arena-gestao-v2';
const ARQUIVOS = ['./', './index.html', './css/styles.css', './js/store.js', './js/app.js', './manifest.webmanifest',
  './img/logo.png', './img/icon-192.png', './img/icon-512.png', './img/apple-touch-icon.png',
  './fonts/barlow-400.woff2', './fonts/barlow-500.woff2', './fonts/barlow-600.woff2', './fonts/barlow-700.woff2',
  './fonts/barlow-condensed-700.woff2', './fonts/barlow-condensed-800.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// rede primeiro (pega atualizações), cache quando estiver sem internet
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
