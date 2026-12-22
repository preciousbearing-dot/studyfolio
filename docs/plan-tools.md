# The tools on the desk: plan after S6 (draft, 22 December 2026)

Talked through with Precious on 22 December. **Nothing here is built.** Next: a detailed spec and a design on the canvas; he approves both before any building.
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

## Open bug (his report, 22 December, 0.9.3)
With the rough-work line on, small black ink marks flash around letters on the page while typing, on notes already written too. Not reproduced; cause unknown. First suspect: the page-tall dashed line (`.rgh` in `app.css`) being repainted. He is making a screen recording; ask whether it stops with the line off.
