/* Reading notes written by the current app (Classic `root` trees and MathLive/Hybrid `latex`) and turning them into new documents.
   This is a DRY RUN tool: it never writes anything. It reports, for every block, what it became:
     native  = every part became a real node of the new engine
     tex     = most became native; some symbols kept as LaTeX (an editable `tex` node)
     whole   = the block could not be understood and is kept whole as one `tex` node (never lost, never dropped)
     empty   = nothing in it
   `same` says whether the readable content (digits, letters, signs, in order) is unchanged. */
import { createDoc } from './doc.js';

const SYM = { '\\times': '×', '\\div': '÷', '\\cdot': '·', '\\le': '≤', '\\leq': '≤', '\\ge': '≥', '\\geq': '≥', '\\ne': '≠', '\\neq': '≠', '\\pm': '±', '\\approx': '≈', '\\ ': ' ' };
const FN = new Set(['\\sin', '\\cos', '\\tan', '\\log', '\\ln', '\\lg', '\\exp']);
const isSingle = s => /^[0-9A-Za-z.,+\-=<>()!:;|%'?\/*]$/.test(s);

function maker() { let n = 1; return { n: () => 'n' + n++, b: () => 'b' + n++, next: () => n }; }

/* ---------- Classic atoms ---------- */
function atomTex(a, tex) {
  const r = (a.r || []).map(tex);
  const T = { abs: `\\left|${r[0]}\\right|`, vec: `\\overrightarrow{${r[0]}}`, bar: `\\overline{${r[0]}}`, col: `\\begin{pmatrix}${r[0]}\\\\${r[1]}\\end{pmatrix}`,
    mat: `\\begin{pmatrix}${r[0]}&${r[1]}\\\\${r[2]}&${r[3]}\\end{pmatrix}`, int: `\\int_{${r[0]}}^{${r[1]}}`, sum: `\\sum_{${r[0]}}^{${r[1]}}`, lim: `\\lim_{${r[0]}}` };
  return T[a.s] || `\\text{unsupported ${a.s}}`;
}
const classicTex = row => row.map(a => a.s ? (a.s === 'frac' ? `\\frac{${classicTex(a.r[0])}}{${classicTex(a.r[1])}}` : a.s === 'sqrt' ? `\\sqrt{${classicTex(a.r[0])}}` : a.s === 'nroot' ? `\\sqrt[${classicTex(a.r[0])}]{${classicTex(a.r[1])}}` : a.s === 'sup' ? `^{${classicTex(a.r[0])}}` : a.s === 'sub' ? `_{${classicTex(a.r[0])}}` : a.s === 'paren' ? `\\left(${classicTex(a.r[0])}\\right)` : atomTex(a, classicTex)) : a.l != null ? a.l : (a.t === ' ' ? '~' : a.t)).join('');

function atomNode(a, ids, st) {
  if (a.l == null) return a.t === ' ' ? { id: ids.n(), type: 'space' } : { id: ids.n(), type: 'char', v: String(a.t), mode: 'text' };
  const l = String(a.l).trim();
  if (SYM[l]) return { id: ids.n(), type: 'char', v: SYM[l], mode: 'math' };
  if (l === '-') return { id: ids.n(), type: 'char', v: '-', mode: 'math' };
  if (isSingle(l)) return { id: ids.n(), type: 'char', v: l, mode: 'math' };
  st.tex++; return { id: ids.n(), type: 'tex', src: l };
}
function classicRow(row, ids, st) {
  const out = [];
  for (const a of row) {
    if (!a.s) { out.push(atomNode(a, ids, st)); continue; }
    const R = (a.r || []).map(r => classicRow(r, ids, st));
    if (a.s === 'sup' || a.s === 'sub') {
      let t = out[out.length - 1];
      if (!t || t.type === 'space' || t[a.s] !== undefined || (t.type === 'char' && /^[+\-−×÷=<>≤≥≠±,;:]$/.test(t.v))) { t = { id: ids.n(), type: 'gap' }; out.push(t); }
      t[a.s] = R[0]; continue;
    }
    if (a.s === 'frac') out.push({ id: ids.n(), type: 'frac', form: 'stacked', num: R[0], den: R[1] });
    else if (a.s === 'sqrt') out.push({ id: ids.n(), type: 'root', rad: R[0] });
    else if (a.s === 'nroot') out.push({ id: ids.n(), type: 'root', index: R[0], rad: R[1] });
    else if (a.s === 'paren') out.push({ id: ids.n(), type: 'paren', open: '(', close: ')', body: R[0] });
    else { st.tex++; out.push({ id: ids.n(), type: 'tex', src: atomTex(a, classicTex) }); }
  }
  return out;
}

/* ---------- LaTeX (MathLive / Hybrid) ---------- */
class Fail extends Error {}
function parseLatex(src, ids, st) {
  let i = 0; const s = src;
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  const group = () => { ws(); if (s[i] !== '{') throw new Fail('expected {'); let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; } if (d) throw new Fail('unbalanced'); const g = s.slice(i + 1, j); i = j + 1; return g; };
  const sub = g => parseLatex(g, ids, st);
  const arg = () => { ws(); if (s[i] === '{') return sub(group()); const c = readAtom(); return c ? [c] : []; };
  function readAtom() {
    ws(); if (i >= s.length) return null; const c = s[i];
    if (c === '\\') {
      const m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i)); const cmd = '\\' + m[1]; i += m[0].length;
      if (cmd === '\\frac' || cmd === '\\dfrac' || cmd === '\\tfrac') { const a = sub(group()), b = sub(group()); return { id: ids.n(), type: 'frac', form: 'stacked', num: a, den: b }; }
      if (cmd === '\\sqrt') { ws(); let ix; if (s[i] === '[') { const j = s.indexOf(']', i); if (j < 0) throw new Fail('['); ix = sub(s.slice(i + 1, j)); i = j + 1; } const rad = sub(group()); return ix ? { id: ids.n(), type: 'root', index: ix, rad } : { id: ids.n(), type: 'root', rad }; }
      if (cmd === '\\left') { ws(); const o = s[i++]; if (o !== '(') { st.tex++; return takeRaw(cmd + o); } let d = 1, j = i; for (; j < s.length; j++) { if (s.startsWith('\\left', j)) d++; else if (s.startsWith('\\right', j) && --d === 0) break; } if (d) throw new Fail('left'); const body = sub(s.slice(i, j)); i = j + 6; ws(); if (s[i] === ')') i++; else throw new Fail('right'); return { id: ids.n(), type: 'paren', open: '(', close: ')', body }; }
      if (cmd === '\\mathord') { const g = sub(group()); return { __whole: g }; }
      if (cmd === '\\!' || cmd === '\\,' || cmd === '\;' || cmd === '\\ ') return cmd === '\\ ' ? { id: ids.n(), type: 'space' } : readAtom();
      if (FN.has(cmd)) { const name = cmd.slice(1); const first = { id: ids.n(), type: 'char', v: name[0], mode: 'math' }; pendingFn.push(...[...name].slice(1).map(ch => ({ id: ids.n(), type: 'char', v: ch, mode: 'math' }))); return first; }
      if (SYM[cmd]) return { id: ids.n(), type: 'char', v: SYM[cmd], mode: 'math' };
      return takeRaw(cmd);
    }
    if (c === '{') return { __flat: sub(group()) };
    if (c === '^' || c === '_') throw new Fail('script without base');
    i++; return isSingle(c) || /\p{L}/u.test(c) ? { id: ids.n(), type: 'char', v: c, mode: 'math' } : (st.tex++, { id: ids.n(), type: 'tex', src: c });
  }
  function takeRaw(cmd) { st.tex++; let raw = cmd; ws(); while (s[i] === '{' ) { raw += '{' + group() + '}'; ws(); } return { id: ids.n(), type: 'tex', src: raw }; }
  const out = [], pendingFn = [];
  while (true) {
    ws(); if (i >= s.length) break;
    /* MathLive slanted fraction  {}^{a}\!/\!_{b}  and mixed number  \mathord{w}{}^{a}\!/\!_{b} */
    const sl = /^\{\}\^(?:\{([^{}]*)\}|(.))\\!\/\\!_(?:\{([^{}]*)\}|(.))/.exec(s.slice(i));
    if (sl) { i += sl[0].length; const num = sub(sl[1] ?? sl[2]), den = sub(sl[3] ?? sl[4]); out.push({ id: ids.n(), type: 'frac', form: 'slanted', num, den }); continue; }
    let a = readAtom(); if (!a) break;
    if (a.__flat) { out.push(...a.__flat); a = null; }
    else if (a.__whole) {
      const m2 = /^\{\}\^(?:\{([^{}]*)\}|(.))\\!\/\\!_(?:\{([^{}]*)\}|(.))/.exec(s.slice(i));
      if (m2) { i += m2[0].length; out.push({ id: ids.n(), type: 'mixed', whole: a.__whole, num: sub(m2[1] ?? m2[2]), den: sub(m2[3] ?? m2[4]) }); } else out.push(...a.__whole);
      a = null;
    }
    if (!a) continue;
    out.push(a); if (pendingFn.length) out.push(...pendingFn.splice(0));
    /* scripts attach to the node just read */
    for (;;) {
      ws(); const c = s[i]; if (c !== '^' && c !== '_') break; i++;
      const kind = c === '^' ? 'sup' : 'sub', content = arg();
      let t = out[out.length - 1]; if (!t || t[kind] !== undefined || t.type === 'space') { t = { id: ids.n(), type: 'gap' }; out.push(t); }
      t[kind] = content;
    }
  }
  /* leading scripts with empty base ({}^{2}) */
  return out;
}
/* a base-less script like {}^{2} arrives as group-then-script: handle by pre-turning "{}" into a gap */
function latexRow(src, ids, st) {
  const cleaned = src.replace(/\{\}(?=\s*[\^_])(?!\^(?:\{[^{}]*\}|[^{])\\!\/\\!_)/g, '\\gap ');
  const row = parseLatex(cleaned, ids, st);
  const fixGap = r => { for (const n of r) { if (n.type === 'tex' && n.src === '\\gap') { n.type = 'gap'; delete n.src; st.tex--; } for (const k of ['num', 'den', 'whole', 'index', 'rad', 'body', 'sup', 'sub']) if (Array.isArray(n[k])) fixGap(n[k]); } };
  fixGap(row); return row;
}

/* ---------- reading-order content, for the "same content" check ---------- */
const SYMR = Object.entries({ '\\times': '×', '\\div': '÷', '\\cdot': '·', '\\leq': '≤', '\\le': '≤', '\\geq': '≥', '\\ge': '≥', '\\neq': '≠', '\\ne': '≠', '\\pm': '±' });
const stripTex = t => { let s = String(t).replace(/\\!\/\\!/g, '').replace(/\\(left|right|frac|dfrac|tfrac|sqrt|mathord|text|overrightarrow|overline|begin|end|pmatrix|int|sum|lim|!|,)(?![a-zA-Z])/g, ''); for (const [k, v] of SYMR) s = s.split(k).join(v); return s.replace(/[{}^_\s~\\&\[\]]/g, ''); };
export function leafText(row) {
  let o = '';
  for (const n of row) {
    if (n.type === 'char') o += n.v; else if (n.type === 'tex') o += stripTex(n.src); else if (n.type === 'paren') o += (n.open || '(') + (n.close || ')');
    for (const k of ['whole', 'index', 'num', 'den', 'rad', 'body', 'sup', 'sub']) if (Array.isArray(n[k])) o += leafText(n[k]);
  }
  return o;
}
/* the check ignores order and look-alike signs: it only asks "is every digit, letter and sign still there, and nothing added?" */
const norm = t => [...t.replace(/·/g, '*').replace(/\s+/g, '').replace(/−/g, '-')].sort().join('');

export function convertLegacyBlock(b, ids) {
  const st = { tex: 0 };
  let row, before;
  try {
    if (b.latex != null) { row = latexRow(String(b.latex), ids, st); before = stripTex(b.latex); }
    else { row = classicRow(b.root || [], ids, st); before = stripTex(classicTex(b.root || [])); }
  } catch (e) {
    if (!(e instanceof Fail)) throw e;
    const src = b.latex != null ? String(b.latex) : classicTex(b.root || []);
    row = [{ id: ids.n(), type: 'tex', src }]; st.whole = true; before = stripTex(src);
  }
  const after = leafText(row);
  const kind = !row.length ? 'empty' : st.whole ? 'whole' : st.tex ? 'tex' : 'native';
  return { row, kind, same: norm(before) === norm(after), before, after };
}

/* state = the app's saved DATA: { books:[{id,title,pages:[[block,...],...],...}] }. Returns converted books and a report. Writes nothing. */
export function convertLegacyState(state) {
  const report = { books: [], totals: { blocks: 0, native: 0, tex: 0, whole: 0, empty: 0, changedContent: 0 } };
  const books = [];
  for (const bk of state.books || []) {
    const rb = { id: bk.id, title: bk.title, pages: [] }; const pages = [];
    (bk.pages || []).forEach((blocks, pi) => {
      const ids = maker(); const doc = createDoc(); const rp = { page: pi + 1, blocks: [] };
      for (const b of blocks) {
        const bid = ids.b(); const c = convertLegacyBlock(b, ids);
        doc.blocks[bid] = { id: bid, x: b.x, y: b.y, row: c.row, legacy: { id: b.id, m: b.m, cls: b.cls, ink: b.ink } }; doc.order.push(bid);
        report.totals.blocks++; report.totals[c.kind]++; if (!c.same) report.totals.changedContent++;
        rp.blocks.push({ id: b.id, kind: c.kind, same: c.same, before: c.before, after: c.after });
      }
      doc.nextId = ids.next(); pages.push(doc); rb.pages.push(rp);
    });
    report.books.push(rb); books.push({ id: bk.id, title: bk.title, meta: bk.meta, pages });
  }
  return { books, report };
}
