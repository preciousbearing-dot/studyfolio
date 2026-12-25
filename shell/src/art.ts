/* Artwork, made by Precious for StudyFolio (see docs/design/ART.md). Paths are relative to index.html. */
export const BOOK = 'img/art/book.webp';

/** Starts loading pictures early, so they are ready when their screen opens. */
export function preload(paths: readonly string[]): void {
  for (const p of paths) {
    const img = new Image();
    img.decoding = 'async';
    img.src = p;
  }
}

/** The brand's sculptures (made with Blender: docs/design/new-look-2). The theme colours them with `filter: var(--pf)`. */
export const ART = (name: string): string => `img/brand/${name}.webp`;
/** The sculptures that move once when their page opens (their first picture is the still one). */
const MOVING = ['maths', 'quad', 'fractions', 'indices'];
export const moving = (src: string): string | null => { const n = /([a-z]+)\.webp$/.exec(src)?.[1]; return n && MOVING.includes(n) ? ART('m_' + n) : null; };

/** Which sculpture stands for a topic, and what the topic is, in a sentence. */
const TOPIC_ART: [RegExp, string, string][] = [
  [/^the basics/i, 'balance', 'Signs, brackets, fractions: the small things every topic leans on.'],
  [/number base/i, 'bases', 'Counting in twos, eights or any number you like, as computers do.'],
  [/modular/i, 'modular', 'Arithmetic that goes round, like the hours on a clock.'],
  [/indices/i, 'indices', 'A short way to write long multiplication, and numbers too big or too small to count zeros in.'],
  [/logarithm/i, 'logs', 'The power a number must be raised to. They turn multiplying into adding.'],
  [/^sets/i, 'sets', 'Sorting things into groups, and counting what they share.'],
  [/binary/i, 'binary', 'A rule of your own that makes one number out of two.'],
  [/simultaneous/i, 'simult', 'Two facts, two unknowns: the one pair that fits both.'],
  [/simple equation/i, 'balance', 'Keep both sides equal, and the unknown shows itself.'],
  [/variation/i, 'variation', 'How one thing changes when another does.'],
  [/quadratic/i, 'quad', 'The equation with x² in it. It tells you when a thrown ball lands.'],
  [/logic/i, 'logic', 'Which statements are true, and what follows from them.'],
  [/construction|loci/i, 'compass', 'Exact drawings with only a ruler and a pair of compasses.'],
  [/polygon/i, 'polygons', 'The angles of shapes with many sides.'],
  [/proof|theorem.*simple/i, 'proof', 'Showing that something must be true, one sure step at a time.'],
  [/sine and cosine rule/i, 'sinecos', 'Sides and angles of any triangle, with or without a right angle.'],
  [/graphs? of sine|graphs? of trig/i, 'waves', 'The waves that turning makes.'],
  [/trigonometric/i, 'trig', 'What the angles of a right-angled triangle say about its sides.'],
  [/surface|volume/i, 'solids', 'How much covers a solid, and how much fills it.'],
  [/mensuration|lengths? and area/i, 'lengths', 'Measuring round shapes and across them.'],
  [/presenting data/i, 'bars', 'Pictures that make numbers easy to read.'],
  [/\bratios?\b|profit|interest/i, 'coins', 'Sharing fairly, and what money earns or costs.'],
  [/probability/i, 'dice', 'How likely something is, as a number from 0 to 1.'],
  [/permutation|combination/i, 'arrange', 'In how many ways can it be arranged or chosen?'],
  [/approximation|error|fraction/i, 'fractions', 'Rounding sensibly, and knowing how far off you may be.'],
  [/sequence|series/i, 'sequence', 'Numbers that follow a pattern, and what they add up to.'],
  [/polynomial/i, 'poly', 'Expressions with many powers of x: dividing them, and finding their roots.'],
  [/inequalit/i, 'ineq', 'Not one answer, but every number that will do.'],
  [/circle/i, 'circle', 'What angles, chords and tangents of a circle always obey.'],
  [/bearing/i, 'bearing', 'Which way, and how far, measured from north.'],
  [/mean, median|average/i, 'averages', 'One number that speaks for many.'],
  [/spread/i, 'spread', 'How far the numbers lie from their middle.'],
  [/surd/i, 'surds', 'Roots that never come out even, kept exact.'],
  [/matri/i, 'matrix', 'Numbers in rows and columns that are worked with all at once.'],
  [/straight line|coordinate/i, 'line', 'Gradient, distance and the equation of a line.'],
  [/using differentiation|maxim/i, 'peak', 'The highest, the lowest, and how fast.'],
  [/differentiation/i, 'deriv', 'How steep a curve is at one single point.'],
  [/integration/i, 'integ', 'Differentiation backwards, and the area under a curve.'],
  [/longitude|latitude/i, 'globe', 'Distances and times on a round earth.'],
  [/revision/i, 'revise', 'Everything once more, in the order an exam mixes it.'],
];
const about = (t: string) => TOPIC_ART.find(([re]) => re.test(t));
export const topicArt = (t: string): string => ART(about(t)?.[1] ?? 'maths');
export const topicSay = (t: string): string => about(t)?.[2] ?? '';
