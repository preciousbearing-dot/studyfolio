#!/usr/bin/env bash
# Fetches the libraries (pinned), builds the new shell and then build/www.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/deps
npm install --prefix build/deps --no-audit --no-fund \
  katex@0.16.47 @fontsource/inter@5 @fontsource/playfair-display@5 @fontsource/kalam@5 \
  @fontsource/patrick-hand@5 @fontsource/caveat@5 @fontsource/fraunces@5 \
  @fontsource-variable/{bodoni-moda,bricolage-grotesque,fraunces,funnel-display,geist,hanken-grotesk,instrument-sans,literata,newsreader,playfair,schibsted-grotesk,source-serif-4}@5 \
  @fontsource/instrument-serif@5 @fontsource/gloock@5 three@0.180.0
# the new shell (TypeScript + React): exact versions from shell/package-lock.json, type-checked, then bundled
(cd shell && npm ci --no-audit --no-fund && npm run build)
shell/node_modules/.bin/tsc -p conduit   # the AI engine: types checked here, taken off in build_www.sh
tools/build_www.sh build/deps/node_modules
