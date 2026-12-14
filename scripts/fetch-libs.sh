#!/usr/bin/env bash
# Pobiera biblioteki interfejsu do web/lib (uruchamiane przy budowaniu, np. w GitHub Actions):
#   - pdf.js (pdfjs-dist, Mozilla, Apache 2.0) – podgląd i miniatury stron,
#   - pdf-lib (@cantoo/pdf-lib, MIT) – zmiany w pliku PDF: strony, numeracja, znak wodny, hasło, tekst, obrazy,
#   - fontkit (@cantoo/fontkit, MIT) i czcionki Arimo, Tinos i Cousine (Apache 2.0; zamienniki Arial, Times i Courier o tych samych wymiarach liter) – własny tekst z polskimi literami.
set -euo pipefail
PDFJS="${PDFJS_VERSION:-5.7.284}"
PDFLIB="${PDFLIB_VERSION:-2.11.1}"
FONTKIT="${FONTKIT_VERSION:-2.0.12}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/web/lib"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$TMP"
npm pack --silent "pdfjs-dist@$PDFJS" "@cantoo/pdf-lib@$PDFLIB" "@expo-google-fonts/arimo" "@expo-google-fonts/tinos" "@expo-google-fonts/cousine" "@expo-google-fonts/carlito" "@expo-google-fonts/caladea" "tesseract.js@7.0.0" "tesseract.js-core@7.0.0" "@tesseract.js-data/pol" "@tesseract.js-data/eng" >/dev/null
mkdir pdfjs pdflib arimo tinos cousine carlito caladea tess tcore dpol deng
tar -xzf pdfjs-dist-*.tgz -C pdfjs
tar -xzf cantoo-pdf-lib-*.tgz -C pdflib
tar -xzf expo-google-fonts-arimo-*.tgz -C arimo
tar -xzf expo-google-fonts-tinos-*.tgz -C tinos
tar -xzf expo-google-fonts-cousine-*.tgz -C cousine
tar -xzf expo-google-fonts-carlito-*.tgz -C carlito
tar -xzf expo-google-fonts-caladea-*.tgz -C caladea
tar -xzf tesseract.js-7*.tgz -C tess
tar -xzf tesseract.js-core-*.tgz -C tcore
tar -xzf tesseract.js-data-pol-*.tgz -C dpol
tar -xzf tesseract.js-data-eng-*.tgz -C deng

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
for fam in Arimo Tinos Cousine Carlito Caladea; do
  d="$TMP/$(echo $fam | tr 'A-Z' 'a-z')/package"
  for st in 400Regular 700Bold 400Regular_Italic 700Bold_Italic; do cp "$d/$st/${fam}_$st.ttf" "$DEST/fonts/"; done
  cp "$d/LICENSE_FONT" "$DEST/fonts/LICENSE-$fam.txt"
done
# OCR (Tesseract, Apache 2.0): silnik, rdzeń WASM i dane języków polskiego i angielskiego
mkdir -p "$DEST/ocr/core" "$DEST/ocr/lang"
cp "$TMP/tess/package/dist/tesseract.min.js" "$TMP/tess/package/dist/worker.min.js" "$DEST/ocr/"
cp "$TMP"/tcore/package/tesseract-core-*lstm.wasm.js "$DEST/ocr/core/"
cp "$TMP/tcore/package/LICENSE" "$DEST/ocr/LICENSE-tesseract-core.txt"
cp "$TMP/tess/package/LICENSE.md" "$DEST/ocr/LICENSE-tesseract.txt"
cp "$TMP/dpol/package/4.0.0_best_int/pol.traineddata.gz" "$TMP/deng/package/4.0.0_best_int/eng.traineddata.gz" "$DEST/ocr/lang/"
echo "pdf.js $PDFJS + pdf-lib $PDFLIB -> $DEST"
