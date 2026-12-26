# The form of a topic pack

Data only, in JSON. Never code, HTML, LaTeX or pictures. The app sets the type and draws the pictures. The checker reads exactly this form.

A pack is a folder, `mathematics/<topic id>/`, with:

- `plan.json`: the card, the promises, the question map, the parts and the test.
- `parts/<part id>.json`: one file for each part.
- `questions/<kind id>.json`: a list of questions for each kind, and `questions/new.json` for the new situations.

Where only one file can be handed over, it is `{ "plan": {...}, "parts": [...], "questions": [...] }`.

## Writing maths

- In sentences, maths stands between two $: `$x^2 - 7x + 10 = 0$`.
- A power without brackets is one number or one letter: `2^12` is 2 to the 12, `a^nb^n` is aⁿbⁿ. Anything longer stands in brackets: `x^(2n)`.
- In lines of working (`m`, `ex`, `steps`) and in questions and answers there are **no** $ signs.
- Powers: `x^2`, `x^(m+n)`, `27^(2/3)`, `2^(-3)`. Fractions: `3/4`, `(x+1)/(x-2)`. Roots: `√50`, `√(x+1)`. Logarithms: `log_2(8)`, and one over another `log(8)/log(2)`. A bar number is the figure and the mark U+0305: `2̅.5386`, in words, in working and in answers. Times is `×`, never `*`. Also `±`, `≤`, `≥`, `≠`, `∩`, `∪`, `π`, `₦`.
- Two answers: `x = 2 or x = 5`. A pair: `x = 2, y = 3`.
- In words, `**so**` is strong. No dashes (— or –) in sentences: a comma or a full stop does it. A minus sign belongs inside $...$.

## plan.json

```
{ "id": "indices", "topic": "Indices", "subject": "Mathematics", "classes": ["SS1"], "term": "First term",
  "exams": [{ "exam": "JAMB", "line": "the words of the syllabus", "source": "https://..." }],
  "needs": [{ "id": "basic.frac", "where": "Fractional powers, step 2" }],
  "promises": [{ "id": "p1", "t": "Solve an equation with the unknown in the power." }],
  "parts": [{ "id": "neg", "t": "Negative powers" }],
  "map": [{ "id": "negval", "kind": "Work out a negative power of a number", "part": "neg", "promise": "p1", "hard": "The minus turns it over, it does not make it negative" }],
  "test": ["negval-3"],
  "sources": [{ "for": "the history in part 1", "url": "https://..." }] }
```

- `exams`: WAEC, NECO or JAMB, and only with a syllabus line you have really read.
- `needs`: earlier topics by their id, or one of the basics: `basic.signs`, `basic.order` (BODMAS), `basic.brackets`, `basic.factors`, `basic.move` (crossing over), `basic.frac`, `basic.roots`.
- `parts`: in the order they are read. A part's id is small letters only.
- `map`: every kind of question. Each belongs to a part that teaches it and to a promise it proves.
- `test`: ids of questions that together touch every kind.

- `form`: the number of this form, `1`. It may be left out while it is 1. If this file one day says 2, older packs keep working: the app lifts them.
- The **version** of a topic is not written by you. The app's release tool counts it when the topic is given out.

## After a topic has been given out

Learners then have it on their phones, and may have read parts and solved questions. A topic can still be put right at any time, and theirs is replaced by itself. What they did hangs on the ids, so:

- Better words, a corrected answer or a mended step keep their ids. If an answer was wrong, correct it under the same id: the app gives the learner the right one and marks the question again.
- Never give an old id to another question or part.
- A part or a question that takes the place of an old one says so: `"was": ["old-id"]`.
- Say in one sentence, for the learner, what changed.

## parts/&lt;id&gt;.json

`{ "id": "neg", "t": "Negative powers", "goal": "One sentence: what this part gives.", "b": [ blocks ] }`

| Block | What it is |
|---|---|
| `["p", "words"]` | A paragraph. Short |
| `["m", "line", "line"]` | Maths standing alone |
| `["list", ["words", "words"]]` | A list |
| `["ex", "question", [["line", ""], ["line", "why"]], "words after"]` | A worked example. The first line is where we start, and only its why may be "". Every line after it has its why: what was done to make it |
| `["slip", "the wrong way", "the right way", "why it is wrong"]` | A mistake many make |
| `["ask", "question", [["choice", 0, "what went wrong"], ["choice", 1, "why it is right"]]]` | A quick check. One choice is right (1). Move the right one about |
| `["table", ["head", "head"], [["cell", "cell"]]]` | A table |
| `["graph", { "c": [[1, -2, -3]], "x": [-2, 4], "ax": [[-2, 4, 1], [-5, 6, 1]], "dots": [1], "say": "what to see" }]` | Curves of y = ax² + bx + c only, as [a, b, c] |
| `["pic", { "type": "pie", "data": {...}, "say": "what to see in it" }]` | Any other picture, as facts. The app draws it |
| `["key", "one sentence to remember"]` | Always the last block, and only one |

Every type of `pic`, with what it takes, is under "The pictures" below.

## The pictures

A picture is facts, never a drawing: `["pic", { "type": ..., "data": {...}, "say": "what to see in it" }]`. The app works out every place, and the checker draws it with the same code. **A number that does not agree with the drawing is refused**, and the checker says what it would be. `say` stands under the picture and is read out to who cannot see it.

- Corners and places have one capital letter each. `"AB"` is a line, `"ABC"` the angle at B; `"B"` alone will do when only two lines meet there.
- Write a length or an angle as the learner should read it: `"5 cm"`, `"60°"`, `"x"`. Where a letter stands and the drawing must still be right, give the real size as well: `"true": { "AC": "7 cm" }`. When too little is known, the picture says "Not drawn to scale" by itself.
- Any shape may also have: `"points": { "D": ["foot", "A", "BC"] }` (others: `["mid", "BC"]`, `["on", "BC", 0.4]`, `["meet", "AC", "BD"]`, `["bisector", "BAC"]`), `"lines": ["AD"]`, `"dash": ["AD"]`, `"sides"`, `"angles"`, `"same": [["AB", "AC"]]` (equal, with ticks), `"parallel": [["DE", "BC"]]` (arrows), `"shade": ["ABD"]`, `"look": ["AD"]` (violet: look here), `"found": ["AD"]` (green), `"hide": ["D"]` (no name).

Graphs. A line goes on across the paper; `eq` is enough, and `points` are held against it. `region` shades where every inequality is true, `area` what lies under a curve (`"and": 1` for between two curves). Degrees for sin, cos and tan. `mark` is `[x, y]` or `[x, y, "name"]`.

```
["pic", { "type": "line", "data": { "x": [-1, 6], "y": [-1, 6], "region": ["x + y ≤ 5", "x ≥ 1", "y > 0.5x"] }, "say": "Every point in the shaded part fits all three." }]
["pic", { "type": "line", "data": { "x": [-1, 4], "y": [-2, 6], "lines": [{ "eq": "y = 5 − x" }, { "eq": "y = 2x − 1" }], "mark": [[2, 3]] }, "say": "The lines cross at (2, 3)." }]
["pic", { "type": "curve", "data": { "x": [0, 360], "y": [-1, 1], "step": [90, 0.5], "curves": [{ "eq": "y = sin x" }], "mark": [[90, 1, "highest"]] }, "say": "One wave from 0° to 360°." }]
["pic", { "type": "curve", "data": { "x": [-1, 4], "y": [-1, 5], "curves": [{ "eq": "y = 4x − x²" }], "area": [{ "of": 0, "from": 1, "to": 3 }] }, "say": "The area from x = 1 to x = 3." }]
```

Charts. `show` for a pie: values, degrees, percent or none. A histogram and a cumulative curve take `classes` (`"1–10"`) or `bounds` (one more than the values), and the frequencies. Unequal classes are drawn by density. `mode: true` finds the mode; `read` may hold Q1, median, Q3 or a number.

```
["pic", { "type": "bar", "data": { "names": ["Rice", "Beans", "Yam"], "values": [30, 45, 15], "x": "Food", "y": "Pupils" }, "say": "Beans has the tallest bar." }]
["pic", { "type": "bar", "data": { "names": ["Monday", "Tuesday"], "groups": { "Boys": [12, 15], "Girls": [14, 11] }, "y": "Late" }, "say": "Boys and girls side by side." }]
["pic", { "type": "pie", "data": { "names": ["Rice", "Beans", "Yam", "Garri"], "values": [30, 45, 15, 30], "show": "degrees" }, "say": "Beans takes 135° of the circle." }]
["pic", { "type": "histogram", "data": { "classes": ["1–10", "11–20", "21–30"], "values": [4, 9, 6], "x": "Marks", "mode": true }, "say": "The bars touch." }]
["pic", { "type": "cumulative", "data": { "bounds": [0.5, 10.5, 20.5, 30.5, 40.5], "values": [4, 9, 14, 8], "x": "Marks", "read": ["Q1", "median", "Q3"] }, "say": "Read across, then down." }]
```

Number lines, sets, chances and mappings. In `shade`, leave out `to` or `from` when it goes on for ever; `openTo` and `openFrom` are open circles. The regions of a Venn diagram are said by name: `"A only"`, `"A and B"` (`"A and B only"` when there are three), `"all three"`, `"outside"`. The chances after each point of a tree must add up to 1, and the app multiplies along the branches.

```
["pic", { "type": "number line", "data": { "from": -4, "to": 5, "shade": [{ "from": -2, "to": 3, "openTo": true }] }, "say": "−2 is in, 3 is not." }]
["pic", { "type": "venn", "data": { "sets": ["A", "B"], "universal": "ℰ", "regions": { "A only": ["1", "2"], "A and B": ["4", "5"], "B only": ["6"], "outside": ["8"] } }, "say": "4 and 5 are in both." }]
["pic", { "type": "venn", "data": { "sets": ["A", "B"], "shade": ["A only", "A and B"] }, "say": "All of A is shaded." }]
["pic", { "type": "tree", "data": { "branches": [["Red", "3/5", [["Red", "2/4"], ["Blue", "2/4"]]], ["Blue", "2/5", [["Red", "3/4"], ["Blue", "1/4"]]]], "look": ["Red, Blue"] }, "say": "Red, then blue: 3/5 × 2/4." }]
["pic", { "type": "mapping", "data": { "from": { "name": "x", "items": ["1", "2"] }, "to": { "name": "x²", "items": ["1", "4"] }, "arrows": [["1", "1"], ["2", "4"]] }, "say": "Each x goes to its square." }]
```

Shapes. A triangle is drawn with its first corner on top and the other two on the ground; a four-sided shape from its lower left corner round, anticlockwise. `"base": "AC"` puts another side on the ground. `shape` is square, rectangle, parallelogram, rhombus, kite, trapezium or quadrilateral.

```
["pic", { "type": "triangle", "data": { "names": "ABC", "sides": { "AB": "2 cm", "BC": "4 cm", "AC": "c" }, "angles": { "B": "90°" }, "look": ["AC"] }, "say": "c is across from the right angle." }]
["pic", { "type": "triangle", "data": { "names": "ABC", "sides": { "AB": "13 cm", "AC": "13 cm", "BC": "10 cm" }, "points": { "D": ["foot", "A", "BC"] }, "dash": ["AD"], "angles": { "ADC": "90°" } }, "say": "The height cuts the base in half." }]
["pic", { "type": "four-sided", "data": { "shape": "parallelogram", "names": "ABCD", "sides": { "AB": "9 cm", "BC": "6 cm" }, "angles": { "A": "70°" } }, "say": "Opposite sides are equal and parallel." }]
["pic", { "type": "polygon", "data": { "names": "ABCDE", "regular": true, "angles": { "A": "108°" } }, "say": "Every angle inside is 108°." }]
["pic", { "type": "polygon", "data": { "names": "ABCDE", "angles": { "A": "120°", "B": "95°", "C": "x", "D": "110°", "E": "130°" }, "true": { "C": 85 } }, "say": "The five angles make 540°." }]
```

Circles and angles. `on` and `rays` say where a point or a line stands, in degrees round from the right, anticlockwise: choose them so that the angles come out as you write them (the angle at the centre is the difference of the two). `outside` is where two tangents meet, `sector` and `segment` are shaded (from the first point anticlockwise to the second, also more than half the circle: `"angles": { "AOB": "216°" }`), `arcs` names an arc.

```
["pic", { "type": "circle", "data": { "on": { "A": 210, "B": 330, "C": 80 }, "lines": ["OA", "OB", "CA", "CB"], "angles": { "AOB": "120°", "ACB": "x" } }, "say": "x is half of 120°." }]
["pic", { "type": "circle", "data": { "on": { "A": 60, "B": 300 }, "outside": { "T": ["A", "B"] }, "lines": ["OA", "OB"], "angles": { "OAT": "90°" }, "sides": { "OA": "5 cm" } }, "say": "Two tangents from T." }]
["pic", { "type": "circle", "data": { "on": { "A": 270, "B": 20, "C": 140 }, "tangent": [{ "at": "A", "ends": ["S", "T"] }], "lines": ["AB", "BC", "CA"], "angles": { "BAS": "x", "ACB": "55°" } }, "say": "The angle in the other segment." }]
["pic", { "type": "circle", "data": { "on": { "A": 30, "B": 110 }, "sector": ["A", "B"], "sides": { "OA": "14 cm" }, "angles": { "AOB": "80°" }, "arcs": { "AB": "l" } }, "say": "A sector of 80°." }]
["pic", { "type": "angles", "data": { "rays": { "A": 0, "B": 50, "C": 180 }, "angles": { "AOB": "50°", "BOC": "x" } }, "say": "The two make 180°." }]
["pic", { "type": "angles", "data": { "parallel": ["AB", "CD"], "cut": [{ "line": "EF", "slant": 62, "meet": "PQ" }], "angles": { "EPB": "62°", "PQD": "x" } }, "say": "Corresponding angles." }]
```

Bearings and heights. `back` shows another bearing, `"of": "QP"` from Q to P. For a height, `look` is `"up"` or `"down"`; `ground`, `height`, `eye`, `thing` and a `second` place may be given.

```
["pic", { "type": "bearing", "data": { "start": "A", "legs": [{ "to": "B", "bearing": "050°", "length": "8 km" }, { "to": "C", "bearing": "140°", "length": "6 km" }], "lines": ["CA"], "sides": { "CA": "x" } }, "say": "ABC is a right angle." }]
["pic", { "type": "bearing", "data": { "start": "P", "legs": [{ "to": "Q", "bearing": "125°", "length": "10 km" }], "back": [{ "of": "QP", "bearing": "x" }] }, "say": "The bearing back." }]
["pic", { "type": "height", "data": { "angle": "35°", "ground": "20 m", "height": "h", "thing": "tower" }, "say": "Looking up at 35°." }]
["pic", { "type": "height", "data": { "look": "down", "angle": "28°", "height": "40 m", "ground": "x", "thing": "cliff" }, "say": "The angle is measured from the level line." }]
["pic", { "type": "height", "data": { "angle": "30°", "height": "h", "second": { "from": "D", "angle": "60°", "gap": "40 m" }, "thing": "mast" }, "say": "40 m nearer, the angle is 60°." }]
```

Constructions and loci: a line (`"AB"`) or a triangle, and what is made on it: `["bisect line", "AB"]`, `["bisect angle", "ABC"]`, `["angle", "A", "AB", 60]` (30, 45, 60, 75, 90, 105, 120, 135, 150), `["perpendicular at", "P", "AB"]`, `["perpendicular from", "P", "AB"]`, `["parallel", "P", "AB"]`, `["arc", "B", "AB", 45, 65]` (from and to in degrees), `["circle", "A", "3 cm"]` (as far from a point), `["beside line", "AB", "2 cm"]` (as far from a line; with `{ "endless": 1 }` at the end, a line that goes on for ever). A point that is not on the line is put there with `points`: `["from", "A", 50, 0.8]` is 50° up from A, 0.8 of AB away. The new points get names with `{ "names": "PQ" }` at the end.

```
["pic", { "type": "construction", "data": { "names": "AB", "make": [["bisect line", "AB", { "names": "PQ" }]] }, "say": "PQ cuts AB in half at a right angle." }]
["pic", { "type": "construction", "data": { "names": "AB", "points": { "P": ["from", "A", 50, 0.8] }, "make": [["perpendicular from", "P", "AB"]] }, "say": "The shortest way from P to AB." }]
["pic", { "type": "construction", "data": { "names": "AB", "sides": { "AB": "6 cm" }, "make": [["beside line", "AB", "2 cm", { "endless": 1 }]] }, "say": "Every point 2 cm from the line AB, which has no ends." }]
["pic", { "type": "construction", "data": { "names": "AB", "sides": { "AB": "6 cm" }, "make": [["circle", "A", "3.5 cm"], ["bisect line", "AB", { "names": "PQ" }]] }, "say": "Where the circle and PQ cross, both are true." }]
```

Solids: cube, cuboid, pyramid, prism (`"right": true` for a right-angled one), cylinder, cone, frustum (`top` is its smaller radius), sphere, hemisphere. Round ones may stand on one another, the top one first. The Earth: latitude first.

```
["pic", { "type": "solid", "data": { "shape": "cone", "radius": "5 cm", "height": "12 cm", "slant": "13 cm" }, "say": "The slant height is the long side of a right triangle." }]
["pic", { "type": "solid", "data": { "parts": [{ "shape": "cone", "height": "8 cm" }, { "shape": "cylinder", "radius": "6 cm", "height": "10 cm" }] }, "say": "One radius for both." }]
["pic", { "type": "earth", "data": { "places": { "A": ["40°N", "20°E"], "B": ["40°N", "80°E"] }, "along": [["A", "B"]] }, "say": "Both on the parallel 40°N." }]
```

## questions/&lt;kind&gt;.json

A list of:

```
{ "id": "negval-3", "kind": "negval", "level": 2, "lead": "Evaluate", "t": "(2/3)^(-2)", "a": "9/4",
  "steps": [["(2/3)^(-2)", ""], ["=(3/2)^2", "The minus turns the fraction over."], ["=9/4", "Square the top and the bottom."]],
  "second": "(4/9) turned over is 9/4", "catches": ["gives a negative number"] }
```

- `level`: 1 easy, 2 middle, 3 as hard as the exam. At least eight of each kind, with all three levels among them.
- `lead` is the order (Solve, Simplify, Evaluate) and may be left out when `t` is a full sentence.
- `a` is the shortest full answer: `x = 2 or x = 5`, `9/4`, `4x^6`.
- `steps`: the full working, one change to a line, ending in the answer. Every line after the first has its why. The checker stops a pack where one is missing.
- `second`: how you found the answer again in a **different** way. Putting the root back is one.
- `catches`: the mistakes this question brings to light.
- `"new": true` marks a new situation: the idea is known, the situation stands nowhere in the lesson. At least five for a topic.
- No two questions may be the same with other numbers only, within one level. Never copy a past question: its words belong to the exam body.

## What the checker says

- **MUST FIX** stops the pack.
- **LOOK AT** is for a reader. Lines the app cannot prove, such as words, must be proved by you in another way. Inequalities, sets and matrices are followed.
- **Matrices** stand on one line in the file, rows parted by `;`: `(2 5; 0 3)`, a column `(4; 1)`, a determinant `|3 1; 2 4|`. The app draws them in rows and columns, in sentences (between `$`), working and questions.
- **`*`** may stand between `$` for a binary operation; it is drawn as ∗.
- A picture that cannot be drawn, or whose numbers do not agree with the drawing, is under MUST FIX, with what it should be. `pictures` in the first line counts those that are drawn.
