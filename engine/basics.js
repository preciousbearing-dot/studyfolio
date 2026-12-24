/* The basics a lesson leans on (School's section "The basics"; engine/boardbasic.js says them, engine/lessonbasic.js is their reading). This small list is in
   the app from the start: a lesson may only name what stands here, so a lesson made by a model cannot invent a topic. A revision is named
   'basic.<part>.<which>', which counts from 1: 'basic.signs.3' is why minus times minus is plus. */
export const BASICS = {
  signs: ['Plus and minus signs', ['Owing and having', 'Minus times plus', 'Minus times minus']],
  order: ['BODMAS', ['Which one comes first?', 'The bracket matters']],
  brackets: ['Opening brackets', ['Open a bracket', 'Two brackets', 'A bracket, squared']],
  factors: ['Factors', ['What is common?', 'When a bracket is common', 'Bring out a minus']],
  move: ['Crossing over', ['Cross over, change the sign', 'Times becomes divide']],
  frac: ['Fractions', ['Multiply fractions', 'Same bottom first', 'Clear the fractions']],
  roots: ['Squares and square roots', ['Why plus or minus?', 'Break a root']],
};
/* 'basic.signs.3' → { part, n: its board from 0, t: its title, of: the part's title }, or null */
export function revision(id) {
  const m = /^basic\.([a-z]+)\.([1-9])$/.exec(String(id)); if (!m || !Object.hasOwn(BASICS, m[1])) return null;
  const [of, l] = BASICS[m[1]], n = +m[2] - 1; return l[n] ? { part: m[1], n, t: l[n], of } : null;
}
