// Pedala – funzionamento senza rete. Cambiare CACHE a ogni nuova versione.
const CACHE = 'pedala-v0.2.1';
const FILE = ['./', 'index.html', 'style.css', 'app.js', 'motori.js', 'manifest.json',
  'icon-192-v2.png', 'icon-512-v2.png', 'icon-maskable-512-v2.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
