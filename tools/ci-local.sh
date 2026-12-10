#!/usr/bin/env bash
set -euo pipefail

printf 'Checking generated files are ignored and untracked...\n'
tracked=$(git ls-files -- ':(glob)**/node_modules/**' ':(glob)**/dist/**')
if [[ -n "$tracked" ]]; then
  printf 'Generated files must not be tracked:\n%s\n' "$tracked" >&2
  exit 1
fi
git check-ignore -q node_modules/ || { echo 'node_modules/ must be ignored' >&2; exit 1; }
git check-ignore -q dist/ || { echo 'dist/ must be ignored' >&2; exit 1; }

printf 'Installing dependencies exactly as CI does...\n'
npm ci --ignore-scripts

printf 'Running tests...\n'
npm test

printf 'Auditing production dependencies...\n'
npm run audit:prod

printf 'Building production web assets...\n'
npm run build

printf 'Running renderer performance smoke budget...\n'
npm run perf:smoke

if [[ "${1:-}" == '--desktop' ]]; then
  printf 'Packaging the desktop app locally...\n'
  npm run desktop:package -- --publish never
fi
