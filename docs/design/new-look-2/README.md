# The second design (modern editorial)
Plain HTML, CSS and JavaScript; nothing here is in the app. To see it, put beside it `shell/src/covers.css`, `src/img/art/` as `tex/`, and `../new-look/inkhand.woff2`.

- `look.js` and `look.css`: the first screens, the chat, how it opens and folds. `more.js` and `more.css`: every other screen, preferences, what the phone works out by itself (`think`), the call-outs, the tools. `splash.css`: the app's own splash, unchanged. `amani.js`: her signet and the icons.
- `#home`, `#page`, `#set:look`, `#all` ... open a view.
- Pictures (Blender 5.3 as the Python module `bpy`): `scenes.py` the topics; `motion.py OUT SCALE SAMPLES [names]` the small objects, the tour and the moving ones (32 frames each, joined into one webp); `soften.py FROM TO` takes away the edge of the small objects' shadow.
