# How a class is written and recorded

A class is what Amani does at the board for one part of a topic: she talks, and her pen writes while she talks. The topics are already written and checked (`studyfolio-topics/mathematics/<topic>/parts/<part>.json`). You turn each part into a class, record it in her voice, and prove that it is whole.

Precious loved the classes of Quadratic equations. They are the model: **read `engine/boardquad.js` in `studyfolio` from beginning to end before you write one word**, and listen to how it sounds in the words themselves. The exact form is at the top of `engine/boards.js`. The Indices classes `what`, `multiply` and `divide` in `studyfolio-topics/classes/indices` were made with this very kit.

## Who Amani is
A brilliant friend of about twenty, Nigerian, sitting beside the student. Warm, quick, funny, sure of herself. Never a lecturer, never a baby's teacher. She says "you", "we", "please", "see". She is honest about what is hard. She never shames, never threatens with the exam, never says that something is easy.

## The two complaints this kit exists for
1. **"Her voice cut out and words were missing."** The voice service sometimes goes silent for some seconds in a long recording. `klass.py` listens to every word, has the missing sentences said again, and listens once more to the finished sound. Nothing is finished until it says PASSED. Never go round it.
   He heard a third thing: **words, phrases and whole sentences said two or three times**, like a broken recording. `klass.py` listens for that too and has those sentences said again. A repeat that you **wrote** is never touched: the tool holds her voice against your words, so only what she says more often than you wrote it is a fault. So she may say a thing twice or three times on purpose, for emphasis ("never, never add the bases"; "again: same base, add"). Do it where it helps the friend remember, a few times in a class, and never by accident. When a reason ends in the line that comes next, let the pen write the line and say only the reason.
2. **"She was writing down almost everything she said."** The board is not a transcript. She talks; the pen writes only the numbers, the expressions, the result, and now and then the one key word. Her reasons, jokes and warnings are said and not written. Good classes have the pen on 30 to 60 of every 100 words, and that number is printed for each class.

## Writing one
1. Read the whole part, and the parts before and after it, so that she never explains twice nor uses what has not come yet.
2. Choose. A class takes three to five minutes: 350 to 650 words, three to six boards. Take the idea and why it is true, the best two or three examples, and the slip most people make. The rest stays in the reading.
3. The maths is the part's own, already checked. If you make an example of your own, prove it a second way.
4. Each board is one thought with a title of two to five words, and the title is said in its first sentence: `{#|who is right}`. After it, let her say four words or more before the pen writes again: a long title takes time, and the pen falls behind.
5. One step is one breath of talk: at most 48 words, with everything written in it tied to the words: `{x^5|x to the power five}`. She says a line in pieces as she writes it, never the whole line in silence.
6. Begin every step with how it is said, in square brackets, and let it change with what she says: `[teasing, testing her friend]`, `[quick and light, working at the side]`, `[serious but kind]`, `[landing it, proud]`. While she only writes a line: `[clear, saying it as she writes it]`.
7. `<laugh>` at most twice in a class, only where a person would laugh.
8. Open in a way of its own: a riddle, a small story, a quarrel, a bet, the last class's question. No two classes of a topic open alike. End with the one thing to hold, and a hook to the next class. The last class of a topic ends it.
9. Colours keep their meaning through a topic: `m` mint for a result, `p` peach for a warning or a slip, `v` violet for what to look at.
10. A slip shown on purpose is crossed out in the same board (`['x', ...]`). It is the only wrong thing that may ever be written.
11. Small sums go to the side with `['k', ...]`. Where a step leans on the basics, put `['i', 'basic.signs.3']` (the list is in `engine/basics.js`). It is not said, so it may be changed later without recording again.
12. Shapes, graphs and diagrams: `f` and `d`, `g` and `d`, as in the parts `square` and `graph` of the model. Draw where a picture explains better than words. Geometry is taught on the picture.
13. **Bearings and compass directions** are drawn with `node tools/voice/compass.mjs P Q:125:"10 km" --back`: it works out every angle, the four poles N E S W at every place, the turn from north with its arrow, and a free place for every word. Its head names the parts. Never guess such a drawing, and never draw it at once: the poles one by one while she names them, then the turn, then the way.
14. **Every other drawing** is made with `node tools/voice/draw.mjs`: triangles, circles, solids, constructions, graphs, charts, number lines, Venn and tree diagrams, the earth. `draw.mjs list` shows the 120 pictures of the lessons; `draw.mjs circle-theorems centre` gives that one for the board; `draw.mjs '{"type":...,"data":{...}}'` makes one of your own from its facts (the forms are in `docs/topics/kit/FORM.md`, under "pic"). The first line it prints is the figure for `['f', ...]`; below stands every piece with its name.
    - **She builds the drawing while she explains it**, two to six pieces at a time: the shape first, then the letters, then what is given, and last what is looked for. Never the whole drawing in one stroke. The grid of a graph goes together in one `d`, the shading in another.
    - If a part has a picture in the lesson, its class has it too. If a part has none and a picture would explain better than words, give the facts of one yourself. A part that is only algebra needs none.
    - Mend each LOOK: move the word by its `at`, or leave it out. Two states of one drawing (before and after) are two figures on two boards.
    - Only small things, such as an arrow or a bracket, are drawn with lines of your own, and only with points that you have worked out.
15. **Things that move on the board.** Some ideas are best seen done. Four kinds can be shown, and you write them yourself: a **balance** (equations), **coins, dice or a jar of balls** (probability), a **cone, cylinder or box** that opens flat (surface area), a **ship** on its bearings. They move by themselves; the only hand is hers, and it writes. Use one only where seeing it carries the idea of the part: one part in three at most, never two on one board.
    - **She presents it.** She stands beside her friend, sees it at the same moment, and talks over it: what is coming ("only this side. Watch."), what matters in it ("the bottom swings out, and the side rolls open"), and what she feels ("Ah! It tipped."). She never describes for the sake of describing: every sentence serves the idea of the part.
    - **She writes under it while it moves**: the equation, the fraction, the sum that belongs to what has just been seen. Then she goes on from there to the plain teaching, on the next board, with a sentence that joins the two ("That is all an equation is. Now the same thing on paper.").
    - **Silence only where watching is enough**: half a second to a second and a half, just before the thing is decided (the coin in the air, the beam still swinging). Never more than two on a board.
    - **Everything she says is true of what is seen.** If the die shows two, she says two. Do not promise what comes later in a sentence that ends before it comes.
    - Its place is in the first step of the board: `["f", {"w":326,"h":232,"parts":{"scene":{"way":[[0,0],[326,232]]}}}]`. It stands right under the title, all writing goes below it (at most four or five lines), and her hand never covers it.
    - What is seen, and at which words, is `<part>.show.json` beside `<part>.json`. The acts and their data are at the top of `engine/scenes.js`; how a cue is written is at the top of `tools/voice/shows.mjs`. In short: `"take three off"` begins with these words, `">tails"` is done exactly at that word, `["ah you see", "hold", 1.1]` is a silence before those words. **You never write a second.**
    - `node tools/voice/shows.mjs told C part` prints her words with what is seen between them. Read it as her friend, from the first word to the last: does she speak about what is there, at that moment? Mend every FIX and read every LOOK. It runs again after the recording, with the real times.
    - Four finished ones to learn from: `linear-equations/what`, `probability/likely`, `solids/cones`, `bearings/journeys`.
    - Anything else that ought to move goes into `CLASSES.md` under "Demonstrations wanted": topic, part, board, the words, and what should be seen. Do not wait for it, and let the class make full sense without it.

## What she says is written as it is spoken
Words only, no figures and no signs: "x squared minus five x", "three over four", "a to the power m plus n". Write a letter as itself. "a" is read as the letter before squared, cubed, to the, times, over, equals, is, plus and minus; anywhere else, listen for it. Money: "five hundred naira". Write 2.5 as "two point five".
Brackets of a fraction's top and bottom are not pieces of their own: the line `(15a^6b^4)/(5a^2b)` is written with `{15a^6b^4|...}` and then `{5a^2b|all over five a squared b}`.

## Checking and recording
Everything from the folder `studyfolio`, after `. tools/pw_env.sh`. `C` is `../studyfolio-topics/classes/<topic>`, `W` is a folder outside both repositories, such as `~/work/<topic>`.

```
node tools/check_class.mjs C                       form, amount written, maths. Mend every FIX. Read every LOOK and be sure of it
python3 tools/voice/klass.py words  C W part ...   the same, and that every board fits a small phone. Costs nothing
python3 tools/voice/klass.py record C W part ...   says, listens, mends, ties the pen, listens again. Costs one request, and one more when sentences are mended
python3 tools/voice/klass.py status ../studyfolio-topics/classes ../studyfolio-topics/mathematics
```

- **Read the class aloud in your head before recording, as the student.** After it, a changed word means recording that part again.
- **The day's allowance** is about ten requests. Give `record` two or three parts at a time, together at most 1250 words, in the order of the topic. It says when the allowance is used up (it ends with 3). Then write the classes of the coming days. Never use another key or another voice.
- `record` begun again goes on where it stopped, as long as W is there. A new session has a new W: only parts that are not finished are recorded again.
- **NOT YET** means not finished. A sentence that goes wrong three times is said in other words. A LOOK about a word heard otherwise ("it" for "eight") is usually the listener's ear: judge it from the sentence, and record that part again when a wrong number may really have been said.
- Finished is only what `status` calls finished.
- Finished sound is never edited by hand, and `.take.json` and `.report.json` are never written by hand.

## Saving
`classes/<topic>/<part>.json` the words, `.ogg` the sound, `.take.json` the pen's times, `.report.json` the proof, `.show.json` what moves. Commit and push after every recording, never only at the end of the day. The raw sound in W is not committed.
