/* The parts of the lessons that are in the app, by lesson: [id, name, minutes of its class], in their order. Home reads this for today's steps, so that the
   lessons themselves and their recordings are only loaded when one is opened. tests/engine/lessons.mjs holds it against them. */
export const PARTS = {
  quad: [['what', 'What a quadratic equation is', 4], ['zero', 'When a product is zero', 3], ['factor', 'Solving by factors', 3], ['special', 'Two quick kinds', 3], ['split', 'When x² has a number in front', 3], ['square', 'Completing the square', 4], ['formula', 'The quadratic formula', 4], ['disc', 'How many roots?', 2], ['under', 'Equations with fractions', 5], ['roots', 'From the roots to the equation', 2], ['graph', 'The graph of a quadratic', 2], ['read', 'Reading more from the graph', 5], ['words', 'Problems in words', 3], ['both', 'One straight line, one curve', 2], ['all', 'The whole topic, and a test', 3]],
  basic: [['signs', 'Plus and minus signs', 2], ['order', 'BODMAS', 1], ['brackets', 'Opening brackets', 2], ['factors', 'Factors', 1], ['move', 'Crossing over', 1], ['frac', 'Fractions', 2], ['roots', 'Squares and square roots', 1]],
};
