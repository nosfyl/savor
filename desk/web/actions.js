// what can be done from Vantage's search: "timer 10m pasta", "add 2 lemons, milk"
import * as F from '/apps/savor/food';
const API = '/apps/savor/api/', uid = (p) => p + [...crypto.getRandomValues(new Uint8Array(9))].map((x) => x.toString(36).padStart(2, '0')).join('');
async function api(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch(API + path, { method, credentials: 'include', headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  if (!r.ok) throw Error(r.status === 403 ? 'log in first' : r.status === 409 ? 'too many timers' : 'not saved');
  return r;
}
const long = (s) => [[Math.floor(s / 3600), 'hour'], [Math.floor(s / 60) % 60, 'minute'], [s % 60, 'second']].filter(([n]) => n).map(([n, w]) => `${n} ${w}${n > 1 ? 's' : ''}`).join(' ');

async function timer(secs, label) {
  const id = uid('t');
  await api('timer/' + id, { at: Date.now() + secs * 1000, text: (label || 'Timer') + ' is done', b: { label, dur: secs, left: 0, r: null } });
  return { said: `${label || 'Timer'}: ${long(secs)}`, undo: () => api('timer/' + id, null, 'DELETE') };
}
// onto the list as it is now: more of something that's already there adds up
async function add(items) {
  const s = await (await api('state')).json(), had = new Map(s.items.filter((x) => x.kind === 'shop').map((x) => [x.id, x]));
  const was = [...had.values()].map(({ id, b }) => ({ id, q: b.q ?? null, u: b.u || '', n: b.n, from: b.from || [], done: !!b.done }));
  const ops = [], back = [], now = Date.now();
  for (const { id, ...it } of F.merge([...was, ...items])) {
    const old = had.get(id), k = id || uid('i'), at = Math.max(now, old ? old.at + 1 : 0);
    if (old && (old.b.q ?? null) === it.q && (old.b.u || '') === it.u) continue;
    ops.push({ id: k, kind: 'shop', at, b: { ...(old ? old.b : { c: now, by: s.ship }), ...it } }); back.push({ id: k, kind: 'shop', at: at + 1, b: old ? old.b : null });
  }
  const names = items.map((x) => x.n).join(', '); if (!ops.length) return names + ': already on the list';
  await api('ops', { ops });
  return { said: names + ' on the list', undo: () => api('ops', { ops: back.map((o) => ({ ...o, at: Math.max(o.at, Date.now()) })) }) };
}

export default (q) => {
  const low = q.toLowerCase(), m = q.match(/^(timer|add|buy)\s+(.+)$/i), hint = (w, title, sub) => (w.startsWith(low.trim()) ? [{ title, sub, fill: w + ' ' }] : []);
  if (!m) return [...hint('timer', 'timer 10m pasta', 'Start a timer'), ...hint('add', 'add 2 lemons, milk', 'Put on the shopping list')];
  if (/^timer$/i.test(m[1])) { const t = F.typedTimer(m[2]), label = t && t.label.slice(0, 80); return t ? [{ title: `Timer: ${long(t.secs)}`, sub: label, run: () => timer(t.secs, label) }] : []; }
  const items = m[2].replace(/\s+(to|on) (the |my )?(shopping )?list$/i, '').split(/[\n;]|,(?!\d)/).map((s) => s.trim()).filter(Boolean).slice(0, 40).map((s) => { const g = F.parseLine(s); return { q: g.q, u: g.u, n: (g.n || s).slice(0, 200), from: [], done: false }; });
  return items.length ? [{ title: 'Add ' + items.map((x) => [F.showAmt(x), x.n].filter(Boolean).join(' ')).join(', '), sub: 'Shopping list', run: () => add(items) }] : [];
};
