# Faults of the app found by the topics

His word, 24 December 2026: Claude Duet writes all 34 topics first. What is found wrong in the app on the way is listed here and **mended as it is found**, on the working branch, each with a test, but **not released**: pushes say `[skip ci]`. When the last topic is done, every suite runs and all of it goes out as one update, 0.30.0. Then School and Amani are talked over. No topic goes into the app before that.

Mended means: tested here, not yet run by CI, not on any phone.

| # | What goes wrong | Found in | Seen | State |
|---|---|---|---|---|
| 1 | **Numbers with a base cannot be read.** `213_4 = 103_6` and `1011_2` are skipped by Check my working, and an answer like `44_5` cannot be marked: only 30 of the 115 answers of Number bases mark themselves. The largest one so far. | Number bases | yes | mended (`unbase`, `based` in `engine/working.js`): 101 of 115 now |
| 2 | **"To 2 significant figures" is not used in marking.** The question is read (`sf` in `engine/marking.js`), then nothing uses it; decimal places work. | Fractions, decimals | in the code | mended (`figures` in `engine/marking.js`) |
| 3 | **≈ beside a percentage** is held too tightly: `0.046/3.846`, then `≈1.2%`, is called not equal. | Fractions, decimals | yes | mended |
| 4 | **A length found from s² + s² = 10²:** `s = √50` is called a lost answer, though the same is passed after `c² = 3² + 3²`. | Surds | yes | mended |
| 5 | **Pictures in a lesson were told in words, not drawn** (`pic` in the form; LSN-04, LSN-05). The geometry, graph and statistics topics (16 to 31, 34) need them. | the form | yes | mended (`engine/pictures.js`): all 20 types are drawn, and the six lesson parts with pictures so far were looked at. Pictures in a question are not built |
| 6 | **The checker does not see how a topic looks.** Log bases and bar numbers were drawn wrong while it said PASSED. | Logarithms | yes | partly: the checker draws every picture now; words and working are still drawn by hand, topic by topic |
| 7 | **An answer in naira cannot be marked**, nor one with a space for thousands: `₦900`, `54 600`. In the money topic the app marks only 29 of 137 answers. With 1, the largest. | Ratio, percentages, profit | yes | mended (`plainly`), with answers such as "420 bottles": 108 of 137 now |
| 8 | **A ratio of three numbers is misread:** `45:60:75`, then `=3:4:5`, is called not equal; two numbers pass. | the same | yes | mended |
| 9 | **Six topics have no place in School's list**, so nobody could open them: `money`, `polynomials`, `binary-operations`, `angles-polygons`, `trig-graphs`, `arrangements` (`TOPICS` in `School.tsx`, `AT` in `engine/pack.js`). Belongs with SCH-01..03. | Ratio, percentages, profit | yes | mended in 0.34.0 (`topics.ts`, `AT`) |
| 10 | **An answer of several numbers** ("₦300 and ₦900", "Kemi 45, Joy 27") was left to him to mark. | Ratio, percentages, profit | yes | mended (`engine/several.js`): lists, names with numbers, points, numbers in order. The right numbers with the wrong names are told as that |
| 11 | **Elimination was not followed:** after `x+y=10, x-y=4`, `2x=14` was "values are put in", `2x=15` too. | Simultaneous equations | yes | mended (`pair`, `follows` in `engine/working.js`): right lines pass, and a wrong sum of the two is told |
| 12 | **A root in a formula:** `A/π=r^2`, then `r=√(A/π)`, "does not follow". | Simple equations | yes | mended (`positive`) |
| 13 | **Sets could not be read at all**, by Check my working or the marking: 51 of 107 answers. | Sets | yes | mended (`engine/setalg.js`): 83 now, the rest are words |
| 14 | **₦30 000 broken over two lines**, a ′ parted from its bracket, a long formula drawn too small to read. | drawing Sets and Simple equations | yes | mended (`pieces`, `oneline.js`) |
| 15 | **Finding k was not followed in Variation:** after `y=kx`, `12=3k` was "values are put in", and `y=4×5` was "maybe". | Variation | yes | mended (`engine/given.js`, `filled` in `working.js`): the question is read for its values. Questions told in words, too (`engine/worded.js`): the law and the units say which letter is which, or his own "C = cost". 69 of 77 questions follow whole now, from none |
| 16 | **"A decrease of 20%"** could not be marked, though "20%" could. | Variation, money | yes | mended (`turned` in `engine/marking.js`): -20% and "20% decrease" are right, an increase is wrong, 20% alone is asked which way |
| 17 | **A length after a square** (`d^2=36`, `d=6`) was "an answer was lost" when d is a distance only in the words. | Variation | yes | mended (`sized` in `working.js`), when the question asks for a size and does not name the letter |
| 18 | **The equations of the question are not used by Check my working:** in "2x + y = 8 and x + 3y = 9", a first line 2x + 6y = 18 then 5y = 10 is "values are put in here". 43 of 77 questions. | Simultaneous equations | yes | mended (`stated` in `engine/given.js`): 75 of 77 questions follow whole. A line that does not fit the question is pointed out, and called wrong only when it cannot come from what stands above |
| 19 | **An inequality as an answer** (x > 3, -2 < x ≤ 4) cannot be marked, and Check my working does not check inequalities. 50 of 96 questions. | Inequalities | yes | mended (`engine/ineq.js`, `special` in `engine/marking.js`): 95 of 96 answers are marked, 91 of 96 solutions follow whole |
| 20 | **A matrix as an answer** cannot be marked. About 30 of 86 questions. | Matrices | yes | mended (`engine/matrices.js`, `matrixAt` in `mathify.js`): 84 of 86 answers are marked, 82 of 86 solutions follow whole, a slip is told by its row and column |
| 21 | **A matrix in a lesson or a question stood on one line**, `(2 5; 0 3)`. | Matrices | yes | mended (`pieces` in `lessons.js`, `holdMatrices` in `mathify.js`): rows and columns with tall brackets, in lessons, the question card and exercises |
| 22 | **sin θ = 3/5, then cos θ = 4/5** was refused; so was tan α = 2/9, then 0.2222. | Trigonometric ratios | yes | mended: true for an angle below 90°, and a rounded value passes |
| 23 | **A number of terms after a square** (`n^2=144`, `n=12`) was "an answer was lost". | Sequences | yes | mended (`above` in `given.js`) when the question asks for a count |
| 24 | **`*` between `$`** was "marks left over" (binary operations). | Binary operations | yes | mended: drawn as ∗ |
| 25 | **A number of an axis lay under the curve** that crosses there (−3 and 2 in Quadratic inequalities). | drawing Inequalities | yes | mended (`Curves` in `Lesson.tsx`): it stands beside the curve |
| 26 | **An area or a volume** ("24.1 cm²") could not be marked: 11 of 66 answers of Sine and cosine rules, and others. | Sine and cosine rules | yes | mended (`SIZE`, `unitAt` in `engine/marking.js`): with its unit or without; a wrong unit is pointed out |
| 27 | **Two values that are both possible** ("30° or 150°") could not be marked. | Sine and cosine rules | yes | mended (`EITHER` in `engine/several.js`); one of the two alone is told that it is a part |
| 28 | **A marked point off its curve** passed the checker: `[45, 0.9]` on y = cos x. | Graphs of sine and cosine | yes | mended (`engine/picdata.js`), for graphs with curves; graphs of lines may show a point beside them |
| 29 | **A full stop after a power went up into it:** `x^2.` | found while mending 26 | yes | mended (`operand` in `engine/mathify.js`) |
| 30 | **The height of a cone, a pyramid or a frustum** lay on its own dashed line, or on an edge, when the solid was narrow; on every pyramid. | Surface areas and volumes | yes | mended (`tallOf` in `engine/picshapes.js`): it moves outside on a measure of its own when there is no room |
| 31 | **A sector of more than half the circle** (0° to 216°) was read as the angle outside it, 144°. | Surface areas and volumes | yes | mended (`circle` in `picshapes.js`) |
| 32 | **A whole number that was rounded:** 101.1 cm² was called wrong where the answer is 101, "to 3 significant figures"; 136.7 m where it is 137. | found while checking Trigonometric ratios | yes | mended (`nearly` in `engine/marking.js`): the first is told to look at the rounding, the second is right. 37° for 36.9° is told that it is rounded too far |
| 33 | **Degrees and minutes**, 36°52′, as the printed tables have them, could not be marked against 36.9°. | Duet's report on Trigonometric ratios | yes | mended (`minutes` in `marking.js`) |
| 34 | `cos(α)=2000×6×7/281600`, then `cos(α)≈0.2983`, called wrong. | Longitude and latitude | no | passes now, with the question's words and without; not seen again |
| 35 | **Derivatives were not followed**: dy/dx after y, the chain rule, a value put in, dy/dx = 0, tangents, rates joined. | Differentiation, Rates of change | yes | mended (`engine/calculus.js`): a right one passes, a wrong one is told; the answers can be marked |
| 36 | **Integrals were not followed**, with limits or without. | Integration | yes | mended (the same file); without limits, a missing + c is pointed out |
| 37 | **sin(π/2) was read in degrees**, so sin(π/2) − sin 0 = 1 was called wrong. | Integration | yes | mended (`turns` in `engine/calc.js`): an angle written with π and no ° is in radians. The calculator itself is unchanged |
| 38 | **A second `x=(2+4)/2`, for another point, was called wrong.** | Straight line | yes | mended: pointed out only |
| 39 | **Answers that could not be marked:** "M(5, 5)", "AB = 5, BC = 5", two points, "minimum (1, −2)", "Maximum", "36π cm²/s". | Straight line, Rates of change | yes | mended (`engine/several.js`, `engine/marking.js`) |
| 40 | **x² typed with a raised 2** was not read as a power; 10 m/s² was wrong against 10 m/s^2. | found while mending 35 | yes | mended (`lift` in `engine/working.js`) |
| 41 | **"y = x^2" stood as typed** under a picture. | drawing Differentiation | yes | mended (`engine/picdata.js`) |
| 42 | **`[x^2]_1^3`**, the square bracket with limits, is not read. | Integration | yes | mended: worked out like any number, 26 Dec |
| 43 | **`9C7=36`, then `9C2=36`, was called wrong:** the C was read as a letter; so with nPr. | Permutation and combination | yes | mended (`counted` in `engine/working.js`) |
| 44 | **`4!=24` was read as "not equal".** | Permutation and combination | yes | mended (`engine/mathify.js`) |
| 45 | **`5×2=10`, then `5×2=11`, was "an answer is missing".** | found while mending 43 | yes | mended: the two sides are not equal |
| 46 | **"No" in a table stood as slanted letters**, and ≈ had no air round it. | drawing Permutation and Spread | yes | mended (`cell` in `Lesson.tsx`, `SPACED` in `render.js`) |
| 47 | **A construction on a line cannot show a point off it** (only as the top of a triangle), and the locus beside a line that goes on for ever cannot be drawn. | Construction | yes | mended 26 Dec: `points` with `from`, and `endless` for the line (FORM.md) |

## To look at before a topic is given out
- `money` states Nigeria's VAT rate (7.5%, from tax firms' pages): check it against the law itself.

## What Claude Code has checked (24 December, night)
| Topic | Answers | Lesson words | Drawn at phone width |
|---|---|---|---|---|
| Indices | every one | all | yes |
| Logarithms | every one | what, tables, bars, calcs, change | yes |
| Surds | every one | not yet | yes |
| Number bases | every one, by a script of its own | all | yes |
| Fractions, decimals | every one, and the steps by a script | all but the examples' wording and the tables | yes |
| Ratio, percentages, profit | every one, and the steps by a script | all but the examples' wording and the tables | not yet: no place in School (9) |
| Sets | every one | all | yes |
| Simple equations, change of subject | every one | all | yes |
| Simultaneous equations | every one | all | yes |
| Variation, Inequalities, Polynomials, Sequences, Binary operations, Matrices, Angles and polygons, Circle geometry | every one | all (three small corrections in Matrices and Angles) | yes; eight parts looked at closely (none of Sequences), all measured for lines too wide |
| Trigonometric ratios, Bearings, Sine and cosine rules, Graphs of sine and cosine, Lengths and areas, Surface areas and volumes, Longitude and latitude | every one, the numbers by a script | all, no fault of maths | yes, all measured for lines too wide; six parts looked at closely (none of the last two topics) |
| Straight line, Differentiation, Rates of change, Integration | every one | all (four small corrections of words) | yes, all measured for lines too wide; four parts looked at closely |
| Presenting data, Averages, Spread, Permutation and combination, Probability, Construction and loci | every one: Permutation and Probability whole by counting every case in a script, the others by hand and in part by script | all (two small corrections) | yes, all measured for lines too wide; ten parts looked at closely |
