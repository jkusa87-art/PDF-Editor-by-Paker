#!/usr/bin/env bash
# Pobiera biblioteki interfejsu do web/lib (uruchamiane przy budowaniu, np. w GitHub Actions):
#   - pdf.js (pdfjs-dist, Mozilla, Apache 2.0) – podgląd i miniatury stron,
#   - pdf-lib (@cantoo/pdf-lib, MIT) – zmiany w pliku PDF: strony, numeracja, znak wodny, hasło.
set -euo pipefail
PDFJS="${PDFJS_VERSION:-5.7.284}"
PDFLIB="${PDFLIB_VERSION:-2.11.1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/web/lib"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$TMP"
npm pack --silent "pdfjs-dist@$PDFJS" "@cantoo/pdf-lib@$PDFLIB" >/dev/null
mkdir pdfjs pdflib
tar -xzf pdfjs-dist-*.tgz -C pdfjs
tar -xzf cantoo-pdf-lib-*.tgz -C pdflib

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
echo "pdf.js $PDFJS + pdf-lib $PDFLIB -> $DEST"
