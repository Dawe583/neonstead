#!/usr/bin/env bash
set -euo pipefail

ROOT="${XDG_DATA_HOME:-$HOME/.local/share}/neonstead-tools"
BIN="$HOME/.local/bin"
mkdir -p "$ROOT" "$BIN"

fetch() {
  local url="$1" target="$2"
  if [[ ! -s "$target" ]]; then
    echo "Downloading $(basename "$target")"
    curl -fL --retry 3 -o "$target" "$url"
  fi
}

TILED_VERSION="1.12.2"
TILED_DIR="$ROOT/tiled-$TILED_VERSION"
mkdir -p "$TILED_DIR"
fetch "https://github.com/mapeditor/tiled/releases/download/v$TILED_VERSION/Tiled-${TILED_VERSION}_Linux_x86_64.AppImage" "$TILED_DIR/Tiled.AppImage"
chmod +x "$TILED_DIR/Tiled.AppImage"
ln -sf "$TILED_DIR/Tiled.AppImage" "$BIN/neonstead-tiled"

LDtk_VERSION="1.5.3"
LDtk_DIR="$ROOT/ldtk-$LDtk_VERSION"
if ! find "$LDtk_DIR" -maxdepth 2 -type f -name 'LDtk*.AppImage' -perm -u+x | grep -q .; then
  mkdir -p "$LDtk_DIR"
  fetch "https://github.com/deepnight/ldtk/releases/download/v$LDtk_VERSION/ubuntu-distribution.zip" "$LDtk_DIR/ubuntu-distribution.zip"
  unzip -q -o "$LDtk_DIR/ubuntu-distribution.zip" -d "$LDtk_DIR"
fi
LDtk_BIN="$(find "$LDtk_DIR" -maxdepth 3 -type f \( -name LDtk -o -name ldtk -o -name 'LDtk*.AppImage' \) | head -1 || true)"
if [[ -n "$LDtk_BIN" ]]; then
  chmod +x "$LDtk_BIN"
  ln -sf "$LDtk_BIN" "$BIN/neonstead-ldtk"
fi

PIXELORAMA_VERSION="1.2.4"
PIXELORAMA_DIR="$ROOT/pixelorama-$PIXELORAMA_VERSION"
if [[ ! -x "$PIXELORAMA_DIR/Pixelorama" ]]; then
  mkdir -p "$PIXELORAMA_DIR"
  fetch "https://github.com/Orama-Interactive/Pixelorama/releases/download/v$PIXELORAMA_VERSION/Pixelorama-Linux-64bit.tar.gz" "$PIXELORAMA_DIR/pixelorama.tar.gz"
  tar -xzf "$PIXELORAMA_DIR/pixelorama.tar.gz" -C "$PIXELORAMA_DIR"
fi
PIXELORAMA_BIN="$(find "$PIXELORAMA_DIR" -maxdepth 3 -type f -name 'Pixelorama*' -perm -u+x | head -1 || true)"
if [[ -n "$PIXELORAMA_BIN" ]]; then ln -sf "$PIXELORAMA_BIN" "$BIN/neonstead-pixelorama"; fi

cat <<MSG
Installed pinned Linux game-development tools in $ROOT
Commands (ensure ~/.local/bin is on PATH):
  neonstead-tiled       Tiled $TILED_VERSION tilemap editor
  neonstead-ldtk        LDtk $LDtk_VERSION level editor
  neonstead-pixelorama  Pixelorama $PIXELORAMA_VERSION pixel-art editor
MSG
