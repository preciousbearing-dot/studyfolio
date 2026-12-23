export const PART = [
{ t: 'What it means', s: [
 ['Hey, you. Come, sit down. Today we are starting something sweet: quadratic equations.', ['t','Quadratic equations','v']],
 ['The name sounds big, abi? But the meaning is small. A quadratic equation is an equation where the highest power of the unknown is 2.', ['t','highest power: 2']],
 ['Like this one. $x^2 + 3x = 40$.', ['w','x^2+3x=40']],
 ['See that small 2 on top of $x$? That is the whole secret.', ['o','x^2','v']],
 ['If the highest power is 1, no. If it is 3, no. Only 2.', ['t','not 1, not 3','p']] ] },
{ t: 'Where it came from', s: [
 ['Small gist before we continue. The word comes from quadratus, a Latin word. It means made square.', ['r','x','x','x²']],
 ['Because $x$ times $x$ is the area of a square whose side is $x$.', ['w','x×x=x^2','v']],
 ['And people have been solving these things for almost 4 thousand years. In Babylon, in the land we now call Iraq, they wrote them on clay tablets. No calculator, no paper. Just wet clay!', ['t','Babylon, about 1800 BC']],
 ['Then, about 12 hundred years ago in Baghdad, a scholar called al-Khwarizmi wrote a book that shows how to solve them. One word in its title, al-jabr, gave us the word algebra.', ['t','Baghdad, about AD 820'], ['t','al-jabr: algebra','m']],
 ['So when you solve one today, you are joining a very old gang.'] ] },
{ t: 'A garden and a fence', s: [
 ['Now, real life. You have 40 metres of fence, and you want a garden of exactly 96 square metres. What should the sides be?', ['t','fence: 40 m'], ['t','area: 96 m²']],
 ['Think small. The four sides use all 40 metres. So one length and one width together use half of it. That is 20.', ['t','length + width = 20','m']],
 ['Call the width $x$. Then the length is what is left. $20 - x$.', ['r','20 − x','x','96 m²']],
 ['Length times width is the area.', ['w','x(20-x)=96']],
 ['Open the bracket, gently. $x$ times 20 is $20x$, and $x$ times $x$ is $x^2$.', ['w','20x-x^2=96']],
 ['Look at that $x^2$! Our garden just turned into a quadratic equation. Nobody forced it.', ['o','x^2','v']] ] },
{ t: 'Put it in order', s: [
 ['Let us arrange it well. We like everything on one side, and 0 on the other.', ['w','ax^2+bx+c=0']],
 ['Take $20x$ from both sides, then add $x^2$ to both sides. Now 0 is alone.', ['w','20x-x^2=96'], ['w','x^2-20x+96=0','v']],
 ['$a$ is the number with $x^2$, so $a$ is 1. $b$ is the number with $x$, so $b$ is $-20$. And $c$ stands alone, so $c$ is 96.', ['w','a=1, b=-20, c=96','m']],
 ['Please, my dear, that minus belongs to the 20. Do not leave it behind. Plenty people lose marks there.', ['u','b=-20','p']] ] },
{ t: 'When is it solved?', s: [
 ['What we are looking for is called a root. It is a number that makes the equation true.', ['w','x^2-20x+96=0']],
 ['Let us try 8. 8 squared is 64. 20 times 8 is 160. 64 take away 160, plus 96, is 0. It works!', ['w','64-160+96=0','m'], ['v','64-160+96=0','m']],
 ['So one side is 8 metres, and the other is 20 take away 8, which is 12. And 8 times 12 is 96. Perfect garden!', ['w','8×12=96','m']],
 ['But wait o. I only guessed that 8. In the exam, nobody will whisper 8 into your ear.', ['t','but 8 was only a guess','p']],
 ['So how do we find it ourselves, without guessing? One small fact about 0 opens everything. Come to the next part, let me show you.', ['t','next: the secret of 0','v']] ] },
];
