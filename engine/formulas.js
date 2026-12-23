/* The formula sheet (spec tools.md REF-01, TD-10): what the WASSCE General Mathematics syllabus asks for
   (read through topic by topic), with some of Further Mathematics. Each is typed as a
   pupil would type it and made into the notebook's own maths by mathify, so it can be put on the page and worked on. Every one is checked
   with numbers in tests/engine/formulas.mjs. l: [name, formulas, what the letters are, other words he may search by] */
import { mathify } from './mathify.js';

const L = [
  ['Indices and logarithms', [
    ['Multiplying powers', ['a^m × a^n = a^(m+n)'], 'The same base.', 'laws of indices exponent'],
    ['Dividing powers', ['a^m ÷ a^n = a^(m−n)'], 'The same base.', 'laws of indices exponent'],
    ['A power of a power', ['(a^m)^n = a^(mn)'], '', 'laws of indices exponent bracket'],
    ['Power nought, and a negative power', ['a^0 = 1', 'a^(−n) = 1/(a^n)'], 'a is not 0.', 'laws of indices zero reciprocal'],
    ['A power that is a fraction', ['a^(m/n) = (√[n]a)^m'], 'The n-th root, then the power.', 'laws of indices root fractional'],
    ['Log and power', ['y = a^x', 'log_a y = x'], 'Two ways to write the same thing.', 'logarithm definition'],
    ['Log of a product', ['log_a (xy) = log_a x + log_a y'], '', 'laws logarithm multiply add'],
    ['Log of a quotient', ['log_a (x/y) = log_a x − log_a y'], '', 'laws logarithm divide subtract'],
    ['Log of a power', ['log_a (x^n) = n log_a x'], '', 'laws logarithm'],
    ['Change of base', ['log_a x = (log_b x)/(log_b a)'], 'b may be 10.', 'laws logarithm'],
  ]],
  ['Surds and matrices', [
    ['Root of a product or a quotient', ['√(ab) = √a √b', '√(a/b) = (√a)/(√b)'], '', 'surd multiply divide'],
    ['Clearing a root from below', ['a/(√b) = (a√b)/b'], '', 'surd rationalise denominator'],
    ['Determinant of a 2 by 2 matrix', ['D = ad − bc'], 'a b the top row, c d the bottom row.', 'matrices'],
    ['Two equations by determinants', ['x = (de − bf)/(ad − bc)', 'y = (af − ce)/(ad − bc)'], 'For ax + by = e and cx + dy = f.', 'simultaneous matrices cramer'],
  ]],
  ['Algebra', [
    ['Quadratic formula', ['x = (−b ± √(b^2−4ac))/(2a)'], 'For ax² + bx + c = 0.', 'almighty formula solve roots equation'],
    ['Turning point of a quadratic', ['x = −b/(2a)'], 'For y = ax² + bx + c: lowest when a is above 0, highest when it is below.', 'maximum minimum vertex axis symmetry graph'],
    ['Sum and product of roots', ['α + β = −b/a', 'αβ = c/a'], 'For ax² + bx + c = 0 with roots α and β.', 'quadratic'],
    ['An equation from its roots', ['x^2 − (α+β)x + αβ = 0'], 'x² − (sum)x + product = 0.', 'quadratic'],
    ['Difference of two squares', ['a^2 − b^2 = (a+b)(a−b)'], '', 'factorise'],
    ['A square of two terms', ['(a+b)^2 = a^2 + 2ab + b^2', '(a−b)^2 = a^2 − 2ab + b^2'], '', 'perfect expand bracket'],
    ['Sum and difference of cubes', ['a^3 + b^3 = (a+b)(a^2−ab+b^2)', 'a^3 − b^3 = (a−b)(a^2+ab+b^2)'], '', 'factorise further'],
    ['Direct and inverse variation', ['y = kx', 'y = k/x'], 'k stays the same.', 'proportion constant'],
    ['Joint and partial variation', ['z = kxy', 'z = a + bx'], 'k, a and b stay the same.', 'proportion constant'],
  ]],
  ['Sequences', [
    ['A term of an A.P.', ['T_n = a + (n−1)d'], 'a the first term, d the common difference.', 'arithmetic progression linear nth'],
    ['The sum of an A.P.', ['S_n = n/2 (2a + (n−1)d)', 'S_n = n/2 (a + l)'], 'l the last term.', 'arithmetic progression series'],
    ['A term of a G.P.', ['T_n = ar^(n−1)'], 'a the first term, r the common ratio.', 'geometric progression exponential nth'],
    ['The sum of a G.P.', ['S_n = (a(r^n − 1))/(r − 1)', 'S_n = (a(1 − r^n))/(1 − r)'], 'r is not 1.', 'geometric progression series'],
    ['The sum of a G.P. without end', ['S_inf = a/(1 − r)'], 'Only when r is between −1 and 1.', 'geometric progression infinity series'],
  ]],
  ['Money', [
    ['Simple interest', ['I = (PRT)/100', 'A = P + I'], 'P the principal, R the rate % a year, T the years, A the amount.', 'bank'],
    ['Compound interest', ['A = P(1 + R/100)^n'], 'n the number of years.', 'bank amount'],
    ['Losing value', ['A = P(1 − R/100)^n'], 'R the rate % it loses each year.', 'depreciation'],
    ['Percentage profit', ['p = (100(S − C))/C'], 'p the profit %, S the selling price, C the cost price. Below 0 it is a loss.', 'loss gain percent'],
    ['Percentage error', ['p = (100e)/a'], 'e the error, a the true value.', 'percent approximation'],
    ['Paying in the same sum each year', ['A = (P((1 + i)^n − 1))/i'], 'P paid at the end of each year, i the rate as a decimal, n the years.', 'annuity annuities savings'],
  ]],
  ['Trigonometry', [
    ['Sine, cosine and tangent', ['sin θ = o/h', 'cos θ = a/h', 'tan θ = o/a'], 'o opposite, a adjacent, h hypotenuse, in a right-angled triangle.', 'sohcahtoa ratio'],
    ['Pythagoras', ['h^2 = o^2 + a^2'], 'h the hypotenuse of a right-angled triangle.', 'theorem right angle'],
    ['Sine rule', ['a/(sin A) = b/(sin B) = c/(sin C)'], 'Side a stands across from angle A.', 'triangle law'],
    ['Cosine rule: a side', ['a^2 = b^2 + c^2 − 2bc cos A'], 'Two sides and the angle between them.', 'triangle law'],
    ['Cosine rule: an angle', ['cos A = (b^2 + c^2 − a^2)/(2bc)'], 'Three sides.', 'triangle law'],
    ['Sine and cosine together', ['sin^2 θ + cos^2 θ = 1', 'tan θ = (sin θ)/(cos θ)'], '', 'identity identities'],
    ['Sum of two angles', ['sin (A+B) = sin A cos B + cos A sin B', 'cos (A+B) = cos A cos B − sin A sin B'], '', 'compound identity further addition'],
    ['Twice an angle', ['sin (2A) = 2 sin A cos A', 'cos (2A) = cos^2 A − sin^2 A'], '', 'double identity further'],
    ['Sines and cosines to know', ['sin 30 = cos 60 = 1/2', 'cos 30 = sin 60 = (√3)/2', 'sin 45 = cos 45 = (√2)/2'], 'In degrees.', 'special angles ratios'],
    ['Tangents to know', ['tan 30 = (√3)/3', 'tan 45 = 1', 'tan 60 = √3'], 'In degrees.', 'special angles ratios'],
    ['Length and direction of a vector', ['r = √(x^2 + y^2)', 'tan θ = y/x'], 'x across, y up, θ from the x-axis.', 'magnitude components'],
  ]],
  ['Areas', [
    ['Triangle', ['A = 1/2 bh'], 'b the base, h the height.', 'area'],
    ['Triangle from two sides and the angle', ['A = 1/2 ab sin C'], 'C is the angle between a and b.', 'area sine'],
    ['Triangle from three sides', ['A = √(s(s−a)(s−b)(s−c))', 's = (a+b+c)/2'], 's is half the distance round.', 'area hero heron semi perimeter'],
    ['Parallelogram', ['A = bh', 'A = ab sin θ'], 'θ between the sides a and b.', 'area'],
    ['Trapezium', ['A = 1/2 (a+b)h'], 'a and b the parallel sides.', 'area'],
    ['Rhombus', ['A = 1/2 pq'], 'p and q the diagonals.', 'area kite'],
    ['Circle', ['C = 2πr', 'A = πr^2'], 'C the circumference.', 'area perimeter'],
    ['Arc and sector', ['l = θ/360 × 2πr', 'A = θ/360 × πr^2'], 'θ in degrees at the centre.', 'length area'],
    ['Segment of a circle', ['A = θ/360 × πr^2 − 1/2 r^2 sin θ'], 'The sector less the triangle.', 'area'],
    ['Chord', ['c = 2r sin (θ/2)'], 'θ at the centre.', 'length circle'],
    ['Similar shapes', ['A/B = (l/m)^2'], 'A and B the areas, l and m two sides that match.', 'area ratio scale'],
  ]],
  ['Solids', [
    ['Cuboid', ['V = lbh', 'A = 2(lb + bh + lh)'], 'A the whole surface.', 'volume box rectangular'],
    ['Prism', ['V = Ah'], 'A the area of the end, h the length.', 'volume'],
    ['Cylinder', ['V = πr^2 h', 'A = 2πrh + 2πr^2'], 'The curved part alone is 2πrh.', 'volume surface area'],
    ['Cone', ['V = 1/3 πr^2 h', 'A = πrl + πr^2', 'l^2 = r^2 + h^2'], 'l the slant height. The curved part alone is πrl.', 'volume surface area'],
    ['A cone from a sector', ['r = θ/360 l'], 'l the radius of the sector, r the radius of the cone.', 'bend fold net'],
    ['Pyramid', ['V = 1/3 Ah'], 'A the area of the base.', 'volume'],
    ['Sphere', ['V = 4/3 πr^3', 'A = 4πr^2'], '', 'volume surface area ball'],
    ['Hemisphere', ['V = 2/3 πr^3', 'A = 3πr^2'], 'A with its flat face.', 'volume surface area half sphere bowl'],
    ['Cube', ['V = l^3', 'A = 6l^2'], 'A the whole surface.', 'volume surface area'],
    ['Similar solids', ['V/W = (l/m)^3'], 'V and W the volumes, l and m two edges that match.', 'volume ratio scale'],
  ]],
  ['The earth', [
    ['Radius of a circle of latitude', ['r = R cos α'], 'R the radius of the earth, α the latitude.', 'parallel longitude'],
    ['Along a line of longitude', ['d = θ/360 × 2πR'], 'θ the difference in latitude. The equator is the same.', 'distance great circle meridian'],
    ['Along a circle of latitude', ['d = θ/360 × 2πR cos α'], 'θ the difference in longitude, α the latitude.', 'distance parallel small circle'],
  ]],
  ['Angles and polygons', [
    ['Sum of the angles inside', ['S = 180(n − 2)'], 'n sides, in degrees.', 'polygon interior'],
    ['One angle of a regular polygon', ['i = (180(n − 2))/n', 'e = 360/n'], 'i inside, e outside.', 'interior exterior'],
  ]],
  ['Coordinates', [
    ['Gradient', ['m = (y_2 − y_1)/(x_2 − x_1)'], '', 'slope line'],
    ['Distance between two points', ['d = √((x_2 − x_1)^2 + (y_2 − y_1)^2)'], '', 'length line'],
    ['Middle of a line', ['x = (x_1 + x_2)/2', 'y = (y_1 + y_2)/2'], '', 'midpoint'],
    ['Straight line', ['y = mx + c', 'y − y_1 = m(x − x_1)'], 'm the gradient, c where it cuts the y-axis.', 'equation intercept'],
    ['Lines at right angles', ['m_1 m_2 = −1'], 'Parallel lines have equal gradients.', 'perpendicular gradient'],
  ]],
  ['Statistics', [
    ['Mean', ['m = (Σx)/n', 'm = (Σfx)/(Σf)'], 'With frequencies, the second.', 'average'],
    ['Median of grouped data', ['m = L + ((n/2 − F)/f)c'], 'L the lower boundary of its class, F the total before it, f its frequency, c its width.', 'average'],
    ['Mode of grouped data', ['m = L + (a/(a + b))c'], 'a: how far its frequency is above the class before, b: above the class after, c the width.', 'modal class average'],
    ['Variance and standard deviation', ['v = (Σ(x − m)^2)/n', 's = √v'], 'm the mean. s the standard deviation.', 'spread'],
    ['Variance with frequencies', ['v = (Σf(x − m)^2)/(Σf)'], 'm the mean, x the middle of each class.', 'standard deviation grouped spread'],
    ['Mean deviation', ['d = (Σ|x − m|)/n'], 'm the mean. Take each difference as positive.', 'spread'],
    ['Quartile range', ['R = Q_3 − Q_1', 'S = (Q_3 − Q_1)/2'], 'S the semi-interquartile range.', 'interquartile spread'],
  ]],
  ['Probability and counting', [
    ['Probability', ['P(E) = (n(E))/(n(S))'], 'The ways it can happen over all the ways.', 'chance event'],
    ['Not happening', ['P(E′) = 1 − P(E)'], '', 'complement'],
    ['One or the other', ['P(A∪B) = P(A) + P(B) − P(A∩B)'], 'If both cannot happen together, leave the last part out.', 'addition mutually exclusive or'],
    ['Both', ['P(A∩B) = P(A) × P(B)'], 'Only when one does not change the other.', 'independent multiplication and'],
    ['Permutation', ['P = (n!)/((n − r)!)'], 'r chosen out of n, order counts.', 'arrange nPr'],
    ['Combination', ['C = (n!)/((n − r)! r!)'], 'r chosen out of n, order does not count.', 'choose select nCr'],
    ['Two sets', ['n(A∪B) = n(A) + n(B) − n(A∩B)'], '', 'venn union intersection'],
  ]],
  ['Calculus', [
    ['Differentiating a power', ['y = ax^n', '(dy)/(dx) = nax^(n−1)'], '', 'derivative differentiation gradient'],
    ['Product and quotient', ['(dy)/(dx) = u (dv)/(dx) + v (du)/(dx)', '(dy)/(dx) = (v (du)/(dx) − u (dv)/(dx))/(v^2)'], 'y = uv, then y = u ÷ v.', 'rule derivative further'],
    ['Integrating a power', ['∫ax^n dx = (ax^(n+1))/(n+1) + c'], 'n is not −1.', 'integration area'],
  ]],
];
const ROOT = /√\[(\w)\](\w)/;                       /* √[n]a: a root with its index, which mathify has no typed form for */
/* the nodes of a formula as it stands on the page */
export function nodes(t) {
  const m = ROOT.exec(t); if (!m) return mathify(t) || [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' }));
  const put = l => l.map(n => { const o = { ...n }; for (const k of Object.keys(o)) if (Array.isArray(o[k])) o[k] = put(o[k]); return o.type === 'char' && o.v === '√' ? { type: 'root', index: [{ type: 'char', v: m[1], mode: 'math' }], rad: [{ type: 'char', v: m[2], mode: 'math' }] } : o; }); return put(mathify(t.replace(ROOT, '§')).map(function f(n) { const o = { ...n }; for (const k of Object.keys(o)) if (Array.isArray(o[k])) o[k] = o[k].map(f); if (o.v === '§') o.v = '√'; return o; }));
}
export const TOPICS = L.map(t => t[0]);
export const FORMULAS = L.flatMap(([topic, l]) => l.map(([name, lines, note, words], i) => ({ id: TOPICS.indexOf(topic) + '-' + i, topic, name, lines, note, words })));
export const formula = id => FORMULAS.find(f => f.id === id) || null;
