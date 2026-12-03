# StudyFolio: handoff for Claude

Read this first, then `README.md`.

## What it is
An offline Android notebook for solving school maths (Nigerian SS1 to SS3) on a phone, with a custom maths keyboard.
Precious is founder and final decision-maker. Claude is lead engineer. ChatGPT helps with vision and design.

## Current state (3 December 2026)
- 0.3.1: Writing style is one setting (Settings or the Aa button on the page): InkHand | Kalam (default) | Patrick Hand | Caveat | Standard. `localStorage.inkhand.style` is 'ink'|'std', `DATA.hand` is the font; the practice page `inkhand.html` no longer changes the writing style.
  `src/js/rules.js` puts every note on the blue rules (32 px pitch, line at 31.4 px in the row): baseline for text, powers, roots, logs; the maths axis for fraction bars, matrices, sums, integrals. Rows used above and below are counted (`data-u`, `data-d`, `ruleExt`) so notes do not overlap. InkHand follows because it draws at the baseline.
  Fractions: saved latex is always `\frac`; Compact (`DATA.cf`) is a display-time `\tfrac` (ml.js `mlShow`/`mlSave`). Text size `DATA.fs` 14-28. Typed plain text already split into rows (`wrap()` in editor.js); now a Hybrid line of maths and words also splits at a word, a gap or after `=` (`mlWrap` in ml.js; never inside fractions, brackets, roots or matrices; only when typing at the end). A line with no safe break still shrinks to fit.
  Fixed: the ruled background had a 32.2 px pitch (lines drifted about 8 px by the page bottom).
  Tests: `tests/test_rules.py` (lines, fonts, sizes, compact, InkHand, wrap, page tools, Back). Tested in a phone-sized browser only; not confirmed on his phone.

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
- Known: a line mixing maths symbols and words shrinks to fit instead of wrapping.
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
`screens`, `page` (drawing and gestures), `ml` (MathLive engine), `phone` (the phone's own keyboard), `update`, `back`, `main`. Plain JavaScript, no framework.
`android/`: Capacitor config, native Java (full screen, updater), `patch_android.py`.
Build: `tools/build_www.sh <node_modules>`. Test: `python3 tests/test_app.py` and `python3 tests/test_engines.py`. CI: `.github/workflows/android.yml`.

## Next, in order
1. Fix what Precious reports from the real phone.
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
