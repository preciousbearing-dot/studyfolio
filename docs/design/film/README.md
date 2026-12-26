# The first film (26 December 2026, 68 seconds)

**First try, not accepted (his word, 26 December): never post it, and do not mend it.** The start with the boat was promising. The music and the sounds made with code are flat, some sounds do not fit the picture, the voice was not what he expected, and the film looks cheaper than the app.

For the next one, in this order:
1. He brings examples; look at them together first.
2. One idea, not a list of features (this one showed fourteen things).
3. Real recorded music with a free licence, chosen by him out of two or three tracks. No music from `snd.py`.
4. A script written for the film and recorded for it in her voice, not lines cut out of classes.
5. Few sounds, only real recordings, each checked against its picture. None made with code.
6. Ten finished seconds with sound shown to him before the rest is made: Claude cannot hear, a measured level says nothing about whether it is good.

What follows says how the first one was made.

For LinkedIn (1080 x 1350, cut from the middle) and WhatsApp status (1080 x 1920). Everything in it is ours: the sea and the boat are drawn in code, the music is worked out by `snd.py`, the voice is Amani's own from seven recorded classes, and every phone screen is the real app with a sample student ("Amara", made-up notebooks and times).

- `film.js`: `frame(t)` draws the picture at second t (three.js and canvas); `render.py <scale> "<list of seconds>" <folder/>` writes the frames.
- `capc.py`: the classes on the phone, frame by frame; `caps3.py write|pages|keys|slip|dial|themes|nbthemes|chart`: the app's screens; `seed.mjs`: the sample notebooks.
- `snd.py`: voice, music and sounds; times are in the file. Cuts lie on half seconds from 23.25 (120 beats a minute).
- The real sounds (coin, keys, boat, horn, whooshes) are Freesound CC0 recordings, fetched by the action in his repository `3D-series` (job `audio/sfx-studyfolio-film-01.json`, files in `assets/sfx`, named there with their numbers); `snd.py` reads them from `fx/` and `fz/<number>.mp3`. A new sound: push another job there.
- `caps3.py type "2 x + 3 ..."` presses the real keys, a picture with each key down and up.
- The LinkedIn cut takes 1350 lines from line 285, and from line 225 between 38.75 and 62.75.
- The paths inside point to the working folder of the session that made it; change `S` first. `ui/check.png`, `ui/work.png`, `ui/library.png` and `ui/school.png` came from an earlier version of `caps3.py` with the notebooks of `docs/design/new-look-2/nb/book.js` and `seed.mjs`.
- The order: question, bearing, 20 km, the class on the phone, coin, cone, balance, library, small sums typed key by key, calculus, graphs, checking, keys and calculators, themes, name.
