# StudyFolio: handoff for Claude

Read this first, then `README.md`.

## What it is
An offline Android notebook for solving school maths (Nigerian SS1 to SS3) on a phone, with a custom maths keyboard.
Precious is founder and final decision-maker. Claude is lead engineer. ChatGPT helps with vision and design.

## Current state (30 November 2026)
- 0.1.1: fixes the freeze Precious hit on the real phone (symbol tabs called a missing function), adds the Phone
  keyboard tab (`phone.js`), numbers above ABC, and block buttons only on press and hold.
- Tested: 64 phone-sized browser checks, including every key on every tab. The Android keyboard was simulated.
- NOT yet confirmed on his phone: the Phone tab with his real keyboard, Back closing it, and the in-app update.
- No backup or export yet, so notes on the phone are test notes.
- Known: a line mixing maths symbols and words shrinks to fit instead of wrapping.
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
`screens`, `page` (drawing and gestures), `phone` (the phone's own keyboard), `update`, `back`, `main`. Plain JavaScript, no framework.
`android/`: Capacitor config, native Java (full screen, updater), `patch_android.py`.
Build: `tools/build_www.sh <node_modules>`. Test: `python3 tests/test_app.py`. CI: `.github/workflows/android.yml`.

## Next, in order
1. Fix what Precious reports from the real phone.
2. Backup and export.
3. Side-by-side trial of MathLive against the current editor on the expressions that gave him trouble.
   Do not switch before his feedback and the trial. Add TypeScript before considering React.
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
