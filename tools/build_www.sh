#!/usr/bin/env bash
# Puts the app and its libraries into build/www. Usage: tools/build_www.sh <node_modules dir>
set -euo pipefail
cd "$(dirname "$0")/.."
NM="$1"; OUT=build/www
rm -rf "$OUT"; mkdir -p "$OUT/vendor/katex" "$OUT/vendor/fonts"
cp -r src/. "$OUT/"
cp "$NM/katex/dist/katex.min.js" "$NM/katex/dist/katex.min.css" "$OUT/vendor/katex/"
cp -r "$NM/katex/dist/fonts" "$OUT/vendor/katex/"
for f in inter-latin-{400,500,600} playfair-display-latin-600 kalam-latin-400 patrick-hand-latin-400 caveat-latin-500; do
  pkg="${f%-latin-*}"; src="$NM/@fontsource/$pkg/files/$f-normal.woff2"
  if [ -f "$src" ]; then cp "$src" "$OUT/vendor/fonts/"; elif [ -n "${CI:-}" ]; then echo "missing font $f"; exit 1; fi
done
V=$(python3 -c "import json;print(json.load(open('version.json'))['version'])")
echo "const APP_VERSION='$V';" > "$OUT/js/version.js"
