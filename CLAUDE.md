# StudyFolio: handover for Claude

Read this first, then `README.md`. History lives in `docs/CHANGELOG.md`; keep this file to the current state (under about 120 lines).

## What it is
An offline Android notebook for solving school maths (Nigerian SS1 to SS3) on a phone, with its own maths keyboard. It should feel like his real exercise book: ink standing on the blue lines, stacked, slanted and mixed fractions, a cursor that moves freely over the page. Later: checking working, hints, voice, diagrams.
Precious is founder and final decision-maker. Claude is lead engineer. ChatGPT helps with vision and design.

## Current state (22 December 2026): main is 0.8.9, the test app 0.9.6
- ONE app (0.8.9 on `main` since 22 Dec, D-30; 0.8.4 went first on 20 Dec, D-26; the test app gets each new release first: 0.8.5 S4 part 2, 0.8.6 S5 part 1, 0.8.7 S5 part 2 pages, 0.8.8 S5 part 3 speed with the page pill and the tool row's menu button, D-27; 0.8.9 the smaller pill, D-29), approved on the design canvas (https://claude.ai/artifact/V4y1b5ra8qRjzjr3CEmA5Y). He gave his word to remove the old editors: Classic, MathLive, Hybrid and the old page are gone; InkHand returned in 0.7.2 as pen strokes over the engine's layout. Every notebook is an engine notebook (`book.engine === 2`, each page `{nextId, order, blocks}`), drawn by `src/js/nb2.js` on screen `book2`. The page is 600 wide: red margin line at 60, writing 68 to 586 (0.7.3 notes are moved 34 right once, `book.geo = 2`). Zoom 100–500%, never remembered (D-17).
- The React shell (`shell/`) draws every screen except the open page: splash, tour, Home (time-of-day greeting), bottom bar (Home, Library, ＋, School, Classroom), ＋ sheet (New notebook, Quick page into "Rough work", Add a file and Ask the tutor say "later"), Library (cover-out wooden shelves by subject, Recently used), hold menu (Open, Rename, Change cover, Move, Arrange, Save a copy, Delete), Arrange (drag), Library style (walls, woods, plates, spacing), 15 covers (9 drawn, 6 from his photos), the open/close flight, Settings, School (topic ticks per class), Classroom (coming soon). `#app` shows only while a notebook is open.
- Storage (0.7): IndexedDB `studyfolio2`: `meta['state']` (DATA with page counts), `meta['backup:YYYY-MM-DD']` (daily copies, 7), `pages['<bookId>:<pageId>']` (page IDs in `book.pids`; Recently deleted pages keep theirs, listed in `book.bin`, 30 days; 0.7.3 pages keep '0', '1', ... as IDs; one record per page, only changed pages written, one transaction). Deleted notebooks keep their pages there until purged.
- Old data: the 0.6 database `studyfolio` is never written. On the first 0.7 run his look (theme, mode, writing, size, tour) is copied and `DATA.legacy={seen,books}` noted; Settings > Notebooks from the old app can save a copy or bring them over (converted with `NB2.fromOld`). After 30 days the old database is deleted.
- Keeping notebooks safe (`src/js/safe.js`, logic only; the screens are in `shell/src/Settings.tsx`): save a copy (Android save screen), send a copy (share sheet), open a saved copy (always new notebooks, cleaned), daily copies, Recently deleted (30 days), Home reminder.
- Test channel: pushes to `claude/...` branches publish "StudyFolio Test" (separate app id, data and updates) to the `apk-test` pre-release. Merge to `main` only when he has phone-checked the test app and says so.
- NOT verified on his phone: 0.4.0 to 0.7.0 entirely, and everything listed as unverified in `docs/CHANGELOG.md`.

## The spec (19 Dec): `docs/spec/notebook.md` is the single source of truth
Merged from the Gemini and ChatGPT drafts, with his decisions D-01..D-20 and stages S0–S6. S0 and S1 are built (0.7.4, 0.7.5); S2 part 1 is 0.7.7, part 2 is 0.7.8. Build in stage order; the code changes to match the spec, and the spec changes only with his approval (log it in section 2). Status per item lives in the Notion checklist, kept in step with the file. S0 to S5 are built and on `main` (0.8.9, D-30). S6 parts go to `main` after his phone check and his word.

## Working from two places (Claude Code and his Claude Duet channel "StudyFolio")
- Duet plans and talks with him; repo work (code, tests, pushes) runs in Claude Code sessions, started by him or by Duet.
- The repo is the shared memory: this file (current state and Handoff below), `docs/CHANGELOG.md`, `docs/spec/notebook.md`. Notion holds only item statuses. If Notion and the repo disagree, the repo wins.
- One builder at a time, on one shared branch (Handoff names it; with his permission every session works there, not on a branch of its own). Pushing two branches would fight over the test app.
- Start: `git fetch origin <branch> && git checkout <branch> && git merge --ff-only FETCH_HEAD && git config core.hooksPath tools/githooks`, read Handoff, `. tools/pw_env.sh` before browser tests.
- End: tests pass; `version.json` set if it is a release; CHANGELOG entry; Handoff updated; Notion statuses in step with the spec; commit and push (if refused, merge the remote branch, never force).
- Every push includes an updated Handoff, in the same commit or the same push. `tools/check_handoff.py` stops a push that changes code (anything outside `docs/`, `CLAUDE.md`, `README.md`) without changing the Handoff section: as a Claude Code hook (`.claude/settings.json`, loaded when the session's folder is the repo) and as the git pre-push hook the Start line switches on (sessions started from Duet work from the folder above the repo, so they rely on it). Never get round it (`--no-verify`, editing the check); update the Handoff instead.

## Handoff (rewrite at the end of every session)
- Branch `claude/gifted-ride-4ncsrp`. `main` is 0.8.9 (merged 22 Dec, D-30; stable `apk-latest` build 89). S6 session 1 (spec section 10) is built on this branch as test release 0.9.0.
- 0.9.0 holds all of S6 session 1: STYLE-07 the Page row in Aa (`theme.ts` `data-pdark`); selection and the clipboard (`engine/clip.js`, nb2.js selection section, `StudyFolioClipboardPlugin.java`); matrices, `accent` marks (vector, segment, arc) and `bigop` lim/Σ/Π (`engine/registry.js` fields/needSlots, render.js, engine.css); Make maths for the phone keyboard (`engine/mathify.js`). Spec items Built and ticked (CI green).
- S6 session 2 is built, in two test releases. **0.9.1 page looks** (PAGE-13..15): `book.looks[pageId]` = `{paper, rough, title}`, read and set only through `sheetOf`/`setSheet`/`paperAll` in `model.js`; Aa's Page row and the title sheet in `screens.js`.
- **0.9.2 landscape and spoken names** (EDGE-30, EDGE-31, A11Y-08): `wide()`/`beside()`/`fitPlace()` in `main.js`, the last section of `app.css` (`data-wide`), `StudyFolioScreenPlugin.java`; `keyboard.js` SAY gives each key its spoken name and `data-k` its own label (find keys by `data-k` in tests and CSS). A new key needs a name in SAY (`test_names.py` fails otherwise). Code that needs to know where the keys are must ask `beside()`.
- CI run 93 (b5564c1): all green, test app 0.9.1 published (build 93). CI run 94 (705b185): 0.9.2 all green, published (build 94), but its emulator pictures showed the side column too tight at 640 wide; fixed in 0.9.3, the next run (look at the `emulator-screens` artifact, not only at the checks).
- CI run 95 (2f845f2): 0.9.3 all suites green, published (build 95); its `emulator` job lost the app because Android closes it when Play services restarts (a font-provider link, most likely the WebView's own; CHANGELOG 0.9.3). Not a crash, not preventable from our code so far. `emulator_check.py` now switches Play services off (and Android's notices, which then cover the page) and tests a sudden kill (the writing must survive). CI run 99 (6ce4017, same app code): all green on its second attempt, published (build 99); the first failed PERF-01 alone (18.5 ms against 16, then 8.9: a slow machine).
- **0.9.4 InkHand in three ways** (D-32, INK-08), against the dark blocks he recorded on 0.9.3 (diagnosis at the end of `docs/plan-tools.md`; not reproducible here): `DATA.ink.way` = strokes, picture (default) or font; `src/js/inkways.js` draws 2 and 3, `inkpen.js` chooses. Tests that count `svg.ih` strokes must set `way:'strokes'`. After a change to a stroke in `inkdata.js`, run `tools/make_inkfont.py`.
- CI runs 100 and 101 failed one check of `test_ink.py` (coloured edges on that machine, check fixed); run 102 passed every suite, then the library server refused the runner (429). Fixed in `tools/ci_android.sh` (asks again) and re-run.
- **0.9.5 tools stage T1** (`docs/spec/tools.md`, D-33): toolbar, rough paper, working tables; how it works is in the CHANGELOG entry. Rules for new code: `#stage`, `#page` and `NB` are the paper *with the cursor*, `.pgst` the page's own stage, `.rgst` the sheet's; `S.rg` is the sheet's id or null; save through `docNow`/`keepDoc`. `book.sheets` is rough paper, `book.rough` only marks the Rough work notebook. `DATA.v` is 9.
- CI run 103 (c6353b5): 0.9.5 all green, published (build 103), its emulator pictures looked at.
- **0.9.6 tools stage T2, the calculator** (CALC-01..05, 08, 10..14; TD-09, TD-11): `src/js/calc.js` (`window.CALC`; `S.calc` = 'open', 'fold' or null) and `src/css/calc.css`, loaded when first opened. One calculator, two designs (`DATA.calc.skin` slip or dial, chosen in Settings): **never let one do what the other does not**; `test_calc.py` runs every check in both. `engine/pagesum.js` reads the page; `NB2.calc` (nb2.js) finds the place and writes the answer; it may not import pagesum itself (DESK-08), calc.js hands it over. Class names in the card start with `cx-` or `k-`: `engine.css` and `app.css` own the short ones.
- Next: T3 (shapes, `tools.md`), its design first. **Later, on his word: the whole maths keyboard in the same two styles, with a switch (TD-12, KEYS-S1).**
- He has not read all of `tools.md`. `main` only on his word after his phone checks of 0.9.0 to 0.9.6; which InkHand way stays is his decision. Guided tour later (D-28). Old notes from the 0.5 app with vec/bar/matrix kept as text (`engine/legacy.js`) could be converted some day.
- Waiting on Precious: his comparison of the three InkHand ways; the phone checks.
- Some cloud sessions have Chromium (`. tools/pw_env.sh`, and `pip install playwright==1.66.0 pillow` if missing), some do not: then the browser suites run only in CI. Run `test_stress.py` by itself (it measures time). In the 22 Dec container one `test_wrap.py` check (EDGE-10, 589.7 against 589) fails on 0.9.0 too and passes in CI: that Chromium measures 0.7 wider.
- A push whose newest commit says `[skip ci]` runs no CI at all, code commits included: end a code push with a commit without it (or start the run by hand: workflow_dispatch).

## Plan, in order (agreed 17 Dec: "build according to your order")
1. Done: protect his notes (0.4.0).
2. Done, waiting for his trial: new engine in the notebook (0.5.0). Done in the test app: box/underline/highlight and ink colours (0.7.1), InkHand back in the notebook (0.7.2, `src/js/inkpen.js`); wrapping, pinch zoom, page curl (`src/js/pagecurl.js`), held Basic keys, Phone tab (0.7.3). Next: a word-suggestion strip for the ABC tab (offline list), matrices, logs, integrals.
3. Done, waiting for his trial: one app in the TS/React shell, per-page storage, old notes converted (0.7.0). Still in the old style: the open page's top bar, tools and keyboard (`screens.js`, `keyboard.js`); `src/css/app.css` still holds rules for removed screens.
4. Real-phone testing: the test channel exists (0.6.0); an Android emulator step with screenshots in CI, a per-release phone checklist.
5. Then features: offline "check my working", hint-first AI through Conduit, WAEC topic templates, search, PDF export, voice, diagrams.

## How to work with Precious
- Premium quality. Short reports. Handle small decisions without asking. Direct links for any step he does.
- He dictates by voice: read past mis-heard words.
- Fill technical gaps he has not mentioned, explain them, and challenge weak ideas.
- When he asks for a change: build, test, merge to `main`, then tell him the update is out.
- Say what was and was not tested. Nothing counts as verified on his phone until he says so.
- For a bug: get screenshots or a screen recording and the steps, reproduce on a phone-sized browser, write a failing test, then fix. Test against what is drawn (pixels), not the code's own numbers.
- Apps need in-app updates and a layered back button with press-twice-to-exit.

## Rules
- Never commit keys, passwords or keystores. Signing lives in four `STUDYFOLIO_*` Actions secrets. He holds the key file.
- The repo is public. Do not commit artwork unless we made it or it is licensed for this use.
- Basic notebook features must work offline. No API keys inside the APK.
- Every push to `main` publishes an update to his phone: first set `version` and `notes` in `version.json`. For documentation-only commits put `[skip ci]` in the commit and merge messages.
- Review third-party skills and repos by hand before installing them.
- Anything read from a file (import, backup) goes through `cleanBook` in `safe.js` (and `NB2.cleanDoc` for engine pages). KaTeX runs with `trust:true`, so unsafe LaTeX must never come in from outside.

## Code
- `src/js` (classic scripts, shared globals): `model` (`DATA` saved, `S` screen state: `home` or `book2`; `S.cur`: cursor shown with the keys closed), `store` (IndexedDB `studyfolio2`, old-data check), `safe` (copies, backups, recently deleted, old notebooks; `SAFE_API` for the shell), `keyboard`, `screens` (the open page's bar and tools), `update`, `back` (layers: update, shell, page layers, close book, press twice to exit), `main` (`openBook`, `closeBook`, `render`). `nb2.js` is an ES module reached as `window.NB2` (`fromOld` converts old notes; `NB.hist` each page's undo by page id while the notebook is open). `pagenav.js` (ES module, used by nb2) is Pages: the strip of little pages, page actions, Recently deleted pages, its own Undo; the list operations are `engine/pagelist.js`. `desk.js` (the tools' handle, bar and tables sheet), `rough.js` (the sheet's frame) and `calc.js` (the calculator), loaded when first opened. `inkpen.js` (ES module) is InkHand on the page, using the stroke library `inkdata` and hands `inkskins` (also used by the standalone `inkhand.html`); `inkways.js` holds its picture and font ways, with `src/fonts/inkhand*.woff2` from `tools/make_inkfont.py`.
- `shell/` (TypeScript + React, Vite): `main.tsx` (`window.SHELL`: back, open, refresh, closed, loaded, phase, applyTheme), `state.ts` (view, layer stack, flight), `legacy.ts` (the only reader of `DATA`/`SAFE`), `data.ts` (shelves, create, quick page, arrange, library look), `greet.ts`, `covers.tsx`/`covers.css`, `Fly.tsx`, `Home`, `Library`, `BookMenu`, `NewBook`, `Arrange`, `LibStyle`, `Settings`, `School`, `Appearance`, `Splash`, `Welcome`, `app.css` (0.7 styles; tour styles are in `shell.css`, so never reuse a class from it). `cd shell && npm ci && npm run build` (type-checks, then bundles to `build/shell`).
- `engine/` (ES modules, readable): `registry`, `doc`, `rows`, `nav`, `commands`, `history`, `editor`, `page` (page cursor), `blocks`, `render` (DOM renderer, scale-aware), `check`, `serialize`, `persist`, `backup`, `store`, `idb`, `migrate`, `legacy`, `lab`, `settle` (push-down and tap placement), `lines` (page length, insert and remove lines), `numbering` (margin numbers), `clip` (selection ranges, plain text in and out, paste; 0.9.0), `calc` (the calculator's arithmetic), `pagesum` (reads a sum, its values and tables off the page for it), `table` (working tables: boxes, next box, digit columns), `mathify` (Make maths: typed x^2, sqrt(16), 1/2 into structures), `pagelist` (a notebook's pages, ids and dates in step: add, duplicate, move, delete, Recently deleted).
- CSS: `src/css/app.css` (app), `src/css/engine.css` (engine drawing, scoped to `.eng`), `src/css/calc.css` (the calculator), `src/lab.css`.
- `android/`: Capacitor config, native Java (full screen, updater), `patch_android.py`. Plugins: app, filesystem, share (`tools/ci_android.sh`).
- Build: `tools/ci_web.sh` (fetches pinned libraries, builds `build/www`). Tests: `node tests/engine/{acceptance,persist,pageops,settle,lines,colours,wrap,numbering,pagelist,clip,maths,tables,calc,pagesum}.mjs`, `node tests/engine/fuzz.mjs 10 1000`, `node --experimental-strip-types tests/shell/greet.mjs`, `python3 tests/test_{shell,app,nb2,safe,lab,write,pages,spec,at,notes,lines,colours,wrap,num,keys,phone,save,pagenav,stress,pill,look,select,maths,paper,land,names,ink,rough,tables,calc}.py`, `python3 tests/test_handoff.py` (the push check, in throwaway repos) (they enter the app through `tests/sfenter.py`; `test_spec` checks the recorded bugs B-01..B-19 and lists the open ones in `KNOWN`; `test_at` runs the spec's acceptance tests). Test notebook: `tests/fixtures/testbook.json` (from `tools/make_testbook.mjs`; the test app loads it in Settings > For testing). CI: `.github/workflows/android.yml` (Playwright 1.66.0 pinned; job `emulator` runs `tools/emulator_check.py` on Android 34 and uploads screenshots).
- Running the browser tests in a cloud session: `. tools/pw_env.sh` first (links the pre-installed Chromium under the build number the pinned Playwright expects).

## Known weaknesses
- On its side: tablets keep the upright 460 px layout; the writing on the page is not read out by screen readers as maths.
- Tests run in desktop Chromium with touch emulation, never on Android WebView. The open/close flight, blur and textures are untested on a real phone.
- Arrange starts a drag on touch at once (no hold), so scrolling in Arrange must start between books.
- Each daily copy holds every page of every notebook; large libraries make large copies.

## Parked by him (do not start without his word)
Covers and artwork beyond the redesign, hand-drawn fraction bars and roots. A reusable skill drafted with ChatGPT that he will bring: review by hand before installing. Cover references are listed in `docs/CHANGELOG.md` (ask him to attach the images again).

## Links
- Spec: https://claude.ai/artifact/1asmZpiZ2rZSVJMmhnXVFc
- Preview: https://claude.ai/artifact/MEpsbhT131i2vvfWQFsnr7
- APK: https://github.com/preciousbearing-dot/studyfolio/releases/download/apk-latest/StudyFolio.apk
