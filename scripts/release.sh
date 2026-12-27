#!/bin/sh
# Veröffentlicht die Version aus package.json als GitHub-Release (Vorabversion). Läuft von Hand auf dem Mac, nicht in der CI:
# Die Übungssongs dürfen nicht ins öffentliche Repo und liegen nur hier. Ein vorhandenes Release wird nie überschrieben.
# Aufruf: sh scripts/release.sh          baut und prüft nur
#         sh scripts/release.sh --hoch   lädt danach hoch (Tag muss schon auf GitHub sein)
# EPL-2.0, Link-Suite.
set -eu
cd "$(dirname "$0")/.."
VER=$(node -p "require('./package.json').version"); TAG="v$VER"; NOTES="docs/releases/$TAG.md"
[ -f "$NOTES" ] || { echo "fehlt: $NOTES"; exit 1; }
[ "$(ls public/songs/*.opus | wc -l)" -eq "$(grep -c '{ id: "song:' src/core/tracks.ts)" ] || { echo "Es fehlen Übungssongs in public/songs/"; exit 1; }
npm run check
rm -rf release
export CSC_IDENTITY_AUTO_DISCOVERY=false
npm run dist:mac
npm run dist:win
cd release
for f in Link-Suite-Academy-macos-arm64.dmg Link-Suite-Academy-macos-intel.dmg Link-Suite-Academy-windows.exe; do [ -f "$f" ] || { echo "fehlt: $f"; exit 1; }; done
shasum -a 256 Link-Suite-Academy-*.dmg Link-Suite-Academy-*.exe > SHA256SUMS; cat SHA256SUMS
[ "${1:-}" = "--hoch" ] || { echo "Gebaut, nichts hochgeladen."; exit 0; }
if gh release view "$TAG" -R skyplayser/Link-Suite-Academy >/dev/null 2>&1; then echo "Release $TAG gibt es schon"; exit 1; fi
gh release create "$TAG" -R skyplayser/Link-Suite-Academy --verify-tag --prerelease --title "Link-Suite Academy $VER – Alpha" --notes-file "../$NOTES" Link-Suite-Academy-*.dmg Link-Suite-Academy-*.exe SHA256SUMS
