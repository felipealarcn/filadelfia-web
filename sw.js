const VERSION = 'fil-v19';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'manifest.webmanifest',
  'img/logo-blanco.png', 'img/logo-azul.png', 'img/cruz-blanca.png', 'img/cruz-azul.png', 'img/icon-192.png', 'img/qr.png', 'img/avisos/culto-domingo-13dic.jpg', 'img/avisos/taller-evangelismo.jpg', 'img/avisos/avanzada-misionera.jpg', 'img/avisos/velada-fe.jpg',
  'fonts/Montserrat-Light.woff2', 'fonts/Montserrat-Medium.woff2', 'fonts/Montserrat-SemiBold.woff2', 'fonts/Montserrat-ExtraBold.woff2',
  'fonts/InstrumentSerif-Italic.woff2', 'fonts/InstrumentSerif-Regular.woff2', 'data/contenido.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => c.put(u, r))))).then(() => self.skipWaiting()));
});
// Otras apps comparten esta dirección: solo se borra lo propio y no se guarda nada de ellas.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith('fil-v')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const url = new URL(req.url);
  // datos y código: red primero (para ver cambios), caché si no hay internet
  if (url.pathname.endsWith('.json') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); return r; })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  // imágenes y fuentes: del caché al instante y se actualizan por detrás (así un aviso reemplazado se ve en la siguiente visita)
  e.respondWith(caches.match(req).then(r => {
    const red = fetch(req).then(n => { if (n.ok) { const c = n.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return n; }).catch(() => r);
    return r || red;
  }));
});
