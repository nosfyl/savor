// lets the box open with no signal: the page, its parts and the pictures already seen are kept on the device.
// what's in the box, and what's changed meanwhile, is app.js's business
const APP = '/apps/savor', SHELL = 'savor-shell-1', PICS = 'savor-pics-1';
const PARTS = ['', '/app', '/food', '/style', '/starters'], KEPT = ['/icon', '/icon-512', '/manifest', '/fonts/jetbrains', '/fonts/sharetech'];
const good = (r) => r.ok && r.type === 'basic' && !r.redirected;
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(SHELL); await Promise.all([...PARTS, ...KEPT].map(async (p) => { try { const r = await fetch(APP + p, { credentials: 'same-origin', cache: 'reload' }); if (good(r)) await c.put(APP + p, r); } catch {} })); await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (/^savor-(shell|pics)-/.test(k) && k !== SHELL && k !== PICS) await caches.delete(k); await self.clients.claim(); })()));

// the newest from the ship if it answers in time, else what we have
async function latest(e, key) {
  const c = await caches.open(SHELL), old = await c.match(key), net = fetch(e.request).then(async (r) => { if (good(r)) await c.put(key, r.clone()); return r; });
  if (!old) return net; e.waitUntil(net.catch(() => {}));
  return Promise.race([net.then((r) => (r.status >= 500 ? old : r), () => old), new Promise((ok) => setTimeout(() => ok(old), 3500))]);
}
// what never changes: ours first
async function kept(e, name, key, most) {
  const c = await caches.open(name), old = await c.match(key); if (old) return old; const r = await fetch(e.request);
  if (good(r)) { const copy = r.clone(); e.waitUntil((async () => { try { await c.put(key, copy); if (most) { const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - most))) await c.delete(k); } } catch {} })()); } return r;
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(APP)) return;
  const p = u.pathname.slice(APP.length).replace(/\/$/, '');
  if (p.startsWith('/photo/')) e.respondWith(kept(e, PICS, APP + p, 150)); else if (KEPT.includes(p)) e.respondWith(kept(e, SHELL, APP + p)); else if (PARTS.includes(p)) e.respondWith(latest(e, APP + p));
});
