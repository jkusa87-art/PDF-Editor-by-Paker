#!/usr/bin/env bash
# Buduje paczki Linuxa: tar.gz, .deb i AppImage.  Użycie: build-linux.sh 0.9.0
set -euo pipefail
V="${1:?numer wersji}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/dist-linux"
APP="io.github.jkusa87art.PakerEditor"
rm -rf "$OUT" && mkdir -p "$OUT"

dotnet publish "$ROOT/PakerEditor/PakerEditor.csproj" -c Release -r linux-x64 --self-contained true \
  -p:Version="$V" -p:UpdateRepo="${GITHUB_REPOSITORY:-jkusa87-art/PDF-Editor-by-Paker}" -o "$OUT/app"
rm -f "$OUT/app"/*.pdb "$OUT/app"/*.ico
cp "$ROOT/LICENSE.txt" "$ROOT/NOTICE.md" "$ROOT/THIRD-PARTY-NOTICES.txt" "$OUT/app/"

# ── tar.gz ──
mkdir -p "$OUT/tar/PDFEditor-$V"
cp -r "$OUT/app/." "$OUT/tar/PDFEditor-$V/"
tar -C "$OUT/tar" -czf "$OUT/PDFEditor-$V-linux-x64.tar.gz" "PDFEditor-$V"

# ── .deb ──
D="$OUT/deb"
mkdir -p "$D/DEBIAN" "$D/opt/pdf-editor-by-paker" "$D/usr/bin" "$D/usr/share/applications" "$D/usr/share/icons/hicolor/256x256/apps" "$D/usr/share/icons/hicolor/scalable/apps"
cp -r "$OUT/app/." "$D/opt/pdf-editor-by-paker/"
ln -s /opt/pdf-editor-by-paker/PakerEditor "$D/usr/bin/pakereditor"
cp "$ROOT/packaging/linux/$APP.desktop" "$D/usr/share/applications/"
cp "$ROOT/PakerEditor/pakereditor.png" "$D/usr/share/icons/hicolor/256x256/apps/$APP.png"
cp "$ROOT/art/pakereditor.svg" "$D/usr/share/icons/hicolor/scalable/apps/$APP.svg"
SIZE=$(du -sk "$D" | cut -f1)
cat > "$D/DEBIAN/control" <<CTRL
Package: pdf-editor-by-paker
Version: $V
Section: graphics
Priority: optional
Architecture: amd64
Depends: libwebkit2gtk-4.1-0, libgtk-3-0, libnotify4
Installed-Size: $SIZE
Maintainer: Jacek Kusa <j.kusa87@gmail.com>
Homepage: https://github.com/jkusa87-art/PDF-Editor-by-Paker
Description: PDF Editor by Paker - free PDF page editor without ads
 Rotates, deletes and reorders pages, merges and splits PDF files,
 converts pictures to PDF and back, adds page numbers, watermarks and
 passwords and reduces file size. No ads, no account, no tracking.
CTRL
cat > "$D/DEBIAN/postinst" <<'POST'
#!/bin/sh
update-desktop-database -q /usr/share/applications 2>/dev/null || true
gtk-update-icon-cache -q /usr/share/icons/hicolor 2>/dev/null || true
POST
chmod 755 "$D/DEBIAN/postinst"
dpkg-deb --root-owner-group --build "$D" "$OUT/pdf-editor-by-paker_${V}_amd64.deb"

# ── AppImage ──  (SKIP_APPIMAGE=1 pomija ten krok)
if [ "${SKIP_APPIMAGE:-0}" != "1" ]; then
A="$OUT/AppDir"
mkdir -p "$A/usr/bin" "$A/usr/share/applications" "$A/usr/share/icons/hicolor/256x256/apps"
cp -r "$OUT/app/." "$A/usr/bin/"
cp "$ROOT/packaging/linux/$APP.desktop" "$A/$APP.desktop"
cp "$ROOT/packaging/linux/$APP.desktop" "$A/usr/share/applications/"
sed -i 's|^Exec=pakereditor|Exec=PakerEditor|' "$A/$APP.desktop" "$A/usr/share/applications/$APP.desktop"
cp "$ROOT/PakerEditor/pakereditor.png" "$A/$APP.png"
cp "$ROOT/PakerEditor/pakereditor.png" "$A/usr/share/icons/hicolor/256x256/apps/$APP.png"
cat > "$A/AppRun" <<'RUN'
#!/bin/sh
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/usr/bin/PakerEditor" "$@"
RUN
chmod +x "$A/AppRun"
TOOL="${APPIMAGETOOL:-$OUT/appimagetool}"
if [ ! -x "$TOOL" ]; then
  curl -fsSL -o "$TOOL" https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-x86_64.AppImage
  chmod +x "$TOOL"
fi
ARCH=x86_64 "$TOOL" --appimage-extract-and-run "$A" "$OUT/PDFEditor-$V-x86_64.AppImage"
fi

ls -la "$OUT"
