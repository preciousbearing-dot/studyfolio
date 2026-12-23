/* Quadratic equations, the whole topic: SS1 and SS2, WASSCE General Mathematics (2e, 2f) and UTME Mathematics (II.1). Written for StudyFolio.
   Every worked line is followed by the app's own marker, and every answer found a second way, in tests/engine/lessons.mjs. */
const W = 'WAEC', J = 'JAMB';
export const LESSON = { id: 'quad', topic: 'Quadratic equations', parts: [

{ id: 'what', t: 'What a quadratic equation is', cls: ['SS1'], ex: [W, J], goal: 'Know one when you see it, and put it in order.', b: [
  ['p', 'A **quadratic equation** is an equation where the highest power of the unknown is 2. $x^2 + 3x = 40$ is one. That small 2 is the whole secret: if the highest power is 1 the equation is linear, and if it is 3 it is cubic.'],
  ['p', '**Where it came from.** Quadratus is Latin for "made square", because a square with side $x$ has the area $x^2$. People in Babylon were solving these on wet clay about 1800 BC. Around AD 820, in Baghdad, al-Khwarizmi wrote a book on how to solve them. One word in its title, al-jabr, gave us the word algebra.'],
  ['p', '**A garden to fence.** You have 40 m of fence, and the garden must be exactly 96 m². What should its sides be?'],
  ['p', 'One length and one width use half of the fence, 20 m. Call the width $x$. Then the length is $20 - x$, and the area gives'],
  ['m', 'x(20-x)=96', '20x-x^2=96'],
  ['p', 'Our garden has become a quadratic equation. We usually bring everything to one side, so that $x^2$ is positive:'],
  ['m', 'x^2-20x+96=0', 'ax^2+bx+c=0'],
  ['p', 'Here $a = 1$, $b = -20$ and $c = 96$. $a$ cannot be 0, or there would be no $x^2$ left. $b$ and $c$ may be 0.'],
  ['p', 'A **root** is a value of $x$ that makes the equation true. Try 8: $64 - 160 + 96 = 0$. It works. Now try 12: $144 - 240 + 96 = 0$. That works too! A quadratic equation can have two roots, never more.'],
  ['p', 'So the garden is 8 m by 12 m. We only guessed the 8, though. The next parts show how to find it with no guessing.'],
  ['ex', 'Put $x(x - 4) = 3x - 10$ in order, and name a, b and c.', [['x(x-4)=3x-10', ''], ['x^2-4x=3x-10', 'Open the bracket.'], ['x^2-7x=-10', 'Take 3x from both sides.'], ['x^2-7x+10=0', 'Add 10 to both sides.']], 'So $a = 1$, $b = -7$ and $c = 10$.'],
  ['slip', 'In $x^2 - 7x + 10 = 0$, $b = 7$', '$b = -7$', 'The sign in front belongs to the number. Most mistakes with the formula later begin here.'],
  ['ask', 'Which of these is a quadratic equation?', [['$2x + 5 = 0$', 0, 'Its highest power of $x$ is 1. It is linear.'], ['$x^2 = 9x$', 1, 'Yes. In order it is $x^2 - 9x = 0$, with $c = 0$.'], ['$x^3 + x^2 = 4$', 0, 'Its highest power is 3. That is a cubic.']]],
  ['ask', 'Is 3 a root of $x^2 - x - 6 = 0$?', [['Yes', 1, '$9 - 3 - 6 = 0$. It makes the equation true.'], ['No', 0, 'Put 3 in place of $x$: $9 - 3 - 6 = 0$. It is true, so 3 is a root.']]],
] },

{ id: 'zero', t: 'When a product is zero', cls: ['SS1'], ex: [W, J], goal: 'Solve an equation that is already in brackets.', b: [
  ['p', 'Think of two numbers. Their product is 0. What can you say about them? One of them must be 0. There is no other way.'],
  ['m', 'AB=0', 'A=0 or B=0'],
  ['p', 'This small fact is the key to solving by factors.'],
  ['ex', 'Solve $(x - 2)(x + 5) = 0$.', [['(x-2)(x+5)=0', ''], ['x-2=0 or x+5=0', 'One of the brackets must be 0.'], ['x=2 or x=-5', 'Solve each one.']], 'Check: $(2 - 2) × 7 = 0$ and $(-7) × (-5 + 5) = 0$.'],
  ['ex', 'Solve $(2x - 3)(x + 4) = 0$.', [['(2x-3)(x+4)=0', ''], ['2x-3=0 or x+4=0', 'One of the brackets must be 0.'], ['2x=3 or x=-4', ''], ['x=3/2 or x=-4', 'Divide by 2.']], ''],
  ['ex', 'Solve $x(x - 6) = 0$.', [['x(x-6)=0', ''], ['x=0 or x-6=0', 'The first factor is x itself.'], ['x=0 or x=6', '']], 'Do not forget $x = 0$. It is a root like any other.'],
  ['slip', '$(x - 2)(x - 3) = 2$, so $x - 2 = 2$ or $x - 3 = 2$', 'Open the brackets and bring everything to one side first', 'This works for 0 only. A product of 2 could be $1 × 2$, or $4 × 1/2$, and many others.'],
  ['ask', 'What are the roots of $(x + 7)(x - 1) = 0$?', [['7 and $-1$', 0, 'Those are the numbers in the brackets. $x + 7 = 0$ gives $x = -7$.'], ['$-7$ and 1', 1, 'Yes. Each sign changes as the number crosses over.'], ['$-7$ and $-1$', 0, '$x - 1 = 0$ gives $x = 1$.']]],
] },

{ id: 'factor', t: 'Solving by factors', cls: ['SS1'], ex: [W, J], goal: 'Turn x² + bx + c into two brackets.', b: [
  ['p', 'Open these brackets and watch where the numbers go:'],
  ['m', '(x+3)(x+4)=x^2+4x+3x+12', '(x+3)(x+4)=x^2+7x+12'],
  ['p', '3 and 4 **add** to give 7, and **multiply** to give 12. So to go backwards, look for two numbers whose product is $c$ and whose sum is $b$.'],
  ['ex', 'Solve $x^2 + 7x + 12 = 0$.', [['x^2+7x+12=0', 'Product 12, sum 7: they are 3 and 4.'], ['x^2+3x+4x+12=0', 'Split 7x with them.'], ['x(x+3)+4(x+3)=0', 'Factor each pair.'], ['(x+3)(x+4)=0', 'The bracket (x + 3) is common.'], ['x=-3 or x=-4', 'One of the brackets must be 0.']], 'Once you are used to it, you may go straight to the brackets.'],
  ['ex', 'Solve $x^2 - 2x - 15 = 0$.', [['x^2-2x-15=0', 'Product −15, sum −2: they are 3 and −5.'], ['(x+3)(x-5)=0', ''], ['x=-3 or x=5', '']], ''],
  ['ex', 'Solve $x^2 + 20 = 9x$.', [['x^2+20=9x', ''], ['x^2-9x+20=0', 'Put it in order first.'], ['(x-4)(x-5)=0', 'Product 20, sum −9: they are −4 and −5.'], ['x=4 or x=5', '']], ''],
  ['p', '**Let the signs guide you.**'],
  ['list', ['$c$ is positive: both numbers have the same sign, the sign of $b$.', '$c$ is negative: the signs are different, and the bigger number has the sign of $b$.']],
  ['slip', '$x^2 - 2x - 15 = (x - 3)(x + 5)$', '$(x + 3)(x - 5)$', 'Product $-15$ is right in both, but $-3 + 5 = 2$, not $-2$. Always check the sum.'],
  ['ask', 'Which two numbers do you need for $x^2 + x - 12 = 0$?', [['3 and 4', 0, 'Their product is 12, not $-12$.'], ['3 and $-4$', 0, 'Their sum is $-1$. We need $+1$.'], ['4 and $-3$', 1, 'Yes. Product $-12$, sum 1, so $(x + 4)(x - 3) = 0$.']]],
] },

{ id: 'special', t: 'Two quick kinds', cls: ['SS1'], ex: [W, J], goal: 'Solve at sight when b or c is missing.', b: [
  ['p', '**No number term** ($c = 0$). Every term has an $x$, so take it out.'],
  ['ex', 'Solve $3x^2 = 12x$.', [['3x^2=12x', ''], ['3x^2-12x=0', 'Everything to one side.'], ['3x(x-4)=0', '3x is common.'], ['x=0 or x=4', '']], ''],
  ['slip', '$3x^2 = 12x$, divide by $3x$: $x = 4$', '$x = 0$ or $x = 4$', 'Dividing by $x$ throws a root away. You may only divide by something you are sure is not 0.'],
  ['p', '**No term in** $x$ ($b = 0$). Use the difference of two squares:'],
  ['m', 'a^2-b^2=(a+b)(a-b)'],
  ['ex', 'Solve $x^2 - 49 = 0$.', [['x^2-49=0', '49 is 7 squared.'], ['(x+7)(x-7)=0', ''], ['x=-7 or x=7', '']], 'You may also write $x^2 = 49$, so $x = ±7$.'],
  ['ex', 'Solve $4x^2 - 25 = 0$.', [['4x^2-25=0', 'It is (2x) squared take away 5 squared.'], ['(2x+5)(2x-5)=0', ''], ['2x=-5 or 2x=5', ''], ['x=-5/2 or x=5/2', '']], ''],
  ['slip', '$x^2 = 49$, so $x = 7$', '$x = 7$ or $x = -7$', '$(-7) × (-7)$ is 49 too. When you take a square root in an equation, write ±.'],
  ['ask', 'What are the roots of $x^2 = 5x$?', [['5 only', 0, 'Try 0: $0 = 0$. It is a root as well.'], ['0 and 5', 1, 'Yes: $x(x - 5) = 0$.'], ['5 and $-5$', 0, 'Try $-5$: 25 is not $-25$.']]],
] },

{ id: 'split', t: 'When x² has a number in front', cls: ['SS1', 'SS2'], ex: [W, J], goal: 'Factorise ax² + bx + c.', b: [
  ['p', 'Now $a$ is not 1. The two numbers still add up to $b$, but this time their product is $a × c$.'],
  ['ex', 'Solve $2x^2 + 7x + 3 = 0$.', [['2x^2+7x+3=0', 'a × c = 2 × 3 = 6. Product 6, sum 7: they are 6 and 1.'], ['2x^2+6x+x+3=0', 'Split 7x with them.'], ['2x(x+3)+1(x+3)=0', 'Factor each pair.'], ['(x+3)(2x+1)=0', ''], ['x=-3 or 2x=-1', ''], ['x=-3 or x=-1/2', '']], ''],
  ['ex', 'Solve $6x^2 - x - 2 = 0$.', [['6x^2-x-2=0', 'a × c = −12. Product −12, sum −1: they are −4 and 3.'], ['6x^2-4x+3x-2=0', ''], ['2x(3x-2)+1(3x-2)=0', 'The two brackets must come out the same.'], ['(3x-2)(2x+1)=0', ''], ['x=2/3 or x=-1/2', '']], ''],
  ['ex', 'Solve $4x^2 + 10x - 6 = 0$.', [['4x^2+10x-6=0', ''], ['2x^2+5x-3=0', 'Every term divides by 2. Make it smaller first.'], ['2x^2+6x-x-3=0', 'Product −6, sum 5: they are 6 and −1.'], ['2x(x+3)-1(x+3)=0', 'Take out −1, so that the brackets match.'], ['(x+3)(2x-1)=0', ''], ['x=-3 or x=1/2', '']], ''],
  ['slip', '$-x - 3 = -1(x - 3)$', '$-x - 3 = -1(x + 3)$', 'When you take out a minus, every sign inside changes.'],
  ['ask', 'For $3x^2 - 10x + 8 = 0$, which numbers split $-10x$?', [['$-4$ and $-6$', 1, 'Yes. Product 24, sum $-10$.'], ['$-2$ and $-8$', 0, 'Their product is 16. We need $3 × 8 = 24$.'], ['$-4$ and $-2$', 0, 'Their product is 8, but $a × c$ is 24.']]],
] },

{ id: 'square', t: 'Completing the square', cls: ['SS1', 'SS2'], ex: [W], goal: 'Solve one that has no neat factors.', b: [
  ['p', 'Some equations have no whole numbers that fit. Look at a perfect square:'],
  ['m', '(x+3)^2=x^2+6x+9'],
  ['p', '9 is the square of 3, and 3 is **half of 6**. So to make $x^2 + 6x$ into a perfect square, add the square of half of 6.'],
  ['ex', 'Solve $x^2 + 6x + 1 = 0$, leaving a root in your answer.', [['x^2+6x+1=0', ''], ['x^2+6x=-1', 'Take the number to the other side.'], ['x^2+6x+9=-1+9', 'Half of 6 is 3, and 3 squared is 9. Add it to both sides.'], ['(x+3)^2=8', 'The left side is now a square.'], ['x+3=±√8', 'Take the square root. Remember ±.'], ['x=-3±√8', ''], ['x=-3±2√2', '√8 = √4 × √2 = 2√2.']], ''],
  ['p', 'If $x^2$ has a number in front, divide everything by it first.'],
  ['ex', 'Solve $2x^2 - 8x + 3 = 0$, correct to 2 decimal places.', [['2x^2-8x+3=0', ''], ['x^2-4x+3/2=0', 'Divide every term by 2.'], ['x^2-4x=-3/2', ''], ['x^2-4x+4=-3/2+4', 'Half of −4 is −2, and its square is 4.'], ['(x-2)^2=5/2', ''], ['x-2=±√2.5', ''], ['x=2±1.5811', ''], ['x=3.58 or x=0.42', '']], ''],
  ['slip', '$x^2 + 6x + 9 = -1$', '$x^2 + 6x + 9 = -1 + 9$', 'What you add on one side you must add on the other.'],
  ['ask', 'What must be added to $x^2 - 10x$ to make it a perfect square?', [['$-25$', 0, 'Half of $-10$ is $-5$, and $(-5) × (-5)$ is $+25$.'], ['25', 1, 'Yes: $x^2 - 10x + 25 = (x - 5)^2$.'], ['100', 0, 'Halve first, then square.']]],
] },

{ id: 'formula', t: 'The quadratic formula', cls: ['SS1', 'SS2'], ex: [W], goal: 'One way that always works.', b: [
  ['p', 'Complete the square once with letters, and you never need to do it again.'],
  ['ex', 'Solve $ax^2 + bx + c = 0$ for $x$.', [['ax^2+bx+c=0', ''], ['x^2+b/a x+c/a=0', 'Divide every term by a.'], ['x^2+b/a x=-c/a', ''], ['x^2+b/a x+(b^2)/(4a^2)=(b^2)/(4a^2)-c/a', 'Add the square of half of b/a to both sides.'], ['(x+b/(2a))^2=(b^2-4ac)/(4a^2)', ''], ['x+b/(2a)=±(√(b^2-4ac))/(2a)', 'Take the square root.'], ['x=(-b±√(b^2-4ac))/(2a)', '']], 'This last line is the formula. Learn it by heart.'],
  ['ex', 'Solve $2x^2 - 5x - 3 = 0$.', [['2x^2-5x-3=0', 'a = 2, b = −5, c = −3.'], ['x=(5±√(25+24))/4', '−b is 5, b² is 25, and −4ac = −4 × 2 × (−3) = +24.'], ['x=(5±√49)/4', ''], ['x=(5±7)/4', ''], ['x=12/4 or x=-2/4', 'Once with +, once with −.'], ['x=3 or x=-1/2', '']], ''],
  ['ex', 'Solve $3x^2 + 4x - 2 = 0$, correct to 2 decimal places.', [['3x^2+4x-2=0', 'a = 3, b = 4, c = −2.'], ['x=(-4±√(16+24))/6', ''], ['x=(-4±√40)/6', ''], ['x=(-4±6.3246)/6', 'Keep 4 decimal places until the end.'], ['x=2.3246/6 or x=-10.3246/6', ''], ['x=0.39 or x=-1.72', '']], 'Asked for decimal places? That is a sign that it will not factorise.'],
  ['slip', 'Dividing only the root by $2a$', 'Dividing all of $-b ± √(b^2 - 4ac)$ by $2a$', 'Draw the fraction line long enough to stand under $-b$ as well.'],
  ['ask', 'For $x^2 - 3x - 5 = 0$, what is $b^2 - 4ac$?', [['$-11$', 0, '$-4 × 1 × (-5)$ is $+20$, so it is $9 + 20$.'], ['29', 1, 'Yes: $9 + 20$.'], ['11', 0, '$b^2$ is 9, and $-4ac$ is $+20$.']]],
] },

{ id: 'disc', t: 'How many roots?', cls: ['SS2'], ex: [], goal: 'Tell the roots apart before you solve.', b: [
  ['p', 'The part under the root sign, $b^2 - 4ac$, is called the **discriminant**. It tells you what is coming.'],
  ['list', ['More than 0: two different roots. If it is a perfect square, the equation will factorise.', 'Equal to 0: the two roots are the same.', 'Less than 0: no real roots, for no real number has a negative square.']],
  ['graph', { c: [[1, -4, 3], [1, -4, 4], [1, -4, 6]], x: [-0.5, 4.5], ax: [[-1, 5, 1], [-1, 6, 1]], say: 'The curves of x² − 4x + 3, x² − 4x + 4 and x² − 4x + 6. The first cuts the x-axis twice, the second touches it once, the third never meets it.' }],
  ['p', 'The roots are where a curve meets the $x$-axis: twice, once, or not at all.'],
  ['ex', 'For what values of $k$ has $x^2 + kx + 9 = 0$ equal roots?', [['k^2-4×1×9=0', 'Equal roots: the discriminant is 0.'], ['k^2-36=0', ''], ['(k+6)(k-6)=0', ''], ['k=-6 or k=6', '']], ''],
  ['p', '**Which way shall I solve it?** Try factors first, for about a minute. If the discriminant is not a perfect square, or decimal places are asked for, use the formula. Complete the square when the question tells you to.'],
  ['ask', 'What can you say about the roots of $x^2 + 2x + 5 = 0$?', [['Two different roots', 0, '$4 - 20 = -16$. That is less than 0.'], ['Equal roots', 0, 'The discriminant would have to be 0. It is $-16$.'], ['No real roots', 1, 'Yes. $4 - 20 = -16$ is less than 0.']]],
] },

{ id: 'roots', t: 'From the roots to the equation', cls: ['SS2'], ex: [W], goal: 'Form an equation, and use the sum and the product.', b: [
  ['p', 'You know the roots. What was the equation? Go backwards.'],
  ['ex', 'Form the equation whose roots are 2 and $-5$.', [['x=2 or x=-5', ''], ['x-2=0 or x+5=0', ''], ['(x-2)(x+5)=0', ''], ['x^2+3x-10=0', 'Open the brackets.']], ''],
  ['ex', 'Form the equation whose roots are $1/2$ and $-3$, with whole numbers.', [['x=1/2 or x=-3', ''], ['2x-1=0 or x+3=0', 'x = 1/2 is the same as 2x = 1.'], ['(2x-1)(x+3)=0', ''], ['2x^2+5x-3=0', '']], ''],
  ['p', 'There is a pattern. Call the roots $α$ and $β$. Then'],
  ['m', 'α+β=-b/a', 'αβ=c/a'],
  ['p', 'and the equation can be written straight from them:'],
  ['m', 'x^2-(α+β)x+αβ=0'],
  ['ex', '$α$ and $β$ are the roots of $2x^2 - 3x - 4 = 0$. Find $α^2 + β^2$ without solving.', [['α+β=3/2', 'The sum is −b/a.'], ['αβ=-2', 'The product is c/a.'], ['α^2+β^2=(α+β)^2-2αβ', 'Because (α + β)² = α² + 2αβ + β².'], ['=(3/2)^2-2(-2)', ''], ['=9/4+4', ''], ['=25/4', '']], ''],
  ['slip', 'The sum of the roots of $x^2 - 7x + 10 = 0$ is $-7$', 'The sum is 7', 'It is $-b/a$, and $b$ is $-7$. The roots are 2 and 5.'],
  ['ask', 'The roots are 4 and $-1$. Which equation is it?', [['$x^2 - 3x - 4 = 0$', 1, 'Yes. Sum 3, product $-4$.'], ['$x^2 + 3x - 4 = 0$', 0, 'The sum is 3, so the $x$ term is $-3x$.'], ['$x^2 - 3x + 4 = 0$', 0, 'The product is $4 × (-1) = -4$.']]],
] },

{ id: 'graph', t: 'The graph of a quadratic', cls: ['SS2'], ex: [W, J], goal: 'Draw it, and read the answers off it.', b: [
  ['p', 'To draw $y = x^2 - 2x - 3$ from $x = -2$ to $x = 4$, first make a table.'],
  ['table', ['x', '-2', '-1', '0', '1', '2', '3', '4'], [['x^2', '4', '1', '0', '1', '4', '9', '16'], ['-2x', '4', '2', '0', '-2', '-4', '-6', '-8'], ['-3', '-3', '-3', '-3', '-3', '-3', '-3', '-3'], ['y', '5', '0', '-3', '-4', '-3', '0', '5']]],
  ['p', 'Plot the points and join them with one smooth curve, never with a ruler. The curve is called a **parabola**.'],
  ['graph', { c: [[1, -2, -3]], x: [-2, 4], dots: [-2, -1, 0, 1, 2, 3, 4], ax: [[-3, 5, 1], [-5, 6, 1]], say: 'The curve of y = x² − 2x − 3. It cuts the x-axis at −1 and 3, and its lowest point is (1, −4).' }],
  ['list', ['**Roots:** it cuts the $x$-axis at $-1$ and 3, so $x^2 - 2x - 3 = 0$ when $x = -1$ or $x = 3$.', '**Lowest point:** $(1, -4)$. The least value of $y$ is $-4$, when $x = 1$.', '**Line of symmetry:** $x = 1$. The curve is the same on both sides of it.', '**Crossing the other axis:** $y = -3$ when $x = 0$. That is $c$.']],
  ['p', 'If $a$ is negative the curve is upside down, and it has a highest point instead. In both cases the turning point is at'],
  ['m', 'x=-b/(2a)'],
  ['ex', 'Find the least value of $y = x^2 - 6x + 11$.', [['x=6/2', 'Here a = 1 and b = −6, so −b/(2a) = 6/2.'], ['x=3', ''], ['y=3^2-6×3+11', 'Put x = 3 in the equation.'], ['y=9-18+11', ''], ['y=2', '']], ''],
  ['p', '**One graph, many equations.** To solve $x^2 - 2x - 5 = 0$ with the same curve, make its left side look like $y$:'],
  ['m', 'x^2-2x-5=0', 'x^2-2x-3=2'],
  ['p', 'So draw the line $y = 2$ and read $x$ where it crosses the curve.'],
  ['graph', { c: [[1, -2, -3], [0, 0, 2]], x: [-2, 4], ax: [[-3, 5, 1], [-5, 6, 1]], say: 'The same curve with the line y = 2. They cross near x = −1.4 and x = 3.4.' }],
  ['p', 'They cross at about $x = -1.4$ and $x = 3.4$. The formula gives $-1.45$ and 3.45, so the reading is good.'],
  ['slip', 'Joining the points with a ruler, or drawing a flat bottom', 'One smooth curve, round at the turning point', 'Take one more value of $x$ near the turning point if you are not sure of the shape.'],
  ['ask', 'What is the line of symmetry of $y = x^2 + 8x + 1$?', [['$x = 4$', 0, 'It is $-b/(2a)$, and $b$ is 8.'], ['$x = -4$', 1, 'Yes: $-8/2 = -4$.'], ['$y = -4$', 0, 'The line goes up and down the page, so it is $x = $ a number.']]],
] },

{ id: 'words', t: 'Problems in words', cls: ['SS2'], ex: [W], goal: 'Turn a story into an equation, and choose the root that fits.', b: [
  ['list', ['Choose a letter, and say what it stands for, with its unit.', 'Write the other quantities with that letter.', 'Find the sentence that says two things are equal. That is your equation.', 'Solve it, then go back to the story. Does each root make sense?', 'Answer the question that was asked.']],
  ['ex', 'The product of two consecutive odd numbers is 63. Find them.', [['x(x+2)=63', 'The smaller is x. Odd numbers go up in twos, so the next is x + 2.'], ['x^2+2x-63=0', ''], ['(x+9)(x-7)=0', 'Product −63, sum 2.'], ['x=-9 or x=7', '']], 'If $x = 7$ they are 7 and 9. If $x = -9$ they are $-9$ and $-7$. Both pairs are odd, and both fit.'],
  ['ex', 'A lorry goes 120 km. If it went 10 km/h faster, it would take 1 hour less. Find its speed.', [['120/x-120/(x+10)=1', 'Its speed is x km/h. Time is distance ÷ speed.'], ['120(x+10)-120x=x(x+10)', 'Multiply every term by x(x + 10).'], ['1200=x^2+10x', ''], ['x^2+10x-1200=0', ''], ['(x+40)(x-30)=0', 'Product −1200, sum 10.'], ['x=-40 or x=30', '']], 'A speed cannot be negative here, so it is **30 km/h**. Check: $120 ÷ 30 = 4$ hours, and $120 ÷ 40 = 3$ hours.'],
  ['ex', 'The hypotenuse of a right-angled triangle is 13 cm. One of the other sides is 7 cm longer than the last. Find them.', [['x^2+(x+7)^2=13^2', 'Pythagoras, with the shortest side x cm.'], ['x^2+x^2+14x+49=169', ''], ['2x^2+14x-120=0', ''], ['x^2+7x-60=0', 'Divide every term by 2.'], ['(x+12)(x-5)=0', ''], ['x=-12 or x=5', '']], 'A length is not negative. The sides are **5 cm and 12 cm**.'],
  ['slip', 'Stopping at $x = 30$ or $x = -40$', 'Say which root answers the question, and why', 'Marks are given for refusing the root that makes no sense.'],
  ['ask', 'Ada is $x$ years old and her brother is 4 years younger. The product of their ages is 60. Which equation is it?', [['$x(x + 4) = 60$', 0, 'That makes the brother older.'], ['$x + (x - 4) = 60$', 0, 'That is the sum of their ages.'], ['$x(x - 4) = 60$', 1, 'Yes. It gives $x = 10$; the other root, $-6$, is no age.']]],
] },

{ id: 'both', t: 'One straight line, one curve', cls: ['SS2'], ex: [W, J], goal: 'Solve a linear and a quadratic equation together.', b: [
  ['p', 'Two equations, two letters. Use the **linear** one to replace a letter in the other.'],
  ['ex', 'Solve $y = x + 5$ and $y = x^2 - 3x$.', [['x^2-3x=x+5', 'Both are equal to y.'], ['x^2-4x-5=0', ''], ['(x-5)(x+1)=0', ''], ['x=5 or x=-1', '']], 'Put each in $y = x + 5$. The answers are $x = 5, y = 10$ and $x = -1, y = 4$.'],
  ['graph', { c: [[1, -3, 0], [0, 1, 5]], x: [-2, 5.5], ax: [[-3, 7, 1], [-4, 14, 2]], say: 'The curve y = x² − 3x and the line y = x + 5. They cross at (−1, 4) and (5, 10).' }],
  ['p', 'The answers are where the line crosses the curve. Two crossings, two answers.'],
  ['ex', 'Solve $y - x = 1$ and $x^2 + y^2 = 25$.', [['x^2+(x+1)^2=25', 'From the first, y = x + 1. Put it in the second.'], ['x^2+x^2+2x+1=25', ''], ['2x^2+2x-24=0', ''], ['x^2+x-12=0', ''], ['(x+4)(x-3)=0', ''], ['x=-4 or x=3', '']], 'With $y = x + 1$: $x = -4, y = -3$ or $x = 3, y = 4$.'],
  ['slip', '$x = 5$ or $-1$, and $y = 10$ or 4', '$x = 5, y = 10$ or $x = -1, y = 4$', 'Keep the pairs together. $x = 5$ with $y = 4$ is not an answer.'],
  ['ask', 'You found $x = 2$ for $y = 3x - 1$ and $y = x^2 + 1$. What is $y$?', [['5', 1, 'Yes: $3 × 2 - 1 = 5$, and $2^2 + 1 = 5$.'], ['7', 0, '$3 × 2 = 6$, then take away 1.'], ['3', 0, 'Put $x = 2$ in $y = 3x - 1$.']]],
] },
] };
