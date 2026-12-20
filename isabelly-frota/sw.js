// Permite abrir o sistema sem internet depois do primeiro acesso.
const CACHE = 'isabelly-frota-v3';
const FILES = ['./', './index.html', './css/style.css', './js/importar.js', './js/pdf.js', './js/modulos.js', './js/email.js', './js/perfil.js', './js/licenca.js', './js/app.js', './js/vendor/qrcode.js', './manifest.json', './assets/logo.png', './assets/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Rede primeiro (pega atualizações), cache se estiver offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
