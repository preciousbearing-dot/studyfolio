# StudyFolio: handoff for Claude

Read this first, then `README.md`.

## What it is
An offline Android notebook for solving school maths (Nigerian SS1 to SS3) on a phone, with a custom maths keyboard.
Precious is founder and final decision-maker. Claude is lead engineer. ChatGPT helps with vision and design.

## Update (5 December 2026, night): 0.3.5
- Free cursor (his spec): empty note = only a blinking line (`.blk.sel.emp{outline:none}`, class set in `layout()`); `hop()` in editor.js moves it in 6px steps over the page; at a note's edge it steps out into free space (a new empty note) and enters the next note on the row when it reaches it; up/down move one row (topic area: 16px); an empty active note never pushes others in `layout()`; min x is now 34 (`snapX`) so writing can start beside the red line.
- Fractions: tap on the key = stacked (key label now drawn stacked via `tex`, aria-label still 'a⁄b'); press and hold (420 ms, Hybrid/MathLive only) opens `#fpop` with Stacked, Slanted (`{}^{#@}\!/\!_{#?}`), Mixed number (`#@{}^{#?}\!/\!_{#?}`). Classic engine has no pop-up. No separate mixed-number key yet (it is in the pop-up).
- Decided by him: the topic area has NO lines (he sometimes writes the topic on the first ruled line below it, or anywhere in the free area).
- Tests: `test_keys.py` covers cursor box, free movement, red-line start, pop-up and formats.
- NOT verified on his phone.

## Update (5 December 2026, evening): 0.3.4
- ROOT CAUSE of the 'strike-through': `#page.ruled:after` (the blue lines) was painted ABOVE the notes (a ::after is last, notes were z-index auto). Fixed with z-index 0 for the ruling and `#page .blk{z-index:1}`. AXIS=0 in 0.3.3 was the wrong fix for it (kept: text beside fractions now sits on the line anyway). `test_rules.py` `over_check` compares the same page on ruled and plain paper pixel by pixel (fails without the fix).
- Underline style (`.blk.und`) is now a `::after` placed by `--ul` (set in `layout()`): 4px under the baseline, or under the whole note when it holds a fraction/matrix. It was a border-bottom at the bottom of the box, far below the text.
- His photo of his real notebook (5 Dec) defines the next job: three fraction formats (A stacked, B slanted small, C mixed number with small slanted fraction), a mixed-number key, nested fractions neat, long-press on the fraction key opens a pop-up of formats. NOT started: confirm with him which format a plain tap gives (the key label a/b is slanted but the key outputs stacked now), and whether the topic area keeps faint lines (in his photo the topic sits on a line).

## Update (5 December 2026, later): 0.3.3
- His rule: ink sits ON TOP of the blue line, never struck through. `AXIS=0` in rules.js: every note, including fractions, matrices, sums and integrals, stands on the baseline (the bar floats between the lines; the rule passes between bar and denominator). This replaces the 'bar on the rule' design decision below.
- Library card page number now stored on leaving a page (`go()` in main.js).
- Tests: `test_rules.py` now has an independent pixel check (lowest ink of an H touches the blue line; verified it fails with the old 0.25em axis). `visual.py` asserts no ruling in the topic area. New `tests/stress.py` (random keys, arrows, tabs; Classic and Hybrid; CI runs 120 actions). Stress found two known gaps, logged: notes on one row can overlap when the left one grows; a very tall nested note (limit with fractions in the subscript) reaches about a row into the note below.
- Not reproduced: first long line shrink (wrapping works for plain text, also in the topic area), empty dashed boxes (the dashed outline is the selected note; empty ones are removed on leaving), hand fade smear, handle bar over scrolled content (not discussed with him).

## Update (5 December 2026): 0.3.2
- Built from his screen recording and requests: topic-area lines removed (`#page.ruled:after` starts at 96px), space bar fixed (ml.js inserted ';'), `;` key, `hop()` in editor.js (arrows leave a block; up/down keys), swipe between keyboard tabs (`swipeTabs` in keyboard.js), punctuation after fractions drops to the fraction foot (`rulePunct` in rules.js), AB arc key `\overgroup{AB}`, InkHand root sign printed, edge-to-edge in MainActivity.java (decorFits false, cutout ALWAYS/SHORT_EDGES, IME padding) plus `.top` safe-area padding. New `tests/test_keys.py` and `tests/visual.py` (screenshots only so far, asserts no page errors).
- NOT verified on his phone: everything here. Edge-to-edge and the Java were not compiled or run locally (CI builds them). Not done: first-line shrink check, handle bar over content, empty dashed boxes, library page number, hand fade smear, pixel assertions in visual.py, emulator CI, stress typing. Tracker: Notion StudyFolio bugs database.

## Current state (3 December 2026)
- Released: 0.3.1 (main = 60fe930 plus docs). Precious installed it on his phone on 3 Dec and reported that SOME fixes work and he found SOME SERIOUS BUGS. He has not yet described them: the first job of the next session is to get the bug list from him (ask for screenshots or a screen recording and the exact steps), reproduce each on a phone-sized browser, then fix. Nothing in 0.3.1 counts as verified on his phone except what he says works.
- What 0.3.1 contains:
  - Writing style is one setting (Settings, or the Aa button on the page's top bar): InkHand | Kalam (default) | Patrick Hand | Caveat | Standard. `localStorage.inkhand.style` is 'ink'|'std', `DATA.hand` is the font (`WRITING`, `setWriting`, `writingNow` in `ink.js`). The practice page `inkhand.html` no longer changes the app's writing style. One-time migration `localStorage.wsv==='2'` resets a 0.3.0 'ink' record to 'std'.
  - `src/js/rules.js` puts every note on the blue rules (32 px pitch, rule at 31.4 px inside the row): the baseline for text, powers, roots, logs; the maths axis (0.25em above baseline) for fraction bars, matrices, big sums and integrals. Rows used above and below are counted (`data-u`, `data-d`, `ruleExt`) so notes do not overlap; `layout()` in `page.js` pushes blocks below. InkHand follows because it draws at the baseline.
  - Fractions: saved latex is always `\frac`; Compact (`DATA.cf`) is a display-time `\tfrac` (ml.js `mlShow`/`mlSave`, `fracWalk`). Classic engine: `\displaystyle` unless compact. Text size `DATA.fs` 14-28 (step 2, default 18). Page tools panel (`toolsPanel()` in `screens.js`, `S.panel`), closed first by Back.
  - Wrapping: typed plain text already split into rows (`wrap()` in editor.js). New: a Hybrid line of maths and words splits at a word, a gap or after `=` (`mlBreaks`/`mlWrap` in ml.js; never inside fractions, brackets, roots, matrices; only when typing at the end). A line with no safe break still shrinks to fit.
  - Fixed: the ruled background had a 32.2 px pitch (lines drifted about 8 px by the page bottom; it was in 0.3.0 and earlier). Fixed: InkHand drew some maths letters low (font ascent measured before the font loaded; now a ratio, measured again after fonts load). Layout re-runs on `document.fonts` loading.
  - Tests (all pass, phone-sized browser only): `test_app.py`, `test_engines.py`, `test_inkhand.py`, `test_rules.py` (needs Pillow). CI runs all four; Pillow was added to the workflow.
- Design decisions to remember (disclosed to him): matrices, big sums and integrals are centred on the rule like fractions (entries are not on separate lines); text beside a fraction sits centred on the bar (baseline about 4.5 px below the rule); compact mode puts the text baseline on the rule and squeezes the fraction into about one row; fraction bars and roots are still printed, not hand-drawn.

## Open issues and what was NOT tested (3 Dec 2026)
- His serious bugs from the phone: unknown until he reports them. Do not guess.
- Never run on a real phone: everything in 0.3.1, and also 0.1.1 and 0.2.0 items listed below.
- Not tested at all in 0.3.1: margin notes, header blocks (`b.y<TOP`), dragging a note (hold to move), delete/duplicate grip position, selection outline, box/underline/highlight styled blocks, old notes saved before 0.3.1 (positions, `\dfrac`/`\tfrac` old latex), reduced-motion, very long expressions, nth roots, limits, vectors, degrees, empty notes, Patrick Hand/Caveat while editing live, Greek/symbol font fallback in the handwriting fonts, InkHand with wrapped or compact lines, `mlWrap` edge cases (paste, cursor in the middle, wrapping at the bottom of the page, undo after a split), real Android keyboard/touch behaviour, tools panel with the on-screen keyboard open, small screens, landscape.
- Test weakness: `tests/test_rules.py` checks fraction bars against the drawn blue lines by pixels, but for non-fraction notes it compares `el._ref` (the app's own measured baseline) with the line, which is self-consistent and not independent. An independent glyph-bottom pixel check exists only in scratch scripts. Strengthen this.
- Known weaknesses: a mixed maths-and-words line with no safe break shrinks; ink overlay on scaled notes depends on `inkRead` scale maths; `layout()` runs on every MathLive mutation (check performance on a real phone).
- Parked by him (do not start without his word): the new open-book brass logo, animated splash and onboarding (needs his generated assets), keyboard improvements and navigation gestures, undo and editing behaviours, backup and export, hand-drawn fraction bars and roots, covers and artwork.
- Pending from him: a reusable skill drafted with ChatGPT that he will bring (or install himself) for review. Review it by hand before installing (Rules).

## Process lessons (3 Dec 2026)
- The long session got overloaded and bugs reached him. In a fresh session: reproduce each report first, write a failing test, then fix; test against what is actually drawn (screenshot pixels), not against the code's own numbers.
- Ask for screenshots or a screen recording of each bug and the steps. He dictates by voice, so read past mis-heard words.
- Before any merge: run all four suites, then say plainly what was and was not tested.

## Earlier state (1 December 2026)
- 0.3.0: InkHand. Notes are drawn as pen strokes over the app's own layout (`src/js/ink.js`, library `inkdata.js`, hands `inkskins.js` + `src/img/hands`); new characters are written live with a virtual hand only after real typing.
  Settings > InkHand opens the practice page `src/inkhand.html` (iframe, same settings record `localStorage.inkhand`). Hybrid is the default keyboard. Tested in a phone-sized browser only (`tests/test_inkhand.py`).
  Not confirmed on his phone. Later (his list): keyboard improvements and navigation gestures, a page-settings button and tools panel on the notebook page, undo and editing behaviours. Fraction lines and roots are still printed, not hand-drawn.

## Earlier state (30 November 2026)
- 0.2.0: Settings > Maths keyboard: Classic (default), MathLive (its own keyboard and editor) or Hybrid (our keys, MathLive editing).
  Classic notes use `b.root`; MathLive notes use `b.latex`. Conversion is one way: a MathLive note is always edited with MathLive.
- Tested in a phone-sized browser only (`tests/test_app.py`, `tests/test_engines.py`).
- NOT confirmed on his phone: 0.1.1 (Phone tab, Back, in-app update) or any of 0.2.0 (touch cursor placement,
  no unwanted Android keyboard, MathLive keyboard height and feel).
- No backup or export yet. He says current notes are test notes.
- He plans to demo and document the app on LinkedIn. Next feature direction: AI through Conduit (check working,
  show a better method) and voice typing.
- A new brand direction (splash, shelf, covers) was proposed and is paused until he returns to it.

## How to work with Precious
- Premium quality. Short reports. Handle small decisions without asking. Direct links for any step he does.
- He dictates by voice: read past mis-heard words.
- Fill technical gaps he has not mentioned, explain them, and challenge weak ideas.
- When he asks for a change: build, test, merge to `main`, then tell him the update is out.
- Say what was and was not tested. Nothing counts as verified on his phone until he says so.
- Apps need in-app updates and a layered back button with press-twice-to-exit.

## Rules
- Never commit keys, passwords or keystores. Signing lives in four `STUDYFOLIO_*` Actions secrets. He holds the key file.
- The repo is public. Do not commit artwork unless we made it or it is licensed for this use.
- Basic notebook features must work offline. No API keys inside the APK.
- Every push to `main` publishes an update to his phone: first set `version` and `notes` in `version.json`.
  For documentation-only commits put `[skip ci]` in the commit and merge messages.
- Review third-party skills and repos by hand before installing them.

## Code
`src/js`: `model` (data), `store` (IndexedDB), `editor` (structured maths, rendered with KaTeX), `keyboard`, `covers`,
`screens`, `page` (drawing, layout and gestures), `rules` (notes on the blue lines), `ink` (InkHand and writing style), `ml` (MathLive engine), `phone` (the phone's own keyboard), `update`, `back`, `main`. Plain JavaScript, no framework.
`android/`: Capacitor config, native Java (full screen, updater), `patch_android.py`.
Build: `tools/build_www.sh <node_modules>`. Test: `python3 tests/test_app.py`, `test_engines.py`, `test_inkhand.py`, `test_rules.py`. CI: `.github/workflows/android.yml`.

## Next, in order
1. Fix what Precious reports from the real phone (0.3.1 serious bugs first).
2. Backup and export.
3. His phone trial of the three keyboards; the default stays Classic until he chooses. Add TypeScript before considering React.
4. Artwork: selectable book covers (Mathematics, Physics, Chemistry and more) and a richer splash that match his
   references. Use real image files made by us or licensed, without text; the app draws title, name and class.
5. Map topics to the SS1 to SS3 curriculum and WAEC syllabus, then run real keyboard tests.
6. Diagrams and layouts, smart maths voice typing, hint-first AI through Conduit, drawing and stylus, Knowvia, welcome tour.

## Cover references he sent (images are not stored here; ask him to attach them again)
- Navy and orange geometric mathematics cover (carries a Freepik watermark, so it cannot be used as is).
- White "Understanding Physics" cover with atom artwork and a classroom (text is misspelled).
- Black and gold Chemistry cover with flask, molecules, books and a name box (the richest direction).

## Tools worth trying
Package installs (he enabled them for new chats). Image generation through a connected tool if one is available and
free enough, otherwise give him prompts. Mobbin for interface references.

## Links
- Spec: https://claude.ai/artifact/1asmZpiZ2rZSVJMmhnXVFc
- Preview: https://claude.ai/artifact/MEpsbhT131i2vvfWQFsnr7
- APK: https://github.com/preciousbearing-dot/studyfolio/releases/download/apk-latest/StudyFolio.apk
