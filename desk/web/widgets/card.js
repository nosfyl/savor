/* shared by Savor's cards */
'use strict';
/* a Vantage from before cards leaves links to the page: ask it to open them */
addEventListener('click', e => { const a = window.frameElement && frameElement.matches('.wfr:not(.wcard)') && e.target.closest('a[href]'); if (!a) return; e.preventDefault(); parent.postMessage({ vantage: 'open', path: a.pathname + a.search + a.hash }, location.origin); });
const l = document.getElementById('l');
const row = (cls, a, b, to) => { const e = document.createElement('a'), s = document.createElement('span'), c = document.createElement('b'); e.className = 'e ' + cls; e.href = '/apps/savor#/' + to; s.textContent = a; c.textContent = b; e.append(s, c); return e; };
const none = (t, to) => l.replaceChildren(row('dim', t, '', to));
const get = async (p) => { const r = await fetch('/apps/savor/api/' + p); if (!r.ok) throw Error(); return r.json(); };
const every = (s, f) => { const run = () => { if (!document.hidden) f().catch(() => none('No answer', '')); }; run(); setInterval(run, s * 1000); document.addEventListener('visibilitychange', run); };
