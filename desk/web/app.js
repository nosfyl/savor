// at /savor it's the public side: the same box with only the public recipes, nothing to change, and timers kept in the page.
// Savor: a recipe rolodex. the ship keeps everything (see app/savor.hoon); food.js knows the cooking
import * as F from '/apps/savor/food';
const GUEST = !/^\/apps\//.test(location.pathname), API = '/apps/savor/api/', $ = (id) => document.getElementById(id), main = $('main');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(max-width: 760px)');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('savor.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('savor.' + k, JSON.stringify(v)); } catch {} };

// h('b', {onclick}, 'text', node): text is always text, so nothing in a recipe can become markup
export function h(tag, p, ...kids) {
  const e = document.createElement(tag);
  for (const k in p || {}) { const v = p[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k === 'data') Object.assign(e.dataset, v); else if (k.startsWith('on') || k in e && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat(3).filter((x) => x != null && x !== false && x !== '')); return e;
}
const svg = (d) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return t.content.firstChild; };
const I = {
  home: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c0-3.5 2.5-5.5 5.5-5.5s5.5 2 5.5 5.5M15.5 5.3a3 3 0 0 1 0 5.4M17.5 14c1.9.8 3 2.6 3 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', clock: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>', dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h0M15.5 15.5h0M12 12h0" stroke-width="2.6"/>',
  globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c5 5 5 11 0 16M12 4c-5 5-5 11 0 16"/>',
  drum: '<path d="M5 9h14v10H5zM7 6h10M9 3.5h6"/>', grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', star: '<path d="M12 4l2.4 5 5.6.7-4.100 3.800 1.100 5.500L12 16.300 7 19l1.100-5.500L4 9.700 9.600 9z"/>', edit: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', share: '<path d="M12 15V4M8 7.500L12 4l4 3.500M6 12v7h12v-7"/>', print: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z"/>', cal: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>', cart: '<path d="M3 5h3l2 10h9l2-7H7"/><circle cx="9.500" cy="19" r="1"/><circle cx="16" cy="19" r="1"/>', trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', copy: '<path d="M8 8h11v11H8zM5 15V5h10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', say: '<path d="M4 10v4h3l5 4V6L7 10zM15.500 9a4 4 0 010 6"/>', left: '<path d="M14 6l-6 6 6 6"/>',
};
const ib = (i, label, onclick, on) => h('button', { class: 'ib' + (on ? ' on' : ''), title: label, 'aria-label': label, onclick }, svg(I[i]));

// ---------------------------------------------------------------- vantage: wear its colours, go where it says
const tell = (m) => { if (parent !== window) parent.postMessage(m, location.origin); };
addEventListener('message', (e) => {
  if (parent === window || e.source !== parent || e.origin !== location.origin || !e.data) return; const m = e.data;
  if (m.vantage === 'go' && typeof m.path === 'string') location.hash = m.path.split('#')[1] || '#/';
  else if (m.vantage === 'theme' && m.vars) { wear(m); save('look', { light: !!m.light, vars: m.vars }); }
});

// ---------------------------------------------------------------- the ship
let S = null, OFF = false, edits = 0; // OFF: the ship isn't answering
async function api(path, body, method) {
  const far = (m) => { setOff(true); return Object.assign(Error(m), { off: true }); }, slow = body instanceof Blob || path === 'fetch' || path === 'state'; let r;
  try { r = await fetch(API + path, { signal: AbortSignal.timeout(slow ? 90000 : 15000), ...(body === undefined && !method ? {} : { method: method || 'POST', headers: body instanceof Blob ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body) }) }); } catch { throw far('Can’t reach your ship'); }
  if (r.status === 403) { window.caches?.delete('savor-state'); if (Date.now() - load('out', 0) > 60000) { save('out', Date.now()); location.reload(); } throw far('Logged out'); }
  if (r.status >= 502 && r.status <= 504 && path !== 'fetch') throw far('Your ship isn’t answering');
  setOff(false); if (!r.ok) throw Object.assign(Error(r.status === 507 ? 'No room left for photos' : 'The ship said no (' + r.status + ')'), { status: r.status });
  return r.status === 204 ? null : r;
}
const setOff = (v) => { if (OFF !== v) { OFF = v; drawOff(); } }, drawOff = () => { const e = $('off'), n = Q.length; e.hidden = !OFF; e.textContent = n ? `offline · ${n}` : 'offline'; };
const str = (x, n = 300) => (typeof x === 'string' ? x.slice(0, n) : ''), numb = (x, d = 0) => (typeof x === 'number' && isFinite(x) ? x : d);
// a recipe can come from another ship or a file: only what we know, and only in the shape we expect
function clean(b) {
  b = b && typeof b === 'object' ? b : {};
  return { name: str(b.name).trim() || 'Untitled', serves: Math.max(1, Math.min(500, numb(b.serves, 4))), yield: str(b.yield, 80), prep: Math.max(0, numb(b.prep)), cook: Math.max(0, numb(b.cook)), tags: (Array.isArray(b.tags) ? b.tags : []).filter((t) => typeof t === 'string' && t && !/^\[object object\]$/i.test(t)).map((t) => t.slice(0, 30)).slice(0, 12), ings: str(b.ings, 12e3), steps: str(b.steps, 24e3), notes: str(b.notes, 8e3), by: b.by === '[object Object]' ? '' : str(b.by, 80), src: /^https?:\/\//i.test(b.src || '') ? str(b.src, 500) : '', photo: Number.isInteger(b.photo) ? b.photo : null, thumb: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.thumb || '') && b.thumb.length < 3e4 ? b.thumb : '', fav: !!b.fav, of: /^~[a-z-]+\/\d+$/.test(b.of || '') ? b.of : '' };
}
// the list, the plan, the pantry and the log are things with an id of our own making and the time they last changed:
// the later change wins, on the ship and between ships (see app/savor.hoon). the list and the plan can be someone else's words
const SOFT = new Set(['shop', 'pantry', 'plan', 'cook']);
function tidy(kind, b, id) {
  const c = numb(b.c), by = str(b.by, 60);
  if (kind === 'shop') return { id, c, by, n: str(b.n, 200) || '?', q: typeof b.q === 'number' && isFinite(b.q) ? b.q : null, u: str(b.u, 20), done: !!b.done, from: (Array.isArray(b.from) ? b.from : []).filter((f) => f && typeof f.r === 'string').map((f) => ({ r: str(f.r, 90), n: str(f.n, 120) })) };
  if (kind === 'plan') return { id, c, by, d: str(b.d, 10), r: Number.isInteger(b.r) ? b.r : null, o: str(b.o, 60), n: str(b.n, 200), m: numb(b.m), s: numb(b.s), text: str(b.text, 200), k: numb(b.k, 1) || 1, done: !!b.done };
  return { ...b, id, c };
}
const byKind = (k) => S.recs.filter((r) => r.kind === k), recipes = () => byKind('recipe');
// a recipe by its number, or '~ship/number' for one lent to us because it's on a plan we share. kept ones know where they're from
const rec = (id) => (typeof id === 'string' && id[0] === '~' ? S.lent.find((r) => r.id === id) : S.recs.find((r) => r.kind === 'recipe' && r.id === +id));
const refOf = (r) => (r.lent ? r.id : `${S.ship}/${r.id}`), fromOf = (r) => [{ r: refOf(r), n: r.b.name }];
const byRef = (ref) => { const [o, n] = ref.split('/'); return o === S.ship ? rec(n) : recipes().find((r) => r.b.of === ref) || rec(ref); }, mealRec = (p) => (p.b.r == null ? null : byRef(`${p.b.o || S.ship}/${p.b.r}`));
const mates = () => Object.keys(S.mates).filter((m) => S.mates[m] === 'on');
function adopt(s) {
  s.settings ||= {}; s.links ||= {}; s.mates ||= {}; s.recs = [...s.recs, ...(s.items || [])].filter((r) => r.b && typeof r.b === 'object'); delete s.items;
  for (const r of s.recs) r.b = r.kind === 'recipe' ? clean(r.b) : tidy(r.kind, r.b, r.id); for (const g of s.gifts) g.b = clean(g.b);
  s.lent = (s.lent || []).map((r) => ({ ...r, lent: true, b: { ...clean(r.b), photo: null, fav: false } })); parsed.clear();
  if (!GUEST) for (const e of readQ()) overlay(s, e); for (const r of s.recs) if (SOFT.has(r.kind)) top = Math.max(top, r.at);
  s.recs.sort((a, b) => (a.b.c || 0) - (b.b.c || 0)); S = s; keepSoon();
}
const slugOf = (id) => S.recs.find((r) => r.id === +id)?.slug;
// where we are: ['r', id]. the owner's addresses are after a #, a visitor's are real ones
const where = () => { if (!GUEST) return location.hash.replace(/^#\/?/, '').split('/'); const g = location.pathname.split('/')[2]; return g ? ['r', S.recs.find((r) => r.slug === g)?.id] : ['']; };
const goTo = (h) => { if (!GUEST) { location.hash = h; return; } const m = h.match(/^#\/r\/(\d+)/), to = m ? '/savor/' + slugOf(m[1]) : '/savor'; if (to !== location.pathname) history.pushState(null, '', to); if (cooking) cooking.close(); render(); };
async function pull(n = 0) {
  if (GUEST) { const j = await (await fetch('/savor/json')).json(); adopt({ rev: 0, pals: [], gifts: [], links: {}, timers: load('gt', []).filter((t) => t.b && (t.at == null || t.at > Date.now() - 36e5)), settings: { units: load('gu', 'as') }, room: 0, ...j }); $('brandname').textContent = str(j.title, 80) || j.ship + '’s recipes'; return; }
  const mine = edits, s = await (await api('state')).json(); if (S && edits !== mine && n < 3) return pull(n + 1); adopt(s); } // changed something meanwhile: that answer's already old

// a copy of it all for when the ship can't be reached
let keepT = 0; const keepSoon = () => { if (GUEST || !window.caches) return; clearTimeout(keepT); keepT = setTimeout(keepNow, 600); };
async function keepNow() { if (!keepT || !S) return; clearTimeout(keepT); keepT = 0; try { await (await caches.open('savor-state')).put(API + 'state', new Response(JSON.stringify({ ...S, recs: recipes(), items: S.recs.filter((r) => SOFT.has(r.kind)) }))); } catch {} }
const kept = async () => { try { return await (await (await caches.open('savor-state')).match(API + 'state')).json(); } catch { return null; } };
document.addEventListener('visibilitychange', () => { if (document.hidden) keepNow(); });

// changes show at once, and wait in a line until the ship has them. a later one about the same thing (k) takes the place
// of the one before. what the ship refuses, we go back on
let Q = load('q', []), qKept = true, top = 0, flushT = 0, going = null;
const readQ = () => (Q = qKept ? load('q', Q) : Q), writeQ = (q) => { Q = q; try { localStorage.setItem('savor.q', JSON.stringify(q)); qKept = true; } catch { qKept = false; } drawOff(); };
const uid = () => 'i' + [...crypto.getRandomValues(new Uint8Array(9))].map((x) => x.toString(36).padStart(2, '0')).join('');
function tellShip(k, e) { if (GUEST) return; edits++; const q = readQ(), was = q.find((x) => x.k === k); writeQ([...q.filter((x) => x !== was), { ...e, k, n: uid(), ...(e.set && was ? { set: { ...was.set, ...e.set } } : {}) }]); keepSoon(); clearTimeout(flushT); flushT = setTimeout(flush, 0); }
const wipe = (path) => tellShip(path, { path, method: 'DELETE' });
const flush = () => (going ||= (navigator.locks ? navigator.locks.request('savor', drain) : drain()).finally(() => { going = null; if (!OFF && Q.length) flush(); }));
async function drain() {
  let old = OFF; try {
    while (readQ().length) {
      const ops = Q.filter((x) => x.op).slice(0, 60), l = ops.length ? ops : [Q[0]], e = l[0], sent = () => { const ns = new Set(l.map((x) => x.n)); writeQ(readQ().filter((x) => !ns.has(x.n))); };
      try {
        if (ops.length) { const r = await (await api('ops', { ops: ops.map((x) => x.op) })).json(); if (S.rev === r.was) S.rev = r.rev; if (r.took < ops.length) old = true; }
        else { if (e.set && old) await pull(); await api(e.set ? 'settings' : e.path, e.set ? S.settings : e.body, e.method); S.rev++; }
        sent();
      } catch (x) { if (x.off) throw x; sent(); if (x.status !== 404 || e.method !== 'DELETE') { toast(x.message || 'Not saved'); old = true; } }
    }
    if (old) { await pull(); drawDock(); calmly(); }
  } catch (x) { if (!x.off) toast(x.message); }
}
// the same changes, on top of what the ship just told us
function overlay(s, e) {
  if (e.op) { const o = e.op, was = s.recs.find((r) => r.id === o.id); if (was && was.at > o.at) return; s.recs = s.recs.filter((r) => r !== was); if (o.b) s.recs.push({ id: o.id, kind: o.kind, at: o.at, b: tidy(o.kind, o.b, o.id) }); return; }
  if (e.set) { Object.assign(s.settings, e.set); return; }
  const [what, id] = e.path.split('/'), gone = e.method === 'DELETE';
  if (what === 'rec') { if (gone) s.recs = s.recs.filter((r) => r.id !== +id); else { const r = s.recs.find((x) => x.id === +id); if (r) r.b = clean(e.body.b); } }
  else if (what === 'timer') { s.timers = s.timers.filter((t) => t.id !== id); if (!gone) s.timers.push({ id, at: e.body.at, b: e.body.b }); }
  else if (what === 'gift') s.gifts = s.gifts.filter((g) => g.id !== +id); else if (what === 'link') delete s.links[id];
}
function op(kind, b, id = uid()) {
  const at = (top = Math.max(Date.now(), top + 1)), old = S.recs.find((r) => r.id === id);
  if (b) { b = { ...b, id, c: b.c || at }; if (old) { old.b = b; old.at = at; } else { if (kind === 'shop' || kind === 'plan') b.by ||= S.ship; S.recs.push({ id, kind, at, b }); } } else S.recs = S.recs.filter((r) => r !== old);
  const { id: _, ...bare } = b || {}; tellShip('op/' + id, { op: { id, kind, at, b: b ? bare : null } }); return id;
}
// a new recipe needs its number from the ship, so that can't wait: no id back means it isn't saved
async function put(kind, b, id = null) {
  if (SOFT.has(kind)) return op(kind, b, id ?? undefined);
  const old = id != null && rec(id); if (old) { old.b = b; parsed.delete(id); tellShip('rec/' + id, { path: 'rec/' + id, body: { kind, b } }); return id; }
  try { const r = await (await api('rec', { kind, b })).json(); edits++; S.rev++; if (!rec(r.id)) S.recs.push({ id: r.id, kind, at: Date.now(), b }); keepSoon(); return r.id; } catch (e) { toast(e.message || 'Not saved'); return undefined; }
}
const drop = (id) => { const r = S.recs.find((x) => x.id === id); if (!r) return; if (SOFT.has(r.kind)) return void op(r.kind, null, id); S.recs = S.recs.filter((x) => x !== r); wipe('rec/' + id); };
// the list or the pantry, from how it was (base) to how it is now. only what differs is sent: someone else may be changing the rest
const listOf = (kind) => byKind(kind).map((r) => r.b);
function putOne(kind, items, base = listOf(kind)) {
  const was = new Map(base.map((b) => [b.id, b])), now = new Set(items.map((b) => b.id)); for (const id of was.keys()) if (!now.has(id)) drop(id);
  for (const b of items) { const o = b.id && was.get(b.id); if (!o || JSON.stringify(tidy(kind, o, 0)) !== JSON.stringify(tidy(kind, b, 0))) op(kind, b, b.id); }
}
const setting = (k, v) => { S.settings[k] = v; if (GUEST) save('gu', S.settings.units); tellShip('set', { set: { [k]: v } }); };
const units = () => S.settings.units || 'as';

const parsed = new Map();
const ingsOf = (r) => { let p = parsed.get(r.id); if (!p || r.id == null) { p = r.b.ings.split('\n').map((s) => s.trim()).filter(Boolean).map(F.parseLine); if (r.id != null) parsed.set(r.id, p); } return p; };
const stepsOf = (b) => b.steps.split(/\n+/).map((s) => s.trim()).filter(Boolean);
const cooksOf = (id) => byKind('cook').filter((c) => c.b.r === id).sort((a, b) => (a.b.d < b.b.d ? 1 : a.b.d > b.b.d ? -1 : b.id - a.id));
const starsOf = (id) => { const c = cooksOf(id).filter((x) => x.b.stars); return c.length ? c.reduce((n, x) => n + x.b.stars, 0) / c.length : 0; };
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, parseDay = (s) => new Date(s + 'T12:00'), addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return day(d); };
const since = (d) => { const n = Math.round((parseDay(day()) - parseDay(d)) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? n + 'd ago' : n < 60 ? Math.round(n / 7) + 'w ago' : n < 700 ? Math.round(n / 30.4) + 'mo ago' : Math.round(n / 365) + 'y ago'; };
const src = (b) => { if (b.photo == null) return b.thumb || ''; return GUEST ? `/savor/${S.recs.find((r) => r.b === b)?.slug}/photo` : '/apps/savor/photo/' + b.photo; };
const starText = (n) => '★★★★★'.slice(0, Math.round(n)), hhmm = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// what's in the house. water and ice always are
const pantry = () => listOf('pantry');
const inHouse = (n, P) => { const k = F.key(n); return /^(water|ice|ice cube|tap water|boiling water|warm water)$/.test(k) || P.some((p) => F.same(p.k, k)); };
const stocked = () => pantry().filter((p) => !p.out).map((p) => ({ ...p, k: F.key(p.n) }));
function canMake(r, P = stocked()) { const all = ingsOf(r).filter((i) => i.n && !i.head && !/optional|garnish/i.test(i.raw)), miss = all.filter((i) => !inHouse(i.n, P)); return { all: all.length, miss, pct: all.length ? 1 - miss.length / all.length : 0 }; }

// ---------------------------------------------------------------- small things
let toastT; function toast(text, act, f) { const t = $('toast'); t.replaceChildren(text, ...(act ? [h('button', { onclick: () => { t.classList.remove('on'); f(); } }, act)] : [])); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), act ? 6000 : 2400); }
let popEl = null, popFor = null; const unpop = () => { popEl?.remove(); popEl = null; popFor?.classList.remove('ctx'); popFor = null; };
function pop(at, ...kids) { unpop(); popEl = h('div', { class: 'pop' }, ...kids); document.body.append(popEl); const a = at.getBoundingClientRect(), w = popEl.offsetWidth, t = popEl.offsetHeight; popEl.style.left = Math.max(8, Math.min(a.left, innerWidth - w - 8)) + 'px'; popEl.style.top = (a.bottom + t + 10 < innerHeight ? a.bottom + 6 : Math.max(8, a.top - t - 6)) + 'px'; popEl.querySelector('input')?.focus({ preventScroll: true }); return popEl; }
addEventListener('pointerdown', (e) => { if (popEl && !popEl.contains(e.target)) unpop(); }, true);
// right-click (or hold a finger on) anything given a menu with rc(). a menu is a list of ['label', what it does, danger?],
// '-' for a line, or 'words' for a heading. what's falsy is left out
const MENUS = new WeakMap(), rc = (el, f) => { MENUS.set(el, f); return el; }, spot = (x, y) => ({ getBoundingClientRect: () => ({ left: x, top: y, bottom: y }) });
function menu(x, y, items, el) {
  items = items.filter(Boolean).filter((m, i, l) => m !== '-' || (i && i < l.length - 1 && l[i - 1] !== '-'));
  unpop(); popFor = el || null; popFor?.classList.add('ctx');
  popEl = h('div', { class: 'pop menu', role: 'menu', tabIndex: -1 }, items.map((m) => m === '-' ? h('hr') : typeof m === 'string' ? h('div', { class: 'mh' }, m) : h('button', { role: 'menuitem', class: m[2] ? 'danger' : '', onclick: () => { unpop(); m[1](x, y); } }, m[0])));
  document.body.append(popEl); popEl.style.left = Math.max(6, Math.min(x, innerWidth - popEl.offsetWidth - 6)) + 'px'; popEl.style.top = Math.max(6, y + popEl.offsetHeight + 6 < innerHeight ? y : Math.min(y, innerHeight - 6) - popEl.offsetHeight) + 'px';
  popEl.onkeydown = (e) => { const b = [...popEl.querySelectorAll('button')], i = b.indexOf(document.activeElement), to = { ArrowDown: (i + 1) % b.length, ArrowUp: i < 1 ? b.length - 1 : i - 1, Home: 0, End: b.length - 1 }[e.key]; if (to != null) { e.preventDefault(); b[to].focus(); } if (e.key !== 'Escape') e.stopPropagation(); };
  popEl.focus({ preventScroll: true });
}
const menuAt = (t) => { for (let e = t; e && e.nodeType === 1; e = e.parentElement) if (MENUS.has(e)) return e; return null; };
function openMenu(t, x, y) { const el = menuAt(t), items = el && MENUS.get(el)(); if (!items || !items.some(Array.isArray)) return false; menu(x, y, items, el); return true; }
const hold = { t: 0, at: 0, x: 0, y: 0, on: false }; // on: a finger opened a menu and hasn't let go, so its click and its moves do nothing
addEventListener('contextmenu', (e) => {
  if (e.isTrusted && Date.now() - hold.at < 1500) { e.preventDefault(); return; } // Android sends its own after ours
  clearTimeout(hold.t); if (e.shiftKey || popEl?.contains(e.target) || e.target.closest?.('input:not([type=checkbox]), textarea, a[target]') || !getSelection().isCollapsed) return; // the browser's own menu is more use there
  let x = e.clientX, y = e.clientY; if (!x && !y && e.target.getBoundingClientRect) { const b = e.target.getBoundingClientRect(); x = b.left + 20; y = b.top + 20; } // from the keyboard
  if (openMenu(e.target, x, y)) e.preventDefault();
});
addEventListener('pointerdown', (e) => {
  hold.on = false; clearTimeout(hold.t); if (e.pointerType !== 'touch' || !e.isPrimary || e.target.closest('input:not([type=checkbox]), textarea, select, .steps, .pop')) return; const t = e.target; hold.x = e.clientX; hold.y = e.clientY;
  hold.t = setTimeout(() => { if (t.isConnected && openMenu(t, hold.x, hold.y)) { hold.on = true; hold.at = Date.now(); try { navigator.vibrate?.(8); } catch {} } }, 480);
}, true);
addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 9) clearTimeout(hold.t); }, true);
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { clearTimeout(hold.t); if (hold.on) setTimeout(() => { hold.on = false; }, 60); }, true);
addEventListener('click', (e) => { if (hold.on) { hold.on = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
function dlg(...kids) { const d = h('dialog', { onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } }, h('div', { class: 'dl' }, ...kids)); document.body.append(d); d.showModal(); return d; }
const sure = (text, yes) => new Promise((res) => { let ok = false; const d = dlg(h('h2', {}, text), h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { onclick: () => d.close() }, 'Keep'), h('button', { class: 'danger bad', onclick: () => { ok = true; d.close(); } }, yes))); d.addEventListener('close', () => res(ok)); });
const copy = async (t, say) => { try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea', { value: t }); document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } toast(say); };
const download = (name, text, type = 'application/json') => { const a = h('a', { href: URL.createObjectURL(new Blob([].concat(text), { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const seg = (opts, on, f) => h('div', { class: 'seg' }, opts.map(([v, t]) => h('button', { class: v === on ? 'on' : '', onclick: () => f(v) }, t)));
async function shrink(blob, max, q) { const img = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(img.width, img.height)), c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return new Promise((r) => c.toBlob(r, 'image/jpeg', q)); }
async function keepPhoto(blob) { let j = await shrink(blob, 1400, .82); if (j.size > 580e3) j = await shrink(blob, 1100, .7); if (j.size > 580e3) j = await shrink(blob, 800, .6); return (await (await api('photo', j)).json()).id; }
const pickPhoto = () => new Promise((res) => { const i = h('input', { type: 'file', accept: 'image/*', onchange: () => res(i.files[0] || null) }); i.addEventListener('cancel', () => res(null)); i.click(); });

// ---------------------------------------------------------------- timers
// each is on the ship as {id, at, b: {label, dur, left, r}}: at is when it rings, null while it's paused
const T = () => S.timers, tEls = new Map(); let audio = null, beepT = 0, hushed = new Set();
const nowMs = () => Date.now();
const wakeAudio = () => { try { audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch {} };
addEventListener('pointerdown', wakeAudio); addEventListener('keydown', wakeAudio);
function beep() { if (!audio || audio.state !== 'running') return; for (const [t, f] of [[0, 880], [.16, 1175], [.32, 880]]) { const o = audio.createOscillator(), g = audio.createGain(), a = audio.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.24, a + .015); g.gain.exponentialRampToValueAtTime(.001, a + .15); o.connect(g).connect(audio.destination); o.start(a); o.stop(a + .16); } }
const pushTimer = (t) => { tellShip('timer/' + t.id, { path: 'timer/' + t.id, body: { at: t.at == null ? null : Math.round(t.at), text: (t.b.label || 'Timer') + ' is done', b: { ...t.b } } }); drawDock(); };
function startTimer(secs, label, r = null) { wakeAudio(); const t = { id: 't' + Math.random().toString(36).slice(2, 11), at: nowMs() + secs * 1000, b: { label: str(label, 80), dur: secs, left: 0, r } }; S.timers.push(t); pushTimer(t); return t; }
const stopTimer = (t) => { S.timers = S.timers.filter((x) => x !== t); wipe('timer/' + t.id); drawDock(); };
const pauseTimer = (t) => { if (t.at == null) { t.at = nowMs() + t.b.left * 1000; t.b.left = 0; } else { t.b.left = Math.max(1, Math.ceil((t.at - nowMs()) / 1000)); t.at = null; } pushTimer(t); };
const moreTimer = (t, s = 60) => { if (t.at == null) t.b.left += s; else { t.at = Math.max(t.at, nowMs()) + s * 1000; t.b.dur += s; } hushed.delete(t.id); pushTimer(t); };
function drawDock() {
  if (GUEST) save('gt', T());
  const el = $('dock'), list = [...T()].sort((a, b) => (a.at ?? 9e15) - (b.at ?? 9e15));
  document.body.classList.toggle('docked', !!list.length); tEls.clear();
  el.replaceChildren(...list.map((t) => { const ring = t.at != null && t.at <= nowMs(), clock = h('b'), e = h('div', { class: 'tk' + (ring ? ' ring' : t.at == null ? ' hold' : '') }, clock, (ring || t.b.label) && h('a', { href: t.b.r ? '#/r/' + t.b.r : null, title: t.b.label }, str(t.b.label, 80) || 'Done'), !ring && h('button', { title: t.at == null ? 'Go on' : 'Pause', 'aria-label': t.at == null ? 'Go on' : 'Pause', onclick: () => pauseTimer(t) }, t.at == null ? '▶' : '❚❚'), h('button', { title: 'A minute more', onclick: () => moreTimer(t) }, '+1'), h('button', { title: ring ? 'Done' : 'Stop', 'aria-label': ring ? 'Done' : 'Stop', onclick: () => stopTimer(t) }, ring ? '✓' : '✕')); tEls.set(t.id, { e, clock, t, ring });
    return rc(e, () => [t.b.label || 'Timer', !ring && [t.at == null ? 'Go on' : 'Pause', () => pauseTimer(t)], ...[1, 5, 10].map((m) => [`${m} more minute${m > 1 ? 's' : ''}`, () => moreTimer(t, m * 60)]), ['Start over', () => { t.at = nowMs() + t.b.dur * 1000; t.b.left = 0; hushed.delete(t.id); pushTimer(t); }], '-', t.b.r && rec(t.b.r) && [ring ? 'Back to the recipe' : 'Its recipe', () => open(rec(t.b.r))], [ring ? 'Done' : 'Stop', () => stopTimer(t), !ring]]); }));
  tick();
}
function tick() {
  if (!S) return; let first = null, ringing = false, redraw = false;
  for (const { e, clock, t, ring } of tEls.values()) { const left = t.at == null ? t.b.left : (t.at - nowMs()) / 1000, over = t.at != null && left <= 0; clock.textContent = over ? '+' + F.clock(-left) : F.clock(Math.ceil(left)); e.style.setProperty('--p', Math.min(1, Math.max(0, 1 - left / (t.b.dur || 1)))); if (over !== ring) redraw = true; if (over) ringing = true; else if (t.at != null) first = Math.min(first ?? 1e9, left); }
  if (redraw) { drawDock(); return; }
  document.title = ringing ? '⏰ ' + TITLE : first != null ? F.clock(Math.ceil(first)) + ' · ' + TITLE : TITLE;
  if (ringing && Date.now() - beepT > 1900) { beepT = Date.now(); beep(); if (navigator.vibrate) try { navigator.vibrate(200); } catch {} }
}
const TITLE = GUEST ? document.title : 'Savor';
setInterval(tick, 500);
function newTimer(at) { const i = h('input', { placeholder: '12m pasta', class: 'grow' }), go = (e) => { e.preventDefault(); const t = F.typedTimer(i.value); if (!t) return i.select(); startTimer(t.secs, t.label); unpop(); }; pop(at, h('form', { class: 'row', onsubmit: go }, i, h('button', { class: 'primary' }, 'Start')), h('div', { class: 'row wrap' }, [1, 3, 5, 10, 15, 30, 60].map((m) => h('button', { class: 'chip', onclick: () => { startTimer(m * 60, F.typedTimer('1m ' + i.value)?.label || ''); unpop(); } }, m + 'm')))); }

// ---------------------------------------------------------------- the box
const box = { sort: GUEST ? 'az' : load('sort', 'az'), view: load('view', 'drum'), tag: '', at: GUEST ? null : load('at', null), q: '' };
const SORTS = [['az', 'A–Z'], ['new', 'Newest'], ['made', 'Most made'], ['long', 'Not lately'], ['best', 'Best rated'], ['fast', 'Quickest'], ['have', 'In the pantry']];
function shown() {
  const words = box.q.toLowerCase().split(/\s+/).filter(Boolean);
  let l = recipes().filter((r) => (!box.tag || (box.tag === '★' ? r.b.fav : box.tag === '◍' ? S.links[r.id] : r.b.tags.includes(box.tag))) && words.every((w) => (w[0] === '-' && w.length > 1 ? !(r.b.name + ' ' + r.b.tags.join(' ') + ' ' + r.b.ings).toLowerCase().includes(w.slice(1)) : (r.b.name + ' ' + r.b.tags.join(' ') + ' ' + r.b.ings + ' ' + r.b.by).toLowerCase().includes(w))));
  const az = (a, b) => a.b.name.localeCompare(b.b.name, undefined, { sensitivity: 'base' }), time = (r) => r.b.prep + r.b.cook || 9e9, made = new Map(), last = new Map(), P = box.sort === 'have' && stocked(), have = new Map();
  for (const c of byKind('cook')) { made.set(c.b.r, (made.get(c.b.r) || 0) + 1); if (c.b.d > (last.get(c.b.r) || '')) last.set(c.b.r, c.b.d); } if (P) for (const r of l) have.set(r.id, canMake(r, P).pct);
  const by = { az, new: (a, b) => b.at - a.at, made: (a, b) => (made.get(b.id) || 0) - (made.get(a.id) || 0), long: (a, b) => ((last.get(a.id) || '') < (last.get(b.id) || '') ? -1 : 1) * ((last.get(a.id) || '') === (last.get(b.id) || '') ? 0 : 1), best: (a, b) => starsOf(b.id) - starsOf(a.id), fast: (a, b) => time(a) - time(b), have: (a, b) => have.get(b.id) - have.get(a.id) }[box.sort] || az;
  return l.sort((a, b) => by(a, b) || az(a, b));
}
const letter = (r) => { const c = r.b.name.normalize('NFD')[0].toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
const metaOf = (r) => { const n = cooksOf(r.id), s = starsOf(r.id), t = r.b.prep + r.b.cook; return [t ? h('span', {}, h('b', {}, F.mins(t))) : null, h('span', {}, 'serves ', h('b', {}, String(r.b.serves))), s ? h('span', { class: 'stars' }, starText(s)) : null, n.length ? h('span', {}, h('b', {}, n.length + '×'), ' ' + since(n[0].b.d)) : null, r.b.fav && !GUEST ? h('span', { class: 'stars' }, '♥') : null, S.links[r.id] ? h('span', { class: 'stars', title: 'Public' }, '◍') : null].filter(Boolean); };
let drum = null;
function vBox() {
  const list = shown(), all = recipes();
  if (GUEST && !all.length) return h('div', { class: 'box', style: 'display:flex' }, h('div', { class: 'nope' }, h('h2', {}, 'Nothing here yet')));
  if (!all.length && !S.gifts.length && !asks()) return h('div', { class: 'box', style: 'display:flex' }, h('div', { class: 'nope' }, h('h2', {}, 'An empty box'), h('div', { class: 'row' }, h('button', { class: 'primary', onclick: addOne }, 'Add a recipe'), h('button', { onclick: starters }, 'Start with eight'))));
  const tags = {}; for (const r of all) for (const t of r.b.tags) tags[t] = (tags[t] || 0) + 1;
  const pickTag = (t) => { box.tag = box.tag === t ? '' : t; render(); };
  const chips = h('div', { class: 'tags' }, !GUEST && all.some((r) => r.b.fav) && h('button', { class: 'chip' + (box.tag === '★' ? ' on' : ''), onclick: () => pickTag('★') }, '♥'), Object.keys(S.links).length ? h('button', { class: 'chip' + (box.tag === '◍' ? ' on' : ''), title: 'Public', onclick: () => pickTag('◍') }, '◍ public') : null, Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([t]) => h('button', { class: 'chip' + (box.tag === t ? ' on' : ''), onclick: () => pickTag(t) }, t)));
  const bar = h('div', { class: 'bar' }, h('select', { 'aria-label': 'Order', onchange: (e) => { save('sort', box.sort = e.target.value); render(); } }, SORTS.filter(([v]) => !GUEST || /az|new|fast/.test(v)).map(([v, t]) => h('option', { value: v, selected: v === box.sort }, t))), ib('dice', 'Surprise me', () => { if (!list.length) return; let i = Math.floor(Math.random() * list.length); if (drum && list.length > 1) { while (i === drum.pos) i = Math.floor(Math.random() * list.length); drum.go(i); } else open(list[i]); }), ib(box.view === 'drum' ? 'grid' : 'drum', box.view === 'drum' ? 'Grid' : 'Rolodex', () => { save('view', box.view = box.view === 'drum' ? 'grid' : 'drum'); render(); }));
  const P = box.sort === 'have' ? stocked() : null, right = (r) => { if (P) { const c = canMake(r, P); return c.miss.length ? c.all - c.miss.length + '/' + c.all : '✓'; } const n = cooksOf(r.id).length; return box.sort === 'made' ? n + '×' : box.sort === 'long' ? (n ? since(cooksOf(r.id)[0].b.d) : 'never') : box.sort === 'best' ? starText(starsOf(r.id)) : F.mins(r.b.prep + r.b.cook); };
  let L = ''; const names = h('div', { class: 'nl' }, list.map((r, i) => { const l = letter(r), hd = box.sort === 'az' && l !== L; L = l; return [hd && h('h3', {}, l), h('button', { class: 'nm', data: { i }, onclick: () => (drum ? (drum.pos === i ? open(r) : drum.go(i)) : open(r)), ondblclick: () => open(r) }, h('span', {}, r.b.name), h('small', {}, right(r)))]; }));
  names.querySelectorAll('.nm').forEach((b) => rc(b, () => recMenu(list[b.dataset.i])));
  const gifts = h('div', { class: 'gifts' }, asks(), S.gifts.map((g) => h('div', { class: 'gift' }, h('b', {}, g.from), h('span', { class: 'grow' }, 'sent ' + g.b.name), h('button', { onclick: () => { location.hash = '#/gift/' + g.id; } }, 'Look'))));
  const stage = h('section', { class: 'stage' }, gifts); drum = null;
  if (!list.length) stage.append(h('div', { class: 'nope' }, h('h2', {}, all.length ? 'Nothing matches' : 'An empty box'), all.length ? h('button', { onclick: () => { box.q = box.tag = $('q').value = ''; render(); } }, 'Show all') : h('button', { class: 'primary', onclick: addOne }, 'Add a recipe')));
  else if (box.view === 'grid') stage.append(h('div', { class: 'grid' }, list.map((r) => rc(h('a', { class: 'gc', href: '#/r/' + r.id }, src(r.b) && h('img', { src: src(r.b), alt: '', loading: 'lazy' }), h('div', {}, h('h3', {}, r.b.name), h('small', {}, [F.mins(r.b.prep + r.b.cook), starText(starsOf(r.id)), P && right(r)].filter(Boolean).join(' · ')))), () => recMenu(r)))));
  else { drum = makeDrum(list, names); stage.append(drum.el); }
  return h('div', { class: 'box' }, h('aside', { class: 'names' }, bar, chips, names), stage);
}
const open = (r) => goTo('#/r/' + r.id);
// what you can do to a recipe, wherever it shows. the buttons on its page do the same
const setFav = (r) => { put('recipe', { ...r.b, fav: !r.b.fav }, r.id); render(true); };
const vary = async (r) => { const id = await put('recipe', { ...r.b, name: r.b.name + ' (variation)', fav: false, of: '' }); if (id) location.hash = '#/edit/' + id; };
async function remove(r) {
  if (!await sure(`Delete ${r.b.name}?`, 'Delete')) return; const p = r.b.photo;
  if (p != null && !recipes().some((x) => x !== r && x.b.photo === p)) wipe('photo/' + p);
  drop(r.id); if (where()[0] === 'r') location.hash = '#/'; else render(true);
}
function recMenu(r, here) {
  const k = scaleOf(r.id), url = GUEST ? '/savor/' + r.slug : '/apps/savor#/r/' + r.id, top = [r.b.name, !here && ['Open', () => open(r)], ['Cook', () => cook(r)], !here && ['Open in a new tab', () => window.open(url, '_blank')]];
  if (r.lent) return [...top, '-', ['Put on the list', () => toList(r, k)], ['Keep it', () => keepLent(r)], ['Copy as text', () => copy(F.asText(r.b, k, units()), 'Copied')]];
  if (GUEST) return [...top, '-', ['Copy the link', () => copy(location.origin + url, 'Link copied')], ['Copy as text', () => copy(F.asText(r.b, k, units()), 'Copied')]];
  return [...top, '-', ['Put on the list', () => toList(r, k)], ['Plan it…', (x, y) => planPop(spot(x, y), r, k)], [r.b.fav ? 'Not a favourite' : 'Favourite', () => setFav(r)], '-', ['Share…', (x, y) => sharePop(spot(x, y), r, k)], ['Copy as text', () => copy(F.asText(r.b, k, units()), 'Copied')], S.links[r.id] && ['Copy public link', () => copy(pubUrl(r), 'Public link copied')], [S.links[r.id] ? 'Make it private' : 'Make it public', () => setPublic(r)], '-', ['Edit', () => { location.hash = '#/edit/' + r.id; }], ['Make a variation', () => vary(r)], ['Delete…', () => remove(r), true]];
}
// the rolodex: cards hinged on a rod. those behind lean back with their tabs showing, those past fall forward
function makeDrum(list, names) {
  const at = Math.max(0, list.findIndex((r) => r.id === box.at)), cards = new Map(), knobs = ['l', 'r'].map((s) => h('button', { class: 'knob ' + s, tabIndex: -1, 'aria-label': s === 'l' ? 'Back' : 'On', onclick: () => D.go(D.pos + (s === 'l' ? -1 : 1)) }));
  const count = h('div', { class: 'count' }), letters = [...new Set(list.map(letter))].sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a < b ? -1 : 1)), az = h('div', { class: 'az' }, box.sort === 'az' && letters.map((l) => h('button', { data: { l }, onclick: () => D.go(list.findIndex((r) => letter(r) === l)) }, l)));
  const el = h('div', { class: 'drum', tabIndex: 0, role: 'listbox', 'aria-label': 'Recipes' }, h('div', { class: 'rod' }, knobs), az, count);
  const make = (i) => { const r = list[i], pic = src(r.b); return rc(h('article', { class: 'card' + (pic ? ' pic' : ''), role: 'option', onclick: () => { if (moved) return; i === D.pos ? open(r) : D.go(i); } }, h('div', { class: 'tab', style: `left:${[4, 34, 64][i % 3]}%` }, r.b.name), h('div', { class: 'face' }, pic && h('img', { src: pic, alt: '', draggable: false }), h('div', { class: 'fb' }, h('h2', {}, r.b.name), h('div', { class: 'meta' }, metaOf(r)), h('ul', {}, ingsOf(r).filter((g) => !g.head).slice(0, 18).map((g) => h('li', {}, h('i', {}, F.showAmt(F.amount(g, 1, units()))), ' ' + g.n)))))), () => recMenu(r)); };
  const place = (c, i) => { const d = i - D.pos, y = 25; c.classList.toggle('front', !d); c.setAttribute('aria-selected', String(!d)); c.style.zIndex = 100 - Math.abs(d); c.style.pointerEvents = d < 0 ? 'none' : ''; c.style.opacity = d < 0 ? 0 : d > 6 ? 0 : 1; c.style.filter = d > 0 ? `brightness(${Math.max(.55, 1 - d * .09)})` : ''; c.style.transform = d < 0 ? 'translateY(24px) rotateX(-96deg)' : `translate3d(0, ${-d * y}px, ${-d * 46}px) rotateX(${Math.min(d, 1) * 5 + d * 1.2}deg)`; };
  const D = { el, pos: at, go(i, now) {
    D.pos = Math.max(0, Math.min(list.length - 1, i)); box.at = list[D.pos].id; if (!GUEST) save('at', box.at);
    for (const [k, c] of cards) if (k < D.pos - 2 || k > D.pos + 7) { c.remove(); cards.delete(k); }
    const fresh = []; for (let k = Math.max(0, D.pos - 1); k <= Math.min(list.length - 1, D.pos + 7); k++) if (!cards.has(k)) { const c = make(k); cards.set(k, c); el.append(c); fresh.push([c, k]); }
    if (fresh.length && !now) { const was = D.pos; for (const [c, k] of fresh) { c.style.transition = 'none'; D.pos = k > was ? was - 1 : was + 1; place(c, k); c.style.opacity = 0; } D.pos = was; el.offsetWidth; for (const [c] of fresh) c.style.transition = ''; }
    for (const [k, c] of cards) place(c, k); for (const b of knobs) b.style.transform = `rotate(${D.pos * 24}deg)`; count.textContent = `${D.pos + 1} / ${list.length}`;
    const L = letter(list[D.pos]); for (const b of az.children) b.classList.toggle('on', b.dataset.l === L); for (const b of names.querySelectorAll('.nm')) { const on = +b.dataset.i === D.pos; b.classList.toggle('on', on); if (on && b.offsetParent) { const t = b.offsetTop - names.offsetTop; if (t < names.scrollTop + 30 || t > names.scrollTop + names.clientHeight - 60) names.scrollTo({ top: t - names.clientHeight / 2, behavior: now || calm ? 'auto' : 'smooth' }); } }
  } };
  let acc = 0, wt = 0, moved = false, drag = null;
  el.onwheel = (e) => { e.preventDefault(); if (e.timeStamp - wt > 250) acc = 0; wt = e.timeStamp; acc += e.deltaMode ? e.deltaY * 30 : e.deltaY; const n = Math.trunc(acc / 60); if (n) { acc -= n * 60; D.go(D.pos + Math.sign(n) * Math.min(4, Math.abs(n))); } };
  el.onpointerdown = (e) => { if (e.button) return; drag = { y: e.clientY, x: e.clientX, from: D.pos }; moved = false; };
  el.onpointermove = (e) => { if (hold.on) drag = null; if (!drag) return; const d = drag.y - e.clientY, s = drag.x - e.clientX, v = Math.abs(d) > Math.abs(s) ? d : s; if (Math.abs(v) > 9) { if (!moved) try { el.setPointerCapture(e.pointerId); } catch {} moved = true; } if (moved) D.go(drag.from + Math.round(v / 46)); };
  el.onpointerup = el.onpointercancel = () => { drag = null; setTimeout(() => { moved = false; }, 0); };
  D.key = (e) => { const k = e.key, n = { ArrowDown: 1, ArrowRight: 1, j: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: 5, PageUp: -5 }[k]; if (n) D.go(D.pos + n); else if (k === 'Home') D.go(0); else if (k === 'End') D.go(list.length - 1); else if (k === 'Enter') open(list[D.pos]); else if (/^[a-z]$/i.test(k)) { const u = k.toUpperCase(), next = list.findIndex((r, i) => i > D.pos && letter(r) === u), i = next >= 0 ? next : list.findIndex((r) => letter(r) === u); if (i >= 0) D.go(i); } else return false; return true; };
  queueMicrotask(() => D.go(at, true)); return D;
}
async function starters() { const { STARTERS } = await import('/apps/savor/starters'); for (const r of STARTERS) if (await put('recipe', clean(r)) == null) break; render(); }

// ---------------------------------------------------------------- one recipe
const KS = GUEST ? 'gk' : 'k', scaleOf = (id) => load(KS, {})[id] || 1, setScale = (id, k) => { const m = load(KS, {}); if (Math.abs(k - 1) < .001) delete m[id]; else m[id] = k; save(KS, m); };
const got = new Map(); // ticked off while cooking, forgotten when the page is
function rich(text, r, ings, k) { // a step, with its times to tap and its ingredients to hover
  const t = F.temps(text, units()), marks = [...F.times(t).map((x) => ({ ...x, t: 1 }))]; for (const m of F.mentions(t, ings)) if (marks.every((x) => m.at + m.len <= x.at || m.at >= x.at + x.len)) marks.push(m);
  marks.sort((a, b) => a.at - b.at); const out = []; let i = 0;
  for (const m of marks) { if (m.at < i) continue; out.push(t.slice(i, m.at)); const s = t.slice(m.at, m.at + m.len); if (m.t) out.push(h('button', { class: 'tm', title: 'Start a timer', onclick: () => startTimer(m.secs, label(t, m) || r.b.name, r.id) }, s)); else { const a = F.showAmt(F.amount(ings[m.i], k, units())); out.push(h('span', { class: 'me', data: { i: m.i }, title: [a, ings[m.i].n].filter(Boolean).join(' '), onmouseenter: () => hot(m.i, true), onmouseleave: () => hot(m.i, false) }, s)); } i = m.at + m.len; }
  out.push(t.slice(i)); return out;
}
const label = (t, m) => { const s = t.slice(0, m.at).split(/[.;:]\s/).pop().trim().replace(/\s+(for|about|around|another|until|and|then|,)+\s*(another|about|around)?$/i, '').replace(/,$/, ''); return s.length > 2 && s.length < 60 ? s : s.split(' ').slice(0, 5).join(' '); };
const hot = (i, on) => document.querySelectorAll('.il [data-i]').forEach((e) => e.classList.toggle('hot', on && +e.dataset.i === i));
function vRecipe(r, gift) {
  const b = r.b, k = gift ? 1 : scaleOf(r.id), ings = ingsOf(r), P = stocked(), ticks = got.get(r.id) || got.set(r.id, new Set()).get(r.id), log = cooksOf(r.id), total = b.prep + b.cook, wait = Math.max(total, stepsOf(b).reduce((n, s) => n + F.times(s).reduce((m, t) => m + t.secs / 60, 0), 0)), ready = Date.now() + (wait > total * 2 ? wait : total) * 6e4, serves = Math.round(b.serves * k * 10) / 10, again = () => render(true);
  const set = (x) => { setScale(r.id, Math.max(.05, Math.min(100, x))); again(); };
  const meta = h('div', { class: 'meta' }, b.prep ? h('span', {}, 'prep ', h('b', {}, F.mins(b.prep))) : null, b.cook ? h('span', {}, 'cook ', h('b', {}, F.mins(b.cook))) : null, total ? h('span', { title: 'If you start now' }, 'ready ', h('b', {}, (day(new Date(ready)) !== day() ? new Date(ready).toLocaleDateString([], { weekday: 'short' }) + ' ' : '') + hhmm(ready))) : null, b.yield && h('span', {}, 'makes ', h('b', {}, b.yield)), log.length ? h('span', {}, 'made ', h('b', {}, log.length + '×'), ', ' + since(log[0].b.d)) : null, starsOf(r.id) ? h('span', { class: 'stars' }, starText(starsOf(r.id))) : null, b.by && !b.src && h('span', {}, 'from ', h('b', {}, b.by)), b.src && h('a', { href: b.src, target: '_blank', rel: 'noopener noreferrer' }, (b.by || new URL(b.src).hostname.replace(/^www\./, '')) + ' ↗'));
  const acts = gift ? h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: async () => { const g = r.gift, id = await put('recipe', { ...clean(b), photo: null, fav: false, of: '', by: b.by || g.from }); if (id == null) return; dropGift(g); location.hash = '#/r/' + id; } }, 'Keep it'), h('button', { onclick: async () => { dropGift(r.gift); location.hash = '#/'; } }, 'No thanks'))
    : r.lent ? h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => cook(r) }, 'Cook'), h('button', { onclick: () => keepLent(r) }, 'Keep it'), ib('cart', 'Put on the list', () => toList(r, k)), ib('print', 'Print', () => print()))
    : GUEST ? h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => cook(r) }, 'Cook'), ib('share', 'Copy the link', () => copy(location.origin + '/savor/' + r.slug, 'Link copied')), ib('copy', 'Copy as text', () => copy(F.asText(b, k, units()), 'Copied')), ib('print', 'Print', () => print()))
    : h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => cook(r) }, 'Cook'), ib('globe', S.links[r.id] ? 'Public: make it private' : 'Make it public', () => setPublic(r), !!S.links[r.id]), ib('cart', 'Put on the list', () => toList(r, k)), ib('cal', 'Plan it', (e) => planPop(e.currentTarget, r, k)), ib('star', 'Favourite', () => setFav(r), b.fav), ib('share', 'Share', (e) => sharePop(e.currentTarget, r, k)), ib('print', 'Print', () => print()), ib('copy', 'Make a variation', () => vary(r)), ib('edit', 'Edit', () => { location.hash = '#/edit/' + r.id; }), ib('trash', 'Delete', () => remove(r)));
  const serveIn = h('input', { value: String(serves), inputMode: 'decimal', 'aria-label': 'Serves', onchange: (e) => { const n = F.num(e.target.value); n > 0 ? set(n / b.serves) : again(); } });
  const scale = h('div', { class: 'scale' }, h('div', { class: 'step2', title: 'Serves' }, h('button', { 'aria-label': 'Fewer', onclick: () => set(Math.max(1, Math.ceil(serves) - 1) / b.serves) }, '−'), serveIn, h('button', { 'aria-label': 'More', onclick: () => set((Math.floor(serves) + 1) / b.serves) }, '+')), seg([[.5, '½'], [1, '1×'], [2, '2×'], [3, '3×']], k, set), h('button', { class: 'chip', title: 'Another pan', onclick: (e) => panPop(e.currentTarget, set) }, '◯'), h('span', { class: 'grow' }), seg([['as', 'as is'], ['metric', 'g'], ['us', 'cup']], units(), (u) => { setting('units', u); again(); }));
  const il = h('ul', { class: 'il' }, ings.map((g, i) => (g.head ? h('li', { class: 'hd' }, g.head) : rc(h('li', { class: (ticks.has(i) ? 'got' : '') + (!GUEST && P.length && !inHouse(g.n, P) ? ' miss' : ''), data: { i }, onclick: (e) => { if (e.target.type !== 'checkbox') ingPop(e.currentTarget, r, g, k, set, ings); } }, h('input', { type: 'checkbox', checked: ticks.has(i), 'aria-label': g.n, onchange: (e) => { e.target.checked ? ticks.add(i) : ticks.delete(i); e.target.closest('li').classList.toggle('got', e.target.checked); } }), h('span', { class: 'am' }, F.showAmt(F.amount(g, k, units()))), h('span', { class: 'in' }, [g.size, g.n].filter(Boolean).join(' '), g.prep && h('small', {}, ' ' + g.prep))), () => ingMenu(r, g, k, i, ticks)))));
  const steps = h('ol', { class: 'steps' }, stepsOf(b).map((s) => (/^#/.test(s) ? h('li', { class: 'hd' }, s.replace(/^#+\s*/, '')) : rc(h('li', {}, rich(s, r, ings, k)), () => stepMenu(r, s, gift)))));
  return h('article', { class: 'rec' }, (gift ? (x) => x : (x) => rc(x, () => recMenu(r, true)))(h('header', { class: 'rh' }, src(b) && h('img', { src: src(b), alt: '', onclick: () => { const d = h('dialog', { style: 'padding:0;width:auto;max-width:96vw', onclick: () => d.close(), onclose: () => d.remove() }, h('img', { class: 'big', src: src(b), alt: '' })); document.body.append(d); d.showModal(); } }), h('div', { class: 'rt' }, (gift || r.lent) && h('div', { class: 'muted' }, gift ? r.gift.from : r.id.split('/')[0]), h('h1', {}, b.name), meta, b.tags.length ? h('div', { class: 'row wrap' }, b.tags.map((t) => h('button', { class: 'chip', onclick: () => { box.tag = t; goTo('#/'); } }, t))) : null, acts))),
    h('div', { class: 'cols' }, h('section', { class: 'ings' }, !gift && scale, il), h('section', {}, b.notes && h('div', { class: 'notes' }, b.notes), steps, !gift && log.length ? h('div', { class: 'log' }, log.map((c) => h('div', { class: 'lg' }, h('time', { title: c.b.d }, parseDay(c.b.d).toLocaleDateString([], { month: 'short', day: 'numeric', year: '2-digit' })), c.b.photo != null && h('img', { src: '/apps/savor/photo/' + c.b.photo, alt: '' }), h('span', { class: 'stars' }, starText(c.b.stars || 0)), h('span', { class: 'grow' }, str(c.b.note, 2000)), h('button', { class: 'ib', 'aria-label': 'Forget this one', onclick: async () => { if (await sure('Forget this one?', 'Forget')) { if (c.b.photo != null) wipe('photo/' + c.b.photo); drop(c.id); render(true); } } }, svg(I.x))))) : null)));
}
const withIt = (n) => { box.q = $('q').value = F.key(n); box.tag = ''; if (/^#?\/?$/.test(location.hash)) render(); else location.hash = '#/'; }, haveIt = (n) => { const k = F.key(n); return pantry().some((p) => !p.out && F.same(F.key(p.n), k)); };
function ingMenu(r, g, k, i, ticks) {
  const a = F.amount(g, k, units()), own = !GUEST && r.id != null && g.n, key = F.key(g.n), linked = g.n && recipes().find((x) => x.id !== r.id && F.key(x.b.name) === key);
  return [g.n || g.raw, [ticks.has(i) ? 'Untick' : 'Tick off', () => { ticks.has(i) ? ticks.delete(i) : ticks.add(i); render(true); }], ['Copy', () => copy([F.showAmt(a), g.size, g.n, g.prep].filter(Boolean).join(' '), 'Copied')], '-', own && ['Put on the list', () => addItems([{ ...a, n: g.n, from: fromOf(r) }])], own && [haveIt(g.n) ? 'I’m out of it' : 'I have it', () => { setHave(g.n, !haveIt(g.n)); render(true); }], '-', linked && ['Its recipe', () => open(linked)], own && ['Recipes with it', () => withIt(g.n)]];
}
function stepMenu(r, s, gift) {
  const t = F.temps(s, units()), n = stepsOf(r.b).filter((x) => !/^#/.test(x)).indexOf(s) + 1;
  return [`Step ${n}`, !gift && ['Cook from here', () => cook(r, n)], ...[...new Map(F.times(t).map((m) => [m.secs, m])).values()].map((m) => ['Timer: ' + t.slice(m.at, m.at + m.len), () => startTimer(m.secs, label(t, m) || r.b.name, r.id)]), ['Copy', () => copy(t, 'Copied')]];
}
const dropGift = (g) => { S.gifts = S.gifts.filter((x) => x !== g); wipe('gift/' + g.id); };
async function keepLent(r) { const id = await put('recipe', { ...clean(r.b), photo: null, fav: false, by: r.b.by || r.id.split('/')[0], of: r.id }); if (id != null) { toast('Kept'); location.hash = '#/r/' + id; } }
function ingPop(at, r, g, k, set, ings) {
  const a = F.amount(g, k, units()), alt = F.also(g, k), sw = F.swaps(g.n), fl = ings.filter((x) => !x.head && /flour/i.test(x.n)), grams = (x) => { const m = F.also(x, k).find((s) => / g$/.test(s)); return m ? parseFloat(m) : 0; }, flour = fl.reduce((n, x) => n + grams(x), 0), pct = flour && grams(g) ? Math.round(100 * grams(g) / flour) : 0, key = F.key(g.n), have = pantry().some((p) => !p.out && F.same(F.key(p.n), key)), linked = recipes().find((x) => x.id !== r.id && F.key(x.b.name) === key), others = recipes().filter((x) => x.id !== r.id && ingsOf(x).some((i) => i.n && F.key(i.n) === key)).length;
  const i = h('input', { placeholder: 'I have…', inputMode: 'decimal', style: 'width:92px' }), fit = (e) => { e.preventDefault(); const t = F.parseLine(i.value.trim() + (/[a-z]/i.test(i.value) ? '' : ' ' + a.u) + ' thing'), q = t.q, u = t.u || a.u; if (!(q > 0) || !(g.q > 0)) return i.select(); const U = F.UNIT; let ratio; if (u === g.u) ratio = q / g.q; else if (U[u] && U[g.u] && U[u].kind === U[g.u].kind) ratio = q * U[u].f / (g.q * U[g.u].f); else { const w = grams({ ...g, q: g.q / k }), mine = U[u]?.kind === 'mass' ? q * U[u].f : grams({ ...g, q: q / k, u }); ratio = w && mine ? mine / w : 0; } if (ratio) { unpop(); set(ratio); } else toast('Can’t compare those'); };
  pop(at, h('h3', {}, g.n), alt.length || pct ? h('div', { class: 'muted' }, [...alt, pct && pct < 100 ? pct + '% of the flour' : ''].filter(Boolean).join(' · ')) : null, sw.length ? h('ul', {}, sw.map((s) => h('li', {}, '⇄ ' + s))) : null, r.id != null && g.q ? h('form', { class: 'row', onsubmit: fit }, i, h('button', {}, 'Scale to it')) : null, r.id != null && !GUEST && h('div', { class: 'row wrap' }, h('button', { onclick: () => { addItems([{ ...a, n: g.n, from: fromOf(r) }]); unpop(); } }, '+ List'), h('button', { class: have ? 'primary' : '', onclick: () => { setHave(g.n, !have); unpop(); render(true); } }, have ? 'Have it' : 'Need it'), linked && h('button', { onclick: () => { unpop(); open(linked); } }, 'Its recipe ›'), others ? h('button', { onclick: () => { unpop(); box.q = $('q').value = key; box.tag = ''; location.hash = '#/'; render(); } }, `In ${others} more`) : null));
}
function panPop(at, set) { const sel = (i) => h('select', {}, F.PANS.map(([n], j) => h('option', { value: j, selected: j === i }, n))), a = sel(load('pan', 2)), b = sel(7); pop(at, h('div', { class: 'row' }, a, '→', b), h('button', { onclick: () => { save('pan', +a.value); unpop(); set(F.PANS[b.value][1] / F.PANS[a.value][1]); } }, 'Scale')); }
const pubUrl = (r) => location.origin + '/savor' + (r ? '/' + S.links[r.id] : '');
// put a recipe on the public page, or take it off. its address is made from its name, once
async function setPublic(r) {
  if (S.links[r.id]) { delete S.links[r.id]; wipe('link/' + r.id); render(true); toast('Private'); return null; }
  await flush(); const base = r.b.name.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'recipe';
  for (let n = base === 'json' ? 2 : 1; n < 60; n++) try { const { slug } = await (await api('link/' + r.id, { slug: n > 1 ? base + '-' + n : base })).json(); S.links[r.id] = slug; edits++; S.rev++; keepSoon(); if (S.settings.pubAt !== location.origin) setting('pubAt', location.origin); render(true); toast('Public', 'View', () => window.open(pubUrl(r), '_blank')); return slug; } catch (e) { if (e.status !== 409) { toast(e.message); return null; } }
}
const shipOf = (t) => { t = t.trim(); if (t && t[0] !== '~') t = '~' + t; return /^~[a-z]{3}([a-z]{3})?(-[a-z]{6})*(--([a-z]{6}-?)+)?$/.test(t) ? t : ''; };
const dataUrl = (blob) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
// a household: ships with one list and one plan between them. both have to say yes
async function mate(ship, no) { try { await flush(); await api('mate/' + ship, no ? undefined : {}, no ? 'DELETE' : 'POST'); await pull(); } catch (e) { toast(e.message); } render(true); }
const unmate = async (s) => { if (S.mates[s] !== 'on' || await sure(`Stop sharing with ${s}? You both keep what’s there.`, 'Stop')) mate(s, true); };
const asks = () => { if (GUEST) return null; const l = Object.keys(S.mates).filter((s) => S.mates[s] === 'got'); return l.length ? l.map((s) => h('div', { class: 'gift' }, h('b', {}, s), h('span', { class: 'grow' }, 'wants one shopping list and plan with you'), h('button', { class: 'primary', onclick: () => mate(s) }, 'Share'), h('button', { onclick: () => mate(s, true) }, 'No'))) : null; };
const homeBtn = () => ib('home', 'Share the list and the plan', (e) => homePop(e.currentTarget), !!mates().length);
function homePop(at) {
  const i = h('input', { placeholder: '~sampel-palnet', class: 'grow', spellcheck: false }), ask = (t) => { const s = shipOf(t); if (!s || s === S.ship) return i.select(); unpop(); mate(s); }, SAY = { sent: 'asked', got: 'asks', no: 'can’t: no Savor, or an old one' };
  pop(at, h('h3', {}, 'One list, one plan'), ...Object.entries(S.mates).map(([s, m]) => h('div', { class: 'row' }, h('span', { class: 'grow' }, s, SAY[m] && h('small', { class: 'muted' }, ' ' + SAY[m])), m === 'got' && h('button', { class: 'primary', onclick: () => { unpop(); mate(s); } }, 'Share'), h('button', { onclick: () => { unpop(); unmate(s); } }, m === 'on' ? 'Stop' : m === 'got' ? 'No' : '✕'))),
    h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); ask(i.value); } }, i, h('button', { class: 'primary' }, 'Ask')), S.pals.some((p) => !S.mates[p]) ? h('div', { class: 'pals' }, S.pals.filter((p) => !S.mates[p]).map((p) => h('button', { class: 'chip', onclick: () => ask(p) }, p))) : null);
}
function sharePop(at, r, k) {
  const i = h('input', { placeholder: '~sampel-palnet', class: 'grow', spellcheck: false }), out = async (ship) => { ship = shipOf(ship); if (!ship) return i.select(); unpop(); const b = { ...clean(r.b), photo: null, fav: false, of: '' }; if (r.b.photo != null) try { const t = await shrink(await (await fetch(src(r.b))).blob(), 360, .6), u = await dataUrl(t); if (u.length < 3e4) b.thumb = u; } catch {} try { await api('send', { ship, b }); toast(`Sent to ${ship}`); } catch (e) { toast(e.message); } };
  pop(at, h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); out(i.value); } }, i, h('button', { class: 'primary' }, 'Send')), S.pals.length ? h('div', { class: 'pals' }, S.pals.map((p) => h('button', { class: 'chip', onclick: () => out(p) }, p))) : null,
    h('div', { class: 'row wrap' }, h('button', { onclick: async () => { unpop(); if (S.links[r.id] || await setPublic(r)) copy(pubUrl(r), 'Public link copied'); } }, S.links[r.id] ? 'Copy public link' : 'Make public and copy link'), h('button', { onclick: () => { unpop(); copy(F.asText(r.b, k, units()), 'Copied'); } }, 'Copy as text')));
}

// ---------------------------------------------------------------- cook mode
let cooking = null, lock = null;
async function stayOn() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && cooking) stayOn(); });
function cook(r, from) { // from: a step to start at
  unpop();
  const k = scaleOf(r.id), ings = ingsOf(r), ticks = got.get(r.id) || got.set(r.id, new Set()).get(r.id); let sec = '';
  const KT = GUEST ? 'gstep' : 'step', st = stepsOf(r.b).flatMap((s) => (/^#/.test(s) ? ((sec = s.replace(/^#+\s*/, '')), []) : [{ s, sec }])), last = st.length + 1, pips = h('div', { class: 'pips' }), body = h('div', { class: 'cs' }), foot = h('footer'); let at = Math.min(from ?? (load(KT, {})[r.id] || 0), last - 1), talk = false;
  const el = h('div', { class: 'cook', role: 'dialog', 'aria-label': 'Cooking ' + r.b.name }, h('header', {}, ib('x', 'Stop cooking', () => close()), h('h2', {}, r.b.name + (k !== 1 ? ` ×${F.frac(k)}` : '')), pips, ib('say', 'Read aloud', (e) => { talk = !talk; e.currentTarget.classList.toggle('on', talk); talk ? speak() : speechSynthesis?.cancel(); }), ib('clock', 'New timer', (e) => newTimer(e.currentTarget))), body, foot);
  const speak = () => { try { speechSynthesis.cancel(); if (talk && at > 0 && at < last) speechSynthesis.speak(new SpeechSynthesisUtterance(F.temps(st[at - 1].s, units()).replace(/°F/g, ' degrees Fahrenheit').replace(/°C/g, ' degrees Celsius'))); } catch {} };
  function go(n) {
    if (GUEST && n >= last) { const m = load(KT, {}); m[r.id] = 0; save(KT, m); return close(); }
    const dir = n < at ? -1 : 1; at = Math.max(0, Math.min(last, n)); const m = load(KT, {}); m[r.id] = at === last ? 0 : at; save(KT, m); let inner;
    if (at === 0) { const next = !GUEST && cooksOf(r.id).find((c) => c.b.note); inner = [h('div', { class: 'n' }, 'Set out'), next && h('div', { class: 'notes next' }, str(next.b.note, 2000), h('small', {}, since(next.b.d))), r.b.notes && h('div', { class: 'notes' }, r.b.notes), h('div', { class: 'mise' }, ings.map((g, i) => (g.head ? h('h3', {}, g.head) : h('label', {}, h('input', { type: 'checkbox', checked: ticks.has(i), onchange: (e) => (e.target.checked ? ticks.add(i) : ticks.delete(i)) }), h('b', {}, F.showAmt(F.amount(g, k, units()))), h('span', {}, [g.size, g.n].filter(Boolean).join(' '), g.prep && h('small', { class: 'muted' }, ' ' + g.prep))))))]; }
    else if (at < last) { const { s, sec } = st[at - 1], use = [...new Set(F.mentions(F.temps(s, units()), ings).map((x) => x.i))]; inner = [h('div', { class: 'n' }, [sec, `${at} / ${st.length}`].filter(Boolean).join(' · ')), h('div', { class: 'say' }, rich(s, r, ings, k)), use.length ? h('div', { class: 'need' }, use.map((i) => h('span', {}, h('b', {}, F.showAmt(F.amount(ings[i], k, units()))), ' ' + ings[i].n))) : null]; }
    else { let stars = 0, photo = null; const rate = h('div', { class: 'rate' }, [1, 2, 3, 4, 5].map((n) => h('button', { 'aria-label': n + ' stars', onclick: () => { stars = n; [...rate.children].forEach((x, i) => x.classList.toggle('on', i < n)); } }, '★'))), note = h('textarea', { rows: 3, placeholder: 'Next time…' }), pb = h('button', { onclick: async () => { const f = await pickPhoto(); if (f) { photo = f; pb.textContent = 'Photo ✓'; pb.classList.add('primary'); } } }, 'Photo');
      const made = () => { const pl = byKind('plan').find((x) => mealRec(x)?.id === r.id && x.b.d === day() && !x.b.done); if (pl) put('plan', { ...pl.b, done: true }, pl.id); got.delete(r.id); close(); };
      // what it used up: tap for low, again for gone
      const used = stocked().filter((p) => ings.some((g) => g.n && !g.head && F.same(p.k, F.key(g.n)))), eaten = used.length ? h('div', { class: 'row wrap' }, used.map(({ id }) => { const e = h('button', { class: 'chip', onclick: () => { putOne('pantry', pantry().map((p) => (p.id !== id ? p : { ...p, low: !p.low && !p.out, out: !!p.low }))); draw(); } }), draw = () => { const p = pantry().find((x) => x.id === id); if (!p) return e.remove(); e.className = 'chip' + (p.out ? ' late' : p.low ? ' soon' : ''); e.textContent = p.n + (p.out ? ' out' : p.low ? ' low' : ''); }; draw(); return e; })) : null;
      inner = r.lent ? [h('div', { class: 'say' }, 'All done'), eaten, h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { class: 'primary', onclick: made }, 'Done'))] : [h('div', { class: 'say' }, 'How was it?'), rate, note, eaten, h('div', { class: 'row' }, pb, h('span', { class: 'grow' }), h('button', { onclick: () => close() }, 'Skip'), h('button', { class: 'primary', onclick: async (e) => { e.currentTarget.disabled = true; let p = null; if (photo) try { p = await keepPhoto(photo); if (r.b.photo == null) { await put('recipe', { ...r.b, photo: p }, r.id); p = null; } } catch (x) { toast(x.message); } await put('cook', { r: r.id, d: day(), stars, note: note.value.trim().slice(0, 4000), photo: p, k }); made(); } }, 'Log it'))]; }
    body.style.setProperty('--dir', dir); body.replaceChildren(h('div', {}, inner)); body.scrollTop = 0; pips.replaceChildren(...Array.from({ length: last }, (_, i) => h('i', { class: i <= at ? 'on' : '', onclick: () => go(i) })));
    foot.replaceChildren(...(at === last ? [] : [h('button', { disabled: at === 0, onclick: () => go(at - 1) }, 'Back'), h('button', { class: 'primary', onclick: () => go(at + 1) }, at === 0 ? 'Start' : at === last - 1 ? 'Done' : 'Next')])); speak();
  }
  function close() { try { speechSynthesis?.cancel(); lock?.release(); } catch {} lock = null; cooking = null; el.remove(); render(true); }
  cooking = { el, close, key: (e) => { if (at === last && e.key !== 'Escape') return false; if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) go(at + 1); else if (['ArrowLeft', 'PageUp'].includes(e.key)) go(at - 1); else if (e.key === 'Escape') close(); else return false; return true; } };
  let x0 = null; body.onpointerdown = (e) => { x0 = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null; }; body.onpointerup = (e) => { if (x0 && at < last) { const d = e.clientX - x0[0]; if (Math.abs(d) > 70 && Math.abs(d) > 2 * Math.abs(e.clientY - x0[1])) go(at + (d < 0 ? 1 : -1)); } x0 = null; };
  document.body.append(el); wakeAudio(); stayOn(); go(at);
}

// ---------------------------------------------------------------- adding and editing
function addOne() {
  const t = h('textarea', { rows: 7, placeholder: 'A link, or a whole recipe' }), btn = h('button', { class: 'primary' }, 'Read it'), say = h('div', { class: 'bad' });
  const d = dlg(h('form', { onsubmit: async (e) => {
    e.preventDefault(); const v = t.value.trim(); if (!v) return t.focus(); say.textContent = '';
    if (!/^https?:\/\/\S+$/i.test(v)) { d.close(); draft(F.parseText(v)); return; }
    btn.disabled = true; btn.textContent = 'Fetching…';
    try { const url = v, sav = v.match(/^(https?:\/\/[^/]+\/savor\/[a-z0-9-]+)\/?$/i), text = async (u) => new TextDecoder().decode(await (await api('fetch', { url: u })).arrayBuffer()); let p = null; if (sav) try { const j = JSON.parse(await text(sav[1] + '/json')); p = { ...j, src: url, by: j.by || new URL(url).hostname, img: j.photo != null ? sav[1] + '/photo' : '', photo: null, fav: false }; } catch {} p ||= F.parsePage(await text(url), url); if (!p) throw Error('No recipe on that page. Paste its text instead'); p.img ||= ''; if (/^\/\//.test(p.img)) p.img = 'https:' + p.img; if (/^https?:/i.test(p.img)) { btn.textContent = 'And its picture…'; try { p.photo = await keepPhoto(await (await api('fetch', { url: p.img })).blob()); } catch {} } d.close(); draft(p); } catch (x) { say.textContent = x.status ? 'That site wouldn’t give us the page. Paste its text instead' : x.message; btn.disabled = false; btn.textContent = 'Read it'; }
  } }, h('h2', {}, 'Add a recipe'), t, say, h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => { d.close(); draft({}); } }, 'Write one'), h('span', { class: 'grow' }), btn)));
  t.onpaste = () => setTimeout(() => { if (/^https?:\/\/\S+$/i.test(t.value.trim())) d.querySelector('form').requestSubmit(); });
}
let fresh = null; const draft = (b) => { fresh = clean({ ...b, name: b.name || ' ' }); if (fresh.name === 'Untitled') fresh.name = ''; if (location.hash === '#/new') render(); else location.hash = '#/new'; };
let dirty = false;
function vEdit(r) {
  const b = r ? r.b : fresh || { ...clean({}), name: '' }, F1 = (label, v, p = {}) => { const i = h('input', { value: v, ...p }); return [h('label', {}, h('span', { class: 'lbl' }, label), i), i]; }; let photo = b.photo; dirty = !r && !!(b.name || b.ings);
  const name = h('input', { class: 'name', value: b.name, placeholder: 'Name' }), [sL, sv] = F1('Serves', String(b.serves), { inputMode: 'numeric' }), [pL, pr] = F1('Prep', F.mins(b.prep)), [cL, ck] = F1('Cook', F.mins(b.cook)), [tL, tg] = F1('Tags', b.tags.join(', '), { placeholder: 'dinner, italian' }), [bL, by] = F1('From', b.src || b.by), prev = h('div', { class: 'prev' });
  const grow = (t) => { t.style.height = 'auto'; t.style.height = Math.max(220, t.scrollHeight + 6) + 'px'; }, look = () => prev.replaceChildren(...ings.value.split('\n').filter((s) => s.trim()).map((s) => { const g = F.parseLine(s), a = F.showAmt(g); return h('div', {}, g.head ? h('i', {}, g.head) : [h('i', { class: a ? '' : 'q' }, a || '–'), ' ' + [g.size, g.n].filter(Boolean).join(' '), h('small', { class: 'muted' }, ' ' + F.aisle(g.n, g.u))]); }));
  const ings = h('textarea', { value: b.ings, placeholder: '2 cups flour, sifted\n1 tsp salt\nFor the sauce:\n…', oninput: () => { grow(ings); look(); } }), steps = h('textarea', { value: b.steps, placeholder: 'One step a paragraph.\n\nSimmer 20 minutes.', oninput: () => grow(steps) }), notes = h('textarea', { rows: 3, value: b.notes }), shot = h('div', { class: 'shot' });
  const drawShot = () => shot.replaceChildren(...[photo != null && h('img', { src: '/apps/savor/photo/' + photo, alt: '' }), h('button', { type: 'button', onclick: async () => { const f = await pickPhoto(); if (f) try { photo = await keepPhoto(f); dirty = true; drawShot(); } catch (e) { toast(e.message); } } }, photo != null ? 'Another photo' : 'Photo'), photo != null && h('button', { type: 'button', onclick: () => { photo = null; dirty = true; drawShot(); } }, 'Remove')].filter(Boolean));
  const go = async (e) => { e.preventDefault(); if (!name.value.trim()) return name.focus(); const s = by.value.trim(), web = /^https?:\/\//i.test(s), n = clean({ ...b, name: name.value, serves: F.num(sv.value) || 4, prep: F.toMins(pr.value), cook: F.toMins(ck.value), tags: [...new Set(tg.value.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))], ings: ings.value.trim(), steps: steps.value.trim(), notes: notes.value.trim(), src: web ? s : '', by: web ? (s === b.src ? b.by : '') : s, photo }); dirty = false; if (r && b.photo != null && b.photo !== photo && !recipes().some((x) => x !== r && x.b.photo === b.photo)) wipe('photo/' + b.photo); const id = await put('recipe', n, r?.id ?? null); if (id == null) dirty = true; else { fresh = null; box.at = id; save('at', id); location.replace('#/r/' + id); } };
  const form = h('form', { class: 'ed', onsubmit: go, oninput: () => { dirty = true; } }, h('div', { class: 'row' }, h('div', { class: 'grow', style: 'display:grid' }, name), h('button', { type: 'button', onclick: () => { dirty = false; fresh = null; location.hash = r ? '#/r/' + r.id : '#/'; } }, 'Cancel'), h('button', { class: 'primary' }, 'Save')), h('div', { class: 'f' }, sL, pL, cL, tL, bL), shot, h('div', { class: 'two' }, h('label', {}, h('span', { class: 'lbl' }, 'Ingredients'), ings, prev), h('label', {}, h('span', { class: 'lbl' }, 'Method'), steps)), h('label', {}, h('span', { class: 'lbl' }, 'Notes'), notes));
  drawShot(); look(); requestAnimationFrame(() => { grow(ings); grow(steps); if (!b.name) name.focus(); }); return form;
}
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

// ---------------------------------------------------------------- the week
let week0 = null; const weekStart = () => { const d = new Date(), w = (d.getDay() - (S.settings.monday === false ? 0 : 1) + 7) % 7; return addDays(day(d), -w); };
const pickRecipe = (title, f) => { const q = h('input', { placeholder: 'Find, or type anything' }), l = h('div', { class: 'pick' }), draw = () => { const w = q.value.toLowerCase(), rs = recipes().filter((r) => (r.b.name + ' ' + r.b.tags).toLowerCase().includes(w)).sort((a, b) => a.b.name.localeCompare(b.b.name)).slice(0, 40); l.replaceChildren(...rs.map((r) => h('button', { type: 'button', onclick: () => { d.close(); f(r, ''); } }, r.b.name, h('small', { class: 'muted' }, F.mins(r.b.prep + r.b.cook)))), ...(w ? [h('button', { type: 'button', onclick: () => { d.close(); f(null, q.value.trim()); } }, `“${q.value}”`)] : [])); }; q.oninput = draw; const d = dlg(h('form', { onsubmit: (e) => { e.preventDefault(); l.firstChild?.click(); } }, h('h2', {}, title), q, l)); draw(); };
const planFor = (d, r, text, k) => ({ d, r: r?.id ?? null, o: S.ship, n: r?.b.name || '', m: r ? r.b.prep + r.b.cook : 0, s: r?.b.serves || 0, text: str(text, 200), k, done: false }), whose = (b) => (b.by && b.by !== S.ship ? b.by : '');
function vPlan() {
  week0 ||= weekStart(); const days = Array.from({ length: 7 }, (_, i) => addDays(week0, i)), plans = byKind('plan'), mine = plans.filter((p) => days.includes(p.b.d)), todo = mine.filter((p) => !p.b.done && mealRec(p)); let held = null;
  const again = () => render(true), set = (p, x) => { put('plan', { ...p.b, ...x }, p.id); again(); }, wd = (d) => parseDay(d).toLocaleDateString([], { weekday: 'long' });
  const plan = (d) => pickRecipe(wd(d), async (r, text) => { await put('plan', planFor(d, r, text, r ? scaleOf(r.id) : 1)); again(); }), shopFor = (ps) => addItems(ps.flatMap((p) => need(mealRec(p), p.b.k || 1)));
  const mealMenu = (p, r) => [r ? r.b.name : p.b.n || str(p.b.text, 80) || 'Deleted recipe', r && ['Open', () => { setScale(r.id, p.b.k || 1); open(r); }], r && ['Cook', () => { setScale(r.id, p.b.k || 1); cook(r); }], r && ['Put on the list', () => shopFor([p])], '-', [p.b.done ? 'Not made yet' : 'Made it', () => set(p, { done: !p.b.done })], ['Move to…', (x, y) => menu(x, y, days.filter((d) => d !== p.b.d).map((d) => [wd(d), () => set(p, { d })]))], ['Again next week', async () => { await put('plan', { ...p.b, c: 0, by: '', d: addDays(p.b.d, 7), done: false }); again(); toast('On next week’s plan'); }], '-', ['Take off the plan', () => { drop(p.id); again(); }, true]];
  const meal = (p) => { const r = mealRec(p), b = r ? { m: r.b.prep + r.b.cook, s: r.b.serves } : p.b; return rc(h('div', { class: 'meal' + (p.b.done ? ' done' : ''), draggable: true, ondragstart: (e) => { held = p; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(p.id)); }, onclick: () => (r ? (setScale(r.id, p.b.k || 1), open(r)) : null) }, h('span', {}, r ? r.b.name : p.b.n || p.b.text || 'Deleted recipe'), h('small', {}, [F.mins(b.m), b.s && 'serves ' + Math.round(b.s * (p.b.k || 1) * 10) / 10, whose(p.b)].filter(Boolean).join(' · ')), h('button', { class: 'x', 'aria-label': 'Take off the plan', onclick: (e) => { e.stopPropagation(); drop(p.id); render(true); } }, '✕')), () => mealMenu(p, r)); };
  return h('div', { class: 'page' }, asks(), h('div', { class: 'ph' }, h('h1', {}, `${parseDay(days[0]).toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${parseDay(days[6]).toLocaleDateString([], { month: 'short', day: 'numeric' })}`), homeBtn(), h('button', { 'aria-label': 'Week before', onclick: () => { week0 = addDays(week0, -7); render(); } }, '‹'), h('button', { onclick: () => { week0 = null; render(); } }, 'This week'), h('button', { 'aria-label': 'Week after', onclick: () => { week0 = addDays(week0, 7); render(); } }, '›'), h('span', { class: 'grow' }), todo.length ? h('button', { class: 'primary', onclick: () => addItems(todo.flatMap((p) => need(mealRec(p), p.b.k || 1))) }, `Shop for ${todo.length}`) : null),
    h('div', { class: 'week' }, days.map((d) => { const el = h('section', { class: 'day' + (d === day() ? ' now' : ''), ondragover: (e) => { if (held) { e.preventDefault(); el.classList.add('over'); } }, ondragleave: () => el.classList.remove('over'), ondrop: (e) => { e.preventDefault(); if (held && held.b.d !== d) put('plan', { ...held.b, d }, held.id); held = null; render(true); } }, h('header', {}, h('span', {}, parseDay(d).toLocaleDateString([], { weekday: 'short', day: 'numeric' })), h('button', { 'aria-label': 'Add a meal', onclick: () => plan(d) }, '+')), plans.filter((p) => p.b.d === d).map(meal)); return rc(el, () => { const l = plans.filter((p) => p.b.d === d), eat = l.filter((p) => !p.b.done && mealRec(p)); return [wd(d), ['Add a meal…', () => plan(d)], eat.length && ['Shop for this day', () => shopFor(eat)], '-', l.length && ['Clear the day', async () => { if (await sure(`Clear ${wd(d)}?`, 'Clear')) { for (const p of l) drop(p.id); again(); } }, true]]; }); })));
}
function planPop(at, r, k) { pop(at, h('div', { class: 'row wrap' }, Array.from({ length: 8 }, (_, i) => addDays(day(), i)).map((d, i) => h('button', { class: 'chip', onclick: async () => { unpop(); await put('plan', planFor(d, r, '', k)); toast(`Planned for ${parseDay(d).toLocaleDateString([], { weekday: 'long' })}`); } }, i ? parseDay(d).toLocaleDateString([], { weekday: 'short', day: 'numeric' }) : 'Today')))); }

// ---------------------------------------------------------------- shopping and the pantry
const shop = () => listOf('shop'), aisleOf = (n, u) => S.settings.aisles?.[F.key(n)] || F.aisle(n, u);
const need = (r, k) => { const P = stocked().filter((p) => !p.low); return ingsOf(r).filter((g) => g.n && !g.head && !inHouse(g.n, P)).map((g) => ({ ...F.amount(g, k, units()), n: (g.size ? g.size + ' ' : '') + g.n, from: fromOf(r) })); };
function addItems(items) { const before = shop(), slim = (x) => ({ id: x.id, c: x.c, by: x.by, q: x.q2 || x.q, u: x.u || '', n: x.n, from: x.from || [], done: !!x.done }); if (!items.length) return toast('You have it all'); putOne('shop', F.merge([...before.map(slim), ...items.map(slim)]), before); const after = shop(); badge(); toast(`${items.length} on the list`, 'Undo', () => { putOne('shop', before, after); badge(); render(true); }); }
const toList = (r, k) => addItems(need(r, k));
const newPantry = (n, x = {}) => ({ n, exp: '', low: false, out: false, ...x });
const setHave = (n, yes) => { const k = F.key(n), P = pantry(), hit = P.find((p) => F.same(F.key(p.n), k)); putOne('pantry', hit ? P.map((p) => (p === hit ? { ...p, out: !yes, low: false } : p)) : yes ? [...P, newPantry(k)] : P); };
const group = (items) => { const by = new Map(F.AISLE_ORDER.map((a) => [a, []])); for (const it of items) (by.get(aisleOf(it.n, it.u)) || by.get('Other')).push(it); return [...by].filter(([, l]) => l.length); };
const adder = (ph, f) => { const i = h('input', { placeholder: ph }); return h('form', { class: 'addit', onsubmit: (e) => { e.preventDefault(); const v = i.value.trim(); if (!v) return; f(v.split(/[\n;]|,(?!\d)/).map((s) => s.trim()).filter(Boolean)); requestAnimationFrame(() => document.querySelector('.addit input')?.focus()); } }, i, h('button', {}, '+')); };
function vList() {
  const items = shop(), left = items.filter((x) => !x.done).length, set = (n, base = items) => { putOne('shop', n, base); badge(); render(true); };
  const itMenu = (it) => { const swap = (x) => set(items.map((y) => (y === it ? { ...y, ...x } : y))), rs = it.from.map((f) => byRef(f.r)).filter(Boolean); return [it.n, [it.done ? 'Not got yet' : 'Got it', () => swap({ done: !it.done })], ['Already have it', () => { setHave(it.n, true); set(items.filter((x) => x !== it)); toast('In the pantry'); }], ['Aisle…', (x, y) => menu(x, y, F.AISLE_ORDER.map((a) => [(a === aisleOf(it.n, it.u) ? '✓ ' : '') + a, () => { setting('aisles', { ...S.settings.aisles, [F.key(it.n)]: a }); render(true); }]))], '-', ...rs.slice(0, 5).map((r) => ['Open ' + r.b.name, () => open(r)]), ['Recipes with it', () => withIt(it.n)], '-', ['Take off the list', () => { const less = items.filter((x) => x !== it); set(less); toast(it.n + ' taken off', 'Undo', () => set(items, less)); }, true]]; };
  const line = (it) => rc(h('label', { class: 'it' + (it.done ? ' done' : ''), draggable: !phone.matches, ondragstart: (e) => { drag = it; e.dataTransfer.setData('text/plain', it.n); } }, h('input', { type: 'checkbox', checked: it.done, onchange: () => set(items.map((x) => (x === it ? { ...x, done: !x.done } : x))) }), h('span', {}, it.n, ' ', h('small', {}, [...it.from.map((f) => byRef(f.r)?.b.name || f.n), whose(it)].filter(Boolean).join(', '))), h('span', { class: 'am' }, F.showAmt({ q: it.q, u: it.u })), h('button', { class: 'x', 'aria-label': 'Take off', onclick: (e) => { e.preventDefault(); set(items.filter((x) => x !== it)); } }, '✕')), () => itMenu(it)); let drag = null;
  const learn = (a) => { if (drag && aisleOf(drag.n) !== a) { setting('aisles', { ...S.settings.aisles, [F.key(drag.n)]: a }); render(true); } drag = null; };
  return h('div', { class: 'page' }, asks(), h('div', { class: 'ph' }, h('h1', {}, left ? `${left} to get` : items.length ? 'All got' : 'Nothing to get'), homeBtn(), adder('milk, 6 eggs', (l) => { putOne('shop', F.merge([...items, ...l.map((s) => { const g = F.parseLine(s); return { q: g.q, u: g.u, n: g.n || s, from: [], done: false }; })]), items); badge(); render(true); }), h('span', { class: 'grow' }), items.length ? h('button', { onclick: () => copy(group(items.filter((x) => !x.done)).map(([a, l]) => a + '\n' + l.map((x) => `- ${[F.showAmt({ q: x.q, u: x.u }), x.n].filter(Boolean).join(' ')}`).join('\n')).join('\n\n'), 'Copied') }, 'Copy') : null, items.some((x) => x.done) ? h('button', { class: 'primary', onclick: () => { let P = pantry(); for (const x of items.filter((y) => y.done)) { const k = F.key(x.n), hit = P.find((p) => F.key(p.n) === k); P = hit ? P.map((p) => (p === hit ? { ...p, out: false, low: false, exp: '' } : p)) : [...P, newPantry(k)]; } putOne('pantry', P); set(items.filter((x) => !x.done)); toast('Put away'); } }, 'Put away') : null), h('div', { class: 'aisles' }, group(items).map(([a, l]) => h('section', { class: 'ais', ondragover: (e) => { if (drag) e.preventDefault(); }, ondrop: (e) => { e.preventDefault(); learn(a); } }, h('h3', {}, a), l.sort((x, y) => x.done - y.done).map(line)))));
}
function vPantry() {
  const P = pantry(), set = (n, base = P) => { putOne('pantry', n, base); render(true); }, up = (p, x) => set(P.map((y) => (y === p ? { ...y, ...x } : y))), days = (p) => (p.exp ? Math.round((parseDay(p.exp) - parseDay(day())) / 864e5) : 1e9), soon = P.filter((p) => !p.out && days(p) <= 5).sort((a, b) => days(a) - days(b)), low = P.filter((p) => p.low || p.out);
  const S0 = stocked(), can = recipes().map((r) => ({ r, c: canMake(r, S0) })).filter((x) => x.c.all && x.c.miss.length <= 2).sort((a, b) => a.c.miss.length - b.c.miss.length || soonUse(b.r) - soonUse(a.r)).slice(0, 12); function soonUse(r) { return ingsOf(r).filter((i) => i.n && soon.some((p) => F.same(F.key(p.n), F.key(i.n)))).length; }
  const pMenu = (p) => [p.n, ['Put on the list', () => addItems([{ q: null, u: '', n: p.n, from: [] }])], ['Recipes with it', () => withIt(p.n)], '-', !p.out && [p.low ? 'Plenty left' : 'Running low', () => up(p, { low: !p.low })], [p.out ? 'I have it' : 'I’m out of it', () => up(p, { out: !p.out, low: false })], ['Aisle…', (x, y) => menu(x, y, F.AISLE_ORDER.map((a) => [(a === aisleOf(p.n) ? '✓ ' : '') + a, () => { setting('aisles', { ...S.settings.aisles, [F.key(p.n)]: a }); render(true); }]))], p.exp && ['No use-by date', () => up(p, { exp: '' })], '-', ['Remove', () => { const less = P.filter((x) => x !== p); set(less); toast(p.n + ' removed', 'Undo', () => set(P, less)); }, true]];
  const line = (p) => rc(h('div', { class: 'it' + (p.out ? ' done' : '') }, h('input', { type: 'checkbox', checked: !p.out, 'aria-label': p.n, onchange: () => up(p, { out: !p.out, low: false }) }), h('span', { class: p.low ? 'soon' : '' }, p.n), h('span', { class: 'row', style: 'gap:2px' }, h('input', { type: 'date', value: p.exp || '', 'aria-label': 'Use by', class: days(p) < 0 ? 'late' : days(p) <= 5 ? 'soon' : '', onchange: (e) => up(p, { exp: e.target.value }) }), h('button', { class: 'chip' + (p.low ? ' on' : ''), onclick: () => up(p, { low: !p.low }) }, 'low')), h('button', { class: 'x', 'aria-label': 'Remove', onclick: () => set(P.filter((x) => x !== p)) }, '✕')), () => pMenu(p));
  return h('div', { class: 'page' }, h('div', { class: 'ph' }, h('h1', {}, 'Pantry'), adder('olive oil, rice, eggs', (l) => set([...P, ...l.map((s) => F.parseLine(s).n || s).filter((n) => !P.some((p) => F.key(p.n) === F.key(n))).map((n) => newPantry(n))])), h('span', { class: 'grow' }), low.length ? h('button', { class: 'primary', onclick: () => addItems(low.map((p) => ({ q: null, u: '', n: p.n, from: [] }))) }, `Shop for ${low.length} low`) : null),
    soon.length ? h('div', { class: 'row wrap', style: 'margin-bottom:12px' }, h('span', { class: 'muted' }, 'use up'), soon.map((p) => h('button', { class: 'chip ' + (days(p) < 0 ? 'late' : 'soon'), onclick: () => { box.q = $('q').value = F.key(p.n); box.tag = ''; location.hash = '#/'; } }, `${p.n} ${days(p) < 0 ? 'past' : days(p) ? days(p) + 'd' : 'today'}`))) : null,
    P.length && can.length ? h('div', { class: 'row wrap', style: 'margin-bottom:16px' }, h('span', { class: 'muted' }, 'can make'), can.map(({ r, c }) => rc(h('a', { class: 'chip', href: '#/r/' + r.id, style: 'border:1px solid var(--line)', title: c.miss.map((i) => i.n).join(', ') }, r.b.name, c.miss.length ? h('small', { class: 'soon' }, '−' + c.miss.length) : h('small', { style: 'color:var(--ok)' }, '✓')), () => recMenu(r)))) : null, h('div', { class: 'aisles' }, group(P).map(([a, l]) => h('section', { class: 'ais' }, h('h3', {}, a), l.sort((x, y) => x.n.localeCompare(y.n)).map(line)))));
}

// ---------------------------------------------------------------- a backup: everything, photos too, in one file
async function busy(b, f) { const t = b.textContent; b.disabled = true; try { await f((s) => { b.textContent = s; }); } catch (e) { toast(e.message || 'That didn’t work'); } b.disabled = false; b.textContent = t; }
async function backup(say) {
  await flush(); await pull(); const soft = S.recs.filter((r) => SOFT.has(r.kind)), ids = [...new Set([...recipes(), ...byKind('cook')].map((r) => r.b.photo).filter((p) => p != null))], shots = []; let lost = 0;
  for (const [i, id] of ids.entries()) { say(`${i + 1} / ${ids.length}`); try { const r = await fetch('/apps/savor/photo/' + id); if (!r.ok) throw 0; shots.push(`${shots.length ? ',' : ''}"${id}":"${(await dataUrl(await r.blob())).split(',')[1]}"`); } catch { lost++; } }
  const all = JSON.stringify({ savor: 2, ship: S.ship, at: Date.now(), settings: S.settings, links: S.links, recipes: recipes().map((r) => ({ id: r.id, ...r.b })), items: soft.map(({ id, kind, at, b }) => ({ id, kind, at, b })) });
  download(`savor-${day()}.json`, [all.slice(0, -1), ',"photos":{', ...shots, '}}']); toast(lost ? `Saved, but ${lost} photo${lost > 1 ? 's' : ''} couldn’t be read` : `Saved ${recipes().length} recipes`);
}
// adds what isn't here, and leaves what is. also takes a list of recipes, or one as text
async function restore(text, say) {
  let j; try { j = JSON.parse(text); } catch { j = [F.parseText(text)]; }
  await flush(); await pull(); const add = async (b) => { const id = await put('recipe', b); if (id == null) throw Error(`Stopped after ${n} recipes`); n++; return id; }; let n = 0, lost = 0;
  if (j.savor !== 2) { const l = (Array.isArray(j) ? j : j.recipes || [j]).slice(0, 1000).map((x) => clean({ ...x, photo: null })); for (const [i, b] of l.entries()) { say(`${i + 1} / ${l.length}`); await add(b); } toast(`${n} added`); return; }
  const ids = new Map(), shots = new Map(), num = (o, r) => (o === j.ship ? ids.get(r) : null), ref = (f) => { const [o, r] = f.r.split('/'), to = num(o, +r); return o === j.ship ? { r: `${S.ship}/${to ?? 0}`, n: f.n } : f; };
  const shot = async (id) => { if (id == null) return null; if (!shots.has(id)) { let to = null; const d = j.photos?.[id]; if (d) try { to = (await (await api('photo', new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }))).json()).id; S.rev++; } catch (e) { if (e.off) throw e; } if (to == null) lost++; shots.set(id, to); } return shots.get(id); };
  const l = Array.isArray(j.recipes) ? j.recipes : [], items = (Array.isArray(j.items) ? j.items : []).filter((x) => x && SOFT.has(x.kind) && typeof x.id === 'string' && x.b && typeof x.b === 'object'), bare = !shop().length;
  for (const [i, x] of l.entries()) { say(`${i + 1} / ${l.length}`); const b = clean(x), here = recipes().find((r) => r.b.name === b.name && r.b.ings === b.ings && r.b.steps === b.steps); ids.set(x.id, here ? here.id : await add({ ...b, photo: await shot(b.photo) })); }
  for (const x of items) {
    if (S.recs.some((r) => r.id === x.id)) continue; const b = tidy(x.kind, x.b, x.id);
    if (x.kind === 'cook') { b.r = ids.get(b.r); if (b.r == null) continue; b.photo = await shot(b.photo); }
    else if (x.kind === 'plan') { if (b.o === j.ship) { b.r = num(b.o, b.r) ?? null; b.o = S.ship; } if (b.by === j.ship) b.by = S.ship; }
    else if (x.kind === 'shop') { if (!bare) continue; b.from = b.from.map(ref); if (b.by === j.ship) b.by = S.ship; } // an old list on top of today's is no help
    else if (pantry().some((p) => F.key(p.n) === F.key(str(b.n)))) continue;
    op(x.kind, b, x.id);
  }
  for (const [k, v] of Object.entries(j.settings || {})) if (k === 'aisles') setting(k, { ...v, ...S.settings.aisles }); else if (k !== 'pubAt' && !(k in S.settings)) setting(k, v);
  if (j.ship === S.ship) for (const [id, slug] of Object.entries(j.links || {})) { const to = ids.get(+id); if (to != null && !S.links[to]) try { S.links[to] = (await (await api('link/' + to, { slug })).json()).slug; S.rev++; } catch (e) { if (e.off) throw e; } }
  edits++; await flush(); toast([`${n} recipe${n === 1 ? '' : 's'} added`, lost && `${lost} photos missing`].filter(Boolean).join(', '));
}

// ---------------------------------------------------------------- settings
function settings() {
  const d = dlg(h('h2', {}, 'Settings'), h('div', { class: 'set' }, 'Units', seg([['as', 'As written'], ['metric', 'Metric'], ['us', 'US']], units(), (v) => { setting('units', v); d.close(); render(true); settings(); })), h('div', { class: 'set' }, 'Week starts', seg([[true, 'Monday'], [false, 'Sunday']], S.settings.monday !== false, (v) => { setting('monday', v); week0 = null; d.close(); render(true); settings(); })), h('div', { class: 'set' }, 'Timer sound', h('button', { onclick: () => { wakeAudio(); setTimeout(beep, 60); } }, 'Try it')),
    h('div', { class: 'set' }, 'Public page', h('div', { class: 'row' }, h('input', { value: str(S.settings.pubTitle, 80), placeholder: S.ship + '’s recipes', 'aria-label': 'Its title', onchange: (e) => { setting('pubAt', location.origin); setting('pubTitle', e.target.value.trim().slice(0, 80)); } }), h('button', { onclick: () => window.open('/savor', '_blank') }, `View ${Object.keys(S.links).length}`))),
    h('div', { class: 'set' }, 'Backup', h('div', { class: 'row' }, h('button', { onclick: (e) => busy(e.currentTarget, backup) }, 'Save'), h('button', { onclick: (e) => { const b = e.currentTarget, i = h('input', { type: 'file', accept: '.json,.txt,.md', onchange: () => busy(b, async (say) => { await restore(await i.files[0].text(), say); d.close(); render(); }) }); i.click(); } }, 'Load'))), h('div', { class: 'muted' }, `${recipes().length} recipes · ${byKind('cook').length} cooked · ${Math.round(S.room / 1e6)} MB left for photos`));
}

// ---------------------------------------------------------------- getting around
const TABS = [['', 'Box'], ['plan', 'Plan'], ['list', 'List'], ['pantry', 'Pantry']], badge = () => { if (GUEST) return; const [p] = where(), n = shop().filter((x) => !x.done).length; $('tabs').replaceChildren(...TABS.map(([k, t]) => h('a', { href: '#/' + k, class: (k === p || (!k && !TABS.some(([x]) => x && x === p))) ? 'on' : '' }, t, k === 'list' && n ? h('small', {}, String(n)) : null))); };
let route = '';
function render(stay) {
  if (!S) return; const top = main.scrollTop, [p, ...rest] = where(), id = rest.length > 1 ? rest.join('/') : rest[0]; drum = null; unpop(); let v;
  if (p === 'r' && rec(id)) { v = vRecipe(rec(id)); } else if (GUEST) { if (location.pathname !== '/savor') history.replaceState(null, '', '/savor'); v = vBox(); } else if (p === 'gift') { const g = S.gifts.find((x) => x.id === +id); v = g ? vRecipe({ id: null, b: g.b, gift: g }, true) : vBox(); } else if (p === 'edit' && rec(id) && !rec(id).lent) v = vEdit(rec(id)); else if (p === 'new') v = vEdit(null); else if (p === 'plan') v = vPlan(); else if (p === 'list') v = vList(); else if (p === 'pantry') v = vPantry(); else v = vBox();
  main.replaceChildren(v); badge(); main.scrollTop = stay ? top : 0; route = location.hash;
}
addEventListener('hashchange', async () => { if (dirty && route !== location.hash) { const to = location.hash; history.replaceState(null, '', route); if (!(await sure('Leave without saving?', 'Leave'))) return; dirty = false; fresh = null; location.hash = to; if (to === route) render(); return; } if (cooking) cooking.close(); render(); });
$('q').oninput = (e) => { box.q = e.target.value; if (GUEST ? where()[0] : !/^#?\/?$/.test(location.hash)) goTo('#/'); else render(); };
$('q').onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); e.target.blur(); if (e.key === 'Enter' && shown().length === 1) open(shown()[0]); } else if (e.key === 'Escape') { e.target.value = box.q = ''; e.target.blur(); render(); } };
$('tbtn').append(svg(I.clock)); $('tbtn').onclick = (e) => newTimer(e.currentTarget); $('add').append(svg(I.plus)); $('add').onclick = addOne; $('gear').append(svg(I.gear)); $('gear').onclick = settings;
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; if (e.key === 'Escape' && popEl) return unpop();
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'checkbox') return; if (e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
  if (cooking) { if (cooking.key(e)) e.preventDefault(); return; }
  if (e.key === '/') { e.preventDefault(); $('q').focus(); } else if (e.key === 'Escape' && /^(r|gift)$/.test(where()[0])) goTo('#/'); else if (drum && drum.key(e)) e.preventDefault();
});
// another tab or device may have changed something: ask when we're looked at, and now and then
async function sync() { if (GUEST || document.hidden || !S) return; try { if (readQ().length) { await flush(); if (OFF) return; } const mine = edits, r = await (await api('rev')).json(); if (edits !== mine) return; if (r.rev !== S.rev) { await pull(); drawDock(); calmly(); } } catch {} }
// draw it again, unless that would pull something out from under a hand
const calmly = () => { badge(); if (!cooking && !dirty && !popEl && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.type === 'checkbox' ? '' : document.activeElement?.tagName) && !/^#\/(new|edit)/.test(location.hash)) render(true); };
setInterval(sync, 15000); setInterval(() => { if (S && /^(list|plan)$/.test(where()[0]) && Object.keys(S.mates).length && !OFF) sync(); }, 4000); // someone else may be in the shop
document.addEventListener('visibilitychange', sync); addEventListener('focus', sync); addEventListener('online', sync);
if (GUEST) { document.body.classList.add('guest'); addEventListener('popstate', () => { if (cooking) cooking.close(); render(); }); document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#/"], a.brand'); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); goTo(a.getAttribute('href')); } }); }
tell({ vantage: 'app', can: GUEST ? ['theme'] : ['go', 'theme'] });
// the ship's word if it comes soon, else our copy until it does
(async () => {
  const ship = pull(), late = new Promise((ok) => setTimeout(ok, 3000)); let why = null; await Promise.race([ship.catch((e) => { why = e; }), GUEST ? ship.catch(() => {}) : late]);
  if (!S && !GUEST) { const c = await kept(); if (c && !S) { adopt(c); ship.then(() => { drawDock(); calmly(); }, () => {}); } }
  try { if (!S) await ship; drawDock(); render(); } catch (e) { why = e; }
  if (!S) { main.replaceChildren(h('div', { class: 'nope' }, why.message, h('button', { onclick: () => location.reload() }, 'Again'))); return; }
  if (GUEST) return; flush(); try { await navigator.serviceWorker?.register('/apps/savor/sw', { scope: '/apps/savor', updateViaCache: 'none' }); } catch {}
})();
