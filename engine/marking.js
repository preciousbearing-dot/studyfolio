/* Marking an answer without AI (spec exercises.md EX-MARK). The question is read for what it asks; his last line is held against the answer that came
   with the question, or, when none did, against the question itself: an equation is solved, a sum is worked out, and compared (engine/working.js).
     mark(q, docs) → { is: 'r' right | 'w' wrong | 'u' not sure, say }
   It says wrong only when it can prove it. Anything else is 'u', and he marks that one himself. */
import { check, plainly, based } from './working.js';
import { slopeLine } from './calculus.js';
import { calcRow } from './calc.js';
import { markSets, setty } from './setalg.js';
import { pageLines } from './pagesum.js';
import { mathify } from './mathify.js';
import { several } from './several.js';
import { ineq, parts } from './ineq.js';
import { toText } from './clip.js';
import { tidy } from './exercise.js';

const ch = v => ({ type: 'char', v, mode: 'math' }), row = t => { const s = t.trim().replace(/\s+/g, ' '); if (!s) return null; try { return plainly(mathify(s) || [...s.replace(/-/g, '−')].map(v => (v === ' ' ? { type: 'space' } : ch(v)))); } catch (e) { return null; } };
const gap = n => n.type === 'space' || n.type === 'char' && n.v === ' ', isC = (n, v) => !!n && n.type === 'char' && n.v === v;
const trim = r => { let a = 0, b = r.length; while (a < b && gap(r[a])) a++; while (b > a && gap(r[b - 1])) b--; return r.slice(a, b); };
const NOTSURE = (say = 'The app cannot be sure of this one. Compare it with the answer, then mark it yourself.') => ({ is: 'u', say });
const VERB = /\b(solve|evaluate|simplify|calculate|work out|find the value of|find|factori[sz]e|expand|compute|what is)\b/gi;
const noise = s => s.replace(/\b(?:each of )?(?:these |the |this )?(?:following |quadratic |linear |simple |simultaneous |given |pairs? of )*(?:equations?|expressions?|products?|completely|fully|correctly|by factori[sz]ation|by factori[sz]ing|using the (?:quadratic )?formula|by completing the square|by formula|hence|for [a-z]|the value of|and simplify|(?:each of )?(?:the following|these))\b/gi, ' ');

/* what a question asks, when it is a plain one: { kind, rows } or null */
export function asks(text) {
  let s = tidy(text).replace(/\n/g, ' '); if (/\([a-e]\)|\bi{1,3}\)/i.test(s) && !/^\([a-e]\)[^()]*$/i.test(s) || /(^|\s)A[.)]\s.*\sB[.)]\s/.test(s)) return null;
  let dp = null, sf = null; s = s.replace(/[,;]?\s*(?:\b(?:correct|giving|give|leaving)\b[^.]*?)?(?:\bto\b)?\s*\(?\b(\d+|one|two|three|four)\s*(d\.?p\.?|decimal places?|s\.?f\.?|significant figures?)\)?/gi, (m, n, k) => { const v = { one: 1, two: 2, three: 3, four: 4 }[String(n).toLowerCase()] || +n; if (/^d/i.test(k)) dp = v; else sf = v; return ' '; });
  if (/\b(if|given|when|where|hence|and find|sum of|product of|difference)\b/i.test(s)) return null;
  const m = [...s.matchAll(VERB)], last = m[m.length - 1], verb = last ? last[0].toLowerCase() : ''; let body = noise(last ? s.slice(last.index + last[0].length) : s).replace(/[:.?]+\s*$/, '').replace(/^\s*[.:]\s+/, '').replace(/^[\s:,]+/, '').replace(/^x\s*(?:if|in|:)\s*/i, '').replace(/^([a-z])\s+(?=[^=]*\d_\1[^=]*=|[^=]*=[^=]*\d_\1)/, '').trim();   /* "Find x 21_x = 9": the first x only names it */
  if (!body || /[a-z]{4,}/i.test(body.replace(/cosec|sqrt|cbrt/gi, '')) || /[<>≤≥≠]/.test(body)) return null;
  const eqs = body.split(/\s*[,;]\s*|\s+and\s+/).filter(Boolean), kind = /^factor/.test(verb) ? 'factorise' : verb === 'expand' ? 'expand' : verb === 'simplify' ? 'simplify' : 'value';
  if (eqs.every(e => (e.match(/=/g) || []).length === 1)) { const rows = eqs.map(row); return rows.every(Boolean) && eqs.length < 4 ? { kind: 'solve', rows, dp, sf } : null; } if (body.includes('=')) return null;
  const r = row(body); return r ? { kind, rows: [r], dp, sf } : null;
}

/* his lines, last page first to last, without the question; and the answer among them: what he boxed, or his last line of maths */
export function hisLines(docs) { return docs.flatMap(d => pageLines(own(d)).sort((a, b) => a.y - b.y || a.x - b.x).map(l => ({ row: trim(l.row), boxed: l.ids.some(id => d.blocks[id].look && (d.blocks[id].look.box || d.blocks[id].look.under)) }))).filter(l => l.row.length); }
const own = d => { const order = d.order.filter(id => !d.blocks[id].ask); return { ...d, order, blocks: Object.fromEntries(order.map(id => [id, d.blocks[id]])) }; };
const hasEq = r => r.some(n => n.type === 'char' && '=≈'.includes(n.v)), wordy = r => /[a-z]{4,}/i.test(toText(r).replace(/sqrt|cosec|frac/gi, '')) || r.some(n => n.type === 'figure' || n.type === 'table');
const rhs = r => { let k = -1; r.forEach((n, i) => { if (n.type === 'char' && '=≈'.includes(n.v)) k = i; }); return trim(r.slice(k + 1)); };
const solved = r => { const b = trim(r.filter(n => !(n.type === 'char' && '∴⇒→'.includes(n.v)))); return b.length > 2 && b[0].type === 'char' && /^\p{L}$/u.test(b[0].v) && !b[0].sup && /^[=≈]$/.test((trim(b.slice(1))[0] || {}).v || '') && !rhs(b).some(n => n.type === 'char' && /^\p{L}$/u.test(n.v) && n.v !== 'π' && n.v !== b[0].v && !'ord'.includes(n.v) ); };
/* a letter left on the right (x = 2y) is not an answer; "or" and units are not letters */
const join = l => l.reduce((a, r) => (a.length ? [...a, ch(' '), ch('o'), ch('r'), ch(' '), ...r] : r), []), joinAnd = l => l.reduce((a, r) => (a.length ? [...a, ch(','), ch(' '), ...r] : r), []);
const verdict = rows => { try { const v = check(rows, {}); return v[v.length - 1] || { is: 'skip' }; } catch (e) { return { is: 'skip' }; } };
const places = r => { const m = [...toText(r).matchAll(/\d*\.(\d+)/g)]; return m.length ? Math.max(...m.map(x => x[1].length)) : 0; };
const strip = r => { const e = r.length && isC(r[r.length - 1], '.') ? r.slice(0, -1) : r; return trim(e); };

const COUNT = /^(₦?[−-]?\d[\d.]*(?: \d{3})*(?: \d+\/\d+|\/\d+)?%?) ([a-z][a-z²³/ ]*)$/i;
/* "A decrease of 20%": a number and which way it goes, up or down. He may write it in words, or -20%; 20% alone says no way */
const UP = /\b(increase[sd]?|rise[sn]?|rose|gain(?:s|ed)?|profit|up|more|higher|bigger)\b/i, DOWN = /\b(decrease[sd]?|falls?|fell|fallen|loss|lost|down|less|lower|smaller|reduc(?:tion|ed)|drop(?:s|ped)?)\b/i, way = t => (UP.test(t) === DOWN.test(t) ? 0 : UP.test(t) ? 1 : -1);
const TURN = /^(?:an? |it is an? )?(?:(?:overall |percentage )*([a-z]+)(?: of| by)? (₦?\d[\d.]*%?)|(₦?\d[\d.]*%?) ([a-z]+))$/i;
function turned(a, lines) {
  const m = TURN.exec(a.trim().replace(/\.$/, '')), dir = m ? way(m[1] || m[4]) : 0; if (!dir) return null; const key = m[2] || m[3], pc = /%/.test(key), l = [...lines].reverse().find(x => x.boxed) || lines[lines.length - 1], t = toText(plainly(l.row)).split(/[=≈]/).pop().trim();
  if (/\b(?:not|no|or)\b/i.test(t)) return NOTSURE(); const got = [...t.matchAll(/([−-]?)\s*₦?(\d+(?:\.\d+)?)\s*(%?)/g)]; if (got.length !== 1 || !!got[0][3] !== pc) return NOTSURE();
  const size = +key.replace(/[₦%]/g, ''), his = way(t), g = got[0]; if (/[a-z]{3,}/i.test(t) && !his) return NOTSURE(); if (Math.abs(+g[2] - size) > 1e-9 * Math.max(1, size)) return /\./.test(g[2]) || /[≈]/.test(toText(l.row)) ? NOTSURE() : { is: 'w', say: 'This is not the answer.' };
  if (his ? his === dir : g[1] ? dir < 0 : dir > 0) return { is: 'r' }; return his || g[1] ? { is: 'w', say: 'The number is right. Look whether it goes up or down.' } : NOTSURE('The number is right. Say whether it goes up or down.');
}
/* yes or no; an order of a matrix; an inequality; a matrix. null: the answer is none of these */
const one = r => { const s = trim(r); return s.length === 1 && s[0].type === 'char' && /^\p{L}$/u.test(s[0].v) && !s[0].sup; }, op = n => n.type === 'char' && '<>≤≥='.includes(n.v), isM = n => n.type === 'matrix' && n.open !== '|', cell = r => /^[−-]?(?:\d+(?:\.\d+)?|\(?\d+\)?\/\(?\d+\)?|√\d+|\p{L})$|^[−-]?\d+\p{L}$/u.test(toText(r).replace(/\s/g, ''));
const done = r => { const p = parts(r); return !!p && p.flat().every(q => { const s = [[]]; q.forEach(n => (op(n) ? s.push([]) : s[s.length - 1].push(n))); return s.length > 1 && s.some(one) && s.every(x => one(x) || !toText(x).match(/\p{L}/u)); }); };
function special(a, text, lines) {
  if (!a || /\n/.test(a)) return null; const end = lines[lines.length - 1], t = toText(end.row).trim(), yn = /^(yes|no)\.?$/i.exec(a.trim());
  if (yn) { const l = [...lines].reverse().map(x => /^(yes|no)\b/i.exec(toText(x.row).trim())).find(Boolean); return !l ? NOTSURE('It asks for yes or no. Write it on a line of its own.') : l[1].toLowerCase() === yn[1].toLowerCase() ? { is: 'r' } : { is: 'w', say: 'It is the other one. Look at your working again.' }; }
  const mm = /^(?:an? |it is an? )?(max|min)(?:imum)?(?: point)?\.?$/i.exec(a.trim());
  if (mm) { const l = [...lines].reverse().map(x => toText(x.row)).find(s => /\b(?:max|min)/i.test(s)), hi = l && /\bmax/i.test(l), lo = l && /\bmin/i.test(l); return !l || hi === lo || /\bnot\b/i.test(l) ? NOTSURE('It asks whether it is a maximum or a minimum. Write one of the two on a line of its own.') : hi === /^max/i.test(mm[1]) ? { is: 'r' } : { is: 'w', say: 'It is the other one. Look at the sign of the second derivative again.' }; }
  const by = /^(\d+) ?[×x] ?(\d+)$/; if (by.test(a.trim()) && /\border\b/i.test(text)) { const k = by.exec(a.trim()), m = [...lines].reverse().map(x => /(?:^|[=\s])(\d+)\s*(?:[×x]|by)\s*(\d+)\.?$/.exec(toText(x.row).trim())).find(Boolean); return !m ? NOTSURE('Write the order as rows × columns.') : m[1] === k[1] && m[2] === k[2] ? { is: 'r' } : { is: 'w', say: m[1] === k[2] && m[2] === k[1] ? 'The rows come first, then the columns.' : 'This is not the order.' }; }
  if (/[a-z]{4,}/i.test(a.replace(/sqrt/gi, ''))) return null; const k = row(a.trim()); if (!k) return null;
  if (ineq(k)) {
    const l = lines.filter(x => !wordy(x.row) && ineq(x.row)); if (!l.length) return NOTSURE('It asks for an inequality.'); const last = l[l.length - 1].row, want = done(k), names = r => [...new Set(toText(r).replace(/\b(?:or|and)\b/g, '').match(/\p{L}/gu) || [])].sort().join(''); if (names(last) !== names(k) && !(l.length > 1 && names(last).length < names(k).length)) return NOTSURE();
    const fit = r => { const v = verdict([k, r]); if (v.is === 'ok' && verdict([r, k]).is !== 'ok') return { is: 'maybe', part: true }; return want && v.is === 'ok' && !done(r) ? NOTSURE('It is right so far. Get the letter by itself.') : v.is === 'ok' ? { is: 'r' } : v; }, v = fit(last); if (v.is !== 'wrong' && v.is !== 'skip' && v.is !== 'maybe') return v;
    /* each part in a line of its own */ const ends = l.slice(-4).map(x => x.row); for (let n = 2; n <= ends.length; n++) { const w = ends.slice(-n); if (fit(joinAnd(w)).is === 'r') return { is: 'r' }; if (fit(join(w)).is === 'r') return NOTSURE('Both parts are right. Say whether it is one or the other, or both together.'); }
    if (v.part) return NOTSURE('This is only a part of the answer.');
    if (parts(last)?.length === 1 && parts(k)?.length === 2 && fit(join(parts(last)[0])).is === 'r') return NOTSURE('Both parts are right. Write "or" between them.'); return v.is === 'wrong' && end.row === last && (!want || done(last)) ? { is: 'w', say: 'This is not the answer.', ...(v.hint ? { say: 'This is not the answer. ' + v.hint } : {}) } : NOTSURE();
  }
  if (!k.some(isM)) return null; const eq = hasEq(k), l = [...lines].reverse().find(x => !wordy(x.row) && x.row.some(isM)); if (!l) return NOTSURE('It asks for a matrix.');
  if (eq) { const v = verdict([k, l.row]); return hasEq(l.row) && toText(l.row).replace(/\s/g, '') === toText(k).replace(/\s/g, '') ? { is: 'r' } : v.is === 'wrong' ? NOTSURE() : NOTSURE('Compare it with the answer, then mark it yourself.'); }
  const his = hasEq(l.row) ? rhs(l.row) : l.row, v = verdict([k, [ch('='), ...his]]), plain = r => { const m = r.filter(isM); return m.length === 1 && Array.from({ length: m[0].rows * m[0].cols }, (_, i) => m[0][`m${Math.floor(i / m[0].cols)}${i % m[0].cols}`] || []).every(cell); };
  if (v.is === 'ok') return !plain(his) || his.length > 1 && k.length === 1 ? NOTSURE('It is equal, but it is not worked out yet.') : { is: 'r' }; return v.is === 'wrong' && l === end ? { is: 'w', say: /order/.test(v.say) ? 'The order of this matrix is not right.' : 'This is not the answer. ' + (v.hint || '') } : NOTSURE();
}
const A0 = t => asks(t) || {};
/* an area or a volume, "24.1 cm²": the number is marked without its unit, and the unit by itself */
const SIZE = /^([^,;=]*[\dπ)])\s*(mm|cm|km|m)\s*(?:\^?([23])|([²³]))$/, power = m => m[3] || (m[4] === '³' ? '3' : '2');
const unitAt = r0 => { let r = r0, low = ''; if (r.length > 2 && isC(r[r.length - 2], '^') && /^[23]$/.test(r[r.length - 1].v || '')) { low = r[r.length - 1].v === '2' ? '²' : '³'; r = r.slice(0, -2); } const m = /(?:^|[\s\dπ)])(mm|cm|km|m)([²³]?)$/.exec(toText(r).trim()); if (m && low) m[2] = low; if (!m) return null; let k = r.length; while (k && gap(r[k - 1])) k--; if (isC(r[k - 1], '²') || isC(r[k - 1], '³')) k--; k -= m[1].length; const l = trim(r.slice(0, k)); return l.length && r.slice(k, k + m[1].length).map(n => n.v).join('') === m[1] ? { row: l, unit: m[1], pow: m[2] === '²' ? '2' : m[2] === '³' ? '3' : '1' } : null; };
/* an answer that is a rounded number, held against what he has when it is not the same number: 101.1 where the answer is 101 to 3 significant
   figures is not wrong, only not rounded as it was asked; 137 or 136.7 are both right when nothing was said about rounding; 37 for 36.9 is too far */
const NUMB = /^(?:[^=≈]*[=≈])?\s*₦?\s*([−-]?\d[\d ]*(?:\.\d+)?)\s*(°|%|(?:mm|cm|km|m)(?:\^?[23]|[²³])?)?\s*\.?$/;
function nearly(q, end) {
  const a = NUMB.exec((q.a || '').trim()), t = toText(end).split(/[=≈]/).pop().trim(), h = NUMB.exec(t); if (!a || !h) return null; const u = x => (x || '').replace('^', '').replace('²', '2').replace('³', '3'); if (h[2] && u(h[2]) !== u(a[2])) return null;
  const n = x => x.replace(/ /g, '').replace('−', '-'), A = n(a[1]), H = n(h[1]), after = x => (x.split('.')[1] || '').length, d = +H - +A, text = `${q.lead || ''} ${q.t}`; if (!d) return null;
  if (after(A) && after(H) < after(A)) { const f = H.replace(/^-/, '').replace('.', '').replace(/^0+/, '').length; return f > 1 && Math.abs(d) <= .5 * 10 ** -after(H) + 1e-9 ? NOTSURE('It is close to the answer, but not the same. Look at how far you rounded.') : null; }
  if (after(A) || !after(H)) return null;
  const sf = /\b(\d|one|two|three|four)\s*(?:s\.?f\b|significant figures?)/i.exec(text), to = /nearest\s+(?:whole number|10{0,5}\b|(?:square |cubic )?[a-z]+)/i.exec(text), digits = A.replace(/^-/, '').length, k = sf ? { one: 1, two: 2, three: 3, four: 4 }[sf[1].toLowerCase()] || +sf[1] : 0;
  const step = sf ? 10 ** Math.max(0, digits - k) : to ? +(/\d+/.exec(to[0]) || [1])[0] : list(q.steps).some(s => toText(row(String(s[0])) || []).replace(/ /g, '').split('≈').slice(1).some(x => x.replace(/[^\d.].*$/, '') === A)) ? 1 : 0;
  if (!step || Math.abs(d) > step / 2 + 1e-9) return null; return !sf && !to ? { is: 'r' } : NOTSURE(sf ? `It asks for ${k} significant figure${k === 1 ? '' : 's'}. Look at your answer again.` : `It asks for the answer ${to[0].replace(/^nearest/i, 'to the nearest')}. Look at your answer again.`);
}
const list = l => (Array.isArray(l) ? l : []);
/* 36°52′ is what the printed tables give for 36.9° */
function minutes(q, end) {
  const a = /^(?:[^\d=]*=\s*)?(\d+(?:\.(\d+))?)\s*°$/.exec((q.a || '').trim()), h = a && /(?:^|[=≈]\s*)(\d+)\s*°\s*([0-5]?\d(?:\.\d+)?)\s*(?:′|'|’)\s*\.?$/.exec(toText(end).trim()); if (!h) return null;
  return Math.abs(+h[1] + h[2] / 60 - a[1]) <= (a[2] ? .5 * 10 ** -a[2].length : 0) + .5 / 60 + 1e-9 ? { is: 'r' } : { is: 'w', say: 'This is not the answer.' };
}
export function mark(q, docs) {
  { const l = hisLines(docs), e = [...l].reverse().find(x => x.boxed) || l[l.length - 1], m = e && minutes(q, e.row); if (m) return m; }
  const v = markAll(q, docs); if (v.is !== 'w' || !q.a) return v; const lines = hisLines(docs), end = [...lines].reverse().find(l => l.boxed) || lines[lines.length - 1]; return end && nearly(q, strip(plainly(end.row))) || v;
}
function markAll(q, docs) {
  const lines = hisLines(docs).map(l => ({ ...l, row: strip(plainly(l.row)) })); if (!lines.length) return NOTSURE('There is no working on this page.');
  /* a rate, "36π cm²/s": the number without its unit; the unit, when he wrote one, has to be the same */
  const flat = s => s.replace(/\^?2|²/g, '²').replace(/\^?3|³/g, '³').replace(/\s/g, ''), RATE = /\s*((?:mm|cm|km|m)(?:\^?[23]|[²³])?\s*\/\s*(?:sec|s|min|h)(?:\^?2|²)?)\.?$/, rt = q.a && RATE.exec(q.a.trim());
  if (rt && (/π/.test(q.a) || /[23²³]\s*\//.test(rt[1]))) {
    let other = false; const l = lines.map((x, i) => { let k = x.row.length - 1; while (k > 0 && !RATE.test(' ' + toText(x.row.slice(k)))) k--; if (k <= 0) return x; while (k > 0 && x.row[k - 1].type === 'char' && /^[ckm]$/.test(x.row[k - 1].v) && /^\s*[ckm]?m/.test(toText(x.row.slice(k - 1)))) k--; const u = RATE.exec(' ' + toText(x.row.slice(k))); if (!u) return x; if (i === lines.length - 1 && flat(u[1]) !== flat(rt[1])) other = true; return { ...x, row: trim(x.row.slice(0, k)) }; });
    if (l.some(x => !x.row.length)) return NOTSURE(); const v = markLines({ ...q, a: q.a.trim().slice(0, rt.index) }, l); return other && v.is === 'r' ? NOTSURE('The number is right. Look at your unit again.') : other ? NOTSURE() : v.is === 'w' ? { is: 'w', say: 'This is not the answer.' } : v;
  }
  const size = q.a && SIZE.exec(q.a.trim()); if (!size || /[a-z]/i.test(size[1].replace(/sqrt/g, ''))) return markLines(q, lines);
  const end = [...lines].reverse().find(l => l.boxed) || lines[lines.length - 1], u = unitAt(end.row), v = markLines({ ...q, a: size[1] }, lines.map(l => { const w = unitAt(l.row); return w ? { ...l, row: w.row } : l; }));
  if (v.is === 'w') v.say = 'This is not the answer.';
  if (!u || u.unit === size[2] && u.pow === power(size)) return v;
  if (u.unit !== size[2]) return NOTSURE('Your unit is not the one of the answer. Compare the two, then mark it yourself.');
  return v.is === 'r' ? NOTSURE(`The number is right. ${power(size) === '2' ? 'An area' : 'A volume'} is in ${size[2]}${power(size) === '2' ? '²' : '³'}.`) : v;
}
function markLines(q, lines) {
  const text = (q.lead ? q.lead + ' ' : '') + q.t, opt = /^\(?([A-E])[.)]?$/i.exec((q.a || '').trim());
  if (q.a && (setty(q.a) || opt && setty(text))) { const v = markSets(q.a, text, lines.map(l => toText(l.row))); if (v) return v.say || v.is !== 'u' ? v : NOTSURE(); }
  if (!q.a && setty(text)) return NOTSURE();
  if (opt) { const l = [...lines].reverse().map(x => /^(?:ans(?:wer)?\s*[:=]?\s*)?\(?([A-E])[.)]?$/i.exec(toText(x.row).trim())).find(Boolean); return !l ? NOTSURE('Write the letter of your answer on a line of its own.') : l[1].toUpperCase() === opt[1].toUpperCase() ? { is: 'r' } : { is: 'w', say: 'That is not the right option.' }; }
  if (q.a && !/\n/.test(q.a) && (/[a-z]{3,}/i.test(q.a) || !q.a.includes('=') || /^[A-Z]{2}\s*=.*,/.test(q.a.trim()))) { const v = several(q.a, text, lines.map(l => toText(l.row)), t => { try { const c = calcRow(row(t), { deg: true, quick: true }); return c.error ? NaN : c.value.n; } catch (e) { return NaN; } }); if (v) return v; }
  const boxed = lines.filter(l => l.boxed && !wordy(l.row)), maths = lines.filter(l => !wordy(l.row)), pool = boxed.length ? boxed : maths;
  if (q.a && !boxed.length && !/\n/.test(q.a) && !/[a-z]{4,}/i.test(q.a.replace(/sqrt/gi, ''))) { const k = row(q.a.trim()); const end = lines[lines.length - 1], n = k && !hasEq(k) && wordy(end.row) ? said(end.row) : null; if (n !== null) { const v = verdict([k, [ch('='), ...row(n)]]).is; if (v === 'ok') return { is: 'r' }; if (v === 'wrong') { const h = maths.length ? hold([k], 'value', maths, A0(text), null) : null; return (!h || h.is === 'w') && /(?:\b(?:is|are)|=)\s*[−-]?\d/.test(toText(end.row)) ? { is: 'w', say: 'This is not the answer.' } : NOTSURE(); } } }
  /* "420 bottles", "₦36 000 each", "13 1/3 days": a number and what it counts. His number is held against it, with his own words or none */
  const own_ = special(q.a, text, lines); if (own_) return own_;
  const T = q.a && !/\n/.test(q.a) && COUNT.exec(q.a.trim());
  const turn = q.a && !/\n/.test(q.a) ? turned(q.a, lines) : null; if (turn) return turn;
  if (T && /[a-z]{3,}/i.test(T[2])) {
    const e = lines[lines.length - 1].row, t = toText(plainly(e)).trim(), m = /^(?:.*[=≈])?\s*([−-]?\d[\d.]*(?:\s+\d+\/\d+|\/\d+)?%?)\s*([a-z²³/ ]*?)$/i.exec(t.replace(/\((\d+)\)\/\((\d+)\)/g, '$1/$2')), k = row(T[1]), his = hasEq(e) ? rhs(e) : e, cutAt = his.findIndex(n => n.type === 'char' && /^\p{L}$/u.test(n.v)), n = trim(cutAt < 0 ? his : his.slice(0, cutAt));
    if (!m || !n.length) { if (wordy(e) || !k) return NOTSURE(); } else {
      const v = verdict([k, [ch('='), ...n]]).is, w = m[2].trim().toLowerCase(), one = s => s.toLowerCase().trim().replace(/s\b/g, ''), other = w && one(w) !== one(T[2]);
      if (other || v !== 'ok' && v !== 'wrong') return NOTSURE(); if (v === 'ok') return { is: 'r' }; if (/^\d+$/.test(T[1]) && /\./.test(toText(n)) && Math.abs(+toText(n) - +T[1]) < 1) return NOTSURE('You are nearly there: the answer counts something, so it is a whole number.'); return /second|minute|hour|day|week|month|year/i.test(T[2]) ? NOTSURE() : { is: 'w', say: 'This is not the answer.' };
    }
  }
  if (!pool.length) return NOTSURE();
  const A = asks(text);
  /* an equation is asked for (from its roots, or put in order): his last equation must say the same as the one that came with it */
  if (q.a) { const k = row(q.a.trim()); if (k && !/\n/.test(q.a) && hasEq(k) && !solved(k) && !/\bor\b|,/.test(q.a)) return equation(k, pool, text); }
  if (q.a) { const key = q.a.split(/\s*\n\s*/).map(row).filter(Boolean); if (!key.length || /[a-z]{4,}/i.test(q.a.replace(/sqrt/gi, ''))) return NOTSURE(); return hold(key, hasEq(key[0]) ? 'solve' : 'value', pool, A || {}, null); }
  if (!A) return NOTSURE(); return hold(A.rows, A.kind, pool, A, text);
}
function equation(key, pool, text) {
  /* dy/dx is asked for: he may write dy/dx, y′ or f′(x) before it, or only what it is */
  if (slopeLine(key)) { const h = pool[pool.length - 1].row; if (slopeLine(h) || !hasEq(h)) { const v = verdict([rhs(key), [ch('='), ...rhs(h)]]); return v.is === 'ok' ? { is: 'r' } : v.is === 'wrong' ? { is: 'w', say: 'This is not the answer.' } : NOTSURE(); } }
  const l = [...pool].reverse().find(x => hasEq(x.row)); if (!l) return NOTSURE('It asks for an equation.'); const v = verdict([key, l.row]); if (v.is === 'wrong' || v.is === 'lost' || v.is === 'extra') return { is: 'w', say: 'This is not the same equation.' };
  if (v.is !== 'ok') return NOTSURE(); const end = rhs(l.row); if (/in the form a?x\^2/i.test(text) && (toText(end).trim() !== '0' || l.row.some(n => n.type === 'paren' || isC(n, '(')))) return NOTSURE('It is right so far. Open every bracket and bring everything to one side.'); return { is: 'r' };
}
/* an answer said in words, "the width is 5 cm" or "speed = 30 km/h": its number, when it has only one */
const said = r => { const m = toText(r).match(/[−-]?\d+(?:\.\d+)?/g) || []; return m.length === 1 ? m[0] : null; };
/* "to 2 significant figures", held against the sum itself */
function figures(sum, end, sf) {
  const val = r => { try { const v = calcRow(r, { deg: true, quick: true }); return v.error ? NaN : v.value.n; } catch (e) { return NaN; } }, x = val(sum), y = val(end), near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));
  if (!Number.isFinite(x) || !Number.isFinite(y)) return NOTSURE(); const say = NOTSURE(`It asks for ${sf} significant figure${sf === 1 ? '' : 's'}. Look at your answer again.`);
  if (near(y, +x.toPrecision(sf))) return near(x, y) && toText(end).replace(/\s/g, '') === toText(sum).replace(/\s/g, '') ? NOTSURE() : /[+×÷]/.test(toText(end).replace(/×\s*10/, '')) ? NOTSURE('It is equal, but it is not worked out yet.') : { is: 'r' };
  for (let k = 1; k < 12; k++) if (near(y, +x.toPrecision(k))) return say; return near(x, y) ? say : { is: 'w', say: 'This is not equal to the question.' };
}
function hold(rows, kind, pool, A, asked) {
  const last = pool[pool.length - 1].row, fine = r => { const p = places(r); if (A.dp !== null && A.dp !== undefined && p && p !== A.dp) return NOTSURE(`It asks for ${A.dp} decimal place${A.dp === 1 ? '' : 's'}. Look at your answer again.`); return { is: 'r' }; };
  if (kind === 'solve') {
    const ends = []; for (let i = pool.length - 1; i >= 0 && solved(pool[i].row) && ends.length < 4; i--) ends.unshift(pool[i].row);
    if (!ends.length) { if (solved(last) || hasEq(last)) return NOTSURE('It does not end with an answer, such as x = 2.'); return NOTSURE(); }
    const names = new Set(ends.map(r => (r.find(n => n.type === 'char' && /^\p{L}$/u.test(n.v)) || {}).v)), many = rows.length > 1 || names.size > 1;
    if (many) {
      const vars = [...new Set(rows.flat().filter(n => n.type === 'char' && /^\p{L}$/u.test(n.v)).map(n => n.v))];
      for (let k = 1; k <= ends.length; k++) {
        const all = joinAnd(ends.slice(-k)), got = toText(all); if (!vars.every(x => new RegExp(`${x}\\s*[=≈]`).test(got))) continue;
        /* every equation has to be true for his values, each looked at by itself */
        if (rows.some(r => verdict([r, all]).is === 'wrong')) return { is: 'w', say: 'These values do not fit the question.' }; if (verdict([...rows, all]).is === 'ok') return fine(last);
      }
      return NOTSURE('It needs a value for every letter in the question.');
    }
    let v = null; for (let k = 1; k <= ends.length; k++) { const t = verdict([rows[0], join(ends.slice(-k))]); if (t.is === 'ok') return fine(last); if (!v || v.is === 'lost') v = t; }
    if (v.is === 'lost' && ends.length === 1 && based(rows[0]).some(q => typeof q.base === 'string') && !/[−-]/.test(toText(ends[0]))) return fine(last);   /* a base is above 0: the other root is left out rightly */
    if (v.is === 'lost') return { is: 'w', say: 'One of the answers is missing.' }; if (v.is === 'extra') return { is: 'w', say: 'There is one answer too many.' }; if (v.is === 'wrong') return { is: 'w', say: 'This answer does not fit the question.' }; return NOTSURE();
  }
  const end = hasEq(last) ? rhs(last) : last; if (!end.length) return NOTSURE(); if (A.sf && asked !== null) return figures(rows[0], end, A.sf);
  /* a number with a base: his answer has to stand in the same base, as one number */
  const own = l => l.length === 1 && !l[0].from && l[0], K = based(rows[0]), H = based(end), one = own(H) && H[0].to === end.length;
  const ten = l => l.every(q => q.base === 10); if ((K.length || H.length) && !(ten(K) && ten(H)) && verdict([rows[0], [ch('='), ...end]]).is === 'ok' && !(K.length && one && K.every(q => q.base === H[0].base))) return NOTSURE(K.length ? 'It is equal, but look at the base the question asks for.' : 'It is equal, but the answer is asked for in base ten.');
  const v = verdict([rows[0], [ch('='), ...end]]);
  if (v.is === 'wrong') return { is: 'w', say: 'This is not equal to the question.' }; if (v.is !== 'ok') return NOTSURE(); if (asked === null) return fine(end);
  /* it is equal: but is it what was asked for? */
  const same = toText(end).replace(/\s/g, '') === toText(rows[0]).replace(/\s/g, ''); if (same) return NOTSURE('That is the question itself. Take it a step further.');
  const brackets = end.some(n => n.type === 'paren'), outside = end.some((n, i) => i && n.type === 'char' && '+−-'.includes(n.v)), letters = r => /\p{L}/u.test(toText(r).replace(/sqrt|π/g, ''));
  if (kind === 'factorise') return outside || !brackets && letters(end) ? NOTSURE('It is equal, but it is not in factors yet.') : { is: 'r' }; if (kind === 'expand') return brackets ? NOTSURE('It is equal, but it still has brackets.') : { is: 'r' };
  if (letters(rows[0])) return NOTSURE('It is equal to the question. See whether it can go any simpler, then mark it.');
  if (/[+×÷]|\d\s*−/.test(toText(end).replace(/^−/, '')) && kind === 'value' && !/√|sqrt|π/.test(toText(end))) return NOTSURE('It is equal, but it is not worked out yet.'); return fine(end);
}
