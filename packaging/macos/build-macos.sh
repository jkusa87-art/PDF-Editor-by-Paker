#!/usr/bin/env bash
# Buduje „PDF Editor by Paker” dla macOS: PDFEditor-<wersja>-macOS-<arch>.dmg  (arch: arm64 = Apple Silicon, x64 = Intel)
# Użycie: bash packaging/macos/build-macos.sh 0.9.0 arm64
set -euo pipefail
VERSION="${1:?wersja}"; ARCH="${2:-arm64}"
RID="osx-$ARCH"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
OUT=dist-macos; APP="$OUT/PDF Editor by Paker.app"
rm -rf "$OUT/$ARCH" "$APP"; mkdir -p "$OUT/$ARCH"

dotnet publish PakerEditor/PakerEditor.csproj -c Release -r "$RID" -o "$OUT/$ARCH/pub" \
  -p:Version="$VERSION" -p:UpdateRepo="${GITHUB_REPOSITORY:-jkusa87-art/PDF-Editor-by-Paker}"

mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp -R "$OUT/$ARCH/pub/." "$APP/Contents/MacOS/"
find "$APP/Contents/MacOS" -name '*.pdb' -delete
chmod +x "$APP/Contents/MacOS/PakerEditor"

# ikona .icns z art/pakereditor-512.png
SET="$OUT/$ARCH/icon.iconset"; mkdir -p "$SET"
SRC=art/pakereditor-512.png
for s in 16 32 64 128 256 512; do
  sips -z $s $s "$SRC" --out "$SET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) "$SRC" --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o "$APP/Contents/Resources/PakerEditor.icns"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>PDF Editor by Paker</string>
  <key>CFBundleDisplayName</key><string>PDF Editor by Paker</string>
  <key>CFBundleIdentifier</key><string>io.github.jkusa87art.PakerEditor</string>
  <key>CFBundleExecutable</key><string>PakerEditor</string>
  <key>CFBundleIconFile</key><string>PakerEditor</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>LSApplicationCategoryType</key><string>public.app-category.productivity</string>
  <key>CFBundleDocumentTypes</key><array>
    <dict><key>CFBundleTypeName</key><string>PDF</string><key>CFBundleTypeRole</key><string>Editor</string>
      <key>LSItemContentTypes</key><array><string>com.adobe.pdf</string></array></dict>
  </array>
</dict></plist>
PLIST

# podpis „ad hoc” (bez konta Apple Developer) – wymagany, żeby program uruchomił się na Apple Silicon
codesign --force --deep -s - "$APP"

# obraz dysku .dmg z linkiem do Programów
STAGE="$OUT/$ARCH/dmg"; rm -rf "$STAGE"; mkdir -p "$STAGE"
cp -R "$APP" "$STAGE/"; ln -s /Applications "$STAGE/Applications"
cp LICENSE.txt "$STAGE/"
DMG="$OUT/PDFEditor-$VERSION-macOS-$([ "$ARCH" = arm64 ] && echo AppleSilicon || echo Intel).dmg"
hdiutil create -volname "PDF Editor by Paker" -srcfolder "$STAGE" -ov -format UDZO "$DMG"
rm -rf "$APP"
echo "Gotowe: $DMG"
