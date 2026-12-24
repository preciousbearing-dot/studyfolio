/* A whole small pack for the tests: the model (docs/topics/kit/model) with only the one kind that has its questions, under another name.
   node tests/engine/smallpack.mjs <folder> writes what the app's screens are tried with: <folder>/1, a first printing, and <folder>/2, where a newer
   one stands beside it (a part changed, an answer put right, a question gone) and a second topic that is not on the phone. */
import { load } from '../../tools/check_topic.mjs';
import { giveOut } from '../../tools/topics.mjs';
import { cpSync, rmSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const M = load(new URL('../../docs/topics/kit/model', import.meta.url).pathname); export const model = () => structuredClone(M);
export const small = (id, topic) => { const t = model(); t.plan.map = [t.plan.map.find(k => k.id === 'monic'), ...['a', 'b'].map(x => ({ id: 'monic' + x, kind: 'the same again', part: 'factor', promise: 'p2', hard: 'x' }))]; t.plan.promises = t.plan.promises.filter(p => p.id === 'p2'); t.questions = ['', 'a', 'b'].flatMap(x => t.questions.filter(q => !q.new).map(q => ({ ...q, id: q.id + x, kind: 'monic' + x, t: x ? q.t + ' '.repeat(x === 'a' ? 1 : 2) : q.t }))).concat([1, 2, 3, 4, 5].map(i => ({ ...t.questions.find(q => q.new), id: 'new-' + i, t: `${i}. ` + t.questions.find(q => q.new).t }))); t.plan.test = ['monic-7', 'monic-7a', 'monic-7b']; if (id) Object.assign(t.plan, { id, topic }); return t; };
/* a second printing: part "factor" says more, the first part is called something else, one question is replaced */
export const second = t => { t = structuredClone(t); t.parts.find(p => p.id === 'factor').b.splice(1, 0, ['p', 'This line is new in the second printing.']); const z = t.parts.find(p => p.id === 'zero'); z.id = 'nought'; z.was = ['zero']; t.plan.parts.find(p => p.id === 'zero').id = 'nought'; const q = t.questions.find(x => x.id === 'monic-1'); Object.assign(q, { id: 'monic-1x', was: ['monic-1'], t: 'x^2 + 7x + 12 = 0', a: 'x = -3 or x = -4', steps: [['x^2+7x+12=0', ''], ['(x+3)(x+4)=0', 'Product 12, sum 7: they are 3 and 4.'], ['x=-3 or x=-4', 'One of the brackets must be 0.']] }); return t; };
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const out = process.argv[2], must = r => { if (r.errors) throw new Error(r.errors.join('\n')); }; rmSync(out, { recursive: true, force: true }); const a = small('indices', 'Indices and standard form');
  must(giveOut(a, out + '/1')); cpSync(out + '/1', out + '/2', { recursive: true }); must(giveOut(second(a), out + '/2', 'Solving by factors says more, and one answer was put right.')); must(giveOut(small('binary-operations', 'Binary operations'), out + '/2'));
}
