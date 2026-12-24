/* Sets, read without AI: is A ∩ (B ∪ B′) the same as A, is A ∪ B the list he wrote, is {4, 2} the answer {2, 4}?
   An expression is held against another by trying an element in and out of every letter: two that agree each time are equal for all sets.
   Used by Check my working (engine/working.js) and the marking (engine/marking.js). What it cannot read is null, never wrong. */
const text = r => r.map(n => (n.type === 'char' ? n.v : n.type === 'space' ? ' ' : n.type === 'paren' ? n.open + text(n.body || []) + n.close : '?')).join('') + '', sup = r => r.some(n => n.sup || n.sub);
export const setText = r => (sup(r) ? '?' : text(r));
const tidy = t => t.replace(/['’ʹ]/g, '′').replace(/[ξℇ]/g, 'ℰ').replace(/\{\s*\}/g, '∅').replace(/[-–]/g, '−').replace(/\s+/g, ' ').trim(), bare = t => tidy(t).replace(/ /g, '');
export const setty = t => /[∪∩′∅ℰ]|\{/.test(tidy(t));

/* cut where a mark stands outside every bracket */
function cut(t, re) { const out = []; let d = 0, at = 0; for (let i = 0; i < t.length; i++) { if ('({'.includes(t[i])) d++; else if (')}'.includes(t[i])) d--; else if (!d) { const m = re.exec(t.slice(i)); if (m && m.index === 0) { out.push(t.slice(at, i)); i += m[0].length - 1; at = i + 1; } } } out.push(t.slice(at)); return out.map(s => s.trim()); }

/* A ∩ (B ∪ C)′ → { l: its letters, n: its signs, f: (in or out of each) → in or out, of: (the lists) → a list } */
export function expr(t) {
  const s = bare(t); let i = 0, n = 0, bad = !s; const l = new Set();
  const one = () => { let e; const c = s[i++]; if (c === '(') { e = many(); if (s[i++] !== ')') bad = true; } else if (c === '∅') e = { f: () => false, of: () => new Set() }; else if (c === 'ℰ') e = { f: () => true, of: k => k['ℰ'] || null }; else if (/^[A-Z]$/.test(c || '')) { l.add(c); e = { f: v => v[c], of: k => k[c] || null }; } else { bad = true; return { f: () => false, of: () => null }; }
    while (s[i] === '′') { i++; n++; const q = e; e = { f: v => !q.f(v), of: k => { const a = q.of(k), u = k['ℰ']; return a && u ? new Set([...u].filter(x => !a.has(x))) : null; } }; } return e; };
  const many = () => { let e = one(), sign = ''; while (s[i] === '∪' || s[i] === '∩') { const g = s[i++]; if (sign && g !== sign) bad = true;   /* A ∪ B ∩ C could be two sets */ sign = g; n++; const a = e, b = one(); e = g === '∪' ? { f: v => a.f(v) || b.f(v), of: k => { const p = a.of(k), q = b.of(k); return p && q ? new Set([...p, ...q]) : null; } } : { f: v => a.f(v) && b.f(v), of: k => { const p = a.of(k), q = b.of(k); return p && q ? new Set([...p].filter(x => q.has(x))) : null; } }; } return e; };
  const e = many(); return bad || i < s.length || l.size > 6 ? null : { ...e, l: [...l], n };
}
export function same(a, b) { const l = [...new Set([...a.l, ...b.l])]; for (let k = 0; k < 2 ** l.length; k++) { const v = Object.fromEntries(l.map((x, i) => [x, !!(k >> i & 1)])); if (!!a.f(v) !== !!b.f(v)) return false; } return true; }
/* {2, 4, 6} → its elements; null with three dots, or a rule in it */
export function list(t) { const s = tidy(t); if (s === '∅') return new Set(); if (!/^\{[^{}]*\}$/.test(s)) return null; const p = s.slice(1, -1).split(/[,;]/).map(x => x.trim()); return p.every(x => /^(−?\d+(\.\d+)?|\p{L}{1,12})$/u.test(x)) ? new Set(p) : null; }
const eq = (a, b) => a.size === b.size && [...a].every(x => b.has(x)), counted = t => { const m = /^n\((.+)\)$/.exec(bare(t)); return m && expr(m[1]); };

/* ---------- Check my working: one line after another. null: not a line about sets */
export function setLines() {
  const known = {}; let last = null, given = false;   /* given: a fact such as A ∩ B = ∅ was stated, so a law alone cannot call the next line wrong */ const E = expr;
  return t => {
    if (!setty(t) && !(last && /^=/.test(bare(t)) && expr(bare(t).slice(1)))) { last = null; return null; } t = tidy(t).replace(/^[∴⇒→]\s*/, ''); if (t.includes('?')) { last = null; return null; }
    let p = cut(t, /=/); const cont = p[0] === ''; if (cont) p = p.slice(1); if (p.some(x => !x)) return { is: 'skip', say: 'This line is not finished.' };
    if (counted(p[0])) { const v = counted(p[0]).of(known); last = null; return v && p.length === 2 && /^\d+$/.test(p[1]) ? (v.size === +p[1] ? { is: 'ok' } : { is: 'wrong', say: 'Count the elements again.' }) : /[∪∩′]/.test(p.slice(1).join('')) || p.length === 1 ? null : p.length === 2 && /^\d+$/.test(p[1]) ? { is: 'skip', say: 'The sets themselves are not on this page.' } : null; }
    const v = p.map(x => { const e = E(x), s = e && x !== '∅' ? null : list(x); return e || s ? { e, s } : null; }); if (v.some(x => !x)) { last = null; return { is: 'skip', say: 'This line about sets cannot be read yet.' }; }
    if (cont && !last) return { is: 'skip', say: 'There is nothing above for this = sign to go on from.' }; const first = !cont && !last;
    if (!cont && p.length === 2 && /^(ℰ|[A-Z])$/.test(bare(p[0])) && v[1].s && !(bare(p[0]) in known)) { known[bare(p[0])] = v[1].s; last = null; return { is: 'first' }; }
    const chain = cont ? [last, ...v] : v; let is = chain.length > 1 ? 'ok' : 'first'; const of = x => x.s || x.e && x.e.of(known);
    for (let i = 1; i < chain.length; i++) { const a = chain[i - 1], b = chain[i]; if (a.e && b.e && same(a.e, b.e)) continue; const x = of(a), y = of(b); if (x && y) { if (!eq(x, y)) is = 'wrong'; continue; } if (!(cont && i === 1)) given = true; if (a.e && b.e && !given && ![...a.e.l, ...b.e.l].some(q => q in known)) is = 'wrong'; else if (is !== 'wrong') is = 'skip'; }
    last = chain[chain.length - 1]; return is === 'ok' ? { is: first && chain.length < 2 ? 'first' : 'ok' } : is === 'wrong' ? { is, say: 'These two are not the same set.' } : is === 'skip' ? { is, say: 'The sets themselves are not on this page.' } : { is };
  };
}

/* ---------- the marking: the answer that came with the question against his lines. null: not an answer about sets */
const parts = t => cut(tidy(t), /^(;|,|\s(and|or|with)\s|(and|or|with)\s)/).map(x => x.replace(/^(and|or|with)\s+/, '').trim()).filter(Boolean);
function read(t) {   /* one part: what it is of, and what it says */
  const p = cut(t, /=/).filter(Boolean); if (!p.length) return null; const z = p[p.length - 1], n = p.length > 1 && counted(p[0]);
  if (n) return /^\d+$/.test(z) ? { of: n, count: true, v: +z } : null; const of = p.length > 1 ? expr(p[0]) : null; if (p.length > 1 && !of) return null; const s = list(z); if (s) return { of, s }; const e = expr(z); return e ? { of, e, t: bare(z) } : null;
}
export function markSets(answer, asked, lines) {
  if (!setty(answer) && !(setty(asked) && /^[A-Z]$/.test(answer.trim()))) return null; const key = parts(answer).map(read); if (!key.length || key.some(k => !k)) return null;
  const his = lines.flatMap(l => parts(l).map(read).filter(Boolean).map(r => ({ ...r, line: l }))), U = say => ({ is: 'u', say }), end = his[his.length - 1]; if (!end) return U('Write the answer as a set, such as {1, 2}.');
  if (key.every(k => k.e && same(k.e, key[0].e))) { const e = end.e; if (!e || bare(asked).includes(end.t) && !key.some(k => k.t === end.t && !bare(asked).includes(k.t)) && end.t.length > 1) return U('Look at your answer again.'); if (!same(e, key[0].e)) return { is: 'w', say: 'That is a different set.' }; return e.n <= Math.max(...key.map(k => k.e.n)) ? { is: 'r' } : U('It is equal, but it can be written shorter.'); }
  if (key.some(k => k.e)) return null;
  if (key.length > 1 && key.every(k => k.s && !k.of)) { const mine = parts(lines[lines.length - 1]).map(read); if (mine.some(m => !m || !m.s)) return U('Write the sets one after another on one line.'); const name = s => [...s].sort().join(), a = key.map(k => name(k.s)).sort().join('|'), b = mine.map(m => name(m.s)).sort().join('|'); return a === b ? { is: 'r' } : { is: 'w', say: 'These are not all of them, or one is not right.' }; }
  let miss = false; for (const k of key) { const kind = his.filter(h => !!h.count === !!k.count && (k.count || h.s)), named = k.of && kind.filter(h => h.of && same(h.of, k.of)), l = named && named.length ? named : key.length === 1 ? kind.slice(-1).filter(h => h === end && (!h.of || !k.of)) : [], h = l[l.length - 1]; if (!h) { miss = true; continue; } if (!(k.count ? h.v === k.v : eq(h.s, k.s))) return !k.of && h.of ? U('Look at your answer again.') : { is: 'w', say: k.count ? 'Count the elements again.' : 'The elements are not all right.' }; }
  return miss ? U('Write each answer with its name, such as A ∪ B = {1, 2}.') : { is: 'r' };
}
