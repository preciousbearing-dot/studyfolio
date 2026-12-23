/* a small notation for rows: F[a|b] a fraction, M[w|a|b] mixed, R[x] or R[n|x] a root, (x) brackets, |x| written A[x], ^{x}, _{x} */
export function row(s) {
  let i = 0; const ch = v => ({ type: 'char', v, mode: 'math' });
  const seq = stop => {
    const o = [];
    while (i < s.length && !stop.includes(s[i])) {
      const c = s[i];
      if ('FMRA'.includes(c) && s[i + 1] === '[') {
        i += 2; const p = [seq('|]')]; while (s[i] === '|') { i++; p.push(seq('|]')); } i++;
        o.push(c === 'F' ? { type: 'frac', form: 'stacked', num: p[0], den: p[1] } : c === 'M' ? { type: 'mixed', whole: p[0], num: p[1], den: p[2] }
          : c === 'A' ? { type: 'paren', open: '|', close: '|', body: p[0] } : p[1] ? { type: 'root', index: p[0], rad: p[1] } : { type: 'root', rad: p[0] });
      } else if (c === '(') { i++; const body = seq(')'); i++; o.push({ type: 'paren', open: '(', close: ')', body }); }
      else if ((c === '^' || c === '_') && s[i + 1] === '{') { i += 2; const r = seq('}'); i++; o[o.length - 1][c === '^' ? 'sup' : 'sub'] = r; }
      else if (c === ' ') { i++; o.push({ type: 'space' }); }
      else if (c === '@') { i++; o.push(ch('Ans')); }
      else { i++; o.push(c === '□' ? { type: 'gap' } : ch(c)); }
    }
    return o;
  };
  return seq('');
}
