#!/usr/bin/env bash
#
# Vendor the dmg-builder bundle into a local cache so `electron-builder --mac`
# can build the DMG offline.
#
# Why this exists: `.npmrc` sets `electron_mirror` (to speed up the Electron
# binary download via npmmirror). electron-builder routes its dmg-builder bundle
# download through `@electron/get`, which also honors `electron_mirror` and ends
# up requesting the bundle from the Electron-only mirror path -> 404, failing the
# whole DMG step. dmg-builder supports `CUSTOM_DMGBUILD_PATH` to skip that
# download entirely; this script prepares the path it points at.
#
# Pinned to dmg-builder@1.2.0 (electron-builder 26.x). If electron-builder is
# upgraded, refresh VERSION + the SHA-256 checksums from
# dmg-builder/out/dmgUtil.js.
set -euo pipefail

VERSION="75c8a6c"
case "$(uname -m)" in
  arm64)  ARCH="arm64";  SHA="a785f2a385c8c31996a089ef8e26361904b40c772d5ea65a36001212f1fc25e0" ;;
  x86_64) ARCH="x86_64"; SHA="87b3bb72148b11451ee90ede79cc8d59305c9173b68b0f2b50a3bea51fc4a4e2" ;;
  *) echo "prepare-dmgbuild: unsupported arch $(uname -m)" >&2; exit 1 ;;
esac

FILE="dmgbuild-bundle-${ARCH}-${VERSION}.tar.gz"
DEST="build/.dmgbuild"
MARKER="${DEST}/dmgbuild"

if [ -x "$MARKER" ]; then
  echo "prepare-dmgbuild: bundle already present at $MARKER"
  exit 0
fi

mkdir -p "$DEST"
TARBALL="${DEST}/${FILE}"

# npmmirror first (directly reachable in CN, no proxy needed); GitHub as fallback.
URLS=(
  "https://registry.npmmirror.com/-/binary/electron-builder-binaries/dmg-builder@1.2.0/${FILE}"
  "https://github.com/electron-userland/electron-builder-binaries/releases/download/dmg-builder@1.2.0/${FILE}"
)

ok=0
for url in "${URLS[@]}"; do
  echo "prepare-dmgbuild: downloading $url"
  if curl -fSL --retry 2 --max-time 180 "$url" -o "$TARBALL"; then
    got="$(shasum -a 256 "$TARBALL" | awk '{print $1}')"
    if [ "$got" = "$SHA" ]; then ok=1; break; fi
    echo "prepare-dmgbuild: checksum mismatch (got $got), trying next source" >&2
  fi
done

if [ "$ok" != "1" ]; then
  echo "prepare-dmgbuild: failed to obtain a valid dmgbuild bundle" >&2
  exit 1
fi

tar -xzf "$TARBALL" -C "$DEST"
rm -f "$TARBALL"
echo "prepare-dmgbuild: ready at $MARKER"
