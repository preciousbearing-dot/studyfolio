/* Practice on the basics, made fresh by rule: six questions for a part, easy ones first, each with its answer (as engine/quadgen.js). */
import { poly, surd } from './quadgen.js';
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const frac = (n, d) => { const g = gcd(n, d) * (d < 0 ? -1 : 1) || 1; return d / g === 1 ? `${n / g}` : `${n / g}/${d / g}`; };
const lin = (p, q) => poly(0, p, q).replace(/^ \+ /, '').replace(/^ - /, '-'), pm = n => (n < 0 ? `- ${-n}` : `+ ${n}`);
export function practice(part, rnd = Math.random) {
  const I = (a, b) => a + Math.floor(rnd() * (b - a + 1)), NZ = (a, b) => { let v; do v = I(a, b); while (!v); return v; }, out = [], had = new Set();
  const add = (f, n = 1) => { for (let k = 0, t = 0; k < n && t < 400; t++) { const q = f(); if (!q || had.has(q.t)) continue; had.add(q.t); out.push(q); k++; } };
  const W = 'Work out', S = 'Solve the equation', E = 'Expand', F = 'Factorise', val = (t, a) => ({ lead: W, t, a: `${a}` });
  const G = {
    signs() {
      add(() => { const a = I(2, 12), b = I(3, 15); return a < b ? val(`${a} - ${b}`, a - b) : null; }); add(() => { const a = I(2, 12), b = I(2, 12); return val(`-${a} - ${b}`, -a - b); });
      add(() => { const a = I(2, 9), b = I(2, 9); return val(`-${a} × ${b}`, -a * b); }); add(() => { const a = I(2, 9), b = I(2, 9); return val(`-${a} × (-${b})`, a * b); });
      add(() => { const a = I(2, 9), b = I(2, 9), c = I(2, 9); return val(`-${a} × ${b} - (-${c})`, -a * b + c); }); add(() => { const a = I(2, 8), b = I(2, 5), c = I(2, 6); return val(`(-${a})^2 - ${b} × ${c}`, a * a - b * c); });
    },
    order() {
      add(() => { const a = I(2, 9), b = I(2, 9), c = I(2, 9); return val(`${a} + ${b} × ${c}`, a + b * c); }); add(() => { const a = I(8, 20), b = I(2, 9), c = I(2, 9); return val(`${a} - ${b} + ${c}`, a - b + c); });
      add(() => { const a = I(2, 6), b = I(2, 7), c = I(2, 7); return val(`${a} × (${b} + ${c})`, a * (b + c)); }); add(() => { const b = I(3, 9), a = I(1, 4), c = I(1, 5); return val(`${b}^2 - 4 × ${a} × ${c}`, b * b - 4 * a * c); });
      add(() => { const b = I(2, 9), a = I(2, 4), c = I(1, 5); return val(`(-${b})^2 - 4 × ${a} × (-${c})`, b * b + 4 * a * c); }); add(() => { const q = I(2, 6), d = I(2, 6), a = I(10, 30), c = I(2, 5); return val(`${a} - ${q * d} ÷ ${d} × ${c}`, a - q * c); });
    },
    brackets() {
      add(() => { const a = I(2, 9), b = NZ(-9, 9); return { lead: E, t: `${a}(${lin(1, b)})`, a: lin(a, a * b) }; }); add(() => { const a = I(2, 9), b = NZ(-9, 9); return { lead: E, t: `-${a}(${lin(1, b)})`, a: lin(-a, -a * b) }; });
      add(() => { const a = I(2, 6), b = NZ(-9, 9); return { lead: E, t: `${a}x(${lin(1, b)})`, a: poly(a, a * b, 0) }; }); add(() => { const p = NZ(-9, 9), q = NZ(-9, 9); return p + q ? { lead: E, t: `(${lin(1, p)})(${lin(1, q)})`, a: poly(1, p + q, p * q) } : null; });
      add(() => { const p = NZ(-9, 9); return { lead: E, t: `(${lin(1, p)})^2`, a: poly(1, 2 * p, p * p) }; }); add(() => { const a = I(2, 4), p = NZ(-7, 7), q = NZ(-7, 7); return a * q + p ? { lead: E, t: `(${lin(a, p)})(${lin(1, q)})`, a: poly(a, a * q + p, p * q) } : null; });
    },
    factors() {
      add(() => { const a = I(2, 9), b = NZ(-9, 9); return Math.abs(b) > 1 ? { lead: F, t: lin(a, a * b), a: `${a}(${lin(1, b)})` } : null; }); add(() => { const b = NZ(-9, 9); return Math.abs(b) > 1 ? { lead: F, t: poly(1, b, 0), a: `x(${lin(1, b)})` } : null; });
      add(() => { const a = I(2, 6), b = NZ(-7, 7); return Math.abs(b) > 1 ? { lead: F, t: poly(a, a * b, 0), a: `${a}x(${lin(1, b)})` } : null; }); add(() => { const k = I(2, 5), a = I(2, 5), b = NZ(-7, 7); return gcd(a, b) === 1 ? { lead: F, t: poly(k * a, k * b, 0), a: `${k}x(${lin(a, b)})` } : null; });
      add(() => { const p = NZ(-9, 9), q = NZ(2, 9); return p === q ? null : { lead: F, t: `x(${lin(1, p)}) ${pm(q).slice(0, 2)}${Math.abs(q)}(${lin(1, p)})`, a: `(${lin(1, p)})(${lin(1, q)})` }; }, 2);
    },
    move() {
      add(() => { const x = NZ(-9, 12), b = NZ(-12, 12); return { lead: S, t: `${lin(1, b)} = ${x + b}`, a: `x = ${x}` }; }); add(() => { const a = I(2, 9), x = NZ(-9, 9); return { lead: S, t: `${a}x = ${a * x}`, a: `x = ${x}` }; });
      add(() => { const a = I(2, 9), n = NZ(-12, 12); return gcd(a, n) === 1 ? { lead: S, t: `${a}x = ${n}`, a: `x = ${frac(n, a)}` } : null; }); add(() => { const a = I(2, 7), x = NZ(-9, 9), b = NZ(-12, 12); return { lead: S, t: `${lin(a, b)} = ${a * x + b}`, a: `x = ${x}` }; });
      add(() => { const a = I(2, 9), x = NZ(-9, 9); return { lead: S, t: `x/${a} = ${x}`, a: `x = ${a * x}` }; }); add(() => { const x = NZ(-7, 7), a = I(3, 9), c = I(2, 8), b = NZ(-9, 9); return a > c && a * x + b - c * x ? { lead: S, t: `${lin(a, b)} = ${lin(c, (a - c) * x + b)}`, a: `x = ${x}` } : null; });
    },
    frac() {
      const f = () => { const d = I(2, 9), n = I(1, d - 1); return gcd(n, d) === 1 ? [n, d] : f(); };
      add(() => { const [a, b] = f(), [c, d] = f(); return val(`${a}/${b} × ${c}/${d}`, frac(a * c, b * d)); }); add(() => { const [a, b] = f(), n = I(2, 9); return val(`${a}/${b} × ${n}`, frac(a * n, b)); });
      add(() => { const [a, b] = f(), [c, d] = f(); return b !== d ? val(`${a}/${b} + ${c}/${d}`, frac(a * d + b * c, b * d)) : null; }); add(() => { const [a, b] = f(), n = I(2, 7); return val(`${n} - ${a}/${b}`, frac(n * b - a, b)); });
      add(() => { const [a, b] = f(), [c, d] = f(); return val(`${a}/${b} ÷ ${c}/${d}`, frac(a * d, b * c)); }); add(() => { const p = I(2, 4), q = I(3, 6), k = I(1, 3), g = p * q / gcd(p, q), x = g * k; return p < q ? { lead: S, t: `x/${p} + x/${q} = ${x / p + x / q}`, a: `x = ${x}` } : null; });
    },
    roots() {
      add(() => { const n = I(2, 12); return { lead: S, t: `x^2 = ${n * n}`, a: `x = ±${n}` }; }); add(() => { const n = I(4, 15); return val(`√${n * n}`, n); }); const root = lo => { const n = I(8, 128), [k, m] = surd(n); return k >= lo && m > 1 ? { lead: 'Simplify', t: `√${n}`, a: `${k}√${m}` } : null; }; add(() => root(2)); add(() => root(3));
      add(() => { const n = I(2, 9), b = NZ(-9, 9); return { lead: S, t: `x^2 ${pm(b)} = ${n * n + b}`, a: `x = ±${n}` }; }); add(() => { const n = I(2, 9), p = NZ(-9, 9); return Math.abs(p) !== n ? { lead: S, t: `(${lin(1, p)})^2 = ${n * n}`, a: `x = ${-p - n} or x = ${-p + n}` } : null; });
    },
  };
  if (!Object.hasOwn(G, part)) return []; G[part](); return out;
}
export const PARTS = ['signs', 'order', 'brackets', 'factors', 'move', 'frac', 'roots'];
