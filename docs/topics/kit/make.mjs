/* node docs/topics/kit/make.mjs : the model from the app's own lesson, and the one file for a chat that cannot open the repository */
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { LESSON } from '../../../engine/lessonquad.js';
const D = new URL('./', import.meta.url), rd = f => readFileSync(new URL(f, D), 'utf8'), row = v => JSON.stringify(v);
mkdirSync(new URL('model/parts/', D), { recursive: true });
const text = p => `{ "id": ${row(p.id)}, "t": ${row(p.t)}, "goal": ${row(p.goal)}, "b": [\n${p.b.map(b => '  ' + row(b)).join(',\n')}\n] }\n`;
for (const p of LESSON.parts) writeFileSync(new URL(`model/parts/${p.id}.json`, D), text(p));
const code = (t, s) => `### ${t}\n\n\`\`\`json\n${s.trim()}\n\`\`\`\n`, part = id => code(`model/parts/${id}.json`, text(LESSON.parts.find(p => p.id === id)));
const std = readFileSync(new URL('../../spec/topic-standard.md', D), 'utf8').replace(/<!--.*?-->\n*/g, '');
writeFileSync(new URL('StudyFolio-Indices-for-ChatGPT.md', D), [rd('task-indices.md'), '---\n', rd('WRITER.md').replace('Read `STANDARD.md` first: it says what good is. Then `FORM.md`: it says how a pack is written down. Then the model, Quadratic equations.', 'All you need stands below: the standard says what good is, the form says how a pack is written down, and the model shows both.'), '---\n', std, '---\n', rd('FORM.md'), '---\n', '# The model: Quadratic equations\n\nThe whole plan, three of its fifteen parts, and the questions of one kind.\n', code('model/plan.json', rd('model/plan.json')), part('what'), part('factor'), part('disc'), code('model/questions/monic.json', rd('model/questions/monic.json'))].join('\n'));
