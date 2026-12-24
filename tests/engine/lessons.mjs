/* The lessons of School and their practice. Every worked line is followed by the app's marker; every answer is found here a second way, by plain
   numbers, not by the app's own maths. node tests/engine/lessons.mjs [part ...] */
import { LESSON } from '../../engine/lessonquad.js';
import { practice, PARTS, poly, surd } from '../../engine/quadgen.js';
import { LESSON as BASIC } from '../../engine/lessonbasic.js';
import { practice as basics, PARTS as BPARTS } from '../../engine/basicgen.js';
import { BASICS } from '../../engine/basics.js';
import { lessonFor, pieces, plain, bestOf, keyOf, partName } from '../../engine/lessons.js';
import { check as follow } from '../../engine/working.js';
import { mark } from '../../engine/marking.js';
import { mathify } from '../../engine/mathify.js';
import { split } from '../../engine/exercise.js';
import { check, eq as same, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b));
const only = process.argv.slice(2), on = p => !only.length || only.includes(p);
const R = t => mathify(t) || [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' }));
const page = ls => { const d = { nextId: 9999, order: [], blocks: {} }; ls.forEach((t, i) => { const id = 'b' + (i + 1); d.order.push(id); d.blocks[id] = { id, type: 'note', x: 80, y: 100 + i * 32, row: R(t).map((n, k) => ({ ...n, id: `n${i}_${k}` })) }; }); return [d]; };
/* typed maths as a plain function of its letters */
const js = t => { let s = t.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/\s+/g, ''); s = s.replace(/√(\d+(?:\.\d+)?)/g, 'Q($1)').replace(/√\(/g, 'Q('); s = s.replace(/(\d|[a-zαβ)])(?=[a-zαβ(Q])/g, '$1*').replace(/Q\*\(/g, 'Q(').replace(/\)(?=\d)/g, ')*'); return s.replace(/\^/g, '**').replace(/(^|[(=*/+-])-(\w+)\*\*/g, '$1-1*$2**'); };
const fn = (t, v = 'x') => new Function(v, 'Q', 'return ' + js(t)), at = (t, x, v) => fn(t, v)(x, Math.sqrt), near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const roots = (t, v = 'x') => { const [l, r] = t.split('='), f = x => at(l, x, v) - at(r, x, v), c = f(0), a = (f(1) + f(-1)) / 2 - c, b = f(1) - a - c, D = b * b - 4 * a * c; return a ? (D < -1e-9 ? [] : [(-b - Math.sqrt(Math.max(0, D))) / (2 * a), (-b + Math.sqrt(Math.max(0, D))) / (2 * a)]) : [-c / b]; };
const rat = x => { for (let d = 1; d < 200; d++) if (near(x * d, Math.round(x * d), 1e-7)) return d === 1 ? `${Math.round(x)}` : `${Math.round(x * d)}/${d}`; return null; };

/* the form of a lesson, and every worked line of it */
function form({ parts: P, id: L }, least) {
  const seen = new Set(), bad = []; const all = P.flatMap(p => p.b.flatMap(b => (b[0] === 'p' ? [b[1]] : b[0] === 'list' ? b[1] : b[0] === 'slip' ? b.slice(1) : b[0] === 'ex' ? [b[1], b[3], ...b[2].map(l => l[1])] : b[0] === 'ask' ? [b[1], ...b[2].flatMap(c => [c[0], c[2]])] : b[0] === 'graph' ? [b[1].say] : [])));
  for (const t of all) { if ((t.match(/\$/g) || []).length % 2 || (t.match(/\*\*/g) || []).length % 2) bad.push(t); if (/[—–]|\s-\d/.test(t.replace(/\$[^$]*\$/g, ''))) bad.push('dash: ' + t); if (/\d\^|x\^|\\/.test(t.replace(/\$[^$]*\$/g, ''))) bad.push('maths outside: ' + t); if (pieces(t).some(p => /[$*]/.test(p.t))) bad.push('marks left: ' + t); } eq(L + ': its words are well made', bad, []);
  for (const p of P) { if (seen.has(p.id) || !/^[a-z]+$/.test(p.id) || !p.goal || !p.cls.length) bad.push(p.id); seen.add(p.id); const asks = p.b.filter(b => b[0] === 'ask'); if (!asks.length || asks.some(a => a[2].filter(c => c[1]).length !== 1 || a[2].some(c => !c[2]))) bad.push(p.id + ' ask'); if (p.id !== 'what' && p.id !== 'disc' && !p.b.some(b => b[0] === 'slip')) bad.push(p.id + ' slip'); } eq(L + ': every part has a goal and one right choice in each check', bad, []);
  let lines = 0; for (const p of P) for (const b of p.b) if (b[0] === 'ex') { const v = follow(b[2].map(l => R(l[0]))).map(x => x.is); lines += v.length - 1; v.forEach((s, i) => { if (['wrong', 'lost', 'extra'].includes(s)) bad.push(`${p.id}: ${b[2][i][0]} ${s}`); }); const ok = v.filter(s => s === 'ok').length; if (ok < (v.length - 1) * 0.6 && !/α/.test(b[1])) bad.push(`${p.id}: ${b[1]} ${v.join(' ')}`); } eq(L + ': no worked line is wrong, and nearly all are proved', bad, []); check(L + ': worked lines', lines >= least, lines);
}
if (on('text')) {
  const P = LESSON.parts, seen = new Set(), bad = []; eq('the parts and their practice are the same list', P.map(p => p.id), PARTS); eq('the list names every part', Object.keys(lessonFor('quadratic Equations').names), PARTS); eq('a set says which part it is for', [partName('quad-zero'), partName('quad-x'), partName('x'), partName(undefined), partName('quad-toString')], ['When a product is zero', '', '', '', '']); check('no lesson for another topic', lessonFor('Sets') === null);
  form(LESSON, 40); form(BASIC, 12); eq('the basics and their practice are the same list', [BASIC.parts.map(p => p.id), Object.keys(BASICS), BASIC.parts.map(p => p.t)], [BPARTS, BPARTS, Object.values(BASICS).map(b => b[0])]); eq('the topic knows what it leans on', lessonFor('Quadratic equations').needs.filter(k => !BASICS[k]), []);
  /* the same roots by numbers, from the question itself */
  const last = (p, k) => { const e = P.find(x => x.id === p).b.filter(b => b[0] === 'ex')[k]; return [e[2][0][0], e[2][e[2].length - 1][0].split(' or ').map(s => at(s.split('=')[1].replace('±', '+'), 0))]; };
  for (const [p, n] of [['zero', 3], ['factor', 3], ['special', 3], ['split', 3], ['words', 3]]) for (let k = 0; k < n; k++) { let [q, a] = last(p, k); if (q.startsWith('120')) q = '120(x+10)-120x=x(x+10)'; const w = roots(q); if (!a.every((v, i) => near(v, w[i], 0.006)) && !a.every((v, i) => near(v, w[1 - i], 0.006))) bad.push([p, k, a, w]); } eq('the worked answers fit their questions', bad, []);
  const T = P.find(p => p.id === 'graph').b.find(b => b[0] === 'table'), x = T[1].slice(1).map(Number); eq('the table is right', T[2].map(r => r.slice(1).map(Number)), [x.map(v => v * v), x.map(v => -2 * v + 0), x.map(() => -3), x.map(v => v * v - 2 * v - 3)]);
  check('formula answers by numbers', near(roots('3x^2+4x-2=0')[1], 0.39, 0.005) && near(roots('3x^2+4x-2=0')[0], -1.72, 0.005) && near(roots('2x^2-8x+3=0')[1], 3.58, 0.005) && near(roots('2x^2-8x+3=0')[0], 0.42, 0.005)); const r = roots('2x^2-3x-4=0'); check('α² + β² by numbers', near(r[0] ** 2 + r[1] ** 2, 25 / 4)); const l2 = roots('x^2-2x-5=0'); check('the line y = 2', near(l2[0], -1.45, 0.005) && near(l2[1], 3.45, 0.005));
  eq('words and maths apart', pieces('Try $x^2 - 5$, **now**'), [{ t: 'Try ' }, { t: 'x', m: true, i: true }, { t: '2', m: true, sup: true, i: false }, { t: '\u00a0−\u00a05', m: true }, { t: ', ' }, { t: 'now', b: true }]); eq('said aloud', plain('$x^2 - 5$'), 'x squared − 5');
  const bk = { sets: { s1: { key: 'quad-zero', sub: 1 }, s2: { key: 'quad-zero', sub: 1 }, s3: { key: 'quad-zero' } } }; eq('the best score', bestOf([bk], keyOf('quad', 'zero'), (b, s) => ({ s1: { score: 2, all: 6 }, s2: { score: 5, all: 6 } })[s]), { n: 5, of: 6 });
}

if (on('text')) { const Q = { t: 'Find the width in cm.', a: '5' }, m = (...l) => mark(Q, page(l)).is; eq('an answer in words', [m('The width is 5 cm.'), m('The width is 6 cm.'), m('x = 5', 'The length is 8 cm.'), m('x = 5', 'It takes 1 hour less'), m('x = 6', 'The width is 6 cm.'), m('x = 5 or x = -8', 'width = 5 cm')], ['r', 'w', 'u', 'u', 'w', 'r']);
  eq('an equation asked for', ['x^2 - 5x + 6 = 0', '(x-2)(x-3) = 0', 'x^2 - 5x = -6', '2x^2 - 10x + 12 = 0', 'x^2 + 5x + 6 = 0', 'x = 2 or x = 3'].map(l => mark({ lead: 'Write it in the form ax^2 + bx + c = 0', t: 'x(x - 5) = -6', a: 'x^2 - 5x + 6 = 0' }, page([l])).is), ['r', 'u', 'u', 'r', 'w', 'u']); }
if (on('gen')) {
  eq('poly', [poly(1, -5, 6), poly(-1, 1, -1), poly(2, 0, -8), poly(1, 3, 0)], ['x^2 - 5x + 6', '-x^2 + x - 1', '2x^2 - 8', 'x^2 + 3x']); eq('surd', [surd(8), surd(30), surd(72)], [[2, 2], [1, 30], [6, 2]]);
  const bad = [], say = (...a) => bad.length < 12 && bad.push(a.join(' | ')), kinds = {}, N = 120;
  for (const part of PARTS) for (let seed = 1; seed <= N; seed++) {
    const qs = practice(part, rng(seed * 7 + part.length)); if (qs.length !== 6 || new Set(qs.map(q => q.t)).size !== 6) say(part, seed, qs.length + ' questions');
    for (const q of qs) {
      const full = (q.lead ? q.lead + ' ' : '') + q.t, is = l => mark(q, page(l)).is, tally = v => (kinds[part + ' ' + v] = (kinds[part + ' ' + v] || 0) + 1); let m, right = null, wrong = null; if (/\+ -|--|\b[01]x|undefined|NaN/.test(full + ' ' + (q.a || ''))) say('ugly', full, q.a);
      /* what the answer is, from the words alone */
      if (/^Solve/.test(q.lead || '') && !/together/.test(q.lead)) { const w = roots(q.t), two = Math.abs(w[0] - (w[1] ?? w[0])) > 1e-9; if (!w.length) say('no roots', full); if (/decimal/.test(q.lead)) { right = 'x = ' + w.map(v => v.toFixed(2)).join(' or x = '); wrong = 'x = ' + w.map(v => (-v).toFixed(2)).join(' or x = '); if (near(w[0], -w[1], 0.02)) wrong = null; } else if (/Leave/.test(q.lead)) { const k = [1, -1].map(s => at(q.a.split('=')[1].replace('±', s > 0 ? '+' : '-'), 0)).sort((a, b) => a - b); if (!near(k[0], w[0]) || !near(k[1], w[1])) say('key', full, q.a, w); right = q.a; wrong = q.a.replace('±', '+1±'); } else { const s = w.map(rat); if (s.some(v => v === null)) say('not neat', full); right = 'x = ' + (two ? s.join(' or x = ') : s[0]); wrong = 'x = ' + (two ? [s[0], rat(w[1] + 1)].join(' or x = ') : rat(w[0] + 1)); } }
      else if (/^Write it in/.test(q.lead || '')) { const a = roots(q.t), b = roots(q.a); const [l, r] = q.t.split('='), [kl] = q.a.split('='); if (![0, 1, 2, 5].every(x => near(at(l, x) - at(r, x), at(kl, x)))) say('key', full, q.a); right = q.a; wrong = q.a.replace(/(\d+) = 0$/, (_, n) => `${+n + 1} = 0`); if (is([q.t]) === 'r') say('the question itself was passed', full); }
      else if (/^Form/.test(q.lead || '')) { const w = q.t.split(' and ').map(s => at(s, 0)); if (!w.every(v => near(at(q.a.split('=')[0], v), 0))) say('key', full, q.a); right = q.a; wrong = poly(...(f => [(f(1) + f(-1)) / 2 - f(0), -(f(1) - f(-1)) / 2, f(0)])(fn(q.a.split('=')[0]))) + ' = 0'; if (is([`(${'x'}-1)(x-2) = 0`]) === 'r' && !/^1 and 2|^2 and 1/.test(q.t)) say('another equation was passed', full); }
      else if (/together/.test(q.lead || '')) { const es = q.t.split(' and '), prs = q.a.split(' or ').map(s => s.match(/-?\d+/g).map(Number)); for (const [x, y] of prs) for (const e of es) { const [l, r] = e.split('='); const F = s => new Function('x', 'y', 'return ' + js(s))(x, y); if (!near(F(l), F(r))) say('key', full, q.a); } if (prs[0].join() === prs[1].join()) say('one answer only', full); right = q.a; wrong = q.a.replace(/y = (-?\d+)$/, (_, n) => `y = ${+n + 1}`); }
      else {
        const t = q.t, P = (re) => (re.exec(t) || [])[1]; let v;
        if ((m = /^One root of (.*) = 0 is (-?\d+)/.exec(t))) { const x = +m[2], c = at(m[1].replace('kx', '0x'), x); v = `k = ${rat(-c / x)}`; } else if ((m = /^(-?\d+) is a root of (.*) \+ c = 0/.exec(t))) v = `c = ${rat(-at(m[2], +m[1]))}`; else if ((m = /added to (.*) to make/.exec(t))) { const b = at(m[1], 1) - 1; v = `${b * b / 4}`; }
        else if ((m = /^Find the discriminant of (.*) = 0/.exec(t)) || (m = /^What are the roots of (.*) = 0 like/.exec(t)) || (m = /^Find the (sum|product) of the roots of (.*) = 0/.exec(t)) || (m = /are the roots of (.*) = 0\. Find α/.exec(t))) { const e = m[m.length - 1], c = at(e, 0), a = (at(e, 1) + at(e, -1)) / 2 - c, b = at(e, 1) - a - c, D = b * b - 4 * a * c; v = /discr/.test(t) ? `${D}` : /like/.test(t) ? (D > 0 ? 'A' : D === 0 ? 'B' : 'C') : /sum/.test(t) ? rat(-b / a) : /product/.test(t) ? rat(c / a) : rat((b * b - 2 * a * c) / (a * a)); if (/sum|product|α/.test(t) && D <= 0) say('no real roots', t); }
        else if ((m = /kx \+ (\d+) = 0 has equal/.exec(t))) { const n = 2 * Math.sqrt(+m[1]); v = `k = ${n} or k = ${-n}`; } else if ((m = /x\^2 - (\d+)x \+ k = 0 has/.exec(t))) v = `k = ${m[1] * m[1] / 4}`; else if ((m = /Use it to solve (.*=.*)\.$/.exec(t))) { v = 'x = ' + roots(m[1]).map(rat).join(' or x = '); const [a, b] = /from (-?\d+) to (-?\d+)/.exec(t).slice(1).map(Number); if (roots(m[1]).some(r => r <= a || r >= b)) say('off the graph', t); }
        else if ((m = /value of y = (.*)\.$/.exec(t))) { const f = fn(m[1]), a = (f(1) + f(-1)) / 2 - f(0), b = (f(1) - f(-1)) / 2, x = -b / 2 / a; v = `${rat(f(x))}`; if ((a > 0) !== /least/.test(t)) say('least or greatest', t); } else if ((m = /symmetry of y = (.*)\.$/.exec(t))) { const f = fn(m[1]), a = (f(1) + f(-1)) / 2 - f(0), b = (f(1) - f(-1)) / 2; v = `x = ${rat(-b / 2 / a)}`; }
        else { let n = null; const g = (t.match(/\d+/g) || []).map(Number); for (let i = 1; i < 400 && n === null; i++) if (/rectangle/.test(t) ? i * (i + g[0]) === g[1] : /consecutive/.test(t) ? i * (i + 1) === g[0] : /square\. The/.test(t) ? i * i + i === g[0] : /Bola/.test(t) ? i * (i + g[0]) === g[1] : /hypot/.test(t) ? i * i + (i + g[1]) ** 2 === g[0] ** 2 : /bus/.test(t) ? near(g[0] / i - g[0] / (i + g[1]), g[2]) : /league/.test(t) ? i * (i - 1) / 2 === g[0] : false) n = i; v = `${n}`; if (is([`x = ${v} or x = -99`, `The answer is ${v} cm.`]) !== 'r') say('an answer in words', t); if (is([`The answer is ${n + 1}.`]) !== 'w') say('a wrong answer in words', t); }
        if (v !== q.a) { const same = v && v.split(' or ').sort().join() === (q.a || '').split(' or ').sort().join(); if (!same) say('key', t, q.a, v); } right = v; wrong = /^[ABC]$/.test(v) ? 'ABC'.replace(v, '')[0] : v.replace(/(\d+)(?!.*\d)/, n => +n + 1);
      }
      const s = split(`1. ${full}`); if (s.qs.length !== 1) say('the app takes it apart', full); const a = is([right]); tally(a); if (a === 'w') say('right called wrong', full, right); if (wrong) { const w = is([wrong]); if (w === 'r') say('wrong called right', full, wrong); tally('w:' + w); }
    }
  }
  eq('every question is sound', bad, []); console.log(JSON.stringify(kinds));
  check('nearly every right answer is marked by the app', PARTS.every(p => (kinds[p + ' r'] || 0) >= 0.95 * N * 6), JSON.stringify(kinds));
}
/* the basics: the answer is found from the question alone, by plain numbers, and the app must pass it and stop a wrong one */
if (on('basics')) {
  const bad = [], say = (...a) => bad.length < 12 && bad.push(a.join(' | ')), tally = {}, N = 150;
  for (const part of BPARTS) for (let seed = 1; seed <= N; seed++) {
    const qs = basics(part, rng(seed * 11 + part.length)); if (qs.length !== 6 || new Set(qs.map(q => q.t)).size !== 6) say(part, seed, qs.length + ' questions');
    for (const q of qs) {
      if (/\+ -|--|\b[01]x|undefined|NaN/.test(q.t + ' ' + q.a)) say('ugly', q.t, q.a); let wrong;
      if (/^Solve/.test(q.lead)) { const w = /\^2/.test(q.t) ? roots(q.t) : roots(q.t).slice(-1), k = q.a.split(' or ').flatMap(s => (s.includes('±') ? ['-', '+'] : ['']).map(g => at(s.split('=')[1].replace('±', g), 0))).sort((a, b) => a - b); if (k.length !== w.length || k.some((v, i) => !near(v, w[i], 1e-6))) say('key', q.t, q.a, w); wrong = q.a.replace(/(\d+)(?!.*\d)/, n => +n + 1); }
      else { for (const x of [0, 1, 2.5, -3]) if (!near(at(q.t.replace(/\d+\/\d+/g, '($&)'), x), at(q.a, x), 1e-6)) say('key', q.t, q.a, x); wrong = q.a.replace(/(\d+)(?!.*\d)/, n => +n + 1); if (/^Fact/.test(q.lead) && !/^-?\d*x?\(.*\)$/.test(q.a)) say('not a product', q.a); }
      const s = split(`1. ${q.lead} ${q.t}`); if (s.qs.length !== 1) say('the app takes it apart', q.t); const r = mark(q, page([q.a])).is, w = mark(q, page([wrong])).is; tally[part + ' ' + r] = (tally[part + ' ' + r] || 0) + 1; if (r === 'w') say('right called wrong', q.t, q.a); if (w === 'r') say('wrong called right', q.t, wrong); if (w !== 'w') tally[part + ' missed ' + w] = (tally[part + ' missed ' + w] || 0) + 1;
    }
  }
  eq('every question on the basics is sound', bad, []); console.log(JSON.stringify(tally)); check('and marked by the app', BPARTS.every(p => (tally[p + ' r'] || 0) >= 0.95 * N * 6), JSON.stringify(tally));
}
finish();
