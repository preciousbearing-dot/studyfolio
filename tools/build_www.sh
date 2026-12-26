#!/usr/bin/env bash
# Puts the app and its libraries into build/www. Usage: tools/build_www.sh <node_modules dir>
set -euo pipefail
cd "$(dirname "$0")/.."
NM="$1"; OUT=build/www
rm -rf "$OUT"; mkdir -p "$OUT/vendor/katex" "$OUT/vendor/fonts"
cp -r src/. "$OUT/"
# the new editing engine (plain ES modules; the Engine lab imports them)
mkdir -p "$OUT/engine"; cp engine/*.js "$OUT/engine/"
# Conduit, the AI engine (conduit/src, TypeScript): its types taken off by Node, one file each
node --no-warnings conduit/build.ts "$OUT/conduit"
cp "$NM/katex/dist/katex.min.js" "$NM/katex/dist/katex.min.css" "$OUT/vendor/katex/"
cp -r "$NM/katex/dist/fonts" "$OUT/vendor/katex/"
# three.js (MIT), for the scenes on her board; read only when a class has one
mkdir -p "$OUT/vendor/three"; cp "$NM"/three/build/three.{module,core}.min.js "$NM/three/LICENSE" "$OUT/vendor/three/"
for f in inter-latin-{400,500,600}-normal playfair-display-latin-600-normal kalam-latin-400-normal patrick-hand-latin-400-normal caveat-latin-500-normal \
         fraunces-latin-{400,600}-normal fraunces-latin-400-italic; do
  pkg="${f%-latin-*}"; src="$NM/@fontsource/$pkg/files/$f.woff2"
  if [ -f "$src" ]; then cp "$src" "$OUT/vendor/fonts/"; elif [ -n "${CI:-}" ]; then echo "missing font $f"; exit 1; fi
done
# the brand's letters, one file for all weights of each (SIL Open Font License; each family's licence goes with it)
VAR="bodoni-moda bricolage-grotesque fraunces funnel-display geist hanken-grotesk instrument-sans literata newsreader playfair schibsted-grotesk source-serif-4"
for pkg in $VAR instrument-serif gloock; do
  src="$NM/@fontsource-variable/$pkg"; cut=wght; case $pkg in instrument-serif|gloock) src="$NM/@fontsource/$pkg"; cut=400;; esac
  if [ -f "$src/files/$pkg-latin-$cut-normal.woff2" ]; then
    cp "$src/files/$pkg-latin-$cut-normal.woff2" "$OUT/vendor/fonts/"
    # the slanted ones of the letters for people and reading; the app's own voice has none
    case $pkg in bodoni-moda|fraunces|literata|newsreader|playfair|source-serif-4|instrument-serif) cp "$src/files/$pkg-latin-$cut-italic.woff2" "$OUT/vendor/fonts/";; esac
    cp "$src/LICENSE" "$OUT/vendor/fonts/$pkg-LICENSE.txt"
  elif [ -n "${CI:-}" ]; then echo "missing font $pkg"; exit 1; fi
done
# topics are downloaded, never put into the app (his word, 25 December): it only carries the list, so that School can say what there is without internet
mkdir -p "$OUT/topics"; echo '{"v":1,"topics":[]}' > "$OUT/topics/index.json"; cp topics/index.json "$OUT/topics/known.json"
mkdir -p "$OUT/classes"; cp classes/index.json "$OUT/classes/index.json"   # the recorded classes too: only their list
python3 tools/voice_sums.py "$OUT/voice"
# the new shell, built by shell/ (npm run build) into build/shell
if [ -f build/shell/shell.js ]; then mkdir -p "$OUT/shell"; cp build/shell/shell.js build/shell/shell.css "$OUT/shell/"
else echo "build/shell is missing: run (cd shell && npm ci && npm run build) first"; exit 1; fi
V=$(python3 -c "import json;print(json.load(open('version.json'))['version'])")
CH=${STUDYFOLIO_CHANNEL:-stable}; [ "$CH" = test ] || CH=stable
printf "const APP_VERSION='%s';\nconst APP_CHANNEL='%s';\n" "$V" "$CH" > "$OUT/js/version.js"
# the test notebook of the spec (section 7), offered in Settings by the test app
cp tests/fixtures/testbook.json "$OUT/testbook.json"
