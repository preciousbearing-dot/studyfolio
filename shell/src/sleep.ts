/* A question to sleep on: one each evening, its answer the next morning at seven. They are ours, they need no internet, and what he writes
   down stays on the phone (DATA.sleep). */
export const NIGHT: readonly [string, string][] = [
  ['Why does a minus times a minus give a plus?', 'Taking away a debt leaves you richer. In numbers: −3 × (4 − 4) must be 0, and −3 × 4 is −12, so −3 × −4 has to be 12 to bring it back to 0.'],
  ['Why can nothing be divided by 0?', '6 ÷ 2 asks: what times 2 gives 6? 6 ÷ 0 asks: what times 0 gives 6? Nothing does, so there is no answer to give.'],
  ['Why is any number to the power 0 equal to 1?', 'Going down one power divides by the number: 8, 4, 2 are 2³, 2², 2¹. Divide once more and you stand at 1. That is 2⁰.'],
  ['Is 0.999… less than 1, or the same?', 'The same. A third is 0.333…, and three thirds are 0.999… and also 1. There is no room between them for another number.'],
  ['A ball is thrown up. Why does it pass the same height twice?', 'Once going up, once coming down. That is why its equation, a quadratic, has two answers.'],
  ['Which is more: half of a third, or a third of a half?', 'They are equal, a sixth each. Multiplying does not mind which comes first.'],
  ['A price goes up by 10%, then down by 10%. Is it back where it was?', 'No, it is a little lower. 100 becomes 110, but 10% of 110 is 11, so it falls to 99.'],
  ['Why do the angles of a triangle always make 180°?', 'Tear off its three corners and lay them side by side: they make a straight line. A line parallel to one side proves it.'],
  ['Is there a largest prime number?', 'No. Multiply all the primes you know and add 1: none of them divides the result. So there is always one more prime than your list has.'],
  ['Why is √2 never a fraction in its lowest terms?', 'If it were a/b, then a² = 2b², so a is even. Then b must be even too, and the fraction was not in its lowest terms after all.'],
  ['Two dice are thrown. Why is 7 the likeliest total?', 'Six pairs make 7, one for every number on the first die. No other total has as many.'],
  ['How many people must be in a room before two probably share a birthday?', 'Only 23. It is not about your birthday: 23 people make 253 pairs, and any one of them will do.'],
  ['Why does a wheel not have to know its size to have the same π?', 'All circles have one shape. Make one twice as wide and it is also twice as far around, so the one divided by the other never changes.'],
  ['What is 1 + 2 + 3 and so on up to 100, without adding them all?', 'Pair the ends: 1 + 100, 2 + 99, 3 + 98. That is 50 pairs of 101, so 5 050.'],
  ['A lily doubles every day and covers the pond on day 30. When was it half covered?', 'On day 29. One doubling before full is half. Growth that doubles looks small until it is nearly over.'],
  ['If you square a number and get a smaller one, what was it?', 'Something between 0 and 1. Half of a half is a quarter.'],
  ['Why does a map need a north before a bearing means anything?', 'An angle is a turn from somewhere. Everybody can find north, so everybody begins from the same line.'],
  ['Three doors, one prize. You pick one, an empty one is opened. Should you change?', 'Yes. Your first pick is right 1 time in 3, and that does not change. So the other closed door holds it 2 times in 3.'],
  ['Which is larger, 2¹⁰⁰ or 3⁶⁰?', '2¹⁰⁰ is (2⁵)²⁰ = 32²⁰, and 3⁶⁰ is (3³)²⁰ = 27²⁰. So 2¹⁰⁰ is larger.'],
  ['Why do logarithms turn multiplying into adding?', 'A logarithm is a power, and when you multiply powers of one number you add them: 10² × 10³ = 10⁵.'],
  ['Can an average be a number that nobody has?', 'Yes. Families with 1 and 4 children have 2.5 on average. It describes them all together, not any one of them.'],
  ['Cut a cake in half, then half of what is left, and so on. Is it ever all eaten?', 'Never quite, yet what is left becomes as small as you like. ½ + ¼ + ⅛ and so on comes as near to 1 as you ask, so we say its sum is 1.'],
  ['Why does the hour after 12 on a clock not become 13?', 'The clock counts in twelves and begins again. That is modular arithmetic: 13 leaves 1 when 12 is taken out.'],
  ['A square and a circle are the same distance around. Which holds more?', 'The circle. No shape of that length holds more: a square holds about 79 parts of the circle’s 100.'],
];
export interface Night { q: string; a: string; key: string; answer: boolean }
const DAY = 86400000;
/** From five in the afternoon a new question; from seven in the morning its answer. */
export function night(now = new Date()): Night {
  const h = now.getHours(), d = h < 17 ? 1 : 0, n = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - d) / DAY), [q, a] = NIGHT[n % NIGHT.length];
  return { q, a, key: String(n), answer: h >= 7 && h < 17 };
}
