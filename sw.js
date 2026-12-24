const VERSION = 'fil-v31';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/plan.js', 'js/imagen.js', 'manifest.webmanifest', 'data/contenido.json',
  'img/logo-blanco.png', 'img/logo-azul.png', 'img/logo-negro.png', 'img/icon-192.png', 'img/portada-m.jpg', 'img/com/jovenes-blanco.png', 'img/com/union-femenil-blanco.png', 'img/com/ninez-y-adolescencia-blanco.png', 'img/com/alabanza-blanco.png', 'img/com/misiones-negro.png', 'img/com/jovenes-negro.png', 'img/com/union-femenil-negro.png', 'img/com/ninez-y-adolescencia-negro.png', 'img/com/alabanza-negro.png', 'img/qr.png', 'img/com/misiones-blanco.png',
  'fonts/Montserrat-Medium.woff2', 'fonts/Montserrat-SemiBold.woff2', 'fonts/InstrumentSerif-Italic.woff2', 'fonts/InstrumentSerif-Regular.woff2',
  'fonts/Bricolage-Condensada.woff2', 'fonts/Bricolage-SemiBold.woff2'];

// Si algo del armazón no baja bien o el contenido está mal escrito, la versión nueva no se instala y sigue la anterior completa.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' }))).then(() => c.match('data/contenido.json')).then(r => r.json())).then(() => self.skipWaiting()));
});
// Otras apps comparten esta dirección: solo se borra lo propio y no se guarda nada de ellas.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith('fil-v')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const guardar = (req, r) => { const c = r.clone(); return caches.open(VERSION).then(x => x.put(req, c)).catch(() => { }); };

// Datos y código: red primero para ver los cambios. Con red lenta (3 s), caída o con error, se usa lo guardado.
async function redPrimero(e) {
  const req = e.request, c = await caches.open(VERSION);
  const guardada = async () => await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? c.match('index.html') : undefined);
  const red = fetch(req, { cache: 'no-cache' }).then(async r => {
    // un JSON mal escrito no reemplaza la copia buena
    if (r.ok && new URL(req.url).pathname.endsWith('.json')) { try { await r.clone().json(); } catch { return new Response('', { status: 502 }); } }
    if (r.ok) e.waitUntil(guardar(req, r));
    return r;
  });
  const r = await Promise.race([red.catch(() => null), new Promise(ok => setTimeout(ok, 3000, null))]);
  if (r?.ok) return r;
  return await guardada() || r || red;
}
// Imágenes y tipografías: lo guardado al instante y se actualiza por detrás.
async function guardadoPrimero(e) {
  const r = await (await caches.open(VERSION)).match(e.request);
  const red = fetch(e.request).then(n => { if (n.ok) e.waitUntil(guardar(e.request, n)); return n; });
  if (r) { e.waitUntil(red.catch(() => { })); return r; }
  // sin red, en pantalla ancha, sirve la portada liviana
  return e.request.url.endsWith('/img/portada.jpg') ? red.catch(async () => await (await caches.open(VERSION)).match('img/portada-m.jpg') || Response.error()) : red;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(e.request.mode === 'navigate' || /\.(json|js|css)$/.test(u.pathname) ? redPrimero(e) : guardadoPrimero(e));
});
