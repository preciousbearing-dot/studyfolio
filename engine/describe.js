/* Describe it (spec tools.md KEYF-04, KEYF-05): "triangle ABC, AB = 5, BC = 7, ∠B = 60°" makes the figure. A small fixed language,
   offline: the shape, its letters, then what is known, with commas between. read(text) gives
     { f, bad: [[from, to], ...] }   f: the figure (engine/figure.js) or null; bad: the pieces it could not use, where they stand
   write(f) says a figure in the same words, so a copied figure is text any other app can take, and read back it is the same. */
import * as F from './figure.js';

const W = String.raw, L2 = '([a-z]′?)\\s*([a-z]′?)', NUMV = '(\\?|[\\d.√(π][\\d.√()π²+×÷*/−-]{0,15}|\\d*\\.?\\d+|\\d{0,3}[a-zα-ω][+−-]?\\d{0,3})', UNIT = '(mm|cm|km|m|°|deg|degrees?)?';
const GON = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, heptagon: 7, septagon: 7, octagon: 8, nonagon: 9, decagon: 10, dodecagon: 12 };
const re = s => new RegExp('^(?:' + s + ')$', 'iu'), EQ = '\\s*(?:=|is|:|of)?\\s*', IS = '\\s*(?:=|is|:)\\s*', THE = '(?:the\\s+|an?\\s+)?';
/* a bearing in words: 060, 060°, N 60° E, due east */
const BRG = W`(?:(?:on\s+)?(?:a\s+)?(?:bearing\s+(?:of\s+)?)?(?:due\s+(north|south|east|west)|([ns])\s*${NUMV}\s*(?:°|deg|degrees?)?\s*([ew])|${NUMV}\s*(?:°|deg|degrees?)?))`;
const brgOf = m => { const [d, a, x, c, t] = m.slice(-5); return d ? { t: { north: '000', east: '090', south: '180', west: '270' }[d.toLowerCase()] } : a ? { t: len(x), q: (a + c).toUpperCase() } : { t: len(t) }; };
const KIND = [
  [re(THE + W`right(?:[- ]angled?)?\s+(?:triangle|△)(?:\s+([a-z]{3}))?`), 'right'], [re(THE + W`isosceles(?:\s+(?:triangle|△))?(?:\s+([a-z]{3}))?`), 'iso'],
  [re(THE + W`equilateral(?:\s+(?:triangle|△))?(?:\s+([a-z]{3}))?`), 'equi'], [re(THE + W`(?:triangle|△)(?:\s*([a-z]{3}))?`), 'tri'], [re(THE + W`(?:straight\s+)?line(?:\s+([a-z]{2}))?`), 'line'],
  ...[['square', 'square'], ['rectangle', 'rect'], ['parallelogram', 'para'], ['rhombus', 'rhom'], ['kite', 'kite'], ['(?:isosceles\\s+|right(?:[- ]angled?)?\\s+)?trapez(?:ium|oid)', 'trap'], ['quadrilateral', 'quad']].map(([w, k]) => [re(THE + w + W`(?:\s+([a-z]{4}))?`), k]),
  [re(THE + W`(?:bearings?|path)(?:\s+([a-z]{2,6}))?`), 'bear'],
  [re(THE + W`(?:angle\s+at\s+the\s+cent(?:re|er))(?:\s+([a-z]{3,4}))?`), 'cen'], [re(THE + W`(?:angles?\s+in\s+the\s+)?same\s+segment(?:\s+([a-z]{4,5}))?`), 'same'], [re(THE + W`(?:angle\s+in\s+(?:a\s+)?)?semi-?circle(?:\s+([a-z]{3,4}))?`), 'semi'],
  [re(THE + W`cyclic\s+(?:quadrilateral|quad)(?:\s+([a-z]{4,5}))?`), 'cyc'], [re(THE + W`(?:alternate\s+segment|tangent\s+with\s+(?:a\s+)?chord)(?:\s+([a-z]{3,6}))?`), 'alt'], [re(THE + W`two\s+tangents(?:\s+([a-z]{3,4}))?`), 'tans'], [re(THE + W`sector(?:\s+([a-z]{2,3}))?`), 'sect'],
  [re(THE + W`circle(?:,?\s+(?:with\s+)?cent(?:re|er))?(?:\s+([a-z]))?`), 'circle'], [re(THE + W`(?:regular\s+)?(pentagon|hexagon|heptagon|septagon|octagon|nonagon|decagon|dodecagon|polygon)(?:\s+([a-z]{3,12}))?`), 'poly'],
];
const up = s => (s || '').toUpperCase(), len = t => { t = t.replace(/-/g, '−').replace(/\*/g, '×'); const b = t[0] === '(' && t.slice(-1) === ')' ? t.slice(1, -1) : ''; return b && F.loose(b) && F.isNum(b) ? b : t; };
/* the pieces between commas, semicolons, new lines and "and", with where they stand; a comma inside a number stays */
function pieces(t) { const o = [], cut = /[,;\n]|\s+and\s+|\.(?=\s|$)/giu; let from = 0, m; const put = (a, b) => { while (a < b && /\s/.test(t[a])) a++; while (b > a && /\s/.test(t[b - 1])) b--; if (b > a) o.push({ s: t.slice(a, b).replace(/^(?:with|in|given(?: that)?|where|draw)\s+/i, ''), at: [a, b] }); }; while ((m = cut.exec(t))) { put(from, m.index); from = m.index + m[0].length; } put(from, t.length); return o; }

export function read(text) {
  const t = String(text || '').slice(0, 400), P = pieces(t), bad = [], facts = []; let kind = '', letters = '', n = 0, legs = false, square = false;
  for (const p of P) {
    let m = null, s = p.s.replace(/^with\s+/i, ''), ok = true; const add = (...x) => facts.push({ p, x });
    /* "isosceles triangle ABC with AB = AC" is two pieces in one */
    const two = /^(.*?(?:triangle|△|circle|rectangle|square|rhombus|kite|trapezium|trapezoid|gon|parallelogram|quadrilateral|segment|tangents|sector)(?:\s*[a-z]{2,12})?)\s+(?:with|where|has|having)\s+(.+)$/iu.exec(s); if (two && KIND.some(([r]) => r.test(two[1]))) { P.push({ s: two[2], at: [p.at[1] - two[2].length, p.at[1]] }); s = two[1]; }
    const k = !kind && KIND.find(([r]) => (m = r.exec(s)));
    if (k) { kind = k[1]; letters = up(m[m.length - 1]); if (kind === 'trap') { legs = /isosceles/i.test(s); square = /^\W*(?:the\s+|an?\s+)?right/i.test(s); } if (kind === 'poly') n = GON[m[1].toLowerCase()] || 0; if (kind === 'circle') { if (letters) facts.push({ p, x: ['centre', letters] }); letters = ''; } if (new Set(letters).size < letters.length) letters = ''; }
    else if (!kind && (m = re(THE + W`(?:angle\s+of\s+)?(elevation|depression)(?:${EQ}${NUMV}\s*${UNIT})?`).exec(s))) { kind = m[1].toLowerCase() === 'elevation' ? 'elev' : 'dep'; if (m[2]) add('look', len(m[2])); }
    else if (!kind && (m = re(THE + W`(?:angle|∠)\s*([a-z]{3})`).exec(s)) && new Set(up(m[1])).size === 3) { kind = 'angle'; letters = up(m[1]); }
    else if (['elev', 'dep'].includes(kind) && !letters && (m = re(THE + W`triangle\s+([a-z]{3})`).exec(s)) && new Set(up(m[1])).size === 3) letters = up(m[1]);
    else if ((m = re(THE + W`angle\s+of\s+(elevation|depression)${EQ}${NUMV}\s*${UNIT}`).exec(s))) { kind = kind || (m[1].toLowerCase() === 'elevation' ? 'elev' : 'dep'); add('look', len(m[2])); }
    else if ((m = re(W`(\d{1,2})\s+sides`).exec(s) || re(W`(?:number\s+of\s+sides|n)${EQ}(\d{1,2})`).exec(s))) n = +m[1];
    else if ((m = re(W`(?:right[- ]angled?|right\s+angle|90°)\s+at\s+([a-z])`).exec(s) || re(W`(?:angle|∠|<)\s*([a-z])\s+is\s+(?:a\s+)?right(?:\s+angle)?`).exec(s))) add('right', up(m[1]));
    else if ((m = re(W`(?:(?:angle|∠|<)\s*)?([a-z])([a-z])([a-z])${IS}${NUMV}\s*${UNIT}`).exec(s))) add('ang3', up(m[1]), up(m[2]), up(m[3]), len(m[4]));
    else if ((m = re(W`(?:angle|∠|<)\s*([a-z])${EQ}${NUMV}\s*${UNIT}`).exec(s))) add('ang', up(m[1]), len(m[2]));
    else if ((m = re(W`(?:the\s+)?(?:bearing\s+of\s+)?([a-z])\s+from\s+([a-z])${EQ}${BRG}`).exec(s))) add('from', up(m[1]), up(m[2]), brgOf(m));
    else if ((m = re(W`([a-z])([a-z])(?:\s*(?:=|is|:)\s*|\s+)${NUMV}\s*${UNIT}\s+(?=on\b|bearing|due\b|[ns]\s*\d)${BRG}`).exec(s)) && !/°|deg/.test(m[4] || '')) { add('side', up(m[1]), up(m[2]), len(m[3]), m[4] || ''); add('from', up(m[2]), up(m[1]), brgOf(m)); }
    else if ((m = re(W`(eye\s+(?:height|level)|whole\s+height)${EQ}${NUMV}\s*${UNIT}`).exec(s)) && !/°|deg/.test(m[3] || '')) add('eye', /^eye/i.test(m[1]) ? 's3' : 's4', len(m[2]), m[3] || '');
    else if ((m = re(W`${L2}\s*=\s*${L2}`).exec(s))) add('same', up(m[1] + m[2]), up(m[3] + m[4]));
    else if ((m = re(W`(radius|r|diameter|d|chord|tangent|height|ground|side|sides|base|length|width|breadth|hypotenuse)(?:\s+([a-z])([a-z]))?${EQ}${NUMV}\s*${UNIT}`).exec(s)) && !/°|deg/.test(m[5] || '')) add('word', m[1].toLowerCase(), up((m[2] || '') + (m[3] || '')), len(m[4]), m[5] || '');
    else if ((m = re(THE + W`(chord|tangent|diameter)\s+([a-z])([a-z])`).exec(s))) add('word', m[1].toLowerCase(), up(m[2] + m[3]), '', '');
    else if ((m = re(W`${L2}(?:\s*(?:=|is|:)\s*|\s+)${NUMV}\s*${UNIT}`).exec(s)) && !/°|deg/.test(m[4] || '')) add('side', up(m[1]), up(m[2]), len(m[3]), m[4] || '');
    else if ((m = re(W`([a-z])${IS}${NUMV}\s*(?:°|deg|degrees?)?`).exec(s))) add('ang', up(m[1]), len(m[2]));
    else if ((m = re(W`([a-z])\s+(?:is\s+)?(?:the\s+)?mid-?point\s+of\s+([a-z])([a-z])`).exec(s))) add('mid', up(m[1]), up(m[2]), up(m[3]));
    else if ((m = re(W`([a-z])([a-z])\s*(?:⊥|(?:is\s+)?perpendicular\s+to)\s*([a-z])([a-z])`).exec(s))) add('perp', up(m[1]), up(m[2]), up(m[3]), up(m[4]));
    else if ((m = re(W`([a-z])([a-z])\s*(?:∥|\|\||//|(?:is\s+)?parallel\s+to)\s*([a-z])([a-z])`).exec(s))) add('par', up(m[1]), up(m[2]), up(m[3]), up(m[4]));
    else if ((m = re(W`(?:height|altitude)\s+([a-z])([a-z])`).exec(s))) add('perp', up(m[1]), up(m[2]), '', '');
    else if ((m = re(W`([a-z])([a-z])\s+bisects\s+(?:angle|∠)?\s*(?:[a-z]?[a-z][a-z]?)`).exec(s) || re(W`bisector\s+([a-z])([a-z])`).exec(s))) add('bis', up(m[1]), up(m[2]));
    else if ((m = re(W`(?:diagonal|join|line)\s+([a-z])([a-z])(?:${EQ}${NUMV}\s*${UNIT})?`).exec(s)) && !/°|deg/.test(m[4] || '')) add('diag', up(m[1]), up(m[2]), len(m[3] || ''), m[4] || '');
    else if ((m = re(W`(?:cent(?:re|er)\s+([a-z])|([a-z])\s+is\s+the\s+cent(?:re|er))`).exec(s))) { add('centre', up(m[1] || m[2])); if (!kind) kind = 'circle'; }
    else ok = false;
    if (!ok) bad.push(p.at);
  }
  /* what the words say about the kind, when the shape itself was said loosely */
  const word = (...w) => facts.some(x => x.x[0] === 'word' && w.includes(x.x[1]));
  if ((!kind || kind === 'circle') && word('chord')) kind = 'chord'; else if ((!kind || kind === 'circle') && word('tangent')) kind = 'tang'; else if ((!kind || kind === 'circle') && word('diameter', 'd')) kind = 'diam'; else if (!kind && word('radius', 'r')) kind = 'circle';
  if (!kind && facts.some(x => x.x[0] === 'from')) kind = 'bear';
  if (!kind && n) kind = 'poly'; const isFact = x => ['ang3', 'ang', 'side', 'same', 'right'].includes(x[0]);
  if (!kind && facts.some(x => isFact(x.x))) kind = facts.length === 1 && facts[0].x[0] === 'ang3' ? 'angle' : 'tri';
  if (!kind) return { f: null, bad: P.map(p => p.at) };
  /* its letters: as given, else those the values use, else A, B, C */
  const at = facts.find(x => x.x[0] === 'right'), same = facts.find(x => x.x[0] === 'same');
  let f = F.make(kind === 'tri' && at ? 'right' : kind === 'tri' && same && kin(same.x) ? 'iso' : kind, { u: '', n: n || undefined });
  if (kind === 'bear') f = trail(letters, facts); if (facts.some(x => x.x[0] === 'eye')) f = F.setEye(f, true);
  const known = f.kind, own = F.base(f).pts.filter(p => f.names[p]), use = [];
  for (const { x } of facts) for (const s of x[0] === 'side' || x[0] === 'same' ? [...x[1] + (x[0] === 'side' ? x[2] : x[2])] : x[0] === 'ang3' ? [x[1], x[2], x[3]] : x[0] === 'ang' || x[0] === 'right' ? [x[1]] : []) if (/[A-Z]/.test(s) && !use.includes(s)) use.push(s);
  const centre = facts.find(x => x.x[0] === 'centre'), name = (ids, ls) => { const names = {}; ids.forEach((id, i) => { if (ls[i]) names[id] = ls[i]; }); return names; };
  const ring = F.KINDS[kind].arc;
  /* points on a circle: A, B, C round it, with or without the centre's letter in front */
  if (ring) { const l = letters.length === own.length && !centre ? letters.slice(1) : letters, c = letters.length === own.length && !centre ? letters[0] : centre ? centre.x[1] : l.includes('O') ? '' : 'O', names = { ...(own.length - 1 > l.length ? Object.fromEntries(Object.entries(f.names).filter(([, c]) => !l.includes(c))) : {}), ...name(own.slice(1), l) }; if (c) names.p0 = c; f = F.patch(f, { names }); }
  else if (kind === 'bear') { /* named above */ } else if (letters && letters.length === own.length) f = F.patch(f, { names: name(own, letters) });
  else if (!f.names.p0 || f.names.p0 !== 'O') { const has = Object.values(f.names); if (use.length <= own.length && use.some(c => !has.includes(c))) { const l = use.slice().sort(); let c = l[l.length - 1]; while (l.length < own.length) { c = c === 'Z' ? 'A' : String.fromCharCode(c.charCodeAt(0) + 1); if (!l.includes(c)) l.push(c); } f = F.patch(f, { names: name(own, l) }); } }
  /* a trapezium stands on one of its parallel sides, whichever two he says they are */
  { const l = facts.find(x => x.x[0] === 'par'); if (kind === 'trap' && l) { const id = c => Object.keys(f.names).find(k => f.names[k] === c), s = [id(l.x[1]), id(l.x[2])].sort().join(), o = f.names; if (s === 'p1,p2' || s === 'p0,p3') f = F.patch(f, { names: { ...o, p0: o.p1, p1: o.p2, p2: o.p3, p3: o.p0 } }); } }
  if (legs) f = F.setLegs(f, true); if (square) f = F.setVal(f, 'a0', '90');
  if (known === 'right' && at) f = turn(f, 'p1', at.x[1]); if (known === 'iso' && same) { const c = kin(same.x); if (c) f = turn(f, 'p0', c); }
  if (centre && !ring && f.names.p0 !== centre.x[1]) f = F.rename(f, 'p0', centre.x[1]) || f;
  /* a circle's own letters: "chord PQ", "radius OA" */
  if (!ring) for (const { x } of facts) if (x[0] === 'word' && x[2].length === 2 && ['chord', 'tangent', 'diameter'].includes(x[1])) { const [a, b] = x[2]; const names = { ...f.names, p1: a, p2: b }; if (new Set(Object.values(names)).size === Object.values(names).length) f = F.patch(f, { names }); }
  for (const { x } of facts) if (f.kind === 'circle' && x[0] === 'word' && x[1] === 'radius' && x[2].length === 2 && x[2][0] === f.names.p0) f = F.rename(f, 'p1', x[2][1]) || f;
  const id = c => Object.keys(f.names).find(k => f.names[k] === c), seg = (a, b) => { const p = id(a), q = id(b); return p && q ? F.parts(f).find(s => s.t === 'seg' && s.of.includes(p) && s.of.includes(q)) : null; }, put = (part, t, u) => { if (!part || !F.goodText(t) || f.val[part.id] && f.val[part.id].t !== t) return false; f = F.setVal(f, part.id, t, u || ''); if (u && !f.u) f = F.patch(f, { u }); return true; };
  const roles = { radius: ['s0'], r: ['s0'], diameter: ['s0'], d: ['s0'], chord: ['s1'], tangent: ['s1'], hypotenuse: ['s2'], side: ['s0'], sides: ['s0'], length: ['s0'], width: ['s1'], breadth: ['s1'], base: ['s1'], ground: [f.kind === 'dep' ? 's1' : 's0'], height: [f.kind === 'dep' ? 's0' : 's1'] };
  const fits = { radius: ['circle', 'chord', 'tang'], r: ['circle', 'chord', 'tang'], diameter: ['diam'], d: ['diam'], chord: ['chord'], tangent: ['tang'], hypotenuse: ['right'], side: ['equi', 'poly', 'rect', 'para', 'iso', 'square', 'rhom'], sides: ['equi', 'poly', 'iso', 'square', 'rhom'], length: ['rect'], width: ['rect'], breadth: ['rect'], base: ['iso', 'right'], ground: ['elev', 'dep'], height: ['elev', 'dep', 'right'] };
  if (ring) { const w = { cen: ['s0'], semi: ['', 's0'], tans: ['s2', '', 's0'], sect: ['s0'] }[kind] || []; [['radius', 'r'], ['diameter', 'd'], ['tangent']].forEach((l, i) => { for (const q of l) { roles[q] = [w[i]]; fits[q] = w[i] ? [kind] : []; } }); }
  const later = [];
  for (const it of facts) {
    const { x, p } = it; let ok = true; const [k, a, b, c, d] = x;
    if (k === 'side') ok = put(seg(a, b), c, d) || (later.push(it), true);
    else if (k === 'ang' || k === 'ang3') { const v = id(k === 'ang' ? a : b), q = F.parts(f).filter(s => s.t === 'ang' && s.of[1] === v && (k === 'ang' || (s.of.includes(id(a)) && s.of.includes(id(c))))); ok = q.length > 0 && put(q[0], k === 'ang' ? b : d); if (!ok && !q.length) { later.push(it); ok = true; } }
    else if (k === 'from') { const p2 = id(b), q2 = id(a), at = () => F.parts(f).find(q => F.isBrg(q) && q.of[1] === p2 && q.of[2] === q2); ok = f.kind === 'bear' && !!p2 && !!q2 && p2 !== q2; if (ok && !at()) { let s = seg(b, a); if (!s) { const r = F.addLine(f, p2, q2); if (r) { f = r.f; s = F.partOf(f, r.ids[0]); } } for (let i = 0; i < 2 && s && !at(); i++) { const r = F.addBearing(f, s.id); if (!r) break; if (F.partOf(r.f, r.ids[0]).of[1] === p2) f = r.f; else { f = F.addBack(f, s.id) || f; } } } const q = ok && at(); ok = !!q && !f.val[q.id] && F.goodAt(f, q.id, c.t, c.q); if (ok) { f = F.setVal(f, q.id, c.t, undefined, c.q); if (c.q) f = F.setStyle(f, true); } }
    else if (k === 'eye') ok = !!f.eye && put({ id: a }, b, c);
    else if (k === 'look') ok = put({ id: 'a0' }, a);
    else if (k === 'word') { if (a === 'height' && F.groundOf(f, 'p3') && F.KINDS[f.kind].quad) { const o = !b || id(b[0]) && !id(b[1]) ? F.addHeight(f, b ? id(b[0]) : 'p3', b ? b[1] : undefined) : null; ok = !!o; if (o) { f = o.f; ok = put({ id: o.ids[1] }, c, d); } } else if (a === 'height' && f.kind === 'right') ok = put({ id: 's0' }, c, d); else if (ring && b.length === 2) ok = put(seg(b[0], b[1]), c, d); else ok = fits[a].includes(f.kind) && (!c || put({ id: f.eye && a === 'height' ? 's4' : roles[a][0] }, c, d)); }
    else if (k === 'right') { const q = F.parts(f).find(s => s.t === 'ang' && s.of[1] === id(a)); ok = !!q && (f.kind === 'right' && q.id === 'a1' || put(q, '90')); }
    else if (k === 'same') { const s = seg(a[0], a[1]), u = seg(b[0], b[1]); ok = !!s && !!u && s.id !== u.id; if (ok && f.kind === 'trap' && [s.id, u.id].sort().join() === 's1,s3') f = F.setLegs(f, true); else if (ok && !F.ticksOf(f)[s.id]) f = F.setMark(F.setMark(f, s.id, 'eq', 1), u.id, 'eq', 1); }
    else if (k === 'par') { const s = seg(a, b), u = seg(c, d), l = s && u ? [s.id, u.id].sort().join() : ''; ok = !!l && s.id !== u.id && (f.kind === 'trap' ? l === 's0,s2' : ['square', 'rect', 'para', 'rhom'].includes(f.kind) && (l === 's0,s2' || l === 's1,s3')); }
    else if (k === 'mid') { const s = seg(b, c), o = s && !id(a) && F.addMid(f, s.id, a); ok = !!o; if (o) f = o.f; }
    else if (k === 'perp' || k === 'bis') { const from = id(a), q = from && (k === 'perp' ? F.groundOf : F.across)(f, from), o = q && !id(b) && (k === 'bis' || !c || (q.includes(id(c)) && q.includes(id(d)))) && (k === 'perp' ? F.addHeight : F.addBisector)(f, from, b); ok = !!o; if (o) f = o.f; }
    else if (k === 'diag') { const o = id(a) && id(b) && (ring || f.names.p3) && F.addLine(f, id(a), id(b)); ok = !!o; if (o) { f = o.f; if (c) ok = put({ id: o.ids[0] }, c, d); } }
    if (!ok) bad.push(p.at);
  }
  /* values on parts that a later piece made ("AD = 4, AD ⊥ BC") */
  for (const { x, p } of later) { const [k, a, b, c, d] = x; let ok; if (k === 'side') ok = put(seg(a, b), c, d); else { const v = id(k === 'ang' ? a : b), q = F.parts(f).find(s => s.t === 'ang' && s.of[1] === v && (k === 'ang' || (s.of.includes(id(a)) && s.of.includes(id(c))))); ok = put(q, k === 'ang' ? b : d); } if (!ok) bad.push(p.at); }
  return { f, bad: bad.sort((a, b) => a[0] - b[0]) };
}
/* a path's points in the order he names them */
function trail(letters, facts) {
  const l = [...letters]; for (const { x } of facts) for (const c of x[0] === 'from' ? [x[2], x[1]] : x[0] === 'side' && x[1].length === 1 && x[2].length === 1 ? [x[1], x[2]] : []) if (!l.includes(c) && l.length < F.LEGS_MAX + 1) l.push(c);
  while (l.length < 2) l.push('ABC'.split('').find(c => !l.includes(c)));
  return F.patch(F.make('bear', { u: '', n: l.length }), { u: '', names: Object.fromEntries(l.map((c, i) => ['p' + i, c])) });
}
/* AB = AC: the letter they share is the top of an isosceles triangle */
const kin = x => { const c = [...x[1]].filter(l => x[2].includes(l)); return c.length === 1 ? c[0] : ''; };
/* the corner with this name comes to stand at p: names change places, the shape stays */
function turn(f, p, c) { const q = Object.keys(f.names).find(k => f.names[k] === c); if (!q || q === p) return f; const names = { ...f.names, [p]: c, [q]: f.names[p] }; return F.patch(f, { names }); }

const DUE = { N: 'due north', E: 'due east', S: 'due south', W: 'due west' };
/* a figure in words */
export function write(f) {
  if (F.apart(f)) return F.writeApart(f);
  if (!f || !F.KINDS[f.kind]) return 'A shape'; if (f.kind === 'ink') return 'A drawing'; const b = F.base(f), N = i => F.nameOf(f, i), all = b.pts.filter(p => f.names[p]).map(N).join(''), o = [], done = new Set(), v = id => { const x = f.val[id]; return x ? F.shown(x.t, x.u ? ' ' + x.u : F.partOf(f, id).t === 'ang' ? '°' : '') : ''; }, w = id => F.wordOf(f, id);
  const said = { tri: 'Triangle ' + all, right: `Right-angled triangle ${all}, right angle at ${N('p1')}`, iso: `Isosceles triangle ${all}, ${w('s0')} = ${w('s2').split('').reverse().join('')}`, equi: 'Equilateral triangle ' + all, line: 'Line ' + all, rect: 'Rectangle ' + all, para: 'Parallelogram ' + all, square: 'Square ' + all, rhom: 'Rhombus ' + all, kite: 'Kite ' + all, trap: `${f.legs ? 'Isosceles trapezium' : 'Trapezium'} ${all}, ${N('p0')}${N('p1')} ∥ ${N('p3')}${N('p2')}`, quad: 'Quadrilateral ' + all, circle: 'Circle, centre ' + N('p0'), diam: 'Circle, centre ' + N('p0'), chord: 'Circle, centre ' + N('p0'), tang: 'Circle, centre ' + N('p0'), elev: 'Angle of elevation', dep: 'Angle of depression', bear: 'Bearings ' + all }, ring = F.KINDS[f.kind].arc; if (ring) said[f.kind] = { cen: 'Angle at the centre ', same: 'Same segment ', semi: 'Semicircle ', cyc: 'Cyclic quadrilateral ', alt: 'Alternate segment ', tans: 'Two tangents ', sect: 'Sector ' }[f.kind] + b.pts.slice(1).map(N).join('') + ', centre ' + N('p0');
  if (f.kind === 'poly') o.push(Number.isInteger(f.n) ? `Polygon ${all}, ${f.n} sides` : 'Polygon'); else if (f.kind === 'angle') { o.push(`angle ${w('a0')}${f.val.a0 ? ' = ' + v('a0') : ''}`); done.add('a0'); } else if (['elev', 'dep'].includes(f.kind)) { o.push(said[f.kind] + (f.val.a0 ? ' ' + v('a0') : '')); if (all !== 'ABC') o.push('triangle ' + all); done.add('a0'); } else o.push(said[f.kind]);
  const role = { circle: { s0: N('p1') === 'A' ? 'radius' : 'radius ' + w('s0') }, diam: { s0: 'diameter ' + (w('s0')) }, chord: { s0: 'radius', s1: 'chord ' + w('s1') }, tang: { s0: 'radius', s1: 'tangent ' + w('s1') } }[f.kind] || {};
  for (const k in role) if (f.val[k]) { o.push(role[k] + ' = ' + v(k)); done.add(k); } else if (!/^radius/.test(role[k])) o.push(role[k]);
  const value = p => { if (F.isBrg(p)) { if (f.val[p.id]) o.push(`${N(p.of[2])} from ${N(p.of[1])} = ${DUE[F.valText(f, p.id)] || F.valText(f, p.id)}`); return; } if (f.eye && /^s[34]$/.test(p.id)) { if (f.val[p.id]) o.push(`${p.id === 's3' ? 'eye height' : 'whole height'} = ${v(p.id)}`); else if (p.id === 's3') o.push('eye height ?'); return; } if (f.val[p.id] && !done.has(p.id)) { const x = f.val[p.id].t; o.push((p.t === 'ang' ? '∠' : '') + w(p.id) + ' = ' + (F.isNum(x) ? v(p.id) : x)); } };
  for (const p of F.parts(f)) if (!f.more.includes(p)) value(p);
  for (const m of f.more) {
    if (ring && m.t === 'seg') o.push(`join ${w(m.id)}` + (f.val[m.id] ? ' = ' + v(m.id) : '')); else if (m.t === 'pt') { const [k, a, c, d] = m.by, n = N(m.id); if (k === 'mid') o.push(`${n} midpoint of ${N(a)}${N(c)}`); if (k === 'foot') o.push(`${N(a)}${n} ⊥ ${N(c)}${N(d)}`); if (k === 'bis') o.push(`${N(c)}${n} bisects ∠${N(a)}${N(c)}${N(d)}`); }
    else if (m.t === 'seg' && b.pts.length === 4 && m.of.every(p => b.pts.includes(p)) && !f.val[m.id]) o.push('diagonal ' + w(m.id)); else if (m.t === 'seg' && b.pts.length === 4 && m.of.every(p => b.pts.includes(p))) o.push(`diagonal ${w(m.id)} = ${v(m.id)}`); else value(m);
  }
  return o.join(', ');
}
