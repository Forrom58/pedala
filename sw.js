// Pedala – prima la rete (file sempre aggiornati), la copia salvata solo senza rete.
// Stesso metodo delle altre app. Cambiare CACHE a ogni nuova versione.
const CACHE = 'pedala-v0.23.1';
const FILE = ['./', 'index.html', 'style.css', 'app.js', 'piano.js', 'utenti.js', 'progressi.js', 'motori.js', 'manifest.json',
  'icon-192-v4.png', 'icon-512-v4.png', 'icon-maskable-512-v6.png'];
// Saluti e frasi del sergente: se uno manca l'aggiornamento si installa lo stesso
const VOCI = ['daniel', 'noemi', 'romeo', 'rosita',
  'fine-missione', 'fine-non-male', 'fine-prossima', 'fine-riposo',
  'meta-divano', 'meta-lamenti', 'meta-respira', 'meta-smettere'].map(n => 'voci/' + n + '.mp3');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))
      .then(() => Promise.allSettled(VOCI.map(f => c.add(new Request(f, { cache: 'reload' }))))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(r => {
        if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return r;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
