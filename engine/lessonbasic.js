/* The basics, to read: what a senior secondary topic takes for granted, from junior secondary up (never lower). The same parts are said at the board in
   engine/boardbasic.js, and each of its boards is one quick revision inside a lesson. The form is at the top of engine/lessons.js; every worked line is
   followed by the app's own marker, and every answer found a second way, in tests/engine/lessons.mjs. */
const C = ['JSS'];
export const LESSON = { id: 'basic', topic: 'The basics', parts: [

{ id: 'signs', t: 'Plus and minus signs', cls: C, ex: [], goal: 'Never lose a mark to a sign again.', b: [
  ['p', '**Owing and having.** Plus is money you have, minus is money you owe. $3 - 5$: you have 3 and owe 5, so you still owe 2.'],
  ['m', '3-5=-2', '-4-5=-9', '-2+6=4'],
  ['list', ['**Same signs:** add the numbers and keep the sign.', '**Different signs:** take the smaller from the bigger, and keep the sign of the bigger.']],
  ['p', '**Minus times plus** is minus. $-2 × 3$ is $-2$ three times: $-2 - 2 - 2 = -6$. The order makes no difference: $3 × (-2) = -6$ too.'],
  ['p', '**Minus times minus** is plus. Follow the pattern:'],
  ['m', '-2×2=-4', '-2×1=-2', '-2×0=0', '-2×(-1)=2'],
  ['p', 'The answers go up by 2 each time, so after 0 comes 2. Dividing follows the same rule: two like signs give plus, two different signs give minus.'],
  ['ex', 'Work out $-3 × 4 - (-5)$.', [['-3×4-(-5)', ''], ['=-12-(-5)', 'Minus times plus is minus.'], ['=-12+5', 'Taking away a debt is the same as adding.'], ['=-7', 'You owe 12 and have 5, so you still owe 7.']], ''],
  ['slip', '$-4 - 5 = 9$, because two minuses make a plus', '$-4 - 5 = -9$', 'Two minuses make a plus when they are multiplied or divided, or when they stand side by side, as in $3 - (-2)$. Here you owe 4, and then 5 more.'],
  ['ask', 'What is $(-3)^2$?', [['9', 1, 'Yes. $-3 × (-3) = 9$.'], ['$-9$', 0, 'The bracket is squared, sign and all: $-3 × (-3) = 9$.'], ['$-6$', 0, 'That is $-3 × 2$. Squared means times itself.']]],
] },

{ id: 'order', t: 'BODMAS', cls: C, ex: [], goal: 'Know what to work out first.', b: [
  ['p', 'When a line is mixed up, there is an order everybody follows:'],
  ['list', ['**Brackets** first,', 'then **powers and roots**,', 'then **times and divide**, from left to right,', 'then **plus and minus**, from left to right.']],
  ['ex', 'Work out $5^2 - 4 × 2 × 3$.', [['5^2-4×2×3', ''], ['=25-4×2×3', 'The power first.'], ['=25-24', 'Then the times.'], ['=1', 'Minus comes last.']], ''],
  ['p', '**From left to right.** Plus does not come before minus. In $8 - 5 + 2$, take 5 away first, then add 2. The answer is 5.'],
  ['p', '**The bracket matters.** In $(-5)^2$ the minus is inside, so it is squared too. In $-5^2$ only the 5 is squared.'],
  ['m', '(-5)^2=25', '-5^2=-25'],
  ['slip', '$8 - 5 + 2 = 8 - 7 = 1$', '$8 - 5 + 2 = 3 + 2 = 5$', 'Plus and minus are worked out from left to right, whichever comes first.'],
  ['ask', 'What is $2 + 3 × 4$?', [['20', 0, 'That adds first. Times comes before plus.'], ['14', 1, 'Yes. $3 × 4 = 12$, then $2 + 12 = 14$.'], ['24', 0, 'Nothing here makes 24. Work out $3 × 4$ first, then add 2.']]],
] },

{ id: 'brackets', t: 'Opening brackets', cls: C, ex: [], goal: 'Open one bracket, two brackets, and a bracket that is squared.', b: [
  ['p', 'The number outside must multiply **everything** inside.'],
  ['m', '3(x+4)=3x+12', '-2(x-3)=-2x+6', 'x(20-x)=20x-x^2'],
  ['p', '**Two brackets.** Each term in the first multiplies each term in the second. That is four little products, always.'],
  ['ex', 'Open $(x + 2)(x + 5)$.', [['(x+2)(x+5)', ''], ['=x^2+5x+2x+10', 'x times x, x times 5, 2 times x, 2 times 5.'], ['=x^2+7x+10', '5x and 2x make 7x.']], ''],
  ['p', '**A bracket, squared,** is the same bracket two times.'],
  ['ex', 'Open $(x + 3)^2$.', [['(x+3)^2', ''], ['=(x+3)(x+3)', ''], ['=x^2+3x+3x+9', ''], ['=x^2+6x+9', '']], 'The middle term is twice $3 × x$.'],
  ['slip', '$(x + 3)^2 = x^2 + 9$', '$(x + 3)^2 = x^2 + 6x + 9$', 'The middle term was forgotten. Try $x = 1$: $4^2$ is 16, and $1 + 9$ is only 10.'],
  ['ask', 'Open $-3(x - 2)$.', [['$-3x - 6$', 0, 'Look at the last sign. $-3 × (-2)$ is $+6$.'], ['$-3x + 6$', 1, 'Yes. Both terms were multiplied by $-3$.'], ['$-3x - 2$', 0, 'The $-3$ must multiply the 2 as well.']]],
] },

{ id: 'factors', t: 'Factors', cls: C, ex: [], goal: 'Bring out what is common.', b: [
  ['p', 'This is opening a bracket, going backwards. Look for the biggest thing that divides every term, and bring it out.'],
  ['m', '3x+12=3(x+4)', '3x^2-12x=3x(x-4)'],
  ['p', '**A whole bracket can be common.** In $x(x + 3) + 4(x + 3)$ think of the bracket as a bag of rice: $x$ bags and 4 bags make $x + 4$ bags.'],
  ['ex', 'Factorise $x^2 + 7x + 12$ by sharing the $7x$.', [['x^2+7x+12', ''], ['=x^2+3x+4x+12', '3 and 4 multiply to 12 and add to 7.'], ['=x(x+3)+4(x+3)', 'x is common in the first two, 4 in the last two.'], ['=(x+3)(x+4)', 'The bracket is common.']], ''],
  ['p', '**Bringing out a minus** flips every sign inside.'],
  ['m', '-x-3=-1(x+3)', '-2x+6=-2(x-3)'],
  ['slip', '$-x - 3 = -1(x - 3)$', '$-x - 3 = -1(x + 3)$', 'Open it to check. $-1 × (-3)$ would give $+3$, and we need $-3$.'],
  ['ask', 'Factorise $6x^2 - 9x$ completely.', [['$3(2x^2 - 3x)$', 0, 'True, but $x$ is still common inside.'], ['$3x(2x - 3)$', 1, 'Yes. Open it: $6x^2 - 9x$.'], ['$x(6x - 9)$', 0, 'True, but 3 is still common inside.']]],
] },

{ id: 'move', t: 'Crossing over', cls: C, ex: [], goal: 'Know why the sign changes when a term crosses the equals sign.', b: [
  ['p', 'An equation is like a scale. Its two sides balance, so whatever you do to one side, you must do to the other.'],
  ['ex', 'Solve $x + 5 = 8$.', [['x+5=8', ''], ['x+5-5=8-5', 'Take 5 from both sides.'], ['x=8-5', 'It looks as if the 5 crossed over and changed its sign.'], ['x=3', '']], ''],
  ['p', 'So a plus crosses over as a minus, and a minus crosses over as a plus: from $x - 2 = 0$ we get $x = 2$.'],
  ['p', '**Times becomes divide.** $2x$ means 2 times $x$, so to have $x$ alone we divide both sides by 2. And from $x/4 = 5$, we multiply both sides by 4.'],
  ['ex', 'Solve $5x - 7 = 2x + 8$.', [['5x-7=2x+8', ''], ['5x-2x=8+7', '2x crosses over as −2x, and −7 as +7.'], ['3x=15', ''], ['x=5', 'Divide both sides by 3.']], 'Check: $25 - 7 = 18$, and $10 + 8 = 18$.'],
  ['slip', '$2x = 3$, so $x = 3 - 2$', '$2x = 3$, so $x = 3/2$', 'The 2 is multiplying the $x$, so it crosses over as divide, not as minus.'],
  ['ask', 'Solve $x - 9 = 4$.', [['$x = -5$', 0, 'The $-9$ crosses over as $+9$.'], ['$x = 13$', 1, 'Yes. $4 + 9 = 13$, and $13 - 9 = 4$.'], ['$x = 36$', 0, 'Nothing is being divided here. Add 9 to both sides.']]],
] },

{ id: 'frac', t: 'Fractions', cls: C, ex: [], goal: 'Multiply them, add them, and clear them from an equation.', b: [
  ['p', '**To multiply:** top times top, bottom times bottom.'],
  ['m', '2/3×4/5=8/15', '1/2×6=3', '1/2×b/a=b/(2a)'],
  ['p', '**To divide** by a fraction, turn it upside down and multiply.'],
  ['m', '2/3÷4/5=2/3×5/4', '=10/12', '=5/6'],
  ['p', '**To add or take away,** give them the same bottom first.'],
  ['ex', 'Work out $1/2 + 1/3$.', [['1/2+1/3', ''], ['=3/6+2/6', '2 and 3 both go into 6.'], ['=5/6', 'Same bottom, so add the tops.']], ''],
  ['ex', 'Work out $4 - 3/2$.', [['4-3/2', ''], ['=8/2-3/2', '4 is 8 halves.'], ['=5/2', '']], ''],
  ['p', '**In an equation** we can clear them: multiply every term on both sides by a number that all the bottoms go into.'],
  ['ex', 'Solve $x/2 + x/3 = 5$.', [['x/2+x/3=5', ''], ['3x+2x=30', 'Multiply every term by 6.'], ['5x=30', ''], ['x=6', '']], 'Check: $3 + 2 = 5$.'],
  ['slip', '$1/2 + 1/3 = 2/5$', '$1/2 + 1/3 = 5/6$', 'Never add the bottoms. $2/5$ is smaller than the half we began with.'],
  ['ask', 'What is $3/4 × 2$?', [['$6/8$', 0, 'Only the top is multiplied by 2. $2$ is $2/1$.'], ['$3/2$', 1, 'Yes. $6/4$, which is $3/2$.'], ['$5/4$', 0, 'That added 2 to the top. We multiply.']]],
] },

{ id: 'roots', t: 'Squares and square roots', cls: C, ex: [], goal: 'Know when to write plus or minus, and how to break a root.', b: [
  ['p', 'Squared means times itself. $3 × 3 = 9$, but $-3 × (-3) = 9$ too. So $x^2 = 9$ has two answers.'],
  ['m', 'x^2=9', 'x=3 or x=-3', 'x=±3'],
  ['p', 'But $√9$ by itself means the positive root only: $√9 = 3$. The second answer comes from $x^2$, and that is why we write the ± ourselves.'],
  ['p', 'No real number has a negative square, so $x^2 = -9$ has no real answer.'],
  ['p', '**Breaking a root.** Look for the biggest square number hiding inside.'],
  ['ex', 'Simplify $√50$.', [['√50', ''], ['=√(25×2)', '25 is the biggest square in 50.'], ['=√25×√2', ''], ['=5√2', '']], ''],
  ['slip', '$√(9 + 16) = 3 + 4 = 7$', '$√(9 + 16) = √25 = 5$', 'A root may be broken over times, never over plus.'],
  ['ask', 'Solve $x^2 = 25$.', [['$x = 5$', 0, 'One is missing. What about $-5$?'], ['$x = ±5$', 1, 'Yes. $5^2$ and $(-5)^2$ are both 25.'], ['$x = 12.5$', 0, 'That is half of 25. We need a number that makes 25 when multiplied by itself.']]],
] },

] };
