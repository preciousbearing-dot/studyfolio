/* Numbering in the margin (spec section 5.8, NUM-01..12, D-08, D-12, D-13, R-05). Pure rules, testable without a screen.

   A numbered step is a note with a `num`: { list, k, f, at, lv }.
     list  which list it belongs to (a short id; a list never reaches another page, NUM-11)
     k     the kind of number: 'n' 1 2 3, 'a' a b c, 'A' A B C, 'i' i ii iii, 'b' a bullet •
     f     how it is written: '.' 1.   ')' 1)   '()' (1)   ('' for a bullet)
     at    the number the list starts from (5 for a list started at 5., NUM-10)
     lv    the level, always 0 for now (sub-steps can come later without changing stored notebooks, NUM-12)
   The number itself is never stored: it is worked out from the steps' order on the page (by line, then left to right), so
   deleting, inserting or moving a step renumbers the rest (NUM-07, NUM-09). Every step of a list takes its kind, form and
   start from the list's first step. A wrapped line (a note made by wrapping, `cont`) carries no number (NUM-06). */
import { TOP, ROW } from './blocks.js';

export const KINDS = ['n', 'a', 'A', 'i', 'b'];
export const FORMS = ['.', ')', '()', ''];
export const MAX_MARK = 3;                  /* a mark's number holds up to 3 characters, plus its point or brackets: 12. 123. (iv) (iii) (EDGE-26) */
export const LIST_ID = /^L[a-z0-9]{1,16}$/;
export const RED_LINE = 60;                 /* the margin column is 0-60 (spec section 4) */

/* a stored num, or null when it is not one (a file can bring anything: only these names and numbers are kept) */
export function cleanNum(n) {
  if (!n || typeof n !== 'object' || !KINDS.includes(n.k) || typeof n.list !== 'string' || !LIST_ID.test(n.list)) return null;
  const f = n.k === 'b' ? '' : FORMS.includes(n.f) && n.f !== '' ? n.f : '.';
  const at = Number.isInteger(n.at) && n.at >= 0 && n.at <= 999 ? n.at : 1;
  return { list: n.list, k: n.k, f, at: n.k === 'b' ? 1 : Math.max(n.k === 'n' ? 0 : 1, at), lv: 0 };
}
let seq = 0;
export const newList = () => 'L' + Date.now().toString(36) + (seq++ % 1296).toString(36);

/* ---------- writing a number ---------- */
const ROMAN = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
export function roman(v) { let s = ''; for (const [n, r] of ROMAN) while (v >= n) { s += r; v -= n; } return s; }
export function fromRoman(s) {
  if (!/^[ivx]+$/.test(s)) return null;
  let v = 0;
  for (let i = 0; i < s.length; i++) { const a = { i: 1, v: 5, x: 10 }[s[i]], b = { i: 1, v: 5, x: 10 }[s[i + 1]] || 0; v += a < b ? -a : a; }
  return v > 0 && roman(v) === s ? v : null;          /* only well-formed numerals: iiii and vx are not numbers */
}
/* 1 a, 26 z, 27 aa */
export function letters(v) { let s = ''; while (v > 0) { v--; s = String.fromCharCode(97 + (v % 26)) + s; v = Math.floor(v / 26); } return s || 'a'; }
export function value(k, v) {
  if (k === 'b') return '•';
  if (k === 'a') return letters(v);
  if (k === 'A') return letters(v).toUpperCase();
  if (k === 'i') return roman(v) || String(v);
  return String(v);
}
export function label(num, v) {
  const s = value(num.k, v);
  if (num.k === 'b') return s;
  return num.f === '()' ? `(${s})` : s + (num.f === ')' ? ')' : '.');
}

/* ---------- reading a mark typed in the margin ---------- */
/* a finished mark -> { k, f, at }, or null. i, v and x alone are Roman numerals ((i) (v) (x)); other single letters are
   letters, a capital a capital letter (Q-02) */
export function parseMark(t) {
  if (typeof t !== 'string') return null;
  if (t === '•') return { k: 'b', f: '', at: 1 };
  let m = /^\(([0-9a-zA-Z]{1,3})\)$/.exec(t), f = '()';
  if (!m) { m = /^([0-9a-zA-Z]{1,3})([.)])$/.exec(t); f = m && m[2]; }
  if (!m) return null;
  const s = m[1];
  if (/^\d+$/.test(s)) return { k: 'n', f, at: +s };
  const r = fromRoman(s); if (r) return { k: 'i', f, at: r };
  if (/^[a-z]$/.test(s)) return { k: 'a', f, at: s.charCodeAt(0) - 96 };
  if (/^[A-Z]$/.test(s)) return { k: 'A', f, at: s.charCodeAt(0) - 64 };
  return null;
}
/* can t still become a mark? (a key that makes it impossible is refused with a shake, EDGE-26) */
export function markPrefix(t) {
  const s = t.startsWith('(') ? t.slice(1) : t;
  if (!s) return true;
  if (s.length > MAX_MARK || /[.()]/.test(s)) return false;
  return /^\d+$/.test(s) || /^[ivx]+$/.test(s) || /^[a-zA-Z]$/.test(s);
}
/* what a key does to the mark being typed: { text } to keep typing, { done } a finished mark, or null (refused) */
export function markKey(text, key) {
  if (key === '•') return { done: '•' };
  if (key === '(') return text === '' ? { text: '(' } : null;
  if (key === '.' || key === ')') {
    const t = text + key, open = text.startsWith('(');
    if ((key === '.' && open) || !parseMark(t)) return null;
    return { done: t };
  }
  const t = text + key;
  return markPrefix(t) ? { text: t } : null;
}
/* → Write with a mark half typed: it is finished as written (3 -> 3., (a -> (a)) */
export function finishMark(text) {
  if (!text) return null;
  const t = text.startsWith('(') ? text + ')' : text + '.';
  return parseMark(t) ? t : null;
}

/* ---------- the lists on a page ---------- */
/* the steps of each list in page order: Map list -> [ids] */
export function lists(doc, extra) {
  const m = new Map(), all = doc.order.map(id => doc.blocks[id]).filter(b => b && b.num && !b.cont);
  if (extra) all.push(extra);
  all.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const b of all) { const k = b.num.list; if (!m.has(k)) m.set(k, []); m.get(k).push(b.id); }
  return m;
}
/* the label of every numbered step: Map id -> text. extra: a step not written yet ({ id, x, y, num }), counted in its list */
export function labels(doc, extra) {
  const out = new Map(), get = id => (extra && id === extra.id ? extra : doc.blocks[id]);
  for (const ids of lists(doc, extra).values()) {
    const head = get(ids[0]).num;
    ids.forEach((id, i) => out.set(id, label(head, head.at + i)));
  }
  return out;
}
/* a typed mark continues the list above it when it is that list's next number in the same style and comes after its last
   step (1. ... then 2. typed further down joins the 1.); otherwise it starts a list of its own. -> list id or null */
export function joinable(doc, mark, y, x = 0) {
  let best = null;
  for (const ids of lists(doc).values()) {
    const steps = ids.map(id => doc.blocks[id]), head = steps[0].num, last = steps[steps.length - 1];
    if (head.k !== mark.k || head.f !== mark.f) continue;
    if (!(last.y < y || (last.y === y && last.x < x))) continue;
    if (mark.k !== 'b' && head.at + steps.length !== mark.at) continue;
    if (!best || last.y > best.y) best = { list: head.list, y: last.y, num: head };
  }
  return best ? best.num : null;
}
/* the num a finished mark gives a step at line y: it joins the list above when it can, else a new list */
export function numFor(doc, mark, y, x) {
  const j = joinable(doc, mark, y, x);
  return j ? { ...j } : { list: newList(), k: mark.k, f: mark.f, at: mark.at, lv: 0 };
}
/* a new mark typed over the number of an existing step (NUM-10): that step and the steps after it in its old list move to
   the new mark's list (5. over 2. of 1. 2. 3. gives 1. 5. 6.). -> { id: num } for every step that changes */
export function remark(doc, id, num) {
  const b = doc.blocks[id], patch = { [id]: num };
  if (b && b.num) {
    const ids = lists(doc).get(b.num.list) || [], i = ids.indexOf(id);
    for (const o of ids.slice(i + 1)) patch[o] = { ...num };
  }
  return patch;
}

/* the step a note belongs to: itself when it is numbered; for a wrapped line, the note it continues (the nearest note
   above it in its column, as joining a wrapped line back does) -> id or null */
export function stepOf(doc, id) {
  for (let guard = 0; id && guard < 200; guard++) {
    const b = doc.blocks[id]; if (!b) return null;
    if (b.num) return id;
    if (!b.cont) return null;
    let up = null;
    for (const o of doc.order) { const q = doc.blocks[o]; if (o !== id && q.x === b.x && q.y < b.y && (!up || q.y > up.y)) up = q; }
    id = up && up.id;
  }
  return null;
}
/* the wrapped lines that continue a note, in order down the page (each on the line under the one before, same x) */
export function wrapsOf(doc, id) {
  const out = [], b = doc.blocks[id]; if (!b) return out;
  let y = b.y;
  for (let guard = 0; guard < 400; guard++) {
    const next = doc.order.map(o => doc.blocks[o]).filter(q => q.cont === true && q.x === b.x && q.y > y)
      .sort((p, q) => p.y - q.y)[0];
    if (!next || next.y > y + 3 * ROW) break;          /* a wrapped line sits right under the line before (a tall one leaves a line or two) */
    if (b.num && stepOf(doc, next.id) !== id) break;
    out.push(next.id); y = next.y;
  }
  return out;
}
/* the note written on line y nearest the red line: a numbered step first (its number is drawn there), else a note that
   starts within 48 of the writing's edge (68). A tap on the margin beside it numbers it (NUM-10) -> id or null */
export function stepOnLine(doc, y) {
  const here = doc.order.map(id => doc.blocks[id]).filter(b => b && b.y === y && !b.cont).sort((a, b) => a.x - b.x);
  const n = here.find(b => b.num);
  if (n) return n.id;
  const p = here.find(b => b.x <= 68 + 48);
  return p ? p.id : null;
}
/* the line the loop's next step goes on (NUM-04, NUM-08): under the whole step, its wrapped lines included (`below`: the
   first line under its lowest part, from the screen). When writing is in the way there: if the list has a step further
   down, a line is inserted there so the new step comes between them (NUM-08); otherwise the step goes on the next free
   line (as next line does, LINE-05, `free(y)`). -> { y, insert } */
export function loopLine(doc, id, below, free) {
  const b = doc.blocks[id]; if (!b || !b.num) return null;
  const y0 = Math.max(TOP, below);
  const y = free(y0);
  if (y === y0) return { y: y0, insert: false };
  const ids = lists(doc).get(b.num.list) || [], later = ids.slice(ids.indexOf(id) + 1).some(o => doc.blocks[o].y >= y0);
  return later ? { y: y0, insert: true } : { y, insert: false };
}

/* ---------- the command ---------- */
/* numbers given to (num) or taken from (null) notes, as one undo step: patch { id: num | null }. null when nothing changes */
export function setNums(doc, cursor, patch) {
  let blocks = null;
  for (const [id, raw] of Object.entries(patch || {})) {
    const b = doc.blocks[id]; if (!b) continue;
    const n = raw === null ? null : cleanNum(raw);
    if (raw !== null && !n) continue;
    if (JSON.stringify(n) === JSON.stringify(b.num || null)) continue;
    const nb = { ...b }; if (n) nb.num = n; else delete nb.num;
    blocks = blocks || { ...doc.blocks }; blocks[id] = nb;
  }
  return blocks ? { doc: { ...doc, blocks }, cursor } : null;
}
