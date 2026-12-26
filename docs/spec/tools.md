# StudyFolio: The Tools on the Desk, Specification

**22 December 2026. Stages T1 (0.9.5), T2 (0.9.6) and the first release of T3 (0.10.0, shapes, in the test app) are built; Precious has not yet read this file in full, so what comes after can still change.**
The design of T3 (shapes) is approved (TD-15). Built in 0.10.0: all of 3.5 to 3.8 except free sketch (FIG-06), finger drawing (DRAW) and the Next items: `docs/design/shapes/README.md`. Free sketch and finger drawing are built in 0.10.1, the three Next items in 0.10.2.
Design (21 screens, two of them working): https://claude.ai/artifact/KJELpWEnD24TzBoJ7s68f2
Made from Precious's vision (22 Dec), `docs/plan-tools.md` and ChatGPT's *Tools: Product and Behaviour Ideas* (213 ideas, read whole; what was taken and what was not is in section 9).
It follows `notebook.md`: same item format, same rules, and the product contract there (section 1) stands above everything here. Once approved, the code changes to match this file, and this file changes only with his word.

Units: the page is 600 wide, a line is 32 high, writing runs from 68 to 586.

## 1. What must always be true
1. The page stays home. A tool opens over it and closes back to the same place, cursor and zoom.
2. A figure is data, never a picture. Finger and keyboard edit the same figure.
3. What he gave, what the app worked out and what is unknown always look different.
4. The app never writes, changes or finishes his work unless he taps for it.
5. Everything except Amani works with no internet.
6. One action is one Undo.
7. While no tool is open, the notebook feels exactly as it does today, as fast as today.

## 2. Decisions
| ID | Decision | By |
|---|---|---|
| TD-01 | The tools come before Check my working, then School. | P, 22 Dec |
| TD-02 | The rough-work line (PAGE-15) goes. Rough paper takes its place: a torn-out page, the same size, belonging to its page, with its own paper, sliding in from the right, its edge pulled to any width. | P, 22 Dec |
| TD-03 | A side toolbar about the middle of the screen, away from the keyboard. | P, 22 Dec |
| TD-04 | Shapes by finger and entirely from the keyboard; two modes, true scale and free sketch. | P, 22 Dec |
| TD-05 | The AI partner is Amani, from Knowvia. | P, 22 Dec |
| TD-06 | Claude's picks from ChatGPT's file (section 9). | P, 22 Dec ("I agree with your picks") |
| TD-08 | Building starts with the first stage, T1, before he has read the whole file. | P, 22 Dec ("you can start working on ... the first one ... right now") |
| TD-09 | The calculator has three modes: **Basic** for quick sums, **Scientific** for harder ones he still types himself, **Intelligent**, which works with what is on the page. The answer goes straight to where it belongs. | P, 22 Dec |
| TD-11 | **Both calculator designs stay**, The Slip and The Night Dial, chosen in Settings. "It's just the design that is different, but the functionality and everything is the same": one calculator, the same keys in each mode, the same answers. | P, 22 Dec |
| TD-12 | Later, the **whole maths keyboard** gets the same two styles, with a switch between them (KEYS-S1). Not begun; its design comes first. | P, 22 Dec |
| TD-13 | **A tool held opens its settings**, for every tool that has any (DESK-09). "Pressing and holding a tool brings up the settings for that tool if there is need of any settings." | P, 22 Dec |
| TD-14 | **Two quick taps on the rough paper's handle close it**, smoothly, into the tools' handle (RGH-11). | P, 22 Dec |
| TD-15 | **The shapes design is approved; build it.** "For now I think we can go with it. So you can build them, make sure you build them properly, you think deeply and you calculate them very well." | P, 22 Dec |
| TD-16 | **The toolbar stops growing; the rest of the tools are scrolled to**, and it shows that more are hidden (DESK-10). "The tools in them should be scrollable, instead of extending it further ... and it should be indicated that there are more tools hidden." | P, 23 Dec |
| TD-17 | **Bearings are drawn with all four poles**, north, east, south and west (DIA-08). "I love drawing those poles ... then drawing my bearings." | P, 23 Dec |
| TD-18 | **The shapes list must be complete: every four-sided shape, the square first** (FIG-12). "I saw rectangle, octagon, parallelogram ... they are not complete because I didn't see a square." | P, 23 Dec |
| TD-19 | **Only the Night Dial, as one more choice for the maths keyboard**, whatever theme is active; the app's own keyboard stays the first. The Slip is not made for the keyboard (it stays a design of the calculator). | P, 26 Dec |
| TD-10 | No teacher is needed for now: Claude checks the constructions, formula sheet and tables, and he tests them himself. | P, 22 Dec |
| TD-07 | When a rough sheet is full he adds another; a sheet does not grow without end. | Claude's proposal, part of TD-06 |

## 3. Behaviours

### 3.1 DESK: the toolbar and how tools open
- [x] **DESK-01** The handle · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: a small handle rests on the right edge, at the middle of the page that shows. What is seen is 6 by 46 px; what can be touched is 44 by 80. It fades to 40% while he writes and never hides fully.
  - Done when: one tap opens the toolbar, with the keys open or closed, and it never lies over a key.
- [x] **DESK-02** The toolbar · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: Shapes, Rough, Tables, Calculate, More, each with its name, each at least 44 high. A tap outside, Back, or choosing a tool closes it. A button appears only once its tool is built.
  - Done when: it fits above open keys on a 360 by 640 screen.
- [x] **DESK-03** A tap, not a swipe · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: the handle answers a tap. A swipe that starts on it still turns the page, and Android's own edge swipe still goes back.
  - Done when: 20 page turns starting at the right edge open nothing.
- [x] **DESK-04** Moved where he likes · Next · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: held and dragged, the handle goes up, down or to the left edge, and stays there after a restart.
- [x] **DESK-05** Back, in order · MVP · T1 · Built · auto
  - Rule: joins GEST-02. After pop-ups and menus: the calculator, a tool's card, drawing mode, the keyboard, rough paper, then the rest as today. One Back closes one thing.
- [x] **DESK-06** Turning the phone, leaving the app · MVP · each stage · Built · both
  - Rule: an open tool, its values and its place survive turning the phone and coming back from a call. A half-made drag ends at its last good state.
- [x] **DESK-07** Night, theme, landscape, screen readers · MVP · each stage · Built · both
  - Rule: tools take the app's colours; what they put on the page takes the page's. Every button has a spoken name. On its side, the toolbar and cards use the space the keys leave (`beside()`).
- [x] **DESK-08** Costs nothing when closed · MVP · T1 · Built · auto
  - Rule: a tool's code loads when it is first opened. PERF-01 on a page with no figures is no slower than before.

- [x] **DESK-09** A tool held: its settings · MVP · every stage · Built · both · TD-13 · Phone ✓ 22 Dec
  - Rule: held for half a second, a tool's button opens a card with that tool's settings; a shorter press opens the tool. Every new tool with something to choose has one. Calculator: design, angles, decimal places, its place. Rough paper: paper for new sheets, width. Tables: their own sheet.
- [x] **DESK-10** The tools scroll · MVP · T4 · Built · both · TD-16
  - Rule: the toolbar shows four tools and a half at most, fewer where the page is short. The rest are scrolled to with a finger; an arrow at the end it is cut says there are more, and a tap on it scrolls. It opens where he left it.
  - Done when: with any number of tools it fits above open keys at 360 by 640, and a finger that starts on the arrow scrolls too.

### 3.2 RGH: rough paper
- [x] **RGH-01** A torn-out page · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: opens from Rough in under 250 ms, three quarters of the screen wide the first time and at the width he left after that. Same size, scale and lines as the page, torn holes down its left side.
- [x] **RGH-02** Its edge is pulled · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: from a third of the screen to nearly all of it (44 px of the page always shows, clear of Android's Back swipe). The writing on the sheet never moves or re-wraps because of the width. If the cursor would be hidden, the sheet slides sideways under it as it is pulled, and back again when it is made wider. As smooth with the keys open as closed.
- [x] **RGH-03** The page beside it stays alive · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: he can drag the page in the space left. A tap on it moves the cursor there; the sheet stays open.
- [x] **RGH-04** Everything the notebook does · MVP · T1 · Built · auto
  - Rule: the same engine, keys, inks, Undo and tools. No second editor.
  - Done when: the same work (170 mixed pieces: typing, shapes, moves, Undo) done on a page and on a sheet gives the same document, drawn in the same places.
- [x] **RGH-05** Its own paper · MVP · T1 · Built · auto
  - Rule: any of the five papers; squared at first. Changing it never touches the page's.
- [x] **RGH-06** More than one sheet · MVP · T1 · Built · auto
  - Rule: New sheet adds one, up to 10 a page; the top shows 1 of 2. A swipe on the sheet's heading goes between them.
- [x] **RGH-07** Belongs to its page · MVP · T1 · Built · auto
  - Rule: moving, duplicating, deleting or restoring a page takes its sheets along. Saved copies and daily copies hold them. A page with writing on a rough sheet shows a small folded corner in Pages.
- [x] **RGH-08** Undo follows the cursor · MVP · T1 · Built · auto
  - Rule: each sheet has its own history. Undo acts on the paper with the cursor.
- [x] **RGH-09** To the page · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: select on the sheet, then Move or Copy to the page. It lands at the page's cursor as real writing and pushes notes down as pasting does. Move takes it off the sheet only once it has landed. One Undo on the page takes it back off; the sheet's Undo brings back what was moved.
- [x] **RGH-11** Two taps close it · MVP · T1 · Built · both · TD-14 · Phone ✓ 22 Dec
  - Rule: two quick taps on the handle of the torn edge close the sheet; it shrinks into the tools' handle. One tap does nothing, a pull is always a pull, and nothing Android breaks off leaves it stuck.
- [x] **RGH-10** The old line goes · MVP · T1 · Built · auto
  - Rule: PAGE-15 is withdrawn. Pages that had the line keep all their writing where it stands.

### 3.3 TAB: working tables
- [x] **TAB-01** The kinds · MVP · T1 · Built · auto
  - Rule: LCM and HCF ladder, long division, and a plain table (up to 12 by 6). Next: a table of values, a frequency table.
- [x] **TAB-02** He does the working · MVP · T1 · Built · auto
  - Rule: the app draws the lines and moves the cursor to the next box. It fills in no number.
- [x] **TAB-03** Next box · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: next line becomes next box and follows the method: along the row, then down. In long division: answer, product, difference, next digit. The arrows go anywhere, and the box never hides behind the keys.
- [x] **TAB-04** It grows · MVP · T1 · Built · auto
  - Rule: next box after the last one adds a row. An empty last row goes when he leaves the table.
- [x] **TAB-06** Digits in their places · MVP · T1 · Built · auto
  - Rule: in a long division the app places each number under the digits it belongs to, from what he wrote: the answer's first digit over the last digit first divided, each product under its answer digit, each difference ending under the next digit. A space he types moves a number on by one; algebra is not placed.
- [x] **TAB-05** Part of the page · MVP · T1 · Built · both · Phone ✓ 22 Dec
  - Rule: a table is a block: it takes whole lines, stands on them, pushes notes down, moves, copies and undoes like a note. A pasted table never goes inside another note.

### 3.4 CALC: the calculator
- [x] **CALC-01** Floats · MVP · T2 · Built · both · Phone ✓ 22 Dec
  - Rule: a card over the page, moved by its heading, opened and closed in 200 ms, folded to a small strip. It has its own keys, so ours close while it is open; roots, fractions and powers look as they do on the page. A tap on the page moves the place, without opening our keys; our keys opening folds it. It keeps its place, mode and sum.
- [x] **CALC-14** Two designs · MVP · T2 · Built · both · TD-11 · Phone ✓ 22 Dec
  - Rule: The Slip (his own paper let into a card of the app's colour) and The Night Dial (near-black, round keys, orange signs). Settings > Look and writing > Calculator design. A change to what one does is a change to both; every test runs in both.
- [x] **KEYS-S1** The Night Dial for the whole keyboard · Later · after T3 · Built · both · TD-12, TD-19
- [x] **CALC-10** Three modes · MVP · T2 · Built · both · TD-09 · Phone ✓ 22 Dec
  - Rule: Basic, Scientific and Intelligent stand on the card's heading, one tap apart. The sum on the card stays when the mode changes, and the card opens in the mode he left. Each mode only adds to the one before it; the sums and the answers are the same in all three.
- [x] **CALC-11** Basic · MVP · T2 · Built · auto · TD-09
  - Rule: big keys: the digits, point, + − × ÷, brackets, %, a fraction key and Ans. Nothing else on the card. Fractions are still exact.
- [x] **CALC-12** Intelligent: reads the page · MVP · T2 · Built · both · TD-09 · Phone ✓ 22 Dec
  - Rule: it offers the sum in the line he is on, ready to work out; a tap on any other line, a box of a table or (T3) a side takes that one instead. A letter he has given a value on this page (a = 5) goes in with that value, and the card shows which line it came from; he can take it out. From an LCM ladder it offers the LCM or the HCF; from a plain table, the total or mean of a row or column.
  - Rule: worked out by our own code, offline. It takes nothing without a tap and never writes a step he has not asked for. What it cannot read it says, and leaves the card as it was.
  - Done when: with a = 5 and b = 7 higher up, on the line c = √(a² + b²) one tap shows √74 ≈ 8.602, and one more writes it after the =.
- [x] **CALC-13** Into place · MVP · T2 · Built · both · TD-09 · Phone ✓ 22 Dec
  - Rule: Put it here places the answer where it belongs: after an = that ends the line, else in the empty box or slot with the cursor, else on the next line as "= answer". The place glows on the page before he taps, so he always sees where it will land. One Undo takes it off.
- [x] **CALC-02** Exact first · MVP · T2 · Built · auto
  - Rule: whole numbers, fractions, surds (3√5, 2 + √3), powers, and sin, cos and tan of the known angles are exact. The decimal shows beside it with ≈. A result it cannot prove exact is only ever shown as ≈.
  - Done when: 1/3 + 1/6 gives 1/2; √(5² + 7² − 2 × 5 × 7 × cos 60°) gives √39 ≈ 6.245.
- [x] **CALC-03** What it covers · MVP · T2 · Built · auto
  - Rule: + − × ÷, brackets, powers, roots, π, logs, sin cos tan and inverses, factorial, nCr, nPr, standard form. Degrees by default, always written on the card. It does not solve equations.
- [x] **CALC-04** Mistakes · MVP · T2 · Built · auto
  - Rule: dividing by zero, a root of a negative number or an unfinished sum gives a plain sentence and keeps what he typed. Input goes through our own parser, never run as code.
- [x] **CALC-05** Put on the page · MVP · T2 · Built · both · Phone ✓ 22 Dec
  - Rule: exact or decimal, his choice, at the cursor, as real maths. Nothing lands by itself.
- [x] **CALC-06** Takes a side · MVP · T3 · Built · both
  - Rule: with the calculator open, a tap on a side or angle puts it in by name (AB = 5 cm). Units go through + and ×; 5 cm + 7 kg is refused with a reason.
- [x] **CALC-07** When the side changes · Next · T3 · Built · auto
  - Rule: an answer already on the page is never changed. If its side changes later, a small mark on the answer offers to update it.
- [x] **CALC-08** History · MVP · T2 · Built · auto
  - Rule: the last 50, kept after a restart; a tap brings one back.
- [x] **CALC-09** Off in tests · Later · with School · Built 0.39.0 · auto
  - Rule: it rests while a test runs, unless he allowed it when he began.

### 3.5 FIG: what a figure is
- [x] **FIG-01** A block on the page · MVP · T3 · Built · both
  - Rule: a figure takes whole lines (8 at first, 4 to 24), its base stands on a blue line, it pushes notes down, and it moves, copies, boxes and undoes like a note. Writing never runs through it.
- [x] **FIG-02** Points with their own identity · MVP · T3 · Built · auto
  - Rule: every point, side, circle and angle has an id. Names are labels: renaming A to P breaks nothing.
- [x] **FIG-03** Made by a recipe · MVP · T3 · Built · auto
  - Rule: each part is free, or made from others (midpoint, foot of a perpendicular, parallel through a point, bisector, point on a circle, tangent, crossing point). When a part moves, everything made from it is worked out again in order, all at once. There is no general solver that juggles any rules together.
- [x] **FIG-04** Given, worked out, unknown · MVP · T3 · Built · both
  - Rule: given values in his ink; worked-out ones in brown with ≈ unless exact, and only if he asks for them; unknowns as x, y, θ or ?. A letter is never swapped for its number.
- [x] **FIG-05** True scale · MVP · T3 · Built · auto
  - Rule: drawn in true proportion and sized to fit. Resizing the figure changes no value. A part that would be under 24 units is drawn bigger and the figure says Not to scale.
- [x] **FIG-06** Free sketch · MVP · T3 · Built · auto
  - Rule: he labels what he likes and the app does not judge or resize it. It says Not to scale when a value is written on it. A switch turns a sketch into true scale if its values allow.
- [x] **FIG-07** Too little, too much, impossible · MVP · T3 · Built · auto
  - Rule: too little: a dashed shape and what is still needed. Too much: which values disagree. Impossible: why, in one sentence, with what he typed kept. Angles only: the shape is known, the size is not.
- [x] **FIG-08** Two shapes fit · MVP · T3 · Built · auto
  - Rule: both are shown; he chooses one or keeps both.
- [x] **FIG-09** Dragging a corner · MVP · T3 · Built · both
  - Rule: a drag changes only what is not given. If the values fix the shape, a drag moves the whole figure and the card says why. Handles touch at 44 px; a magnified ring shows the point under his finger.
- [x] **FIG-10** Units · MVP · T3 · Built · auto
  - Rule: mm, cm, m, km. The first unit is offered for the next sides. None typed, none shown.
- [x] **FIG-11** Speed and size · MVP · T3 · Built · both
  - Rule: a figure follows a finger at 60 fps on the Redmi. At most 60 parts a figure. A page of 300 notes and 6 figures meets PERF-01.

- [x] **FIG-12** All the four-sided shapes · MVP · T4 · Built · both · TD-18
  - Rule: square, rectangle, parallelogram, rhombus, trapezium (also isosceles), kite and any quadrilateral; pentagon, hexagon and octagon by name. Each needs only the values that settle it, keeps its own marks (ticks, arrows, right angles), gives exact answers where there are any, and says why when values cannot be. From the list, the △ key, words, a finger's drawing and the starters.

### 3.6 KEYF: shapes from the keyboard
- [x] **KEYF-01** △ ∠ ○ on the Geometry tab · MVP · T3 · Built · both
  - Rule: one tap puts the shape at the cursor, ready to type. Held, △ offers right-angled, isosceles, equilateral and any; ○ and ∠ have their own kinds. No Create or Place step.
- [x] **KEYF-02** Round the shape · MVP · T3 · Built · both
  - Rule: the first side is lit. A number goes to it; next part goes round: AB, angle B, BC, angle C, CA, angle A. Part left empty is skipped. The shape redraws with each value.
  - Done when: AB = 5, B = 60°, BC = 7 takes 7 taps, counting the one on △.
- [x] **KEYF-03** The start of each shape · MVP · T3 · Built · auto
  - Rule: right-angled starts at its two short sides; isosceles at the equal side, then the base; circle at the radius; rectangle at length, then width; parallelogram at two sides and an angle; polygon at the number of sides; elevation at the ground, then the angle.
- [x] **KEYF-04** Describe it · MVP · T3 · Built · both
  - Rule: "triangle ABC, AB = 5, BC = 7, ∠B = 60°" makes the figure, from our keys or the phone's. It is a fixed small language, offline: the shape, its letters, then values. Small and capital letters, "angle B" and "∠ABC" all work.
- [x] **KEYF-05** Not understood · MVP · T3 · Built · auto
  - Rule: the piece it could not read is underlined; the rest stays and is used.
- [x] **KEYF-06** Sums in a value · Next · T3 · Built · auto
  - Rule: √27, 3/2 or 180 − 65 is accepted. The label shows what he typed.

### 3.7 DRAW: shapes by finger
- [x] **DRAW-01** Finger ink · MVP · T3 · Built · both
  - Rule: new to the app: a stroke follows the finger with no lag he can see (under 50 ms), in the chosen ink. Kept as points, not a picture.
- [x] **DRAW-02** Who gets the touch · MVP · T3 · Built · both
  - Rule: only while drawing is open, one finger draws and two fingers move and zoom the page. A second finger landing mid-stroke ends that stroke and nothing jumps. The page cannot turn. Done or Back leaves drawing.
- [x] **DRAW-03** Tidied at once · MVP · T3 · Built · both
  - Rule: when the finger lifts, a clear shape becomes a real figure: line, triangle, rectangle, circle, angle. A small card offers Keep mine, Other shape and Add values. Drawing on also accepts it.
- [x] **DRAW-04** Not sure · MVP · T3 · Built · auto
  - Rule: if two shapes are close it asks, naming both. If none is, the drawing is left alone.
  - Done when: on 200 recorded rough drawings, at least 95% of clear ones are read right and no wavy line becomes a shape.
- [x] **DRAW-05** Nothing invented · MVP · T3 · Built · auto
  - Rule: a tidied shape has no values. Nearly right angles and nearly equal sides are offered, never assumed.
- [x] **DRAW-06** Keep mine · MVP · T3 · Built · auto
  - Rule: brings back his exact strokes. Undo does the same.
- [x] **DRAW-07** Several strokes · Next · T3 · Built · both
  - Rule: three separate lines whose ends meet become one triangle.

### 3.8 LAB: names and marks
- [x] **LAB-01** Names · MVP · T3 · Built · auto
  - Rule: A, B, C and on, in order, no name twice in a figure. An angle is named with its corner in the middle.
- [x] **LAB-02** In his writing · MVP · T3 · Built · both
  - Rule: labels use the notebook's writing style and ink, InkHand included, at the page's text size and never under 11 px on screen.
- [x] **LAB-03** Never on top of each other · MVP · T3 · Built · auto
  - Rule: each label tries several places outside the shape and takes the first clear one; failing that, a thin leader line. He can drag it; it stays tied to its part.
  - Done when: 500 random triangles have no label touching a line or another label.
- [x] **LAB-04** Marks · MVP · T3 · Built · both
  - Rule: a tap on a part gives: a value, a letter, equal marks (1 to 3), parallel marks, right angle, rename, midpoint, delete. A mark that fits the shape's recipe is a fact Check my working can use later; in a free sketch it is only a mark.

### 3.9 SET: ruler, protractor, compass, constructions
- [x] **SET-01** Ruler, protractor, compass · Next · T4 · Built · both
  - Rule: each lies over the page and leaves nothing behind unless used. The part that moves it and the edge that draws are apart. They snap to points, lines and centres and show the value before the finger lifts. Small nudge buttons for exact placing.
- [x] **SET-02** Lengths are the figure's · Next · T4 · Built · auto
  - Rule: the ruler reads the figure's scale, never the phone's glass. A rough drawing is read as "about".
- [x] **SET-03** Constructions, step by step · Next · T4 · Built · both
  - Rule: bisect a line, bisect an angle, 60°, 30°, 90°, 45°, a perpendicular and a parallel through a point, loci. One plain sentence a step; he does each step; Back one step works.
- [x] **SET-04** Arcs stay · Next · T4 · Built · auto
  - Rule: construction arcs stay on the page, thinner than the lines. He can fade them; nothing hides them by itself. The steps are kept for Check my working.
- [ ] **SET-05** Set squares and divider · Later · T4 · Not built · both

### 3.10 DIA: school diagrams
- [x] **DIA-01** Bearings and distances · Next · T4 · Built · both
  - Rule: north lines at every point, legs added one by one, angles clockwise from north. Written 060° or N 60° E, his choice for each figure; both can be typed.
- [x] **DIA-02** Elevation and depression · Next · T4 · Built · auto
  - Rule: measured from the horizontal at eye level, with height, ground and line of sight kept apart.
- [x] **DIA-03** Circle theorems · Next · T4 · Built · auto
  - Rule: centre, chord, tangent, arc, sector and points on the circle. The app claims no theorem from how a drawing looks.
- [x] **DIA-04** Graphs · Next · T4 · Built 0.14.0 · both
  - Rule: axes and scale of his choice on graph paper, a table of values he fills, points he plots, then a straight line or smooth curve. Plotting an equation for him is a separate button.
- [x] **DIA-05** Venn, number line, charts · Next · T4 · Built 0.15.0 (Venn), 0.16.0 (number line, charts) · auto
  - Rule: Venn with 2 or 3 sets, counts and shading; number lines with open and closed ends; bar, pie, histogram and cumulative frequency from a frequency table.
- [ ] **DIA-06** Solids · Later · T4 · Built (0.40.0) · auto
- [x] **DIA-07** Starter diagrams · Next · T4 · Built 0.17.0 · auto
  - Rule: a searchable set by topic, always with the values blank.
- [x] **DIA-08** The four poles · MVP · T4 · Built · both · TD-17
  - Rule: a new bearings drawing has north, east, south and west at every point, north longest with its arrow. N E S W under ••• leaves only north, and the choice is remembered. A letter that has no room is left out, never put astray.

### 3.11 REF: reference and exam tools
- [x] **REF-01** Formula sheet · Next · T4 · Built 0.17.0 · auto · TD-10
- [x] **REF-02** Four-figure tables · Next · T4 · Built 0.17.0 · auto
  - Rule: read as the printed tables are, with rows, columns and differences. The values are worked out by us and checked against a printed set.
- [x] **REF-03** Question card · Next · T4 · Built 0.17.0 · both
  - Rule: the question stays at the top of the page while he works, folded to one line by a tap.
- [x] **REF-04** Exam timer · Later · with School · Built 0.39.0 · auto
  - Rule: `docs/spec/exercises.md`, EX-17.

### 3.12 AMA: Amani
- [ ] **AMA-01** Only when asked · Next · T5 · Not built · auto
  - Rule: she never comments by herself. Her card always says what she is looking at: this page, this figure or this line. Only that is sent, and he sees it before the first time.
- [ ] **AMA-02** Hint, step, whole answer · Next · T5 · Not built · both
  - Rule: a question or a nudge first. Show one step and Explain it all come only when tapped.
- [ ] **AMA-03** She points · Next · T5 · Not built · both
  - Rule: the side or angle she speaks of glows on the page. The glow is never saved.
- [ ] **AMA-04** She never touches his work · Next · T5 · Not built · auto
  - Rule: a figure or correction she offers is a preview until he taps Put it on the page.
- [ ] **AMA-05** Only what the figure says · Next · T5 · Not built · auto
  - Rule: she is given the figure's facts, not a photo. A side with no value is "not given", never guessed.
- [ ] **AMA-06** No internet · Next · T5 · Not built · auto
  - Rule: she says so plainly, and the tools' own help stays. No key is ever inside the app; AI goes through Conduit.

## 4. How it is kept
- A figure or table is a block in the page's `blocks`, with its own kind, line, height and parts, as plain data. It passes `NB2.cleanDoc` like everything else: unknown kinds kept but not drawn, sizes and counts limited, text plain.
- A rough sheet is a page record of its own in `pages`, listed under its page in `book.rough[pageId]`, so saving, daily copies and Recently deleted already know how to hold it.
- Values are kept as he typed them (`√27`), with the number beside them.
- An older app that meets a figure keeps it and shows a plain box saying "Update StudyFolio to see this figure". This goes into the test app one release before figures do.
- New code: `engine/figure.js` (parts, recipes, solving triangles), `engine/exact.js` (exact numbers, shared with Check my working later), `engine/describe.js`, `engine/strokes.js` (reading drawings): no screen in them, so all tested in Node. The screens: `src/js/desk.js`, `rough.js`, `calc.js`, `figures.js`.

## 5. What must be proved
| ID | Scenario |
|---|---|
| TT-01 | Open rough paper, do an LCM ladder, copy the answer to the page, close it: the page is where it was. |
| TT-02 | Pull the sheet's edge from side to side 20 times: no writing moves. |
| TT-03 | Delete a page with two rough sheets, restore it: both are back. |
| TT-04 | △ 5 next 60 next 7: a true triangle in 7 taps, CA worked out as √39. |
| TT-05 | Sides 2, 3, 8: refused with the reason, the values still there. |
| TT-06 | AB = 7, BC = 5, A = 40°: both triangles offered. |
| TT-07 | Draw a rough triangle, Keep mine: his strokes, dot for dot. |
| TT-08 | Take AB and BC into the calculator, put the answer on the page, change AB: the answer stays and offers to update. |
| TT-09 | Rename, move, resize, undo and redo a labelled figure 1,000 times at random: it never breaks. |
| TT-10 | Kill the app while a corner is dragged: the last good figure is there. |
| TT-11 | A saved copy with figures and rough sheets opens on another phone just the same. |

## 6. Stages
Each ends as now: tests green, a test release, his phone check, then `main` on his word.
| Stage | What he gets |
|---|---|
| **T1 The desk** | Toolbar, rough paper, LCM ladder, long division, plain table. The rough-work line goes. |
| **T2 Calculator** | Two releases: first the card with Basic and Scientific and putting the answer in place; then Intelligent. Taking sides comes with T3. |
| **T3 Shapes** | Two releases: first the figure, the keys, describing, labels, and the calculator taking sides; then drawing by finger and free sketch. |
| **T4 School set** | Bearings and elevation; constructions with their instruments; circles; graphs; Venn, number line and charts; formula sheet, tables, question card. One release each. |
| **T5 Amani** | After the tools she would point at exist. |

Then Check my working, then School.

## 7. Phone checks that only he can do
How the toolbar handle feels under his thumb; whether the sheet's edge catches when he means to turn the page; finger drawing speed on the Redmi; labels read at normal size.

## 8. Still open (Claude's default holds until he says otherwise)
| ID | Question | Default |
|---|---|---|
| TQ-01 | Who checks the constructions, formula sheet and tables? | Settled (TD-10): Claude checks them against the WAEC syllabus and by calculation, he tests them; no teacher for now. |
| TQ-02 | How do other students reach Amani, and who pays? | Decided at T5. |
| TQ-03 | Does a worked-out side show by itself? | No: a tap asks for it. |
| TQ-05 | Does Intelligent also solve equations? | No: it works out sums and puts in values. Solving belongs to Check my working and Amani, so the calculator never does his homework step for him. |
| TQ-04 | Does finger ink stay available for free handwriting too? | Only for shapes and sketches at first. |

## 9. From ChatGPT's file
**Taken:** one figure behind every tool (GEO-01, 02, 04, 06, 11, 12); parts that remember what they are made from (GEO-03, CON-11); exact or approximate said plainly (CAL-02, INS-22); ambiguity, too little and impossible explained (IN-03..05, CON-06, 07, 13); who gets the touch (SK-12, 13, 16 as a drawing mode); Keep mine and Undo (SK-04, 10); arcs and steps kept (INS-14..18); answers never changed silently (CAL-07); bearings by leg (DIA-01..03); starters with blanks (IDEA-01); Amani's rules (AMA-01..10).
**Changed:** nine taps and a Place step became typing round the shape; the preview before tidying became tidying with Keep mine; describing moved into the first shapes release; labels in his writing, not a printed font (LAB-12); rough paper keeps the page's size (RGH-08); recipes in place of a general rule-solver (CON-01, 03); our order kept.
**Added:** finger ink (the app has none yet); how a figure stands on the lines and pushes notes; N 60° E; what an older app does with a figure; numbers for speed and reading drawings.
**Left for later:** mistake collection, comparing with a worked example, topic map (all with School); nets and cross-sections; lasso conversion; pen pressure.
