#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="$ROOT/node_modules/pixelfx/skills/pixelfx"
TARGET="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}/pixelfx"

if [[ ! -f "$SOURCE/SKILL.md" ]]; then
  echo "pixelfx is not installed; run npm ci first" >&2
  exit 1
fi

mkdir -p "$TARGET"
cp "$SOURCE/SKILL.md" "$TARGET/SKILL.md"
cp "$ROOT/node_modules/pixelfx/LICENSE" "$TARGET/LICENSE" 2>/dev/null || true
echo "Installed the pixelfx agent skill at $TARGET"
