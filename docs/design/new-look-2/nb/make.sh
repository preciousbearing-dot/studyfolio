#!/bin/bash
# The real notebook inside the design: nb/make.sh OUT copies the built app (build/www, from tools/ci_web.sh) without its shell, voices and
# AI, and lays boot.js, skin.css and book.js over it. Nothing in the app's own files is changed.
set -e
here=$(cd "$(dirname "$0")" && pwd); www=$(cd "$here/../../../.." && pwd)/build/www; out=$1
rm -rf "$out"; mkdir -p "$out/vendor/katex/fonts" "$out/vendor/fonts" "$out/img"
cp -r "$www"/{css,engine,fonts,js} "$out/"; cp -r "$www/img/hands" "$out/img/"
cp "$www"/vendor/katex/katex.min.{js,css} "$out/vendor/katex/"; cp "$www"/vendor/katex/fonts/*.woff2 "$out/vendor/katex/fonts/"; cp "$www"/vendor/fonts/*.woff2 "$out/vendor/fonts/"
rm -f "$out"/js/{ai,room,voice,lesson,topics,snap,board}.js "$out"/css/{snap,board}.css "$out"/engine/{lab,boardquad,boardbasic,lessonquad,lessonbasic,basicgen,quadgen,idb,backup}.js
cp "$here"/{boot.js,skin.css,book.js} "$out/"
python3 - "$www/index.html" "$out/index.html" <<'P'
import re,sys
t=open(sys.argv[1]).read()
t=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n?','',t)
t=re.sub(r'<link rel="stylesheet" href="shell/shell.css">','<link rel="stylesheet" href="css/calc.css">\n<link rel="stylesheet" href="skin.css">',t)
t=re.sub(r'<!--.*?-->\n?|<div id="(shell|boot)"[^>]*></div>\n?|<script src="shell/shell.js"></script>\n?','',t,flags=re.S)
t=t.replace('<script src="js/main.js">','<script src="book.js"></script>\n<script src="boot.js"></script>\n<script src="js/main.js">')
open(sys.argv[2],'w').write(t)
P
find "$out" -type f | wc -l; du -sh "$out"
