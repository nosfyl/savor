// what Savor knows about cooking: amounts, units, scaling, timers in a sentence, aisles, swaps, and reading
// a recipe off a web page or out of pasted text. no page or ship in here, so node can test it

// ---------------------------------------------------------------- amounts
const VULGAR = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5, '⅘': 4 / 5, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const V = Object.keys(VULGAR).join('');
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5, dozen: 12 };
const NUM = `(?:\\d+\\s*[${V}]|\\d+\\s+\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d*[.,]\\d+|\\d+|[${V}])`;
const RANGE = new RegExp(`^(${NUM})(?:\\s*(?:-|–|—|to|or)\\s*(${NUM}))?`, 'i');
export function num(s) {
  s = String(s).trim().replace(/⁄/g, '/');
  let m;
  if ((m = s.match(new RegExp(`^(\\d+)?\\s*([${V}])$`)))) return (+m[1] || 0) + VULGAR[m[2]];
  if ((m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) return +m[3] ? +m[1] + m[2] / m[3] : NaN;
  if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) return +m[2] ? m[1] / m[2] : NaN;
  if (/^\d{1,3}(,\d{3})+$/.test(s)) return +s.replace(/,/g, '');
  return /^(\d*[.,])?\d+$/.test(s) ? +s.replace(',', '.') : NaN;
}

// f: millilitres or grams in one
const U = {
  tsp: ['vol', 4.929, 'teaspoon teaspoons tsps tsp. t'], tbsp: ['vol', 14.787, 'tablespoon tablespoons tbsps tbsp. tbs tb T'], cup: ['vol', 236.59, 'cups c c.'],
  'fl oz': ['vol', 29.574, 'floz fluid-ounce fluid-ounces'], pint: ['vol', 473.18, 'pints pt'], quart: ['vol', 946.35, 'quarts qt qts'], gallon: ['vol', 3785.4, 'gallons gal'],
  ml: ['vol', 1, 'milliliter milliliters millilitre millilitres mls'], cl: ['vol', 10, ''], dl: ['vol', 100, 'deciliter decilitre'], l: ['vol', 1000, 'liter liters litre litres'],
  g: ['mass', 1, 'gram grams gr gm gms g.'], kg: ['mass', 1000, 'kilogram kilograms kilo kilos kgs'], oz: ['mass', 28.35, 'ounce ounces oz.'], lb: ['mass', 453.59, 'pound pounds lbs lb. lbs.'], mg: ['mass', 0.001, ''],
};
for (const w of 'pinch dash handful clove can tin jar package bunch sprig stalk stick slice head ear knob sheet bag box bottle leaf fillet strip drop scoop cube piece packet rib'.split(' ')) U[w] = ['count', 1, w === 'leaf' ? 'leaves' : w === 'package' ? 'packages pkg pkgs pack packs' : /(ch|sh|x)$/.test(w) ? w + 'es' : w + 's'];
export const UNIT = {}; const ALIAS = new Map();
for (const [k, [kind, f, al]] of Object.entries(U)) { UNIT[k] = { kind, f }; ALIAS.set(k, k); for (const a of al.split(' ')) if (a) ALIAS.set(a, k); }
const unitOf = (w) => ALIAS.get(w) || ALIAS.get(w.toLowerCase());
const plural = (u, q) => (UNIT[u]?.kind === 'count' || u === 'cup' || u === 'pint' || u === 'quart' || u === 'gallon') && q > 1 ? (u === 'leaf' ? 'leaves' : /(ch|sh|x)$/.test(u) ? u + 'es' : u + 's') : u;

// "2 1/2 cups (300 g) bread flour, sifted" -> { q, q2, u, n, prep, alt }
export function parseLine(raw) {
  let s = String(raw).replace(/\s+/g, ' ').replace(/^[-•*▢☐·]\s*/, '').trim();
  const out = { q: null, q2: null, u: '', n: '', prep: '', raw: s };
  if (!s) return out;
  const head = s.match(/^(.*):$/); if (head) return { ...out, head: head[1].trim() };
  if (/^#+\s/.test(s)) return { ...out, head: s.replace(/^#+\s*/, '') };
  let m = s.match(/^(about|approximately|approx\.?|around|scant|heaping|heaped|generous)\s+(?=[\d½⅓⅔¼¾⅛a])/i); if (m) s = s.slice(m[0].length);
  if ((m = s.match(RANGE))) {
    const a = num(m[1]), b = m[2] ? num(m[2]) : null;
    if (!isNaN(a)) { out.q = a; if (b > a) out.q2 = b; s = s.slice(m[0].length).trim(); }
  } else if ((m = s.match(/^(a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|half|dozen)\b(?:\s+(?:a|an|dozen)\b)?\s+/i))) {
    const w = m[1].toLowerCase(); out.q = WORDS[w] * (/dozen\s*$/i.test(m[0]) && w !== 'dozen' ? 12 : 1); s = s.slice(m[0].length);
  }
  if (out.q != null) {
    s = s.replace(/^x\s+/i, '');
    // "1 (14 oz) can tomatoes": the size stays with the name
    let size = ''; if ((m = s.match(/^(\([^)]*\)|\d+(?:\.\d+)?[- ]?(?:oz|ounce|g|ml|lb|inch)\.?)\s+(?=\S)/i)) && unitOf((s.slice(m[0].length).match(/^\S+/) || [''])[0])) { size = m[1].replace(/[()]/g, ''); s = s.slice(m[0].length); }
    if ((m = s.match(/^(?:fl\.? ?oz\.?|fluid ounces?)\b\.?\s*/i))) { out.u = 'fl oz'; s = s.slice(m[0].length); }
    else if ((m = s.match(/^([A-Za-z]+\.?)(?=\s|$|\(|,|\/)/)) && unitOf(m[1]) && !(s.length === m[0].length && UNIT[unitOf(m[1])].kind === 'count')) { out.u = unitOf(m[1]); s = s.slice(m[0].length).trim(); }
    // the same again in the other system: "(300 g)", "/ 300g"
    if (out.u && (m = s.match(new RegExp(`^[(/]\\s*(?:about\\s+)?(${NUM})\\s*([A-Za-z]+)\\.?\\s*\\)?\\s*`))) && unitOf(m[2]) && UNIT[unitOf(m[2])].kind !== 'count') { out.alt = { q: num(m[1]), u: unitOf(m[2]) }; s = s.slice(m[0].length); }
    s = s.replace(/^(?:heaping|heaped|scant|packed|level)\s+/i, '').replace(/^of\s+/i, '');
    if (size) out.size = size;
  }
  // after the first comma, or in brackets at the end, is what to do to it
  let depth = 0, cut = -1; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(') depth++; else if (c === ')') depth--; else if (c === ',' && !depth && i > 1) { cut = i; break; } }
  if (cut > 0) { out.prep = s.slice(cut + 1).trim(); s = s.slice(0, cut); }
  if ((m = s.match(/\s*\(([^)]*)\)\s*$/))) { out.prep = [m[1], out.prep].filter(Boolean).join(', '); s = s.slice(0, m.index); }
  if ((m = s.match(/\s+(to taste|for (?:serving|garnish|dusting|greasing|the pan|frying).*|as needed|divided|plus more.*)$/i))) { out.prep = [m[1], out.prep].filter(Boolean).join(', '); s = s.slice(0, m.index); }
  out.n = s.trim();
  return out;
}

const FR = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];
export function frac(x) {
  if (x == null || !isFinite(x)) return '';
  if (x >= 20) return String(Math.round(x));
  let w = Math.floor(x + 1e-9), r = x - w, best = FR[0];
  for (const f of FR) if (Math.abs(f[0] - r) < Math.abs(best[0] - r)) best = f;
  if (best[0] === 1) return String(w + 1);
  if (!w && !best[1]) return x > 0 ? String(+x.toPrecision(1)) : '0';
  return (w || '') + best[1];
}
const dec = (x) => (x >= 100 ? String(Math.round(x / 5) * 5) : x >= 10 ? String(Math.round(x)) : String(+x.toFixed(x < 1 ? 2 : 1)));
const METRIC = new Set(['g', 'kg', 'mg', 'ml', 'cl', 'dl', 'l']);
export const showQ = (q, u) => (METRIC.has(u) ? dec(q) : frac(q));

// grams in a millilitre, for what gets weighed. anything not here stays a volume
const DENSE = [[/bread flour|strong flour/, .54], [/almond (flour|meal)|ground almond/, .41], [/coconut flour/, .47], [/corn ?starch|corn ?flour|potato starch/, .54], [/corn ?meal|polenta|semolina/, .66], [/flour/, .53], [/powdered sugar|icing sugar|confectioner/, .5], [/brown sugar/, .9], [/sugar/, .845], [/cocoa/, .42], [/rolled oats|\boats\b/, .38], [/butter|margarine|shortening|lard/, .96], [/peanut butter|almond butter|tahini/, 1.08], [/honey|syrup|molasses|treacle/, 1.4], [/chocolate chip|chocolate/, .72], [/parmesan|pecorino/, .42], [/cheddar|mozzarella|gruy|shredded cheese|grated cheese/, .47], [/cream cheese|ricotta|mascarpone/, .98], [/yogh?urt|sour cream|cr[eè]me fra/, 1.03], [/\brice\b/, .8], [/quinoa|couscous|lentil|bulgur/, .75], [/panko/, .21], [/bread ?crumb/, .45], [/walnut|pecan/, .45], [/almond|cashew|hazelnut|peanut|\bnuts\b/, .58], [/raisin|currant|sultana|cranberr/, .6], [/desiccated|shredded coconut/, .36], [/salt/, 1.2], [/baking powder/, .9], [/baking soda/, 1.1]];
const density = (n) => { const s = n.toLowerCase(); if (/oil|milk|\bcream\b(?! cheese)|water|juice|vinegar|sauce|stock|broth|wine|extract/.test(s) && !/sour cream/.test(s)) return 0; for (const [re, d] of DENSE) if (re.test(s)) return d; return 0; };
const best = (kind, x, sys) => { // the unit a cook would reach for
  const opts = kind === 'mass' ? (sys === 'us' ? [['oz', 0], ['lb', 453]] : [['g', 0], ['kg', 1000]]) : sys === 'us' ? [['tsp', 0], ['tbsp', 14], ['cup', 58], ['quart', 1890]] : [['ml', 0], ['l', 1000]];
  let u = opts[0][0]; for (const [k, min] of opts) if (x >= min) u = k;
  return { u, q: x / UNIT[u].f };
};
// one ingredient, scaled and in the units asked for: 'as' written, 'metric' or 'us'
export function amount(i, k = 1, sys = 'as') {
  if (i.q == null) return { q: null, u: '' };
  let q = i.q * k, q2 = i.q2 ? i.q2 * k : null, u = i.u;
  const kind = UNIT[u]?.kind;
  if (!u || kind === 'count') return { q, q2, u };
  const base = q * UNIT[u].f, ratio = q2 ? q2 / q : 1, out = (o) => ({ q: o.q, q2: q2 ? o.q * ratio : null, u: o.u });
  if (sys === 'metric') {
    if (i.alt && METRIC.has(i.alt.u)) return out(best(UNIT[i.alt.u].kind, i.alt.q * k * UNIT[i.alt.u].f, 'metric'));
    if (METRIC.has(u)) return out(best(kind, base, 'metric'));
    if (kind === 'mass') return out(best('mass', base, 'metric'));
    const d = density(i.n); if (d && base >= 28) return out(best('mass', base * d, 'metric'));
    return base < 74 ? out(base < 14 ? { u: 'tsp', q: base / U.tsp[1] } : { u: 'tbsp', q: base / U.tbsp[1] }) : out(best('vol', base, 'metric')); // spoons are spoons everywhere
  }
  if (sys === 'us') {
    if (i.alt && !METRIC.has(i.alt.u)) return out(best(UNIT[i.alt.u].kind, i.alt.q * k * UNIT[i.alt.u].f, 'us'));
    if (kind === 'mass') { const d = METRIC.has(u) ? density(i.n) : 0; return out(d ? best('vol', base / d, 'us') : best('mass', base, 'us')); }
    return out(best('vol', base, 'us'));
  }
  // as written, but 6 tsp is 2 tbsp once it's been scaled
  if (k === 1) return { q, q2, u };
  if (METRIC.has(u)) return out(best(kind, base, 'metric'));
  return kind === 'mass' ? out(best('mass', base, 'us')) : u === 'fl oz' ? { q, q2, u } : out(best('vol', base, 'us'));
}
export const showAmt = (a) => (a.q == null ? '' : `${showQ(a.q, a.u)}${a.q2 ? '–' + showQ(a.q2, a.u) : ''}${a.u ? ' ' + plural(a.u, a.q2 || a.q) : ''}`);
// everything one amount could be called, for the card behind an ingredient
export function also(i, k = 1) {
  const u = UNIT[i.u]; if (i.q == null || !u || u.kind === 'count') return [];
  const d = density(i.n), base = i.q * k * u.f, out = [], ml = u.kind === 'vol' ? base : d ? base / d : null, g = u.kind === 'mass' ? base : d ? base * d : null;
  if (g) out.push(`${dec(g)} g`, `${+(g / 28.35).toFixed(1)} oz`);
  if (ml) out.push(...(ml < 45 ? [`${frac(ml / 4.929)} tsp`] : []), ...(ml < 240 ? [`${frac(ml / 14.787)} tbsp`] : []), ...(ml > 40 ? [`${frac(ml / 236.59)} cup`] : []), `${dec(ml)} ml`);
  return out;
}

// ---------------------------------------------------------------- names
const FLUFF = /\b(fresh(ly)?|large|medium|small|extra|big|ripe|raw|whole|dried|ground|chopped|diced|minced|sliced|grated|shredded|crushed|peeled|unsalted|salted|kosher|sea|fine|finely|coarse(ly)?|roughly|softened|melted|cold|warm|hot|cooked|uncooked|boneless|skinless|virgin|light|dark|low[- ]sodium|organic|good|quality|plain|all[- ]purpose|toasted|frozen|canned|packed|about|optional|flat[- ]leaf|baby|thick|thin|cut|lean|full[- ]fat|unsweetened|granulated|freshly)\b/g;
const KEEP = [[/scallion|green onion|spring onion/, 'scallion'], [/cilantro|fresh coriander/, 'cilantro'], [/garbanzo|chickpea/, 'chickpea'], [/bell pepper|capsicum/, 'bell pepper'], [/black pepper|white pepper|^pepper$/, 'pepper'], [/garlic clove|clove.*garlic|^garlic$/, 'garlic'], [/eggplant|aubergine/, 'eggplant'], [/zucchini|courgette/, 'zucchini'], [/egg yolk|egg white|^eggs?$/, 'egg'], [/confectioner|powdered sugar|icing sugar/, 'powdered sugar'], [/brown sugar/, 'brown sugar'], [/bread flour/, 'bread flour'], [/ground (beef|pork|turkey|chicken|lamb)/, null]];
const single = (w) => (/(ss|us|is)$/.test(w) || w.length < 4 ? w : /ies$/.test(w) ? w.slice(0, -3) + 'y' : /(oes|shes|ches|xes)$/.test(w) ? w.slice(0, -2) : /leaves$/.test(w) ? 'leaf' : /s$/.test(w) ? w.slice(0, -1) : w);
export function key(n) {
  const s = String(n).toLowerCase().replace(/\([^)]*\)/g, ' ');
  for (const [re, k] of KEEP) { const m = s.trim().match(re); if (m) return k || m[0]; }
  const t = s.replace(FLUFF, ' ').replace(/\bor\b.*$/, '').replace(/[^a-zà-ÿ' -]/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').replace(/\s-|-\s/g, ' ').split(/\s+/).filter(Boolean);
  if (!t.length) return s.trim();
  t[t.length - 1] = single(t[t.length - 1]);
  return t.join(' ');
}
// is this pantry thing what the recipe means? "flour" does for "bread flour" only if they end the same way
export const same = (a, b) => a === b || (a.length > 2 && b.endsWith(' ' + a)) || (b.length > 2 && a.endsWith(' ' + b));

const AISLES = [
  ['Frozen', /\bfrozen\b|ice cream|puff pastry/], ['Spices', /cinnamon|cumin|paprika|turmeric|oregano|\bthyme\b(?!.*fresh)|nutmeg|cayenne|chil[il]i? (powder|flake)|(garlic|onion|curry|five.spice|mustard) powder|bay lea|coriander (seed|powder)|ground (ginger|coriander|clove|allspice)|cardamom|peppercorn|black pepper|^pepper$|\bsalt\b|seasoning|garam|saffron|sumac|za.?atar|pepper flake|vanilla|star anise/],
  ['Pantry', /\boil\b|vinegar|soy sauce|fish sauce|hot sauce|worcestershire|stock|broth|bouillon|canned|\bcans?\b|tomato (paste|puree|sauce)|passata|crushed tomato|coconut milk|beans?\b(?!.*green)|lentil|chickpea|pasta|spaghetti|penne|rigatoni|noodle|\brice\b|quinoa|couscous|tahini|peanut butter|\bjam\b|honey|maple|mustard|ketchup|mayo|olive|caper|anchov|\bnuts?\b|almond|walnut|pecan|cashew|sesame|raisin|gochujang|miso|sriracha|curry paste|cracker|salsa/],
  ['Baking', /flour|sugar|baking|yeast|cocoa|chocolate|corn ?starch|corn ?meal|\boats?\b|molasses|sprinkle|gelatin|extract|bread ?crumb|panko/],
  ['Dairy', /milk|cream|butter|cheese|yogh?urt|parmesan|mozzarella|cheddar|feta|ricotta|mascarpone|gruy|pecorino|\beggs?\b|cr[eè]me|halloumi|paneer|ghee/],
  ['Meat & fish', /chicken|beef|pork|lamb|turkey|bacon|sausage|\bham\b|prosciutto|pancetta|chorizo|steak|mince|\bfish\b|salmon|tuna|cod\b|shrimp|prawn|mussel|clam|crab|scallop|duck|brisket|tofu|tempeh/],
  ['Bakery', /bread\b|baguette|\bbuns?\b|\brolls?\b|tortilla|pita|naan|bagel|sourdough|brioche/],
  ['Produce', /onion|garlic|shallot|scallion|leek|tomato|potato|carrot|celery|pepper|lettuce|spinach|kale|arugula|rocket|cabbage|broccoli|cauliflower|zucchini|courgette|eggplant|aubergine|cucumber|mushroom|squash|pumpkin|\bcorn\b|\bpeas?\b|green bean|asparagus|beet|radish|fennel|ginger|lemon|lime|orange|apple|banana|berr|grape|mango|pineapple|peach|pear|plum|cherry|avocado|herb|basil|parsley|cilantro|coriander|mint|dill|chive|rosemary|sage|thyme|chil[il]|jalape|salad|sprout|bok choy|lemongrass|zest/],
  ['Drinks', /\bwine\b|beer|\bjuice\b|coffee|\btea\b|soda|sparkling|vodka|\brum\b|whisk|brandy|\bgin\b/],
];
export const AISLE_ORDER = ['Produce', 'Bakery', 'Meat & fish', 'Dairy', 'Pantry', 'Baking', 'Spices', 'Frozen', 'Drinks', 'Other'];
export function aisle(n, u) {
  if (/^(can|tin|jar)$/.test(u)) return 'Pantry';
  const s = n.toLowerCase();
  if (/(lemon|lime|orange) juice/.test(s)) return 'Produce'; if (/butternut|nutmeg squash/.test(s)) return 'Produce'; if (/peanut butter|almond butter|coconut (milk|cream)/.test(s)) return 'Pantry'; if (/green beans?/.test(s)) return 'Produce'; if (/fresh (thyme|oregano|ginger|coriander)/.test(s)) return 'Produce';
  if (/bell pepper|chil[il]i? pepper|sweet pepper|red pepper(?! flake)/.test(s)) return 'Produce'; if (/(chicken|beef|vegetable|fish) (stock|broth|bouillon)/.test(s)) return 'Pantry'; if (/bread flour|buttermilk powder/.test(s)) return 'Baking'; if (/^water$|\bice\b(?! cream)/.test(s)) return 'Other';
  for (const [a, re] of AISLES) if (re.test(s)) return a;
  return 'Other';
}

// add [{q,u,n,...}] together: the same thing in units that can be added is one line
export function merge(items) {
  const out = [];
  for (const it of items) {
    const k = key(it.n), kind = UNIT[it.u]?.kind || 'none';
    const to = it.done ? null : out.find((o) => !o.done && key(o.n) === k && (o.q == null || it.q == null || (UNIT[o.u]?.kind || 'none') === kind && (kind === 'vol' || kind === 'mass' || o.u === it.u)));
    if (!to) { out.push({ ...it, from: [...(it.from || [])] }); continue; }
    to.from = [...new Map([...to.from, ...(it.from || [])].map((f) => [f.r, f])).values()];
    if (it.q == null) continue;
    if (to.q == null) { to.q = it.q; to.u = it.u; continue; }
    if (kind === 'vol' || kind === 'mass') { const x = to.q * UNIT[to.u].f + it.q * UNIT[it.u].f, b = best(kind, x, METRIC.has(to.u) ? 'metric' : 'us'); to.q = b.q; to.u = b.u; } else to.q += it.q;
  }
  return out;
}

// ---------------------------------------------------------------- steps
const DUR = new RegExp(`(${NUM})(?:\\s*(?:-|–|—|to|or)\\s*(${NUM}))?[\\s-]*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\\b(?:\\s*(?:and\\s+)?(\\d+)\\s*(?:minutes?|mins?)\\b)?`, 'gi');
const per = (u) => (/^s/i.test(u) ? 1 : /^m/i.test(u) ? 60 : 3600);
// every length of time in a step: [{ at, len, secs, max }]. a range rings at its near end
export function times(text) {
  const out = []; let m; DUR.lastIndex = 0;
  while ((m = DUR.exec(text))) {
    const secs = num(m[1]) * per(m[3]) + (m[4] ? m[4] * 60 : 0), max = m[2] ? num(m[2]) * per(m[3]) : 0;
    if (secs >= 5 && secs <= 72 * 3600) out.push({ at: m.index, len: m[0].length, text: m[0], secs: Math.round(secs), max: max > secs ? Math.round(max) : 0 });
  }
  return out;
}
export const temps = (t, sys) => (sys === 'as' ? t : t.replace(/(\d{2,3})\s*(?:°\s*|º\s*|degrees\s+)(F|C)(?:ahrenheit|elsius)?\b(\s*[(/]\s*\d{2,3}\s*(?:°|º)?\s*[FC]\s*\)?)?/g, (all, d, u, other) => {
  const to = sys === 'metric' ? 'C' : 'F'; if (u === to) return `${d}°${u}`;
  const o = other && other.match(/\d+/); if (o) return `${o[0]}°${to}`;
  return `${to === 'C' ? Math.round((d - 32) / 1.8 / 5) * 5 : Math.round((d * 1.8 + 32) / 5) * 5}°${to}`;
}));
export const clock = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
export const mins = (m) => (!m ? '' : m < 60 ? `${Math.round(m)}m` : `${Math.floor(m / 60)}h${Math.round(m % 60) ? ' ' + Math.round(m % 60) + 'm' : ''}`);
// "1h 20", "80", "90 min", "1:30" -> minutes
export function toMins(s) {
  s = String(s ?? '').trim().toLowerCase(); let m;
  if (!s) return 0; if ((m = s.match(/^(\d+):(\d\d)$/))) return m[1] * 60 + +m[2]; if (/^\d+(\.\d+)?$/.test(s)) return +s;
  let t = 0; if ((m = s.match(/([\d.]+)\s*h/))) t += m[1] * 60; if ((m = s.match(/([\d.]+)\s*m/)) || (m = s.match(/h\D*(\d+)\s*$/))) t += +m[1]; return Math.round(t);
}
// a timer typed in: "12m pasta", "1:30 rice", "45s", "8 eggs" -> { secs, label }
export function typedTimer(s) {
  s = s.trim(); let m;
  if ((m = s.match(/^(\d+):(\d\d)(?::(\d\d))?\b\s*(.*)$/))) return { secs: m[3] ? m[1] * 3600 + m[2] * 60 + +m[3] : m[1] * 60 + +m[2], label: m[4] };
  let secs = 0, r = s; while ((m = r.match(/^([\d.]+)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?![a-z])\s*/i))) { secs += m[1] * per(m[2]); r = r.slice(m[0].length); }
  if (!secs && (m = s.match(/^(\d+)\b\s*(.*)$/))) { secs = m[1] * 60; r = m[2]; }
  return secs > 0 && secs <= 72 * 3600 ? { secs: Math.round(secs), label: r.trim() } : null;
}
// where a step names an ingredient: [{ at, len, i }], longest names first so "coconut milk" beats "milk"
export function mentions(text, ings) {
  const low = text.toLowerCase(), hits = [], free = (a, b) => hits.every((h) => b <= h.at || a >= h.at + h.len), cand = [];
  ings.forEach((g, i) => {
    if (!g.n || g.head) return;
    const k = key(g.n), w = k.split(' '); cand.push([k, i, 0]);
    for (let j = 1; j < w.length; j++) cand.push([w.slice(j).join(' '), i, 1]);
    if (w.length > 1 && w[0].length > 3 && !/^(sour|heavy|sweet|bread|baking|brown|white|black|green|red|olive|soy|fish|coconut)$/.test(w[0])) cand.push([w[0], i, 2]);
  });
  const uses = {}; for (const [w, i] of cand) (uses[w] ||= new Set()).add(i);
  cand.sort((a, b) => a[2] - b[2] || b[0].length - a[0].length);
  for (const [w, i, how] of cand) {
    if (w.length < 3 || (how && uses[w].size > 1)) continue;
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/y$/, '(?:y|ie)'), re = new RegExp(`(?<![a-z])${esc}(?:e?s)?(?![a-z])`, 'g'); let m;
    while ((m = re.exec(low))) if (free(m.index, m.index + m[0].length)) hits.push({ at: m.index, len: m[0].length, i });
  }
  return hits.sort((a, b) => a.at - b.at);
}

// ---------------------------------------------------------------- pans and swaps
const round = (d) => Math.PI * d * d / 4;
export const PANS = [['6″ round', round(6)], ['8″ round', round(8)], ['9″ round', round(9)], ['10″ round', round(10)], ['12″ round', round(12)], ['8″ square', 64], ['9″ square', 81], ['9×13″', 117], ['11×7″', 77], ['13×18″ sheet', 234], ['8×4″ loaf', 32], ['9×5″ loaf', 45], ['10″ bundt', 78]];
export const SWAPS = [
  [/buttermilk/, ['1 cup = 1 cup milk + 1 tbsp lemon juice, stand 5 min', 'or ¾ cup yogurt + ¼ cup milk']], [/self[- ]rising flour/, ['1 cup = 1 cup flour + 1½ tsp baking powder + ¼ tsp salt']], [/bread flour/, ['all-purpose flour, same weight', 'a touch less water']], [/cake flour/, ['1 cup = 1 cup flour − 2 tbsp, + 2 tbsp cornstarch']],
  [/\begg\b|\beggs\b/, ['1 egg = 1 tbsp ground flax + 3 tbsp water', 'or ¼ cup applesauce (baking)', 'or 3 tbsp aquafaba']], [/peanut butter/, ['almond butter', 'tahini']], [/butter/, ['olive oil, ¾ of the amount', 'coconut oil, same amount']], [/heavy cream|whipping cream|double cream/, ['1 cup = ¾ cup milk + ¼ cup butter (not for whipping)', 'coconut cream']], [/sour cream|cr[eè]me fra/, ['plain yogurt, same amount']], [/coconut milk/, ['cream + a pinch of sugar']], [/yogh?urt/, ['sour cream, same amount']],
  [/\bmilk\b/, ['oat or soy milk, same amount', '½ evaporated milk + ½ water']], [/baking powder/, ['1 tsp = ¼ tsp baking soda + ½ tsp cream of tartar']], [/baking soda/, ['1 tsp = 3 tsp baking powder, less salt']], [/brown sugar/, ['1 cup = 1 cup sugar + 1 tbsp molasses']], [/powdered sugar|icing sugar/, ['1 cup = 1 cup sugar + 1 tbsp cornstarch, blended']], [/honey|maple syrup/, ['each other, same amount', '1¼ cup sugar + ¼ cup water']], [/corn ?starch|corn ?flour/, ['1 tbsp = 2 tbsp flour', 'or 1 tbsp potato starch']],
  [/lemon juice/, ['lime juice, same amount', '½ as much white vinegar']], [/lime juice/, ['lemon juice, same amount']], [/red wine vinegar|sherry vinegar|rice vinegar/, ['white wine vinegar', 'cider vinegar + a pinch of sugar']], [/red wine/, ['beef stock + 1 tbsp red wine vinegar per cup']], [/white wine/, ['chicken stock + 1 tbsp lemon per cup']], [/soy sauce/, ['tamari', 'coconut aminos', '1 tbsp = ¾ tsp salt + water']], [/fish sauce/, ['soy sauce + a squeeze of lime', 'anchovy, mashed']], [/worcestershire/, ['soy sauce + a drop of vinegar and sugar']],
  [/shallot/, ['red onion, ⅔ of the amount']], [/scallion|green onion|spring onion/, ['chives', 'the green of a leek']], [/leek/, ['mild onion']], [/onion powder/, ['1 tbsp = 1 medium onion']], [/garlic powder/, ['⅛ tsp = 1 clove']], [/garlic/, ['1 clove = ⅛ tsp garlic powder']], [/ground ginger/, ['¼ tsp = 1 tsp fresh']], [/ginger/, ['1 tbsp fresh = ¼ tsp ground']], [/basil|oregano|thyme|rosemary|parsley|dill|sage|mint|cilantro/, ['1 tbsp fresh = 1 tsp dried']], [/parmesan|pecorino/, ['each other, less salt with pecorino', 'grana padano']], [/mascarpone/, ['cream cheese + a little cream']], [/ricotta/, ['cottage cheese, blended']], [/pancetta|guanciale/, ['bacon, blanched 1 min']], [/panko|bread ?crumb/, ['crushed crackers', 'rolled oats, blitzed']], [/tahini/, ['peanut or cashew butter']], [/vanilla extract/, ['vanilla paste, same amount', '½ vanilla bean = 1 tsp']], [/kosher salt/, ['1 tsp = ½ tsp table salt']], [/yeast/, ['1 tsp instant = 1¼ tsp active dry', '= 10 g fresh per 3 g']],
];
export const swaps = (n) => (SWAPS.find(([re]) => re.test(n.toLowerCase())) || [0, []])[1];

// ---------------------------------------------------------------- reading recipes
const iso = (d) => { const m = String(d || '').match(/^P(?:(\d+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?(?:[\d.]+S)?)?$/i); return m ? Math.round((m[1] || 0) * 1440 + (m[2] || 0) * 60 + +(m[3] || 0)) : 0; };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', eacute: 'é', egrave: 'è', ntilde: 'ñ', uuml: 'ü', frasl: '/' };
const chr = (n) => { try { return String.fromCodePoint(n); } catch { return ''; } };
// pages put text in all sorts of wrappers: {name}, {'@value'}, a list of those. never let one become '[object Object]'
const word = (x, d = 0) => { if (x == null || typeof x === 'boolean' || d > 5) return ''; if (typeof x !== 'object') return String(x); for (const v of Array.isArray(x) ? x : [x['@value'], x.name, x.text, x.value]) { const w = word(v, d + 1); if (w) return w; } return ''; };
export const plain = (s) => { let t = word(s).replace(/<br\s*\/?>|<\/p>|<\/li>/gi, '\n').replace(/<[^>]*>/g, ''); for (let i = 0; i < 2; i++) t = t.replace(/&#(\d+);/g, (_, d) => chr(+d)).replace(/&#x([0-9a-f]+);/gi, (_, d) => chr(parseInt(d, 16))).replace(/&([a-z0-9]+);/gi, (a, n) => ENT[n] ?? ENT[n.toLowerCase()] ?? a); return t.replace(/[ \t\u00a0]+/g, ' ').trim(); };
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const isRecipe = (o) => o && typeof o === 'object' && list(o['@type']).some((t) => /(^|\/)Recipe$/.test(t));
function find(o, depth = 0) { if (!o || typeof o !== 'object' || depth > 8) return null; if (isRecipe(o)) return o; for (const v of Array.isArray(o) ? o : Object.values(o)) { const r = find(v, depth + 1); if (r) return r; } return null; }
// {'@id': …} stands for something described elsewhere on the page
function lookup(docs, id) { let hit = null; const walk = (o, d) => { if (hit || !o || typeof o !== 'object' || d > 8) return; if (o['@id'] === id && Object.keys(o).length > 1) { hit = o; return; } for (const v of Object.values(o)) walk(v, d + 1); }; walk(docs, 0); return hit; }
const pic = (x) => { const i = list(x)[0]; return typeof i === 'string' ? i : i?.url || i?.contentUrl ? pic(i.url || i.contentUrl) : ''; };
function steps(x) {
  if (typeof x === 'string') return plain(x).split(/\n+/).map((s) => s.trim()).filter(Boolean);
  return list(x).flatMap((s) => (typeof s === 'string' ? steps(s) : /HowToSection/.test(s['@type']) ? [...(s.name ? ['# ' + plain(s.name)] : []), ...steps(s.itemListElement)] : [plain(s.text || s.name || '').replace(/\n+/g, ' ')])).filter(Boolean);
}
export function parsePage(html, url = '') {
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi, docs = []; let m, r = null;
  while ((m = re.exec(html))) { const t = m[1].trim().replace(/^<!\[CDATA\[|\]\]>$/g, ''); for (const tryit of [t, t.replace(/[\u0000-\u001f]+/g, ' '), t.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')]) { try { const j = JSON.parse(tryit); docs.push(j); r ||= find(j); break; } catch {} } }
  if (!r) return null;
  const real = (x) => { const o = list(x).flat()[0]; return o && typeof o === 'object' && o['@id'] && !o.name && !o.url ? lookup(docs, o['@id']) || o : o; };
  const y = list(r.recipeYield).map((v) => (v && typeof v === 'object' ? [word(v), word(v.unitText)].filter(Boolean).join(' ') : String(v))).find((s) => /\d/.test(s)) || '', serves = +(y.match(/\d+/) || [0])[0];
  let host = ''; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
  return {
    name: plain(r.name), serves: serves || 4, yield: /[a-z]/i.test(y) && !/serv|people|portion/i.test(y) ? plain(y) : '', prep: iso(r.prepTime), cook: iso(r.cookTime) || Math.max(0, iso(r.totalTime) - iso(r.prepTime)),
    ings: list(r.recipeIngredient || r.ingredients).map((s) => plain(s).replace(/\s+/g, ' ')).filter(Boolean).join('\n'), steps: steps(r.recipeInstructions).join('\n\n'),
    tags: [...new Set([...list(r.recipeCategory), ...list(r.recipeCuisine)].flatMap((s) => plain(s).split(',')).map((s) => s.trim().toLowerCase()).filter((s) => s && s.length < 20))].slice(0, 5), src: url, by: (plain(real(r.author)) || host).slice(0, 80), img: pic(real(r.image)),
  };
}
// a recipe someone pasted: a name, what goes in, then what to do
export function parseText(text) {
  const L = String(text).replace(/\r/g, '').split('\n').map((s) => s.trim()), out = { name: '', serves: 4, prep: 0, cook: 0, ings: [], steps: [], tags: [], notes: [] };
  const isIng = (s) => { const p = parseLine(s); return /^[-•*▢☐]/.test(s) || (p.q != null && s.length < 90 && (p.u || s.length < 45) && !/^\d+[.)]\s/.test(s)); };
  let mode = '', blank = true;
  for (const s of L) {
    if (!s) { blank = true; continue; }
    let m;
    if (/^#*\s*(ingredients?|you('ll)? need|what you need)\b.{0,12}:?$/i.test(s)) mode = 'i';
    else if (/^#*\s*(instructions?|directions?|method|steps|preparation|how to make it)\b\s*:?$/i.test(s)) mode = 's';
    else if (/^#*\s*(notes?|tips?)\s*:?$/i.test(s)) mode = 'n';
    else if (s.length < 60 && (m = s.match(/^(serves|servings|makes|yields?)\s*:?\s*(\d+)/i))) out.serves = +m[2];
    else if (s.length < 60 && (m = s.match(/^prep(?:\s*time)?\s*:?\s*(.*\d.*)$/i))) out.prep = toMins(m[1]);
    else if (s.length < 60 && (m = s.match(/^cook(?:ing)?(?:\s*time)?\s*:?\s*(\d.*)$/i))) out.cook = toMins(m[1]);
    else if (s.length < 60 && /^total(\s*time)?\s*:/i.test(s)) { /* the other two say it */ }
    else if (!out.name && !mode && !isIng(s)) out.name = s.replace(/^#+\s*/, '');
    else if (mode === 'n') out.notes.push(s);
    else if (mode === 'i' || (!mode && isIng(s))) out.ings.push(s.replace(/^[-•*▢☐]\s*/, ''));
    else { if (!mode) mode = out.ings.length ? 's' : ''; const t = s.replace(/^(step\s*)?\d+\s*[.):]\s*/i, '').replace(/^[-•*]\s*/, ''); if (mode || out.ings.length) out.steps.push(t); else out.notes.push(s); }
    blank = false;
  }
  return { ...out, ings: out.ings.join('\n'), steps: out.steps.join('\n\n'), notes: out.notes.join('\n') };
}
export const asText = (r, k = 1, sys = 'as') => [r.name, `Serves ${Math.round((r.serves || 1) * k * 10) / 10}${r.prep ? `\nPrep: ${mins(r.prep)}` : ''}${r.cook ? `\nCook: ${mins(r.cook)}` : ''}`, 'Ingredients\n' + r.ings.split('\n').filter(Boolean).map((l) => { const i = parseLine(l); return i.head ? `# ${i.head}` : `- ${[showAmt(amount(i, k, sys)), i.size, i.n].filter(Boolean).join(' ')}${i.prep ? ', ' + i.prep : ''}`; }).join('\n'), 'Method\n' + r.steps.split(/\n+/).filter(Boolean).map((s, n) => (/^#/.test(s) ? s : `${n + 1}. ${temps(s, sys)}`)).join('\n'), r.notes && 'Notes\n' + r.notes, r.src].filter(Boolean).join('\n\n');
