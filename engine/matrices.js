/* Matrices, read for Check my working (engine/working.js) and the marking (engine/marking.js): sums, products, inverses, powers, determinants, and an
   equation of matrices with letters in it. No drawing, nothing is kept. What cannot be read is null, never wrong.
     dets(row, names) → the row with each determinant written out as a sum, so that it is worked out like any other: |2 4; 1 3| is (2×3 − 4×1)
     matrixLines({ num }, given) → { take(row): a verdict, or null when it is no line of matrices; scalar(f, letters): does an equation such as x + y = 5
       come from the matrices above; names } */
const C = v => ({ type: 'char', v, mode: 'math' }), isC = (n, v) => !!n && n.type === 'char' && n.v === v, gap = n => n.type === 'space' || isC(n, ' ');
const trim = r => { let i = 0, j = r.length; while (i < j && gap(r[i])) i++; while (j > i && gap(r[j - 1])) j--; return r.slice(i, j); };
const cut = (r, s) => { const o = [[]]; for (const n of r) if (n.type === 'char' && s.includes(n.v)) o.push([]); else o[o.length - 1].push(n); return o.map(trim); };
const cap = n => !!n && n.type === 'char' && /^[A-Z]$/.test(n.v), up = n => (n.sup ? n.sup.map(q => q.v || '?').join('').replace('-', '−') : ''), P = body => ({ type: 'paren', open: '(', close: ')', body });
const cells = n => Array.from({ length: n.rows }, (_, r) => Array.from({ length: n.cols }, (_, c) => trim(n[`m${r}${c}`] || [])));
const isMx = n => !!n && n.type === 'matrix' && n.open !== '|';
/* a determinant as a sum of nodes, down its first row */
const expand = M => (M.length === 1 ? M[0][0] : M.length === 2 ? [P(M[0][0]), C('×'), P(M[1][1]), C('−'), P(M[0][1]), C('×'), P(M[1][0])]
  : M[0].flatMap((x, j) => [...(j ? [C(j % 2 ? '−' : '+')] : []), P(x), C('×'), P(expand(M.slice(1).map(r => r.filter((_, k) => k !== j))))]));
export function dets(row, names = {}, sole = () => null) {
  const out = [], of = l => names[l] || sole(l), full = n => cells(n).every(r => r.every(c => c.length));
  for (let i = 0; i < row.length; i++) {
    const n = row[i]; if (n.type === 'matrix' && n.open === '|' && n.rows === n.cols && full(n)) { out.push({ ...P(expand(cells(n).map(r => r.map(c => dets(c, names, sole))))), ...(n.sup ? { sup: n.sup } : {}) }); continue; }
    /* det(A), det A, |A|, |2A| */
    let k = -1, inside = null; if (isC(n, 'd') && isC(row[i + 1], 'e') && isC(row[i + 2], 't')) { let j = i + 3; while (row[j] && gap(row[j])) j++; if (row[j] && row[j].type === 'paren') { inside = row[j].body; k = j; } else if (cap(row[j]) || isMx(row[j])) { inside = [row[j]]; k = j; } } else if (isC(n, '|')) { const j = row.findIndex((q, x) => x > i && isC(q, '|')); if (j > i) { inside = row.slice(i + 1, j); k = j; } }
    if (inside) { const r = trim(inside), last = r[r.length - 1], m = last && !last.sup && (isMx(last) ? last : cap(last) ? of(last.v) : null), by = r.slice(0, -1).filter(q => !gap(q) && !isC(q, '×')); if (m && m.rows === m.cols && full(m) && by.every(q => q.type === 'frac' || q.type === 'char' && /[\d.−-]/.test(q.v))) { out.push({ ...P(expand(cells(m).map(x => x.map(c => (by.length ? [P(by), C('×'), P(c)] : c))))), ...(row[k].sup ? { sup: row[k].sup } : {}) }); i = k; continue; } }
    const m = { ...n }; for (const q in m) if (Array.isArray(m[q])) m[q] = dets(m[q], names, sole); out.push(m);
  } return out;
}

/* ---------- worked out in numbers */
const near = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b)), size = m => `${m.length}×${m[0].length}`;
const mul = (a, b) => a.map(r => b[0].map((_, j) => r.reduce((s, x, k) => s + x * b[k][j], 0)));
function inverse(a) { const n = a.length; if (a[0].length !== n) return null; const m = a.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]), w = Math.max(...a.flat().map(Math.abs), 1e-9); for (let c = 0; c < n; c++) { let b = c; for (let i = c; i < n; i++) if (Math.abs(m[i][c]) > Math.abs(m[b][c])) b = i; if (Math.abs(m[b][c]) < 1e-9 * w) return null; [m[c], m[b]] = [m[b], m[c]]; const d = m[c][c]; m[c] = m[c].map(x => x / d); for (let i = 0; i < n; i++) if (i !== c) { const k = m[i][c]; m[i] = m[i].map((x, j) => x - k * m[c][j]); } } return m.map(r => r.slice(n)); }
/* the rows of a system tidied: its rank, and whether another row comes from them */
function reduce(M) { const R = M.map(r => r.slice()), w = R[0] ? R[0].length - 1 : 0, at = []; let top = 0; for (let c = 0; c < w; c++) { let b = -1; for (let i = top; i < R.length; i++) if (Math.abs(R[i][c]) > 1e-8 && (b < 0 || Math.abs(R[i][c]) > Math.abs(R[b][c]))) b = i; if (b < 0) continue; [R[top], R[b]] = [R[b], R[top]]; const d = R[top][c]; R[top] = R[top].map(x => x / d); for (let i = 0; i < R.length; i++) if (i !== top) { const k = R[i][c]; if (k) R[i] = R[i].map((x, j) => x - k * R[top][j]); } at.push(c); top++; } return { R: R.slice(0, top), at, clash: R.slice(top).some(r => Math.abs(r[w]) > 1e-6), full: top === w }; }
/* 'in': it comes from them; 'no': it cannot be true with them; null: they do not say */
function stands(sys, t) { if (sys.clash) return null; let y = t.slice(); const w = y.length - 1, big = Math.max(1, ...t.map(Math.abs)); sys.R.forEach((r, i) => { const k = y[sys.at[i]]; if (k) y = y.map((x, j) => x - k * r[j]); }); if (y.slice(0, w).some(x => Math.abs(x) > 1e-7 * big)) return null; return Math.abs(y[w]) <= 1e-6 * big ? 'in' : 'no'; }

export function matrixLines({ num }, asked = []) {
  const names = {}, rels = []; let last = null, only = null, z = 11, any = false; const rnd = () => (z = z * 48271 % 2147483647) / 2147483647;
  const has = r => r.some(n => isMx(n) || cap(n) && names[n.v] || n.type === 'paren' && has(n.body));
  const lets = (r, o = new Set()) => { for (const n of r) { if (n.type === 'char' && /^\p{L}$/u.test(n.v) && n.v !== 'π' && !names[n.v]) o.add(n.v); for (const k in n) if (Array.isArray(n[k]) && !(k === 'sup' && (cap(n) || isMx(n)))) lets(n[k], o); } return o; };
  /* a row → a matrix, { n } a number, { bad } when the orders do not fit, null when it is not read. X: matrices tried for letters that are looked for */
  function value(r, vals, X = {}) {
    const terms = []; let t = [], sign = 1; const put = () => { terms.push([sign, trim(t)]); t = []; }; for (const n of trim(r)) { const pre = t.filter(q => !gap(q)).at(-1); if ((isC(n, '+') || isC(n, '−') || isC(n, '-')) && !n.sup && !(pre && /[×÷*/]/.test(pre.v || ''))) { if (pre) { put(); sign = isC(n, '+') ? 1 : -1; } else if (!isC(n, '+')) sign = -sign; continue; } t.push(n); } put();
    let sum = null; for (const [sg, q] of terms) { const v = product(q, vals, X); if (!v || v.bad) return v; const w = v.n !== undefined ? { n: sg * v.n } : { m: v.m.map(x => x.map(y => sg * y)) }; if (!sum) sum = w; else if (w.n !== undefined && sum.n !== undefined) sum = { n: sum.n + w.n }; else if (!w.m || !sum.m || size(w.m) !== size(sum.m)) return w.m && sum.m ? { bad: 'Only matrices of the same order can be added or taken away.' } : null; else sum = { m: sum.m.map((x, i) => x.map((y, j) => y + w.m[i][j])) }; } return sum;
  }
  function product(q, vals, X) {
    let v = null, run = []; const times = w => { if (!w || w.bad) { v = w; return false; } if (!v) v = w; else if (v.n !== undefined && w.n !== undefined) v = { n: v.n * w.n }; else if (v.n !== undefined) v = { m: w.m.map(r => r.map(x => x * v.n)) }; else if (w.n !== undefined) v = { m: v.m.map(r => r.map(x => x * w.n)) }; else if (v.m[0].length !== w.m.length) { v = size(v.m) === '1×1' ? { m: w.m.map(r => r.map(x => x * v.m[0][0])) } : { bad: 'These two cannot be multiplied: the columns of the first are not as many as the rows of the second.' }; return !v.bad; } else v = { m: mul(v.m, w.m) }; return true; };
    const flush = () => { const r = run.filter((n, i) => !gap(n) || i && i < run.length - 1); run = []; let a = 0, b = r.length; while (a < b && (isC(r[a], '×') || gap(r[a]))) a++; while (b > a && (isC(r[b - 1], '×') || gap(r[b - 1]))) b--; const s = r.slice(a, b); if (!s.length) return true; if (s[0].type === 'char' && '/÷'.includes(s[0].v)) { v = null; return false; } const n = num(s, vals); if (!Number.isFinite(n)) { v = null; return false; } return times({ n }); };
    for (const n of q) {
      let m = null; if (isMx(n)) { m = cells(n).map(r => r.map(c => (c.length ? num(c, vals) : NaN))); if (m.flat().some(x => !Number.isFinite(x))) return null; } else if (cap(n) && (X[n.v] || names[n.v])) { if (X[n.v]) m = X[n.v]; else { const w = value([names[n.v]], vals); if (!w || !w.m) return null; m = w.m; } } else if (n.type === 'paren' && (has(n.body) || n.body.some(x => cap(x) && X[x.v]))) { const w = value(n.body, vals, X); if (!w || w.bad) return w; if (w.n !== undefined) { if (n.sup) return null; if (!flush() || !times(w)) return v; continue; } m = w.m; } else { run.push(n); continue; }
      const p = up(n); if (p === '−1') { m = inverse(m); if (!m) return { bad: 'This matrix has no inverse: its determinant is 0.' }; } else if (/^[2-6]$/.test(p)) { if (m.length !== m[0].length) return { bad: 'Only a square matrix has a power.' }; const o = m; for (let k = 1; k < +p; k++) m = mul(m, o); } else if (p === 'T' || p === '′') m = m[0].map((_, j) => m.map(r => r[j])); else if (p) return null;
      if (!flush() || !times({ m })) return v;
    } if (!flush()) return v; return v;
  }
  const flat = v => (v.n !== undefined ? [[v.n]] : v.m), pick = l => Object.fromEntries(l.map(x => [x, +(rnd() * 8 + .7).toFixed(2)]));
  /* two sides for the same letters → { ok } | { bad } | { size } | { at: the place where they part } | null */
  function same(a, b) { const l = [...new Set([...lets(a), ...lets(b)])]; for (let k = 0; k < 3; k++) { const vals = pick(l), x = value(a, vals), y = value(b, vals); if (!x || !y) return null; if (x.bad || y.bad) return { bad: x.bad || y.bad, mine: !!y.bad }; const p = flat(x), q = flat(y); if (size(p) !== size(q)) return { size: true }; for (let i = 0; i < p.length; i++) for (let j = 0; j < p[0].length; j++) if (!near(p[i][j], q[i][j])) return { at: p.length * p[0].length > 1 ? [i + 1, j + 1] : [] }; if (!l.length) break; } return { ok: true }; }
  const SHAPES = [[2, 2], [2, 1], [1, 2], [3, 1], [3, 3], [1, 3], [2, 3], [3, 2]];
  /* an equation of matrices as equations of the first power: one row for each place. l: the letters, and X11, X12 … for a matrix that is looked for */
  function system(a, b, X) {
    const small = [...new Set([...lets(a), ...lets(b)])].filter(x => x !== X); for (const [r, c] of X ? SHAPES : [[0, 0]]) { const l = [...small, ...(X ? Array.from({ length: r * c }, (_, i) => X + i) : [])]; const f = v => { const m = X ? { [X]: Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => v[X + (i * c + j)])) } : {}, x = value(a, v, m), y = value(b, v, m); if (!x || !y || x.bad || y.bad) return null; const p = flat(x), q = flat(y); return size(p) === size(q) ? p.flatMap((s, i) => s.map((t, j) => t - q[i][j])) : null; };
      const zero = Object.fromEntries(l.map(x => [x, 0])), c0 = f(zero); if (!c0) continue; const by = l.map(x => f({ ...zero, [x]: 1 })), p = Object.fromEntries(l.map((x, i) => [x, 1.3 + i * 1.17])), fp = f(p); if (!fp || by.some(q => !q)) continue; const rows = c0.map((k, i) => [...by.map(q => q[i] - k), k]); if (rows.some((s, i) => !near(fp[i], s[l.length] + l.reduce((t, x, j) => t + s[j] * p[x], 0)))) return null; return { l, rows, shape: X ? `${X}${r}${c}` : '' }; } return null;
  }
  const over = (sys, l) => sys.rows.map(r => [...l.map(x => { const i = sys.l.indexOf(x); return i < 0 ? 0 : r[i]; }), r[r.length - 1]]);
  function known(l) { let L = [...l], S = []; for (let k = 0; k < 3; k++) { S = rels.filter(s => s.l.some(x => L.includes(x))); L = [...new Set([...L, ...S.flatMap(s => s.l)])]; } return S.length ? { l: L, sys: reduce(S.flatMap(s => over(s, L))) } : null; }
  const OK = { is: 'ok' }, wrong = q => ({ is: 'wrong', say: q.bad || (q.size ? 'The order of the matrix is not the same as above.' : 'This is not equal to what is above it.'), ...(q.at && q.at.length ? { hint: `Look at row ${q.at[0]}, column ${q.at[1]}.` } : {}) });
  function take(row, first) {
    let r = trim(row); while (r.length && r[0].type === 'char' && '∴⇒⟹→'.includes(r[0].v)) r = trim(r.slice(1)); const ne = r.some(n => isC(n, '≠')); if (r.some(n => n.type === 'char' && '<>≤≥,≈'.includes(n.v))) return null; let s = cut(r, '=≠');
    const cont = s.length > 1 && !s[0].length; if (cont) s = s.slice(1); if (!s.some(has) && !(cont && last)) return null; if (s.some(x => !x.length)) return { is: 'skip', say: 'This line is not finished.' }; any = true;
    if (ne) { const q = s.length === 2 && same(s[0], s[1]); return !q || q.bad ? { is: 'skip', say: 'This line could not be worked out.' } : q.ok ? { is: 'wrong', say: 'These two are equal.' } : OK; }
    for (let i = cont ? 1 : 2; i < s.length; i++) { const q = same(s[i - 1], s[i]); if (q && !q.ok) return { is: 'wrong', say: 'The two sides of an = sign here are not equal.', ...(q.at && q.at.length ? { hint: wrong(q).hint } : {}) }; }
    const a = s[0], b = s[s.length - 1], before = last;
    if (cont || s.length === 1) { last = b; if (!before) return cont ? { is: 'skip', say: 'There is nothing above for this = sign to go on from.' } : { is: 'first' }; const q = same(before, a); if (!q) return { is: 'skip', say: 'This line could not be worked out.' }; if (q.ok) return OK; if (!cont) return { is: 'maybe', say: 'This is not equal to the matrix above. If it is a new one, that is fine.' }; if (q.bad && !q.mine) return { is: 'skip', say: q.bad }; return wrong(q); }
    const alone = a.length === 1 && cap(a[0]) && !a[0].sup ? a[0].v : null, caps = [...new Set([...a, ...b, ...[...a, ...b].flatMap(n => (n.type === 'paren' ? n.body : []))].filter(n => cap(n) && !names[n.v]).map(n => n.v))]; last = b;
    if (caps.length > 1) return first ? { is: 'first' } : { is: 'skip', say: 'This line has two matrices that are not given.' }; const X = caps[0];
    if (alone && X && !known(rels.flatMap(q => q.l).filter(x => x[0] === X && x.length > 1))) { const m = isMx(b[0]) && b.length === 1; if (m) names[X] = b[0]; const q = before && same(before, b); return q && q.ok ? OK : first ? { is: 'first' } : { is: 'maybe', say: 'If this is a new matrix, that is fine.' }; }
    if (!X && !lets(a).size && !lets(b).size) { const q = same(a, b); return !q ? { is: 'skip', say: 'This line could not be worked out.' } : q.ok ? OK : q.at ? { is: 'wrong', say: 'The two sides of this line are not equal.', ...(q.at.length ? { hint: wrong(q).hint } : {}) } : { is: 'wrong', say: q.bad || 'The two sides have different orders.' }; }
    const sys = system(a, b, X); if (!sys) { const q = same(a, b); if (q && q.ok) return OK; return first ? { is: 'first' } : { is: 'skip', say: q && q.bad || 'This line could not be worked out.' }; }
    const k = known(sys.l), all = k && over(sys, k.l), miss = k && sys.l.some(x => !k.l.includes(x)); let v = { is: first || !k ? 'first' : 'maybe', say: 'This line does not follow from the lines above. If it is a new equation, that is fine.' };
    if (k && !miss) { const w = all.map(t => stands(k.sys, t)), bad = w.indexOf('no'); if (w.every(x => x === 'in')) v = OK; else if (bad >= 0) { const c = sys.shape ? +sys.shape.at(-1) : 0; v = { is: 'wrong', say: 'This does not come from what is given.', ...(c && all.length > 1 && alone ? { hint: `Look at row ${Math.floor(bad / c) + 1}, column ${bad % c + 1}.` } : {}) }; } } if (v.is !== 'ok') { if (v.is === 'first') delete v.say; }
    if (v.is === 'wrong') rels.length = 0; rels.push(sys);   /* what comes after a slip is held against the slip */ if (alone && b.length === 1 && isMx(b[0])) names[X] = b[0]; return v;
  }
  /* an equation in letters after the matrices: f(values) is one side less the other */
  function scalar(f, l) { if (!l.length) return null; const k = known(l); if (!k || l.some(x => !k.l.includes(x))) return null; const zero = Object.fromEntries(l.map(x => [x, 0])), c = f(zero), a = l.map(x => f({ ...zero, [x]: 1 }) - c), p = Object.fromEntries(l.map((x, i) => [x, 1.3 + i * 2.17])); if (![c, ...a].every(Number.isFinite) || !near(f(p), c + l.reduce((s, x, i) => s + a[i] * p[x], 0))) return null; const v = stands(k.sys, [...k.l.map(x => (l.includes(x) ? a[l.indexOf(x)] : 0)), c]); if (v === 'no' && real()) { rels.length = 0; rels.push({ l: [...l], rows: [[...a, c]], shape: '' }); } return v; }
  const real = () => any || rels.some(s => !s.given);
  /* what the question gives */
  const loose = []; for (const r of asked) { const s = cut(r, '='); if (s.length === 2 && s[0].length === 1 && cap(s[0][0]) && s[1].length === 1 && isMx(s[1][0])) names[s[0][0].v] = s[1][0]; else if (s.length === 1 && s[0].length === 1 && isMx(s[0][0])) loose.push(s[0][0]); }
  for (const r of asked) { const s = cut(r, '='); if (s.length === 2 && s.every(x => x.length) && !(s[0].length === 1 && cap(s[0][0]) && names[s[0][0].v])) { try { take(r, true); } catch (e) { /* not read */ } } } if (loose.length === 1) only = loose[0]; last = null; any = false;
  /* the equations of the question belong with them: x + 2y = 5 is the first row of (1 2; 3 4)(x; y) = (5; 11) */
  const give = (f, l) => { const zero = Object.fromEntries(l.map(x => [x, 0])), c = f(zero), a = l.map(x => f({ ...zero, [x]: 1 }) - c), p = Object.fromEntries(l.map((x, i) => [x, 1.3 + i * 2.17])); if ([c, ...a].every(Number.isFinite) && near(f(p), c + l.reduce((s, x, i) => s + a[i] * p[x], 0))) rels.push({ l: [...l], rows: [[...a, c]], shape: '', given: true }); };
  return { take, scalar, give, names, rest() { last = null; }, get any() { return any; }, get real() { return real(); }, sole: l => { if (only && !names[l]) names[l] = only; return names[l] || null; }, inv: r => { if (only) for (const n of r) if (cap(n) && !names[n.v] && up(n) === '−1') names[n.v] = only; }, rels, value: r => value(r, {}) };
}
