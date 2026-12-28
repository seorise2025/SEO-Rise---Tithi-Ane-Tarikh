// Keeps the app working with no signal. All dates are worked out on the phone, so only the AI and the account need the network.
const V = 'gp-14', SHELL = ['app', 'app.css', 'astronomy.browser.min.js', 'engine.js', 'data.js', 'festivals.js', 'sources.js', 'tools.js', 'legal.js', 'kundli.js', 'cloud.js', 'app.js', 'work.js', 'icons/192.png'];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('gp-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (e.request.method !== 'GET' || (!font && (u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/healthz'))) return;
  const net = () => fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; });
  e.respondWith(font ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
