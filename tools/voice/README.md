# Recording a lesson for the board

**Classes of the topic packs** are made with `klass.py`, which does all of the steps below by itself and checks the result: read `docs/classes/kit/CLASS.md`. They are given out to the app with `tools/classes.mjs`. The steps below are for the built-in lessons.

The words are in `engine/board*.js` (the form is at the top of `engine/boards.js`). `<work>` is a folder outside the repo.

1. `node tests/engine/boards.mjs` until only the recordings are missing: what is said cannot be changed afterwards without recording that part again.
2. `tools/build_www.sh ...`, then `python3 tools/voice/needs.py quad <work>`: how long the pen needs for every mark.
3. `python3 tools/voice/record.py say quad <work> what factor`: two or three parts in one request, at most about 1200 words. The free service allows about ten requests a day. It needs `GEMINI_API_KEY2`.
4. `... hear ...`: the words with their times, and everything heard otherwise than written. Most differences are spelling. Where nothing was heard, `mend` those seconds; a word said twice is taken out with `drop`; anything really wrong is said again.
5. `... cut ...`: ties the pen to the words, puts in the waits, writes `src/voice/quad/<part>.ogg` and `.json`.
6. `python3 tools/voice/truth.py quad <part> ...`: listens to the finished sound afresh and compares it with the pen. The pen may be a little early, never late.

**Sentences added to a part that is recorded already** need no new recording of the rest. Keep `script.mjs say <lesson>` from before the change (`old.json`). Put the new turns into a file of the same form, `<work>/new.json` with one part `new`, and give that file in place of the lesson: `say <work>/new.json <work> new`, then `hear`. Then `weave quad <work> old.json <old work> <old groups> new : what factor` takes every sentence from where it was said, and `cut` goes on as before. Name at least two parts, or `cut` writes over the woven sound. The marks `?` and `i` are no part of a recording: they can be added and moved freely.

After a change to a figure or a line only (not to what is said), run 2 and 5 again: the raw sound in `<work>` is used again. If `<work>` is gone, the part is recorded again.
Needs Python with numpy and faster-whisper, and ffmpeg. The key is never written anywhere.
