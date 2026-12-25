/* Marking an answer made of several numbers: "₦300 and ₦900", "Kemi 45, Joy 27", "28 and 29", "(1, 2)" (spec exercises.md EX-MARK). His numbers are taken
   from his last lines, with whatever he calls them; he may write them in one line or each in its own.
     several(answer, question, texts, val) → { is: 'r' | 'w' | 'u', say } or null when the answer is not of this kind
   It says wrong only when every part is there under its own name, or the numbers stand together in his last line. */
import { saidIn } from './worded.js';

const N = String.raw`[−-]?(?:\d+(?: \d{3})+(?!\d)|\d+ \d+\/\d+|\d+\/\d+|\d*(?:\.\d+)?√(?:\d+|\(\d+\))|√(?:\d+|\(\d+\))|\d+(?:\.\d+)?)`, ITEM = new RegExp(String.raw`^(.*?)(₦?)\s*(${N})\s*(%|°)?\s*([A-Za-z²³/ .]*)$`);
const BAN = /\b(?:which|since|not|no|yes|neither|nor|from|after|before|nearest|digits?|repeats?|so|hence|gives?|but|or|figures?|if|then|when|because|equals?|years? ago)\b|[{}\[\]∪∩∅∉∈⊂<>≤≥≠|±_?!×÷+*^]/i;
const small = w => !/^(?:the|a|an|of|is|are|was|gets?|has|have|got|and|share|number|numbers|answers?|value|costs?|pays?|each|to|he|she|it|they|my|total)$/.test(w), bare = s => s.toLowerCase().replace(/'s\b/g, '').match(/[a-z]+/g) || [];
const label = s => { const w = bare(s), k = w.filter(small); return (k.length ? k : w.filter(x => !/^(?:the|a|an|of|is|are|and|has|have|gets?|got|numbers?|answers?)$/.test(x))).map(x => (x.length > 3 ? x.replace(/s$/, '') : x)); };
const clean = t => String(t).replace(/[’]/g, "'").replace(/\((\d+)\)\/\((\d+)\)/g, '$1/$2').replace(/√\((\d+)\)/g, '√$1').replace(/(\d)[  ](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/\s+/g, ' ').trim();
const cutUp = (t, order) => t.split(order ? /\s*[,;<>]\s*(?:and\s+)?|\s+and\s+/ : /\s*[,;&]\s*(?:and\s+)?|\s+and\s+/).map(s => s.trim()).filter(Boolean);
const unitOf = (naira, sign, tail) => (naira ? '₦' : sign || ((/^(km\/h|m\/s|[cmk]?m[²³]?|k?g|mg|ml|N|s|h)(?![A-Za-z])/.exec(tail) || /^(hour|minute|second|day|week|month|year|metre|litre)/i.exec(tail) || [])[1] || '').toLowerCase());

function key(a, val) {
  const t = clean(a).replace(/\.$/, '').replace(/^[A-Z](?=\()/, ''), p = /^\((.+),(.+)\)$/.exec(t); if (p) { const v = [p[1], p[2]].map(x => (new RegExp(`^\\s*${N}\\s*$`).test(x) ? val(x.trim()) : NaN)); return v.every(Number.isFinite) ? { point: v } : null; }
  if (BAN.test(t)) return null; const l = cutUp(t).map(s => { const m = ITEM.exec(s.replace(/\s*[=:]\s*/, ' ')); if (!m || /\d/.test(m[1]) || m[1].length > 32 || m[5].length > 24) return null; const v = val(m[3]); return Number.isFinite(v) ? { name: label(m[1]), v, u: unitOf(m[2], m[4], m[5]) } : null; });
  return l.length > 1 && l.length < 7 && l.every(Boolean) ? { l } : null;
}
/* one line of his: the numbers in it, each with what he calls it; null when it is a step and not an answer */
function his(t, val, order) {
  const l = cutUp(clean(t).replace(/^[∴⇒→]\s*/, '').replace(/\.$/, ''), order).map(s => {
    const e = s.split(/\s*[=≈:]\s*/), last = e[e.length - 1], m = ITEM.exec(last); if (!m || /\d/.test(m[1]) || /[+×÷*()]/.test(last)) return null; let who = m[1].trim(); const sum = e.length > 1 && /[\d+×÷*/()−-]/.test(e[0]); if (e.length > 1 && !sum) who = e[0]; else if (e.length > 1 && who) return null;
    if (/\d/.test(who) || !/^[A-Za-z' ]*$/.test(who)) return null; const v = val(m[3]); return Number.isFinite(v) ? { name: label(who), raw: who.trim(), v, u: unitOf(m[2], m[4], m[5]), dec: /\.|≈/.test(m[3] + s), sum } : null;
  }); return l.length && l.every(Boolean) ? l : null;
}
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), units = (k, h) => !k.u || !h.u || k.u === h.u;
const U = say => ({ is: 'u', say: say || 'The app cannot be sure of this one. Compare it with the answer, then mark it yourself.' }), R = { is: 'r' }, W = say => ({ is: 'w', say });
/* the same numbers, whatever their order */
const match = (k, h) => { const left = h.slice(); return k.length === h.length && k.every(x => { const i = left.findIndex(y => near(x.v, y.v) && units(x, y)); if (i < 0) return false; left.splice(i, 1); return true; }); };
/* close enough to be only a rounding, or in another unit: not for the app to call wrong */
const soft = (k, h) => h.dec && Math.abs(k.v - h.v) <= .01 * Math.abs(k.v) || !units(k, h);

/* two values that are both possible, "30° or 150°": the same as a list of two */
const EITHER = new RegExp(String.raw`^${N}\s*(?:%|°|[cmk]?m)?(?: or ${N}\s*(?:%|°|[cmk]?m)?)+$`), both = t => clean(t).replace(/(^|[\s,=≈])(?:[A-Za-z]|[α-ωΑ-Ω]|∠\s*[A-Z]{1,3})\s*[=≈]\s*(?=[−√\d-])/g, '$1').replace(/,?\s+or\s+/g, ' and ');
export function several(a, question, texts, val) {
  if (EITHER.test(clean(a))) return several(both(a), question, texts.map(both), val);
  const kind = /^(max|min)(?:imum)?(?: point)?(?: at| is|:)? (?=[A-Z]?\()/i.exec(clean(a)); if (kind) { const v = several(clean(a).slice(kind[0].length), question, texts, val), l = texts.join(' '), is = /\bmax/i.test(l), no = /\bmin/i.test(l), w = /^max/i.test(kind[0]); return !v || v.is !== 'r' ? v : is === no ? U(`The point is right. Say whether it is a maximum or a minimum.`) : is === w ? R : W('The point is right. Look again whether it is a maximum or a minimum.'); }
  const PTS = /[A-Z]?\(([^(),]+),([^(),]+)\)/g, pts = t => { const l = [...clean(t).matchAll(PTS)].map(m => [val(m[1].trim()), val(m[2].trim())]); return l.length && l.every(p => p.every(Number.isFinite)) && !clean(t).replace(PTS, '').replace(/\b(?:and|or|the|points?|are|is|at)\b|[,;.:&=\s]/gi, '') ? l : null; }, many = pts(a);
  if (many && many.length > 1) { if (!texts.length) return null; const o = []; for (let i = texts.length - 1; i >= 0 && o.length < many.length; i--) { const l = pts(texts[i]); if (!l) break; o.unshift(...l); } if (!o.length) return U('It asks for points. Write each one as (x, y).'); const has = (l, p) => l.some(x => near(x[0], p[0]) && near(x[1], p[1])); if (o.length < many.length) return o.every(p => has(many, p)) ? U(`The answer has ${many.length} points. Give every one of them.`) : W('This is not the answer.'); return o.length === many.length && many.every(p => has(o, p)) ? R : W(many.some(p => has(o, p)) ? 'Not every point here is right.' : 'This is not the answer.'); }
  const K = key(a, val); if (!K || !texts.length) return null; const end = texts[texts.length - 1];
  if (K.point) {
    const p = [...texts].reverse().map(t => /^(?:.*[^\d)])?\(([^(),]+),([^(),]+)\)\.?$/.exec(clean(t))).find(Boolean), g = p && [p[1], p[2]].map(x => val(x.trim())), xy = {}; for (const t of texts) for (const q of his(t, val) || []) if (/^[xy]$/i.test(q.raw)) xy[q.raw.toLowerCase()] = q;
    const v = p && g.every(Number.isFinite) ? g : xy.x && xy.y ? [xy.x.v, xy.y.v] : null; if (!v) return U('It asks for a point. Write it as (x, y).'); if (v.every((x, i) => near(x, K.point[i]))) return R;
    if (v.some((x, i) => !Number.isInteger(x) && Math.abs(x - K.point[i]) < .02 * Math.max(1, Math.abs(x)))) return U(); return near(v[0], K.point[1]) && near(v[1], K.point[0]) ? W('The right numbers, but x comes first in a point.') : W('This is not the answer.');
  }
  const k = K.l, n = k.length, order = /\b(?:in (?:\w+ )?order|arrange|ascending|descending|smallest first|largest first|biggest first)\b/i.test(question), lines = texts.map(t => his(t, val, order)), count = `The answer has ${n} parts.`;
  const named = k.filter(x => x.name.length), said = Object.assign({}, ...texts.map(saidIn));
  if (named.length === n) {
    /* what he calls a number, held against the names of the answer: the word itself, what he said his letter stands for, or its first letter */
    const who = h => { const words = [...h.name, ...(/^[A-Za-z]$/.test(h.raw) && said[h.raw] ? label(said[h.raw]) : [])], s = k.map(x => x.name.filter(w => words.includes(w)).length), top = Math.max(...s); if (top && s.filter(x => x === top).length === 1) return [s.indexOf(top), true]; if (/^[A-Za-z]$/.test(h.raw) && !top) { const f = k.map((x, i) => [x.name[0], i]).filter(([w]) => w && w[0] === h.raw.toLowerCase()); if (f.length === 1) return [f[0][1], k[f[0][1]].name[0].length === 1]; } return null; };
    const got = {}; lines.forEach((l, at) => { for (const h of l || []) { const w = h.raw && who(h); if (w) got[w[0]] = { h, at, sure: w[1] }; } }); const have = k.map((x, i) => got[i]);
    if (have.every(Boolean)) {
      if (have.every((g, i) => near(g.h.v, k[i].v) && units(k[i], g.h))) return R; const late = have.every(g => g.at >= texts.length - n - 1), plain_ = have.every((g, i) => g.sure && (near(g.h.v, k[i].v) && units(k[i], g.h) || !soft(k[i], g.h)));
      if (!late || !plain_) return U(); if (match(k, have.map(g => g.h))) return W('The numbers are right, but they are given to the wrong ones.'); const bad = k.filter((x, i) => !near(have[i].h.v, x.v)); return W(bad.length < n ? 'One part of the answer is right. Look at the rest again.'.replace('One part', n - bad.length === 1 ? 'One part' : `${n - bad.length} parts`).replace('parts of the answer is', 'parts of the answer are') : 'This is not the answer.');
    }
  }
  /* the numbers of his last lines, until there are enough; a sum at the very end may be his check */
  const gather = to => { const o = []; for (let i = to; i >= 0 && o.length < n; i--) { if (!lines[i]) break; o.unshift(...lines[i]); } return o; }, last = lines.length - 1, tries = [gather(last), ...(last && (!lines[last] || lines[last].every(h => h.sum && !h.raw)) ? [gather(last - 1)] : [])];
  for (const h of tries) if (match(k, h)) { if (named.length && named.length < n && named.every(x => h.some(y => near(x.v, y.v) && y.name.some(w => x.name.includes(w))))) return R; if (named.length) return named.length === n && (k.every(x => near(x.v, k[0].v))) ? R : U('The numbers are right. Say which is which.'); if (order && h.some((x, i) => !near(x.v, k[i].v))) return lines[last] && lines[last].length === n ? W('The right numbers, but not in the order asked for.') : U(); return R; }
  const l = lines[last]; if (l && l.length === n && !named.length && l.every(h => !h.sum) && !k.some(x => l.some(h => !near(h.v, x.v) && soft(x, h)))) return W(k.some(x => l.some(h => near(h.v, x.v))) ? 'Not every number here is right.' : 'This is not the answer.');
  if (l && l.length === n && l.some((h, i) => !units(k[i], h))) return U(); return l && l.length < n && l.every(h => k.some(x => near(x.v, h.v))) ? U(count + ' Give every one of them.') : U(count + ' Write them one after another, or each in its own line.');
}
