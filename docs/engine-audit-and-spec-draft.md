# StudyFolio engine: audit of Classic and draft spec (v0.1, 6 Dec 2026)

Status: DRAFT for Precious to approve. No engine code has been changed for this document.

## 1. Audit: what Classic is today

Read from `src/js/model.js`, `editor.js`, `page.js`, `rules.js`.

**Document.** A note is `{id,x,y,m,cls,ink,root}`. `root` is a tree: a character `{t}`, a LaTeX symbol `{l}`, or a structure `{s, r:[rows]}`. Slots are the rows of a structure (frac has `r[0]` and `r[1]`).

**What is good and worth keeping**
- Structures already own their slots as rows. Cursor movement is generated from the tree (`positions()`), not from the screen.
- Notes carry their own x, y and style; pages are lists of notes; storage is simple.

**What is wrong (the root causes of our bugs)**
1. **Powers and subscripts are not attached to anything.** `sup` and `sub` are loose atoms in the row, and the LaTeX output patches that with empty `{}` bases. That is a hack the editor has to keep guessing around.
2. **The cursor is a pair of object references** (`cur={row,i}`), not an address. Undo restores a whole JSON copy of the notebook and then puts the cursor at the end. Nothing can say "the denominator of this fraction" by ID.
3. **Atoms carry raw LaTeX** (`{l:'\\times'}`), so meaning is lost and every feature depends on string patterns.
4. **Slots have no screen position.** Everything is drawn by KaTeX as one string with `\htmlData` tags on atoms only. An empty slot is a drawn square, not an element. So touch placement, slot highlighting and layout have to probe the page afterwards.
5. **Layout reads the screen and feeds back into it** (`layout()` measures DOM, moves notes, re-measures; MathLive's internals as well). This is where overlaps and drift come from.
6. **The page cursor and the maths cursor are one tangled function.** `act()` mixes engine switching, edge hopping and edits; an empty note stands in for the free cursor.
7. **Every keystroke re-renders the whole note and snapshots the whole notebook.** This may be slow on your Redmi 14C; we have never measured.

**Verdict.** Keep the idea (tree with owned slots), rebuild the details. Reuse: notebook shell, storage, pages, keyboard layout, InkHand, update and back logic. Replace: the node format, cursor, renderer for edited maths, layout feedback loop, undo.

## 2. Proposed model

```
Block  { id, x, y, style, content: Row }          // a note on the page
Row    = [Node]
Node   = { id, type, ...fields, sup?: Row, sub?: Row }
```
- **Scripts are attached.** Any node can carry `sup` and `sub`. Typing `^` at the start creates a visible empty base node first. No `{}` hacks.
- **Slots are named and ordered by a registry**, one entry per construct. Navigation is generated from the registry, so every construct behaves the same way and a spacer can never exist (spacers live only in the renderer, never in the tree).

| Construct | Slots, in cursor order |
|---|---|
| fraction (stacked or slanted) | num, den |
| mixed number | whole, num, den |
| root | index (optional), radicand |
| log | base, argument |
| brackets | body |
| matrix | cells, row by row |
| power / subscript | attached to a base node |

- **Nodes keep meaning.** `{type:'op', name:'times'}`, `{type:'sym', name:'pi'}`, not raw LaTeX. LaTeX is an import and export format only.
- **Cursor is an address:** `{block, path:[[nodeIndex, slot], ...], offset}` or `{free:{x,y}}` for the page cursor. An empty note is no longer needed as a fake caret; a note is created on the first character.
- **Edits** go through one command layer (insert, delete, move, wrap, set style). Undo keeps immutable snapshots of the changed block together with the exact cursor (simple, fewer bugs than reversing each operation). Typing is grouped into one undo step.
- **Stable IDs** on every block, node and slot, so the AI teacher can say "change this denominator".
- **Meaning is derived.** The tree records what the student wrote (`2x` stays `2` next to `x`). A parser builds the mathematical meaning later, only when the AI checks working.

## 3. Cursor contract (generic, from the registry)

- **Right:** inside a row, move one position; at a node with slots, enter its first slot; at the end of a slot, go to the next slot of the same construct; at the end of the last slot, leave to just after the construct.
- **Left:** exact mirror. There is nothing between slots.
- **Up/down:** fraction num to den and back; power: up enters the exponent, down returns to the base; rows in a matrix; elsewhere the page cursor moves one row.
- **Backspace:** deletes the previous character; at the start of a slot it moves out; it never deletes a construct that has content; an empty construct is deleted whole; everything undoable.
- **Highlight:** the slot holding the cursor gets the soft tan fill (the same as an empty box).
- **Tap:** a tap inside a slot puts the cursor at the nearest position in it (needs slot rectangles, see below).

## 4. Rendering and layout

- **Own DOM renderer for the editable constructs** (fraction, mixed, slanted, power, root, brackets): every slot is a real element with `data-slot`. Slot rectangles, baselines and heights come straight from the elements. KaTeX stays for formulas we have no structure for (imported, opaque, read-only) and for export.
- **One pass:** render, measure, place. A note reports its own box (width, height, baseline) and the page places notes from those numbers. No second pass that moves things back.
- **To prove before we commit:** a small spike page ("Engine lab") on your phone: stacked, slanted and mixed fractions, nested three deep, with powers, in your handwriting font on the blue lines, to compare to KaTeX for look, speed and alignment.

## 5. Tests that must pass before a construct is "done"

1. **Model tests** (Node, no browser): slot counts per construct; cursor never lands outside a slot; every cursor address resolves; undo and redo restore document and cursor exactly.
2. **Random-sequence tests:** thousands of random keys, arrows, undo and redo; after each step the tree is valid.
3. **Pixel tests** against independently measured expectations (baseline on the blue line, nested fractions do not overlap the next note).
4. **Real-touch scenario tests** (tap a slot, type, arrow to the next slot, switch tab, undo).
5. **Android emulator in the build** with screenshots (catches the keyboard band).
6. **Your phone:** a short checklist per construct that you tick.

## 6. Order of work (each step is shippable)

1. Keyboard band fix (shipped as 0.3.7; waiting for your check).
2. Registry, tree, cursor and commands in Node with tests, no screen yet.
3. Engine lab page with the renderer spike, on your phone.
4. Fractions in the notebook (new notes only, behind a switch), then your acceptance list.
5. Powers, roots, brackets.
6. Convert old notes (they are test notes), delete Classic, MathLive and Hybrid, shrink the app.
7. Then matrices, logs, working layouts, then geometry on the same model.

## 7. Defaults I will use unless you object

- Mixed number: Right from the whole goes straight to the numerator, then the denominator, then out. Exactly three slots.
- A tap on the fraction key with digits just before the cursor makes those digits the numerator (as now).
- Backspace at the start of an empty denominator moves the cursor back to the numerator; it does not delete the fraction.
- Long expressions wrap at safe places; they never shrink below a readable size.
