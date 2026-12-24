/* What a question gives, read for Check my working: "y = 12 when x = 3. Find y when x = 5" gives { y: 12, x: 3 } and { x: 5 }. Nothing is guessed:
   a letter with a number and nothing more, or it is left out. No drawing, nothing is kept.
     given(text) → { cases: [{ letter: number }], above: is what he looks for something that cannot be below 0, and not a letter of the question } */
const L = 'A-Za-zα-ωΑ-Ω', ONE = new RegExp(`(^|[^${L}0-9_^)\\]²³])([${L}])\\s*=\\s*([−-]?)(\\d+(?:\\.\\d+)?)(?:\\s*\\/\\s*(\\d+))?`, 'gu');
const SIZE = /\b(?:distances?|lengths?|sides?|radius|radii|diameters?|heights?|widths?|breadths?|depths?|perimeters?|areas?|volumes?|speeds?|mass|weights?|ages?|prices?|costs?)\b|\bhow (?:many|far|long|tall|high|wide|deep|old|fast|much)\b/i;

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
  return { cases: cases.slice(0, 12), above: v => SIZE.test(asked) && !new RegExp(`(^|[^${L}])${v}(?![${L}])`, 'u').test(t.replace(/\b[aA]\b(?!\s*=)/g, '')) };
}
