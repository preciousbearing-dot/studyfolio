# Shapes (T3): the design's working parts

The design is on the canvas https://claude.ai/artifact/BgodYBswE9FDzvRqmQ3ey2 (14 boards, made 22 December 2026). These files make those boards.
They are a design, not app code: nothing in the app loads them. Use them as the model when T3 is built in `engine/`.

- `geo.js`: the triangle, circle and angle. Finds the shape from what is given, says what is missing, impossible, double or in conflict; key presses, dragging a corner, the "Describe it" reader.
- `draw.js`: tells a finger drawing apart (triangle, circle, rectangle, line, angle, or none).
- `gen.py`, `boards.py`: `python3 boards.py` in this folder writes the boards to `project/` (not committed).
- `t.mjs`: `node t.mjs`, after `boards.py`. Last run: all passed, with 3,000 random triangles and 300 rough drawings of each kind made by the test itself, not by a real finger.

## How T3 differs from this design's code
The design knows one triangle, circle or angle at a time, by the names A, B, C. The app needs FIG-01 to FIG-11 and KEYF-01 to KEYF-05 in full: ids under the names, figures made by a recipe, all the kinds of KEYF-03, blocks that stand on the lines, Undo, saving, cleaning. Take its rules and its look, not its structure.

## Settled while designing (approved by Precious with the design, 22 December 2026, TD-15)
- One design, in the app's own look. Typing is on the shape itself, with one line above the keys that says which part and what is wrong. No form.
- △ starts at side AB; right-angled starts at its two short sides; "next part" goes round the shape.
- Dashed until enough is known; a value worked out by the app shows only on "Show the rest", with ≈ when rounded.
- A part tapped twice: value, letter, equal, parallel, midpoint, delete. A dragged corner changes only what was not given.
- Shapes held in the toolbar (DESK-09): true scale or free sketch, unit, size, corner names, finger drawing tidied or kept.
- Release 1: typed, described, marked, dragged, and the calculator taking a side. Release 2: finger drawing and free sketch.
