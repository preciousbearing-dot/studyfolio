# StudyFolio: Notebook and Maths Keyboard Specification

**The one source of truth for building the notebook.**
Version 1.0, 19 December 2026. Owner: Precious (final say). Engineer: Claude.
Merged from three drafts, each checked line by line against the app as it stands (test app 0.7.3, commit 04e2d50):
- **G**: Gemini, *Notebook & Keyboard Behaviour Specification*.
- **C1**: ChatGPT, *Complete Engineer Handover v1.1*.
- **C2**: ChatGPT, *Complete Notebook Behaviour Specification*.

The three files are not kept as references. Everything in them that is useful is in this document, under a new ID; section 12 shows where each old section went.

---

## 0. How to use this document

**Rules for the document**
1. If this document and the code disagree, the document is right and the code changes. Code changes the document only when Precious approves the change; it is then logged in section 2.
2. Each behaviour has a single ID that never changes. Deleted items keep their ID and are marked *Withdrawn*.
3. The repo copy (`docs/spec/notebook.md`) holds the text. The Notion checklist holds the status of each item. Claude updates both in the same step.
4. An item is ticked only when it is built and its test passes. *Phone-verified* is a separate mark that only Precious can give, written `Phone ✓ <date>` at the end of the item's line.

**Item format**

`- [ ] **ID** Title · Priority · Stage · Status · Test · Sources`
- Rule: what must happen.
- Done when: the check that proves it.

| Field | Values |
|---|---|
| Priority | **MVP**: needed before 0.8 goes to main. **Next**: right after. **Later**: once the notebook is solid. |
| Stage | S0–S6 (section 10). |
| Status | **Built**: done, with an automatic test. **Partly**: some of it works. **Not built**. **Change**: built, but it must behave differently. |
| Test | **auto**: Playwright or engine test, judged on drawn pixels where it is about the screen. **phone**: checked by hand on the Redmi 14C. **both**. |
| Sources | Where the item came from, e.g. `G CUR-03 · C1 CUR-11 · C2 SCR-03`. **P** = Precious directly. **R** = Claude's review of the recordings. |

---

## 1. The product contract (frozen)

These twelve rules sit above everything else. A change that breaks one is a bug, however good it looks.

1. The page looks and behaves like ruled exercise-book paper.
2. Writing never overlaps other writing.
3. The cursor is always exactly where the next character will go.
4. Zoom changes only how big the page looks, never where anything is.
5. Neither keyboard ever covers the cursor or the line being written.
6. A tap is one action: it never also presses a key, opens a menu or moves something.
7. Maths is stored as editable structure (a fraction keeps its top and bottom), never as a picture.
8. Text and maths re-wrap when the font, size or width changes, and nothing is lost.
9. Every change to the writing can be undone.
10. Closing a keyboard never moves the page.
11. Work is saved on the phone, survives the app being killed, and needs no internet.
12. The notebook stays responsive on the Redmi 14C. InkHand and the page curl are decoration: they never slow typing or change content.

---

## 2. Decisions (settled)

| ID | Decision | By | Date |
|---|---|---|---|
| D-01 | The page is 1.67× wider than today. The wide view (today's 60%) is the normal view. | P | 18 Dec |
| D-02 | Zoom only enlarges. The normal view is the smallest. | P | 18 Dec |
| D-03 | Blue lines run the full width of the page. The red margin sits at the left edge of the screen in the normal view. | P | 18 Dec |
| D-04 | The cursor is the centre of attention, like a camera following it. Ruling R-04 defines how. | P | 18 Dec |
| D-05 | A tap that opens a keyboard never types a key. | P | 18 Dec |
| D-06 | Close the keyboard with Android Back or with a ▾ button on the keyboard bar. Both work for our keyboard and the phone keyboard. | P | 18 Dec |
| D-07 | xⁿ is removed from the Basic keys and **log** takes its place. Holding log gives log, log₁₀, log₂, log base b, ln, eˣ and 10ˣ. xⁿ stays in the x² hold group. | P | 18 Dec |
| D-08 | Numbering lives in a narrow column left of the red line. The cursor can go there and then shows numbering keys. Typing the number crosses into the writing. Next line puts the next number in the margin and crosses again. A tap anywhere else ends the loop. | P | 18 Dec |
| D-09 | Holding an empty line inserts one or more lines. Remove line takes an empty line out. | P | 18 Dec |
| D-10 | When inserted lines or growing writing reach the bottom, the page grows longer. Writing does not move onto the next page. | P | 19 Dec |
| D-11 | The reference phone is the Redmi 14C (8 GB, Helio G81-Ultra, Android 16). | P | 19 Dec |
| D-12 | After a number, **a/b** makes the number the top of the fraction (3 → 3/□). The **mixed fraction** key makes it the whole number (3 → 3 □/□). | P | 19 Dec |
| D-13 | Next line on an empty numbered step ends the list (the number disappears). | P | 19 Dec |
| D-14 | The page turn is a finger-tracked curl, which can be switched off in Aa Style. | P | 18 Dec |
| D-15 | Keyboard tabs: Basic, Algebra, Geometry & trig, Sets & stats, Calculus, ABC, Phone. Phone hands over to the Android keyboard. | P | Dec |
| D-16 | Basic notebook features work offline, with no API keys in the app. | P | Dec |
| D-17 | **Zoom is only for the moment.** It is never remembered: every notebook and every page opens at the normal view. Leaving the notebook resets it. A page turn happens only at the normal view: when zoomed, a swipe pans, and the student goes back to normal (pinch out or Fit) before turning. This replaces the drafts' "remember zoom per notebook" (G ZOM-04, C1 ZOOM-04, SET-06, C2 ZOM-05, SET-06). | P | 19 Dec |
| D-18 | **Fix his 19 Dec phone report before S2** (B-20, B-21, B-22): InkHand strokes follow every change in a note (INK-07); the cursor line stays above Gboard (VIEW-09); the Aa panel closes with a tap outside or a swipe up (STYLE-06). | P | 19 Dec |
| D-19 | **Old notes on the wider page**: all of them shift 34 units right, once, as built in 0.7.4 (not only those in the margin), so a page keeps its layout and nothing lands on its neighbour. | P | 19 Dec |
| D-20 | **A note growing sideways into rough work on its line** wraps before it: the note carries on on the next line before it reaches the rough work, and the rough work stays where it is (as built in 0.7.7). See TYPE-06. | P | 19 Dec |
| D-21 | **Borrowed colour.** Holding an ink dot borrows that ink for the moment: its dot pulses slowly (a dashed ring, not a fast blink), and everything written, boxed or underlined while it pulses uses it. Tapping the same dot ends the borrow and goes back to the ink in use before; tapping another dot ends it and that ink is used from then on. The borrow stays on until one of those taps. Undo works as usual. See NOTE-14, NOTE-18. | P | 19 Dec |
| D-22 | **A box and an underline have their own colour**, separate from the writing (a blue note can be boxed in red, and one box can hold writing in two inks). **Recolour after the fact**: the hold menu's Colour row offers Writing, Box and Underline (only the parts the note has), then the colour; with the note held, a tap right on its box edge or underline picks just that line, with its colours (a plain tap there still goes into the writing, NOTE-02). Changing one part never changes another. See NOTE-15..17. | P | 19 Dec |
| D-23 | **One release, 0.8.0**, holds the colours (D-21, D-22) and the wrapping planned as 0.7.9 (PAGE-07, TYPE-07, MATH-12, EDGE-08..10, EDGE-13, EDGE-28). There is no 0.7.9. | P | 19 Dec |
| D-24 | **Tapping an ink dot** chooses the ink for what is written next; it does not recolour the note being written (with the borrowed colour it would also recolour what was borrowed). The pressed dot always shows that ink. To recolour a note: hold it, Style, Colour (NOTE-16). Closes Q-07 ("Keep it"). | P | 19 Dec |
| D-25 | **Aa docks where the keyboard sits** (his idea, 20 Dec, "Yes, add the Aa card"): Aa takes the keyboard's place at the keyboard's own height (our keys or Gboard), with the bar above it where it was; the page stays in view above it with the line being written kept above it, so every change shows on the writing while he makes it. It is frosted glass: the page shows through, softly blurred, controls crisp in light and dark. A tap on the page, a swipe down on it, its handle or Back closes it, and the keyboard that was up comes back. See STYLE-01, STYLE-06. | P | 20 Dec |
| D-26 | **0.8.4 goes to `main` before S5** (his word, 20 Dec: "they all pass. So you can merge now"): every test release up to 0.8.4 passed his phone checks, so the stable app moves from 0.5.1 to 0.8.4. The MVP items of S4 part 2 and S5 are still open and reach the stable app in later merges, each after his phone check. Replaces the rule that nothing goes to `main` before S5 (section 10, S5 row). | P | 20 Dec |
| D-27 | **The top bar within easy reach** (his 21 Dec report: tapping the very top edge is hard, and a new user would not know the bar is there; his word: "include the pill build and the thumb button" in 0.8.8). A **page pill** is always in sight just under the top of the screen (page number and save dot): a tap opens the top bar, and with the bar open it hangs under the bar as a handle that closes it. A **menu button** at the right end of the tool row opens the same bar within the thumb's reach. A tap on the page, the pill or Back closes the bar (Back after Aa, before the keys, GEST-02). No swipe down from the top edge: it would clash with Android's notification shade. The page number inside the bar opens Pages (BOOK-07). See BOOK-12. | P | 21 Dec |
| D-28 | **A guided tour for new users, later** (his words, 21 Dec: once the app is built well): coach marks that point out every key, tab and feature (labels on buttons) so a new student finds everything. Not before the app is complete; listed in S6 Later. | P | 21 Dec |
| D-29 | **A smaller page pill, out of the way** (his 22 Dec report, with a screenshot: the 0.8.8 pill sat on his first line and hid what he wrote; "it's too big, and it's kind of like taking more attention ... the attention should be on the pages"; his word on the plan: "I like your plan", built alone as 0.8.9 before the merge). The pill shows only the page number and the save dot (no arrow), small and in a soft see-through tint, at the top right just under the date. It is hidden until a notebook opens, a page turns, he scrolls the page himself or the keys close; then it shows and fades after about 2.6 s, the keys staying as they are. It does not show on taps or keys while writing (it would flicker). If the cursor or any writing is under it, it goes at once. A failed save keeps it in sight with its red dot until saving works. While it shows, a tap opens the top bar; faded, it takes no taps. The menu button in the tool row (D-27) opens the bar at any time. With the bar open there is no pill (the bar has the page number and the save dot); the bar closes by the menu button, a tap on the page, Back or a swipe. Replaces the always-visible pill of D-27. See BOOK-12. | P | 22 Dec |
| D-30 | **0.8.5 to 0.8.9 go to `main`** (his word, 22 Dec, after every phone check of 0.8.5 to 0.8.9 passed: "All the tests passed ... you are going to merge this, to the main app"; "Merge, page in session 1"). The stable app moves from 0.8.4 to 0.8.9, with S4 and S5 complete. S6 starts after the merge. | P | 22 Dec |
| D-31 | **The page has its own light or dark, apart from the app** (his idea, 22 Dec: "sometimes I might want the app to be in dark mode ... and maybe the keyboard as well ... But I would like the page itself, to be in light mode ... a settings included in the AA card ... so that irrespective of any theme I'm using or any mode I'm using in the app, I'm able to change the page itself either to ... light mode or dark mode"; his word on Claude's plan: "Merge, page in session 1"). Aa gets a **Page** row: **Match app** (as today, the default), **Light**, **Dark**. One setting for all notebooks, kept with the other look settings (STYLE-02). It works with every theme (Forest, Midnight, Cocoa, Pure) in either mode: the keys, bars, panels and screens follow the app; only the page (paper, rules, margin, writing) follows this choice. On a light page the inks keep their real colours (no lighter redraw of navy and black, as dark mode does today); on a dark page they are drawn lighter as now. Built in S6 session 1 with items 1 to 3; paper styles (PAGE-14) join the same Page row in session 2. See STYLE-07. | P | 22 Dec |
| D-32 | **InkHand drawn three ways, for him to compare** (his recording of dark blocks on 0.9.3, and his word, 22 Dec: "we are not going to discard the way the ink ... works right now. We are going to build the first fix and the second fix ... I want to be able to test those 3 settings to see which one is best. Then maybe we can decide to discard the rest and pick the best, or ... keep all of them"). Released alone as 0.9.4 in the test app, before the tools. | P | 22 Dec |
| D-33 | **The tools on the desk begin** (his word on the spec's design, 22 Dec: "I'm impressed ... you can start working on ... the first one ... right now"). `tools.md` holds them, with their own decisions TD-01 onwards. PAGE-15, the rough-work line, is withdrawn: rough paper takes its place (tools.md RGH-01..10), and pages that had the line keep all their writing. | P | 22 Dec |
| D-34 | **All three ways of drawing InkHand stay for now** (INK-08). He does not choose yet; Picture stays the one a new notebook starts with. He passed every phone check of the test app up to 0.9.8. | P | 22 Dec |
| D-35 | **0.9.0 to 0.9.8 go to `main`** (his word, 22 Dec, after his phone checks passed: "you can merge 0.9.8 to the main app"). The stable app moves from 0.8.9 to 0.9.8, with S6 and the tools T1 and T2. Shapes (T3) come next, in the test app first. | P | 22 Dec |
| D-36 | **The app gets the brand's new look, and the notebook keeps both** (his word, 25 Dec: "Yes, start building the new look into the test app"; "switch between both designs, don't throw away them"). A permanent switch, Settings, Appearance: The new look, or As it was. Only the dress differs: keys, tabs, places, colour dots, undo and redo, writing size and page width are the same (`tests/test_skin.py`). In the new look all tools show at once; DESK-10's scrolling column stays in the old one. Test app first. | P | 25 Dec |

## 3. Conflicts between the drafts, and the rulings

| ID | Conflict | Ruling | Why |
|---|---|---|---|
| R-01 | log key. G wants log in place of ±. C1 wants to keep the power key. C2 wants powers as log's hold options. | D-07 stands: log replaces **xⁿ**. ± stays. | xⁿ is already in the x² hold group (`keyboard.js`), so no power is lost. All three drafts assumed it would be. |
| R-02 | Writing placement. C1 wants document-style flow. G keeps free (x, line) placement. | Free placement stays, under hard collision rules: **push-down** (NOTE-04) and **tap-into-existing** (NOTE-02). | Free placement is what makes it feel like an exercise book (rough work on the right, steps anywhere). Push-down gives the safety C1 asked for. |
| R-03 | Zoom limits. C2 has a separate minimum; G has 100–300%. | Minimum 100% (normal view, D-02). **Maximum 500%.** | On the wider page, 500% gives the same letter size as today's 300%, so close reading doesn't get worse. |
| R-04 | Cursor camera. Taken literally, D-04 means re-centring on every letter. | A **comfort zone**: the page moves only when the cursor would leave it (VIEW-08). | All three drafts warn that constant centring makes you dizzy. This keeps Precious's intent. |
| R-05 | Margin cross-over. G also crosses on • and space. | Cross on `.` `)` `•`, and on the **→ Write** key. Space does not cross. | Space inside a margin label is rare. Crossing on space would break "1 a" style labels. |
| R-06 | G wants Next line to keep consecutive steps in one note. | No. Each step is its own note, aligned under the previous one (LINE-05). Steps are grouped by their numbering, not by merging. | One note per line keeps push-down, numbering and future line-by-line checking simple. |
| R-07 | Recording sections. C1 and C2 describe an older 2:24 recording. G has some wrong times (e.g. "2:02 jumps to Page 1"). | Replaced by Claude's frame-checked lists (section 6). | Evidence must match what was recorded. |
| R-08 | Undo limit. G says 50 per page; C2 says 100 per page and 300 in total. | 100 per page (as built), kept per page while the notebook is open (UNDO-08). | Already built and tested at 100. |
| R-09 | Autosave timing. G and C2 say 400 ms. | 200 ms (as built), plus a save when the app is hidden. | Shorter is safer. Writes are per page, so the cost is small. |
| R-10 | Notes. C2 treats notes as resizable boxes. | Notes are not resizable. Their width comes from their content and the page edge. | Resizing boxes is a canvas-app feature, not an exercise-book one. |
| R-11 | Enter vs Next. C1 wants a separate contextual "Next" key. | One **next line** key, with meaning by context (KEY-10). ◀ ▶ move between slots. | Fewer keys. The ▶ key already steps through slots. |
| R-12 | Landscape. C1 and C2 have many rotation rules. | MVP is portrait-locked. Landscape is *Next* (EDGE-30..33). | Rotation multiplies the risk of keyboard and viewport bugs. Locking costs the student nothing now. |
| R-13 | Long-press timing. G: 400 ms for notes, 220 ms for keys. | Notes and lines: 420 ms (as built). Keys: 300 ms. | 220 ms fires during a normal slow tap on a budget phone. |
| R-14 | Device class. G targets 2–3 GB phones. | Redmi 14C is the reference (D-11), with a budget check on an emulator profile set to 3 GB. | Precious's phone first, without forgetting poorer students. |

---

## 4. Page geometry (numbers to build with)

All positions are in **page units**. The page is drawn scaled, so 1 unit is not 1 screen pixel. These values are the starting point; the drawn result on the Redmi 14C is the final judge.

| Constant | Today | New | Note |
|---|---|---|---|
| Page width | 360 | **600** | D-01 (360 × 1.67). |
| Normal view | page = screen width × 1 | page = screen width (100%) | Writing looks the size of today's 60%. |
| Zoom range | 100–300% | **100–500%** | R-03. |
| Line pitch | 32 | 32 | Blue line every 32 units. |
| Header (date, title) | 0–96 | 0–96 | Line 1 starts at 96. |
| Margin column (numbers) | none | **0–60** | Left of the red line. |
| Red line | 34 | **60** | |
| Writing starts | 34 | **68** | |
| Writing stops (right) | 346 | **586** | 14 units before the paper edge. |
| Page length | 1408 fixed | **1408 at the start, grows by whole lines** | D-10. Shrinks back to 1408 when empty lines at the end are removed. |
| Old notebooks | — | Every note moves 34 right once (D-19); the page gets wider on the right. | Nothing overlaps. Margin numbers start empty. |

---

## 5. Behaviours

### 5.1 PAGE: paper and layout

- [ ] **PAGE-01** Ruled exercise-book paper · MVP · S1 · Built · auto · G LAY-02 · C1 PAGE-01, PAGE-08 · C2 PAG-01, PAG-04
  - Rule: light paper, blue lines at an even pitch, one red margin line, the same on every page unless its style was changed.
  - Done when: a pixel check on two pages finds lines at the same positions; zooming never separates the lines or margin from the paper.
- [x] **PAGE-02** Wider page · MVP · S1 · Built · both · P · G LAY-01 · C1 PAGE-03 · C2 PAG-02
  - Rule: the page is 600 units wide (section 4).
  - Done when: in the normal view, the page fills the screen width exactly, with no grey either side, and a test line of text is 0.6× its 0.7.3 size on screen.
- [x] **PAGE-03** Normal view is the wide view · MVP · S1 · Built · both · P · C1 PAGE-04 · C2 PAG-03
  - Rule: a notebook and every page open at 100% (page = screen width). Zoom is never remembered (D-17, VIEW-05).
  - Done when: a new notebook opens with the red margin at the left screen edge and the right paper edge at the right screen edge.
- [x] **PAGE-04** Lines span the full width · MVP · S1 · Built · auto · P · G LAY-02
  - Rule: blue lines run from the left paper edge to the right paper edge, through the margin column.
  - Done when: a pixel check finds blue on each ruled row in the first and last 4% of the page width.
- [x] **PAGE-05** Margin column · MVP · S1 · Built · auto · P · C1 PAGE-07 · C2 PAG-06
  - Rule: the 0–60 column holds only numbering; writing starts at 68.
  - Done when: no note can be placed or moved with any part left of 68; numbers never cross the red line.
- [ ] **PAGE-06** Header kept clear · MVP · S1 · Built · auto · G LAY-03
  - Rule: the date (top right) and the header area above line 1 never collide with writing on line 1.
  - Done when: writing a full line 1 leaves the date untouched.
- [x] **PAGE-07** Nothing cut off at the right · MVP · S2 · Built · auto · R · G TYP-02 · C1 PAGE-06, NOTE-12 · C2 PAG-05 · Phone ✓ 20 Dec
  - Rule: no character is drawn past 586. Long writing wraps (TYPE-06); old notes that stick out are re-wrapped when the page opens.
  - Done when: a pixel check on the test notebook and on old notebooks finds no ink right of 586.
- [x] **PAGE-08** Page grows longer · MVP · S2 · Built · both · P D-10 · G LAY-01, LIN-02 · C1 PAGE-09, EDGE-43, EDGE-48 · C2 Q-03 · Phone ✓ 19 Dec
  - Rule: when writing, inserted lines or a move would pass the bottom line, the page grows by whole lines. Ruling continues on the new part.
  - Done when: inserting 5 lines above writing on the last line makes the page 5 lines longer, with that writing still whole and reachable.
- [x] **PAGE-09** Page shrinks back · Next · S2 · Built · auto · Phone ✓ 19 Dec
  - Rule: when empty lines at the end are removed, the page shrinks, never below 1408.
  - Done when: grow by 10, remove 10 empty lines, and the length is 1408 again.
- [ ] **PAGE-10** Geometry is stored in page units · MVP · S1 · Built · auto · C1 PAGE-05 · C2 PAG-07
  - Rule: positions are stored in page units, never in screen pixels.
  - Done when: zooming, a narrower phone or a different density does not change any stored position.
- [x] **PAGE-11** Old notebooks keep their writing in place · MVP · S1 · Built · auto
  - Rule: on the wider page, every old note moves 34 units right, once (D-19), so the writing keeps its layout and no note lands on another; anything that would still start left of 68 starts at 68. y is kept.
  - Done when: converting the test fixtures of 0.7.3 notebooks gives no overlap, no clipping and no lost text.
- [x] **PAGE-12** Clean empty page · MVP · S2 · Built · auto · C2 PAG-10, EDGE-01, EDGE-38 · C1 LINE-12
  - Rule: an empty page shows paper only: no empty boxes, brackets or invisible notes.
  - Done when: a page cleared with ⌫ has an empty `order` and draws the same as a new page.
- [x] **PAGE-13** Page title kept apart · Next · S6 · Built · auto · C2 PAG-09
  - Rule: an optional page title is stored apart from the writing and sits in the header.
  - Done when: editing the title never changes line 1.
  - 0.9.1: `book.looks[pageId].title` (at most 60 characters, plain text), apart from the page's `blocks`. Aa > Add a title opens a small sheet with the phone keyboard; a tap on the title opens it again. With a title the header is kept for it: a tap, ▲ or a dropped note there goes to line 1. If there is writing in the header already, he is asked to move it first. Pages and Recently deleted show the title. Test: `test_paper.py`.
- [x] **PAGE-14** Paper styles · Later · S6 · Built · both · G SET-01 (paper), G Q-2 · C2 — · Phone ✓ 22 Dec
  - Rule: a page can be ruled, graph (for WAEC graphs) or plain. The style is per page.
  - Done when: a notebook can mix a ruled page and a graph page.
  - 0.9.1: Ruled, Squared (16-unit squares, every second line a writing line), Graph (small squares, 5 to a big one), Dotted and Plain, in Aa's Page row after Match app / Light / Dark. Per page (`book.looks[pageId].paper`); without one a page has the notebook's paper (`book.paper`), as before. "… on every page" sets the notebook and clears the pages' own. The writing never moves. Test: `test_paper.py` (pixels), `pagelist.mjs`.
- [x] **PAGE-15** Rough-work column · Later · S6 · Withdrawn (D-33, 0.9.5) · phone · G Q-1
  - Rule: an optional faint vertical line marks the right third as rough work. Writing there is normal writing.
  - Done when: it can be switched on per page and is purely visual.
  - 0.9.1: Aa > Rough-work line: a faint broken line at x = 400 with a small "Rough work" name at its top, per page (`book.looks[pageId].rough`). Test: `test_paper.py`.

### 5.2 VIEW: zoom, scrolling and the cursor camera

- [ ] **VIEW-01** Pinch to zoom · MVP · S1 · Built · both · G ZOM-02 · C1 ZOOM-01 · C2 ZOM-01, ZOM-02
  - Rule: a two-finger pinch zooms around the point between the fingers. It never types, taps, moves a note or turns a page.
  - Done when: the word under the fingers stays under them (within 8 px), and a pinch over notes changes no document data.
- [x] **VIEW-02** Smallest zoom is the normal view · MVP · S1 · Built · both · P D-02 · G ZOM-01 · C1 ZOOM-03 · C2 ZOM-03
  - Rule: pinching in at 100% stops with a gentle rubber-band and settles back. No grey gutters.
  - Done when: a pinch-in at 100% leaves the page edges flush with the screen edges.
- [ ] **VIEW-03** Largest zoom 500% · MVP · S1 · Partly · auto · R-03 · C2 ZOM-04
  - Rule: zoom stops at 500%, with the writing still sharp.
  - Done when: at 500%, a screenshot of a fraction bar shows crisp edges (no blur from scaling a bitmap).
- [ ] **VIEW-04** Zoom changes only the view · MVP · S1 · Built · auto · C1 ZOOM-02, ZOOM-08 · C2 PAG-07 · C2 EDGE-26
  - Rule: zoom never changes the document, the wrap points or the cursor's logical place.
  - Done when: the saved page is byte-identical before and after zooming in and back out.
- [x] **VIEW-05** Zoom is never remembered · MVP · S1 · Built · auto · P D-17 · (replaces G ZOM-04 · C1 ZOOM-04, SET-06 · C2 ZOM-05, SET-06)
  - Rule: closing the notebook, leaving the app's notebook screen, or turning a page sets zoom back to 100%. Each page still remembers its scroll position and cursor.
  - Done when: zoom to 250%, close the notebook and reopen it, and it is at 100%; the same after a turn and a turn back.
- [x] **VIEW-06** Fit button · MVP · S1 · Built · auto · G ZOM-06 · C1 ZOOM-05 · C2 ZOM-06
  - Rule: Fit animates back to 100% in under 300 ms, keeping the cursor's line in view.
  - Done when: Fit from 400% at the far right returns to 100% with the cursor's line still on screen.
- [ ] **VIEW-07** Pan when zoomed · MVP · S1 · Partly · both · G ZOM-03 · C1 ZOOM-07, ZOOM-10 · C2 SCR-01
  - Rule: above 100%, one finger pans in any direction, with momentum, stopping hard at the paper edges.
  - Done when: at 300%, every corner of the page can be reached; nothing outside the paper shows.
- [x] **VIEW-08** Cursor camera (comfort zone) · MVP · S1 · Built · both · P D-04 · R-04 · G CUR-04 · C1 §22.2 · C2 SCR-05
  - Rule: the comfort zone is the visible page area above the keyboard, minus one line at the bottom and 24 px at each side. While the cursor is inside it, the page does not move. When typing, wrapping, next line or ◀ ▶ would take the cursor out, the page moves the least amount that brings it back, sideways included when zoomed.
  - Done when: typing three wrapped lines near the keyboard keeps every new character visible; typing in the middle of the screen moves nothing.
- [x] **VIEW-09** Keyboard opening lifts the line only if needed · MVP · S1 · Built · both · P · R · G CUR-03 · C1 CUR-11, PHONE-04 · C2 SCR-03, CUR-03 · Phone ✓ 19 Dec
  - Rule: when either keyboard opens, if the cursor's line and one line below it would be covered, the page scrolls just enough to show them; otherwise it does not move. This uses the keyboard's real height, measured after it has appeared.
  - Done when: tapping line 2 opens the keyboard with zero movement; tapping the last visible line lifts it to sit one line above the keyboard; both pass with our keyboard and with Gboard. (19 Dec: fails with Gboard on his phone, B-21. 0.7.6: passes in the browser and on the emulator. 19 Dec, 0.7.8: passes on his phone.)
- [x] **VIEW-10** Keyboard closing never moves the page · MVP · S1 · Built · both · P · R · G CUR-05 · C1 PHONE-05, GEST-05 · C2 SCR-04
  - Rule: closing a keyboard (▾, Back, Hide) leaves every line where it was on screen. If the page had been lifted past its real bottom to make room, it settles to the bottom smoothly.
  - Done when: open and close five times at different scroll positions; the drift is 0 px.
- [x] **VIEW-11** Zoom pill never covers keys or writing · MVP · S1 · Built · auto · R · G ZOM-05 · C1 ZOOM-06, PAGE-11 · C2 SCR-06
  - Rule: the zoom pill (`180% · Fit`) sits top-left under the bar, shows while pinching and for 1.5 s after, then fades to a small badge. It never sits over the keyboard or tools.
  - Done when: a pixel check at 200% with the keyboard open finds no overlap between the pill and any key or tool.
- [x] **VIEW-12** Zoom with the keyboard open · MVP · S1 · Built · both · C1 ZOOM-09 · C2 EDGE-17
  - Rule: pinching while the keyboard is open is allowed. Afterwards the camera rule (VIEW-08) brings the cursor back into the comfort zone.
  - Done when: pinch to 300% with the keyboard open; the cursor's line ends visible above the keyboard.
- [ ] **VIEW-13** Gesture priorities · MVP · S1 · Partly · auto · C1 GEST-06, NOTE-14 · C2 SCR-02, SCR-07 · G mistake 7
  - Rule:
    1. Two fingers: zoom.
    2. One-finger hold (420 ms, under 10 px of movement): menu.
    3. One-finger drag: at 100%, a vertical drag scrolls and a sideways drag turns the page (VIEW-14); above 100%, any drag pans.
    4. A short touch moving less than 10 px: tap.
  - Done when: the gesture test suite (TEST-08) shows each gesture doing only its own action, 50 times in a row.
- [x] **VIEW-14** Back to normal before a page turn · MVP · S1 · Built · both · P D-17 · G PAG-01 · C1 EDGE-12
  - Rule: above 100%, one-finger swipes only pan; they never start a curl. Panning hard against the left or right paper edge shows a short hint: "Pinch out or tap Fit to turn the page". The page pill's turn arrows, used while zoomed, first animate to 100% and then turn.
  - Done when: at 220%, panning hard into either side never starts a curl, and the hint appears once; at 100% the same swipe turns the page.

### 5.3 CUR: cursor and selection

- [x] **CUR-01** Tap places the cursor exactly · MVP · S1 · Built · both · P · R · G CUR-01 · C1 CUR-01, CUR-03, AT-11 · C2 CUR-01 · Phone ✓ 19 Dec
  - Rule: a tap maps through the zoom and scroll to page units, using the same numbers the page is drawn with. Inside a note, the cursor goes to the nearest character or slot boundary (until 0.7.6 a tap inside a note started a new note instead, B-20). On empty paper, it goes to the tapped x on the tapped line.
  - Done when: at 100%, 180%, 300% and 500%, with and without the keyboard open, a tap on an empty line puts the cursor within 4 px of the fingertip on that line (checked on drawn pixels).
- [x] **CUR-02** The opening tap never types · MVP · S1 · Built · both · P D-05 · R · G KEY-01 · C1 GEST-02, EDGE-02, AT-01 · C2 CUR-04, KEY-09
  - Rule: the touch that opens a keyboard is used up completely. Keys ignore any pointer that started before the keyboard appeared, and the keyboard takes no key presses for its first 250 ms.
  - Done when: 30 taps at the spot where a key will appear (bottom of the screen, keyboard closed) type nothing at all.
- [ ] **CUR-03** Cursor stored as a document address · MVP · S1 · Built · auto · C1 CUR-02 · C2 CUR-02
  - Rule: the cursor is stored as (note, slot, index), or as a free point (x, line).
  - Done when: re-drawing, zooming, re-wrapping and save/reopen keep it at the same logical place.
- [ ] **CUR-04** One cursor only · MVP · S1 · Built · auto · G EDG-01 · C1 CUR-04, EDGE-03, EDGE-07
  - Rule: rapid or two-finger taps never make two cursors or empty notes.
  - Done when: five quick taps on empty paper leave one steady cursor and an open keyboard.
- [ ] **CUR-05** Visible cursor · MVP · S1 · Built · auto · C1 CUR-05, ACC-05 · C2 CUR-03
  - Rule: the cursor is visible over paper, highlight and all four inks.
  - Done when: a pixel-contrast check passes on each background.
- [ ] **CUR-06** Cursor follows re-wrap · MVP · S2 · Built · auto · C1 CUR-06
  - Rule: after re-wrapping, the cursor is at the same character boundary.
  - Done when: a font change with the cursor mid-word leaves it mid-word.
- [ ] **CUR-07** Cursor inside maths slots · MVP · S1 · Built · auto · C1 CUR-07 · C2 CUR-08
  - Rule: the cursor can stand in every slot (top, bottom, power, root, base, matrix cell), and typing changes only that slot.
  - Done when: the engine acceptance tests for slots pass.
- [ ] **CUR-08** ◀ ▶ order · MVP · S1 · Built · auto · G MTH-01 · C1 CUR-08 · C2 CUR-05
  - Rule: ◀ and ▶ visit every insertion point once, in reading order, entering and leaving structures.
  - Done when: ▶ from before a fraction to after it visits: top (each character), bottom (each character), after.
- [ ] **CUR-09** Up and down by line · Next · S6 · Partly · auto · C2 CUR-06 · C1 —
  - Rule: up and down keep the preferred x where possible, and land in the nearest note on that line or at a free point.
  - Done when: moving through lines of uneven length returns to the starting x.
- [x] **CUR-10** Cursor handle · Next · S6 · Built · phone · G CUR-02 · C1 CUR-09, ACC-07 · C2 SEL-02 · Phone ✓ 22 Dec
  - Rule: a teardrop handle under the cursor can be dragged character by character, into and out of slots, without scrolling or dragging the note.
  - Done when: dragging it lands between `6` and `+` in `8 × 6 + 3` first time.
  - 0.9.0: after a tap into writing a teardrop handle stands under the cursor for 5 s (gone at the next key); dragging it moves the cursor to the character under a point just above the finger, in any note, never scrolling or moving a note; a tap on it offers Paste, Select, Select all. Test: `test_select.py`.
- [x] **CUR-11** Cursor kept through keyboard changes · MVP · S1 · Built · both · C1 CUR-10, KEY-18, PHONE-09, PHONE-10 · C2 KEY-03, PHN-04, PHN-05
  - Rule: closing, reopening or switching keyboards (including Phone) keeps the cursor exactly.
  - Done when: type `2x`, switch to Phone, type ` plus`, switch to Basic, type `3`; the result is `2x plus3` in one note.
- [x] **CUR-12** Select a word or range · Next · S6 · Built · both · G CUR-06 · C1 CUR-13, EDIT-12 · C2 SEL-01, SEL-04 · Phone ✓ 22 Dec
  - Rule: double-tap selects a word or number, with handles and a bar (Cut, Copy, Paste, Delete, Style) that stays on screen. A tap elsewhere collapses the selection.
  - Done when: double-tapping `965855` selects it all, and typing replaces exactly it.
  - 0.9.0: double tap = two taps on one note within 400 ms; a word is the run of nodes between spaces in that row (a fraction or root inside it counts). The bar is Cut, Copy, Paste, Delete and a Colour row (Style is the colour, for the selection; a box or highlight stays whole-note in the hold menu). Handles at both ends. Test: `test_select.py`, `tests/engine/clip.mjs`.
- [x] **CUR-13** Selection across maths · Next · S6 · Built · auto · C1 CUR-14, MATH-18 · C2 SEL-03
  - Rule: a selection that touches a structure takes the whole structure, never half of it.
  - Done when: selecting from inside a fraction's top to the text after it selects the whole fraction and the text.
  - 0.9.0: `engine/clip.js` spanSelection lifts both ends to the deepest row holding both; an end inside a structure takes the whole structure.
- [x] **CUR-14** Selection kept on re-draw · MVP · S6 · Built · auto · C1 CUR-12
  - Rule: a selection stays on the same content through re-draws and look changes.
  - Done when: selecting, then changing ink colour, keeps the same range.
  - 0.9.0: the selection's colour (bar) keeps the same range; a redraw, Fit and a look change keep it.

### 5.4 TYPE: typing and text

- [ ] **TYPE-01** Type at the cursor · MVP · S1 · Built · auto · G TYP-01 · C1 EDIT-01, EDIT-09, EDIT-10 · C2 TYP-01, TYP-02
  - Rule: every character goes in at the cursor and pushes later characters right.
  - Done when: the cursor before `3` in `8 × 6 + 3`, then typing `2`, gives `8 × 6 + 23`.
- [ ] **TYPE-02** Backspace stays within its note · MVP · S1 · Built · auto · G TYP-03 · C1 EDIT-02 · C2 TYP-03
  - Rule: ⌫ deletes one item before the cursor. At the start of a wrapped line it joins back to the line above (same note). At the very start of a note it does nothing; it never deletes another note.
  - Done when: holding ⌫ empties the note and stops.
- [x] **TYPE-03** Hold ⌫ to delete faster · Next · S4 · Built · phone · G TYP-04 · Phone ✓ 20 Dec
  - Rule: holding ⌫ repeats every 80 ms; after 1 s it deletes whole words or terms every 120 ms.
  - Done when: a 15-word sentence clears in under 2 s of holding.
  - 0.8.3: from 1.4 s three words a step (Claude's choice: the 80/120 ms timings alone take 2.6 s for 15 words, so the Done-when could not hold). His word can change it.
- [ ] **TYPE-04** Forward delete · Later · S6 · Not built · auto · C1 EDIT-03 · C2 TYP-04
  - Rule: a Delete key in the ABC tab hold group removes the item after the cursor.
  - Done when: boundary tests around text and structures pass.
- [ ] **TYPE-05** Empty notes vanish · MVP · S2 · Built · auto · G EDG-06 · C1 EDIT-11
  - Rule: a note emptied by ⌫ is removed in the same step.
  - Done when: tapping its old spot afterwards behaves like a new line.
- [ ] **TYPE-06** Wrap at the right edge · MVP · S2 · Built · auto · G TYP-02, EDG-03 · C1 EDIT-06, EDIT-07 · C2 TYP-07, EDGE-02
  - Rule: at 586 the word being typed moves to the next line, under the note's start x. A word or number too long for a line breaks at the last character that fits. Lines break after operators (+ − = …) when possible. Writing further along the same line (rough work) counts as the edge: the note wraps before it and the rough work stays put (D-20).
  - Done when: 50 nines in a row wrap before the edge; a sentence never cuts a word.
- [x] **TYPE-07** Re-wrap when the look changes · MVP · S2 · Built · auto · R · G NOT-07 · C1 EDIT-08, LINE-07, LINE-08, LINE-09 · C2 TYP-08, TYP-12 · Phone ✓ 20 Dec
  - Rule: changing the font, the size or the page width re-measures every note on the page. It re-wraps them and pushes lower notes down (NOTE-04). Text is never lost or clipped.
  - Done when: sizes 18→32 and each font, on a full test page: no overlap and no ink past 586 (pixel check), and the text is identical.
- [ ] **TYPE-08** Space shows at once · MVP · S1 · Built · auto · C1 — · R
  - Rule: a space is drawn as soon as it is typed, not on the next letter.
  - Done when: `a␣` shows a visible gap before the next key.
- [x] **TYPE-09** Operator spacing · Next · S4 · Built · auto · G TYP-06 · C1 MATH-10
  - Rule: binary operators get a thin gap on each side; a minus at the start of a term (−5) stays tight.
  - Done when: `8×6+3=51` and `−5` draw as specified (pixel gaps).
- [x] **TYPE-10** Paste · Next · S6 · Built · auto · C1 EDIT-13 · C2 TYP-09, EDGE-44
  - Rule: pasted content enters at the cursor as plain characters, cleaned, as one undo step. Nothing from the clipboard becomes LaTeX or HTML.
  - Done when: pasting `<script>` or `\href` shows those characters as plain text.
  - 0.9.0: Paste (selection bar, the cursor handle's bar, the line menu) reads the phone's clipboard (Android's, through the app's own StudyFolioClipboard plugin); what was copied here comes back as maths, anything else as plain characters, cleaned (`engine/clip.js` fromText). Several lines become notes under each other. One undo step.
- [x] **TYPE-11** Copy and cut · Next · S6 · Built · both · C2 TYP-10, EDGE-43 · Phone ✓ 22 Dec
  - Rule: copy and cut work on the selection with the Android clipboard. If the clipboard fails, the content stays.
  - Done when: copying, then pasting in another app, gives readable text.
  - 0.9.0: Copy and Cut put plain text on the phone's clipboard (x², √16, (x+1)/2) and keep the maths for pasting here. If the phone's clipboard refuses, a cut takes nothing away.
- [x] **TYPE-12** Typing maths with the phone keyboard · Later · S6 · Built · auto · C1 MATH-15, Q-06
  - Rule: in Phone mode, `x^2`, `sqrt(16)`, `1/2` and `log(10)` can be turned into structures with a "Make maths" chip. If conversion fails, the original text stays.
  - Done when: each example becomes the right structure.
  - 0.9.0 (part 2): on the Phone tab a **Make maths** chip shows in the tab strip when the word just typed (back to the last space), or the selection, has ^ _ / √ ( ) sqrt cbrt <= >= != +- -> pi theta inf. A tap puts the structures in its place as one undo step (`engine/mathify.js`): x^2, x^(n+1), x_1, sqrt(16), cbrt(27), 1/2, (x+1)/2, 2x/3, 1/2^3, log(10), log_2(8), * as ×, <= as ≤, pi as π. Anything that does not read as maths (an unmatched bracket, a sign with nothing after it) stays as typed, and he is told. Tests: `tests/engine/maths.mjs`, `test_maths.py`.

### 5.5 MATH: maths structures

- [ ] **MATH-01** Maths is structure · MVP · — · Built · auto · C1 PROD-02, MATH-19 · C2 MAT-01 · G SAV-03
  - Rule: fractions, powers, roots and the rest are stored as nodes with named slots.
  - Done when: save and reopen gives the same node types and slots (persist tests).
- [ ] **MATH-02** Text and maths in one line · MVP · — · Built · auto · C1 PROD-03, EDIT-09 · C2 MAT-02
  - Rule: words, symbols and structures mix freely in one note.
  - Done when: "Therefore x = ½ because …" can be edited anywhere.
- [ ] **MATH-03** Stacked fraction, taking the number before it · MVP · S1 · Built · auto · P D-12 · G MTH-03 · C1 MATH-01 · C2 MAT-03
  - Rule: a/b after a number or letter takes it as the top and puts the cursor in the bottom. On empty space, the cursor goes in the top.
  - Done when: `2`, a/b, `3` gives ²⁄₃ in three taps.
- [ ] **MATH-04** Mixed fraction, taking the number as the whole · MVP · S1 · Built · auto · P D-12 · G MTH-04 · C1 MATH-04 · C2 MAT-04
  - Rule: the mixed-fraction key after a number makes it the whole number. ▶ steps through whole → top → bottom → out.
  - Done when: `6`, mixed, `5`, ▶, `2`, ▶, `+` gives 6⁵⁄₂ +, aligned on the lines (pixel check: the whole number is centred on the bar).
- [ ] **MATH-05** Slanted fraction · MVP · — · Built · auto · CLAUDE.md
  - Rule: slanted fractions (a⁄b) work like stacked ones.
  - Done when: the acceptance tests pass.
- [ ] **MATH-06** Leaving a slot · MVP · S1 · Built · auto · G MTH-01, MTH-05 · C1 MATH-02 · G mistake 2
  - Rule: ▶ at the end of a slot leaves it. In a power or subscript, space also leaves it.
  - Done when: `x`, x², `2`, space, `+5` gives x² + 5, not x^{2+5}.
- [ ] **MATH-07** Backspace into a structure · MVP · S1 · Built · auto · G MTH-02 · C1 MATH-16, MATH-17 · C2 EDGE-05, EDGE-06
  - Rule: ⌫ just after a structure moves into its last slot; ⌫ in an empty structure removes it.
  - Done when: ⌫ after ²⁄₃ puts the cursor after 3.
- [ ] **MATH-08** Powers and subscripts · MVP · — · Built · auto · G MTH-05 · C1 MATH-05, MATH-06 · C2 MAT-05
  - Rule: x², x³, xⁿ, x⁻¹, xₙ and x₀ are base + raised or lowered slot.
  - Done when: each can be inserted, edited and reopened.
- [ ] **MATH-09** Roots · MVP · — · Built · auto · G MTH-06 · C1 MATH-07 · C2 MAT-06
  - Rule: √, ∛ and ⁿ√ have a radicand (and an index). The bar stretches over the radicand; ⁿ√ starts in the index.
  - Done when: typing `2x + 1` in √ stretches the bar over all of it (pixel check).
- [x] **MATH-10** Logarithms · MVP · S4 · Built · auto · P D-07 · G MTH-07 · C1 MATH-08 · C2 MAT-15 · Phone ✓ 20 Dec
  - Rule: log and ln are upright. log base b has a base slot, then the argument. eˣ and 10ˣ start in the power.
  - Done when: log base b, `2`, ▶, `8 = 3` draws log₂ 8 = 3.
- [ ] **MATH-11** Brackets · MVP · — · Built · auto · G MTH-08 · C1 MATH-09 · C2 MAT-07, EDGE-07 · Phone ✓ 20 Dec
  - Rule: ( ), [ ], { } and | | come in pairs with the cursor inside; they grow to fit what they hold.
  - Done when: the engine tests for brackets pass.
- [x] **MATH-12** Empty slots invisible on finished work · MVP · S2 · Built · both · R · G MTH-08 · C1 MATH-03, GEST-14, AT-04 · C2 MAT-08 · Phone ✓ 20 Dec
  - Rule: an empty slot shows a faint dotted box only while the cursor is in that note. Otherwise it draws nothing (a pair of brackets draws just the brackets).
  - Done when: after closing the keyboard, a pixel check finds no dotted outlines anywhere.
- [ ] **MATH-13** Nesting · MVP · — · Built · auto · C1 MATH-11 · C2 EDGE-04 · G EDG-04
  - Rule: structures nest. From the 4th level down the size stops shrinking (a floor size), rather than being blocked.
  - Done when: √(1/(2/3)) draws legibly and stays editable.
- [ ] **MATH-14** Trig · MVP · — · Built · auto · C1 MATH-13 · C2 MAT-12
  - Rule: sin, cos and tan (and their inverses) are upright words; degree, minute and second marks are available.
  - Done when: `sin 30° + cos 60°` draws correctly.
- [x] **MATH-15** Sets and statistics · MVP · S4 · Built · auto · C1 MATH-14 · C2 MAT-13 · Phone ✓ 20 Dec
  - Rule: ∈ ∉ ⊂ ⊆ ∪ ∩ ∅ ξ A′ n(A), x̄ σ Σ, ⁿPᵣ ⁿCᵣ, P(A) are available (KEY-05).
  - Done when: `n(A ∪ B) = 12` and `x̄ = Σfx/Σf` can be written.
- [x] **MATH-16** Matrices · Next · S6 · Built · auto · G MTH-09 · C1 MATH-12 · C2 MAT-10
  - Rule: 2×2, 3×3 and columns are grids of cells; ▶ goes cell by cell and leaves after the last.
  - Done when: a 3×3 matrix can be filled and reopened.
  - 0.9.0 (part 2): a `matrix` node (`engine/registry.js`): rows and columns 1 to 3, cells m<row><col>, bracket ( [ or | (determinant). Algebra tab: the matrix key (2 × 2), held: 3 × 3, a column of 2 or 3, square brackets, 2 × 2 and 3 × 3 determinants. Drawn as a grid centred on its line, the brackets stretched to its height; a tall one pushes what is under it down. Copied as text (1 2; 3 4). Tests: `tests/engine/maths.mjs`, `test_maths.py`.
- [x] **MATH-17** Limits, derivatives, integrals · Next · S6 · Built · auto · C2 MAT-11, MAT-14
  - Rule: lim with an "approaches" slot; d/dx, dy/dx and d²y/dx²; ∫ with limits.
  - Done when: each can be written and reopened.
  - 0.9.0 (part 2): lim is a `bigop` with its approaches slot under it (lim, lim x→0, lim x→∞ on the Calculus tab); Σ and Π with limits under and over (the Σ key's strip on Algebra). d/dx, dy/dx, d²y/dx², ∂y/∂x and ∫ₐᵇ were already structures (fractions and scripts). The marks over letters that were greyed before 0.8.3 are back as an `accent` node: vector →AB, line segment AB with a bar, arc ⌒AB (Geometry tab; letters just typed go under the mark). Tests: `tests/engine/maths.mjs`, `test_maths.py`.
- [ ] **MATH-18** Unknown or broken maths degrades safely · MVP · S5 · Built · auto · C2 MAT-17, EDGE-34, PER-20 · C1 EDGE-42, EDGE-58
  - Rule: a damaged node is shown as plain text or a red ⚠ mark, the rest of the page works, and the original is kept.
  - Done when: a corrupted fixture opens with the notice, and the quarantine holds the original.
- [ ] **MATH-19** Ready for offline checking · Next · — · Built · auto · C2 MAT-16
  - Rule: the tree can be walked by a checker without the renderer.
  - Done when: the `check.js` engine module reads it.

### 5.6 NOTE: notes on the page

A note is one line of writing (with its wrapped continuation lines), placed at an x and a line.

- [ ] **NOTE-01** Stable note identity · MVP · — · Built · auto · C1 NOTE-01, PROD-07 · C2 NOT-01
  - Rule: every note has an ID that survives moving, wrapping, styling and saving.
  - Done when: the engine tests check the IDs.
- [x] **NOTE-02** A tap on writing goes into it · MVP · S2 · Built · both · R · G NOT-01 · C1 NOTE-03 · Phone ✓ 19 Dec
  - Rule: a tap inside a note's box (padded by 6 units) puts the cursor in that note; it never starts a new note on top of it. A tap in the gap right after a note, on the same line, continues that note.
  - Done when: 50 taps over and around existing notes in the test notebook create no new note that overlaps.
- [x] **NOTE-03** A new note never starts on occupied space · MVP · S2 · Built · auto · R · G NOT-03 · C1 NOTE-02 · C2 NOT-02
  - Rule: a tap on empty paper to the right of a note on the same line starts a new note at least 16 units after it.
  - Done when: a new note never intersects another note's box (box check on every edit in the fuzz test).
- [x] **NOTE-04** Push-down · MVP · S2 · Built · both · R-02 · G NOT-02 · C1 LINE-03, LINE-10, §22.4 · C2 LIN-05, LIN-06, NOT-08, EDGE-25 · Phone ✓ 19 Dec
  - Rule: when a note grows onto more lines (typing, wrapping, a taller structure, a font change), any note it would touch is pushed down. The push is by the exact number of lines needed, and everything below the pushed note moves with it. Notes beside it on other lines do not move.
  - Done when: typing three lines above an equation pushes it down three lines, with zero overlap in the fuzz test; Undo puts both back.
- [x] **NOTE-05** Hold a note for its menu · MVP · S2 · Built · both · G NOT-04 · C1 NOTE-04, EDGE-04 · C2 NOT-06
  - Rule: holding a note (420 ms, still) selects it with an outline and shows Move, Select, Style, Duplicate, Delete. Nothing is typed and nothing moves.
  - Done when: a hold opens the menu with the document unchanged.
- [x] **NOTE-06** Move a note · MVP · S2 · Built · both · G NOT-05 · C1 NOTE-05, §22.4 · C2 NOT-04 · Phone ✓ 19 Dec
  - Rule: while moving, a ghost snaps to lines (and to x of the note above, and the margin). Dropping on writing pushes that writing down (NOTE-04). A drop outside the paper returns the note.
  - Done when: a dropped note never overlaps; Undo puts it back.
- [ ] **NOTE-07** Duplicate a note · MVP · — · Built · auto · C1 NOTE-06
  - Rule: the copy gets new IDs and lands on the first free line below.
  - Done when: editing the copy leaves the original unchanged.
- [ ] **NOTE-08** Delete a note · MVP · — · Built · auto · C1 NOTE-07 · C2 NOT-10, EDGE-39
  - Rule: delete removes it in one undo step; numbering updates (NUM-07).
  - Done when: Delete then Undo restores it exactly.
- [ ] **NOTE-09** Box, underline, highlight, ink · MVP · — · Built · auto · G NOT-06 · C1 NOTE-08..11 · C2 TYP-11, SET-03, SET-04
  - Rule: they apply to the selected note, or else to the note with the cursor; they toggle off; they never change the content. Their colours: NOTE-14..18.
  - Done when: the look tests pass (the underline sits inside the box).
- [x] **NOTE-10** Menus stay on screen · MVP · S2 · Built · auto · C1 NOTE-13, GEST-09 · C2 KEY-06, EDGE-10, EDGE-27 · Phone ✓ 19 Dec
  - Rule: the note menu and the line menu are placed within the screen, 8 px from every edge, above the note or below it if there's no room.
  - Done when: holding notes at all four screen edges shows every action.
- [ ] **NOTE-11** Second finger cancels a move · MVP · S1 · Built · auto · G EDG-02
  - Rule: a second finger during a hold or move puts the note back and starts a pinch.
  - Done when: the note ends where it started.
- [ ] **NOTE-12** Positions are worked out, not drifted · MVP · S2 · Built · auto · C2 NOT-03, PER-05 · G mistake 4
  - Rule: drawing never changes stored positions. Only commands do (push-down is a command).
  - Done when: drawing a page 100 times leaves its document identical.
- [ ] **NOTE-13** Touch area · Next · S2 · Partly · phone · C2 NOT-09
  - Rule: a note's touch area is at least 44 px tall on screen.
  - Done when: on the Redmi, picking one of two notes on neighbouring lines is reliable.
- [x] **NOTE-14** Borrowed colour · MVP · S2 · Built · both · P D-21 · Phone ✓ 20 Dec
  - Rule: holding an ink dot (420 ms, still) borrows that ink; the hold types nothing and changes nothing on the page. While borrowed, the dot is the pressed one and has a dashed brass ring that pulses slowly (2.4 s; still with reduced motion), and a short notice says how to end it. What is written, and a Box or Underline put on, uses the borrowed ink. A tap on the same dot ends the borrow and goes back to the ink in use before it; a tap on another dot ends it and that ink is used from then on (and is the pen for new notes). Holding another dot while borrowing borrows that one instead. The borrow ends when the notebook is closed. It is not a step: Undo takes back what was written, as usual.
  - Done when: hold green in a red note, type, Box, tap green, type: the new characters and the box are green, the note stays red, the last character is red; each Undo takes back one step (`tests/test_colours.py`).
- [x] **NOTE-15** A box and an underline in their own colour · MVP · S2 · Built · both · P D-22 · Phone ✓ 20 Dec
  - Rule: a box and an underline may have a colour of their own (stored as `boxInk`, `underInk`, by name only); without one they show the writing's ink. Box or Underline from the tools bar uses the ink of the moment (borrowed, tapped, or at the cursor); from the hold menu, the note's own ink unless one is borrowed. A colour is stored only when it differs from the writing's.
  - Done when: a red note boxed while green is borrowed draws a green box (pixels); dark mode draws each ink lighter.
- [x] **NOTE-16** Recolour one part from the hold menu · MVP · S2 · Built · both · P D-22 · Phone ✓ 20 Dec
  - Rule: hold a note, Style: the Colour row offers Writing, Box and Underline (only the parts the note has), then the four inks; the chosen part and its colour are marked. Writing makes all of the note's writing one ink. Changing one part never changes another: a box or underline that followed the writing keeps the colour it showed. Each recolour is one undo step; choosing the colour a part already has is no step.
  - Done when: Box red, then Writing green, on a blue note with a box and an underline: red box, blue underline, green writing (pixels); one Undo takes back one recolour.
- [x] **NOTE-17** Tap a box edge or an underline to recolour just it · MVP · S2 · Built · both · P D-22 · Phone ✓ 20 Dec
  - Rule: with a note held (its menu open), a tap within 8 units of its box's drawn line (never on the writing), or from 6 above its underline to 8 below it, picks just that line: it glows, and a small menu (Box colour or Underline colour, four inks, Done) opens on screen (NOTE-10). The keys do not open and nothing is written. A tap elsewhere, Done or Back closes it. Without a hold, a tap there goes into the note as before (NOTE-02): a box line and an underline lie inside a note's 6-unit tap margin, so a plain tap cannot mean both (found in CI, 19 Dec).
  - Done when: tests in `tests/test_colours.py` pass, and NOTE-02's 50 taps still all go into the writing; on the Redmi, the box edge and the underline are easy to pick at the normal view (phone).
- [x] **NOTE-18** Two inks in one note · MVP · S2 · Built · both · P D-21 · Phone ✓ 20 Dec
  - Rule: a character or structure written in another ink than the one it would show carries that ink (`ink`, by name only); what was written before keeps its colour. Carrying on after red writing writes red. InkHand draws each character in its own ink. Wrapping, duplicating, saving and copies keep every ink; a file can bring in only the four names (an unknown one is dropped by the repair).
  - Done when: `tests/engine/colours.mjs` passes, and the drawn characters show their own inks (pixels, InkHand too).

### 5.7 LINE: lines and spacing

- [ ] **LINE-01** Writing sits on the lines · MVP · — · Built · auto · G LAY-04 · C1 LINE-01, LINE-02, LINE-11 · C2 LIN-07
  - Rule: text sits on a blue line. A tall structure spreads over neighbouring lines, with a fraction bar near a line, and never shrinks to fit one line.
  - Done when: ⁸⁄₉ spans two lines with its bar near the middle rule (pixel check).
- [x] **LINE-02** Hold an empty line for the line menu · MVP · S2 · Built · both · P D-09 · G LIN-01 · Phone ✓ 19 Dec
  - Rule: holding an empty spot on a line (no note under the finger) highlights the line and shows: Insert 1 line · Insert 3 lines · Remove line. Remove line is greyed if the line has writing anywhere on it.
  - Done when: a hold on an empty line opens the menu without opening the keyboard.
- [x] **LINE-03** Insert lines · MVP · S2 · Built · auto · P · G LIN-02 · C1 LINE-04 · C2 LIN-02 · Phone ✓ 19 Dec
  - Rule: insert moves every note on or below that line down by 1 or 3 lines (the page grows if needed, PAGE-08), as one undo step. Margin numbers move with their notes.
  - Done when: inserting 3 lines above line 10 moves its equation to line 13.
- [x] **LINE-04** Remove a line · MVP · S2 · Built · auto · P · G LIN-03 · C1 LINE-05 · C2 LIN-03, EDGE-40 · Phone ✓ 19 Dec
  - Rule: removing an empty line moves every note below it up by one line, as one undo step.
  - Done when: removing the gap between two steps pulls the lower one up by one line.
- [x] **LINE-05** Next line aligns the step · MVP · S1 · Built · auto · G TYP-05 · C1 EDIT-04 · Phone ✓ 19 Dec
  - Rule: next line moves the cursor to the next line at the current note's start x. That line is free, or the line below the writing that is in the way.
  - Done when: after `2x + 4 = 10` started at x 120, next line puts the cursor at x 120 on the next line.
- [x] **LINE-06** Line actions undo · MVP · S2 · Built · auto · C1 LINE-06, HIST-06
  - Rule: insert and remove are one undo step each.
  - Done when: Undo and Redo restore the exact layout.
- [ ] **LINE-07** No phantom spacing objects · MVP · S2 · Built · auto · C1 LINE-12
  - Rule: blank lines are just empty paper, not empty notes.
  - Done when: a page with gaps stores no empty notes.
- [ ] **LINE-08** Line pitch setting · Later · S6 · Not built · auto · C2 LIN-04, SET-05
  - Rule: if a spacing setting is added, it applies to the whole notebook.
  - Done when: — (decide when needed).

### 5.8 NUM: margin numbering

How it works: a numbered step is a note with a `num` property (style + list). The number is drawn in the margin at the note's first line. It is not typed text.

- [x] **NUM-01** Margin is tappable · MVP · S3 · Built · both · P D-08 · G MRG-01 · C1 NUM-01 · Phone ✓ 20 Dec
  - Rule: a tap in the margin column (0–60) puts the cursor in the margin on that line. The keyboard switches to the numbering pad.
  - Done when: a tap left of the red line on line 4 shows the cursor there and the numbering keys.
- [x] **NUM-02** Numbering pad · MVP · S3 · Built · auto · P · G MRG-01 · Phone ✓ 20 Dec
  - Rule: keys 1–9 and 0; `.` `)` `(`; a b c; i v x; •; ⌫; → Write; ▾. Quick keys: **1.** **1)** **(a)** **(i)** **•**.
  - Done when: each key produces its mark.
- [x] **NUM-03** Crossing into the writing · MVP · S3 · Built · auto · P · R-05 · G MRG-02 · Phone ✓ 20 Dec
  - Rule: a mark is finished by `.`, a closing `)`, `•`, a quick key or → Write. When it finishes, the cursor crosses to x 68 on the same line and the keyboard returns to the tab used before.
  - Done when: margin, `1`, `.` leaves the cursor right of the red line, ready to type.
- [x] **NUM-04** The loop · MVP · S3 · Built · auto · P D-08 · G MRG-03 · C1 NUM-02 · C2 R-11 · Phone ✓ 20 Dec
  - Rule: in a numbered step, next line opens the next step. It goes on the next free line below the whole step (wrapped lines included), with the next number in the margin and the cursor in the writing. Sequences: 1. 2. 3. · 1) 2) · (a) (b) · (i) (ii) (iii) · • •.
  - Done when: `1.` step, next line, shows `2.` and the cursor in the writing.
- [x] **NUM-05** Leaving the loop · MVP · S3 · Built · auto · P D-08, D-13 · G MRG-05 · Phone ✓ 20 Dec
  - Rule: the loop ends when next line is pressed on an empty step (its number goes, the cursor stays on that line in the writing) or when the student taps anywhere else.
  - Done when: `3.` appears, next line at once removes it; a tap elsewhere and typing makes an unnumbered note.
- [x] **NUM-06** Wrapped lines carry no number · MVP · S3 · Built · auto · G MRG-04 · C1 NUM-06 · C2 MAR-04 · Phone ✓ 20 Dec
  - Rule: a step that wraps shows one number, on its first line.
  - Done when: a three-line step under `1.` shows `1.` once and the next step is `2.`.
- [x] **NUM-07** Automatic renumbering · MVP · S3 · Built · auto · G MRG-06 · C1 NUM-04, NUM-05 · C2 MAR-03 · Phone ✓ 20 Dec
  - Rule: numbers in one list are worked out from their order on the page, never stored as text. Deleting, inserting or moving a step renumbers the rest of the list.
  - Done when: deleting `2.` from four steps turns `3.` into `2.` and `4.` into `3.`.
- [x] **NUM-08** Insert a step mid-list · Next · S3 · Built · auto · G MRG-07
  - Rule: next line in a step that has another numbered step below inserts a new step between them (pushing the rest down) rather than overwriting.
  - Done when: a step added between `1.` and `2.` becomes `2.` and the old `2.` becomes `3.`.
- [x] **NUM-09** Number moves with its step · MVP · S3 · Built · auto · C1 NUM-03
  - Rule: moving a step moves its number; the list renumbers.
  - Done when: moving step 3 above step 1 renumbers all of them.
- [x] **NUM-10** Editing a number · MVP · S3 · Built · auto · Phone ✓ 20 Dec
  - Rule: tapping a number puts the cursor on it. ⌫ removes it, and the step becomes unnumbered. Typing a new mark starts a new list from that number (e.g. `5.`).
  - Done when: after starting at `5.`, the next step is `6.`.
- [x] **NUM-11** Lists across pages · Next · S3 · Built · auto · C1 NUM-09
  - Rule: a list does not continue onto the next page; the student starts a new one.
  - Done when: — (stated rule; checked by test).
- [ ] **NUM-12** Nested lists ready for later · Later · S6 · Not built · — · C1 §22.5, Q-08
  - Rule: the `num` property has a level field (always 0 for now), so sub-steps can come later without changing stored notebooks.
  - Done when: the schema includes the level.
- [ ] **NUM-13** Numbering off for a list · Later · S6 · Not built · auto · C1 NUM-07, NUM-08 · C2 MAR-05
  - Rule: a list can be changed to another style or un-numbered from its number's hold menu.
  - Done when: it changes presentation only.

### 5.9 BOOK: pages in a notebook

- [ ] **BOOK-01** Several pages · MVP · — · Built · auto · C1 PAG-01 · C2 PGE-01
  - Rule: each page is stored on its own, and writing stays on its page.
  - Done when: the per-page storage tests pass.
- [x] **BOOK-02** Stable page IDs · MVP · S0 · Built · auto · C1 PAG-02 · C2 PAG-08, PGE-04
  - Rule: each page gets an ID; the order is a separate list. Stored records are keyed by ID, not by position. This must come before page delete and reorder.
  - Done when: reordering changes no record's key; a migration test from 0.7.3 keeps every page.
- [x] **BOOK-03** Page count and label · MVP · S1 · Built · auto · R · C1 PAG-03 · C2 PGE-06
  - Rule: a small pill `2 / 5` sits top-right in the bar, not over the writing, and shows the right numbers after every change.
  - Done when: the label never overlaps ink (pixel check), and it matches after add, delete and turn.
  - 0.8.8 (D-27): the count is always on the page pill at the top of the screen, and in the bar when it is open. After a turn the pill shows the new number and glows for a moment (it replaces the label that showed for a moment where the bar's count sits).
  - 0.8.9 (D-29): the pill shows the count for a moment (after a turn, on opening, on his scroll, when the keys close) at the top right under the date, and goes at once if writing or the cursor is under it, so it never covers ink. The bar's count is always there when the bar is open.
- [ ] **BOOK-04** Turn pages · MVP · — · Built · both · P D-14 · G PAG-04 · C1 PAG-05, PAG-06 · C2 EDGE-57, EDGE-58
  - Rule: at 100%, a sideways swipe drags a curl that follows the finger. Letting go past 18% of the width turns the page; earlier, it lies back. Off gives an instant change. Reduce-motion acts like Off.
  - Done when: the curl tests pass.
- [ ] **BOOK-05** New page at the end · MVP · — · Built · auto · G PAG-02 · C1 PAG-04 · C2 PGE-02
  - Rule: turning past the last page adds a page only if the last page has writing; an unused new page is removed again if you turn back.
  - Done when: the tests pass.
- [x] **BOOK-06** Every page opens at the normal view · MVP · S1 · Built · auto · P D-17
  - Rule: a page is always reached at 100% (turning happens only at 100%, VIEW-14), showing its remembered scroll position (top if new).
  - Done when: a turn and a turn back both arrive at 100%.
- [x] **BOOK-07** Page navigator · Next · S5 · Built · both · G PAG-03 · C1 PAG-07, PAG-09 · Phone ✓ 21 Dec
  - Rule: tapping the page pill opens a strip of page thumbnails with Add page (after this one), Duplicate, Reorder (drag) and Delete.
  - Done when: a page can be added in the middle, moved and deleted.
- [x] **BOOK-08** Delete a page safely · MVP · S5 · Built · both · C1 PAG-08, Q-09 · C2 PGE-05, SAV-14 · Phone ✓ 21 Dec
  - Rule: deleting a page with writing asks first. The page goes to Recently deleted for 30 days (like notebooks). The only page cannot be deleted.
  - Done when: a deleted page can be restored with its content.
- [x] **BOOK-12** The top bar within reach · MVP · S5 · Built · both · P D-27, D-29 · Phone ✓ 22 Dec
  - Rule (0.8.9, D-29): a small page pill (page number and save dot, soft tint, no arrow) at the top right under the date shows for about 2.6 s when a notebook opens, a page turns, he scrolls the page or the keys close, then fades; never on a tap or key while writing. It goes at once if the cursor or writing is under it. A failed save keeps it with its red dot until saving works. While it shows a tap opens the top bar; faded it takes no taps. The tool row has a menu button at its right end that opens and closes the same bar. A tap on the page with the bar open closes it and does nothing else (as Aa and Pages); a sideways swipe still turns the page and puts the bar away; Back closes the bar after Aa and before the keys. The page number in the bar opens Pages.
  - 0.8.8 (D-27, replaced): the pill was always in sight at the top centre and hung under the open bar as a handle.
  - Done when: `tests/test_pill.py` passes and he finds the bar on his phone without help, and the pill never covers his writing.
- [ ] **BOOK-09** Back to where you were · MVP · — · Built · auto · C2 PGE-07 · C1 PAG-10
  - Rule: a notebook reopens on its last page.
  - Done when: close on page 3; it reopens on page 3.
- [ ] **BOOK-10** Edits saved before a page turn · MVP · — · Built · auto · C2 SAV-04, PGE-03
  - Rule: the page is committed before the turn.
  - Done when: the turn tests pass.
- [ ] **BOOK-11** Keyboard and cursor on a page turn · MVP · S1 · Built · auto · C2 EDGE-19, EDGE-21
  - Rule: the keyboard closes on a turn; the new page has no stale cursor; quick repeated turns end on the right page.
  - Done when: ten quick turns end on the expected page with the right content.

### 5.10 KEY: the StudyFolio keyboard

- [ ] **KEY-01** Seven tabs · MVP · — · Built · auto · D-15 · C1 KEY-01 · C2 KEY-01
  - Rule: Basic, Algebra, Geometry & trig, Sets & stats, Calculus, ABC, Phone.
  - Done when: each opens its keys.
- [x] **KEY-02** Active tab always marked and in view · MVP · S4 · Built · auto · R · G KEY-02 · C1 KEY-02 · C2 KEY-02
  - Rule: the active tab is marked (bold pill), and the strip scrolls to show it fully. This holds after Hide/Show, a page turn, reopening and Phone.
  - Done when: after each of those, the marked tab is the one whose keys show and it is fully on screen.
- [x] **KEY-03** Keyboard bar fits the screen · MVP · S4 · Built · both · R · G KEY-02 · C1 GEST-10 · C2 KEY-07, ACC-10 · Phone ✓ 20 Dec
  - Rule: one row above the keys, fitting 360 px with no sideways scrolling: **▾** (left) · Undo · Redo · Box · Underline · Highlight (with swatch) · Ink dot · **Aa** (right). Paper moves into Aa Style. Rare tools go in a ⋯ menu if they don't fit.
  - Done when: on a 360 px wide screen, every tool is fully visible (pixel check).
- [x] **KEY-04** ▾ closes the keyboard · MVP · S4 · Built · both · P D-06 · G KEY-03 · C1 PHONE-07, GEST-04 · C2 KEY-10, PHN-07 · Phone ✓ 20 Dec
  - Rule: ▾ closes whichever keyboard is open, keeps the cursor (shown, not blinking) and doesn't move the page (VIEW-10). A tap on the page reopens it. The touch target is 44 × 44 px.
  - Done when: ▾ with our keyboard and with Gboard both leave the same state.
- [x] **KEY-05** Key layouts · MVP · S4 · Built · auto · G KEY-06 · C1 KEY-03..08 · C2 MAT-12, MAT-13
  - Rule: each tab holds the keys below. ◀ ▶ space, next line and ⌫ are on every tab.
  - 0.8.3: every tab as listed, every key and hold option writes (AT-11). Not yet: Algebra's simultaneous brace and matrices, Geometry's AB̄, AB⃗, î ĵ k̂ (they need structures: S6).
    - **Basic**: 0–9 . + − × ÷ = · a/b (hold: mixed, slanted, %) · √ (hold: ∛, ⁿ√) · x² (hold: x³, xⁿ, x⁻¹, xₙ, x₀) · **log** (hold: log₁₀, log₂, log base b, ln, eˣ, 10ˣ) · ( ) (hold: [ ], { }, | |) · ± (hold: ∞, π, °) · x (hold: y, z, a, b, c, n, m, k, p, q, r, t) · = (hold: ≠ ≈ ≡ ≤ ≥ < > ⇒ ⇔ ∴ ∵).
    - **Algebra**: variables, xₙ, ⁿ√, |x|, inequalities, log/ln, ∝ ∴ ⇒ ∞, Σ (hold Π), f(x) (hold f⁻¹(x), g(x), f∘g), → (hold ↦), simultaneous brace {, 2×2, 3×3, column, !, %, Δ.
    - **Geometry & trig**: sin cos tan (hold: inverses, cosec, sec, cot), θ (hold: α β γ φ λ ω), π, ° ′ ″, ∠ (hold: △ ⊥ ∥ ≅ ∼ ⊙ ⌒), AB̄, AB⃗ (hold: î ĵ k̂), digits.
    - **Sets & stats**: ∈ (hold ∉), ⊂ (hold ⊆ ⊄ ⊃ ⊇), ∪ (hold ∩), ∅ (hold ξ), A′, n(A), x̄, σ (hold σ², μ, Σf, Σfx), ⁿPᵣ (hold ⁿCᵣ, !), P(A) (hold P(A|B), P(A′)), ℕ (hold ℤ ℚ ℝ), digits.
    - **Calculus**: dy/dx (hold d/dx, d²y/dx², ∂y/∂x, f′(x)), ∫ (hold ∫ₐᵇ), lim (hold lim x→0, lim x→∞), δx (hold Δx, Δy), eˣ, ln, ∞, →, x y t, digits, +c.
    - **ABC**: QWERTY with Shift (tap once for one capital, twice for caps lock) and the punctuation , . ? ! : ; ' " - /.
  - Done when: a table-driven test presses every key and every hold option and checks what was inserted.
- [x] **KEY-06** log replaces xⁿ · MVP · S4 · Built · auto · P D-07 · R-01 · C1 KEY-17 · C2 KEY-14 · Phone ✓ 20 Dec
  - Rule: as in KEY-05 Basic. A tap inserts `log` with the cursor after it. The hold group is as listed.
  - Done when: a tap on log, then `100`, draws log 100.
- [ ] **KEY-07** Hold groups · MVP · — · Built · both · G KEY-04 · C1 KEY-11 · C2 KEY-05 · Phone ✓ 20 Dec
  - Rule: a key with options shows a corner mark. Holding it for 300 ms opens a strip. Sliding picks an option and lifting inserts only that one; a plain tap inserts the main key. The next key press after a pick always types.
  - Done when: the hold tests pass, including "a quick key after a pick still types".
- [x] **KEY-08** Hold strips stay on screen · MVP · S4 · Built · auto · R · G KEY-05 · C1 KEY-12 · C2 KEY-06 · Phone ✓ 20 Dec
  - Rule: strips are placed within the screen, 8 px from the edges, above the key, without covering the tab strip. They wrap onto two rows if needed.
  - Done when: holding the rightmost key of every row on every tab shows every option on screen.
- [ ] **KEY-09** Keys fire once, fast · MVP · S4 · Built · both · G KEY-07 · C1 KEY-14, EDGE-01 · C2 KEY-13, EDGE-08, EDGE-09, PER-19
  - Rule: a key reacts on press (highlight within 16 ms) and types once; no 300 ms delay; quick two-thumb typing loses nothing.
  - Done when: `1234567890` tapped within one second types all ten, in order.
- [x] **KEY-10** next line by context · MVP · S3 · Built · auto · R-11 · C1 KEY-16, §22.7
  - Rule: in a plain note, next line aligns a new note below (LINE-05). In a numbered step it is the loop (NUM-04). On an empty numbered step it ends the list (NUM-05). In a matrix cell it goes to the next row. In the margin it acts as → Write.
  - 0.8.1: every case but the matrix cell is built and tested (`test_num.py`); the matrix cell comes with matrices.
  - Done when: each case is tested.
  - 0.9.0 (part 2): in a matrix cell next line goes to the cell below, and from the last row out after the matrix (`engine/nav.js` matrixDown).
- [x] **KEY-11** Keys can't be covered · MVP · S1 · Built · auto · R · C1 KEY-15 · C2 SCR-06, EDGE-16
  - Rule: nothing (pill, page label, notices) is ever drawn over the keyboard.
  - Done when: a pixel check of every key with each overlay shown finds them all clear.
- [x] **KEY-12** Undo and Redo show when possible · MVP · S4 · Built · auto · G UND-02
  - Rule: Undo and Redo are greyed out when there's nothing to undo or redo.
  - Done when: a new page shows both greyed.
- [ ] **KEY-13** Keys are keys, not editor logic · MVP · — · Built · auto · C1 KEY-10, KEY-19 · C2 —
  - Rule: each key sends a named action to the engine; new keys need no engine change.
  - Done when: the key table test runs without drawing.
- [x] **KEY-14** Last tab remembered · Later · S4 · Built · auto · C2 KEY-11 · C1 Q-18 · Phone ✓ 20 Dec
  - Rule: the last tab is remembered for the whole app (not per notebook), and the numbering pad is never remembered.
  - Done when: reopening shows the last tab.
- [ ] **KEY-15** Touch size · MVP · S4 · Partly · phone · C1 ACC-01, ACC-02 · C2 KEY-12 · G ACC-01
  - Rule: keys are at least 40 × 44 px on a 360 px wide screen; labels stay readable.
  - Done when: on the Redmi, 100 taps hit no neighbouring key.
  - 0.8.5: the arrow row's ◀ ▲ ▼ ▶ and ⌫ are at least 40 px wide (were 33); the 100-tap check on the Redmi is still his.

### 5.11 PHONE: the Android keyboard

- [ ] **PHONE-01** Phone tab opens the Android keyboard · MVP · — · Built · both · C1 PHONE-01, KEY-09 · C2 PHN-01
  - Rule: Phone focuses a hidden input and opens Gboard (or any keyboard installed).
  - Done when: Gboard appears and types into the note.
- [x] **PHONE-02** Our bar sits on top of Gboard · MVP · S4 · Built · both · R · G PHN-01 · C2 PHN-10
  - Rule: with Gboard open, our one-row bar (KEY-03) and a slim tab strip sit just above it, so Undo, the styles, ▾, Aa and Basic are one tap away. The rest of the screen is the page.
  - Done when: a screenshot with Gboard open shows the bar flush on Gboard's top and the cursor line visible.
- [x] **PHONE-03** Gboard stays open · MVP · S4 · Built · phone · R · G PHN-02 · C1 PHONE-02, PHONE-03 · C2 PHN-02 · Phone ✓ 20 Dec
  - Rule: Gboard never closes by itself: not after a word, a space, an autocorrect, a wrap or our re-drawing. "Show it" opens it and it stays.
  - Done when: a 50-word paragraph with autocorrect and wraps never closes Gboard (on the Redmi).
  - 0.8.3: the box Gboard writes into lives outside the app's drawing and keeps the focus through taps on the page, tools and keys, and redraws (browser and emulator checks pass). Only his phone can tick it.
- [x] **PHONE-04** Enter is next line · MVP · S4 · Built · both · G PHN-03 · Phone ✓ 20 Dec
  - Rule: Gboard's Enter does our next line (including the numbering loop).
  - Done when: Enter on Gboard moves to the next line at the note's x.
- [x] **PHONE-05** Autocorrect and swipe typing · MVP · S4 · Built · phone · G PHN-04 · C2 TYP-13, EDGE-12, EDGE-45 · Phone ✓ 21 Dec
  - Rule: composition, autocorrect, suggestions and swipe typing replace the right letters, with no doubles and no losses. Switching tabs mid-word finishes the word first.
  - Done when: swiping `therefore` and accepting a suggestion gives exactly one word.
  - 0.8.5: the box is compared in characters (an emoji is never cut in two); a word being written is kept where it is when the tab changes, the app is left or the page is tapped (`test_phone.py`, with Chromium's own input method). Only his phone can tick it.
- [x] **PHONE-06** Swapping keyboards doesn't bounce · MVP · S4 · Built · both · G PHN-05 · Phone ✓ 21 Dec
  - Rule: switching Basic ↔ Phone keeps the cursor line still on screen; if the heights differ, the camera rule (VIEW-08) applies once.
  - Done when: the cursor line moves no more than the height difference, and only when it would be covered.
  - 0.8.5: the camera waits for the swap to settle (160 ms with no change of size, 900 ms at most), then moves once; while the keys are open the room past the page's foot never shrinks, so nothing pulls the page down (`test_phone.py`).
- [x] **PHONE-07** Other keyboards · Next · S4 · Built · phone · C1 PHONE-12 · C2 PHN-08 · Phone ✓ 21 Dec
  - Rule: SwiftKey and Samsung keyboards work; changing height (emoji panel, suggestions) re-applies the camera rule.
  - Done when: checked with a second keyboard.
  - 0.8.5: a change of the keyboard's height while it is open re-applies the camera (Android's report, 200 to 420 px, `test_phone.py`). SwiftKey and Samsung: his phone check.
- [ ] **PHONE-08** Text never lost when Gboard closes · MVP · S4 · Built · both · C1 PHONE-11, EDGE-52 · C2 EDGE-11
  - Rule: if Gboard closes unexpectedly, what was typed stays.
  - Done when: a closing in the middle of a word keeps the word.
- [ ] **PHONE-09** Dark Gboard next to light paper · MVP · — · Built · phone · C2 PHN-09
  - Rule: we don't try to recolour Gboard; our bar gives a clear edge.
  - Done when: visible separation on the Redmi.

### 5.12 UNDO: undo and redo

- [ ] **UNDO-01** Everything undoes · MVP · S2 · Partly · auto · C1 HIST-01..06 · C2 UND-01, UND-02 · G UND-01
  - Rule: typing, structures, styles, moves, duplicate, delete, push-down, line insert/remove and numbering are each undoable, and Redo puts them back exactly.
  - Done when: the sequence of AT-13 undoes and redoes step by step.
- [ ] **UNDO-02** Typing groups · MVP · — · Built · auto · C1 HIST-11 · C2 UND-03 · G UND-01
  - Rule: typing groups until a pause of 800 ms, a space, an operator, a structure or a cursor move. Anything else is its own step.
  - Done when: the history tests pass.
- [ ] **UNDO-03** Cursor after undo · MVP · — · Built · auto · G UND-03 · C1 HIST-08, HIST-09 · C2 UND-04
  - Rule: undo puts the cursor where the change was (and briefly highlights a restored note); redo puts it after.
  - Done when: after undo, the next letter appears in the right place.
- [ ] **UNDO-04** Undo keeps the keyboard · MVP · — · Built · auto · C1 HIST-10
  - Rule: undo never closes or switches the keyboard.
  - Done when: tested.
- [ ] **UNDO-05** New edit clears redo · MVP · — · Built · auto · C2 UND-07
  - Done when: undo A, do B, redo does nothing.
- [ ] **UNDO-06** Limit · MVP · — · Built · auto · R-08 · C1 HIST-12 · C2 UND-05
  - Rule: up to 100 steps per page; the oldest drops off safely.
  - Done when: 150 edits, then 100 undos, ends at a valid state.
- [ ] **UNDO-07** No full copies · MVP · — · Built · auto · C2 UND-08
  - Rule: history holds the immutable versions of the page; nothing is copied per keystroke.
  - Done when: memory stays flat over 1,000 edits.
- [x] **UNDO-08** History survives a page turn · Next · S5 · Built · auto · C2 SAV-27 · Phone ✓ 21 Dec
  - Rule: while a notebook is open, each page keeps its history when you turn away and back.
  - Done when: type on page 1, turn to 2 and back, Undo removes the typing.
- [x] **UNDO-09** Page actions recoverable · Next · S5 · Built · auto · C1 HIST-07 · Phone ✓ 21 Dec
  - Rule: page add, delete and reorder are undone with Recently deleted (pages) and Undo in the page navigator.
  - Done when: tested.

### 5.13 STYLE: Aa Style and settings

- [x] **STYLE-01** Aa Style panel · MVP · S4 · Built · both · G SET-01 · C1 SET-01..04, SET-07, SET-08 · Phone ✓ 20 Dec
  - Rule: Aa opens a panel in the keyboard's place (D-25: same height, frosted glass, the page live above it) with: Writing style (InkHand, Kalam, Patrick Hand, Caveat, Standard), InkHand speed (Off/Normal/Fast), Text size (A− / A+, 18–32, with Reset), Zoom (−, %, +, Fit), Page turn (Curl/Off) and Paper. Changes show live behind it; a tap outside closes it.
  - Done when: every control is reachable on 360 px, with live preview.
  - 0.8.5: text size goes up to 32; 14 and 16 stay (Q-08).
- [x] **STYLE-06** The Aa panel closes easily · MVP · S2 · Built · both · P · Phone ✓ 19 Dec; docked (0.8.4) Phone ✓ 20 Dec
  - Rule: a tap anywhere outside the panel, a swipe down on it (a swipe up until 0.8.4, when it moved to the foot, D-25), its handle, or Back closes it; the tap that closes it does nothing else (no cursor, no key). With the phone keyboard, Aa closes Gboard while it is open and Gboard comes back when Aa closes (B-26).
  - Done when: each of the three closes it, and the page and cursor are unchanged.
- [x] **STYLE-02** Settings remembered, with clear scope · MVP · S5 · Built · auto · G SET-02 · C1 SET-09, SET-11 · C2 PGE-08, SET-01..02 · Phone ✓ 21 Dec
  - Rule: style, size, InkHand speed and page turn are app-wide; scroll and cursor are per page; zoom is not stored (D-17).
  - Done when: after a restart, each comes back at its scope.
- [x] **STYLE-03** Reset · Next · S4 · Built · auto · C1 SET-05 · C2 SET-07 · Phone ✓ 20 Dec
  - Rule: Reset returns the look settings to default and never touches writing.
  - Done when: tested.
- [x] **STYLE-04** The active state is obvious · MVP · S4 · Built · auto · C2 SET-08, ACC-03
  - Rule: the active font, size, ink, highlight colour and tab are marked by shape (border, tick), not only by colour.
  - Done when: a greyscale screenshot still shows which is active.
- [ ] **STYLE-05** Fonts honest and licensed · MVP · — · Built · auto · C1 SET-02 · C2 Q-19, PER-14, EDGE-29
  - Rule: only fonts shipped in the app (offline, open licence) are offered. If one fails to load, Standard is used and the page re-wraps.
  - Done when: fonts are bundled; a missing-font test still draws text.
- [x] **STYLE-07** Page light or dark, apart from the app · Next · S6 · Built · both · P D-31 · Phone ✓ 22 Dec
  - Rule: Aa has a Page row: Match app (default), Light, Dark. One setting for all notebooks, remembered (STYLE-02). With any theme and either app mode, only the page (paper, rules, margin, writing, InkHand) follows it; the keys, bars, Aa, Pages and every other screen follow the app. On a light page the inks keep their real colours; on a dark page they are drawn lighter (NOTE-15). The change shows live behind Aa and never moves or re-wraps the writing.
  - Done when: in each theme, dark app with a light page and light app with a dark page are drawn as chosen (pixels), the keys and bars keep the app's mode, a navy note on a light page in a dark app keeps its navy, and the choice comes back after a restart.
  - 0.9.0: the shell's theme draws the page's own variables (paper, ink, lines, margin) by DATA.pagelook and marks the page dark with `data-pdark`; the page's dark CSS (lighter inks, highlights, InkHand) goes by that, the rest of the app by `data-dark`. Reset the look puts it back to Match app. Test: `test_look.py`.

### 5.14 INK: InkHand

- [ ] **INK-01** Decoration only · MVP · — · Built · auto · C1 INK-03 · C2 INK-01, INK-03
  - Rule: InkHand never creates, changes or delays content.
  - Done when: the document is identical with InkHand on or off.
- [ ] **INK-02** Follows the cursor and stays out of the way · MVP · — · Built · both · C1 INK-01, INK-02, INK-05 · C2 INK-02, INK-05
  - Rule: the hand writes at the cursor (insertions included), doesn't cover the new character, then fades.
  - Done when: tested on the Redmi.
- [ ] **INK-03** Never builds a backlog · MVP · — · Built · auto · G PRF-02 · C1 INK-04, INK-08, PER-19 · C2 INK-04
  - Rule: a new key finishes the previous stroke at once; 10 fast keys all show within 250 ms of the last.
  - Done when: tested.
- [ ] **INK-04** Interrupted cleanly · MVP · — · Built · auto · C1 INK-07, PER-20 · C2 EDGE-59
  - Rule: closing the keyboard, turning the page or leaving the app stops it, leaving no half strokes.
  - Done when: tested.
- [x] **INK-05** Off switch and speed · MVP · S4 · Built · auto · G SET-01 · C1 INK-06, INK-10, ACC-13 · C2 INK-06 · Phone ✓ 20 Dec
  - Rule: Standard turns it off; the speed is Off/Normal/Fast; Reduce motion turns it off.
  - Done when: each setting works.
- [x] **INK-07** Ink always matches the note · MVP · S2 · Built · both · P · R · Phone ✓ 19 Dec
  - Rule: after any change to a note (typing in the middle, deleting, a style, a wrap, a move), its pen strokes are redrawn from the note's current layout, so every stroke stands on its own character and nothing is drawn twice.
  - Done when: with InkHand on, typing into the middle of a written number leaves no stroke over another (pixel check), and the cursor stands between two characters.
- [x] **INK-08** Three ways of drawing · MVP · S6 · Built · both · P D-32
  - Rule: Aa (with InkHand chosen) and Settings offer InkHand drawing: 1 Original, 2 Picture, 3 Font. The writing, its places, colours, wobble and the hand are the same in all three; only how the phone draws it differs. The choice is remembered; Picture until he picks one. Ways 2 and 3 leave no SVG strokes on the page.
  - Done when: the three match by pixels at 100% and 300% (`test_ink.py`), and on his phone, with a full page and the steps of his recording, he finds a way with no dark blocks. Then he decides whether the others stay.
- [ ] **INK-06** Structures · Next · S6 · Partly · phone · C1 INK-09, Q-25
  - Rule: inserting a fraction, root or power appears at once; the hand only writes the characters typed into it.
  - Done when: checked.

### 5.15 GEST: input states and the back button

- [x] **GEST-01** One input mode at a time · MVP · S4 · Built · auto · C1 GEST-01 · Phone ✓ 21 Dec
  - Rule: the modes are: none, our keyboard, numbering pad, Phone, note menu, line menu, selection. Switching ends the last mode cleanly.
  - Done when: no two focus targets at once.
  - 0.8.5: Aa ends a note's or line's menu; the line menu closes the keyboard; Aa closes the phone keyboard; the numbering pad takes the keys' place. A note's menu rests over open keys and the next key closes it (Q-09). `NB2.mode()` lists where input can go (never two, `test_phone.py`).
- [x] **GEST-02** Back order · MVP · S4 · Built · both · P · G KEY-03 · C1 GEST-03, EDGE-24..27, EDGE-32 · C2 PHN-06, ACC-09, EDGE-13..15 · Phone ✓ 20 Dec
  - Rule: Back closes, in order:
    1. Pop-up or confirmation.
    2. Menu or selection.
    3. Aa panel.
    4. The top bar (0.8.8, D-27).
    5. Keyboard (either kind).
    6. Cursor.
    7. The notebook, back to the shelf.

    Then the existing press-twice-to-exit.
  - Done when: each layer closes with exactly one Back, with the page still.
- [ ] **GEST-03** Changing mode cancels old touches · MVP · S1 · Built · auto · C1 GEST-08 · C2 EDGE-22
  - Rule: a touch that began before a mode change cannot act after it.
  - Done when: tested.
- [x] **GEST-04** Leaving the app mid-gesture · MVP · S4 · Built · both · G EDG-05 · C1 GEST-13, EDGE-49, EDGE-50 · C2 EDGE-20
  - Rule: going to the background (Home, a call) cancels any hold, move, pop-up or curl; the page rests; the work is saved.
  - Done when: Home while holding a key, then returning, shows no stuck pop-up.
- [x] **GEST-05** Focus after menus · Next · S4 · Built · auto · C1 GEST-12 · C2 EDGE-56 · Phone ✓ 21 Dec
  - Rule: closing a menu returns to the same cursor, without opening a keyboard.
  - Done when: tested.
  - 0.8.5: the line menu leaves the cursor shown and still when it closes the keyboard, so closing the menu goes back to it (`test_phone.py`).

### 5.16 A11Y: accessibility

- [ ] **A11Y-01** Touch targets ≥ 44 px · MVP · S4 · Partly · phone · G ACC-01 · C1 ACC-01 · C2 ACC-01
- [ ] **A11Y-02** Contrast · MVP · S4 · Built · auto · C1 ACC-04 · C2 ACC-02
  - Rule: ink and controls meet 4.5:1 on paper.
- [x] **A11Y-03** Not colour alone · Next · S4 · Built · auto · C1 ACC-03 · C2 ACC-04 · Phone ✓ 21 Dec
  - 0.8.5: what is chosen or on shows a ring, a tick, a line or a weight as well as its colour (tools, inks, tabs, Aa, the shell's chips, covers and papers; `test_phone.py`).
- [ ] **A11Y-04** Animations optional · MVP · — · Built · auto · C1 ACC-12, SET-10 · C2 ACC-07, ACC-15 · G ACC-03
  - Rule: curl, InkHand and flights can be turned off, and Reduce motion turns them off.
- [x] **A11Y-05** Plain-language errors · MVP · S5 · Built · auto · C2 ACC-08 · C1 SAV-18 · Phone ✓ 21 Dec
  - Rule: every failure says what happened and what to do, and keeps the work.
- [ ] **A11Y-06** Destructive actions are clear · MVP · — · Built · auto · C2 ACC-11
  - Rule: delete is red, confirmed when it matters, and recoverable.
- [ ] **A11Y-07** Holds are deliberate · MVP · — · Built · auto · C2 ACC-14
  - Rule: a quick tap never opens a hold menu.
- [x] **A11Y-08** Screen-reader names · Later · S6 · Built · phone · G ACC-02 · C1 ACC-09, ACC-14 · C2 ACC-05 · Phone ✓ 22 Dec
  - Rule: keys and tools have spoken names ("stacked fraction", "close keyboard").
  - 0.9.2: every key and strip says words (`keyboard.js` SAY: "Minus", "Square root", "Is a subset of"; "Hold for more" on a key with a strip), as do the tools, the bar, Aa, Pages, the menus and the shell's screens; what is chosen or on says so. `data-k` keeps a key's own label for CSS and tests. Test: `test_names.py`. The writing on the page is not read out as maths yet.
- [ ] **A11Y-09** System text size · Later · S6 · Not built · phone · C1 ACC-08 · C2 ACC-06, EDGE-49
- [ ] **A11Y-10** External keyboard · Later · S6 · Not built · phone · C1 ACC-10, ACC-15 · C2 ACC-13

### 5.17 PERF: speed

- [x] **PERF-01** Key to screen · MVP · S0 · Built · both · G PRF-01 · C1 PER-01, PER-02 · C2 PER-02
  - Rule: key press to drawn character: median under 16 ms, 95th percentile under 50 ms on the Redmi, on a page of 300 notes.
  - Done when: a timing build reports it.
- [ ] **PERF-02** Only the changed note is re-measured · MVP · S2 · Partly · auto · G mistake 5 · C1 PER-07, PER-15 · C2 PER-03, PER-06
  - Rule: typing re-lays-out only the note being written, plus the notes pushed down.
  - Done when: a counter shows one measurement per keystroke.
- [x] **PERF-03** Large pages · MVP · S5 · Built · auto · C1 PER-11, PER-12 · C2 PER-13 · AT-22 · Phone ✓ 22 Dec
  - Rule: a 500-note page and a 100-page notebook open and edit without lag.
  - Done when: the stress fixture meets PERF-01.
  - 0.8.8 (`tests/test_stress.py`, CI run 86 at a 4x slower CPU): the 500-note page opens in 223 ms; the bar and the keys open over it in 13 and 38 ms (the page stays drawn); a key takes 9.8 ms typically and 18 ms for the slowest 5%; a wrap that pushes the 250 notes below takes 44 ms at worst; a save in the 100-page notebook 10 ms; a turn 29 ms.
- [x] **PERF-04** Only nearby pages in memory · Next · S5 · Built · auto · G PRF-03 · C1 PER-13, PER-16 · C2 PER-04, PER-10
  - Rule: only the open page (and the curl copies) are drawn; others are data only.
  - Done when: memory is flat after 50 page turns.
  - 0.8.8: the heap is flat over 50 turns (9.1 MB after 10, 9.0 MB after 50) and a page turned away from is freed (checked with a weak reference). Undo is kept for the 30 pages used last, Pages keeps 40 little pages.
- [ ] **PERF-05** Smooth gestures · MVP · S1 · Partly · phone · C1 PER-04, PER-05 · C2 PER-07, PER-17
  - Rule: pinch, pan and curl at 60 fps on the Redmi.
- [ ] **PERF-06** Opens fast, offline · MVP · — · Built · auto · C2 PER-12, PER-16
  - Rule: no network wait at start.
- [x] **PERF-07** Long session · MVP · S5 · Built · phone · C1 PER-17, PER-21 · C2 PER-21 · Phone ✓ 22 Dec
  - Rule: 30 minutes of writing with no slowdown or heating.
  - 0.8.8: the test app's Settings > For testing > Load stress notebook gives him the 100-page notebook for this check on the Redmi.
  - 22 Dec: he wrote in the stress notebook on his phone (0.8.9) and reported no lag.
- [x] **PERF-08** Timing in test builds · Next · S0 · Built · auto · C2 PER-22
  - Rule: test builds log key and draw times, never the content.

### 5.18 SAVE: saving and safety

Already built and kept: IndexedDB per page, daily copies (7), Recently deleted (30 days), save/send/open a copy, cleaned imports, a repaired page with its original kept, and a warning when saving fails.

- [ ] **SAVE-01** Autosave · MVP · — · Built · auto · R-09 · G SAV-01 · C1 SAV-01..05 · C2 SAV-01..04
  - Rule: 200 ms after the last change; at once on a page turn, when the notebook closes and when the app is hidden.
- [ ] **SAVE-02** All or nothing · MVP · — · Built · auto · C1 SAV-06, SAV-23 · C2 SAV-07
  - Rule: one transaction per save.
- [x] **SAVE-03** Newest save wins · MVP · S5 · Built · auto · C2 SAV-26, EDGE-54, EDGE-60 · Phone ✓ 21 Dec
  - Rule: an older save can never finish after a newer one and overwrite it; duplicate saves change nothing.
  - Done when: an artificially delayed write test keeps the newest.
- [ ] **SAVE-04** Version marks · MVP · — · Built · auto · C1 SAV-20 · C2 SAV-08
- [x] **SAVE-05** Newer data opened read-only · MVP · S5 · Built · auto · C1 SAV-25 · C2 EDGE-35 · Phone ✓ 21 Dec
  - Rule: data written by a newer app version is opened read-only, with a message; it is never overwritten.
- [ ] **SAVE-06** Damaged page isolated · MVP · — · Built · auto · C2 SAV-10, SAV-25, EDGE-34, EDGE-62 · C1 EDGE-62
  - Rule: it is repaired as far as possible, the original kept, the student told, and other pages unaffected.
- [x] **SAVE-07** Duplicate IDs repaired · MVP · S5 · Built · auto · C2 EDGE-36 · Phone ✓ 21 Dec
  - Rule: `cleanDoc` gives repeated IDs new ones without merging content.
- [ ] **SAVE-08** Cursor reference repaired · MVP · — · Built · auto · C2 EDGE-37
- [x] **SAVE-09** Storage full · MVP · S5 · Built · both · C1 SAV-26, EDGE-57 · C2 SAV-20, EDGE-32, EDGE-33 · Phone ✓ 21 Dec
  - Rule: a failed save keeps the work in memory, shows a lasting warning with "Save a copy", and never reports success.
- [ ] **SAVE-10** Survives kill, reboot, update · MVP · — · Built · both · C1 SAV-11, SAV-19 · C2 SAV-24, EDGE-51, EDGE-52
- [ ] **SAVE-11** Copies and restore · MVP · — · Built · both · C2 SAV-11..13, SAV-21, SAV-29
- [ ] **SAVE-12** Private · MVP · — · Built · auto · C2 SAV-18, SAV-22 · D-16
  - Rule: no keys in the app; nothing is sent anywhere without the student's action.
- [x] **SAVE-13** Save status · Next · S5 · Built · auto · C1 SAV-07 · C2 SAV-05 · Phone ✓ 21 Dec
  - Rule: a small dot in the bar shows saving, saved, or failed.
- [ ] **SAVE-14** Checksums · Later · S6 · Not built · auto · C2 SAV-09
- [ ] **SAVE-15** AI never overwrites work · MVP (rule for later features) · — · — · — · C2 SAV-16
- [x] **SAVE-16** Layout format migration · MVP · S1 · Built · auto · C2 SAV-28, EDGE-53
  - Rule: moving to the 600-wide page and to page IDs is a versioned migration. A daily copy is made first. If anything fails, the old data stays.

### 5.19 EDGE: unexpected input

Each of these rules has a test. Cases already covered above are not repeated here.

- [ ] **EDGE-01** Five taps on `1` give `11111` · MVP · — · Built · auto · C1 EDGE-01 · C2 EDGE-09
- [ ] **EDGE-02** Rapid typing in 3 tabs keeps order · MVP · S4 · Built · auto · C1 EDGE-10 · C2 EDGE-08
- [ ] **EDGE-03** Rapid Undo taps never corrupt · MVP · — · Built · auto · C1 EDGE-09
- [x] **EDGE-04** Double-tapping Delete removes only one note · MVP · S2 · Built · auto · C1 EDGE-08
- [ ] **EDGE-05** A pinch near a corner never turns the page · MVP · — · Built · auto · C1 EDGE-12
- [ ] **EDGE-06** A pinch with a note selected zooms the page, not the note · MVP · — · Built · auto · C1 EDGE-14
- [ ] **EDGE-07** A scroll that starts on a note never moves it · MVP · — · Built · auto · C1 EDGE-05 · C2 EDGE-24
- [x] **EDGE-08** 500-digit number: all digits reachable, wrapped · MVP · S2 · Built · auto · C1 EDGE-33, EDGE-34 · Phone ✓ 20 Dec
- [x] **EDGE-09** Long expression wraps over lines and stays editable · MVP · S2 · Built · auto · C1 EDGE-35 · C2 EDGE-03 · Phone ✓ 20 Dec
- [x] **EDGE-10** A structure wider than a line wraps between its parts; a single fraction wider than the line scales down to fit, with a floor of 70% · MVP · S2 · Built · auto · C2 EDGE-03 · Phone ✓ 20 Dec
- [ ] **EDGE-11** A note taller than the space above the keyboard: the camera shows its cursor line · MVP · S1 · Partly · auto · C1 EDGE-47
- [x] **EDGE-12** Unknown Unicode shows as text; emoji count as one character · Next · S6 · Built · auto · C1 EDGE-38 · C2 EDGE-46
  - 0.9.0: pasted text is split into characters by grapheme, so an emoji with its skin tone or joiners is one character.
- [x] **EDGE-13** Largest and smallest text sizes keep everything readable and re-wrapped · MVP · S2 · Built · auto · C1 EDGE-39, EDGE-40 · Phone ✓ 20 Dec
- [x] **EDGE-14** Big paste is handled in chunks without a freeze · Next · S6 · Built · auto · C1 EDGE-41
  - 0.9.0: at most 3000 characters a paste (he is told when more was left out); a long line goes in 120 characters at a time, each wrapped at once, as one undo step.
- [x] **EDGE-15** Toolbars never make the top or bottom lines unreachable · MVP · S1 · Built · auto · C1 EDGE-46
- [x] **EDGE-16** Switching Android keyboards in settings keeps the session · Next · S4 · Built · phone · C1 EDGE-51 · Phone ✓ 21 Dec
- [x] **EDGE-17** Copy and paste from other apps keeps the notebook open · Next · S6 · Built · phone · C1 EDGE-53 · Phone ✓ 22 Dec
  - 0.9.0: a paste into the phone keyboard (its clipboard, or Paste in a long press: more than 24 characters at once, or several lines) goes in as one paste; reading the clipboard never leaves the notebook.
- [x] **EDGE-18** Unexpected keyboard height (floating or split): the camera uses the real visible area · Next · S4 · Built · phone · C1 EDGE-54, EDGE-55 · C2 PHN-08 · Phone ✓ 21 Dec
  - 0.8.5: the larger of Android's report and the browser's visible area is used, and every change re-applies the camera. A floating keyboard is reported by neither (Android gives it no inset), so it can still cover the page.
- [x] **EDGE-19** Five forced restarts: no duplicate notebooks or pages · MVP · S5 · Built · auto · C1 EDGE-61 · Phone ✓ 21 Dec
- [ ] **EDGE-20** Unknown command rejected with nothing changed · MVP · — · Built · auto · C2 EDGE-61
- [x] **EDGE-21** Back during a move or curl ends it whole (put back, or finished) · MVP · S4 · Built · auto · C1 EDGE-29, EDGE-30
- [x] **EDGE-22** The opening tap lands on the margin: it opens the numbering pad and types nothing · MVP · S3 · Built · auto · Phone ✓ 20 Dec
- [x] **EDGE-23** Holding an empty line right after typing: the line menu opens and the keyboard closes · MVP · S2 · Built · auto · Phone ✓ 19 Dec
- [x] **EDGE-24** Insert lines when the bottom has writing: the page grows and nothing is lost · MVP · S2 · Built · auto
- [x] **EDGE-25** Push-down chain of 20 notes: each moves once, with no overlap · MVP · S2 · Built · auto
- [x] **EDGE-26** The margin holds a number of up to 3 characters plus its point or brackets (`12.`, `123.`, `(iv)`, `(iii)`); a key that cannot make a mark is refused with a small shake · MVP · S3 · Built · auto · Phone ✓ 20 Dec
- [x] **EDGE-27** A note moved into the margin column snaps right of the red line · MVP · S2 · Built · auto
- [x] **EDGE-28** Old 0.7.3 notebook with notes past 586: re-wrapped on first open, as one step that can be undone · MVP · S2 · Built · auto · Phone ✓ 20 Dec
- [x] **EDGE-29** Fit while a selection is active keeps the selection · Next · S6 · Built · auto · C2 EDGE-18
  - 0.9.0: tested in `test_select.py`.
- [x] **EDGE-30** Landscape: page and cursor kept (portrait-locked in MVP) · Next · S6 · Built · phone · R-12 · G LAY-05 · C1 EDGE-16..23 · C2 EDGE-30, PER-18 · Phone ✓ 22 Dec
  - 0.9.2: an open notebook turns with the phone when Android's auto-rotate is on (`StudyFolioScreenPlugin`); every other screen is upright. On its side (`main.js` wide: at least 560 wide and at most 540 high) the page has the whole width with the keys closed; the keys, Aa and Pages stand in a column beside it. The page, cursor, tab and open panel stay; the cursor's line keeps its place on the screen if it was in sight, else the line at the top stays at the top; a tapped line stays under the finger when the keys open. Test: `test_land.py`, and a real rotation in the CI emulator.
- [x] **EDGE-31** Lock to portrait in MVP · MVP · S1 · Built · phone · R-12
  - 0.9.2: the manifest keeps the app upright; only an open notebook may turn (EDGE-30).
- [ ] **EDGE-32** Gesture bar and system bars never cover keys · MVP · S4 · Partly · phone · C2 KEY-08, EDGE-48
- [x] **EDGE-33** Very short screen (keyboard + bar leave < 30%): the bar collapses to one row · Next · S4 · Built · auto · C2 EDGE-47, PHN-10 · Phone ✓ 21 Dec
  - 0.8.5: the tab strip folds into the tool bar, one row that scrolls sideways with ▾ fixed at its left; judged on the room the usual two rows would leave, so it never flips back and forth.

---

## 6. Recording bugs: what Precious's recordings showed

Claude checked these frame by frame. Each one is fixed by the item named, and its test must fail on 0.7.3 before the fix.

**Recording 742bf677 (18 Dec, test app 0.7.3)**

| # | Time | What happened | Fixed by |
|---|---|---|---|
| B-01 | 0:03 | A `5` note sits over "value"; `( )` sits over "that" ("now(th)at"); "uc" sits over 6⁵⁄₂. Fixed in 0.7.7. | NOTE-02, NOTE-03, NOTE-04 |
| B-02 | 0:03 | Old notes cut off at the right edge, not re-wrapped (worse after the switch to Caveat). | PAGE-07, TYPE-07, EDGE-28 |
| B-03 | 0:03 | Empty `( )` placeholders visible on a finished page. | MATH-12 |
| B-04 | 0:05–0:43 | The zoom pill covers writing and then keys. | VIEW-11, KEY-11 |
| B-05 | 0:24 | The tool row hides Aa Style, Paper and Hide keys off the right; the tab strip is cut off. | KEY-03, KEY-02 |
| B-06 | 0:28–0:34 | The x² hold strip runs off the right edge and covers the tabs. | KEY-08 |
| B-07 | 0:37 | The page jumps when a style is tapped with the keyboard open. | VIEW-09, VIEW-10 |
| B-08 | 1:37–1:41 | The page jumps when Gboard closes. | VIEW-10 |
| B-09 | 1:38, 1:49 | Gboard closes by itself; "Show it" opens it and it closes within a second. | PHONE-03 |
| B-10 | 1:39–1:47 | With Gboard closed, a gap between our bar and the bottom row. | PHONE-02 |
| B-11 | 1:59 | A tap near the bottom puts the cursor behind the bar. | VIEW-09, EDGE-15 |
| B-12 | after Hide keys | The tab strip scrolled to the wrong end, with no tab marked. | KEY-02 |
| B-13 | page turn | Zoom reset on a page turn without warning, while zoomed. (D-17: correct to reset, but a turn must not start while zoomed.) | VIEW-14, BOOK-06 |
| B-14 | below 100% | The page floats with grey gutters and short lines. | VIEW-02, PAGE-04 |
| B-15 | throughout | Gboard hides all our tools. | PHONE-02 |
| B-16 | throughout | The page label sits on the writing. | BOOK-03 |

**Precious's own reports (18 Dec)**

| # | What | Fixed by |
|---|---|---|
| B-17 | When zoomed, a tap puts the cursor somewhere else. | CUR-01 |
| B-18 | Keyboard hidden, scroll down, tap the last line: the keyboard covers the cursor. | VIEW-09 |
| B-19 | A tap where the keyboard will appear makes the cursor *and* types that key. | CUR-02 |

**Precious's phone report (19 Dec, test app 0.7.5)**

| # | What | Fixed by |
|---|---|---|
| B-20 | InkHand on: tap into a written number and type. The new pen strokes are drawn over the old ones; the old strokes stay where they were while the hidden characters make room underneath, so the cursor looks as if it sits on a character. Cause (found 19 Dec): the tap never reached the number. A note's larger touch area lay over its characters, so a tap inside a note found no character and started a new note on top of it; with InkHand off the digits overlap the same way. Fixed in 0.7.6 (`nb2.js` finds the character under the finger). | INK-07, CUR-01 |
| B-21 | Phone tab on the last line of the page: Gboard covers the cursor and what is typed. (Our own keyboard lifts the line correctly.) Cause (seen on the emulator with Gboard): the window was set so Android never told the app the keyboard's height. 0.7.6 fixes that, and if the window still does not shrink, the app lifts itself by the part Gboard covers. Only his phone can confirm it. | VIEW-09 |
| B-22 | The Aa Style panel only closes by tapping Aa again. Fixed in 0.7.6. | STYLE-06 |
| B-23 | Typing at the start of a wrapped line of digits typed in ABC (text): every digit that moves onto the wrapped line gets a space before it ("9 9 9 9"). Found on his phone 20 Dec (0.8.0 check 11). Cause: `blocks.splitBlock` (into an existing wrapped line) and `joinBlock` add a space between two text characters whenever they meet, even when the break was inside a word or number and dropped no space. Fixed in 0.8.2 (a wrapped line stores whether its break took a space). | TYPE-06, EDGE-08 |
| B-24 | Small dark grey blocks (#303030 with a few teal pixels) at the left edge of the note being written, on the red line, after typing its first character; also seen on Home at random. Not drawn by the app (no element or colour of ours there): a WebView paint artefact: it was gone when he reopened the page (20 Dec). Nothing to fix in the app for now; if it returns, a test build with switches (page scaling, blurred bars) can find the trigger. | — |


**Precious's phone report (20 Dec, test app 0.8.3; all 11 checks of 0.8.2 and 0.8.3 passed)**

| # | What | Fixed by |
|---|---|---|
| B-25 | InkHand, the app's ABC keys: typing i straight after f shows no i; the f moves a little and a gap opens until i is tapped again. Gboard types it fine. Cause: every character is its own element, and the browser lets a font join letters across elements. Kalam and Patrick Hand turn "fi" and "fl" (Patrick Hand also "ff", "ll"; Caveat also "ffi", "ffl", "ft") into one glyph, which the f's element takes whole, leaving the i with no width: InkHand hides the printed glyph and finds no i to write. Gboard capitalises the first letter of a sentence ("Fine"), which has no ligature. Inter (Standard) turns "->", "=>", "<=" into arrows the same way. Fixed in 0.8.4: ligatures and contextual letter forms are off on the page (`engine.css`), so each character keeps its own glyph whatever follows it. Phone ✓ 20 Dec. | TYPE-01, INK-07, CUR-01 |
| B-26 | Aa open on the Phone tab: Gboard stays up and a tap on it types into the note under the panel (InkHand's hand even writes over the panel); with our keys a tap outside closes Aa. Cause: Aa never took the focus from Gboard's box, and Gboard's keys are not part of the page, so the tap-outside rule never saw them. Fixed in 0.8.4: Aa closes Gboard while it is open and takes its place (D-25); a tap on the page closes Aa and brings Gboard back in that tap; a letter still arriving is dropped and closes Aa; the hand stops when Aa opens. Phone ✓ 20 Dec. | STYLE-06, PHONE-03 |
Worked on his phone (19 Dec): the opening tap types nothing; pinch zoom and Fit; a swipe while zoomed pans and never turns.

**What worked in the recordings**: the curl forward and back, wrapping with Gboard, pinch to 300%, the underline in the box, highlight.

---

## 7. Test notebook (fixture, kept in the repo)

`tests/fixtures/testbook.json`, loaded by the tests and by a hidden "Load test notebook" item in test builds:

1. **Ordinary writing**: three sentences, a wrapped paragraph, the four inks, a box, an underline, a highlight.
2. **Fractions and powers**: (3x² + 5)/√16 + ²⁄₃, 6⁵⁄₂, x⁻², a three-level nest.
3. **Logs**: log₂ 8 + ln e + 10³ = …, log base b with a 2-digit base.
4. **Geometry and stats**: sin 30° + cos 60°, ∠ABC, x̄ = Σfx/Σf, n(A ∪ B).
5. **Matrices**: [[1, 2], [3, 4]], a 3×3, a column.
6. **Numbered working**: steps 1–3 with a wrapped step 2, then an (a)(b) list.
7. **Crowded page**: 40 notes side by side for collision tests, a structure 1.5 lines wide, writing on the last line.
8. **Old notebook**: a real 0.7.3-shaped page with notes past the edge and in the margin.
9. **Stress**: 500 notes and 100 pages (generated, not stored): `engine/stress.js` makes it with the engine's own editor (words, sums, stacked fractions, powers; five notes to a line, 100 lines on the first page, 40 notes on each other page). The tests use it (`tests/engine/stress.mjs`, `tests/test_stress.py`) and the test app offers it in Settings > For testing (Load stress notebook).

## 8. Acceptance scenarios (run before every test release)

| ID | Scenario | Items |
|---|---|---|
| AT-01 | Keyboard closed: 30 taps on the bottom area. The cursor appears; nothing is typed. | CUR-02 |
| AT-02 | Type a sentence with Gboard: it wraps, Gboard stays open, Enter is next line. | PHONE-03, PHONE-04, TYPE-06 |
| AT-03 | `3` a/b `4`; `6` mixed `5` ▶ `2`. Close and reopen the keyboard: no placeholders. | MATH-03, MATH-04, MATH-12 |
| AT-04 | Size 18→32 and each font on page 7: no overlap, nothing past the edge, identical text. | TYPE-07, NOTE-04 |
| AT-05 | Insert 3 lines above the last-line writing, then remove them; Undo and Redo. | LINE-02..04, PAGE-08 |
| AT-06 | Margin: `1.` step, next line ×2, empty next line ends the list; delete step 2 renumbers. | NUM-01..07 |
| AT-07 | Move a note onto writing: the writing is pushed down; Undo restores. | NOTE-06, NOTE-04 |
| AT-08 | Taps at 100/180/300/500%: the cursor lands within 4 px. | CUR-01 |
| AT-09 | Tap the last visible line with the keyboard closed: the line sits above the keyboard. | VIEW-09 |
| AT-10 | Close with ▾, with Back, and with Gboard's own close, five times each: zero drift. | VIEW-10, KEY-04 |
| AT-11 | Every key and every hold option on every tab inserts its symbol; strips on screen. | KEY-05, KEY-08 |
| AT-12 | Pinch, pan and Fit with the keyboard open; while zoomed, swipe hard sideways: no turn, hint shown; Fit, then swipe: turns at 100%; close and reopen the notebook: 100%. | VIEW-01..14, BOOK-06 |
| AT-13 | Type, fraction, style, move, insert line, number, delete: undo each step, redo each. | UNDO-01 |
| AT-14 | Write, then force-stop at once; reopen: everything there. | SAVE-01, SAVE-10 |
| AT-15 | Airplane mode: the whole of AT-01..13. | D-16 |
| AT-16 | Update from 0.7.3 with real notebooks: daily copy made, pages migrated, nothing lost. | SAVE-16, PAGE-11 |
| AT-17 | 30 minutes of writing on the Redmi: no slowdown, no heat. | PERF-07 |
| AT-18 | Stress fixture: open, write, zoom, turn, save, reopen. | PERF-03 |
| AT-19 | Home and call interruptions mid-hold, mid-move and mid-curl. | GEST-04 |
| AT-20 | The Back order, layer by layer. | GEST-02 |

**Release rule**: a failing MVP scenario blocks the release. A failure is not a "small bug" just because the screen looks fine.

**Devices**: Redmi 14C portrait (reference); an emulator at 360 × 640 with 3 GB (budget check); Gboard, plus one other keyboard (Next).

## 9. Phone checklist (Precious, about 10 minutes per test release)

1. Open a notebook: the page fills the width, with the red line at the left edge.
2. Tap a line near the bottom: the cursor shows, nothing is typed, the line is above the keyboard.
3. Type `2`, a/b, `3`, then a sentence: no stray marks.
4. Pinch to about 300%, tap a word: the cursor is where you tapped. Swipe sideways: it only pans. Tap Fit, then swipe: the page turns at normal size.
5. Close with ▾, then with Back: the page does not move.
6. Phone tab: type two sentences with autocorrect. Gboard stays open.
7. Hold an empty line, Insert 3 lines: the writing below moves down.
8. Tap the margin, type `1.`, write, next line: `2.` appears. Next line again on the empty step: the list ends.
9. Turn the page with a curl and back.
10. Close the app from Recents, reopen: everything is there.

---

## 10. Build stages

Each stage ends with: all its items built, its tests passing, a test release, and Precious's phone check. Nothing goes to `main` until Precious approves the test app.

| Stage | Contents | Exit |
|---|---|---|
| **S0 Groundwork** | BOOK-02 page IDs, the test notebook (section 7), PERF-01 timing, an Android emulator step in CI with screenshots. | Recordings' bugs B-01..B-19 each have a failing test. |
| **S1 Page, view and cursor** | PAGE-02..05, PAGE-11, SAVE-16 (600-wide page and migration), VIEW-02..14, CUR-01, CUR-02, CUR-11, BOOK-03, BOOK-06, VIEW-05, KEY-11, EDGE-11, EDGE-15, EDGE-31. | AT-01, AT-08, AT-09, AT-10 pass. |
| **S2 Writing without collisions** | First: B-20, B-21, B-22 (INK-07, VIEW-09, STYLE-06; D-18), as a release of their own. Then NOTE-02..06, NOTE-10, PAGE-07..09, PAGE-12, TYPE-07, MATH-12, LINE-02..06, UNDO-01, EDGE-04, EDGE-08..10, EDGE-13, EDGE-23..25, EDGE-27, EDGE-28. Added 19 Dec (D-21..23): the colours NOTE-14..18, released with the wrapping as 0.8.0. | AT-04, AT-05, AT-07 pass (all three green in CI, 19 Dec). |
| **S3 Numbering margin** | NUM-01..11, KEY-10, EDGE-22, EDGE-26. Built in 0.8.1 (KEY-10 but its matrix case). | AT-06 passes (green in CI, 20 Dec). |
| **S4 Keyboard and Phone** | Part 1 built in 0.8.3 (AT-02, AT-03, AT-11, AT-19, AT-20 green in CI, 20 Dec); part 2 in 0.8.5 (PHONE-05..07, EDGE-16, EDGE-18, EDGE-33, GEST-01, GEST-05, A11Y-03, the arrow row, size 32). KEY-02..08, KEY-12, KEY-14, KEY-15, MATH-10, MATH-15, PHONE-02..07, STYLE-01..04, INK-05, GEST-01, GEST-02, GEST-04, GEST-05, TYPE-03, TYPE-09, A11Y-01..03, EDGE-02, EDGE-16, EDGE-18, EDGE-21, EDGE-32, EDGE-33. | AT-02, AT-03, AT-11, AT-19, AT-20 pass. |
| **S5 Saving and pages** | STYLE-02, BOOK-07, BOOK-08, UNDO-08, UNDO-09, SAVE-03, SAVE-05, SAVE-07, SAVE-09, SAVE-13, PERF-03, PERF-04, PERF-07, A11Y-05, EDGE-19. | AT-13..AT-18 pass. **Then 0.8 can be proposed for main.** (0.8.4 went to main early, D-26.) Done: all built in 0.8.6 to 0.8.9, phone-checked 21 and 22 Dec, merged to `main` as 0.8.9 on 22 Dec (D-30). |
| **S6 Later** | His plan (22 Dec), two sessions. **Session 1:** (1) selection and clipboard: select, copy, cut, paste with handles, paste from other apps (CUR-10, CUR-12..14, TYPE-10, TYPE-11, EDGE-14, EDGE-17, EDGE-29); (2) matrices 3×3 and calculus forms, with the greyed vector and segment marks (MATH-16, MATH-17); (3) typing maths with Gboard (TYPE-12); plus the Page light or dark choice in Aa (STYLE-07, D-31). **Session 2:** (4) page looks: paper styles, rough work, page titles (PAGE-13..15); (5) landscape and screen-reader names (EDGE-30, A11Y-08). Built as 0.9.1 (part 4) and 0.9.2 (part 5). After the app is built well: a guided tour with coach marks for new users (D-28). | Each part to the test app first, to `main` after his phone check and his word. |

## 11. Questions still open (Claude's default applies until Precious says otherwise)

| ID | Question | Default |
|---|---|---|
| Q-01 | Should a/b's hold group offer ÷ as text (e.g. 6 ÷ 2) as well? | No; ÷ is a main key. |
| Q-02 | Numbering pad: also offer `A.` `B.` capitals? | Yes, in the hold of `a`. |
| Q-03 | Line menu: also "Insert 5 lines"? | No; Insert 3 twice. |
| Q-04 | Graph pages (PAGE-14) before or after numbering? | After S5. |
| Q-05 | Does a list on the next page continue numbering? | No (NUM-11). |
| Q-06 | Long-press on a structure: its own menu (e.g. Convert to mixed)? | Later. |
| Q-07 | Does tapping an ink dot recolour the note being written? (0.7.1 did; with the borrowed colour it would also recolour what was borrowed.) | No: a tap chooses the ink for what is written next, and the pressed dot always shows that ink. Recolouring is the hold menu's Colour row (NOTE-16). Settled by him: D-24. |
| Q-08 | Text size range: the spec says 18–32, the app had 14–28. | 14–32: the top goes to 32, and 14 and 16 stay so nobody who chose them loses their size. Settled by Claude, 20 Dec (0.8.5). |
| Q-09 | GEST-01: does a note's menu close the keyboard, as the line menu does (EDGE-23)? | No: the menu rests over open keys and the next key closes it and writes, as since 0.7 (phone-checked). Aa ends any menu. Settled by Claude, 20 Dec (0.8.5). |
| Q-10 | S5 in one release or more? | Three, like S2 and S4: part 1 saving (0.8.6: SAVE-03, SAVE-05, SAVE-07, SAVE-09, SAVE-13, STYLE-02, A11Y-05, EDGE-19), part 2 pages (BOOK-07, BOOK-08, UNDO-08, UNDO-09), part 3 speed (PERF-03, PERF-04, PERF-07, AT-18). Settled by Claude, 21 Dec. |
| Q-11 | Read only (SAVE-05) and the not-saved bar (SAVE-09): may he still type, and can the bar be closed? | Read only: the keys do not open and any change is taken back at once, so nothing is typed that would be lost. The bar cannot be closed while saving fails: Hide folds it into a small pill at the top right that opens it again. Settled by Claude, 21 Dec (0.8.6). |
| Q-12 | Pages (BOOK-07, BOOK-08, UNDO-09): what does Undo in Pages cover, which page opens after Add and Duplicate, and what happens to an empty page that is deleted? | Undo in Pages takes back the page changes made since Pages was opened (add, duplicate, move, delete, restore), newest first; after it closes, Recently deleted and moving back cover the rest. Add page and Duplicate open the new page, and Pages stays open over the page until a tap outside it, its handle or Back. An empty page is deleted without the question and is not kept in Recently deleted (Undo still brings it back while Pages is open). Recently deleted has Restore only: pages go for good after 30 days, with no "delete now". The data version becomes 8, so an older app opens such a library read only instead of losing deleted pages (SAVE-05). Settled by Claude, 21 Dec (0.8.7). |
| Q-13 | The page pill and the top bar (0.8.8, D-27): what does a tap on the page do with the bar open, does the pill hide while typing, and how much is kept in memory in a big notebook? | A tap on the page with the bar open only closes the bar (as Aa and Pages), so the closing tap never moves the cursor or opens the keys; a sideways swipe still turns the page and puts the bar away. The pill stays in sight while typing too (frosted, small); the camera keeps the line being written below it and menus open below it (changed by D-29 in 0.8.9: the pill shows only for a moment and gets out of the way instead). The page number in the bar opens Pages, and the pill hides while Pages is open. Undo is kept for the 30 pages used last while the notebook is open (UNDO-08), and Pages keeps the 40 little pages drawn last; a little page draws only the notes in its top 800. Settled by Claude, 21 Dec. |
| Q-14 | Selection and the clipboard (0.9.0): how long is a double tap, how much may one paste hold, what is the selection bar's Style, and where is Paste when nothing is selected? | Two taps on one note within 400 ms. At most 3000 characters a paste, a long line put in 120 at a time and wrapped as it goes, one undo step. Style on the selection is its colour (four inks; box, underline and highlight stay whole-note in the hold menu). Paste is in the selection bar, in a bar that a tap on the cursor handle opens (Paste, Select, Select all), and in the line menu of a held empty line. The cursor handle shows after a tap into writing and goes after 5 s or at the next key. More than 24 characters arriving at once from the phone keyboard counts as a paste. Settled by Claude, 22 Dec. |
| Q-15 | Matrices and the phone keyboard's maths (0.9.0, part 2): how big can a matrix be, where are the keys, and what does Make maths take? | Up to 3 × 3 (WAEC uses 2 × 2 and 3 × 3), with round or square brackets or determinant bars; the matrix key sits in Algebra's last row in place of % (% is still in the a/b and . strips). The vector, segment and arc keys take the place of ′ and ″ on Geometry's second row (both are still in the ° strip). Make maths takes the selection, or else the word just typed back to the last space, so a sentence around it stays text. Settled by Claude, 22 Dec. |
| Q-16 | Page looks (0.9.1): which papers, what is a new page's paper, where do the title and the rough-work line live, and are they undo steps? | Five papers: Ruled, Squared, Graph, Dotted, Plain. A choice is for the open page; a new page takes the notebook's own paper; one button sets it for every page. The title sits in the header (at most 60 characters), typed in a small sheet with the phone keyboard; a page with a title counts as used. The rough-work line is at two thirds of the page (x = 400), broken and faint, only a picture. None of them is an undo step: each is switched back where it was switched on. In Aa the Page section comes before Page turn. Settled by Claude, 22 Dec. |
| Q-17 | The phone on its side (0.9.2): where do the keys go, what turns, and what does the page do? | The keys go beside the page, not under it: under it they would leave about three lines. Only an open notebook turns; Home, Library and the rest stay upright. It follows Android's auto-rotate, with no setting of its own. With the keys closed the writing fills the width (larger); when they open the page is narrower and the tapped line stays under the finger. Tablets keep the upright layout for now. Settled by Claude, 22 Dec. |
| Q-18 | InkHand's three ways (0.9.4): what are they called, which one does the app start on, and does Reset the look change it? | 1 · Original, 2 · Picture, 3 · Font, numbered so he can say which he means. It starts on Picture, because Original is the one that shows the blocks. Reset the look leaves it alone: it is about the phone, not the look. Font uses Picture until its font file is read. Settled by Claude, 22 Dec. |

## 12. Where each draft section went

| Draft section | Now in |
|---|---|
| G 1, C1 2, C2 3 (page) | PAGE |
| G 2, C1 3, C2 4 (zoom, scroll) | VIEW |
| G 3, C1 4, C2 5 (cursor, selection) | CUR, VIEW-08..10 |
| G 4, C1 5, C2 6 (typing) | TYPE |
| G 5, C1 6, C2 7 (maths) | MATH |
| G 6, C1 7, C2 8 (notes) | NOTE |
| G 7, C1 8, C2 9 (lines) | LINE, PAGE-08 |
| G 8, C1 9, C2 10 (margin) | NUM |
| G 9, C1 10, C2 11 (pages) | BOOK |
| G 10, C1 11, C2 12 (keyboard) | KEY |
| G 11, C1 12, C2 13 (phone) | PHONE |
| G 12, C1 13, C2 14 (undo) | UNDO |
| G 13, C1 14, C2 15 (settings) | STYLE |
| C1 15, C2 16 (InkHand) | INK |
| C1 16 (gestures) | GEST, VIEW-13 |
| G 14, C1 17, C2 17 (accessibility) | A11Y |
| G 15, C1 18, C2 18 (performance) | PERF |
| G 16, C1 19, C2 19 (saving) | SAVE |
| G 17, C1 20, C2 20 (edge cases) | EDGE, with others merged into the items they test |
| C1 21, C2 21 (tests) | Sections 7, 8, 9 |
| G 18, C1 22, C2 22 (weak decisions) | Section 3 |
| G 19, C1 23, C2 22.2 (questions) | Sections 2, 11 |
| G 20, C1 24, C2 23 (mistakes) | Section 1 (the contract), plus the Sources of the items that guard against them |
| G 21, C1 25, C2 24 (recording) | Section 6 |
| C1 26, C2 25 (roadmap) | Section 10 |
| C1 App. A (architecture) | Already the engine's design (`engine/`: document, commands, history, layout, render, persist); kept as is |
| C1 App. B, C2 28 (context) | Section 2, CLAUDE.md |
| C1 PROD-01..10, C2 27 (contract) | Section 1 |
