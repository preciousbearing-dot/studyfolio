/* Typing maths with the phone keyboard (spec TYPE-12): text such as x^2, sqrt(16), 1/2 or log(10), typed with Gboard, made
   into the notebook's own structures (a power, a root, a stacked fraction, brackets) by the "Make maths" chip.
   mathify(text) gives the nodes (without ids; a paste gives them ids) or null when there is nothing to make or the text does
   not read as maths, so the text then stays exactly as typed. Nothing here becomes markup: only the engine's own nodes. */
const WORDS = { pi: 'π', theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', mu: 'μ', sigma: 'σ', phi: 'φ', delta: 'δ', inf: '∞', infinity: '∞' };
const SIGNS = [['<=', '≤'], ['>=', '≥'], ['!=', '≠'], ['+-', '±'], ['->', '→'], ['*', '×']];
const FNS = ['cosec', 'sqrt', 'cbrt', 'sin', 'cos', 'tan', 'sec', 'cot', 'log', 'ln'];
const MAX = 400;
const isLetter = c => /^\p{L}$/u.test(c);
const isDigit = c => /^[0-9]$/.test(c);
/* a matrix as a copy of one is written (MATH-16): (2 5; 1 3), a column (4; 1), a determinant |3 1; 2 4|, a row (1 -4 2). → { end, open, rows: [[text]] } or null.
   One row is read only when nothing else could be meant: not (10 000), (1 1/2), (3 m) or (sin x) */
const CLOSE = { '(': ')', '[': ']', '|': '|' };
export function matrixAt(chars, from) {
  const open = chars[from], shut = CLOSE[open]; if (!shut) return null; const rows = [['']]; let d = 0, i = from + 1; const cell = c => { rows[rows.length - 1][rows[rows.length - 1].length - 1] += c; };
  for (; i < chars.length; i++) { const c = chars[i]; if (!d && c === shut) break; if (c === '(' || c === '{' || c === '[') d++; else if (c === ')' || c === '}' || c === ']') { d--; if (d < 0) return null; }
    if (!d && c === ';') rows.push(['']); else if (!d && c === ' ') { if (rows[rows.length - 1].at(-1)) rows[rows.length - 1].push(''); } else if (',=<>≤≥≠:'.includes(c) || c === '\n') return null; else cell(c); }
  if (i >= chars.length) return null; for (const r of rows) if (r.length > 1 && !r.at(-1)) r.pop(); const n = rows[0].length; if (rows.length > 4 || n > 4 || rows.some(r => r.length !== n || r.some(c => !c || /^[+×÷*/−-]$|[+×÷*/−-]$|^[+×÷*/]/.test(c)))) return null;
  if (rows.length === 1) { const r = rows[0]; if (n < 2 || open === '|' || r.some(c => /\p{L}{2}|\p{L}\./u.test(c)) || r.some((c, k) => k && (/^\d{3}(?!\d)/.test(c) || /\d$/.test(r[k - 1]) && /^\d+\/\d/.test(c))) || !r.some(c => /\d/.test(c)) || n === 2 && /^[−-]/.test(r[1]) && !(chars[i + 1] === '(' && ((matrixAt(chars, i + 1) || {}).rows || []).length > 1) || /^\p{L}$/u.test(r[n - 1]) && n === 2 && /^\d+$/.test(r[0])) return null; }
  else if (rows.some(r => r.some(c => /\p{L}{4}/u.test(c)))) return null; return { end: i + 1, open, rows };
}

export function mathify(text) {
  let s = String(text ?? '');
  if (!s.trim() || s.length > MAX) return null;
  s = s.replace(/([\d)]|(?<![A-Za-z])[nr])!=/g, '$1! =');   /* 4!=24 is a factorial, x != 3 is not */
  for (const [a, b] of SIGNS) s = s.split(a).join(b);
  const chars = [...s];
  let i = 0, made = false;
  const ch = v => ({ type: 'char', v, mode: 'math' });
  const fail = () => { throw new Error('not maths'); };
  /* a group in brackets: the row inside it */
  function group() { i++; const r = seq(')'); if (chars[i] !== ')') fail(); i++; return r; }
  /* a run of letters, read as one word */
  function word() { let w = ''; while (i < chars.length && isLetter(chars[i])) w += chars[i++]; return w; }
  /* what a function name or sign works on: a bracket group (its inside), or a number, or one letter */
  function operand(one) {
    if (chars[i] === '(') return group();
    const out = [];
    if (chars[i] === '-' || chars[i] === '+' || chars[i] === '−') out.push(ch(chars[i++] === '+' ? '+' : '−'));
    if (isDigit(chars[i]) || chars[i] === '.') { while (i < chars.length && (isDigit(chars[i]) || chars[i] === '.' && (isDigit(chars[i + 1] || '') || !out.some(n => isDigit(n.v))))) out.push(ch(chars[i++])); return out; }
    if (isLetter(chars[i])) { const from = i, w = word(); if (WORDS[w]) return out.concat(ch(WORDS[w])); if (one) { i = from + 1; return out.concat(ch(w[0])); } for (const c of w) out.push(ch(c)); return out; }
    fail();
  }
  /* a power or subscript on the node before it (a lone one gets an empty base) */
  function script(row, kind) {
    i++;
    let base = row[row.length - 1];
    const scriptable = base && base.type !== 'space' && !(base.type === 'char' && /^[+\-−×÷=<>≤≥≠±,;:/]$/.test(base.v));
    if (!scriptable) { base = { type: 'gap' }; row.push(base); }
    if (base[kind] !== undefined) fail();
    base[kind] = operand(kind === 'sup'); made = true;   /* a^nb^n is aⁿbⁿ: a power with no brackets is one number or one letter */
  }
  /* a root of what follows: √(x+1), sqrt16; cbrt has 3 written in its index */
  function root(index) { const rad = operand(); made = true; return index ? { type: 'root', index: [ch(index)], rad } : { type: 'root', rad }; }
  const NAMES = FNS.filter(f => f !== 'sqrt' && f !== 'cbrt');
  /* where the function's name begins that ends just before place end of the row (log, log₂, sin²), or -1 */
  function nameAt(row, end) {
    for (const f of NAMES) { const k = end - f.length; if (k >= 0 && [...f].every((c, j) => { const n = row[k + j]; return n.type === 'char' && n.v === c && (j === f.length - 1 || n.sup === undefined && n.sub === undefined); })) return k; }
    return -1;
  }
  /* log(2), log_2(8), log 2 under a line: the name and what it is of stay together. null when no name stands here */
  function named() {
    const from = i, w = word(); if (!NAMES.includes(w)) { i = from; return null; }
    const out = [...w].map(ch); while (chars[i] === '^' || chars[i] === '_') script(out, chars[i] === '^' ? 'sup' : 'sub');
    if (chars[i] === '(') { out.push({ type: 'paren', open: '(', close: ')', body: group() }); return out; }
    if (chars[i] === ' ' && /[\p{L}\d]/u.test(chars[i + 1] || '')) { i++; out.push({ type: 'space' }); }
    return /[\p{L}\d]/u.test(chars[i] || '') ? out.concat(operand()) : out;
  }
  /* the top of a fraction: log(8) whole; the brackets before the sign (their inside), a structure, or the run of digits and letters */
  function top(row) {
    const last = row[row.length - 1]; if (!last) fail();
    const f = last.type === 'paren' ? nameAt(row, row.length - 1) : -1; if (f >= 0) return row.splice(f);
    if (last.type === 'paren' && last.sup === undefined && last.sub === undefined) { row.pop(); return last.body; }
    if (last.type !== 'char' && last.type !== 'space') { row.pop(); return [last]; }
    let k = row.length;
    while (k > 0 && row[k - 1].type === 'char' && (isDigit(row[k - 1].v) || isLetter(row[k - 1].v) || row[k - 1].v === '.')) k--;
    if (k === row.length) fail();
    /* log 8/log 2 is one log over the other; sin 30/2 can be read two ways and stays as it was */
    if (k > 1 && row[k - 1].type === 'space' && NAMES.some(n => chars.slice(i + 1, i + 1 + n.length).join('') === n)) { const g = nameAt(row, k - 1); if (g >= 0) k = g; }
    return row.splice(k);
  }
  function seq(stop) {
    const row = [];
    while (i < chars.length && chars[i] !== stop) {
      const c = chars[i];
      if (c === ')') fail();
      if (CLOSE[c]) {
        const x = matrixAt(chars, i); if (x) {
          const n = { type: 'matrix', rows: x.rows.length, cols: x.rows[0].length, open: x.open }; x.rows.forEach((r, a) => r.forEach((t, b) => { n[`m${a}${b}`] = mathify(t) || [...t].map(v => ch(v)); })); row.push(n); i = x.end; made = true; continue; }
      }
      if (c === '(') { row.push({ type: 'paren', open: '(', close: ')', body: group() }); made = true; continue; }
      if (c === '^' || c === '_') { script(row, c === '^' ? 'sup' : 'sub'); continue; }
      if (c === '/') {
        const num = top(row); i++;
        let den;
        if (chars[i] === '(') { const body = group(); den = chars[i] === '^' || chars[i] === '_' ? [{ type: 'paren', open: '(', close: ')', body }] : body; }   /* 1/(-3)^2: the power is on the bracket, so the bracket stays */
        else if (chars[i] === '√') { i++; den = [root(null)]; }   /* 6/√3 */
        else den = named() || operand();
        while (chars[i] === '^' || chars[i] === '_') script(den, chars[i] === '^' ? 'sup' : 'sub');   /* 1/2^3: the power on the 2 */
        row.push({ type: 'frac', form: 'stacked', num, den }); made = true; continue;
      }
      if (isDigit(c) && chars[i + 1] === '\u0305') { const body = []; while (isDigit(chars[i] || '') && chars[i + 1] === '\u0305') { body.push(ch(chars[i])); i += 2; } row.push({ type: 'accent', mark: 'seg', body }); made = true; continue; }   /* a bar number, 2̅.5386 */
      if (c === '√') { i++; row.push(root(null)); continue; }
      if (c === ' ') { i++; if (row.length && row[row.length - 1].type !== 'space') row.push({ type: 'space' }); continue; }
      if (isLetter(c)) {
        const start = i, w = word();
        if (w === 'sqrt' || w === 'cbrt') { row.push(root(w === 'cbrt' ? '3' : null)); continue; }
        if (FNS.includes(w)) { for (const x of w) row.push(ch(x)); continue; }   /* log(10): the name, then its brackets */
        if (WORDS[w]) { row.push(ch(WORDS[w])); made = true; continue; }
        /* letters run together: each its own letter (2xy), but a known name at the front stays a name (sinx) */
        const f = FNS.find(n => w.startsWith(n) && w.length > n.length);
        if (f && f !== 'sqrt' && f !== 'cbrt') { for (const x of f) row.push(ch(x)); i = start + f.length; continue; }
        for (const x of w) row.push(ch(x));
        continue;
      }
      if (c === '×' || c === '≤' || c === '≥' || c === '≠' || c === '±' || c === '→') { if (!src0.includes(c)) made = true; }
      row.push(ch(c)); i++;
    }
    return row;
  }
  const src0 = String(text);
  try {
    const row = seq(null);
    if (i !== chars.length || !made || !row.length) return null;
    while (row.length && row[row.length - 1].type === 'space') row.pop();
    return row.length ? row : null;
  } catch (e) { return null; }
}
/* is there anything here that the chip would change? (cheap: only the signs and names it knows) */
export const looksLikeMaths = t => /[\^_/√()]|sqrt|cbrt|<=|>=|!=|\+-|->|\bpi\b|\btheta\b|\binf/.test(String(t ?? ''));

/* a sentence with the spaces inside its matrices made hard (\u00a0), so whoever cuts it at the spaces keeps each matrix whole */
export function holdMatrices(text) {
  if (!/[(|][^()|]*[ ;]/.test(text)) return text; const c = [...text];
  for (let i = 0; i < c.length; i++) { const x = c[i] === '(' || c[i] === '|' ? matrixAt(c, i) : null; if (!x) continue; for (let j = i; j < x.end; j++) if (c[j] === ' ') c[j] = '\u00a0'; i = x.end - 1; }
  return c.join('');
}
