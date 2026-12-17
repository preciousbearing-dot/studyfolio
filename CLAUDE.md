# StudyFolio: handover for Claude

Read this first, then `README.md`. History lives in `docs/CHANGELOG.md`; keep this file to the current state (under about 120 lines).

## What it is
An offline Android notebook for solving school maths (Nigerian SS1 to SS3) on a phone, with its own maths keyboard. It should feel like his real exercise book: ink standing on the blue lines, stacked, slanted and mixed fractions, a cursor that moves freely over the page. Later: checking working, hints, voice, diagrams.
Precious is founder and final decision-maker. Claude is lead engineer. ChatGPT helps with vision and design.

## Current state (17 December 2026): 0.5.0
- Two editors live side by side:
  1. Old notebooks: Classic, MathLive and Hybrid (Hybrid default), drawn by `page.js`, `editor.js`, `ml.js`, `rules.js`. Notes are `{id,x,y,m,cls,ink,root|latex}` in `book.pages[i]` (arrays).
  2. New engine (`engine/`), used by the Engine lab and by notebooks made with "New engine (test)" (`book.engine === 2`, each page an engine document `{nextId, order, blocks}`, screen `book2`, module `src/js/nb2.js`).
- Keeping notebooks safe (0.4.0, `src/js/safe.js`): save a copy (share sheet), open a saved copy (always new notebooks, cleaned), daily copies on the phone (7 days), Recently deleted (30 days), shelf reminder.
- All data is still ONE IndexedDB record (`studyfolio`/`kv`/`state`), written 200 ms after a change. The engine's per-page store (`engine/persist.js`, checksums, quarantine) is used only by the lab so far.
- NOT verified on his phone: 0.4.0 and 0.5.0 entirely (share sheet, file picker for Open a saved copy, new-engine notebooks), and everything listed as unverified in `docs/CHANGELOG.md`.

## Plan, in order (agreed 17 Dec: "build according to your order")
1. Done: protect his notes (0.4.0).
2. Done, waiting for his trial: new engine in the notebook, new notebooks only (0.5.0). Next for it: box/underline/highlight and ink colours, wrapping long lines, zoom, page-turn animation, phone keyboard, matrices, logs, integrals.
3. Clean up: rewrite the old shell (`screens`, `page`, `keyboard`, `main`) as readable modules like `engine/`, with `// @ts-check`; move storage to per-page records; convert old notes (`engine/legacy.js` has a dry run). Removing Classic, MathLive and Hybrid needs HIS EXPLICIT WORD (not yet given).
4. Real-phone testing: a test channel separate from stable, an Android emulator step with screenshots in CI, a per-release phone checklist.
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
- `src/js` (classic scripts, shared globals, compressed style in the older files): `model` (data, `DATA` saved, `S` screen state), `store` (IndexedDB), `safe` (copies, backups, recently deleted), `editor` (Classic editor), `keyboard`, `covers`, `screens`, `page` (old page drawing, layout, gestures), `rules` (old notes on the blue lines), `ink` (InkHand), `ml` (MathLive), `phone`, `update`, `back`, `main`. `nb2.js` is an ES module (new-engine page) reached as `window.NB2`; `B2()` in `main.js` says the new-engine page is open.
- `engine/` (ES modules, readable): `registry`, `doc`, `rows`, `nav`, `commands`, `history`, `editor`, `page` (page cursor), `blocks`, `render` (DOM renderer, scale-aware), `check`, `serialize`, `persist`, `backup`, `store`, `idb`, `migrate`, `legacy`, `lab`.
- CSS: `src/css/app.css` (app), `src/css/engine.css` (engine drawing, scoped to `.eng`), `src/lab.css`.
- `android/`: Capacitor config, native Java (full screen, updater), `patch_android.py`. Plugins: app, filesystem, share (`tools/ci_android.sh`).
- Build: `tools/ci_web.sh` (fetches pinned libraries, builds `build/www`). Tests: `node tests/engine/{acceptance,persist,pageops}.mjs`, `node tests/engine/fuzz.mjs 10 1000`, `python3 tests/test_{app,engines,inkhand,rules,keys,lab,safe,nb2}.py`, `tests/visual.py`, `tests/stress.py 120`. CI: `.github/workflows/android.yml` (Playwright 1.66.0 pinned).
- Running the browser tests in a cloud session: the pre-installed Chromium may have another build number than Playwright expects; point `PLAYWRIGHT_BROWSERS_PATH` at a folder of symlinks named for the expected build.

## Known weaknesses (from the 14 Dec review)
- Old editors patch MathLive internals (`m._mathfield.model`) and fake slanted/mixed fractions with spacers; layout measures the DOM and moves notes in a loop (`layout()`); notes on one row can overlap; very tall notes reach into the row below.
- Old undo copies the whole notebook per keystroke and puts the cursor at the end of the note.
- Tests run in desktop Chromium with touch emulation, never on Android WebView.
- Settings still shows a "Keyboard check" debug line (kept for his keyboard-band check from 0.3.7).

## Parked by him (do not start without his word)
New open-book brass logo, animated splash and onboarding (needs his assets), covers and artwork, hand-drawn fraction bars and roots. A reusable skill drafted with ChatGPT that he will bring: review by hand before installing. Cover references are listed in `docs/CHANGELOG.md` (ask him to attach the images again).

## Links
- Spec: https://claude.ai/artifact/1asmZpiZ2rZSVJMmhnXVFc
- Preview: https://claude.ai/artifact/MEpsbhT131i2vvfWQFsnr7
- APK: https://github.com/preciousbearing-dot/studyfolio/releases/download/apk-latest/StudyFolio.apk
