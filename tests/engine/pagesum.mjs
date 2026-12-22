/* What the calculator reads from a page (engine/pagesum.js, spec tools.md CALC-12). Run: node tests/engine/pagesum.mjs */
import { createEditor } from '../../engine/editor.js';
import { freeCursor, locate } from '../../engine/doc.js';
import { toText } from '../../engine/clip.js';
import { readLine, readTable, work, fill, waits } from '../../engine/pagesum.js';
import { calcRow } from '../../engine/calc.js';
import { mathify } from '../../engine/mathify.js';
let n = 0, fails = 0;
const eq = (name, got, want) => { n++; if (got !== want) { fails++; console.log(`FAIL ${name}\n   got  ${got}\n   want ${want}`); } };
/* a page: each line typed; {frac 1 2}, {root ...} by small builders; ^2 raises */
function page(...rows) {
  const e = createEditor({ x: 68, y: 96 });
  rows.forEach((r, i) => { e.setCursor(freeCursor(68, 96 + 32 * i)); if (typeof r === 'function') r(e); else type(e, r); });
  return e;
}
function type(e, s, mode = 'math') {
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '^') { e.script('sup'); e.type(s[++i], 'math'); e.move('right'); }
    else if (c === '√') { e.structure('root'); }
    else if (c === '(') { e.structure('paren'); } else if (c === ')' || c === '}') e.move('right');
    else if (c === '|') { mode = mode === 'math' ? 'text' : 'math'; }      /* |words| typed with the letters keys */
    else e.type(c, mode);
  }
}
const id = (e, i) => e.ed.doc.order[i];
const read = (e, i, o) => readLine(e.ed.doc, id(e, i), o);
const say = (r, k = 0, off, o) => { if (r.why) return 'why: ' + r.why; const w = work(r, k, off, o); return w.res.error ? 'err: ' + w.res.error : `${toText(w.sub || w.sum)} = ${w.res.exact ? toText(w.res.exact) : '?'} ~ ${toText(w.res.approx)}`; };
const vals = r => (r.vals || []).map(v => `${v.name}=${toText(v.nodes)}@${v.line}`).join(' ');

/* the spec's own example */
let e = page('a=5', 'b=7', 'c=√a^2+b^2}');
eq('Pythagoras', say(read(e, 2)), '√(5²+7²) = √74 ~ 8.602'); eq('... which lines', vals(read(e, 2)), 'a=5@1 b=7@2'); eq('... from', read(e, 2).from, 'From line 3 of your page');
eq('... shown whole', toText(read(e, 2).shown), 'c=√(a²+b²)');
eq('... a taken out', say(read(e, 2), 0, new Set(['a'])), 'err: a has no value now. Tap it to put it back.');
/* values in every dress */
e = page('|A right-angled triangle has| a=5|cm|', '|and| b=7 |cm. Find| c.', 'c=√a^2+b^2}='); eq('values among words, with units', say(read(e, 2)), '√(5²+7²) = √74 ~ 8.602');
e = page('a=5, b=7, c=√a^2+b^2}'); eq('all on one line', say(read(e, 0)), '√(5²+7²) = √74 ~ 8.602');
e = page('x=-3', 'y=x^2+2x+1'); eq('a negative value is bracketed', say(read(e, 1)), '(-3)²+2(-3)+1 = 4 ~ 4');
e = page('l=8', 'w=5', 'h=3', '|V=lwh|'); eq('letters side by side, typed as words', say(read(e, 3)), '8(5)(3) = 120 ~ 120');
e = page('|V=lwh|'); eq('... no values: said plainly, nothing guessed', say(read(e, 0)).startsWith('why:'), true);
e = page('d=14', 'r=d÷2', '|A=πr|^2'); eq('a value worked out from another', say(read(e, 2)), 'π(7)² = 49π ~ 153.938');
e = page('B=60°', 'cos B'); eq('an angle', say(read(e, 1)), 'cos (60°) = 1/2 ~ 0.5');
e = page('a=5', 'a+1', 'a=9', 'a+1'); eq('the nearest value above', say(read(e, 1)) + ' | ' + say(read(e, 3)), '5+1 = 6 ~ 6 | 9+1 = 10 ~ 10');
e = page('a+1', 'a=9'); eq('... else the first below', say(read(e, 0)), '9+1 = 10 ~ 10');
e = page('a=12', '|a|^2'); eq('a power of a two-figure value', say(read(e, 1)), '12² = 144 ~ 144');
/* which side of the = */
e = page('3+4=7'); eq('checks a finished sum', say(read(e, 0)), '3+4 = 7 ~ 7');
e = page('|Total = |3×450+2×150'); eq('after a word and an =', say(read(e, 0)), '3×450+2×150 = 1650 ~ 1650');
e = page('|Total = |3×450+2×150='); eq('... with an = waiting', say(read(e, 0)), '3×450+2×150 = 1650 ~ 1650');
e = page('=1350+300'); eq('a line that starts with =', say(read(e, 0)), '1350+300 = 1650 ~ 1650');
e = page('15% |of| 200'); eq('per cent of', say(read(e, 0)), '15% × 200 = 30 ~ 30');
e = page('₦12,500×3'); eq('money', say(read(e, 0)), '12,500×3 = 37500 ~ 37500');
/* never a part of a sum */
for (const s of ['5 |apples| + 3 |oranges|', '5 |cm| + 7 |km|', '|x is| + 7', '12 |boys| × 3']) eq('refused whole: ' + s, say(read(page(s), 0)).startsWith('why:'), true);
eq('one unit is fine', say(read(page('5|cm|+7|cm|'), 0)), '5+7 = 12 ~ 12');
eq('words only', say(read(page('|Find the total cost.|'), 0)), 'why: There is no sum to work out on this line.');
eq('... ending in cost, which is not cos t', say(read(page('|How much does it cost|'), 0)), 'why: There is no sum to work out on this line.');
eq('a number only', say(read(page('x=7'), 0)), 'why: There is no sum to work out on this line.');
eq('an equation is not solved', say(read(page('2x+3=11'), 0)), 'why: x has no value on your page yet.');
eq('unfinished', say(read(page('3+4×'), 0)).startsWith('why:'), true);
eq('its own name is not used', say(read(page('x=x+1'), 0)), 'why: x has no value on your page yet.');
eq('division by zero keeps its sentence', say(read(page('a=0', '3÷a'), 1)), 'why: You cannot divide by 0.');
eq('radians', say(read(page('sin 1'), 0, { deg: false }), 0, undefined, { deg: false }), 'sin 1 = ? ~ 0.841');
/* wrapped onto a second line: read as one */
{ const d = page('1+2+3+4').ed.doc, b = d.blocks[d.order[0]], c = { id: 'bz', x: b.x, y: b.y + 32, cont: true, row: b.row.slice(4).map(x => ({ ...x })) }; const w = { ...d, order: [b.id, 'bz'], blocks: { [b.id]: { ...b, row: b.row.slice(0, 4) }, bz: c } };
  eq('a wrapped line, from either part', say(readLine(w, b.id)) + '|' + say(readLine(w, 'bz')), '1+2+3+4 = 10 ~ 10|1+2+3+4 = 10 ~ 10'); }
/* tables */
const table = (kind, opts, cells) => { const x = createEditor({ x: 68, y: 96 }); x.structure(kind, opts); cells.split(' ').forEach((v, i) => { if (i) x.tableNext(); if (v !== '_') type(x, v); }); return x; };
const rt = x => readTable(x.ed.doc, x.ed.cursor);
let t = rt(table('ladder', { cols: 4 }, '12 18 30')); eq('ladder', t.options.map((o, i) => o.name + ': ' + say(t, i)).join('; '), 'LCM of 12, 18 and 30: 2²×3²×5 = 180 ~ 180; HCF of 12, 18 and 30: 2×3 = 6 ~ 6');
t = rt(table('ladder', { cols: 3 }, '7 9')); eq('... with no common factor', say(t, 1), '1 = 1 ~ 1');
eq('... empty', rt(table('ladder', { cols: 3 }, '_')).why, 'Write the numbers along the top of the ladder first.');
t = rt(table('grid', { rows: 2, cols: 4 }, '|Mark| 3 4 _')); eq('table: the row of an empty box', t.options.map((o, i) => o.short + ': ' + say(t, i)).join('; '), 'Row total: 3+4 = 7 ~ 7; Row mean: (3+4)/2 = 7/2 ~ 3.5');
t = rt(table('grid', { rows: 3, cols: 2 }, 'x 2 y -5 z _')); eq('table: a column', t.options.map((o, i) => o.short + ': ' + say(t, i)).join('; '), 'Column total: 2+(-5) = −3 ~ −3; Column mean: (2+(-5))/2 = −3/2 ~ −1.5');
t = rt(table('longdiv', {}, '56 1288')); eq('long division', say(t), '1288÷56 = 23 ~ 23');
eq('not in a table', rt(page('3')), null);
/* the values written in give what the letters gave, in every slot */
{ let bad = 0; const forms = ['ab', '2a', 'a2', 'a^2b', 'a(b+c)', '√ab}', 'sin a', '3+ab÷c', '(a)(b)', 'ca-b', 'a÷b', 'a!b', 'πa^2'], V = ['5', '12', '-3', '0.5', '7'];
  for (const f of forms) for (const x of V) for (const y of V) for (const z of ['2', '-4']) {
    const d = page('a=' + x, 'b=' + y, 'c=' + z, f), r = read(d, 3); if (r.why) continue;
    const w = work(r), again = calcRow(w.sub || w.sum); if (!w.res.error && (again.error || Math.abs(again.value.n - w.res.value.n) > 1e-9 * Math.max(1, Math.abs(w.res.value.n)))) { bad++; if (bad < 4) console.log('  differs', f, x, y, z, toText(w.sub), again.error || again.value.n, w.res.value.n); }
  }
  eq('the values written in give the same answer', bad, 0); }
eq('waits for an answer', [waits(page('3+4=').ed.doc.blocks.b1?.row || Object.values(page('3+4=').ed.doc.blocks)[0].row), waits([]), waits(Object.values(page('=').ed.doc.blocks)[0].row)].join(), 'true,false,true');
void mathify; void locate; void fill;
console.log(fails ? `FAILED ${fails} of ${n}` : `ALL PASSED ${n}`); process.exit(fails ? 1 : 0);
