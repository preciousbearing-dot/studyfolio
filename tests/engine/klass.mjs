/* The check of a recorded class (tools/check_class.mjs) lets the good ones through and stops what he heard go wrong. Uses the classes that are out (classes/). */
import { readFileSync, readdirSync, mkdtempSync, copyFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { shown, checkOut } from '../../tools/classes.mjs';
import { showsOf } from '../../engine/boards.js';
import { checkWords, checkSound, numbers } from '../../tools/check_class.mjs';
let bad = 0; const ok = (w, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', w, v ? '' : JSON.stringify(more)); };
const dir = new URL('../../classes/', import.meta.url), read = k => JSON.parse(readFileSync(new URL(k + '.json', dir))), keys = Object.keys(read('index').classes);
for (const k of keys) { const r = checkWords(read(k).boards); ok(`${k} is as it should be`, !r.fix.length, r.fix); }
const B = () => structuredClone(read('indices/multiply').boards), after = f => { const b = B(); f(b); return checkWords(b).fix; }, step = (b, f) => { for (const x of b) for (const s of x.s) if (f(s)) return s; throw new Error('no such step'); };
ok('a step without a way of speaking is stopped', after(b => { b[1].s[1][0] = b[1].s[1][0].replace(/^\[[^\]]*\]\s*/, ''); }).length);
ok('a step longer than she can say in one breath is stopped', after(b => { b[1].s[1][0] += ' and so it goes on'.repeat(12) + '.'; }).length);
ok('a whole sentence written down is stopped', after(b => { b[1].s[1] = ['[easy] {|You add the little numbers when the bases are the same}.', ['t', 'You add the little numbers when the bases are the same']]; }).length);
ok('a number that is said otherwise than written is stopped', after(b => { const s = step(b, s => /\bseven\b/.test(s[0]) && s.some(a => Array.isArray(a) && /7/.test(a[1]))); s[0] = s[0].replace(/\bseven\b/g, 'nine'); }).length);
ok('numbers in words are read', JSON.stringify(numbers('two hundred and forty three then minus'.split(' '))).includes('243'), numbers('two hundred and forty three then minus'.split(' ')));
/* the sound: a report that found words missing, or words changed after the recording */
const src = join(new URL('.', import.meta.url).pathname, '../../classes/indices/'), box = mkdtempSync(join(tmpdir(), 'kl')); const c = read('indices/multiply'); copyFileSync(join(src, 'multiply.ogg'), join(box, 'multiply.ogg')); writeFileSync(join(box, 'multiply.take.json'), JSON.stringify(c.take));
const put = r => writeFileSync(join(box, 'multiply.report.json'), JSON.stringify(r)); ok('without a report it is not finished', (r => r.fix.length || r.none)(checkSound(box, 'multiply', c.boards)));
put({ sign: c.take.sign, ok: false, passed: false, fix: ['words are missing'] }); ok('a report of missing words stops it', checkSound(box, 'multiply', c.boards).fix.length); const other = B(); other[0].s[1][0] += ' And more.'; ok('words changed after the recording stop it', checkSound(box, 'multiply', other).fix.length);
/* the drawing of bearings (tools/voice/compass.mjs): each way and each turn is measured again from what is drawn */
{ const draw = (...a) => { const r = spawnSync('node', [new URL('../../tools/voice/compass.mjs', import.meta.url).pathname, ...a], { encoding: 'utf8' }); return { f: r.status ? null : JSON.parse(r.stdout), look: r.stderr }; }, of = ([p, q]) => (Math.atan2(q[0] - p[0], p[1] - q[1]) * 180 / Math.PI + 360) % 360, near = (a, b) => Math.abs((a - b + 540) % 360 - 180) < 1.2, wrong = [];
  for (const b of [0, 8, 35, 50, 90, 125, 140, 180, 200, 215, 270, 300, 325, 352]) { const { f, look } = draw('P', `Q:${b}:10 km`, '--back'), p = f?.parts; if (!p || look || !near(of(p.PQ.l), b) || !near(of(p.Pn.l), 0) || !near(of(p.Pe.l), 90) || !near(of(p.Qs.l), 180) || !near(of(p.Qw.l), 270) || (b && p.PQat.t !== String(b).padStart(3, '0') + '°') || ((b + 180) % 360 && p.PQbt.t !== String((b + 180) % 360).padStart(3, '0') + '°')) wrong.push([b, look]); }
  ok('a bearing and its way back are drawn right, all round, every word in a place of its own', !wrong.length, wrong);
  const two = [['050:8 km', '140:6 km'], ['040:20 km', '120:15 km'], ['060:12 km', '330:5 km'], ['000:5 km', '090:5 km'], ['125:10 km', '215:6 km'], ['300:7 km', '030:9 km']].map(([a, b]) => { const { f, look } = draw('A', 'B:' + a, 'C:' + b, '--close'), p = f?.parts; return p && near(of(p.AB.l), +a.slice(0, 3)) && near(of(p.BC.l), +b.slice(0, 3)) && !look ? '' : a + ' ' + b + ' ' + look; }).filter(Boolean);
  ok('and journeys of two legs, with the way home', !two.length, two); ok('a bearing of 400 is refused', !draw('A', 'B:400').f); }
/* the drawings of the lessons for the board (engine/drawfig.js, tools/voice/draw.mjs): every picture the topics have */
{ const { drawn, runs } = await import('../../engine/drawfig.js'), { faults } = await import('../../engine/boards.js'), { picture } = await import('../../engine/pictures.js'), top = new URL('../../topics/', import.meta.url), wrong = [], silent = []; let n = 0;
  for (const f of readdirSync(top).filter(f => /\.\d+\.json$/.test(f))) { const d = JSON.parse(readFileSync(new URL(f, top))), p = d.pack || d; for (const q of p.parts) for (const [k, x] of q.b) if (k === 'pic') { n++; const r = drawn(x), left = picture(x.type, x.data, { watch: true }).unread; if (left?.length) silent.push([f, q.id, ...left]); if (r.why) { wrong.push([f, q.id, r.why]); continue; }
    const ids = r.pieces.map(p => '#' + p.id), acts = []; for (let i = 0; i < ids.length; i += 40) acts.push(['d', ids.slice(i, i + 40).join(' ')]); const e = faults([{ t: 'A picture', s: [['[calm] Look {#|here}, and ' + acts.map(() => '{|here}').join(' and '), ['f', r.f], ...acts]] }]); if (e.length) wrong.push([f, q.id, ...e]);
    const box = Object.values(r.f.parts).flatMap(p => p.l || [p.at]); if (box.some(([a, b]) => a < -1 || a > 327 || b < -1 || b > r.f.h + 1) || new Set(ids).size !== ids.length) wrong.push([f, q.id, 'outside']); } }
  ok(`all ${n} pictures of the lessons can be drawn on the board, every piece with a name`, n > 100 && !wrong.length, wrong.slice(0, 5)); ok('and no fact in them is left out without a word', !silent.length, silent.slice(0, 5));
  const arc = runs('M10 0A10 10 0 0 1 -10 0')[0].p; ok('a round line stays round', arc.length > 12 && arc.every(p => Math.abs(Math.hypot(...p) - 10) < 0.01) && arc[9][1] > 5, arc.slice(0, 3));
  const nl = drawn({ type: 'number line', data: { from: -4, to: 5, shade: [{ from: -2, openFrom: true, to: 3 }] } }), ray = Object.values(nl.f.parts).find(p => p.thick); ok('a number line has its ray, clear of the open circle', ray && nl.pieces.some(p => p.what.startsWith('open circle')) && nl.pieces.some(p => p.what.startsWith('filled circle')));
  const lt = o => Object.values(drawn({ type: 'line', data: { x: [-1, 4], y: [-1, 5], region: [`2x + y ${o} 4`] } }).f.parts).some(p => p.dash && p.l[0][0] !== p.l[1][0]); ok('the edge of < is broken and of ≤ is not', lt('<') && !lt('≤'));
  ok('a wrong name for a fact is told', picture('number line', { from: 0, to: 4, show: [{ from: 1 }] }, { watch: true }).unread.join() === 'show'); }
/* what moves on a board while she talks: belongs to one recording, and a broken one is left out while the class stays whole */
{ const at = n => new URL(`../../${n}/`, import.meta.url).pathname, c = JSON.parse(readFileSync(at('classes') + 'indices/what.json')), one = c.show[0], w = o => showsOf({ ...c, show: [{ ...one, ...o }] }).length;
  ok('the folding sheet is in its class', showsOf(c).length === 1 && w({}) === 1); ok('one that is not in order is left out', ![{ b: 9 }, { to: 999 }, { film: 'https://x' }, { film: '' }, { len: 0 }, { h: 900 }, { say: 3 }, { from: 20 }].some(w));
  ok('made for another recording, it is refused', !!shown(at('tools/shows'), 'indices/what', c.boards, { ...c.take, end: 1 }).why); ok('a class without one has none', shown(at('tools/shows'), 'indices/divide', [], {}).show.length === 0); ok('what is out is whole', !checkOut(at('classes'), at('topics')).length); }
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
