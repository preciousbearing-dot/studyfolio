# The tools on the desk: plan after S6 (draft, 22 December 2026)

Talked through with Precious on 22 December. **Nothing here is built.** The detailed spec is `docs/spec/tools.md` (draft 1, 22 Dec) with its design at https://claude.ai/artifact/KJELpWEnD24TzBoJ7s68f2; he approves both before any building. Where this plan and the spec differ, the spec is right.
His vision: the student never has to leave StudyFolio. He learns, practises, draws, calculates and takes tests in one place.

## Decided by Precious
- The tools come before "Check my working".
- **Side toolbar**: on the side of the notebook, about the middle of the screen, away from the keyboard. Tools open from it and close back to it.
- **Rough paper** replaces the rough-work line (PAGE-15; he found that writing runs across it). It belongs to each page. It is a notebook page torn out and laid over the page: same size, everything the notebook can do, its own paper style (plain, dotted, squared, ruled...). It slides in from the right like a drawer, about 3/4 wide; its edge is pulled to any width; the main page can be dragged in the space left. A button closes it, the toolbar brings it back.
- **Working tables** for rough work, e.g. the LCM ladder (numbers across the top, primes down the side, a row for each division).
- **Calculator** built in, floating over the app, smooth to open and close.
- **Shapes** drawn both by dragging on the page and entirely from the keyboard, with sides and angles labelled: triangles (right-angled, isosceles, obtuse...), circles, rectangles; trigonometry, geometry, bearings and distances.
- Two modes: **intelligent scaling** (true proportions from the numbers typed, resized to fit the page) and **free sketch**.
- **Amani** as the AI partner, as in his Knowvia app (public repo `preciousbearing-dot/Knowvia`): reads the page and helps, also with questions apart from the page.

## Proposed by Claude, waiting for his yes in the spec
- The toolbar opens with a tap, not a swipe (Android Back and the page turn use the edges); it fades while writing and can be moved up and down; four or five tools, the rest under More.
- Working tables and long division on the main page too; the student does the dividing.
- The calculator gives exact answers (fractions, surds) and decimals, in degrees, with a history and "put on the page"; it does not solve whole questions; off in tests that do not allow it.
- A figure is structured data, never a picture, so it can be checked later. Finger and keyboard edit the same figure. A figure that cannot exist (hypotenuse shorter than a side) is refused with a kind explanation. A side too small to see: adjusted and marked "not to scale".
- Amani: a hint before the answer, never changes his work without asking, looks at the page only when asked. Reusable from Knowvia: `persona.js`, `voice.js`, `offline.js`/`device.js`, `net.js`, the plot in `figures.js`. AI goes through Conduit; no key inside the APK; how other students get it is undecided.
- More tools: question card, formula sheet, four-figure tables, ruler/protractor/compass, exam timer (with School).

## Order proposed
1. The ink glitch (below), side toolbar, rough paper with working tables. 2. Calculator. 3. Shapes and labels, both modes. 4. Bearings, constructions, graphs. 5. Amani. 6. Check my working, then School (roadmap of 17 December, in Notion).

## Open bug: dark blocks on the page with InkHand (his report and recording, 22 December, 0.9.3)
Built in 0.9.4 as three ways of drawing he can switch between (D-32, spec INK-08): the original, the fix and the fallback below. Waiting for his phone: which way stays clean.
- **Seen in the recording** (720x1640, 2:44): small dark grey blocks with straight edges, some with a cyan speck, lined up in columns and rows across different notes. They stand still, then change or go when that part of the page is drawn again. Printed fonts (about 1:35 to 1:53, Kalam and Patrick Hand): none, with the same notes and the rough-work line on. At about 1:54 he taps InkHand and about ten appear at once, on nothing newly typed. With two or three notes (0:00 to 0:28) none were found.
- **So not the rough-work line** (the first suspect, wrong). InkHand is the only style drawn as many stroked SVG paths; fonts are drawn from ready glyph pictures. Most likely the phone's graphics chip or its driver damages small tiles while drawing those paths. Not reproduced: CI and the emulator draw in software.
- **Proposed fix** (`src/js/inkpen.js`): draw each note's strokes with the processor into a canvas (`getContext('2d', { willReadFrequently: true })`) instead of an SVG, so the graphics chip only shows a finished picture. Same strokes, wobble, colours, hand and live writing. To mind: sharpness at every zoom (redraw at the new scale, a cap on size), memory (only notes near the view), the little pages in Pages and the page curl (a cloned canvas is empty: copy its picture), dark page, colours per character, typing speed (PERF-01).
- **Fallback** if a phone still shows blocks: build the strokes into a real font, drawn by the same path as Kalam, which showed none.
- **Proof**: old and new compared by pixels; a test that InkHand leaves no SVG strokes on the page; then his phone, with the steps of the recording.

## Check my working: rules proposed on 23 December, for his word
Built in 0.18.0 for the test app. Suggested as section CHK of `docs/spec/tools.md`:
- CHK-01 Only when asked; it says one thing at a time, and never the answer.
- CHK-02 A right line is never called wrong. When it is not sure it says "not checked".
- CHK-03 One slip is told once, on its own line; the lines after it are held against the slip.
- CHK-04 Rounding and π as he takes it are not slips.
- CHK-05 The hint comes only on a tap and gives the kind of slip, not the correction.
- CHK-06 Marks are never saved and never part of his writing. No internet needed.
