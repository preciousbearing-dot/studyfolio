# The second design (modern editorial)
Plain HTML, CSS and JavaScript; nothing here is in the app. To see it, put beside it `shell/src/covers.css`, `src/img/art/` as `tex/`, and `../new-look/inkhand.woff2`.

- `look.js` and `look.css`: the first screens, the chat, how it opens and folds. `more.js` and `more.css`: every other screen, preferences, what the phone works out by itself (`think`), the call-outs, the tools. `splash.css`: the app's own splash, unchanged. `amani.js`: her signet and the icons.
- `themes.js`: the four themes with their dark modes, the typefaces, the sky by the hour, the two bubbles. The rules behind them: `../brand.md`.
- `nb/`: **the app's own notebook**, standing in a frame of the page. `nb/make.sh OUT` builds it from `src/`, `engine/` and `node_modules` with `book.mjs` (the sample notebooks), `boot.js` (what stands in for the shell; it talks to the page around it by messages) and `skin.css` (the whole new look, CSS only, under `html[data-skin=new]`). `nb/` beside `index.html` must be the built copy. To move the look into the app, `skin.css` is the part to take.
- `?h=18.5` in the address holds the clock at an hour; a tap on the sun plays the whole day.
- `#home`, `#page`, `#set:look`, `#all` ... open a view.
- Pictures (Blender 5.3 as the Python module `bpy`): `scenes.py` the topics; `motion.py OUT SCALE SAMPLES [names]` the small objects, the tour and the moving ones (32 frames each, joined into one webp); `soften.py FROM TO` takes away the edge of the small objects' shadow.
