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
| `["pic", { "type": "pie", "data": {...}, "say": "what to see in it" }]` | Any other picture, as facts. The app draws it later |
| `["key", "one sentence to remember"]` | Always the last block, and only one |

Types of `pic`: curve, line, bar, pie, histogram, cumulative, number line, venn, triangle, four-sided, polygon, circle, angles, bearing, height, construction, solid, tree, earth, mapping. Give in `data` every name, number and length one would need to draw it.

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
- **LOOK AT** is for a reader. Lines the app cannot prove, such as inequalities, sets and words, must be proved by you in another way.
- **WAITS FOR THE APP** lists pictures it cannot draw yet. That is no fault.
