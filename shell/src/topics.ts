/* The usual SS1 to SS3 topics of Mathematics, term by term. */
export type Term = [string, string[]];
export const TOPICS: Record<string, Term[]> = {
  SS1: [
    ['First term', ['Number bases', 'Modular arithmetic', 'Indices', 'Logarithms', 'Sets', 'Simple equations and variation']],
    ['Second term', ['Quadratic equations', 'Logical reasoning', 'Construction', 'Proofs of simple theorems']],
    ['Third term', ['Trigonometric ratios', 'Mensuration: lengths and areas', 'Statistics: presenting data', 'Probability']],
  ],
  SS2: [
    ['First term', ['Approximation and errors', 'Sequences and series', 'Quadratic equations', 'Simultaneous equations']],
    ['Second term', ['Linear inequalities', 'Logic', 'Circle geometry', 'Bearings and distances']],
    ['Third term', ['Sine and cosine rules', 'Mean, median and mode', 'Measures of spread', 'Probability']],
  ],
  SS3: [
    ['First term', ['Surds', 'Matrices and determinants', 'Coordinate geometry of a straight line']],
    ['Second term', ['Differentiation', 'Integration', 'Longitude and latitude', 'Surface areas and volumes']],
    ['Third term', ['WAEC revision: algebra', 'WAEC revision: geometry and trigonometry', 'WAEC revision: statistics']],
  ],
};
