/* keeps the app usable without a signal */
const C = 'themis-v8-4', F = ['index.html', 'app.js', 'zh.js', 'jadwal.js', 'peta.js', 'posisi.js', 'fakta.js', 'feed.js', 'core.js', 'engine.js', 'rata.js', 'base.css', 'app.css', 'manifest.json', 'fonts/jakarta-500.woff2', 'fonts/jakarta-600.woff2', 'fonts/jakarta-700.woff2', 'fonts/jakarta-800.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('themis-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const nav = e.request.mode === 'navigate' && /\/app\/$/.test(new URL(e.request.url).pathname); if (e.request.method !== 'GET' || !nav && !F.some(f => new URL(e.request.url).pathname.endsWith('/' + f))) return; const old = () => nav ? caches.match('index.html') : caches.match(e.request, { ignoreSearch: true });
  const net = fetch(e.request).then(r => { if (!r.ok) throw r; if (!nav) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; });
  /* a stuck signal must not leave an empty screen: after two seconds the copy on the phone is used */
  e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 2000))]).catch(() => old().then(r => r || net))); });
