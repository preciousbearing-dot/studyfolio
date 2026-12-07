# Engine spec v0.2.1 (addendum to v0.2, 7 Dec 2026)

## Page behaviours kept from the current notebook (his list, 7 Dec)
These are part of the plan, not optional. They are built and tried in the Engine lab (phase P2b) before the notebook uses the new engine (P4).

1. **Free cursor.** On an empty spot only a blinking line shows. Arrow keys move it in small steps over the page, through free space as well as notes (min x 34; the topic area has no lines).
2. **Dashed outline.** It appears after the first character and grows with the block as he types. A selected block shows it; an empty block is removed on leaving.
3. **Leaving and entering blocks.** At a block's edge the cursor steps out into free space and enters the next block on the row when it reaches it. Up and down move one row.
4. **Selection.** Select a range of characters or a whole block (tap, or hold and drag the handles), then delete, wrap, copy or move.
5. **Press and hold on a block:** move it, delete it, duplicate it. Each is one undo step.
6. **One caret** is ever drawn (already tested in the lab).

Model additions: block-level commands `moveBlock`, `deleteBlock`, `duplicateBlock` (with undo transactions and fuzz coverage), a page-cursor module (`hop`) that takes over where `nav.move` returns "edge", and outline rendering derived from the block's measured box.

## Phase order now
P1 core (done) -> P2 Engine lab (done, approved 7 Dec) -> **P3** persistence, export/import, backup, validation, quarantine, migration dry run -> **P2b** page behaviours in the lab (his approval) -> P4 notebook, new notebooks only -> P5 roots, brackets, logs, layouts, matrices -> Gate G -> P6 upgrade by copy -> P7 removal of the old engines (only on his explicit word).

## Corrections made while writing the P1 tests
Five expectations (K10, P4, P5, P8, P10) were changed to match the rules agreed in v0.2, not the other way round.

## Engine lab changes approved 7 Dec
Operators + - x / = and similar get 0.22 em of air on both sides (not when they only sign a number); stacked numerators sit about 3 px above the bar.
