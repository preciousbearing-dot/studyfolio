/* The basics at the board (0.27.0): what a lesson leans on, said once and used by every lesson. Each board is one quick revision that stands by itself:
   a lesson asks for it by its number ('basic.signs.3', engine/basics.js), and the Classroom plays them all, one after the other. The reading of the
   same parts is engine/lessonbasic.js. As in boardquad.js, a change to what she says means recording that part again.
   Owing and having is one picture for signs, the scale is one picture for crossing over: they are kept the same everywhere. */
export const BOARDS = {

signs: [
  { t: 'Owing and having', s: [
    ['[warm, quick help for a friend] Okay, a quick one on signs. Think of money, {#|owing and having}. Plus is money you have, and minus is money you owe.'],
    ['[easy, telling a tiny story] {3-5|Three minus five}. You have three naira, and you owe five. Pay the three, and you still owe two. So it {=-2|is minus two}.', ['w', '3-5=-2']],
    ['[easy, building it up] {-4-5|Minus four, minus five}. You owe four, then you owe five more. So altogether, {=-9|minus nine}.', ['w', '-4-5=-9']],
    ['[pleased] And {-2+6|minus two plus six}. You owe two, but you have six. Pay your debt, and what is left {=4|is four}.', ['w', '-2+6=4']],
    ['[landing it, clear] So, {same signs: add|same signs, add them}, and keep that sign. {different: take away|Different signs, take away}, and the bigger one gives its sign.', ['t', 'same signs: add', 'm'], ['t', 'different: take away', 'm']],
  ] },
  { t: 'Minus times plus', s: [
    ['[curious, warm] Why does {#|minus times plus} give a minus? Look. {-2×3|Minus two, times three}. It only means minus two, three times.', ['w', '-2×3']],
    ['[clear, saying it as she writes it] {-2-2-2|Minus two, minus two, minus two}. That {=-6|is minus six}.', ['w', '-2-2-2=-6']],
    ['[playful, with money] If you owe two naira to three people, you owe six. So {-2×3|minus two times three} {=-6|is minus six}.', ['w', '-2×3=-6', 'm']],
    ['[sure of it] Turn it round, {3×(-2)|three times minus two}, and it {=-6|is minus six} again. One minus, and the answer is {|minus}. Always.', ['w', '3×(-2)=-6', 'm'], ['o', '=[-6]', 'p']],
  ] },
  { t: 'Minus times minus', s: [
    ['[lowering her voice, a small mystery] Now the one that surprises everybody. {#|Minus times minus} gives plus. Do not just cram it. Follow this pattern with me.'],
    ['[clear, saying it as she writes it] {-2×2|Minus two times two} {=-4|is minus four}. {-2×1|Minus two times one} {=-2|is minus two}. {-2×0|Minus two times zero} {=0|is zero}.', ['w', '-2×2=-4'], ['w', '-2×1=-2'], ['w', '-2×0=0']],
    ['[pointing, a pattern] See the answers? {|Minus four}, {|minus two}, {|zero}. They go up by two each time. So the next one must go up by two as well.', ['p', '=[-4]', '', '-2×2=-4'], ['p', '=[-2]', '', '-2×1=-2'], ['p', '=[0]', '', '-2×0=0']],
    ['[delighted] {-2×(-1)|Minus two times minus one} {=2|is two}. Plus two! There it is.', ['w', '-2×(-1)=2', 'm']],
    ['[landing it] So {-2×(-3)|minus two times minus three} {=6|is six}. And {(-3)^2|minus three, squared}, {=9|is nine}, never minus nine. Two minuses make a plus.', ['w', '-2×(-3)=6', 'm'], ['w', '(-3)^2=9', 'm']],
  ] },
],

order: [
  { t: 'Which one comes first?', s: [
    ['[warm, organised] When a line is mixed up, {#|which one comes first}? BODMAS! {brackets, powers|Brackets, then powers}. {times, divide|Then times and divide}. {plus, minus|And last, plus and minus}.', ['t', 'brackets, powers', 'v'], ['t', 'times, divide', 'v'], ['t', 'plus, minus', 'v']],
    ['[clear, saying it as she writes it] Try this. {5^2|Five squared}, {-4×2×3|minus four times two times three}.', ['w', '5^2-4×2×3']],
    ['[quick and light, working at the side] Power first. {5^2|Five squared} {=25|is twenty five}. Then the times. {4×2×3|Four times two times three} {=24|is twenty four}.', ['k', '5^2=25'], ['k', '4×2×3=24']],
    ['[happy, certain] And the minus comes last. {25-24|Twenty five minus twenty four} {=1|is one}.', ['w', '25-24=1', 'm']],
    ['[serious but kind] One more thing. When it is only plus and minus, go from left to right. {8-5+2|Eight minus five plus two}. Eight take away five is three, plus two, {=5|is five}. Not one!', ['w', '8-5+2=5', 'm']],
  ] },
  { t: 'The bracket matters', s: [
    ['[lowering her voice, a warning between friends] Be careful here, because {#|the bracket matters}. {(-5)^2|Minus five in a bracket, squared}. Everything inside is squared.', ['w', '(-5)^2']],
    ['[clear, saying it as she writes it] So it is {-5×(-5)|minus five times minus five}, and that {=25|is twenty five}.', ['w', '-5×(-5)=25', 'm']],
    ['[careful, making sure she sees it] But with {|no bracket}, only the five is squared, and the minus just waits. So this one {=-25|is minus twenty five}.', ['w', '-5^2'], ['w', '=-25', 'p']],
    ['[warm] So when the number you put into a sum is negative, put it in a bracket. It will save you every time.'],
  ] },
],

brackets: [
  { t: 'Open a bracket', s: [
    ['[warm, quick help for a friend] Let us {#|open a bracket}. {3(x+4)|Three, into x plus four}. The three outside must greet everybody inside.', ['w', '3(x+4)']],
    ['[clear, saying it as she writes it] {3×x|Three times x} {=3x|is three x}. {3×4|Three times four} {=12|is twelve}. So it {=3x+12|is three x plus twelve}.', ['k', '3×x=3x'], ['k', '3×4=12'], ['w', '=3x+12', 'm']],
    ['[careful, clear] With a minus, be careful. {-2(x-3)|Minus two, into x minus three}, {=-2x|is minus two x}, {+6|plus six}. Because minus times minus is plus.', ['w', '-2(x-3)=-2x+6', 'm']],
    ['[quick, sure of it] And if it is a letter outside, {x(20-x)|x, into twenty minus x}, that {=20x|is twenty x}, {-x^2|minus x squared}. Because x times x is x squared.', ['w', 'x(20-x)=20x-x^2', 'm']],
  ] },
  { t: 'Two brackets', s: [
    ['[warm, inviting] Now {#|two brackets}. {(x+2)|x plus two}, {(x+5)|times x plus five}. Each one in the first bracket must greet each one in the second.', ['w', '(x+2)(x+5)']],
    ['[quick and light, working at the side] {x×x|x times x} {=x^2|is x squared}. {x×5|x times five} {=5x|is five x}. {2×x|Two times x} {=2x|is two x}. {2×5|Two times five} {=10|is ten}.', ['k', 'x×x=x^2'], ['k', 'x×5=5x'], ['k', '2×x=2x'], ['k', '2×5=10']],
    ['[clear, saying it as she writes it] So we have {=x^2|x squared}, {+5x|plus five x}, {+2x|plus two x}, {+10|plus ten}.', ['w', '=x^2+5x+2x+10']],
    ['[happy, landing it] Five x and two x is seven x. So, {=x^2|x squared}, {+7x|plus seven x}, {+10|plus ten}. Four greetings, always four!', ['w', '=x^2+7x+10', 'm']],
  ] },
  { t: 'A bracket, squared', s: [
    ['[warm] What about {#|a bracket, squared}? {(x+3)^2|x plus three, all squared}. It means the same bracket, two times.', ['w', '(x+3)^2']],
    ['[clear, saying it as she writes it] So {=(x+3)|x plus three}, {(x+3)|times x plus three}. And that {=x^2|is x squared}, {+3x|plus three x}, {+3x|plus three x}, {+9|plus nine}.', ['w', '=(x+3)(x+3)'], ['w', '=x^2+3x+3x+9']],
    ['[happy, certain] Which is {=x^2|x squared}, {+6x|plus six x}, {+9|plus nine}.', ['w', '=x^2+6x+9', 'm']],
    ['[serious but kind] Look at {|this six x} in the middle. People always forget it, and write only x squared plus nine. Not you!', ['o', '6x', 'p']],
  ] },
],

factors: [
  { t: 'What is common?', s: [
    ['[warm, quick help for a friend] {#|What is common?} It is only opening a bracket, going backwards. {3x+12|Three x plus twelve}. What can divide both of them?', ['w', '3x+12']],
    ['[clear, saying it as she writes it] Three! So the three comes out, and we write what is left. {=3|Three}, {(x+4)|into x plus four}.', ['w', '=3(x+4)', 'm']],
    ['[proving it, quick] Open it again to check. {3×x|Three times x} {=3x|is three x}, and {3×4|three times four} {=12|is twelve}. Correct!', ['k', '3×x=3x'], ['k', '3×4=12']],
    ['[sure of herself] A letter can be common too. {3x^2-12x|Three x squared minus twelve x}. Both of them have three x inside. So {=3x|three x}, {(x-4)|into x minus four}.', ['w', '3x^2-12x'], ['w', '=3x(x-4)', 'm']],
  ] },
  { t: 'When a bracket is common', s: [
    ['[strategic, warm] Sometimes {#|a whole bracket is common}. {x(x+3)|x, into x plus three}, {+4(x+3)|plus four, into x plus three}.', ['w', 'x(x+3)+4(x+3)']],
    ['[convincing, a clever picture] Pretend that bracket is a bag of rice. {|x bags here}, and {|four bags there}. How many bags altogether? x plus four bags!', ['p', 'x[(x+3)]'], ['p', '4[(x+3)]']],
    ['[happy, landing it] So it {=(x+3)|is x plus three}, {(x+4)|times x plus four}. The bag, and how many bags. That is all!', ['w', '=(x+3)(x+4)', 'm']],
  ] },
  { t: 'Bring out a minus', s: [
    ['[careful, warm] Sometimes we need to {#|bring out a minus}. {-x-3|Minus x, minus three}. Bring out minus one, and every sign inside flips.', ['w', '-x-3']],
    ['[clear, saying it as she writes it] So it is {=-1|minus one}, {(x+3)|into x plus three}.', ['w', '=-1(x+3)', 'm']],
    ['[proving it, quick] Check it. {-1×x|Minus one times x} {=-x|is minus x}. {-1×3|Minus one times three} {=-3|is minus three}. We are back where we started!', ['k', '-1×x=-x'], ['k', '-1×3=-3']],
  ] },
],

move: [
  { t: 'Cross over, change the sign', s: [
    ['[warm, quick help for a friend] Why do we say {#|cross over, and change the sign}? {x+5|x plus five} {=8|equals eight}. An equation is like a scale. The two sides balance.', ['w', 'x+5=8']],
    ['[convincing, step by step] I want x alone, so I take five away from this side. But then I must take five away from the other side too. {x+5-5|x plus five minus five} {=8-5|equals eight minus five}.', ['w', 'x+5-5=8-5']],
    ['[happy, certain] {x=8-5|x is eight minus five}. So {x=3|x is three}.', ['w', 'x=8-5'], ['w', 'x=3', 'm']],
    ['[pointing it out, clever] You see? It was {|plus five here}, and it became {|minus five there}. Nobody did magic. We did the same thing to both sides.', ['p', '[+5]', '', 'x+5=8'], ['p', '[-5]', '', 'x=8-5']],
    ['[quick] And a minus crosses over as a plus. If {x-2=0|x minus two is zero}, then {x=2|x is two}.', ['w', 'x-2=0'], ['w', 'x=2', 'm']],
  ] },
  { t: 'Times becomes divide', s: [
    ['[warm, quick help for a friend] Another way to cross over: {#|times becomes divide}. {2x|Two x} {=3|equals three}. That means two times x. So how do we get x alone?', ['w', '2x=3']],
    ['[clear, saying it as she writes it] So divide both sides by two. The two goes away from the left, and {x|x} {=3/2|is three over two}.', ['w', 'x=3/2', 'm']],
    ['[quick, sure of it] It works the other way too. {x/4|x over four} {=5|equals five}. Now multiply both sides by four. {x=5×4|x is five times four}, and {x=20|x is twenty}.', ['w', 'x/4=5'], ['w', 'x=5×4'], ['w', 'x=20', 'm']],
    ['[warm, landing it] Whatever you do to one side, do it to the other side. That is the whole law.'],
  ] },
],

frac: [
  { t: 'Multiply fractions', s: [
    ['[warm, quick help for a friend] To {#|multiply fractions} is the easy one. Top times top, bottom times bottom. {2/3|Two over three}, {×4/5|times four over five}, {=8/15|is eight over fifteen}.', ['w', '2/3×4/5=8/15', 'm']],
    ['[clear, saying it as she writes it] And "half of" something is only a half, times it. So {1/2×6|half of six} {=3|is three}.', ['w', '1/2×6=3', 'm']],
    ['[sure of herself] Letters do the same thing. {1/2×b/a|Half of b over a}. One times b is b. Two times a is two a. So it {=b/(2a)|is b over two a}.', ['w', '1/2×b/a=b/(2a)', 'm']],
  ] },
  { t: 'Same bottom first', s: [
    ['[warm, organised] To add or take away fractions, they need {#|the same bottom first}. {4-3/2|Four minus three over two}. Turn the four into halves.', ['w', '4-3/2']],
    ['[quick and light, working at the side] One is two halves, so {4|four} {=8/2|is eight over two}.', ['k', '4=8/2']],
    ['[clear, saying it as she writes it] So we have {=8/2|eight over two}, {-3/2|minus three over two}. Same bottom, so take the tops. {=5/2|Five over two}.', ['w', '=8/2-3/2'], ['w', '=5/2', 'm']],
    ['[clear, building it up] And if the bottoms are different? {1/2+1/3|A half plus one over three}. Two and three can both go into six. So {=3/6|three over six}, {+2/6|plus two over six}, {=5/6|is five over six}.', ['w', '1/2+1/3'], ['w', '=3/6+2/6'], ['w', '=5/6', 'm']],
  ] },
  { t: 'Clear the fractions', s: [
    ['[relaxed, saving her friend some stress] Fractions inside an equation? We can {#|clear the fractions}. {x/2|x over two}, {+x/3|plus x over three}, {=5|equals five}.', ['w', 'x/2+x/3=5']],
    ['[strategic, step by step] Two and three both go into six. So multiply everything by six, every single thing. Six divided by two is three. Six divided by three is two. And six times five is thirty.'],
    ['[clear, saying it as she writes it] So {3x|three x}, {+2x|plus two x}, {=30|equals thirty}. No more fractions!', ['w', '3x+2x=30']],
    ['[happy, certain] {5x|Five x} {=30|equals thirty}, and {x=6|x is six}.', ['w', '5x=30'], ['w', 'x=6', 'm']],
  ] },
],

roots: [
  { t: 'Why plus or minus?', s: [
    ['[curious, warm] {#|Why plus or minus?} Look at this. {x^2|x squared} {=9|equals nine}. Which number, times itself, gives nine?', ['w', 'x^2=9']],
    ['[quick and light, working at the side] {3×3|Three times three} {=9|is nine}. But wait. {-3×(-3)|Minus three times minus three} {=9|is nine too}!', ['k', '3×3=9'], ['k', '-3×(-3)=9']],
    ['[landing it] So there are two answers. {x=3|x is three}, {or x=-3|or x is minus three}. And the short way to write both of them {x=±3|is plus or minus three}.', ['w', 'x=3 or x=-3', 'm'], ['w', 'x=±3', 'm']],
    ['[careful, a small secret] But root nine by itself, {√9|root nine}, {=3|is three} only. It is x squared that brings in the second answer.', ['w', '√9=3', 'v']],
  ] },
  { t: 'Break a root', s: [
    ['[warm, inviting] Let us {#|break a root}. {√8|Root eight}. Look for a square number hiding inside the eight.', ['w', '√8']],
    ['[quick, sure of it] {4×2|Four times two} {=8|is eight}, and four is a square. So {=√4|root four}, {×√2|times root two}.', ['k', '4×2=8'], ['w', '=√4×√2']],
    ['[happy, certain] Root four is two. So it {=2√2|is two root two}.', ['w', '=2√2', 'm']],
    ['[clear, saying it as she writes it] One more. {√50|Root fifty} {=√25×√2|is root twenty five times root two}. And that {=5√2|is five root two}. Always take the biggest square you can find.', ['w', '√50=√25×√2'], ['w', '=5√2', 'm']],
  ] },
],

};
