#!/usr/bin/env bash
# Fetches the libraries (pinned) and builds build/www.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/deps
npm install --prefix build/deps --no-audit --no-fund \
  katex@0.16.47 mathlive@0.111.4 @fontsource/inter@5 @fontsource/playfair-display@5 @fontsource/kalam@5 \
  @fontsource/patrick-hand@5 @fontsource/caveat@5
tools/build_www.sh build/deps/node_modules
