/* Quadratic equations at the board: the same twelve parts as engine/lessonquad.js, spoken and written step by step. The form is at the top of
   engine/boards.js. Violet is what we look at, mint what is right or found, peach what to beware of.
   tests/engine/boards.mjs follows every line and works out every number again. */
export const BOARDS = {

what: [
  { t: 'What is a quadratic equation?', s: [
    ['Let us begin with a garden. It is 3 metres longer than it is wide.', ['r', 'x + 3', 'x', '40 m²']],
    ['Its area is 40 square metres. How wide is it? We do not know yet, so we call the width $x$.', ['t', 'width: x', 'v']],
    ['Then the length is $x + 3$. Area is width times length, so $x$ times $x + 3$ is 40.', ['w', 'x(x+3)=40']],
    ['Open the bracket. $x$ times $x$ is $x^2$, and $x$ times 3 is $3x$.', ['w', 'x^2+3x=40']],
    ['Now look at the highest power of $x$. It is 2.', ['o', 'x^2', 'v'], ['-', 1]],
    ['That is what makes it a quadratic equation. The highest power is 2: not 1, and not 3.', ['t', 'highest power: 2', 'v']],
  ] },
  { t: 'Put it in order', s: [
    ['We usually bring everything to one side, with 0 on the other.', ['w', 'ax^2+bx+c=0']],
    ['$a$ is the number in front of $x^2$.', ['o', 'a', 'v']],
    ['$b$ is the number in front of $x$, and $c$ is the number alone.', ['o', 'b', 'm'], ['o', 'c', 'p']],
    ['Let us put one in order. $x(x - 4) = 3x - 10$.', ['w', 'x(x-4)=3x-10']],
    ['Open the bracket.', ['w', 'x^2-4x=3x-10']],
    ['Take $3x$ from both sides. $-4x$ take away $3x$ is $-7x$.', ['w', 'x^2-7x=-10']],
    ['Add 10 to both sides.', ['w', 'x^2-7x+10=0']],
    ['So $a$ is 1, $b$ is $-7$, and $c$ is 10.', ['w', 'a=1, b=-7, c=10', 'm']],
    ['Be careful here. $b$ is not 7. The minus sign in front belongs to the number.', ['u', 'b=-7', 'p']],
  ] },
  { t: 'What is a root?', s: [
    ['Back to the garden. A root is a value of $x$ that makes the equation true.', ['w', 'x^2+3x=40']],
    ['Try 5. $5^2$ is 25, and 3 times 5 is 15. Together, 40. It works!', ['w', '5^2+3×5=25+15'], ['w', '=40', 'm'], ['v', '=40', 'm']],
    ['Now try $-8$. $-8$ squared is 64, and 3 times $-8$ is $-24$. 64 take away 24 is 40. That works too!', ['w', '(-8)^2+3(-8)=64-24'], ['w', '=40', 'm']],
    ['So a quadratic equation can have two roots, but never more than two.', ['w', 'x=5 or x=-8', 'v']],
    ['But a garden cannot be $-8$ metres wide.', ['x', 'x=-8', 'p']],
    ['So it is 5 metres wide. Always go back to the question at the end.', ['o', 'x=5', 'm']],
  ] },
],

zero: [
  { t: 'When a product is zero', s: [
    ['I am thinking of two numbers. I multiply them, and I get 0. What can you say about my numbers?', ['w', 'A×B=0'], ['-', 3]],
    ['One of them must be 0. There is no other way to get 0 by multiplying.', ['w', 'A=0 or B=0', 'm']],
    ['Now let the two numbers be brackets.', ['w', '(x-2)(x+5)=0']],
    ['Here is the first one, and here is the second one.', ['u', '(x-2)', 'v'], ['u', '(x+5)', 'p']],
    ['Their product is 0, so one of them is 0.', ['w', 'x-2=0 or x+5=0']],
    ['Solve each one. The first gives 2. The second gives $-5$.', ['w', 'x=2 or x=-5', 'm']],
    ['See how the sign changes: minus 2 in the bracket, but the root is 2. Plus 5 in the bracket, and the root is $-5$.', ['o', 'x=2', 'v'], ['o', 'x=-5', 'p']],
  ] },
  { t: 'A number in front, and x alone', s: [
    ['One bracket may hold more than just $x$.', ['w', '(2x-3)(x+4)=0']],
    ['We say the same thing: one of them is 0.', ['w', '2x-3=0 or x+4=0']],
    ['In the first, $2x$ is 3, so $x$ is 3 over 2. In the second, $x$ is $-4$.', ['w', 'x=3/2 or x=-4', 'm']],
    ['Now this one. Where are the two factors?', ['w', 'x(x-6)=0'], ['-', 2]],
    ['The first factor is $x$ itself, and the second is $x - 6$.', ['w', 'x=0 or x-6=0']],
    ['So $x$ is 0, or $x$ is 6. Do not forget the 0. It is a root like any other.', ['w', 'x=0 or x=6', 'm'], ['o', 'x=0', 'p']],
  ] },
  { t: 'It must be zero', s: [
    ['Here is a mistake many people make. This time the product is 2, not 0.', ['w', '(x-2)(x-3)=2'], ['o', '=2', 'p']],
    ['They write $x - 2 = 2$, or $x - 3 = 2$. That is wrong.', ['w', 'x-2=2 or x-3=2'], ['x', 'x-2=2 or x-3=2', 'p']],
    ['Why? A product of 2 could be 1 times 2, or 4 times a half, or many others. Only 0 tells you something.', ['w', '2=1×2=4×1/2']],
    ['So first open the brackets, and bring everything to one side.', ['w', 'x^2-5x+6=2', 'm'], ['w', 'x^2-5x+4=0', 'm']],
    ['Now it has 0 on one side, and we can factorise it. That is the next lesson.', ['v', 'x^2-5x+4=0', 'm']],
  ] },
],

factor: [
  { t: 'Where do the numbers go?', s: [
    ['Before we go backwards, let us go forwards. Open these brackets.', ['w', '(x+3)(x+4)']],
    ['$x$ times $x$, $x$ times 4, 3 times $x$, and 3 times 4.', ['w', '=x^2+4x+3x+12']],
    ['Add the middle terms.', ['w', '=x^2+7x+12', 'm']],
    ['Where did the 7 come from? 3 plus 4.', ['o', '7', 'v'], ['w', '3+4=7', 'v']],
    ['And the 12? 3 times 4.', ['o', '12', 'p'], ['w', '3×4=12', 'p']],
    ['So to go backwards, we look for two numbers. Their product is the last number, and their sum is the middle number.', ['t', 'product 12, sum 7', 'm']],
  ] },
  { t: 'Now go backwards', s: [
    ['Solve $x^2 + 7x + 12 = 0$.', ['w', 'x^2+7x+12=0']],
    ['Which two numbers multiply to give 12, and add to give 7?', ['t', 'product 12, sum 7', 'v'], ['-', 3]],
    ['3 and 4. We split $7x$ into $3x$ and $4x$.', ['w', 'x^2+3x+4x+12=0']],
    ['Factorise the first pair, then the second pair. $x$ comes out of the first, and 4 out of the second.', ['w', 'x(x+3)+4(x+3)=0']],
    ['The bracket $x + 3$ is in both. Take it out.', ['w', '(x+3)(x+4)=0']],
    ['The product is 0, so one of the brackets is 0.', ['w', 'x=-3 or x=-4', 'm']],
    ['Check one: $-3$ squared is 9, take away 21 is $-12$, plus 12 is 0. It is right.', ['v', 'x=-3 or x=-4', 'm']],
  ] },
  { t: 'Let the signs guide you', s: [
    ['This time the last number is negative.', ['w', 'x^2-2x-15=0'], ['o', '-15', 'p']],
    ['A negative product means the two signs are different. Which two numbers give $-15$, and add to $-2$?', ['t', 'product −15, sum −2', 'v'], ['-', 3]],
    ['3 and $-5$. The bigger one takes the sign of the middle number. Go straight to the brackets.', ['w', '(x+3)(x-5)=0']],
    ['So $x$ is $-3$, or $x$ is 5.', ['w', 'x=-3 or x=5', 'm']],
    ['One more. It is not in order, so put it in order first.', ['w', 'x^2+20=9x'], ['w', 'x^2-9x+20=0']],
    ['The product is positive and the sum is negative. So both numbers are negative: $-4$ and $-5$.', ['w', '(x-4)(x-5)=0']],
    ['$x$ is 4, or $x$ is 5.', ['w', 'x=4 or x=5', 'm']],
  ] },
],

special: [
  { t: 'When there is no number term', s: [
    ['Some equations can be solved at sight. Here every term has an $x$.', ['w', '3x^2=12x']],
    ['Bring everything to one side.', ['w', '3x^2-12x=0']],
    ['$3x$ goes into both terms, so take it out.', ['w', '3x(x-4)=0']],
    ['The first factor gives 0, and the second gives 4.', ['w', 'x=0 or x=4', 'm']],
    ['Now, a trap. Some people divide both sides by $3x$ at the start, and get only 4.', ['w', 'x=4', 'p'], ['-', 1]],
    ['They have thrown a root away. $x$ may be 0, and nobody may divide by 0. So take it out, never divide it out.', ['o', 'x=0', 'm']],
  ] },
  { t: 'When there is no term in x', s: [
    ['Here the middle term is missing.', ['w', 'x^2-49=0']],
    ['49 is 7 squared. So this is one square take away another square.', ['w', 'x^2-7^2=0']],
    ['The difference of two squares always opens like this.', ['w', 'a^2-b^2=(a+b)(a-b)', 'v']],
    ['So we have $x + 7$ and $x - 7$.', ['w', '(x+7)(x-7)=0']],
    ['$x$ is $-7$, or $x$ is 7.', ['w', 'x=-7 or x=7', 'm']],
    ['If you prefer, write $x^2 = 49$ and take the square root. Then you must write plus or minus.', ['w', 'x^2=49'], ['w', 'x=±7', 'm'], ['o', '±', 'p']],
  ] },
  { t: 'One with a number in front', s: [
    ['Can you see the two squares here?', ['w', '4x^2-25=0'], ['-', 2]],
    ['$4x^2$ is $2x$, all squared. 25 is 5 squared.', ['w', '(2x)^2-5^2=0']],
    ['So the brackets are $2x + 5$ and $2x - 5$.', ['w', '(2x+5)(2x-5)=0']],
    ['$2x$ is $-5$, or $2x$ is 5.', ['w', '2x=-5 or 2x=5']],
    ['Divide by 2.', ['w', 'x=-5/2 or x=5/2', 'm']],
  ] },
],

split: [
  { t: 'When x² has a number in front', s: [
    ['Now there is a 2 in front of $x^2$.', ['w', '2x^2+7x+3=0'], ['o', '2x', 'v']],
    ['The two numbers must still add up to 7. But this time their product is not 3. It is $a$ times $c$.', ['w', 'a×c=2×3=6', 'v']],
    ['Product 6, sum 7. Which two numbers?', ['t', 'product 6, sum 7', 'v'], ['-', 3]],
    ['6 and 1. Split $7x$ into $6x$ and $x$.', ['w', '2x^2+6x+x+3=0']],
    ['Factorise each pair. The second pair has nothing in common, so take out 1.', ['w', '2x(x+3)+1(x+3)=0']],
    ['The two brackets are the same. That tells you that you are on the right road.', ['w', '(x+3)(2x+1)=0']],
    ['$x$ is $-3$, or $x$ is minus a half.', ['w', 'x=-3 or x=-1/2', 'm']],
  ] },
  { t: 'With minus signs', s: [
    ['Take care with the signs in this one.', ['w', '6x^2-x-2=0']],
    ['$a$ times $c$ is 6 times $-2$. That is $-12$. The sum is $-1$, because the middle term is $-1x$.', ['t', 'product −12, sum −1', 'v'], ['-', 3]],
    ['$-4$ and 3.', ['w', '6x^2-4x+3x-2=0']],
    ['$2x$ comes out of the first pair, and 1 out of the second.', ['w', '2x(3x-2)+1(3x-2)=0']],
    ['The bracket $3x - 2$ is common.', ['w', '(3x-2)(2x+1)=0']],
    ['So $x$ is 2 thirds, or minus a half.', ['w', 'x=2/3 or x=-1/2', 'm']],
  ] },
  { t: 'Make it smaller first', s: [
    ['Before you start, look for a number that divides every term.', ['w', '4x^2+10x-6=0'], ['-', 2]],
    ['2 divides them all. The numbers become smaller, and the work becomes easier.', ['w', '2x^2+5x-3=0']],
    ['Product $-6$, sum 5: they are 6 and $-1$.', ['w', '2x^2+6x-x-3=0']],
    ['In the second pair, take out $-1$. Then both signs inside change.', ['w', '2x(x+3)-1(x+3)=0'], ['o', '-1(x+3)', 'p']],
    ['Now the brackets match.', ['w', '(x+3)(2x-1)=0']],
    ['$x$ is $-3$, or $x$ is a half.', ['w', 'x=-3 or x=1/2', 'm']],
  ] },
],

square: [
  { t: 'What makes a perfect square?', s: [
    ['Try to factorise $x^2 + 6x + 1$. Two numbers with product 1 and sum 6? There are none that are whole. So we need another way.', ['w', 'x^2+6x+1=0', 'p']],
    ['Look at a perfect square.', ['w', '(x+3)^2=x^2+6x+9']],
    ['Half of 6 is 3. The square of 3 is 9.', ['o', '6x', 'v'], ['w', '6/2=3', 'v'], ['w', '3^2=9', 'v']],
    ['So whenever you have $x^2 + 6x$, adding 9 makes it a perfect square. Half the middle number, then square it.', ['t', 'halve it, then square it', 'm']],
  ] },
  { t: 'Complete the square', s: [
    ['Now solve it.', ['w', 'x^2+6x+1=0']],
    ['Take the number to the other side, to make room.', ['w', 'x^2+6x=-1']],
    ['Add 9. But what you add on one side, you must add on the other.', ['w', 'x^2+6x+9=-1+9'], ['u', '-1+9', 'p']],
    ['The left side is now a square.', ['w', '(x+3)^2=8']],
    ['Take the square root, and remember plus or minus.', ['w', 'x+3=±√8'], ['o', '±', 'p']],
    ['Take 3 from both sides.', ['w', 'x=-3±√8']],
    ['The square root of 8 is the square root of 4 times 2. That is 2 root 2. We leave it like that when the question asks for a root in the answer.', ['w', 'x=-3±2√2', 'm']],
  ] },
  { t: 'With a number in front', s: [
    ['If $x^2$ has a number in front, divide every term by it first.', ['w', '2x^2-8x+3=0'], ['w', 'x^2-4x+3/2=0']],
    ['Take the number across.', ['w', 'x^2-4x=-3/2']],
    ['Half of $-4$ is $-2$. Its square is 4. Add 4 to both sides.', ['w', 'x^2-4x+4=-3/2+4']],
    ['4 take away one and a half is two and a half.', ['w', '(x-2)^2=2.5']],
    ['Take the square root. A calculator gives 1.5811.', ['w', 'x-2=±1.5811']],
    ['Once with plus, once with minus. To 2 decimal places, 3.58 or 0.42.', ['w', 'x=3.58 or x=0.42', 'm']],
  ] },
],

formula: [
  { t: 'Where the formula comes from', s: [
    ['What if we complete the square once, with letters? Then we never have to do it again.', ['w', 'ax^2+bx+c=0']],
    ['Divide every term by $a$.', ['w', 'x^2+b/a x+c/a=0']],
    ['Take the number across.', ['w', 'x^2+b/a x=-c/a']],
    ['Half of $b/a$ is $b/(2a)$. Square it, and add it to both sides. The left side becomes a square.', ['w', '(x+b/(2a))^2=(b^2)/(4a^2)-c/a']],
    ['Put the right side over $4a^2$.', ['w', '(x+b/(2a))^2=(b^2-4ac)/(4a^2)']],
    ['Take the square root of both sides, with plus or minus, and take $b/(2a)$ across.', ['w', 'x=(-b±√(b^2-4ac))/(2a)', 'm']],
    ['This is the quadratic formula. It solves every quadratic equation that has roots. Learn it by heart.', ['v', 'x=(-b±√(b^2-4ac))/(2a)', 'm']],
  ] },
  { t: 'Using the formula', s: [
    ['Write the formula, then the three numbers.', ['w', 'x=(-b±√(b^2-4ac))/(2a)', 'v'], ['w', '2x^2-5x-3=0']],
    ['$a$ is 2, $b$ is $-5$, $c$ is $-3$. Take the signs with them.', ['w', 'a=2, b=-5, c=-3', 'p']],
    ['Minus $b$ is minus $-5$. That is 5. $b^2$ is 25. And $-4$ times 2 times $-3$ is plus 24.', ['w', 'x=(5±√(25+24))/4']],
    ['25 and 24 is 49, and the square root of 49 is 7.', ['w', 'x=(5±7)/4']],
    ['With plus: 12 over 4. With minus: $-2$ over 4.', ['w', 'x=12/4 or x=-2/4']],
    ['So $x$ is 3, or minus a half.', ['w', 'x=3 or x=-1/2', 'm']],
  ] },
  { t: 'When decimals are asked for', s: [
    ['"Correct to 2 decimal places." Those words tell you that it will not factorise. Go straight to the formula.', ['w', '3x^2+4x-2=0']],
    ['$b^2$ is 16, and $-4$ times 3 times $-2$ is plus 24.', ['w', 'x=(-4±√(16+24))/6']],
    ['The square root of 40 is 6.3246. Keep 4 decimal places until the end.', ['w', 'x=(-4±6.3246)/6']],
    ['Work out the top first, then divide.', ['w', 'x=2.3246/6 or x=-10.3246/6']],
    ['0.39, or $-1.72$.', ['w', 'x=0.39 or x=-1.72', 'm']],
    ['And draw the fraction line long enough. All of the top is over $2a$, not only the root.', ['t', 'all of it over 2a', 'p']],
  ] },
],

disc: [
  { t: 'What is under the root sign?', s: [
    ['Look inside the formula, at the part under the root sign.', ['w', 'x=(-b±√(b^2-4ac))/(2a)'], ['o', 'b^2-4ac', 'v']],
    ['It has a name: the discriminant. It tells you what is coming before you solve.', ['w', 'D=b^2-4ac', 'v']],
    ['If it is more than 0, there are two different roots.', ['w', 'D>0'], ['t', 'two different roots', 'm']],
    ['If it is exactly 0, plus or minus 0 changes nothing, so the two roots are the same.', ['w', 'D=0'], ['t', 'equal roots', 'm']],
    ['If it is less than 0, there are no real roots, because no real number has a negative square.', ['w', 'D<0'], ['t', 'no real roots', 'p']],
  ] },
  { t: 'See it on a graph', s: [
    ['The roots are where the curve meets the $x$-axis. Here are three curves.', ['g', { c: [[1, -4, 3], [1, -4, 4], [1, -4, 6]], x: [-0.5, 4.5], ax: [[-1, 5, 1], [-1, 6, 1]], say: 'Three curves: the first cuts the x-axis twice, the second touches it once, the third never meets it.' }]],
    ['The lowest one cuts the axis twice. Its discriminant is 16 take away 12. That is 4, so there are two roots.', ['w', '16-12=4', 'm']],
    ['The middle one only touches it. 16 take away 16 is 0: equal roots.', ['w', '16-16=0', 'v']],
    ['The top one never comes down to it. 16 take away 24 is $-8$: no real roots.', ['w', '16-24=-8', 'p']],
  ] },
  { t: 'Finding k', s: [
    ['For what values of $k$ does this equation have equal roots?', ['w', 'x^2+kx+9=0']],
    ['Equal roots: that is the key. It means the discriminant is 0.', ['w', 'b^2-4ac=0', 'v']],
    ['$b$ is $k$, $a$ is 1, and $c$ is 9.', ['w', 'k^2-4×1×9=0']],
    ['4 times 9 is 36.', ['w', 'k^2-36=0']],
    ['It is a difference of two squares.', ['w', '(k+6)(k-6)=0']],
    ['$k$ is $-6$, or $k$ is 6. Both answers count.', ['w', 'k=-6 or k=6', 'm']],
  ] },
],

roots: [
  { t: 'From the roots to the equation', s: [
    ['We know how to go from an equation to its roots. Now go the other way. The roots are 2 and $-5$.', ['w', 'x=2 or x=-5', 'm']],
    ['Bring each number across, so that there is 0 on the right.', ['w', 'x-2=0 or x+5=0']],
    ['Those are the two brackets.', ['w', '(x-2)(x+5)=0']],
    ['Open them: $x^2$, plus $5x$, take away $2x$, take away 10.', ['w', 'x^2+3x-10=0', 'm']],
    ['With a fraction, clear it first. If $x$ is a half, then $2x$ is 1.', ['w', 'x=1/2 or x=-3', 'v'], ['w', '2x-1=0 or x+3=0']],
    ['Multiply the brackets, and all the numbers are whole.', ['w', '(2x-1)(x+3)=0'], ['w', '2x^2+5x-3=0', 'm']],
  ] },
  { t: 'The sum and the product', s: [
    ['There is a pattern. Call the roots alpha and beta. These are only names.', ['w', '(x-α)(x-β)=0']],
    ['Open the brackets.', ['w', 'x^2-(α+β)x+αβ=0']],
    ['In the middle is the sum of the roots, with a minus. At the end is their product.', ['o', 'α+β', 'v'], ['o', 'αβ', 'p']],
    ['Compare it with $ax^2 + bx + c = 0$ divided by $a$.', ['w', 'x^2+b/a x+c/a=0']],
    ['So the sum is $-b/a$, and the product is $c/a$.', ['w', 'α+β=-b/a', 'v'], ['w', 'αβ=c/a', 'p']],
  ] },
  { t: 'Without solving', s: [
    ['Alpha and beta are the roots of this equation. Find $α^2 + β^2$, without solving.', ['w', '2x^2-3x-4=0']],
    ['The sum is $-b/a$. $b$ is $-3$, so the sum is 3 over 2.', ['w', 'α+β=3/2', 'v']],
    ['The product is $-4$ over 2, which is $-2$.', ['w', 'αβ=-2', 'p']],
    ['Now, the square of the sum has $2αβ$ in it that we do not want. So take it away.', ['w', 'α^2+β^2=(α+β)^2-2αβ']],
    ['Put in the numbers. Take away 2 times $-2$ means add 4.', ['w', '=(3/2)^2-2(-2)'], ['w', '=9/4+4']],
    ['4 is 16 over 4, so the answer is 25 over 4.', ['w', '=25/4', 'm']],
  ] },
],

graph: [
  { t: 'Draw the curve', s: [
    ['Let us draw this one, from $x = -2$ to $x = 4$.', ['w', 'y=x^2-2x-3']],
    ['First, work out $y$ for each $x$. When $x$ is $-2$, that is 4, plus 4, take away 3. So $y$ is 5.', ['w', '4+4-3=5', 'v']],
    ['When $x$ is 1: 1, take away 2, take away 3. $y$ is $-4$.', ['w', '1-2-3=-4', 'v']],
    ['Do the same for the others, plot the points, and join them with one smooth curve. Never use a ruler.', ['g', { c: [[1, -2, -3]], x: [-2, 4], dots: [-2, -1, 0, 1, 2, 3, 4], ax: [[-3, 5, 1], [-5, 6, 1]], say: 'The curve of y = x² − 2x − 3. It cuts the x-axis at −1 and 3, and its lowest point is (1, −4).' }]],
    ['This curve is called a parabola.', ['t', 'a parabola', 'm']],
  ] },
  { t: 'Read the graph', s: [
    ['Now read it.', ['g', { c: [[1, -2, -3]], x: [-2, 4], dots: [-1, 1, 3], ax: [[-3, 5, 1], [-5, 6, 1]], say: 'The same curve, with its roots at −1 and 3 and its lowest point at (1, −4) marked.' }]],
    ['It cuts the $x$-axis at $-1$ and at 3. Those are the roots.', ['w', 'x=-1 or x=3', 'm']],
    ['Its lowest point is at $x = 1$, where $y$ is $-4$. So the least value of $y$ is $-4$.', ['w', 'least: y=-4', 'v']],
    ['The curve is the same on both sides of the line $x = 1$. That is the line of symmetry.', ['w', 'symmetry: x=1', 'v']],
    ['And you can find that line without drawing.', ['w', 'x=-b/(2a)', 'p']],
  ] },
  { t: 'One graph, many equations', s: [
    ['With the same curve we can solve another equation.', ['w', 'x^2-2x-5=0']],
    ['Our curve is $x^2 - 2x - 3$. So make the left side look like it: add 2 to both sides.', ['w', 'x^2-2x-3=2']],
    ['The left side is $y$. So we ask: where is $y$ equal to 2? Draw the line $y = 2$.', ['g', { c: [[1, -2, -3], [0, 0, 2]], x: [-2, 4], ax: [[-3, 5, 1], [-5, 6, 1]], say: 'The same curve with the line y = 2. They cross near x = −1.4 and x = 3.4.' }]],
    ['They cross at about $-1.4$ and 3.4.', ['w', 'x=-1.4 or x=3.4', 'm']],
    ['The formula gives $-1.45$ and 3.45, so our reading is good.'],
  ] },
],

words: [
  { t: 'From words to an equation', s: [
    ['The product of two consecutive odd numbers is 63. Find them.', ['t', 'two odd numbers, product 63', 'v']],
    ['Choose a letter first, and say what it stands for. The smaller number is $x$.', ['t', 'the smaller: x']],
    ['Odd numbers go up in twos: 3, 5, 7. So the next one is $x + 2$.', ['t', 'the next: x + 2']],
    ['Now find the sentence that says two things are equal. The product is 63.', ['w', 'x(x+2)=63']],
    ['Put it in order.', ['w', 'x^2+2x-63=0']],
    ['Product $-63$, sum 2: they are 9 and $-7$.', ['w', '(x+9)(x-7)=0']],
    ['Go back to the story. If $x$ is 7, the numbers are 7 and 9. If $x$ is $-9$, they are $-9$ and $-7$. Both are odd, so both fit.', ['w', 'x=-9 or x=7', 'm']],
  ] },
  { t: 'Speed and time', s: [
    ['A lorry goes 120 kilometres. If it went 10 kilometres per hour faster, it would take 1 hour less. Find its speed.', ['t', '120 km, speed x km/h', 'v']],
    ['Time is distance divided by speed. So now it takes 120 over $x$, and when it is faster, 120 over $x + 10$.', ['w', '120/x-120/(x+10)=1']],
    ['The difference is 1 hour. Multiply every term by $x$ and by $x + 10$.', ['w', '120(x+10)-120x=x(x+10)']],
    ['$120x$ goes away on the left, and 1200 is left.', ['w', '1200=x^2+10x']],
    ['Put it in order.', ['w', 'x^2+10x-1200=0']],
    ['Product $-1200$, sum 10: they are 40 and $-30$.', ['w', '(x+40)(x-30)=0']],
    ['$-40$ or 30. A speed is not negative here.', ['w', 'x=-40 or x=30'], ['x', 'x=-40', 'p']],
    ['So it is 30 kilometres per hour. Check: 120 over 30 is 4 hours, and 120 over 40 is 3 hours. One hour less.', ['o', 'x=30', 'm']],
  ] },
  { t: 'A right-angled triangle', s: [
    ['The longest side is 13 centimetres. One of the other sides is 7 centimetres longer than the last.', ['t', 'sides: x, x + 7 and 13', 'v']],
    ['A right angle: so we use Pythagoras.', ['w', 'x^2+(x+7)^2=13^2']],
    ['Open the bracket. Do not forget the middle term, $14x$.', ['w', 'x^2+x^2+14x+49=169'], ['o', '14x', 'p']],
    ['Put it in order.', ['w', '2x^2+14x-120=0']],
    ['Divide every term by 2.', ['w', 'x^2+7x-60=0']],
    ['Product $-60$, sum 7: 12 and $-5$.', ['w', '(x+12)(x-5)=0'], ['w', 'x=-12 or x=5']],
    ['A length is never negative. So the sides are 5 and 12 centimetres.', ['x', 'x=-12', 'p'], ['t', '5 cm and 12 cm', 'm']],
  ] },
],

both: [
  { t: 'A line and a curve', s: [
    ['Two equations, and two letters.', ['w', 'y=x+5', 'v'], ['w', 'y=x^2-3x', 'p']],
    ['Both are equal to $y$. So they are equal to each other.', ['w', 'x^2-3x=x+5']],
    ['Now there is only one letter. Put it in order.', ['w', 'x^2-4x-5=0']],
    ['Product $-5$, sum $-4$.', ['w', '(x-5)(x+1)=0']],
    ['$x$ is 5, or $x$ is $-1$. But we are not finished: we need $y$ as well.', ['w', 'x=5 or x=-1']],
    ['Put each one in the straight line. 5 plus 5 is 10. $-1$ plus 5 is 4.', ['w', 'x=5, y=10', 'm'], ['w', 'x=-1, y=4', 'm']],
    ['Keep the pairs together. $x = 5$ with $y = 4$ is not an answer.'],
  ] },
  { t: 'What the answers mean', s: [
    ['Here are the curve and the line. Where do they cross?', ['g', { c: [[1, -3, 0], [0, 1, 5]], x: [-2, 5.5], ax: [[-3, 7, 1], [-4, 14, 2]], say: 'The curve y = x² − 3x and the line y = x + 5. They cross at (−1, 4) and (5, 10).' }]],
    ['Once where $x$ is $-1$ and $y$ is 4.', ['w', '(-1, 4)', 'm']],
    ['And once where $x$ is 5 and $y$ is 10. Two crossings, two answers.', ['w', '(5, 10)', 'm']],
  ] },
  { t: 'When you must replace y', s: [
    ['This time $y$ is squared in the second equation.', ['w', 'y-x=1', 'v'], ['w', 'x^2+y^2=25', 'p']],
    ['Always begin with the straight line. It says that $y$ is $x + 1$.', ['w', 'y=x+1', 'v']],
    ['Put $x + 1$ in the place of $y$, in a bracket.', ['w', 'x^2+(x+1)^2=25']],
    ['Open it.', ['w', 'x^2+x^2+2x+1=25']],
    ['Put it in order, and divide by 2.', ['w', '2x^2+2x-24=0'], ['w', 'x^2+x-12=0']],
    ['Product $-12$, sum 1: 4 and $-3$.', ['w', '(x+4)(x-3)=0']],
    ['And $y$ is one more than $x$ each time.', ['w', 'x=-4, y=-3', 'm'], ['w', 'x=3, y=4', 'm']],
  ] },
],

};
