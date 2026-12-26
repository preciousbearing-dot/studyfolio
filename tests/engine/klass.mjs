/* The check of a recorded class (tools/check_class.mjs) lets the good ones through and stops what he heard go wrong. Uses the classes that are out (classes/). */
import { readFileSync, readdirSync, mkdtempSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
