/* One entry per construct. Navigation, backspace and validation are all generated from this table. */
export const CONSTRUCTS = {
  frac:  { slots: ['num', 'den'] },
  mixed: { slots: ['whole', 'num', 'den'] },
  root:  { slots: ['index', 'rad'] },   /* index is optional: a root without one simply has no 'index' field */
  paren: { slots: ['body'] },
};
export const SCRIPTS = ['sup', 'sub'];
/* the brackets a paren node may have (spec MATH-11): ( ), [ ], { } and | | */
export const BRACKET_PAIRS = { '(': ')', '[': ']', '{': '}', '|': '|' };
export const LEAVES = ['char', 'gap', 'space', 'tex'];
export const FORMS = { frac: ['stacked', 'slanted'] };
/* the four inks, by name (never a raw colour). Blue is the page's own ink. A node may carry one (`ink`) when it is written in
   another ink than the one it would show by itself (spec NOTE-18). */
export const INK_NAMES = ['blue', 'black', 'red', 'green'];
export const isStructure = t => !!CONSTRUCTS[t];
/* the slots a node really has, in cursor order: its own, then its scripts */
export function slotNames(node) {
  const c = CONSTRUCTS[node.type];
  const own = c ? c.slots.filter(s => node[s] !== undefined) : [];
  return own.concat(SCRIPTS.filter(s => node[s] !== undefined));
}
export const OPERATORS = new Set('+-−×÷=<>≤≥≠±,;:/*'.split(''));
export const isDigit = v => /^[0-9]$/.test(v);
export const isLetter = v => /^\p{L}$/u.test(v);
/* can this node carry a power or subscript? */
export const canScript = n => !!n && n.type !== 'space' && !(n.type === 'char' && OPERATORS.has(n.v));
/* part of a "term": what a fraction key captures as the numerator */
export function capturable(n, mixed) {
  if (n.type === 'char') {
    if (n.mode === 'text') return false;
    return mixed ? isDigit(n.v) : (isDigit(n.v) || isLetter(n.v) || n.v === '.');
  }
  if (mixed) return false;
  return ['paren', 'root', 'frac', 'mixed', 'tex', 'gap'].includes(n.type);
}
