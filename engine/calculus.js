/* Derivatives and integrals, read for Check my working (engine/working.js) and so for the marking: dy/dx = 6x² under y = 2x³, d²y/dx², f'(x), a rate put
   together by the chain rule, 2x − 6 = 0 where the curve is level, ∫(2x)dx = x² + c, and ∫ with limits, which becomes its number so that the line is
   worked out like any other. Nothing is worked out by rules: a derivative is measured on the curve itself, at several places, and compared; an
   integral is differentiated. What cannot be settled that way is never called wrong.
     calcLines({ ... }, ask) → { take(row, start): a verdict for a line that begins with a derivative, or null; clear(row): the row with every ∫ that has
       limits as its number, null when one cannot be; whole(row, start): a verdict for a line with an ∫ without limits, or null;
       plain(S, j): the verdict of an ordinary line, bettered; note(S): an ordinary line kept; here(): is there calculus in this working } */
const C = v => ({ type: 'char', v, mode: 'math' }), isC = (n, v) => !!n && n.type === 'char' && n.v === v, gap = n => n.type === 'space' || isC(n, ' '), isL = n => !!n && n.type === 'char' && /^\p{L}$/u.test(n.v) && n.v !== 'π';
const trim = r => { let i = 0, j = r.length; while (i < j && gap(r[i])) i++; while (j > i && gap(r[j - 1])) j--; return r.slice(i, j); };
const cut = r => { const o = [[]]; for (const n of r) if (isC(n, '=') || isC(n, '≈')) o.push([]); else o[o.length - 1].push(n); return o.map(trim); };
const deep = (r, f) => r.some(n => f(n) || Object.values(n).some(v => Array.isArray(v) && deep(v, f))), P = body => ({ type: 'paren', open: '(', close: ')', body }), txt = r => (r || []).map(q => q.v || '?').join('');
/* dy/dx, d²y/dx² → { y, x, n: 1 or 2 } */
export function rate(n) {
  if (!n || n.type !== 'frac' || n.sup) return null; const a = trim(n.num || []), b = trim(n.den || []); if (a.length !== 2 || b.length !== 2 || !isC(a[0], 'd') || !isC(b[0], 'd') || !isL(a[1]) || !isL(b[1]) || a[1].sup || a[1].sub || b[0].sup || b[1].sub) return null;
  const k = txt(a[0].sup), m = txt(b[1].sup); return k === m && (!k || k === '2') ? { y: a[1].v, x: b[1].v, n: k ? 2 : 1 } : null;
}
/* f'(x), y' , f(x) at the start of a row → { y, x, n, at, to: where it ends } */
function prime(r) {
  if (!r[0] || !/^[fgy]$/.test(r[0].v || '') || r[0].sup || r[0].sub) return null; let i = 1, n = 0; while (r[i] && r[i].type === 'char' && /^['′’″"]$/.test(r[i].v)) { n += /[″"]/.test(r[i].v) ? 2 : 1; i++; }
  if (r[0].v === 'y') return n && (!r[i] || isC(r[i], '=') || gap(r[i])) ? { y: 'y', x: 'x', n, to: i } : null; const p = r[i]; if (!p || p.type !== 'paren' || p.sup) return null; const b = trim(p.body); if (!b.length || !['=', '≈', undefined].includes((trim(r.slice(i + 1))[0] || {}).v)) return null;
  return b.length === 1 && isL(b[0]) && !b[0].sup ? { y: r[0].v, x: b[0].v, n, to: i + 1 } : { y: r[0].v, x: null, n, at: b, to: i + 1 };
}
/* the ∫s of a row, outermost: [{ from, to, lo, hi, body, x }], or null when one of them is not finished */
function signs(r) {
  const o = []; for (let i = 0; i < r.length; i++) {
    if (!isC(r[i], '∫')) continue; let j = -1; for (let k = i + 1; k < r.length - 1; k++) if (isC(r[k], '∫')) return null; else if (isC(r[k], 'd') && !r[k].sup && isL(r[k + 1]) && !r[k + 1].sup) { j = k; break; }
    const body = j < 0 ? [] : trim(r.slice(i + 1, j)); if (j < 0) return null; const { sub: lo, sup: hi } = r[i]; if (!!(lo && lo.length) !== !!(hi && hi.length)) return null; o.push({ from: i, to: j + 2, lo: lo && lo.length ? lo : null, hi, body: body.length ? body : [C('1')], x: r[j + 1].v }); i = j + 1;
  } return o;
}
/* a row that says what a derivative is, dy/dx = … or f'(x) = … */
export const slopeLine = r => { const s = cut(trim(r)); if (s.length < 2) return false; const p = s[0].length === 1 ? rate(s[0][0]) : prime([...s[0], C('=')]); return !!p && p.n > 0; };
/* a square bracket that closes with two limits, [x²]₁³ */
export const limits = n => !!n && (isC(n, ']') || n.type === 'paren' && n.open === '[') && !!(n.sub && n.sub.length) && !!(n.sup && n.sup.length);
export const calculus = r => deep(r, n => isC(n, '∫') || !!rate(n)) || !!(prime(trim(r)) || {}).n;

export function calcLines({ value, lettersOf, rnd, own, hintFor, words, compare }, ask = '', askedRows = [], askRate = null) {
  let defs = {}, D = [], anti = {}, zeros = {}, any = false; const q = String(ask || ''), radians = /\bradians?\b|\bdifferentiat|\bintegrat|d[a-zA-Z]\s*\/\s*d[a-z]\b|∫/i.test(q);
  const add = (y, row, l, x) => { (defs[y] = defs[y] || []).push({ row, l, x }); }, learn = (r, only) => { const s = cut(r); if (s.length < 2) return; const p = prime(s[0]), y = p && !p.n && p.x ? p.y : s[0].length === 1 && isL(s[0][0]) && !s[0][0].sup ? s[0][0].v : null; if (!y) return; const b = s[s.length - 1], l = lettersOf(b); if (l && !l.includes(y) && l.length) add(y, b, l, p ? p.x : null); };
  /* what y is, for values of the letters: a letter with a line of its own (u = 3x + 1) is worked out from it when it moves with x */
  const reach = (l, x, seen = []) => l.includes(x) || l.some(k => !seen.includes(k) && (defs[k] || []).some(d => reach(d.l, x, [...seen, k])));
  function val(row, l, vals, x, seen = []) { const v = { ...vals }; for (const k of l) if (k !== x && !seen.includes(k)) { const d = (defs[k] || []).slice().reverse().find(e => e.l.includes(x) || reach(e.l, x, [k])); if (d) v[k] = val(d.row, d.l, vals, x, [...seen, k]); } return value(row, v); }
  /* measured in the middle of nine points, twice; only when both agree is it believed */
  function slope(f, x, n) {
    const go = h => { const g = k => f(x + k * h); return n === 1 ? (4 / 5 * (g(1) - g(-1)) - (g(2) - g(-2)) / 5 + 4 / 105 * (g(3) - g(-3)) - (g(4) - g(-4)) / 280) / h : (-205 / 72 * g(0) + 8 / 5 * (g(1) + g(-1)) - (g(2) + g(-2)) / 5 + 8 / 315 * (g(3) + g(-3)) - (g(4) + g(-4)) / 560) / h / h; };
    const h = .012 * Math.max(1, Math.abs(x)), a = go(h), b = go(h / 2); return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) ? b : NaN;
  }
  const near = (a, b, t = 0) => Math.abs(a - b) <= Math.max(t, 2e-6 * Math.max(1, Math.abs(a), Math.abs(b)));
  /* f(vals) and g(vals) at places where both have a value: true, false, or null when there are too few */
  function agree(l, f, g, t = 0) { let n = 0; for (let k = 0; k < 40 && n < 6; k++) { const v = Object.fromEntries(l.map(x => [x, +((rnd() * (k % 3 ? 4 : 12) + .6) * (k % 4 === 3 ? -1 : 1)).toFixed(3)])), a = f(v), b = g(v); if (!Number.isFinite(a) || !Number.isFinite(b)) continue; if (!near(a, b, t)) return false; n++; if (!l.length) return true; } return n > 2 ? true : null; }
  const true_ = (d, r) => v => { const f = z => val(d.row, d.l, { ...v, [r.x]: z }, r.x); return slope(f, v[r.x], r.n); };
  const lets = (...a) => [...new Set(a.flat())];
  /* the numbers a question gives for x: x = 4, the point (4, 5), "when the side is 8 cm" */
  const num = t => { const m = /^([−-]?)(\d+(?:\.\d+)?)?(π)?(?:\/(\d+))?$/.exec(t.replace(/\s/g, '')); return !m || !m[2] && !m[3] ? NaN : (m[1] ? -1 : 1) * (m[2] ? +m[2] : 1) * (m[3] ? Math.PI : 1) / (m[4] || 1); }, NUM = String.raw`[−-]?(?:\d+(?:\.\d+)?π?|π)(?:\/\d+)?`;
  const places = (x, env) => {
    const o = [], named = [...q.matchAll(new RegExp(`(?<![A-Za-z^_])${x}\\s*=\\s*(${NUM})`, 'g'))].map(m => num(m[1])).filter(Number.isFinite); if (x in env) o.push(env[x]); o.push(...(zeros[x] || []), ...named); if (named.length) return o;
    let t = q.replace(new RegExp(`\\(\\s*(${NUM})\\s*,\\s*(${NUM})\\s*\\)`, 'g'), (m, a) => { o.push(num(a)); return ' '; }); if (/\b(?:origin|axis|start)\b/i.test(q)) o.push(0); t = t.replace(/\^[−-]?\d+|\^\([^)]*\)/g, ''); for (const m of t.matchAll(new RegExp(NUM, 'g'))) { const v = num(m[0]); if (Number.isFinite(v)) o.push(v); } return o;
  };
  /* "at 0.1 cm a second", "grows at 12π cm² a minute" */
  const rates = [...q.matchAll(new RegExp(`(${NUM})\\s*(?:[a-zA-Z²³°]+(?:\\^[23])?\\s*)?(?:\\/\\s*(?:s|min|h)\\b|(?:a|an|per|each|every)\\s+(?:second|minute|hour|day|week|month|year)\\b)`, 'g'))].map(m => num(m[1])).filter(Number.isFinite);
  const POINT = [...q.matchAll(new RegExp(`\\(\\s*(${NUM})\\s*,\\s*(${NUM})\\s*\\)`, 'g'))].map(m => [num(m[1]), num(m[2])]).filter(p => p.every(Number.isFinite));
  const NUMS = [...q.replace(/\^[−-]?\d+|\^\([^)]*\)|(\d) (?=\d{3}(?!\d))/g, '$1').matchAll(new RegExp(NUM, 'g'))].map(m => num(m[0])).filter(Number.isFinite);
  const same = (d, r) => d.y === r.y && d.x === r.x && d.n === r.n, fixed = (l, x) => !reach(l, x);
  const ok = more => ({ is: 'ok', ...more }), bad = (say, hint) => ({ is: 'wrong', say, ...(hint ? { hint } : {}) });
  /* one side of a derivative line against all that is known of it */
  function judge(r, row, l, tol, env, start) {
    const f = v => val(row, l, v, r.x), known = (defs[r.y] || []).filter(d => reach(d.l, r.x)), before = D.filter(d => same(d, r)), last = before[before.length - 1], has = reach(l, r.x);
    if (has) {
      let no = 0; for (const d of known) { const a = agree(lets(d.l, l, r.x).filter(k => k === r.x || !(defs[k] || []).some(e => reach(e.l, r.x))), true_(d, r), f, tol); if (a) return ok(); if (a === false) no++; }
      for (const d of before) if (!d.fixed) { const a = agree(lets(d.l, l, r.x), v => val(d.row, d.l, v, r.x), f, tol); if (a) return ok(); if (a === false && !known.length) no++; }
      if (r.n === 2) for (const d of D) if (d.y === r.y && d.x === r.x && d.n === 1 && !d.fixed) { const a = agree(lets(d.l, l, r.x), v => slope(z => val(d.row, d.l, { ...v, [r.x]: z }, r.x), v[r.x], 1), f, tol); if (a) return ok(); if (a === false) no++; }
      if (!no) return null; const good = m => { const g = lettersOf(m); if (!g) return false; const w = v => val(m, g, v, r.x); return known.some(d => agree(lets(d.l, g, r.x).filter(k => k === r.x || !(defs[k] || []).some(e => reach(e.l, r.x))), true_(d, r), w, tol)); };
      return known.length ? bad(`This is not the ${r.n === 2 ? 'second derivative' : 'derivative'} of what is ${start ? 'in the question' : 'above it'}.`, hintFor(row, good)) : bad('This is not equal to what is above it.');
    }
    /* no x in it: a value was put in, or it is the same all along the curve */
    const v0 = l.length ? null : f({}); if (last && last.fixed && agree(lets(last.l, l), v => val(last.row, last.l, v, r.x), f, tol + (last.tol || 0))) return ok();
    const curves = [...known.map(d => [lets(d.l), true_(d, r)]), ...D.filter(d => d.y === r.y && d.x === r.x && !d.fixed && d.n <= r.n).map(d => [d.l, d.n === r.n ? v => val(d.row, d.l, v, r.x) : v => slope(z => val(d.row, d.l, { ...v, [r.x]: z }, r.x), v[r.x], 1)])], at = places(r.x, env);
    for (const [ls, g] of curves) { if (agree(lets(ls, l, r.x), g, f, tol)) return ok(); for (const x of at) if (agree(lets(ls, l).filter(k => k !== r.x), v => g({ ...v, [r.x]: x }), f, tol)) return ok(); }
    /* the chain rule: dV/dt = dV/dr × dr/dt, with the rate the question gives */
    if (r.n === 1 && v0 !== null) { const F = D.filter(d => d.n === 1 && !d.l.length && d.fixed), w = d => val(d.row, d.l, {}, d.x), eq = z => Number.isFinite(z) && near(z, v0, tol); for (const d of F) { if (d.y === r.y && d.x !== r.x) { const k = [...F.filter(e => e.y === d.x && e.x === r.x).map(w), ...rates]; if (k.some(z => eq(w(d) * z))) return ok(); } if (d.x === r.y && d.y !== r.y) { const k = [...F.filter(e => e.y === d.y && e.x === r.x).map(w), ...rates]; if (k.some(z => eq(z / w(d)))) return ok(); } } }
    if (last && last.fixed && !last.number && own(row)) return bad('This is not equal to what is above it.'); if (!curves.length && start) return { is: 'first' };
    return { is: 'skip', say: at.length && curves.length ? 'A value is put in here. Look that it is the right one.' : 'The app cannot see where this rate comes from. Look at it yourself.' };
  }
  function take(raw, start, env, tolOf) {
    const s = cut(trim(raw)); if (s.length < 2) return null; const h = s[0], p = h.length === 1 ? rate(h[0]) : prime([...h, C('=')]), r = p && (p.n || !h[0].num) ? p : null; if (!r || s.some(x => !x.length)) return null; if (s.slice(1).some(words)) return null;
    /* f(2) = 5, f'(2) = 4 */
    const sides = s.slice(1).map(x => ({ row: x, l: lettersOf(x) })); if (r.at) { const d = (defs[r.y] || []).find(e => e.x), k = lettersOf(r.at); any = any || r.n > 0; if (!d || !k || k.length || sides.some(x => !x.l)) return d ? { is: 'skip', say: 'This line could not be read.' } : null; const x = value(r.at, {}), g = r.n ? slope(z => val(d.row, d.l, { [d.x]: z }, d.x), x, r.n) : val(d.row, d.l, { [d.x]: x }, d.x); if (!Number.isFinite(g) || d.l.length > 1) return { is: 'skip', say: 'This line could not be worked out.' }; return sides.every(q_ => near(value(q_.row, {}), g, tolOf(q_.row))) ? ok() : bad(r.n ? 'This is not the value of the derivative there.' : 'This is not the value there.'); }
    /* f(x) = x² + 1 */
    if (!r.n) { if (sides.some(x => !x.l)) return null; const x0 = sides[0], old = (defs[r.y] || []).slice(-1)[0]; for (const a of sides.slice(1)) if (agree(lets(x0.l, a.l), v => value(x0.row, v), v => value(a.row, v)) === false) return bad('The two sides of an = sign here are not equal.'); add(r.y, sides[sides.length - 1].row, sides[sides.length - 1].l, r.x); if (!old || start) return { is: start ? 'first' : 'maybe', ...(start ? {} : { say: 'A new function. If it is given, that is fine.' }) }; return agree(lets(old.l, x0.l), v => value(old.row, v), v => value(x0.row, v)) === false ? { is: 'maybe', say: 'This is not the same as the function above. If it is a new one, that is fine.' } : ok(); }
    any = true; if (sides.some(x => !x.l)) return { is: 'skip', say: 'This line has something that cannot be read as maths.' };
    let j = null; for (const x of sides) { const t = tolOf(x.row), v = judge(r, x.row, x.l, t, env, start) || { is: start ? 'first' : 'maybe', say: start ? undefined : 'The app does not know what this is the derivative of.' }; const f = fixed(x.l, r.x); D.push({ ...r, row: x.row, l: x.l, fixed: f, tol: t, number: f && !!own(x.row) }); if (v.is === 'wrong') { j = v; break; } if (!j || j.is === 'ok' || j.is === 'first') j = v; }
    if (j.say === undefined) delete j.say; return j;
  }
  /* ---------- integrals ---------- */
  const GX = [.1488743389816312, .4333953941292472, .6794095682990244, .8650633666889845, .9739065285171717], GW = [.2955242247147529, .2692667193099963, .219086362515982, .1494513491505806, .0666713443086881];
  function area(f, a, b) { const go = n => { let s = 0; for (let i = 0; i < n; i++) { const l = a + (b - a) * i / n, h = (b - a) / n / 2, m = l + h; GX.forEach((x, k) => { s += GW[k] * h * (f(m - h * x) + f(m + h * x)); }); } return s; }, p = go(40), q_ = go(80); return Number.isFinite(q_) && Math.abs(p - q_) <= 1e-5 * Math.max(1, Math.abs(q_)) ? q_ : NaN; }
  /* √x has no slope at 0: x = t⁴ takes that away, at the end that needs it */
  const smooth = (f, a, b) => { const v = area(f, a, b), w = area(t => f(a + (b - a) * t ** 4) * (b - a) * 4 * t ** 3, 0, 1); return Number.isFinite(w) && Math.abs(v - w) > 1e-10 * Math.max(1, Math.abs(w)) || !Number.isFinite(v) ? w : v; };
  /* a number as it stands in a line */
  const lit0 = w => { const z = Math.round(w * 1e9) / 1e9; if (Math.abs(w) < 1e-9) w = 0; return P([...(w < 0 ? [C('−')] : []), ...[...(Number.isInteger(z) ? String(Math.abs(z)) : Math.abs(w).toFixed(9))].map(C)]); };
  /* [x²] with limits 1 and 3: what is inside at 3, less what is inside at 1. null when it cannot be worked out */
  function square(row) {
    const o = []; for (let i = 0; i < row.length; i++) {
      const n = row[i]; let body = null, end = i; if (n.type === 'paren' && limits(n)) body = n.body; else if (isC(n, '[')) { let d = 0, j = i; for (; j < row.length; j++) { if (isC(row[j], '[')) d++; else if (isC(row[j], ']') && !--d) break; } if (j < row.length && limits(row[j])) { body = row.slice(i + 1, j); end = j; } }
      if (!body) { o.push(n); continue; }
      const m = row[end], l = lettersOf(body), a = value(m.sub, {}), b = value(m.sup, {}); if (!l || l.length > 1 || !Number.isFinite(a) || !Number.isFinite(b)) return null;
      const f = x => value(body, l.length ? { [l[0]]: x } : {}), w = f(b) - f(a); if (!Number.isFinite(w)) return null; o.push(lit0(w)); i = end;
    } return o;
  }
  function clear(row) {
    if (row.some(limits)) { any = true; row = square(row); if (!row) return null; }
    if (!deep(row, n => isC(n, '∫'))) return row; any = true; const l = signs(row); if (!l || l.some(k => !k.lo)) return l && !l.length ? null : l ? row : null; const out = []; let at = 0;
    for (const k of l) { const v = lettersOf(k.body), a = value(k.lo, {}), b = value(k.hi, {}); if (!v || v.some(z => z !== k.x) || !Number.isFinite(a) || !Number.isFinite(b)) return null; let w = smooth(x => value(k.body, { [k.x]: x }), a, b); if (!Number.isFinite(w)) return null; out.push(...trim(row.slice(at, k.from)).length ? row.slice(at, k.from) : [], lit0(w)); at = k.to; }
    return [...out, ...row.slice(at)];
  }
  /* what is under each ∫ is a curve that is known, so A = ∫… is not out of nowhere */
  const known = row => { const l = signs(trim(row).flatMap(n => (isC(n, '=') ? [] : [n]))); return !!l && l.length > 0 && l.every(k => { const b = lettersOf(k.body); return b && Object.values(defs).flat().some(d => d.l.includes(k.x) && agree(lets(d.l, b, k.x), v => val(d.row, d.l, v, k.x), v => val(k.body, b, v, k.x))); }); };
  function whole(row, start) {
    const s = cut(trim(row)), l = s.map(signs); if (!l.some(x => x && x.length)) return null; any = true; if (l.every(x => x && x.every(k => k.lo))) return null;   /* they are numbers: see clear */ if (l.some(x => !x) || s.some(x => !x.length)) return { is: 'skip', say: 'This integral could not be read.' };
    const k = l.findIndex(x => x.length), I = l[k], x = I[0].x; if (l.filter(q_ => q_.length).length > 1 && l.some((q_, i) => q_.length > 1) || I.some(q_ => q_.lo || q_.x !== x)) return { is: 'skip', say: 'This integral could not be read.' };
    /* the slope of a side with ∫ in it: each ∫ gives back what is under it */
    const back = i => { const J = l[i], r = s[i]; if (J.length === 1 && !J[0].from && J[0].to === r.length) { const b = J[0].body, q_ = lettersOf(b); return J[0].x === x && q_ ? { l: q_, f: v => val(b, q_, v, x) } : null; } const cf = J.length === 1 && J[0].to === r.length ? trim(r.slice(0, J[0].from)) : null; if (!cf || !cf.length) return null; const minus = cf.length === 1 && '−-'.includes(cf[0].v), g = minus ? [] : lettersOf(cf), q_ = lettersOf(J[0].body); return J[0].x === x && g && q_ && !g.includes(x) && !cf.some((n, i_) => i_ && n.type === 'char' && '+−-'.includes(n.v)) ? { l: lets(g, q_), f: v => (minus ? -1 : value(cf, v)) * val(J[0].body, q_, v, x) } : null; };
    const src = back(k); if (!src) return { is: 'skip', say: 'This integral is not read yet.' }; let j = null;
    for (const [i, r] of s.entries()) {
      if (i === k) continue; if (l[i].length) { const b = back(i); if (!b) return { is: 'skip', say: 'This integral is not read yet.' }; if (agree(lets(b.l, src.l, x), b.f, src.f) === false) return bad('What is under the two ∫ signs is not equal.'); j = ok(); continue; }
      if (r.length === 1 && isL(r[0]) && !r[0].sup && r[0].v !== x) { const y = r[0].v; anti[y] = { x, ...src }; const known = [...D.filter(d => d.y === y && d.x === x && d.n === 1 && !d.fixed), ...Object.values(defs).flat().filter(d => d.l.includes(x))]; if (!j) j = known.some(d => agree(lets(d.l, src.l, x), v => val(d.row, d.l, v, x), src.f)) ? ok() : { is: start ? 'first' : 'maybe', ...(start ? {} : { say: 'The app does not see where this comes from. If it is given, that is fine.' }) }; continue; }
      j = judgeAnti(r, { x, ...src }); if (j.is !== 'ok') return j;
    } return j || { is: start ? 'first' : 'skip', ...(start ? {} : { say: 'There is no = sign here, so there is nothing to compare.' }) };
  }
  function judgeAnti(r, a) {
    const l = lettersOf(r); if (!l) return { is: 'skip', say: 'This line has something that cannot be read as maths.' }; const f = m => { const g = lettersOf(m); return g ? agree(lets(g, a.l, a.x), v => slope(z => value(m, { ...v, [a.x]: z }), v[a.x], 1), a.f) : null; }, t = f(r);
    if (t === null) return { is: 'skip', say: 'This line could not be worked out.' }; if (!t) return bad('Differentiate this: it does not give back what is under the ∫ sign.', hintFor(r, m => f(m) === true)); return l.some(x => x !== a.x && !a.l.includes(x)) ? ok() : { is: 'maybe', say: 'This is an integral, but without limits it needs + c.' };
  }
  /* ---------- an ordinary line, S as working.js reads it, with the verdict it got ---------- */
  const level = /\b(?:gradient|slope|rising|falling|grows?|rate|speed|velocity)\b/i.test(q) ? [...q.matchAll(new RegExp(NUM, 'g'))].map(m => num(m[0])).filter(Number.isFinite) : [];
  function plain(S, j, env = {}) {
    if (S.expr || S.cont || !any && !D.length) return j; const a = S.alts.length === 1 ? S.alts[0].s : null;
    if (a && a.length > 1 && a[0].row.length === 1 && a[0].l.length === 1 && !a[0].row[0].sup) { const y = a[0].l[0], k = anti[y], r = a[a.length - 1]; if (k && reach(r.l, k.x) && !r.l.includes(y)) { const v = judgeAnti(r.row, k); delete anti[y]; if (v.is !== 'wrong' || j.is !== 'ok') return v; } }
    if (j.is === 'ok' || j.is === 'wrong') return j; const two = a && a.length === 2 && S.alts.length === 1, lone = two && a[0].row.length === 1 && a[0].l.length === 1 && !a[0].row[0].sup ? a[0].l[0] : null;
    if (lone && !a[1].l.length) {   /* y = 2³ − 12 × 2 + 5: the curve at one of the answers above, or at a value the question gives */
      const v = value(a[1].row, {}), t = own(a[1].row) && /\./.test(txt(a[1].row)) ? .5 * 10 ** -txt(a[1].row).split('.')[1].length * 1.001 : 0; for (const d of (defs[lone] || []).slice().reverse()) for (const x of d.l) { const rest = d.l.filter(k => k !== x); if (rest.some(k => !(k in env))) continue; if (places(x, env).some(x0 => near(val(d.row, d.l, { ...env, [x]: x0 }, x), v, t))) return ok(); }
      /* c = 10: what there was at the start */ if (!POINT.length) for (const y in defs) { const d = defs[y].slice(-1)[0], x = d.l.find(k => k !== lone); if (d.l.length === 2 && d.l.includes(lone) && near(value(d.row, { [x]: 0, [lone]: v }), v) && near(value(d.row, { [x]: 0, [lone]: v + 1 }), v + 1) && (v === 0 || NUMS.includes(v))) return ok(); }
    }
    /* 7 = 2 × 1² + c: a point of the question put into the curve */
    if (two && S.l.length === 1) { const k = S.l[0]; for (const [x0, y0] of POINT.length ? POINT : [0, ...NUMS].map(n => [0, n])) for (const y in defs) for (const d of defs[y]) { if (!d.l.includes(k)) continue; const x = d.l.includes('x') ? 'x' : d.l.find(z => z !== k); if (!x || x === k) continue; const at = w => { const e = { ...Object.fromEntries(d.l.map(z => [z, w])), ...env, [x]: x0 }, f0 = value(d.row, { ...e, [k]: 0 }), f1 = value(d.row, { ...e, [k]: 1 }); return (y0 - f0) / (f1 - f0); }, c = at(1.7), g = z => value(a[0].row, { [k]: z }) - value(a[1].row, { [k]: z }); if (Number.isFinite(c) && near(c, at(4.3)) && near(g(c), 0) && !near(g(c + 1), 0)) return ok(); } }
    /* u = 3x + 1, a letter for a part of it; and y = u⁴ */
    if (lone && a[1].l.length && !a[1].l.includes(lone)) { const r = a[1]; for (const d of (defs[lone] || []).slice(0, 1)) for (const x of d.l) if (reach(r.l, x) && agree(lets(d.l), v => val(d.row, d.l, v, x), v => val(r.row, r.l, v, x))) return ok(); if (!defs[lone] && !new RegExp(`(?<![A-Za-z])${lone}(?![A-Za-z])`).test(q) && /[uvwz]/.test(lone) && r.l.length === 1) return { is: 'maybe', say: 'A letter for a part of it. If that is what you mean, it is fine.' }; }
    /* the tangent and the normal: through a point of the curve that the question gives, with the gradient found there, or −1 over it */
    const lit = v => [...(v < 0 ? [C('−')] : []), ...[...Math.abs(v).toFixed(10).replace(/\.?0+$/, '')].map(C)], at_ = D[D.length - 1]; if (at_ && at_.fixed && at_.n === 1 && !at_.l.length && a && a.length === 2 && S.l.length === 2 && S.l.includes(at_.x) && S.l.includes(at_.y)) {
      const m = val(at_.row, [], {}, at_.x); for (const d of defs[at_.y] || []) for (const x0 of d.l.every(x => x === at_.x) ? places(at_.x, {}) : []) { if (!near(true_(d, at_)({ [at_.x]: x0 }), m)) continue; const y0 = val(d.row, d.l, { [at_.x]: x0 }, at_.x); for (const k of m ? [m, -1 / m] : [0]) { const E = { alts: [{ s: [{ row: [C(at_.y)], l: [at_.y] }, { row: [...lit(y0), C('+'), P(lit(k)), P([C(at_.x), C('−'), P(lit(x0))])], l: [at_.x] }] }], l: [at_.x, at_.y] }, t = compare(E, S); if (t && !t.lost && !t.extra) return ok(); } }
    }
    /* dy/dx = 0 where the curve is level, or the gradient the question gives; the zeros of it, however they are written */
    if (S.l.length) for (const d of D.slice().reverse()) {
      if (d.fixed || d.l.some(x => x !== d.x) || S.l.some(x => x !== d.x) || S.alts.some(z => z.s.length !== 2)) continue; if (a) for (const [p, q_] of [[a[0], a[1]], [a[1], a[0]]]) if (!q_.l.length && p.l.length && agree([d.x], v => value(p.row, v), v => val(d.row, d.l, v, d.x)) && [0, ...level].some(n => near(value(q_.row, {}), n))) return ok();
      for (const n of [0, ...level]) { const E = { alts: [{ s: [{ row: d.row, l: d.l }, { row: [...(n < 0 ? [C('−')] : []), ...[...String(Math.abs(n))].map(C)], l: [] }] }], l: d.l }; const t = compare(E, S); if (t && !t.lost && !t.extra) return ok(); if (t && t.lost && !t.extra && n === 0) return { is: 'lost', say: 'An answer of dy/dx = 0 is missing. If the question leaves it out, that is right.'.replace('dy/dx', `${d.n === 2 ? 'the second derivative' : `d${d.y}/d${d.x}`}`) }; }
    }
    return j;
  }
  function note(S) { if (S.expr || S.cont) return; { const z = S.alts.map(a => (a.s.length === 2 && a.s[0].row.length === 1 && a.s[0].l.length === 1 && !a.s[0].row[0].sup && !a.s[1].l.length ? [a.s[0].l[0], value(a.s[1].row, {})] : null)); if (z.every(Boolean) && new Set(z.map(x => x[0])).size === 1) zeros[z[0][0]] = z.map(x => x[1]); } if (S.alts.length !== 1) return; const s = S.alts[0].s; if (s.length > 1 && s[0].row.length === 1 && s[0].l.length === 1 && !s[0].row[0].sup) { const r = s[s.length - 1], y = s[0].l[0]; if (r.l.length && !r.l.includes(y)) add(y, r.row, r.l, null); } }
  const begin = () => { defs = {}; D = []; anti = {}; zeros = {}; for (const r of askedRows) learn(r); if (askRate) { const s = cut(askRate), p = s.length === 2 && s[0].length === 1 && rate(s[0][0]), l = p && lettersOf(s[1]); if (l) D.push({ ...p, row: s[1], l, fixed: fixed(l, p.x), tol: 0 }); } };
  begin(); any = radians;
  return { take, clear, whole, known, plain, note, fresh: begin, here: () => any };
}
/* "A curve has gradient dy/dx = 3x² − 4x and passes": the derivative a question gives, as text */
export function rateIn(text) { const m = /(d²?\^?2?[A-Za-z]\s*\/\s*d[a-zA-Z](?:²|\^2)?)\s*=\s*(.+)/.exec(String(text || '')); if (!m || /²|\^/.test(m[1])) return null; const w = m[2].split(/(?<=\s)/), o = []; for (const x of w) { if (/^(?!sin|cos|tan)[A-Za-z₦]{2,}/.test(x) || /^[a-z]{2,}/.test(x) && !/^(sin|cos|tan)/.test(x)) break; o.push(x); if (/[,.;?]\s*$/.test(x)) break; } const t = o.join('').replace(/[,.;?\s]+$/, ''); return t ? `(${m[1].replace(/\s*\/\s*/, ')/(')})=${t}` : null; }
