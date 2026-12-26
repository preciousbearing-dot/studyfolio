/* Check my working, the thinking behind it: does each line of a piece of working follow from the lines above it? No drawing here, nothing is
   written, and an answer is never told: only which line to look at, and what kind of slip it looks like.
     check(rows, { deg, soft, ask }) → one verdict for each row: { is, say, hint }
       first   the line he starts from               ok     it follows (say tells when it was rounded)
       wrong   it cannot follow from the line above  lost   an answer the line above had is gone
       extra   it lets in an answer the line above did not have
       maybe   it does not follow, but may be a second equation he was given
       skip    not checked, and why
   Two equations agree when they are true for the same values: each is solved here by itself, by numbers, and the answers compared. */
import { calcRow, isBar } from './calc.js';
import { setLines, setText } from './setalg.js';
import { given, stated } from './given.js';
import { mathify } from './mathify.js';
import { matrixLines, dets } from './matrices.js';
import { ineqLines, ineq, lineKey } from './ineq.js';
import { calcLines, calculus, rateIn, limits } from './calculus.js';
import { worded, namesFor, saidIn, unitLetters, changeOf } from './worded.js';

const LET = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZθαβγλμφбвгдёзийклмнпртуфцчшщъыьэюя'], isC = (n, v) => !!n && n.type === 'char' && n.v === v, gap = n => n.type === 'space' || isC(n, ' '), C = v => ({ type: 'char', v, mode: 'math' });
const trim = r => { let i = 0, j = r.length; while (i < j && gap(r[i])) i++; while (j > i && gap(r[j - 1])) j--; return r.slice(i, j); };
const lone = r => r.length === 1 && !r[0].sup;   /* x by itself, not x² */
const V = n => ({ n, x: null }), LEAD = '∴⇒⟹→', EQ = '=≈';
const cut = (r, f) => { const o = [[]]; r.forEach((n, i) => { if (f(n, i)) o.push([]); else o[o.length - 1].push(n); }); return o.map(trim); };
const deep = (r, f) => r.some(n => f(n) || Object.values(n).some(v => Array.isArray(v) && deep(v, f)));
const swap = (r, f) => r.map(n => { const m = f(n); if (m !== n) return m; const o = { ...n }; for (const k in o) if (Array.isArray(o[k])) o[k] = swap(o[k], f); return o; });

/* the numbers with a point in a row, one by one: f(text) gives other text to stand there, or null to leave it */
const lits = (r, f) => { const out = []; let i = 0; const dig = n => !!n && n.type === 'char' && /^[\d.]$/.test(n.v); while (i < r.length) { if (dig(r[i])) { let j = i, t = ''; while (dig(r[j])) { t += r[j].v; j++; if (r[j - 1].sup || r[j - 1].sub) break; } const q = /^\d*\.\d+$/.test(t) ? f(t) : null, end = r[j - 1]; const up = n => (n.sup ? { ...n, sup: lits(n.sup, f) } : n);   /* 10^0.6776: the rounded number is up in the power */
    if (q === null || q === undefined) out.push(...r.slice(i, j).map(up)); else { const u = t[0] !== '.' ? q : /^0?\./.test(q) ? q.replace(/^0/, '') : t, m = [...u].map(C);   /* .5386 after a bar number stays without its 0 */ if (end.sup) m[m.length - 1].sup = up(end).sup; if (end.sub) m[m.length - 1].sub = end.sub; out.push(...m); } i = j; continue; } const n = { ...r[i] }; for (const k in n) if (Array.isArray(n[k])) n[k] = lits(n[k], f); out.push(n); i++; } return out; };
const half = t => .5 * 10 ** -t.split('.')[1].length, sig = t => t.replace('.', '').replace(/^0+/, '').length, PIS = [22 / 7, 3.142, 3.14, 3.1416], hasPi = r => deep(r, n => isC(n, 'π'));

/* 5 2/3 is five and two thirds here (the calculator reads a product) */
const whole = r => r.length > 0 && r.every(n => n.type === 'char' && /^\d$/.test(n.v) && !n.sup && !n.sub), val = r => +r.map(n => n.v).join('');
const mix = r => { const out = []; r = r.map(n => { const m = { ...n }; for (const k in m) if (Array.isArray(m[k])) m[k] = mix(m[k]); return m; }); for (let i = 0; i < r.length; i++) { const n = r[i]; if (n.type === 'frac' && !n.sup && whole(n.num || []) && whole(n.den || []) && val(n.num) < val(n.den)) { let j = out.length; while (j && gap(out[j - 1])) j--; let k = j; while (k && out[k - 1].type === 'char' && /^\d$/.test(out[k - 1].v) && !out[k - 1].sup && !out[k - 1].sub) k--; if (k < j && !(k && isC(out[k - 1], '.'))) { out.push({ type: 'paren', open: '(', close: ')', body: [...out.splice(k), C('+'), n] }); continue; } } out.push(n); } return out; };
/* how a school writes a number, put as the calculator reads it: ₦900 is 900, 54 600 is 54600, 1011_2 is 11, 0.11_2 is 3/4 and 23_x is 2x + 3 */
const D = n => !!n && n.type === 'char' && /^\d$/.test(n.v), bare = n => !n.sup && !n.sub;
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹', raised = n => !!n && n.type === 'char' && (n.v === '⁻' || RAISED.includes(n.v) && n.v.length === 1);
/* x² typed with a raised figure is x with a power; after 3/x or m/s made into a fraction it belongs to what is below the line */
const lift = r => { if (!r.some(raised)) return r; const out = []; for (let i = 0; i < r.length; i++) { const b = out[out.length - 1]; if (!raised(r[i]) || !b || b.sup || b.type === 'space' || b.type === 'char' && !/^[\p{L}\d]$/u.test(b.v)) { out.push(r[i]); continue; } const sup = []; while (raised(r[i])) { sup.push(C(r[i].v === '⁻' ? '−' : String(RAISED.indexOf(r[i].v)))); i++; } i--; const d = b.type === 'frac' && b.den, e = d && d[d.length - 1]; out[out.length - 1] = e && e.type === 'char' && !e.sup ? { ...b, den: [...d.slice(0, -1), { ...e, sup }] } : { ...b, sup }; } return out; };
/* 9C7 and 6P2 are numbers here: written out, so that the C is no letter and 9C7 = 36, 9C2 = 36 are two true lines */
const counted = r => { const out = []; for (let i = 0; i < r.length; i++) { const n = r[i]; let a = out.length, b = i + 1; while (a && D(out[a - 1]) && bare(out[a - 1])) a--; while (D(r[b]) && bare(r[b])) b++; if (!(isC(n, 'C') || isC(n, 'P')) || !bare(n) || a === out.length || b === i + 1 || D(r[b]) || isC(out[a - 1], '.') || isC(r[b], '.')) { out.push(n); continue; }
  const N = +out.slice(a).map(q => q.v).join(''), K = +r.slice(i + 1, b).map(q => q.v).join(''); if (N > 200 || K > N) { out.push(n); continue; } let v = 1n; for (let k = 0; k < K; k++) v *= BigInt(N - k); if (n.v === 'C') for (let k = 2; k <= K; k++) v /= BigInt(k); out.splice(a); out.push({ type: 'paren', open: '(', close: ')', body: [...String(v)].map(C) }); i = b - 1; } return out; };
export function plainly(r0) {   /* the naira sign, the spaces between thousands, and raised figures */
  const r = counted(lift(r0)), s = r.filter(n => !isC(n, '₦')).map(n => { const m = { ...n }; for (const k in m) if (Array.isArray(m[k])) m[k] = plainly(m[k]); return m; }), out = [];
  for (let i = 0; i < s.length; i++) { if (gap(s[i]) && [1, 2, 3].every(k => D(s[i + k])) && !D(s[i + 4]) && s.slice(i + 1, i + 3).every(bare)) { let k = out.length; while (k && D(out[k - 1]) && bare(out[k - 1])) k--; const w = out.length - k; if (w > 0 && w < 4 && !isC(out[k - 1], '.')) { let j = k; while (j && D(out[j - 1])) j--; out.push(s[i + 1], s[i + 2], s[i + 3]); i += 3; while (gap(s[i + 1] || {}) && [2, 3, 4].every(q => D(s[i + q])) && !D(s[i + 5])) { out.push(s[i + 2], s[i + 3], s[i + 4]); i += 4; } continue; } } out.push(s[i]); }
  return out;
}
/* the numbers with a base in a row: [{ from, to, digits, base }]; base is a number, or a letter that is looked for */
export function based(r) {
  const out = []; r.forEach((n, i) => { if (!D(n) || !n.sub || !n.sub.length || !n.sub.every(q => q.type === 'char')) return; const b = n.sub.map(q => q.v).join(''), base = /^([2-9]|10)$/.test(b) ? +b : /^\p{L}$/u.test(b) ? b : null; if (!base) return;
    let k = i; while (k && (D(r[k - 1]) || isC(r[k - 1], '.')) && bare(r[k - 1])) k--; const digits = r.slice(k, i + 1).map(q => q.v).join(''); if (!/^\d+(\.\d+)?$/.test(digits) || typeof base === 'number' && [...digits].some(c => c !== '.' && +c >= base) || typeof base === 'string' && digits.includes('.')) return; out.push({ from: k, to: i + 1, digits, base }); }); return out;
}
const chars = t => [...String(t)].map(C), unbase = r => {
  const s = r.map(n => { const m = { ...n }; for (const k in m) if (Array.isArray(m[k]) && k !== 'sub') m[k] = unbase(m[k]); return m; }), l = based(s); if (!l.length) return s; const out = []; let at = 0;
  for (const q of l) { out.push(...s.slice(at, q.from)); at = q.to; const end = s[q.to - 1], [a, f = ''] = q.digits.split('.'); let body;
    if (typeof q.base === 'string') body = [...a].flatMap((c, i) => { const p = a.length - 1 - i, x = { ...C(q.base), ...(p > 1 ? { sup: chars(p) } : {}) }; return [...(i ? [C('+')] : []), C(c), ...(p ? [C('×'), x] : [])]; });
    else { const v = [...a + f].reduce((t, c) => t * BigInt(q.base) + BigInt(c), 0n), d = BigInt(q.base) ** BigInt(f.length); body = f ? [{ type: 'frac', num: chars(v), den: chars(d) }] : chars(v); }
    out.push({ type: 'paren', open: '(', close: ')', body, ...(end.sup ? { sup: end.sup } : {}) }); }
  return [...out, ...s.slice(at)];
};
/* y₂ and x̄ are letters of their own: each is given one that nobody types */
const SPARE = [...'бвгдёзийклмнпртуфцчшщъыьэюя'];
const named = (r, book) => { const own = (k, n) => { if (!book.has(k)) { if (book.size >= SPARE.length) return n; book.set(k, SPARE[book.size]); } const m = { ...n, type: 'char', v: book.get(k), mode: 'math' }; delete m.sub; return m; }; const out = []; r.forEach((n, i) => { const l = n.type === 'char' && /^\p{L}$/u.test(n.v), log = l && n.v === 'g' && isC(r[i - 1], 'o') && isC(r[i - 2], 'l'); if (l && !log && n.sub && n.sub.length && n.sub.every(q => q.type === 'char')) return out.push(own(n.v + '_' + n.sub.map(q => q.v).join(''), n)); if (n.type === 'accent' && !isBar(n) && (n.body || []).length === 1 && n.body[0].type === 'char') return out.push(own(n.body[0].v + '~' + (n.kind || n.mark || n.form || ''), { sup: n.sup })); if (isC(n, '\u0304') && out.length) return out.push(own(out[out.length - 1].v + '~bar', out.pop())); const m = { ...n }; for (const k in m) if (Array.isArray(m[k]) && k !== 'sub') m[k] = named(m[k], book); out.push(m); }); return out.map(n => { if (n.sup === undefined) delete n.sup; return n; }); };

export function check(rows, o = {}) {
  let r; const it = steps(rows, o); do r = it.next(); while (!r.done); return r.value;
}
/* the same a line at a time, for the page: it stops after each so that his keys are never held up */
export function* steps(rows, o = {}) {
  const book = new Map(), put = r => mix(named(unbase(plainly(r)), book)), st = o.ask ? stated(o.ask) : { list: [] };   /* what stands in the question itself: its equations, inequalities, matrices */
  const asked = st.list.map(x => { try { return { kind: x.kind, plain: st.plain, row: put(mathify(x.t) || [...x.t].map(v => (v === ' ' ? { type: 'space' } : C(v)))) }; } catch (e) { return null; } }).filter(x => x && !(x.kind === 'e' && calculus(x.row)));
  const rt = o.ask ? rateIn(o.ask) : null; let given_ = null; try { given_ = rt && put(mathify(rt)); } catch (e) { given_ = null; }
  return yield* lineByLine(rows.map(put), { ...o, rate: given_ }, asked);
}
function* lineByLine(rows, o, asked = []) {
  let PI = 0, seen = new WeakMap(); const piRow = r => { if (!PI) return r; let q = seen.get(r); if (!q) { q = swap(r, n => (isC(n, 'π') ? { ...n, v: 'ж' } : n)); seen.set(r, q); } return q; };
  let deg = o.deg !== false; const run = (r, vals) => calcRow(piRow(r), { deg, turns: true, quick: true, vars: Object.fromEntries(Object.entries(PI ? { ...vals, ж: PI } : vals).map(([k, n]) => [k, V(n)])) }), num = (r, vals) => { const q = run(r, vals); return q.error || !Number.isFinite(q.value.n) ? NaN : q.value.n; };
  /* a unit at the end of a side (5 cm, 12 m²) is set apart: it is not letters */
  const UNITS = ['cm', 'mm', 'km', 'kg', 'mg', 'ml', 'm', 'g', 's', 'h', 'N'];
  function unit(r) { for (const u of UNITS) { const k = r.length - u.length; if (k < 1 || ![...u].every((c, i) => isC(r[k + i], c) && !r[k + i].sub && (i === u.length - 1 || !r[k + i].sup))) continue; const b = r[k - 1]; if (!(gap(b) || u.length > 1 && b.type === 'char' && /\d/.test(b.v))) continue; const q = r[r.length - 1].sup, e = q ? q.map(n => n.v).join('') : ''; if (q && !/^[23]$/.test(e)) continue; const rest = trim(r.slice(0, k)); if (rest.length && !(rest[rest.length - 1].type === 'char' && '+−-×÷='.includes(rest[rest.length - 1].v))) return { row: rest, u: u + e }; } return { row: r, u: '' }; }
  /* words, not maths: four letters or more in a row that are no function's name */
  const words = r => { let run_ = ''; for (const n of [...r, C(' ')]) { if (n.type === 'char' && /^\p{L}$/u.test(n.v)) { run_ += n.v; continue; } if (run_.replace(/cosec|sin|cos|tan|log|sec|cot|ln|π/g, '').length > 3) return true; run_ = ''; } return false; };
  /* the letters of a side, or null when it cannot be read */
  const lettersOf = r => { const here = LET.filter(l => deep(r, n => isC(n, l))); for (const s of [1.37, 2.71, .43, 7.9]) { const q = run(r, Object.fromEntries(here.map((l, i) => [l, s + i * .137]))); if (!q.error) return { l: [...new Set(q.used)].filter(x => x !== 'ж'), u: !!(q.value && q.value.u) }; if (q.unfinished) return { un: true }; } return null; };

  /* what is written after a line about it, not in it: ...(1), (3 s.f.) */
  const text = b => b.map(n => (n.type === 'char' ? n.v : n.type === 'space' ? '' : '?')).join('').toLowerCase();
  function tail(r) { let label = false, about = false; for (let k = 0; k < 2; k++) { const e = r[r.length - 1]; if (!e || e.type !== 'paren' || e.sup) break; const t = text(e.body), b = r[r.length - 2]; if (/^(to|correctto)?\d+(s\.?f\.?|d\.?p\.?)$/.test(t)) { about = true; r = trim(r.slice(0, -1)); continue; } if (/^(\d|i{1,3}|iv|v|\*)$/.test(t) && b && (gap(b) || isC(b, '.') || isC(b, '…') || isC(b, '−') || isC(b, '-'))) { let j = r.length - 1; while (j > 0 && (gap(r[j - 1]) || r[j - 1].type === 'char' && '.…−-–—'.includes(r[j - 1].v))) j--; if (!j) break; label = j < r.length - 1; r = r.slice(0, j); continue; } break; } return { r, label, about }; }
  /* ---------- one line, read ---------- */
  function read(row, whole) {
    let r = trim(row); const T = whole ? { r } : tail(r); r = T.r; while (r.length && r[0].type === 'char' && LEAD.includes(r[0].v)) r = trim(r.slice(1)); if (!r.length) return { skip: 'Nothing is written here.' };
    if (r.some(n => n.type === 'char' && '<>≤≥≠'.includes(n.v))) return { skip: 'This line could not be read.' }; if (r.some(n => n.type === 'figure' || n.type === 'table')) return { skip: 'Not a line of working.' }; if (words(r)) return { skip: 'Words are not checked.' };
    const or = n => isC(n, ',') || isC(n, ';') || isC(n, '&'); let list = [], and = false, byOr = false; { let k = 0, part = []; while (k < r.length) { if (or(r[k])) { list.push(part); part = []; k++; continue; } if (isC(r[k], 'o') && isC(r[k + 1], 'r') && (!k || gap(r[k - 1])) && (k + 2 >= r.length || gap(r[k + 2]))) { byOr = true; list.push(part); part = []; k += 2; continue; } if (isC(r[k], 'a') && isC(r[k + 1], 'n') && isC(r[k + 2], 'd') && k && gap(r[k - 1]) && gap(r[k + 3] || {})) { and = true; list.push(part); part = []; k += 3; continue; } part.push(r[k++]); } list.push(part); } list = list.map(trim).filter(p => p.length); if (!list.length) return { skip: 'Nothing is written here.' };
    const alts = []; let name = null, cont = false, round = false;
    /* x = 2, y = 3: not one or the other but both */
    if (list.length > 1) { const f = list.map(p => p.length > 2 && p[0].type === 'char' && !p[0].sup && /^\p{L}$/u.test(p[0].v) && trim(p.slice(1))[0]?.v === '=' ? p[0].v + (p[0].sub ? text(p[0].sub) : '') : ''); if (f.every(Boolean) && new Set(f).size === f.length) return { each: list };
      /* x + y = 10, x − y = 4: a pair, both true at once */
      const g = list.map(p => { const s = cut(p, n => n.type === 'char' && EQ.includes(n.v)); if (s.length !== 2 || s.some(x => !x.length)) return null; const a = s.map(lettersOf); return a.every(q => q && q.l) ? [...new Set(a.flatMap(q => q.l))] : null; }); if (!byOr && g.every(q => q && q.length) && g.some(q => q.length > 1) && new Set(g.flat()).size > 1 && new Set(g.flat()).size <= 4) return { each: list }; if (and && !f.every(Boolean)) return { skip: 'Words are not checked.' }; }
    for (let p of list) {
      for (const sg of deep(p, n => isC(n, '±')) ? ['+', '−'] : ['']) {
        const q = sg ? swap(p, n => (isC(n, '±') ? { ...n, v: sg } : n)) : p; round = round || q.some(n => isC(n, '≈')); let s = cut(q, n => n.type === 'char' && EQ.includes(n.v)); const ap = [false, ...q.filter(n => n.type === 'char' && EQ.includes(n.v)).map(n => n.v === '≈' || T.about)]; if (s.length === 1 && name) s = [name, s[0]];
        if (s.length > 1 && !s[0].length && alts.length === 0) { cont = true; s = s.slice(1); ap.shift(); } if (s.some(x => !x.length)) return { skip: 'This line is not finished.' };
        const un = s.map(unit); s = un.map(q => q.u && s.length ? q.row : q.row); const got = s.map(lettersOf); if (got.some(g => !g)) return { skip: 'This line has something that cannot be read as maths.' }; if (got.some(g => g.un)) return { skip: 'This line is not finished.' };
        if (s.length > 1 && got.some(g => g.l.length) && s.some(x => cut(x, n => isC(n, ':')).length > 2)) return { skip: 'A ratio of three with letters in it is not read yet.' };
        if (s.length > 1) name = s[0]; alts.push({ s: s.map((row_, i) => ({ row: row_, l: got[i].l, ap: !!ap[i + ap.length - s.length] })), u: [...new Set(un.map(q => q.u).filter(Boolean))].join() });
      }
    }
    if (alts.length > 1 && alts.some(a => a.s.length !== 2)) return { skip: 'This line is not read yet.' };
    return { alts, cont, round, label: T.label, u: [...new Set(alts.map(a => a.u).filter(Boolean))].join(), l: [...new Set(alts.flatMap(a => a.s.flatMap(x => x.l)))], expr: alts.length === 1 && alts[0].s.length === 1 };
  }
  /* How closely a number can be held to. A decimal not given at the start is a rounding, good to half its last place; one inside a sum needs three
     figures or two places, or 0.3 could stand for a quarter. After ≈, or "(3 s.f.)", a whole number is good to half its last place that is not 0. */
  const exact = new Set(), plain = r => { const q = r.length && isC(r[r.length - 1], '°') ? r.slice(0, -1) : r, t = q.map(n => (n.type === 'char' && !n.sup && !n.sub ? n.v : gap(n) ? '' : '?')).join(''); return /^[−-]?\d*\.?\d+$/.test(t) ? t.replace(/^[−-]/, '') : null; };
  const cent = r => r.length > 1 && isC(r[r.length - 1], '%');
  const own = x => { if (cent(x.row)) return own({ ...x, row: trim(x.row.slice(0, -1)) }) / 100; const t = plain(x.row); if (t === null) return 0; if (t.includes('.')) return half(t) * 1.0001; if (!x.ap) return 0; const z = /0*$/.exec(t)[0].length; return .5 * 10 ** (z === t.length ? 0 : z) * 1.0001; };
  const loose = x => { if (plain(cent(x.row) ? trim(x.row.slice(0, -1)) : x.row) !== null) return []; const n = []; lits(x.row, t => { n.push(!exact.has(t) && (sig(t) > 2 || t.split('.')[1].length > 1) ? t : null); return null; }); const out = []; n.forEach((t, i) => { if (t) for (const d of [half(t), -half(t)]) { let k = 0; out.push(lits(x.row, () => (k++ === i ? Math.max(0, +t + d).toFixed(t.split('.')[1].length + 1) : null))); } }); return out; };
  const slack = (x, vals = {}, tol = {}) => { let t = own(x); const at = loose(x), soft = x.l.filter(l => tol[l]); if (!at.length && !soft.length) return t; const v = num(x.row, vals); at.forEach(r => { t += Math.abs(num(r, vals) - v) / 2 || 0; }); soft.forEach(l => { t += Math.max(...[1, -1].map(d => Math.abs(num(x.row, { ...vals, [l]: vals[l] + d * tol[l] }) - v) || 0)); }); return t * 1.02; };
  const near = (a, b, t = 0) => Math.abs(a - b) <= Math.max(t, 1e-7 * Math.max(1, Math.abs(a), Math.abs(b)));

  /* ---------- an equation solved for one letter ---------- */
  const TRIG = r => { const t = r.map(n => (n.type === 'char' ? n.v : '·')).join(''); return /sin|cos|tan/.test(t) || r.some(n => Object.values(n).some(v => Array.isArray(v) && TRIG(v))); };
  function roots(a, v, vals) {
    const [L, R] = [a.s[0].row, a.s[1].row], f = x => num(L, { ...vals, [v]: x }) - num(R, { ...vals, [v]: x }), size = x => Math.max(1, Math.abs(num(L, { ...vals, [v]: x })) || 0, Math.abs(num(R, { ...vals, [v]: x })) || 0);
    const turn = deg ? 360 : 2 * Math.PI, trig = (TRIG(L) || TRIG(R)) && [13.7, 101.3].every(x => { const p = f(x), q = f(x + turn * 10); return !Number.isFinite(p) || Math.abs(p - q) < 1e-6 * size(x); });   /* only when it is the letter that is turned: a² = 49 + 81 − 126 cos 60 is not */
    if (!trig) {   /* a polynomial up to the fourth power is found out by its values, and then solved as one */
      const X = [-3, -1.5, 0, 1.5, 3], y = X.map(f); if (y.every(Number.isFinite)) {
        const d = y.slice(); for (let k = 1; k < 5; k++) for (let i = 4; i >= k; i--) d[i] = (d[i] - d[i - 1]) / (X[i] - X[i - k]); const p = x => { let s = d[4]; for (let i = 3; i >= 0; i--) s = s * (x - X[i]) + d[i]; return s; };
        if ([-7.3, 5.1, 11.7].every(x => { const q = f(x); return Number.isFinite(q) && Math.abs(q - p(x)) <= 1e-8 * Math.max(size(x), Math.abs(q)); })) {
          let c = [d[4]]; for (let i = 3; i >= 0; i--) { const n = [0, ...c]; c.forEach((q, j) => { n[j] -= q * X[i]; }); n[0] += d[i]; c = n; } const m = Math.max(...c.map(Math.abs), size(0) * 1e-3); while (c.length > 1 && Math.abs(c[c.length - 1]) < 1e-9 * m) c.pop();
          if (c.length === 1) return Math.abs(c[0]) <= 1e-9 * size(0) ? 'all' : []; if (c.length === 2) return [-c[0] / c[1]];
          if (c.length === 3) { const D = c[1] ** 2 - 4 * c[2] * c[0], z = 1e-9 * Math.max(c[1] ** 2, Math.abs(4 * c[2] * c[0]), 1e-30); if (D < -z) return []; if (D <= z) return [-c[1] / (2 * c[2])]; const s = Math.sqrt(D); return [(-c[1] - s) / (2 * c[2]), (-c[1] + s) / (2 * c[2])].sort((x, z_) => x - z_); }
        } } }
    const N = trig ? 1440 : Object.keys(vals).length ? 400 : 1200, at = i => (trig ? i * turn / N : Math.sinh((i / N * 2 - 1) * 8.3)), xs = Array.from({ length: N + 1 }, (_, i) => at(i)), ys = xs.map(f), out = [], gone = x => Math.abs(x) > 20 && [x - 1, x, x + 1].every(z => Math.abs(f(z)) < 1e-100),   /* 8^x at x = -2000 is not 0, only too small to be kept */
      put = x => { if (Math.abs(f(x)) <= 1e-6 * size(x) && !gone(x) && !out.some(y => near(x, y, 1e-5))) out.push(x); };
    if (ys.filter(Number.isFinite).length > 20 && ys.every((y, i) => !Number.isFinite(y) || Math.abs(y) <= 1e-9 * size(xs[i]))) return 'all';
    ys.forEach((y, i) => { if (y === 0) put(xs[i]); if (!i) return; let a_ = xs[i - 1], b = xs[i], p = ys[i - 1]; if (p * y < 0) { for (let k = 0; k < 70; k++) { const m = (a_ + b) / 2, q = f(m); if (q === 0) { a_ = b = m; break; } if (p * q < 0) b = m; else { a_ = m; p = q; } } put((a_ + b) / 2); } else if (i > 1 && Math.abs(ys[i - 1]) < Math.abs(ys[i - 2]) && Math.abs(ys[i - 1]) <= Math.abs(y) && Math.abs(ys[i - 1]) < .08 * size(xs[i - 1])) {   /* it may just touch 0 here */ let l = xs[i - 2], h = xs[i]; for (let k = 0; k < 90; k++) { const m = l + (h - l) / 3, n = h - (h - l) / 3; if (Math.abs(f(m)) < Math.abs(f(n))) h = n; else l = m; } const x = (l + h) / 2; put(x); } });
    /* answers very near 0 or very far out, as log x = -2 and √x = 100 have: looked for ten steps to each power of ten, and only where the sides truly cross */
    if (!trig) for (const [lo, hi] of [[-8, -1], [3, 9]]) for (const sg of [1, -1]) { let a_ = sg * 10 ** (lo + .037), p = f(a_); for (let k = lo * 10 + 1; k <= hi * 10; k++) { const b_ = sg * 10 ** (k / 10 + .037), q = f(b_); if (p * q < 0) { let l = a_, h = b_, s = p; for (let j = 0; j < 70; j++) { const m = (l + h) / 2, y = f(m); if (y === 0) { l = h = m; break; } if (s * y < 0) h = m; else { l = m; s = y; } }
      const x = (l + h) / 2; if (Math.abs(p) > 1e-9 * size(a_) && Math.abs(q) > 1e-9 * size(b_) && Math.abs(f(x)) <= 1e-6 * size(x) && !out.some(y => Math.abs(x - y) <= 1e-5 * Math.abs(x))) out.push(x); } a_ = b_; p = q; } }
    return out.sort((x, y) => x - y);
  }
  const set = (S, v, vals) => { const out = []; for (const a of S.alts) { const r = roots(a, v, vals); if (r === 'all') return r; r.forEach(x => { if (!out.some(y => near(x, y))) out.push(x); }); } return out; };
  const slackOf = (S, v) => Math.max(0, ...S.alts.map(a => (a.s[0].l.length === 1 && a.s[0].l[0] === v && lone(a.s[0].row) ? own(a.s[a.s.length - 1]) : 0)));
  /* tan a = 0.2222: the number is a rounding by itself */
  const shaky = x => { const t = plain(x.row); return t && t.includes('.') && !exact.has(t) && (sig(t) > 2 || t.split('.')[1].length > 1) ? [half(t), -half(t)].map(d => lits(x.row, () => Math.max(0, +t + d).toFixed(t.split('.')[1].length + 1))) : loose(x); };
  /* how far the answers of an equation can move when its rounded numbers do: asked only when they do not agree as they stand */
  const sway = (S, v, vals, list) => { let t = 0; if (!Array.isArray(list)) return 0; for (const a of S.alts) for (const i of [0, a.s.length - 1]) for (const row of lone(a.s[i ? 0 : a.s.length - 1].row) ? loose(a.s[i]) : shaky(a.s[i])) { const q = roots({ ...a, s: [i ? a.s[0] : { ...a.s[0], row }, i ? { ...a.s[a.s.length - 1], row } : a.s[a.s.length - 1]] }, v, vals); if (Array.isArray(q) && q.length) { let m = 0; for (const x of roots(a, v, vals)) m = Math.max(m, Math.min(...q.map(y => Math.abs(y - x)))); t += m / 2; } } return t * 1.02; };
  let z = 7; const rnd = () => (z = z * 48271 % 2147483647) / 2147483647;
  /* v only once and to the first power, as m is in y = mx + c: there is one answer, found at once */
  const plainIn = (X, v, vals) => { if (X.alts.length !== 1) return false; const a = X.alts[0], f = x => num(a.s[0].row, { ...vals, [v]: x }) - num(a.s[1].row, { ...vals, [v]: x }), y = [-2, 1, 3, 7].map(f); if (!y.every(Number.isFinite)) return false; const m = (y[3] - y[0]) / 9, w = 1e-8 * Math.max(1, ...y.map(Math.abs)); return Math.abs(m) > w && Math.abs(y[0] + 3 * m - y[1]) < w && Math.abs(y[0] + 5 * m - y[2]) < w; };
  /* two quadratics with no real roots have no answers to compare: they say the same only when one is a number times the other. null: not both quadratic */
  const quadOf = (X, v, vals) => { if (X.alts.length !== 1 || X.alts[0].s.length !== 2) return null; const a = X.alts[0], f = x => num(a.s[0].row, { ...vals, [v]: x }) - num(a.s[1].row, { ...vals, [v]: x }), c = f(0), p = (f(1) + f(-1)) / 2 - c, q = (f(1) - f(-1)) / 2; return p && [-7.3, 5.1, 11.7].every(x => { const y = f(x); return Number.isFinite(y) && near(y, p * x * x + q * x + c); }) ? [p, q, c] : null; };
  const twins = (P, S, v, vals) => { const a = quadOf(P, v, vals), b = quadOf(S, v, vals); return !a || !b || [...P.alts[0].s, ...S.alts[0].s].some(x => loose(x).length) ? null : near(a[1] / a[0], b[1] / b[0]) && near(a[2] / a[0], b[2] / b[0]); };
  /* two equations over the same letters: { lost, extra, round } or null when nothing could be compared */
  function compare(P, S, env) {
    const l = [...new Set([...P.l, ...S.l])].filter(x => !(x in env)); if (!l.length) { const t = X => X.alts.some(a => a.s.every(s => near(num(s.row, env), num(a.s[0].row, env), slack(s, env, tols) + slack(a.s[0], env, tols)))); return { lost: t(P) && !t(S), extra: !t(P) && t(S), round: false }; }
    let lost = false, extra = false, round = false, empty = false, n = 0;
    /* the same letters: solved for the easiest is enough, whatever the others are */
    const some = Object.fromEntries(l.map(q => [q, +(rnd() * 8 + .7).toFixed(2)])), easy = l.length > 1 && l.find(v => plainIn(P, v, { ...env, ...some }) && plainIn(S, v, { ...env, ...some })), use = easy ? [easy] : l.slice(0, 2);
    for (const v of use) for (let k = 0; !(lost && extra) && (k < 1 || l.length > 1) && k < (easy ? 4 : 2); k++) {
      const vals = { ...env }; for (const q of l) if (q !== v) vals[q] = +(rnd() * 8 + .7).toFixed(2); const A = set(P, v, vals), B = set(S, v, vals); if (A === 'all' && B === 'all') { n++; continue; } if (A === 'all') { lost = true; n++; continue; } if (B === 'all') { extra = true; n++; continue; } if (!A.length && B.length && l.length === 1) empty = true; if (!A.length && !B.length) { if (l.length === 1) { n++; if (twins(P, S, v, vals) === false) lost = extra = true; } continue; }
      n++; let t = Math.max(slackOf(S, v), slackOf(P, v)); if (A.some(x => !B.some(y => near(x, y, t))) || B.some(x => !A.some(y => near(x, y, t)))) t += sway(S, v, vals, B) + sway(P, v, vals, A); const has = (list, x) => { const y = list.find(q => near(q, x, t)); if (y !== undefined && !near(y, x)) round = true; return y !== undefined; }; if (A.some(x => !has(B, x))) lost = true; if (B.some(x => !has(A, x))) extra = true;
    }
    return n ? { lost: lost || empty, extra, round } : null;
  }
  /* an even root, or a power such as 3/4, with letters under it: √(9a²) is 3a in school, where such letters stand for numbers above 0 */
  const underRoot = r => deep(r, n => { const lets = q => deep(q || [], m => m.type === 'char' && LET.includes(m.v)), even = q => whole(q || []) && val(q) % 2 === 0; return n.type === 'root' ? (!(n.index || []).length || even(n.index)) && lets(n.rad) : !!n.sup && lets(n.body || n.num || [n]) && deep(n.sup, m => m.type === 'frac' && even(m.den)); });
  /* true when every letter is above 0; or, as √(x² − 6x + 9) = x − 3, the same but for the sign everywhere, and the same for some */
  function above(a, b, env) {
    if (!underRoot(a.row) && !underRoot(b.row)) return false; const l = [...new Set([...a.l, ...b.l])].filter(x => !(x in env)); let n = 0, same = 0, size = 0; for (let k = 0; k < 24 && n < 10; k++) { const vals = { ...env }; for (const q of l) vals[q] = +(rnd() * (k % 2 ? 9 : 60) + .3).toFixed(3); const x = num(a.row, vals), y = num(b.row, vals); if (!Number.isFinite(x) || !Number.isFinite(y)) continue; n++; if (near(x, y)) same++; if (near(Math.abs(x), Math.abs(y))) size++; } return n > 4 && (same === n || size === n && same > 0);
  }
  const parts = r => cut(r, n => isC(n, ':'));
  /* two sums over the same letters: equal for whatever the letters are? */
  function equal(a, b, env) { const q = same(a, b, env); return q && !q.ok && above(a, b, env) ? { ok: true, say: 'True when what is under the root stands for a number above 0.' } : q; }
  function same(a, b, env) {
    const p = parts(a.row), q = parts(b.row); if (p.length > 2 || q.length > 2) { if (p.length !== q.length || a.l.length || b.l.length) return null; const k = p.map((x, i) => num(x, {}) / num(q[i], {})); return k.every(Number.isFinite) ? { ok: k.every(x => near(x, k[0])), round: false } : null; }   /* 45:60:75 = 3:4:5 */
    const l = [...new Set([...a.l, ...b.l])].filter(x => !(x in env)); let n = 0, round = false; for (let k = 0; k < 14 && n < 5; k++) { const vals = { ...env }; for (const q of l) vals[q] = +(rnd() * (k % 2 ? 9 : 60) + .3).toFixed(3) * (k % 5 === 4 ? -1 : 1); const x = num(a.row, vals), y = num(b.row, vals); if (!Number.isFinite(x) || !Number.isFinite(y)) continue; n++; if (!near(x, y) && !near(x, y, slack(a, vals, env === envAll ? tols : {}) + slack(b, vals, env === envAll ? tols : {}))) return { ok: false }; if (!near(x, y)) round = true; if (!l.length) break; } return n ? { ok: true, round } : null;
  }
  /* equations of the first power in two or more letters: does S come from adding and taking away the ones before? */
  function linear(S, l, env) { if (S.alts.length !== 1 || S.alts[0].s.length !== 2) return null; const [L, R] = S.alts[0].s.map(s => s.row), f = v => num(L, { ...env, ...v }) - num(R, { ...env, ...v }), zero = Object.fromEntries(l.map(x => [x, 0])), c = f(zero), a = l.map(x => f({ ...zero, [x]: 1 }) - c), p = Object.fromEntries(l.map((x, i) => [x, 1.3 + i * 2.17])); return [c, ...a].every(Number.isFinite) && near(f(p), c + l.reduce((s, x, i) => s + a[i] * p[x], 0)) ? [...a, c] : null; }
  function spans(list, S, env) { const l = [...new Set([...list.flatMap(p => p.l), ...S.l])].filter(x => !(x in env)); if (l.length < 2 && list.length < 2) return false; const M = list.map(p => linear(p, l, env)).filter(Boolean), t = linear(S, l, env); if (!t || M.length < 2) return false; const rows_ = M.map(r => r.slice()), y = t.slice(); let top = 0; for (let c = 0; c < l.length; c++) { let b = top; for (let i = top; i < rows_.length; i++) if (Math.abs(rows_[i][c]) > Math.abs((rows_[b] || [])[c] || 0)) b = i; if (!rows_[b] || Math.abs(rows_[b][c]) < 1e-9) continue; [rows_[top], rows_[b]] = [rows_[b], rows_[top]]; for (let i = 0; i < rows_.length; i++) if (i !== top) { const k = rows_[i][c] / rows_[top][c]; rows_[i] = rows_[i].map((q, j) => q - k * rows_[top][j]); } const k = y[c] / rows_[top][c]; for (let j = 0; j < y.length; j++) y[j] -= k * rows_[top][j]; top++; } const w = Math.max(1, ...t.map(Math.abs)); return y.every(q => Math.abs(q) < 1e-7 * w * 10) || y.slice(0, -1).every(q => Math.abs(q) < 1e-7 * w) && Math.abs(y[y.length - 1]) <= Math.max(1e-7 * w, slackOf(S, S.l[0])); }

  /* ---------- line by line ---------- */
  const out = [], before = [], env = {}, envAll = env, tols = {}, ask = o.ask ? given(o.ask) : null, told_ = o.ask ? worded(o.ask) : null, said = Object.assign({}, ...(o.said || []).map(saidIn)); if (ask) ask.cases.push(...unitLetters(o.ask));
  const asEq = S => ({ ...S, alts: S.alts.map(a => ({ ...a, s: [a.s[0], a.s[a.s.length - 1]] })) });
  const hintFor = (row, good) => { if (hint === null) return '';   /* one sign turned round, or one bracket's number not carried through, would make it right */
    let k = 0, total = 0; swap(row, n => { if (isC(n, '+') || isC(n, '−') || isC(n, '-')) total++; return n; }); for (let t = 0; t < Math.min(total, 12); t++) { k = 0; const m = swap(row, n => (n.type === 'char' && '+−-'.includes(n.v) && k++ === t ? { ...n, v: n.v === '+' ? '−' : '+' } : n)); if (good(m)) return 'Look at the signs.'; }
    let q = 0, many = 0; const digit = n => n.type === 'char' && /^\d$/.test(n.v); swap(row, n => { if (digit(n)) many++; return n; }); for (let t = 0; t < Math.min(many, 10); t++) for (let d = 0; d < 10; d++) { q = 0; const m = swap(row, n => (digit(n) && q++ === t ? { ...n, v: String(d) } : n)); if (good(m)) return 'Look at the numbers: one of them is not right.'; } return '';
  };
  /* c² = 6² + 8², c = 10; r² = 49 out of πr²: a length, so the answer below 0 is left out rightly */
  function length(P, S, v) { const A = set(P, v, {}), B = set(S, v, {}); if (!Array.isArray(A) || !Array.isArray(B) || A.length !== 2 || B.length !== 1 || B[0] <= 0 || !near(A[0], -A[1])) return false; return before.some(p => { if (hasPi(p.row)) return true; let n = 0, m = 0; deep(p.row, q => { if (q.sup && q.sup.length === 1 && isC(q.sup[0], '2')) { if (isC(q, v)) m++; else n++; } return false; }); return n > 1 || n === 1 && m > 1; }); }   /* or s² + s² = 10² */
  /* a formula with a square or a root in it: the same for every letter above 0 */
  function positive(P, S, l) {
    const root = r => deep(r, n => n.type === 'root' || !!n.sup && !isC(n.sup[0], '−')); if (![P, S].some(X => X.alts.some(a => a.s.some(s => root(s.row))))) return false; const L = l.filter(v => plainIn(P, v, Object.fromEntries(l.map(q => [q, 1.7]))) || plainIn(S, v, Object.fromEntries(l.map(q => [q, 1.7])))); let v = L[0]; const up = (X, vals) => { const s = set(X, v, vals); return s === 'all' ? null : s.filter(x => x > 1e-9); };
    for (v of [...new Set([...L, ...l])].slice(0, 3)) { let n = 0, ok = true; for (let k = 0; k < 9 && n < 3 && ok; k++) { const vals = { ...env }; for (const q of l) if (q !== v) vals[q] = +(rnd() * (k % 2 ? 40 : 6) + .4).toFixed(2); const a = up(P, vals), b = up(S, vals); if (!a || !b) { ok = false; break; } if (!a.length && !b.length) continue; if (a.length !== b.length || a.some((x, i) => !near(x, b[i], 1e-6 * Math.max(1, x)))) ok = false; else n++; } if (!ok) return false; if (n >= 3) return true; } return false;
  }
  /* y = 5 − x put into an equation above; or x = 2 or x = 3, and the y of each */
  function follows(L, E, S) {
    const named = L.filter(p => p.alts.length === 1).flatMap(p => { const s = p.alts[0].s, o = []; for (const [a, b] of [[s[0], s[1]], [s[1], s[0]]]) if (b && lone(a.row) && a.l.length === 1 && b.l.length && !b.l.includes(a.l[0])) o.push({ p, v: a.l[0], by: b }); return o; }).slice(-3);
    for (const { p, v, by } of named) {
      if (!E.l.includes(v)) for (const q of L.slice(-6)) { if (q === p || !q.l.includes(v)) continue; const put = x => { const row = swap(x.row, n => (isC(n, v) ? { type: 'paren', open: '(', close: ')', body: by.row, ...(n.sup ? { sup: n.sup } : {}) } : n)); return { ...x, row, l: [...new Set([...x.l.filter(y => y !== v), ...by.l])] }; }, Q = { ...q, alts: q.alts.map(a => ({ ...a, s: a.s.map(put) })) }; Q.l = [...new Set(Q.alts.flatMap(a => a.s.flatMap(s => s.l)))]; const c = compare(Q, E, {}); if (c && !c.lost && !c.extra) return true; }
      if (E.l.length === 1 && E.l[0] === v && by.l.length === 1) { const w = by.l[0], q = L[L.length - 1]; if (q.l.length === 1 && q.l[0] === w) { const A = set(q, w, {}), B = set(E, v, {}); if (Array.isArray(A) && Array.isArray(B) && A.length > 1) { const C_ = A.map(x => num(by.row, { [w]: x })); if (C_.every(x => B.some(y => near(x, y, slackOf(E, v)))) && B.every(y => C_.some(x => near(x, y, slackOf(E, v))))) return true; } } }
    }
    return false;
  }
  /* how s moves when x grows, in a formula with s alone on a side: as the law of the question says (by.pow, by.inv; by.part: a fixed part and one that
     varies, so x must have a number of its own beside it)? */
  function moves(p, s, x, by) {
    const [a, b] = p.alts[0].s, side = lone(a.row) && a.l[0] === s && !b.l.includes(s) ? b : lone(b.row) && b.l[0] === s && !a.l.includes(s) ? a : null; if (!side || !side.l.includes(x)) return false;
    const at = (vals, m) => num(side.row, { ...vals, [x]: vals[x] * m ** (1 / by.pow) }), slope = []; for (let k = 0; k < 3; k++) { const vals = { ...env }; for (const q of side.l) vals[q] = +(rnd() * 8 + .7).toFixed(2); const y = [1, 2, 3].map(m => at(vals, m)); if (!y.every(Number.isFinite)) return false;
      if (by.part) { if (!near(y[2] - y[1], y[1] - y[0]) || near(y[1], 2 * y[0]) || near(y[1], y[0])) return false; slope.push((y[1] - y[0]) / vals[x] ** by.pow); } else if (![2, 3].every((m, i) => near(y[i + 1], by.inv ? y[0] / m : y[0] * m))) return false; } return !by.part || !near(slope[0], slope[1]) || !near(slope[1], slope[2]);
  }
  /* a question told in words: its numbers for the letters of this formula, when the law, his own words or their first letters say which is which */
  function byWords(p) {
    if (!told_ || p.alts.length !== 1 || p.alts[0].s.length !== 2) return []; if (p.told) return p.told; const [a, b] = p.alts[0].s, alone = [a, b].filter(x => lone(x.row) && x.l.length === 1).map(x => x.l[0]);
    return p.told = namesFor(told_, { l: p.l, alone, moves: (s, x, by) => moves(p, s, x, by) }, said).flatMap(m => told_.cases.map(c => Object.fromEntries(Object.entries(m).filter(([, i]) => i in c).map(([x, i]) => [x, c[i]])))).filter(c => Object.keys(c).length);
  }
  /* "x is increased by 20%", so Y = k × 1.2x, and Y = 1.2y: a new letter for what y has become. Tried on many values, and never true for another Y */
  function changed(L, E) {
    if (!ask) return false; for (const p of L) {
      if (p.l.length < 2 || p.alts.length !== 1 || p.alts[0].s.length !== 2 || E.alts.length !== 1) continue; const more = E.l.filter(x => !p.l.includes(x)); if (more.length !== 1) continue; const Y = more[0], [a, b] = p.alts[0].s;
      for (const [s, side] of [[a, b], [b, a]]) { if (!lone(s.row) || s.l.length !== 1 || side.l.includes(s.l[0])) continue; const y = s.l[0]; let maps = [Object.fromEntries(side.l.map(x => [x, changeOf(o.ask, x)]).filter(q => q[1]))];
        if (told_ && told_.turns.length) maps = namesFor(told_, { l: p.l, alone: [y], moves: (q, x, by) => moves(p, q, x, by) }, said).map(m => Object.fromEntries(told_.turns.map(q => [Object.keys(m).find(x => m[x] === q.i), q.by])));
        for (const m of maps) { if (!Object.keys(m).length) continue; let ok = 0; for (let k = 0; k < 6; k++) { const v = Object.fromEntries(side.l.map(x => [x, +(rnd() * 8 + .7).toFixed(2)])), now = { ...v }; for (const x in m) now[x] = v[x] * m[x]; v[y] = num(side.row, v); v[Y] = num(side.row, now); const [l, r] = E.alts[0].s.map(q => q.row), off = { ...v, [Y]: v[Y] * 1.07 }; if (near(num(l, v), num(r, v)) && !near(num(l, off), num(r, off))) ok++; else break; } if (ok === 6) return true; } } } return false;
  }
  /* the values of the question put into a formula above: y = kx, and y = 12 when x = 3, so 12 = 3k. → what compare says; false when they are other
     values, 'places' when they are the right numbers in each other's places; null when the question does not give every one of them */
  function filled(L, E) {
    if (!ask || !E.l.length) return null; let seen = null;
    for (const p of L.slice().reverse()) { const gone = p.l.filter(x => !E.l.includes(x)); if (p.l.length < 2 || !gone.length || E.l.some(x => !p.l.includes(x))) continue;
      const words = byWords(p); for (const c of [...ask.cases, ...words]) { if (E.l.some(x => x in c) || !gone.some(x => x in c) || !gone.every(x => x in c || x in env || gone.some(y => c[y] === 0))) continue; const at = n => compare(p, E, Object.fromEntries(gone.map(x => [x, x in c ? c[x] : x in env ? env[x] : n]))), q = at(2.7), z = at(5.3);   /* a letter times 0 goes, whatever it is */
        if (!q || !z) continue; if (!q.lost && !q.extra && (z.lost || z.extra)) continue; if (!q.lost && !q.extra) return q; if (gone.length === 2 && gone.every(x => x in c) && c[gone[0]] !== c[gone[1]]) { const w = compare(p, E, { [gone[0]]: c[gone[1]], [gone[1]]: c[gone[0]] }); if (w && !w.lost && !w.extra) seen = 'places'; } if (seen === null && !words.includes(c)) seen = false; } }
    return seen;
  }
  /* d² = 36, d = 6, where a distance is asked for: only what is not above 0 was left out */
  function sized(P, S, v) { if (!ask || !ask.above(v)) return false; const A = set(P, v, {}), B = set(S, v, {}); return Array.isArray(A) && Array.isArray(B) && B.length > 0 && B.every(x => x > 0) && A.every(x => x <= 1e-9 || B.some(y => near(x, y, slackOf(S, v)))); }
  /* the value of v when the equations of the first power above have just one answer and agree with each other; null when they do not say */
  function pair(L, v) {
    const l = [...new Set(L.flatMap(p => p.l))].filter(x => !(x in env)); if (l.length < 2 || l.length > 4) return null; const M = L.map(p => linear(p, l, env)); if (M.some(r => !r) || M.length < l.length) return null; const R = M.map(r => r.map(Number)); let top = 0;
    for (let c = 0; c < l.length; c++) { let b = -1; for (let i = top; i < R.length; i++) if (Math.abs(R[i][c]) > 1e-7 && (b < 0 || Math.abs(R[i][c]) > Math.abs(R[b][c]))) b = i; if (b < 0) return null; [R[top], R[b]] = [R[b], R[top]]; const d = R[top][c]; R[top] = R[top].map(q => q / d); for (let i = 0; i < R.length; i++) if (i !== top) { const k = R[i][c]; R[i] = R[i].map((q, j) => q - k * R[top][j]); } top++; }
    const big = Math.max(1, ...M.flat().map(Math.abs)); if (R.slice(top).some(r => Math.abs(r[l.length]) > 1e-7 * big)) return null; return -R[l.indexOf(v)][l.length];
  }
  const none = S => { for (const a of S.alts) if (a.s.length === 2 && !a.s[0].l.length && !a.s[1].l.length) { if (a.s.some(x => parts(x.row).length > 2)) { const q = equal(a.s[0], a.s[1], {}); if (q && !q.ok) return true; continue; } const x = num(a.s[0].row, {}), y = num(a.s[1].row, {}); if (Number.isFinite(x) && Number.isFinite(y) && !near(x, y, slack(a.s[0]) + slack(a.s[1]))) return true; } return false; };   /* 2 + 3 = 6 */
  function judge(S, row) {
    const last = before[before.length - 1]; if (S.u.includes(',') || last && last.u && S.u && last.u !== S.u) return { is: 'skip', say: 'The unit changes here, so this line was not checked.' };
    if (S.alts.some(a => a.s.length > 2 || a.s.length === 2 && S.cont)) for (const a of S.alts) for (let i = S.cont ? 1 : 2; i < a.s.length; i++) { const q = equal(a.s[i - 1], a.s[i], env); if (q && !q.ok) return { is: 'wrong', say: 'The two sides of an = sign here are not equal.' }; }
    if (S.cont || S.expr && last && last.expr) {
      if (!last) return S.cont ? { is: 'skip', say: 'There is nothing above for this = sign to go on from.' } : { is: 'first' }; const from = last.alts[last.alts.length - 1].s, a = from[from.length - 1], b = S.alts[0].s[0], q = equal(a, b, {}); if (q && q.ok) return { is: 'ok', round: q.round, ...(q.say ? { say: q.say } : {}) }; const e = equal(a, b, env); if (e && e.ok) return { is: 'ok', round: e.round, ...(e.say ? { say: e.say } : {}) }; if (a.l.some(x => !b.l.includes(x) && !(x in env))) return { is: 'skip', say: 'Values are put in here. Look that each one is in its right place.' }; if (!q) return { is: 'skip', say: 'This line could not be worked out.' };
      if (!S.cont) return { is: 'maybe', say: 'This sum is not equal to the one above. If it is a new sum, that is fine.' };   /* with no = sign he has said nothing about the line above */
      const good = r => { const g = lettersOf(r); const w = g && g.l && equal(a, { row: r, l: g.l, ap: b.ap }, env); return !!(w && w.ok); }; return { is: 'wrong', say: 'This is not equal to what is above it.', hint: hintFor(b.row, good) };
    }
    if (S.expr) return before.length ? { is: 'skip', say: 'This line has no = sign, so there is nothing to compare.' } : { is: 'first' };
    const eqs = before.filter(p => !p.expr); if (!eqs.length) return none(S) ? { is: 'wrong', say: 'The two sides of this line are not equal.' } : { is: 'first' }; const E = asEq(S), L = eqs.map(asEq);
    let best = null; for (let i = L.length - 1; i >= (hint === null ? L.length - 1 : 0); i--) for (const v of Object.keys(env).length ? [{}, env] : [{}]) { if (v === env && !L[i].l.some(x => x in env)) continue; if (!L[i].l.filter(x => !(x in v)).length && S.l.length) continue; const q = compare(L[i], E, v); if (!q) continue; if (!q.lost && !q.extra) return { is: 'ok', round: q.round }; if (i === L.length - 1 && (!best || best.lost && best.extra)) best = q; }
    if (hint !== null && (spans(L, E, {}) || spans(L, E, env))) return { is: 'ok' }; const P = L[L.length - 1], free = P.l.filter(x => !(x in env)), mine = S.l.filter(x => !(x in env)); if (!best) return { is: 'skip', say: 'This line could not be compared with the ones above.' };
    if (!S.l.length && !P.l.length && none(S) && !none(P)) return { is: 'wrong', say: 'The two sides of this line are not equal.' };
    if (!mine.length && S.l.length === 0 && P.l.length) { const a = S.alts[0].s, t = near(num(a[0].row, {}), num(a[1].row, {}), slack(a[0]) + slack(a[1])); return t ? { is: 'ok' } : { is: 'wrong', say: 'The two sides of this line are not equal.' }; }
    const F = filled(L, E); if (F && F !== 'places') return { is: 'ok', round: F.round };
    if (hint !== null && changed(L, E)) return { is: 'ok' };
    /* x is known now, and an equation above says what y must be then */
    if (mine.length === 1 && L.some(p => { const f = p.l.filter(x => !(x in env)); if (p === P && p.l.length < 2 || f.length !== 1 || f[0] !== mine[0] || p.l.length < 2) return false; const q = compare(p, E, env); return q && q.lost && q.extra; })) return { is: 'wrong', say: 'This does not agree with an equation above.' };
    if (hint !== null && follows(L, E, S)) return { is: 'ok' };
    if (hint !== null && mine.length === 1 && linear(E, mine, env)) { const p = pair(L, mine[0]); if (p !== null) { const a = E.alts[0].s, v = { ...env, [mine[0]]: p }, x = num(a[0].row, v), y = num(a[1].row, v); if (Number.isFinite(x) && Number.isFinite(y) && !near(x, y, slack(a[0], v) + slack(a[1], v) + 1e-6)) return { is: 'wrong', say: 'This does not come from the two equations.' }; } }
    if (free.some(x => !mine.includes(x)) || hint !== null && mine.some(x => !free.includes(x)) && L.some(p => mine.every(x => p.l.includes(x)) && p.l.some(x => !S.l.includes(x) && !(x in env)))) return { is: 'skip', say: F === 'places' ? 'These numbers are in the question, but they stand in each other\'s places. Look which is which.' : F === false ? 'The values put in here are not the ones in the question. Look at them again.' : told_ && F === null && !L.some(p => byWords(p).length) ? 'Values are put in here. Write what each letter stands for, such as C = cost, and they can be checked.' : 'Values are put in here. Look that each one is in its right place.' }; if (mine.some(x => !free.includes(x))) return { is: 'maybe', say: 'This line has a letter the line above does not have. If it is a new equation, that is fine.' };
    if (mine.length > 1 && hint !== null && positive(P, E, mine)) return { is: 'ok', say: 'The positive one, as for a length.' };
    if (mine.length > 1) return { is: 'maybe', say: 'This line does not follow from the line above. If it is a second equation, that is fine.', hint: hintFor(row, r => { const s = read(r); if (s.skip) return false; const q = compare(P, asEq(s), {}); return !!q && !q.lost && !q.extra; }) };
    if (best.lost && best.extra && mine.length === 1 && [P, S].every(X => X.alts.every(x => x.s.some(q => TRIG(q.row))))) { const a = set(P, mine[0], {}), b = set(S, mine[0], {}); if (Array.isArray(a) && Array.isArray(b) && a.some(x => x > 0 && x < (deg ? 90 : Math.PI / 2) && b.some(y => near(x, y, 1e-4)))) return { is: 'ok', say: 'True for an angle below 90°.' }; }
    if (best.lost && !best.extra) return P.alts.some(x => x.s.some(q => TRIG(q.row))) && S.alts.every(x => lone(x.s[0].row) && !x.s[x.s.length - 1].l.length) ? { is: 'ok', say: 'Another angle from 0° to 360° has this value too.' } : length(P, S, mine[0]) || sized(P, S, mine[0]) ? { is: 'ok', say: 'The positive one, as for a length.' } : { is: 'lost', say: 'An answer from the line above is missing. For a length, that can be right.' }; if (best.extra && !best.lost) return { is: 'extra', say: 'This line has an answer that the line above does not have.' };
    /* a change that would make it right must first of all be true for what the line above gives: one look, before it is solved */
    const A1 = mine.length === 1 ? set(P, mine[0], {}) : 'all', holds = s => A1 === 'all' || A1.every(x => s.alts.some(a => near(num(a.s[0].row, { [mine[0]]: x }), num(a.s[a.s.length - 1].row, { [mine[0]]: x }), slack(a.s[a.s.length - 1], { [mine[0]]: x }) + (a.s[0].row.length > 1 ? 1e-6 : 0))));
    return { is: 'wrong', say: 'This line does not follow from the line above.', hint: hintFor(row, r => { const s = read(r); if (s.skip || s.expr || !holds(s)) return false; const q = compare(P, asEq(s), {}); return !!q && !q.lost && !q.extra; }) };
  }
  const RANK = ['wrong', 'lost', 'extra', 'maybe', 'skip', 'ok', 'first'], told = j => ['wrong', 'lost', 'extra'].includes(j.is);
  /* one statement judged; if it does not stand with π as it is, then with π as he may have taken it */
  let hint = true;
  function verdict(S, row, soft) {
    hint = soft ? null : true; try { return beside(S, row, verdict1(S, row)); } finally { hint = true; }
  }
  /* the equations, inequalities and matrices of the question, and the matrices and inequalities above: a line that comes from one of them is right */
  const alike = (a, b) => lineKey(a) === lineKey(b);
  function beside(S, row, j) {
    if (j.is === 'ok' || S.cont || S.expr) return j; if (!before.length && A.some(p => alike(p.row, row))) return { is: 'first' };
    if (S.l.length && S.alts.length === 1 && S.alts[0].s.length === 2 && MX.rels.length) { const [a, b] = S.alts[0].s, q = MX.scalar(v => num(a.row, v) - num(b.row, v), S.l); if (q === 'in') return { is: 'ok' }; if (q === 'no' && MX.real && !told(j) && hint !== null) return { is: 'wrong', say: 'This does not come from the matrices.' }; }
    if (IQ.any && !(told(j) && !IQ.here)) { const q = IQ.equation(S); if (q && (q.is === 'ok' || j.is !== 'ok' && !(told(j) && q.is === 'maybe'))) return q; }
    if (!A.length) return j; const keep = before.splice(0); let m; before.push(...A, ...keep); try { m = verdict1(S, row); for (const a of A) if (m.is !== 'ok' && keep.length) { before.splice(0); before.push(a, ...keep.slice(-2)); const q = verdict1(S, row); if (q.is === 'ok') m = q; } } finally { before.splice(0); before.push(...keep); }
    if (m.is === 'ok') return m; if (!A.plain || told(j) || hint === null || !S.l.length || S.l.some(x => !A.some(p => p.l.includes(x)))) return j;
    const v = Object.fromEntries(S.l.map(x => [x, A.sol[x] ?? null])), sum = r => num(r, v), e = asEq(S).alts, off = A.length > 1 && Object.values(v).every(x => x !== null) && e.length === 1 && !near(sum(e[0].s[0].row), sum(e[0].s[1].row), slack(e[0].s[0], v) + slack(e[0].s[1], v) + 1e-6);
    if (!off && !(m.is === 'wrong' && A.length === 1)) return j; return keep.length ? { is: 'wrong', say: 'This does not come from the equations in the question.' } : { is: 'maybe', say: 'This does not fit the equations in the question. If it is something else, that is fine.', q: true };
  }
  function verdict1(S, row) {
    const go = () => { try { return judge(S, row); } catch (e) { return { is: 'skip', say: 'This line could not be read.' }; } }; let j = go();
    if (told(j) && hint !== null && (hasPi(row) ? before.length && !hasPi(before[before.length - 1].row) : before.some(p => hasPi(p.row)))) for (const q of PIS) { PI = q; const m = go(); PI = 0; if (!told(m) && m.is !== 'skip') return { ...m, round: true, pi: true }; }
    /* sin x where x is in radians, as it is in all of calculus: the line is looked at both ways before it is called wrong */
    if (told(j) && hint !== null && (CX.here() || [row, ...before.map(p => p.row)].some(hasPi)) && [row, ...before.map(p => p.row)].some(TRIG)) { deg = !deg; const m = go(); deg = !deg; if (!told(m) && m.is !== 'skip') return m; }
    if (told(j) && again(S)) return { is: 'maybe', say: `There is another value of ${S.alts[0].s[0].l[0]} above. If this is another point, that is fine.` }; return j;
  }
  /* x = (2 + 4)/2 when x is known already and other lines stand between: the next of two points */
  const again = S => { const s = S.alts.length === 1 && S.alts[0].s, k = s && s.length > 1 && lone(s[0].row) && s[0].l.length === 1 && s[0].l[0], b = before[before.length - 1]; return !!k && k in env && !!b && !b.l.includes(k) && s.slice(1).every(x => !x.l.length) && plain(s[1].row) === null; };
  function take(S, row, j) {   /* kept for the lines below. What comes after a slip is held against the slip, so one slip is told once */
    S.row = row; before.push(S); if (!j.round) lits(row, t => { exact.add(t); return null; });
    const a = S.alts.length === 1 && S.alts[0].s, last = a && a[a.length - 1]; if (a && a.length > 1 && !S.cont && lone(a[0].row) && a[0].l.length === 1 && !last.l.length) { const k = a[0].l[0]; env[k] = num(last.row, {}); if (j.round) tols[k] = own(last); else delete tols[k]; }
  }
  const fresh = () => { before.length = 0; IQ.fresh(); CX.fresh(); exact.clear(); for (const k in env) delete env[k]; for (const k in tols) delete tols[k]; };
  const sets = setLines(), inside = r => { const t = tail(trim(r)).r, s = t.length && t[0].type === 'char' && LEAD.includes(t[0].v) ? trim(t.slice(1)) : t; return !s.length || words(s) ? null : s; };
  const MX = matrixLines({ num }, asked.filter(a => a.kind === 'm').map(a => a.row)), rnd2 = () => rnd(), IQ = ineqLines({ num, roots, lettersOf, compare, own, rnd: rnd2, clean: inside }, o.ask || '', asked.filter(a => a.kind === 'q'));
  const CX = calcLines({ value: (r, vals) => { const q = calcRow(piRow(r), { deg: false, quick: true, vars: Object.fromEntries(Object.entries(vals).map(([k, n]) => [k, V(n)])) }); return q.error || !Number.isFinite(q.value.n) ? NaN : q.value.n; }, lettersOf: r => { const q = lettersOf(r); return q && q.l ? q.l : null; }, rnd: () => rnd(), own: r => plain(r) !== null, hintFor, words, compare: (a, b) => compare(a, b, {}) }, o.ask || '', asked.filter(a => a.kind === 'e').map(a => a.row), o.rate || null);
  const A = []; A.plain = asked.length > 0 && asked[0].plain && asked.every(a => a.kind === 'e'); for (const a of asked) { if (a.kind === 'q') continue; let S = null; const r = dets(a.row, MX.names); try { S = read(r); } catch (e) { continue; } if (S.skip || S.each || S.expr || S.cont || !S.l.length || S.alts.length !== 1 || S.alts[0].s.length !== 2) continue; S.row = r; A.push(S); const [p, q] = S.alts[0].s; MX.give(v => num(p.row, v) - num(q.row, v), S.l); }
  A.sol = Object.fromEntries([...new Set(A.flatMap(p => p.l))].map(x => [x, A.length > 1 ? pair(A.map(asEq), x) : null]));
  for (const [at, raw] of rows.entries()) {
    MX.inv(raw); let row = dets(raw, MX.names, MX.sole); const start = !before.length && !IQ.here && !MX.any; let area = null;
    { const r = inside(row), k = r && (CX.take(r, start && !out.some(x => x.is !== 'skip'), env, x => (plain(x) && plain(x).includes('.') ? half(plain(x)) * 1.0001 : r.some(n => isC(n, '≈')) ? own({ row: x, ap: true }) : 0)) || (deep(r, n => isC(n, '∫')) && CX.whole(r, start))); if (k) { out.push(o.soft && o.soft.has(at) && told(k) ? { is: 'maybe' } : k); yield; continue; } const q = r && deep(r, n => isC(n, '∫') || limits(n)) ? CX.clear(r) : null; if (q) { area = CX.known(r); row = q; } }
    const m = sets(setText(row)); if (m) { out.push(m); yield; continue; }
    const k = MX.take(row, start); if (k) { out.push(k); yield; continue; } MX.rest(); if (ineq(row)) { const q = { ...IQ.take(row) }; if (q.round) q.say = 'Rounded.'; delete q.round; out.push(q); yield; continue; }
    let S = read(row), j; if (S.skip) { out.push({ is: 'skip', say: S.skip }); continue; }
    if (S.each) { const l = S.each.map(p => { const q = read(p); if (q.skip || q.each) return { is: 'skip', say: q.skip || 'This line is not read yet.' }; const v = verdict(q, p); take(q, p, v); return v; }); j = l.sort((a, b) => RANK.indexOf(a.is) - RANK.indexOf(b.is))[0]; if (start && !told(j) && !j.q) j = { is: 'first' }; }
    else { const soft = o.soft && o.soft.has(at) && before.length > 0, have = soft && new Set(before.flatMap(p => p.l)); j = soft && S.l.some(x => !have.has(x)) ? { is: 'maybe' } : CX.plain(S, verdict(S, row, soft), env); if (soft && j.is !== 'ok') { fresh(); j = verdict(S, row); }   /* it may begin something new, so only what follows is joined on */
      if (S.label && told(j)) { const w = read(row, true), v = !w.skip && !w.each && verdict(w, row); if (v && v.is === 'ok') { S = w; j = v; } } take(S, row, j); CX.note(S); }
    if (area !== null && (j.is === 'skip' || j.is === 'maybe')) j = area ? { is: 'ok' } : { is: 'maybe', say: 'The app does not see where this integral comes from. Look at what is under it, and at the limits.' };
    j = { ...j }; if (j.round) j.say = j.pi ? 'With π rounded.' : 'Rounded.'; delete j.round; delete j.pi; delete j.q; if (!j.hint) delete j.hint; out.push(j); yield;
  }
  return out;
}
