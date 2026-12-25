/* What a question gives, read for Check my working: "y = 12 when x = 3. Find y when x = 5" gives { y: 12, x: 3 } and { x: 5 }. Nothing is guessed:
   a letter with a number and nothing more, or it is left out. No drawing, nothing is kept.
     given(text) → { cases: [{ letter: number }], above: is what he looks for something that cannot be below 0, and not a letter of the question } */
import { matrixAt } from './mathify.js';

const L = 'A-Za-zα-ωΑ-Ω', ONE = new RegExp(`(^|[^${L}0-9_^)\\]²³])([${L}])\\s*=\\s*([−-]?)(\\d+(?:\\.\\d+)?)(?:\\s*\\/\\s*(\\d+))?`, 'gu');
const SIZE = /\b(?:distances?|lengths?|sides?|radius|radii|diameters?|heights?|widths?|breadths?|depths?|perimeters?|areas?|volumes?|speeds?|mass|weights?|ages?|prices?|costs?)\b|\bhow (?:many|far|long|tall|high|wide|deep|old|fast|much)\b/i;

/* the equations, inequalities and matrices that stand in a question, as text: "Solve 2x + y = 8 and x + 3y = 9" → ['2x + y = 8', 'x + 3y = 9'].
   plain: the question is only "Solve" and these, so nothing else can be true. A question of several parts gives none */
const TWO = 'is|of|at|in|on|to|by|an|as|or|if|it|do|be|we|he|so|no|up|do|cm|km|kg|mm|my|me|us|go';
const SPLIT = new RegExp(`[,;?:\\n]|\\.(?=\\s|$)|(?<![A-Za-z^_])(?!(?:sin|cos|tan|log|det)(?![a-z]))(?:[A-Za-z]{3,}|(?:${TWO})(?![A-Za-z]))`);
export function stated(text) {
  let t = String(text || '').slice(0, 2000).replace(/[₦$]/g, '').replace(/(\d)[  ,](?=\d{3}(?!\d))/g, '$1').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, s => { const t = [...s].map(c => (c === '⁻' ? '−' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join(''); return t.length > 1 ? `^(${t})` : '^' + t; }).replace(/[–−]/g, '−'); const none = { list: [], plain: false };
  if (/(?:^|\s)\((?:[a-e]|i{1,3})\)\s/.test(t) || /(^|\s)A[.)]\s.*\sB[.)]\s/.test(t)) return none; const kept = [], c = [...t], out = [];
  for (let i = 0; i < c.length; i++) { const m = '([|'.includes(c[i]) && kept.length < 40 ? matrixAt(c, i) : null; if (m) { out.push(String.fromCharCode(0xE000 + kept.length)); kept.push(c.slice(i, m.end).join('')); i = m.end - 1; } else out.push(c[i]); } t = out.join('');
  const cond = /\b(?:when|if|where|given|passes)\b/i.test(t), list = [], back = s => s.replace(/[\uE000-\uE0FF]/g, x => kept[x.charCodeAt(0) - 0xE000]), bal = s => { let d = 0; for (const x of s) { if (x === '(') d++; if (x === ')' && --d < 0) return false; } return !d; };
  for (let s of t.split(SPLIT)) {
    s = s.replace(/^\s*(?:[aAI]\s+(?![=<>≤≥+×−/]))?/, '').trim(); if (!s || !bal(s)) continue; const e = (s.match(/=/g) || []).length, q = /[<>≤≥]/.test(s), m = /[\uE000-\uE0FF]/.test(s); if (!e && !q && !m || e > 1 || e && q || /^[=<>≤≥+×/]|[=<>≤≥+×/−]$/.test(s)) continue;
    const l = new Set(s.replace(/sin|cos|tan|log|det/g, '').match(/[A-Za-zα-ω]/g) || []); if (!m && !l.size) continue; if (cond && e && !m && l.size === 1 && /^\s*[A-Za-zα-ω]\s*=\s*[−-]?[\d./]+$/.test(s)) continue; list.push({ t: back(s), kind: m ? 'm' : q ? 'q' : 'e' });
  }
  return { list: list.slice(0, 8), plain: /^\s*solve\b/i.test(t) && !/\d/.test(list.reduce((s, x) => s.replace(x.t, ' '), back(t))) };
}
export function given(text) {
  const t = String(text || '').slice(0, 2000).replace(/[₦$]/g, '').replace(/(\d)[  ,](?=\d{3}(?!\d))/g, '$1'), cases = [], alone = [];
  for (const part of t.split(/\.(?=\s|$)|[?;\n]/)) {
    let c = {}, n = 0; const put = () => { if (Object.keys(c).length) { cases.push(c); n++; } c = {}; };
    for (const m of part.matchAll(ONE)) {
      const before = part.slice(0, m.index + m[1].length).trimEnd().slice(-1), after = part.slice(m.index + m[0].length);
      if (/[+×÷*/^=<>≤≥(√−-]/.test(before) || /^\s*(?:[+×÷*/^=(√%°<>≤≥−-]|(?:,|or|and)\s*[−-]?\d)/.test(after) || new RegExp(`^[${L}\\d]`, 'u').test(after) && !/^(?:cm|mm|km|kg|m|g|s|h|N)\b/.test(after)) continue;
      const v = (m[3] ? -1 : 1) * m[4] / (m[5] || 1); if (!Number.isFinite(v)) continue; if (m[2] in c) put(); c[m[2]] = v;
    }
    const one = !n && Object.keys(c).length === 1 && !/\b(?:when|if|where)\b/i.test(part) ? c : null; put(); if (one) alone.push(one);   /* "Take g = 10": true all through */
  }
  for (const a of alone) for (const c of cases) if (c !== a) for (const k in a) if (!(k in c)) c[k] = a[k];
  const asked = t.split(/\.(?=\s|$)|[;\n]/).filter(p => /\b(?:find|calculate|work out|what|how)\b/i.test(p)).pop() || '';
  return { cases: cases.slice(0, 12), above: v => new RegExp(`\\b(?:first ${v}|${v} (?:terms?|sides|people|days|numbers)|number of \\w+,? (?:is )?${v})\\b`).test(t) || /\bhow many\b|\bnumber of (?:terms|sides|people|days|rows)\b/i.test(asked) || SIZE.test(asked) && !new RegExp(`(^|[^${L}])${v}(?![${L}])`, 'u').test(t.replace(/\b[aA]\b(?!\s*=)/g, '')) };
}
