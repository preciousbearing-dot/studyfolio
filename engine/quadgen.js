/* Practice on quadratic equations, made fresh by rule: six questions for a part of the lesson, easy ones first; for its last part, 'all', a test of
   twelve, one of nearly every kind, mixed, with two from UNSEEN: situations that stand nowhere in the lesson. Each begins from its answer, so the
   numbers always come out; a is the answer where the question alone does not give it to the marker (engine/marking.js). rnd: 0 to 1, as Math.random */
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const frac = (n, d) => { const g = gcd(n, d) * (d < 0 ? -1 : 1) || 1; return d / g === 1 ? `${n / g}` : `${n / g}/${d / g}`; };
const term = (k, v, first) => (!k ? '' : (first ? (k < 0 ? '-' : '') : k < 0 ? ' - ' : ' + ') + (Math.abs(k) === 1 && v ? '' : Math.abs(k)) + v);
export const poly = (a, b, c, v = 'x') => term(a, v + '^2', true) + term(b, v, false) + term(c, '', false);
const lin = (p, q, v = 'x') => term(p, v, true) + term(q, '', false);

/* the greatest square in n: √n = k√m */
export function surd(n) { let k = 1; for (let i = 2; i * i <= n; i++) while (n % (i * i) === 0) { n /= i * i; k *= i; } return [k, n]; }

/* the idea is known, the situation is new. a is found a second way in tests/engine/lessons.mjs */
export const UNSEEN = [
  { t: 'A picture is 30 cm long and 20 cm wide. A frame of the same width goes all round it. Picture and frame together cover 1064 cm². How wide is the frame, in cm?', a: '4' },
  { t: 'In a polygon, a diagonal goes from each corner to every corner except itself and its two neighbours. One polygon has 35 diagonals. How many sides has it?', a: '10' },
  { t: 'Some friends hired a bus for ₦24000 and shared the cost equally. Two of them did not come, so each of the others paid ₦1000 more. How many friends were there at first?', a: '8' },
  { t: 'Starting from 1, how many whole numbers must be added, 1 + 2 + 3 and so on, to reach 210?', a: '20' },
  { t: 'A stone is thrown straight up. After t seconds it is 20t - 5t^2 metres high. For how many seconds is it higher than 15 metres?', a: '2' },
  { t: 'A farmer fences three sides of a rectangle with 60 metres of wire. The fourth side is a river. What is the greatest area he can fence, in square metres?', a: '450' },
];
export function practice(part, rnd = Math.random) {
  const I = (a, b) => a + Math.floor(rnd() * (b - a + 1)), NZ = (a, b) => { let v; do v = I(a, b); while (!v); return v; }, pick = l => l[I(0, l.length - 1)], out = [], had = new Set();
  /* six different ones: f makes a question, or null when its numbers will not do */
  const add = (f, n = 1) => { for (let k = 0, t = 0; k < n && t < 400; t++) { const q = f(); if (!q || had.has(q.t)) continue; had.add(q.t); out.push(q); k++; } };
  const two = (m, ok = () => true) => { let p, q; do { p = NZ(-m, m); q = NZ(-m, m); } while (!ok(p, q)); return [p, q]; };
  const S = 'Solve the equation', monic = m => { const [p, q] = two(m, (a, b) => a + b !== 0 && a !== b); return [p, q]; };
  const G = {
    what() {
      const L = 'Write it in the form ax^2 + bx + c = 0'; add(() => { const p = NZ(-6, 6), q = NZ(2, 6), r = NZ(-9, 9); return p === q ? null : { lead: L, t: `x(${lin(1, p)}) = ${lin(q, r)}`, a: poly(1, p - q, -r) + ' = 0' }; }, 2);
      add(() => { const [p, q] = two(6), r = NZ(-9, 9); return p + q && p * q !== r ? { lead: L, t: `(${lin(1, p)})(${lin(1, q)}) = ${r}`, a: poly(1, p + q, p * q - r) + ' = 0' } : null; });
      add(() => { const [p, q] = monic(7); return { t: `One root of x^2 + kx ${q * p < 0 ? '-' : '+'} ${Math.abs(p * q)} = 0 is ${p}. Find k.`, a: `k = ${-(p + q)}` }; }, 2);
      add(() => { const [p, q] = monic(6); return { t: `${p} is a root of ${poly(1, -(p + q), 0)} + c = 0. Find c.`, a: `c = ${p * q}` }; });
    },
    zero() {
      add(() => { const [p, q] = monic(9); return { lead: S, t: `(${lin(1, -p)})(${lin(1, -q)}) = 0` }; }, 2); add(() => { const p = NZ(-9, 9); return { lead: S, t: `x(${lin(1, -p)}) = 0` }; });
      add(() => { const a = I(2, 5), b = NZ(-9, 9), q = NZ(-6, 6); return gcd(a, b) === 1 && b !== -a * q ? { lead: S, t: `(${lin(a, b)})(${lin(1, -q)}) = 0` } : null; }, 2); add(() => { const a = I(2, 6), b = NZ(-9, 9); return gcd(a, b) === 1 ? { lead: S, t: `x(${lin(a, b)}) = 0` } : null; });
    },
    factor() {
      add(() => { const p = -I(1, 6), q = -I(1, 7); return p === q ? null : { lead: S, t: poly(1, -(p + q), p * q) + ' = 0' }; }); add(() => { const p = I(1, 8), q = I(1, 8); return p === q ? null : { lead: S, t: poly(1, -(p + q), p * q) + ' = 0' }; });
      add(() => { const [p, q] = monic(9); return p * q > 0 ? null : { lead: S, t: poly(1, -(p + q), p * q) + ' = 0' }; }, 2); add(() => { const [p, q] = monic(9); return { lead: S, t: `x^2 = ${lin(p + q, -p * q)}` }; }); add(() => { const [p, q] = monic(9), k = I(2, 4); return { lead: S, t: poly(k, -k * (p + q), k * p * q) + ' = 0' }; });
    },
    special() {
      add(() => { const p = I(2, 12); return { lead: S, t: `x^2 - ${p}x = 0` }; }); add(() => { const n = I(2, 12); return { lead: S, t: `x^2 - ${n * n} = 0` }; }); add(() => { const k = I(2, 5), p = NZ(-9, 9); return { lead: S, t: `${k}x^2 = ${k * p}x` }; });
      add(() => { const a = I(2, 6), b = I(1, 9); return gcd(a, b) === 1 ? { lead: S, t: `${a * a}x^2 - ${b * b} = 0` } : null; }); add(() => { const k = I(2, 5), n = I(2, 7); return { lead: S, t: `${k}x^2 = ${k * n * n}` }; }); add(() => { const a = I(2, 6), b = I(2, 9); return gcd(a, b) === 1 ? { lead: S, t: `${a}x^2 + ${b}x = 0` } : null; });
    },
    split() {
      const one = m => { const a = I(2, m), c = I(1, 3), b = NZ(-7, 7), d = NZ(-7, 7), B = a * d + b * c; return gcd(a, b) === 1 && gcd(c, d) === 1 && B && a * d !== b * c ? [a * c, B, b * d] : null; };
      add(() => { const q = one(3); return q && q[0] <= 3 && q[2] > 0 ? { lead: S, t: poly(...q) + ' = 0' } : null; }, 2); add(() => { const q = one(4); return q && q[2] < 0 ? { lead: S, t: poly(...q) + ' = 0' } : null; }, 2);
      add(() => { const q = one(4); return q && q[0] > 3 ? { lead: S, t: `${term(q[0], 'x^2', true)} = ${lin(-q[1], -q[2])}` } : null; }); add(() => { const q = one(3); return q && gcd(gcd(q[0], q[1]), q[2]) === 1 ? { lead: S, t: poly(...q.map(v => 2 * v)) + ' = 0' } : null; });
    },
    square() {
      add(() => { const p = NZ(-9, 9); return Math.abs(p) > 1 ? { t: `What number must be added to ${poly(1, 2 * p, 0)} to make it a perfect square?`, a: `${p * p}` } : null; }, 2);
      const L = 'Solve by completing the square. Leave the root in your answer'; const s = (k, p, n) => { const c = p * p - n; if (!c || Number.isInteger(Math.sqrt(n))) return null; const [q, m] = surd(n); return { lead: L, t: poly(k, 2 * p * k, c * k) + ' = 0', a: `x = ${-p}±${q > 1 ? q : ''}√${m}` }; };
      add(() => s(1, NZ(-6, 6), I(2, 30)), 3); add(() => s(I(2, 3), NZ(-5, 5), I(2, 20)));
    },
    formula() {
      const L = 'Solve the equation, correct to 2 decimal places', f = (lo, hi) => { const a = I(lo, hi), b = NZ(-9, 9), c = NZ(-9, 9), D = b * b - 4 * a * c; if (D <= 0 || Number.isInteger(Math.sqrt(D)) || gcd(gcd(a, b), c) > 1) return null; const r = [1, -1].map(s => (-b + s * Math.sqrt(D)) / (2 * a) * 100); return r.some(v => Math.abs(v - Math.floor(v) - 0.5) < 0.02 || Math.abs(v) < 5) ? null : { lead: L, t: poly(a, b, c) + ' = 0' }; };
      add(() => f(1, 1)); add(() => f(2, 3), 2); add(() => f(3, 5), 2);
      add(() => { const a = I(2, 4), b = NZ(-7, 7), c = NZ(-5, 5), D = b * b - 4 * a * c; return D > 0 && gcd(gcd(a, b), c) === 1 ? { t: `By completing the square, ${poly(a, b, c)} = 0 becomes (x + p)^2 = q. Find q.`, a: `q = ${frac(D, 4 * a * a)}` } : null; });
    },
    under() {
      add(() => { const [p, q] = monic(9), k = p * q, s = p + q; return { lead: S, t: `x ${k < 0 ? '-' : '+'} ${Math.abs(k)}/x = ${s}`, a: `x = ${p} or x = ${q}` }; }, 2);
      const good = (A, B, C, no) => { const D = B * B - 4 * A * C, r = Math.sqrt(D); if (!A || !C || D <= 0 || !Number.isInteger(r) || Math.abs(C / A) > 200) return null; const l = [frac(-B + r, 2 * A), frac(-B - r, 2 * A)]; return l.some(v => no.includes(v) || +(v.split('/')[1] || 1) > 6) ? null : `x = ${l.join(' or x = ')}`; };
      add(() => { const p = I(1, 12), q = I(1, 12), d = I(1, 5), r = I(1, 4), a = good(r, r * d - p - q, -p * d, ['0', `${-d}`]); return a && { lead: S, t: `${p}/x + ${q}/(x + ${d}) = ${r}`, a }; });
      add(() => { const p = I(6, 60), d = I(1, 6), r = I(1, 4), a = good(r, r * d, -p * d, ['0', `${-d}`]); return a && { lead: S, t: `${p}/x - ${p}/(x + ${d}) = ${r}`, a }; });
      add(() => { const a = NZ(-6, 6), b = NZ(-6, 6), c = I(2, 4), d = NZ(-6, 6), e = NZ(-6, 6), k = a !== b && b !== e && c * e !== d ? good(c - 1, c * b + d - a - e, d * b - a * e, [`${-b}`, `${-e}`]) : null; return k && { lead: S, t: `(${lin(1, a)})/(${lin(1, b)}) = (${lin(c, d)})/(${lin(1, e)})`, a: k }; });
      add(() => { const k = I(2, 9), s = rnd() < 0.5 ? 1 : -1; return { lead: S, t: `x^2/(${lin(1, -s * k)}) = ${k * k}/(${lin(1, -s * k)})`, a: `x = ${-s * k}` }; });
    },
    disc() {
      add(() => { const a = I(1, 4), b = NZ(-9, 9), c = NZ(-9, 9); return { t: `Find the discriminant of ${poly(a, b, c)} = 0.`, a: `${b * b - 4 * a * c}` }; }, 2);
      const kinds = [0, 1, 2].sort(() => rnd() - 0.5).slice(0, 2); for (const k of kinds) add(() => { const p = NZ(-6, 6); let a = I(1, 3), b, c; if (k === 1) { a = 1; b = 2 * p; c = p * p; } else { b = NZ(-7, 7); c = NZ(-7, 7); } const D = b * b - 4 * a * c; return Math.sign(D) === [1, 0, -1][k] ? { t: `What are the roots of ${poly(a, b, c)} = 0 like? Write the letter. A. two different real roots B. two equal roots C. no real roots`, a: 'ABC'[k] } : null; });
      add(() => { const n = I(2, 9); return { t: `Find the values of k for which x^2 + kx + ${n * n} = 0 has equal roots.`, a: `k = ${2 * n} or k = ${-2 * n}` }; }); add(() => { const n = I(2, 9); return { t: `Find k if x^2 - ${2 * n}x + k = 0 has equal roots.`, a: `k = ${n * n}` }; });
    },
    roots() {
      const L = 'Form the equation with these roots, in the form ax^2 + bx + c = 0'; add(() => { const [p, q] = monic(9); return { lead: L, t: `${p} and ${q}`, a: poly(1, -(p + q), p * q) + ' = 0' }; });
      add(() => { const d = I(2, 4), n = NZ(-5, 5), q = NZ(-5, 5), b = -(d * q + n); return gcd(n, d) === 1 && b ? { lead: L + ', with whole numbers', t: `${frac(n, d)} and ${q}`, a: poly(d, b, n * q) + ' = 0' } : null; });
      const eq = () => { const a = I(1, 4), b = NZ(-9, 9), c = NZ(-9, 9); return b * b - 4 * a * c > 0 && gcd(gcd(a, b), c) === 1 ? [a, b, c] : null; };
      if (rnd() < 0.5) add(() => { const e = eq(); return e && { t: `Find the sum of the roots of ${poly(...e)} = 0.`, a: frac(-e[1], e[0]) }; }); else add(() => { const e = eq(); return e && e[0] > 1 ? { t: `Find the product of the roots of ${poly(...e)} = 0.`, a: frac(e[2], e[0]) } : null; });
      /* two of these, each of another kind */
      const sym = [['α^2 + β^2', (a, b, c) => [b * b - 2 * a * c, a * a]], ['1/α + 1/β', (a, b, c) => [-b, c]], ['(α - β)^2', (a, b, c) => [b * b - 4 * a * c, a * a]], ['α/β + β/α', (a, b, c) => [b * b - 2 * a * c, a * c]]].map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).slice(0, 2);
      for (const [, [w, f]] of sym) add(() => { const e = eq(); if (!e) return null; const [n, d] = f(...e); return n ? { t: `α and β are the roots of ${poly(...e)} = 0. Find ${w}.`, a: frac(n, d) } : null; });
      add(() => { const e = eq(); if (!e || Math.abs(e[2]) === 1 && e[0] === 1) return null; const [a, b, c] = e, s = c < 0 ? -1 : 1; return { t: `α and β are the roots of ${poly(a, b, c)} = 0. Write the equation whose roots are 1/α and 1/β in the form ax^2 + bx + c = 0, with whole numbers.`, a: poly(s * c, s * b, s * a) + ' = 0' }; });
    },
    graph() {
      add(() => { const m = I(-1, 3), w = I(1, 3); return m * m - w * w && m ? { t: `Draw the graph of y = ${poly(1, -2 * m, m * m - w * w)} for x from ${m - w - 1} to ${m + w + 1}. Use it to solve ${poly(1, -2 * m, m * m - w * w)} = 0.`, a: `x = ${m - w} or x = ${m + w}` } : null; });
      add(() => { const m = NZ(-6, 6), n = NZ(-9, 9), c = m * m + n; return c ? { t: `Find the least value of y = ${poly(1, -2 * m, c)}.`, a: `${n}` } : null; }); add(() => { const m = I(1, 6), n = I(1, 20), c = n - m * m; return c ? { t: `Find the greatest value of y = ${c}${term(2 * m, 'x', false)} - x^2.`, a: `${n}` } : null; });
      add(() => { const a = I(1, 3), m = NZ(-5, 5), c = NZ(-9, 9); return { t: `Write the equation of the line of symmetry of y = ${poly(a, -2 * a * m, c)}.`, a: `x = ${m}` }; });
      add(() => { const [p, q] = monic(4), k = NZ(-6, 6), c = p * q; return c !== k ? { t: `The curve of y = ${poly(1, -(p + q), c)} is drawn. Which line must be drawn on it to solve ${poly(1, -(p + q), c - k)} = 0? Write its equation.`, a: `y = ${k}` } : null; }, 2);
    },
    read() {
      add(() => { const a = pick([1, 1, 2, -1]), b = NZ(-5, 5), c = NZ(-8, 8), x = NZ(-4, 4) + 0.5; return { t: `Find y when x = ${x} on the curve y = ${poly(a, b, c)}.`, a: `y = ${a * x * x + b * x + c}` }; });
      add(() => { const [p, q] = monic(5), k = NZ(-6, 6), c = p * q + k; return c ? { t: `For which values of x is y = ${k} on the curve y = ${poly(1, -(p + q), c)}?`, a: `x = ${Math.min(p, q)} or x = ${Math.max(p, q)}` } : null; });
      add(() => { const [p, q] = monic(6); return { t: `The curve y = ${poly(1, -(p + q), p * q)} is below the x-axis between two values of x. Write both of them.`, a: `x = ${Math.min(p, q)} or x = ${Math.max(p, q)}` }; });
      add(() => { const [p, q] = monic(4), a = pick([1, 2, 3, -1, -2]); return { t: `A curve cuts the x-axis at ${p} and ${q}, and the y-axis at ${a * p * q}. Write its equation in the form y = ax^2 + bx + c.`, a: `y = ${poly(a, -a * (p + q), a * p * q)}` }; });
      add(() => { const b = NZ(-5, 5), c = NZ(-6, 6), x = I(-3, 4), a = pick([1, 1, -1]), g = 2 * a * x + b; return g ? { t: `Draw the tangent to y = ${poly(a, b, c)} at the point where x = ${x}. Write its gradient, to the nearest whole number.`, a: `${g}` } : null; }, 2);
    },
    words() {
      const l = [
        () => { const w = I(4, 12), d = I(2, 7); return { t: `A rectangle is ${d} cm longer than it is wide. Its area is ${w * (w + d)} cm². Find its width in cm.`, a: `${w}` }; },
        () => { const n = I(5, 15); return { t: `The product of two consecutive whole numbers is ${n * (n + 1)}. Both are positive. Find the smaller one.`, a: `${n}` }; },
        () => { const n = I(3, 12); return { t: `A positive number is added to its square. The answer is ${n * n + n}. Find the number.`, a: `${n}` }; },
        () => { const g = I(8, 16), d = I(2, 5); return { t: `Bola is ${d} years older than Musa. The product of their ages is ${g * (g + d)}. How old is Musa?`, a: `${g}` }; },
        () => { const [a, b, c] = pick([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15], [7, 24, 25]]); return { t: `The hypotenuse of a right-angled triangle is ${c} cm. One of the other sides is ${b - a} cm longer than the last. Find the shortest side in cm.`, a: `${a}` }; },
        () => { const [d, v, u] = pick([[120, 30, 10], [60, 20, 10], [180, 36, 9], [240, 40, 20], [300, 50, 10], [150, 25, 5], [200, 40, 10]]), h = d / v - d / (v + u); return Number.isInteger(h) ? { t: `A bus goes ${d} km. If it went ${u} km/h faster it would take ${h} hour${h > 1 ? 's' : ''} less. Find its speed in km/h.`, a: `${v}` } : null; },
        () => { const v = I(4, 12) * 10, d = pick([10, 20]), n = I(2, 8) * d, m = n * v * (v - d) / d; return v > d && Number.isInteger(m / v) && Number.isInteger(m / (v - d)) && m <= 6000 ? { t: `A trader spent ₦${m} on oranges. If each orange had cost ₦${d} less, she would have got ${n} more. What did one orange cost, in naira?`, a: `${v}` } : null; },
        () => { const n = I(8, 20); return { t: `Every player in a league plays every other player once. There are ${n * (n - 1) / 2} games. How many players are there?`, a: `${n}` }; },
      ].map(f => [rnd(), f]).sort((a, b) => a[0] - b[0]).map(x => x[1]); for (const f of l) if (out.length < 6) add(f);
    },
    both() {
      const pair = r => r.map(([x, y]) => `x = ${x}, y = ${y}`).join(' or '), L = 'Solve the equations together';
      add(() => { const [p, q] = monic(5), m = NZ(-3, 3), c = I(-6, 6), b = m - (p + q), k = c + p * q; return b || k ? { lead: L, t: `y = ${lin(m, c)} and y = ${poly(1, b, k)}`, a: pair([[p, m * p + c], [q, m * q + c]]) } : null; }, 3);
      add(() => { const [a, b, c] = pick([[3, 4, 25], [6, 8, 100], [5, 12, 169], [1, 2, 5], [2, 3, 13], [1, 3, 10], [2, 4, 20]]), s = rnd() < 0.5; return s ? { lead: L, t: `x + y = ${a + b} and x^2 + y^2 = ${c}`, a: pair([[a, b], [b, a]]) } : { lead: L, t: `y - x = ${b - a} and x^2 + y^2 = ${c}`, a: pair([[a, b], [-b, -a]]) }; });
      add(() => { const [p, q] = monic(4), m = NZ(-3, 3), c = NZ(-6, 6), b = m - (p + q), k = c + p * q; return b || k ? { t: `Draw y = ${poly(1, b, k)} and y = ${lin(m, c)} on the same axes, for x from ${Math.min(p, q) - 1} to ${Math.max(p, q) + 1}. Write the values of x where they cross.`, a: `x = ${Math.min(p, q)} or x = ${Math.max(p, q)}` } : null; });
      add(() => { const b = NZ(-4, 4), c = NZ(-6, 6), m = NZ(-3, 3), n = NZ(-6, 6), B = b - m, C = c - n; return B && C && B * B - 4 * C > 0 ? { t: `The curve of y = ${poly(1, b, c)} is drawn. Which straight line must be drawn on it to solve ${poly(1, B, C)} = 0? Write its equation.`, a: `y = ${lin(m, n)}` } : null; });
    },
    all() {
      const mix = l => l.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), kinds = [pick(['what', 'zero']), pick(['factor', 'special']), 'split', pick(['square', 'formula']), 'disc', 'under', 'roots', 'graph', 'read', pick(['words', 'words', 'both'])], un = mix(UNSEEN).slice(0, 2);
      const qs = kinds.map(k => pick(practice(k, rnd))); for (const q of mix([...qs, ...un])) if (!had.has(q.t)) { had.add(q.t); out.push(q); }
    },
  };
  if (!Object.hasOwn(G, part)) return []; G[part](); return out;
}
export const PARTS = ['what', 'zero', 'factor', 'special', 'split', 'square', 'formula', 'disc', 'under', 'roots', 'graph', 'read', 'words', 'both', 'all'];
