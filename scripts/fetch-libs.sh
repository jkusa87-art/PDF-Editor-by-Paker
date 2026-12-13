#!/usr/bin/env bash
# Pobiera biblioteki interfejsu do web/lib (uruchamiane przy budowaniu, np. w GitHub Actions):
#   - pdf.js (pdfjs-dist, Mozilla, Apache 2.0) – podgląd i miniatury stron,
#   - pdf-lib (@cantoo/pdf-lib, MIT) – zmiany w pliku PDF: strony, numeracja, znak wodny, hasło, tekst, obrazy,
#   - fontkit (@cantoo/fontkit, MIT) i czcionki DejaVu (licencja Bitstream Vera/public domain) – własny tekst z polskimi literami.
set -euo pipefail
PDFJS="${PDFJS_VERSION:-5.7.284}"
PDFLIB="${PDFLIB_VERSION:-2.11.1}"
FONTKIT="${FONTKIT_VERSION:-2.0.12}"
DEJAVU="${DEJAVU_VERSION:-2.37.3}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/web/lib"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$TMP"
npm pack --silent "pdfjs-dist@$PDFJS" "@cantoo/pdf-lib@$PDFLIB" "dejavu-fonts-ttf@$DEJAVU" >/dev/null
mkdir pdfjs pdflib dejavu
tar -xzf pdfjs-dist-*.tgz -C pdfjs
tar -xzf cantoo-pdf-lib-*.tgz -C pdflib
tar -xzf dejavu-fonts-ttf-*.tgz -C dejavu

rm -rf "$DEST"
mkdir -p "$DEST/pdfjs"
P="$TMP/pdfjs/package"
# wersja „legacy” działa także w starszych WebView na Androidzie
cp "$P/legacy/build/pdf.min.mjs" "$P/legacy/build/pdf.worker.min.mjs" "$DEST/pdfjs/"
cp -r "$P/cmaps" "$P/standard_fonts" "$P/wasm" "$P/iccs" "$DEST/pdfjs/"
cp "$P/LICENSE" "$DEST/pdfjs/LICENSE-pdfjs.txt"

L="$TMP/pdflib/package"
cp "$L/dist/pdf-lib.esm.min.js" "$DEST/pdf-lib.esm.min.js"
cp "$L/LICENSE.md" "$DEST/LICENSE-pdf-lib.txt"
# fontkit składamy w jeden plik ES (gotowa wersja UMD nie działa jako moduł)
mkdir fk && (cd fk && npm init -y >/dev/null && npm i --silent "@cantoo/fontkit@$FONTKIT" esbuild >/dev/null 2>&1 \
  && echo 'import fontkit from "@cantoo/fontkit"; export default fontkit;' > entry.js \
  && npx esbuild entry.js --bundle --format=esm --platform=browser --minify --outfile=fontkit.esm.js >/dev/null 2>&1)
cp "$TMP/fk/fontkit.esm.js" "$DEST/fontkit.esm.js"
cp "$TMP/fk/node_modules/@cantoo/fontkit/LICENSE" "$DEST/LICENSE-fontkit.txt"
mkdir -p "$DEST/fonts"
for f in DejaVuSans DejaVuSans-Bold DejaVuSans-Oblique DejaVuSans-BoldOblique DejaVuSerif DejaVuSerif-Bold DejaVuSerif-Italic DejaVuSerif-BoldItalic DejaVuSansMono DejaVuSansMono-Bold DejaVuSansMono-Oblique DejaVuSansMono-BoldOblique; do
  cp "$TMP/dejavu/package/ttf/$f.ttf" "$DEST/fonts/"
done
cp "$TMP/dejavu/package/LICENSE" "$DEST/fonts/LICENSE-DejaVu.txt"
echo "pdf.js $PDFJS + pdf-lib $PDFLIB -> $DEST"
