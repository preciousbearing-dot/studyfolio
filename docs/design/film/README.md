# The first film (26 December 2026, 68 seconds)
For LinkedIn (1080 x 1350, cut from the middle) and WhatsApp status (1080 x 1920). Everything in it is ours: the sea and the boat are drawn in code, the music is worked out by `snd.py`, the voice is Amani's own from seven recorded classes, and every phone screen is the real app with a sample student ("Amara", made-up notebooks and times).

- `film.js`: `frame(t)` draws the picture at second t (three.js and canvas); `render.py <scale> "<list of seconds>" <folder/>` writes the frames.
- `capc.py`: the classes on the phone, frame by frame; `caps3.py write|pages|keys|slip|dial|themes|nbthemes|chart`: the app's screens; `seed.mjs`: the sample notebooks.
- `snd.py`: voice, music and sounds; times are in the file. Cuts lie on half seconds from 23.25 (120 beats a minute).
- The real sounds (coin, keys, boat, horn, whooshes) are Freesound CC0 recordings, fetched by the action in his repository `3D-series` (job `audio/sfx-studyfolio-film-01.json`, files in `assets/sfx`, named there with their numbers); `snd.py` reads them from `fx/` and `fz/<number>.mp3`. A new sound: push another job there.
- `caps3.py type "2 x + 3 ..."` presses the real keys, a picture with each key down and up.
- The LinkedIn cut takes 1350 lines from line 285, and from line 225 between 38.75 and 62.75.
- The paths inside point to the working folder of the session that made it; change `S` first. `ui/check.png`, `ui/work.png`, `ui/library.png` and `ui/school.png` came from an earlier version of `caps3.py` with the notebooks of `docs/design/new-look-2/nb/book.js` and `seed.mjs`.
- The order: question, bearing, 20 km, the class on the phone, coin, cone, balance, library, small sums typed key by key, calculus, graphs, checking, keys and calculators, themes, name.
