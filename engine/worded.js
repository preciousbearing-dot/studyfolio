/* A question told in words, "The cost of rice varies directly as its mass. 5 kg cost ₦4500": which quantity depends on which, and which number belongs
   to which. Then, for a formula he wrote (C = km), which letter must stand for which quantity. Nothing is guessed: a number that could belong to two
   quantities spoils its sentence, and a formula that does not behave as the law says gets no letters. No drawing, nothing is kept.
     worded(text) → { q: [quantity], law: { of, by: [{ q, pow, inv, part }] } or null, cases: [{ place of the quantity: number }], same } or null
     namesFor(w, f, said) → [{ letter: place of the quantity }], f = { l: letters, alone: letters that stand by themselves on a side, moves(s, x, by) }
     saidIn(line) → { letter: words }: "Let C be the cost", "n = number of men"          unitLetters(text) → cases: "after t hours ... 6 hours" */
const KIND = { money: 'cost price charge bill fare fee interest share amount money pay wage salary rent profit tax', mass: 'mass weight load', force: 'force weight load tension', length: 'distance length side radius diameter height width breadth depth stretch extension thickness', area: 'area', volume: 'volume capacity', time: 'time period', speed: 'speed velocity', data: 'data size' };
const UNIT = { money: [], mass: ['kg', 'g', 'tonne', 'gram', 'kilogram'], force: ['N', 'newton'], length: ['cm', 'mm', 'km', 'm', 'metre', 'kilometre', 'centimetre'], area: ['cm²', 'm²', 'km²', 'mm²', 'hectare'], volume: ['cm³', 'm³', 'litre', 'ml'], time: ['second', 'minute', 'hour', 'day', 'week', 'month', 'year', 's', 'h'], speed: ['km/h', 'm/s'], data: ['MB', 'GB', 'KB'], any: ['unit'] };
const ODD = { men: 'man', women: 'woman', people: 'person', children: 'child', radii: 'radius', masses: 'mass', radius: 'radius', gas: 'gas', thickness: 'thickness', mass: 'mass' };
const stem = w => { const s = /^[A-Z²³/]{1,3}$|^km\/h$|^m\/s$/.test(w) ? w : w.toLowerCase(); return ODD[s] || (/ies$/.test(s) ? s.slice(0, -3) + 'y' : /(?:ch|sh|x)es$/.test(s) ? s.slice(0, -2) : /[^s]s$/.test(s) && s.length > 3 ? s.slice(0, -1) : s); };
const unitKind = u => { for (const k in UNIT) if (UNIT[k].includes(u)) return k; return null; };
const SMALL = new Set('a an the of its their his her on in for it is are was were to and by at as with has have been takes take that which each every used needed they to from cover be any this these how many'.split(' '));
const tidy = t => String(t || '').slice(0, 2000).replace(/(\d)[  ,](?=\d{3}(?!\d))/g, '$1').replace(/[’]/g, "'").replace(/'s\b/g, '');

/* "the number of days a store of food lasts": what it is called first (head), every word of it, and what kind of thing it is */
function quantity(phrase) {
  let p = phrase.trim().replace(/^(?:(?:the|a|an|its|their|each|simple|average)\s+)+/i, ''); const num = /^number of\s+/i.exec(p); if (num) p = p.slice(num[0].length);
  const all = (p.match(/[A-Za-z]+/g) || []).filter(w => !SMALL.has(w.toLowerCase())).map(stem); if (!all.length) return null;
  const first = (p.split(/\b(?:of|from|a|an|the|on|in|it|to|for|at|that|which|needed|used|bought|lent|hung|they|who|has)\b/i)[0].match(/[A-Za-z]+/g) || []), end = first.findIndex((w, i) => i && (num ? /(?:ing|ed)$/ : /ed$/).test(w)), here = (first.length ? end > 0 ? first.slice(0, end) : first : all.slice(0, 1)).map(stem);
  let kinds = [], head = here[here.length - 1]; for (const w of [...here].reverse()) { const u = w.length > 1 && unitKind(w); kinds = u && u !== 'any' ? [u] : num ? [] : Object.keys(KIND).filter(k => KIND[k].split(' ').includes(w)); if (kinds.length) { head = w; break; } }
  if (num && !kinds.length) kinds = ['count']; return { head, words: all, kinds, count: !!num };
}
const POWER = [[/^(?:the )?square root of /i, .5], [/^(?:the )?cube root of /i, 1 / 3], [/^(?:the )?square of /i, 2], [/^(?:the )?cube of /i, 3]];
function law(s) {
  const part = /^(.*?)\b(?:is|are) partly (?:constant|an? (?:fixed|constant)[a-z -]*?|fixed)(?: and|,) partly (?:varies|vary)(?: directly)? (?:as|with) (.+)$/i.exec(s), plain = !part && /^(.*?)\b(?:varies|vary|(?:is|are)(?= (?:directly |inversely |jointly )?proportional))\s+(.+)$/i.exec(s); if (!part && !plain) return null;
  if (!part && /\bpartly\b/i.test(s)) return null; const of = quantity((part || plain)[1].replace(/^.*(?:,\s*so|\bso that|\bthat)\s+/i, '')), by = []; if (!of) return null; let inv = false;
  const tail = part ? part[2] : plain[2]; for (let t of tail.split(/,?\s+and\s+(?=(?:directly|inversely|jointly|as|the|its|their|on)\b)|,\s*(?=the\b)/i)) {
    if (/^(?:is\s+)?inversely\b/i.test(t)) inv = true; else if (/^(?:directly|jointly)\b/i.test(t)) inv = false;
    t = t.replace(/^(?:(?:directly|inversely|jointly|proportional|as|with|to)\s+)+/i, '').replace(/,.*$/, ''); let pow = 1; t = t.replace(/^(?:its|their)\s+/i, ''); for (const [r, n] of POWER) if (r.test(t)) { pow = n; t = t.replace(r, ''); break; }
    const q = quantity(t); if (!q) return null; by.push({ q, pow, inv, part: !!part });
  }
  return by.length && by.length < 4 ? { of, by } : null;
}

const NUM = /(₦\s*)?([−-]?\d+(?:\.\d+)?)(%|°)?(?:\s*(km\/h|m\/s|[cmk]?m[²³]|[A-Za-z]+))?((?:\s+[A-Za-z]+)?)/g;
/* every number of a sentence, with its unit, the word before it and the word after it */
function numbers(s) {
  const o = []; for (const m of s.matchAll(NUM)) {
    if (/[A-Za-z0-9.=/^]$/.test(s.slice(0, m.index)) || m[3]) continue; let w = m[4] || '', more = 0; const mm = /^(more|fewer|less|extra)$/.exec(w); if (mm) { more = /more|extra/.test(w) ? 1 : -1; w = (m[5] || '').trim(); }
    const u = /[²³/]/.test(w) ? w : stem(w), kind = m[1] ? 'money' : unitKind(u), before = []; for (const p of (s.slice(0, m.index).match(/[A-Za-z]+/g) || []).reverse()) { if (/^(?:of|is|was|the|a|an|about|by)$/i.test(p)) { if (before.length) break; continue; } before.push(stem(p)); break; }
    o.push({ v: +m[2].replace('−', '-'), kind, u: kind && kind !== 'money' ? u : '', near: before[0] || '', next: kind && kind !== 'money' ? stem((m[5] || '').trim()) : u, more });
  } return o;
}
/* "is increased by 20%", "falls by 20%", "is doubled": what the thing is multiplied by; 0 when nothing is said, or more than one thing */
export function changeOf(text, who) {
  const t = tidy(text), got = [], re = new RegExp(`(?<![A-Za-z])${who}\\s+(?:is |are |was )?(?:(increase[sd]?|rise[sn]?|goes up|grows|decrease[sd]?|falls?|drops?|goes down|(?:is )?reduced)?\\s*by (\\d+(?:\\.\\d+)?)%|(doubled|doubles|halved|trebled|tripled))`, 'gi');
  for (const m of t.matchAll(re)) { if (m[3]) { got.push(/^d/i.test(m[3]) ? 2 : /^h/i.test(m[3]) ? .5 : 3); continue; } let w = m[1]; if (!w) { const b = t.slice(0, m.index).match(/increase[sd]?|rise[sn]?|decrease[sd]?|falls?|drops?|reduced/gi); if (!b) continue; w = b[b.length - 1]; } got.push(1 + (/^(?:inc|rise|goes up|gro)/i.test(w) ? 1 : -1) * m[2] / 100); }
  return got.length === 1 ? got[0] : 0;
}
const like = (a, b) => !!a && !!b && (a === b || a.length > 4 && b.length > 4 && (a.startsWith(b) || b.startsWith(a)));
/* how well a number sits with a quantity; 0: it cannot be this one */
function sits(n, q) {
  const close = like(n.near, q.head), noun = like(n.next, q.head) || like(n.u, q.head) && !!n.u, word = q.words.some(w => like(n.next, w) || n.u && like(n.u, w)), unit = n.kind && n.kind !== 'any';
  if (unit) return q.kinds.includes(n.kind) ? 2 + (close ? 3 : 0) + (word ? 1 : 0) : q.kinds.length ? 0 : close ? 3 : 0;
  if (close) return q.count ? 0 : n.next && n.kind !== 'any' && !SMALL.has(n.next) ? 2 : 5; return (q.count || !q.kinds.length) && (noun || word && n.next) ? 4 : 0;
}
export function worded(text) {
  const parts = tidy(text).split(/\.(?=\s|$)|[?;\n]/).map(s => s.trim()).filter(Boolean); let L = null, two = false; for (const s of parts) { const l = law(s); if (l) { if (L) two = true; L = L || l; } } if (two) return null;
  const each = /\beach\b/i.test(parts.find(law) || ''), same = /\bsame (?:rate|speed|pace)\b/i.test(text || ''), q = []; const add = x => { const i = q.findIndex(y => y.head === x.head && y.count === x.count); return i < 0 ? q.push(x) - 1 : i; };
  if (L) { L = { of: add(L.of), by: L.by.map(b => ({ ...b, q: add(b.q) })) }; if (new Set([L.of, ...L.by.map(b => b.q)]).size !== L.by.length + 1) return null; }
  else for (const s of parts) for (const n of numbers(s)) { if (n.kind && n.kind !== 'any') { if (!q.some(y => y.kinds.includes(n.kind))) add({ head: n.u || 'cost', words: [n.u, n.near].filter(Boolean), kinds: [n.kind], count: false }); } else if (n.next && n.next.length > 2 && !SMALL.has(n.next)) add({ head: n.next, words: [n.next], kinds: ['count'], count: true }); }
  if (q.length < (L ? 2 : 1) || q.length > 6) return null; const turns = L ? L.by.map(b => ({ i: b.q, by: changeOf(text, `(?:${[q[b.q].head, ...q[b.q].words].filter((x, j, a) => a.indexOf(x) === j).join('|')})s?`) })).filter(x => x.by) : [];
  const cases = [], last = {}, units = {}; let mixed = false;
  for (const s of parts) {
    let c = {}, bad = false; const put = () => { if (!bad && Object.keys(c).length) cases.push(c); c = {}; bad = false; };
    for (const n of numbers(s)) {
      if (L && !each && n.kind === 'money' && /\b(?:each|every|per)\b/i.test(s)) continue;   /* "Each pupil pays ₦1500" is not the cost of the party */
      const m = q.map((x, i) => [sits(n, x), i]).filter(x => x[0]); if (!m.length) continue; const top = Math.max(...m.map(x => x[0])); let b = m.filter(x => x[0] === top); if (b.length > 1) b = b.filter(x => !(x[1] in c)); if (b.length !== 1) { bad = true; continue; }
      const i = b[0][1]; if (n.u && n.kind !== 'any') { if (units[i] && units[i] !== n.u) mixed = true; units[i] = n.u; } if (i in c) put(); if (n.more && !(i in last)) { bad = true; continue; } c[i] = n.more ? last[i] + n.more * n.v : n.v; last[i] = c[i];
    } put();
  }
  return mixed || !cases.length && !turns.length ? null : { q, law: L, cases: cases.slice(0, 12), same, turns };
}

const FIRST = { money: 'cpa', mass: 'mw', force: 'fw', length: 'dlsx', area: 'a', volume: 'v', time: 't', speed: 'vs', data: 'dgm', count: 'n' };
const own = q => new Set([...q.words.map(w => w[0].toLowerCase()), ...q.kinds.flatMap(k => [...FIRST[k] || ''])]);
/* what he said a letter stands for, held against a quantity: 1 it is this one, -1 it is another, 0 he did not say */
function told(said, x, w, i) {
  const t = said[x]; if (!t) return 0; const p = quantity(t); if (!p) return 0; const fit = q => (like(p.head, q.head) ? 3 : 0) + (p.words.some(a => q.words.some(b => like(a, b))) ? 1 : 0) + (p.kinds.some(k => k !== 'count' && q.kinds.includes(k)) ? 1 : 0), s = w.q.map(fit), top = Math.max(...s); return !top ? 0 : s[i] === top ? 1 : -1;
}
export function namesFor(w, f, said = {}) {
  const out = [], free = f.l.filter(x => !/^k$/i.test(x) || said[x]), letter = (x, i) => { const t = told(said, x, w, i); if (t) return t > 0; const c = x.toLowerCase(); return own(w.q[i]).has(c) || !w.q.some((q, j) => j !== i && q.head[0].toLowerCase() === c); }, sure = (x, i) => { const t = told(said, x, w, i); return t > 0 || !t && own(w.q[i]).has(x.toLowerCase()) && w.q.filter(q => own(q).has(x.toLowerCase())).length === 1; };
  const go = (list, fits, m, done) => { if (!list.length) { done(m); return; } const [i, ...rest] = list; for (const x of free) if (!(x in m) && fits(x, i)) go(rest, fits, { ...m, [x]: i }, done); };
  if (w.law) for (const s of f.alone) { if (!letter(s, w.law.of)) continue; go(w.law.by.map(b => b.q), (x, i) => { const b = w.law.by.find(y => y.q === i); return x !== s && letter(x, i) && f.moves(s, x, b); }, { [s]: w.law.of }, m => out.push(m)); }
  else { const m = {}, used = new Set(); for (const x of free) { const i = w.q.findIndex((q, j) => (w.same ? sure(x, j) : told(said, x, w, j) > 0)); if (i >= 0 && !used.has(i)) { m[x] = i; used.add(i); } } if (Object.keys(m).length) out.push(m); }
  return out;
}
const SAY = /(?:^|\b(?:let|and|where)\b|[,;])\s*([A-Za-z])\s*(?:=|\bbe\b|\bis\b|\bstands? for\b|\brepresents?\b|\bfor\b)\s*(?:the\s+)?([A-Za-z]{3}[A-Za-z ]*)/gi;
export function saidIn(line) { const o = {}; for (const m of String(line || '').slice(0, 300).matchAll(SAY)) o[m[1]] = m[2].split(/\b(?:and|where|let|per)\b/i)[0]; return o; }
/* a letter the question gives a unit to, "after t hours", and the numbers with that same unit */
export function unitLetters(text) {
  const t = tidy(text), of = {}, twice = new Set(); for (const m of t.matchAll(/(?:^|[\s(])([A-Za-z])\s+([a-z]{4,})\b/g)) { const u = stem(m[2]); if (/^[aA]$/.test(m[1]) || !unitKind(u) || u === 'unit') continue; if (of[u] && of[u] !== m[1]) twice.add(u); of[u] = m[1]; }
  const out = []; for (const m of t.matchAll(/(₦\s*)?(\d+(?:\.\d+)?)\s+([a-z]{4,})\b/g)) { const u = stem(m[3]); if (!m[1] && of[u] && !twice.has(u)) out.push({ [of[u]]: +m[2] }); } return out.slice(0, 6);
}
