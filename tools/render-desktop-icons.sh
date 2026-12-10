#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
source_png="$root/public/icons/icon-512.png"
out="$root/build"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir -p "$out" "$work/icon.iconset" "$work/ico"
cp "$source_png" "$out/icon.png"

for spec in '16 16x16' '32 16x16@2x' '32 32x32' '64 32x32@2x' '128 128x128' '256 128x128@2x' '256 256x256' '512 256x256@2x' '512 512x512' '1024 512x512@2x'; do
  set -- $spec
  sips -z "$1" "$1" "$source_png" --out "$work/icon.iconset/icon_$2.png" >/dev/null
done
iconutil -c icns "$work/icon.iconset" -o "$out/icon.icns"

for size in 16 24 32 48 64 128 256; do
  sips -z "$size" "$size" "$source_png" --out "$work/ico/$size.png" >/dev/null
done
python3 - "$work/ico" "$out/icon.ico" <<'PY'
from pathlib import Path
import struct
import sys

sizes = [16, 24, 32, 48, 64, 128, 256]
images = [(size, (Path(sys.argv[1]) / f'{size}.png').read_bytes()) for size in sizes]
output = bytearray(struct.pack('<HHH', 0, 1, len(images)))
offset = 6 + 16 * len(images)
entries = []
for size, data in images:
    entries.append(struct.pack('<BBBBHHII', 0 if size == 256 else size, 0 if size == 256 else size, 0, 0, 1, 32, len(data), offset))
    offset += len(data)
output.extend(b''.join(entries))
for _, data in images:
    output.extend(data)
Path(sys.argv[2]).write_bytes(output)
PY

printf 'Rendered desktop icons in %s\n' "$out"
