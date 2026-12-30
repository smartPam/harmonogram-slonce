#!/bin/sh
# Buduje pliki karty do folderu integracji.
set -e
cd "$(dirname "$0")"
OUT=${1:-../custom_components/harmonogram_slonce/frontend}
npx esbuild src/card.js --bundle --minify --format=esm --charset=utf8 --legal-comments=inline --outfile="$OUT/harmonogram-card-main.js"
cp src/loader.js "$OUT/harmonogram-card.js"
