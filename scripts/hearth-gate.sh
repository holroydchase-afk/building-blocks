#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Chase Holroyd
# QA-R12: Hearth conformance gate. Clone Hearth, install its app, point it at THIS checkout of the library
# (copied into node_modules, as a real install would), then run Hearth's own typecheck and tests.
# Usage: scripts/hearth-gate.sh [--dry-run] [--hearth <git-url-or-path>] [--ref <ref>] [--work <dir>]
# --dry-run prints the numbered plan and changes nothing (no network, no install, no directories).
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"
hearth="https://github.com/holroydchase-afk/hearth.git"
ref="main"
work=""
dry=0

while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) dry=1; shift ;;
    --hearth) hearth="${2:?--hearth needs a value}"; shift 2 ;;
    --ref) ref="${2:?--ref needs a value}"; shift 2 ;;
    --work) work="${2:?--work needs a value}"; shift 2 ;;
    -h|--help) sed -n '5,6p' "$0"; exit 0 ;;
    *) echo "hearth-gate: unknown option: $1" >&2; exit 2 ;;
  esac
done

local_path=0
if [ -d "$hearth" ]; then
  local_path=1
  if [ ! -f "$hearth/app/package.json" ]; then
    echo "hearth-gate: $hearth has no app/package.json, so it is not a Hearth checkout." >&2
    exit 1
  fi
  hearth="$(cd "$hearth" && pwd)"
fi

if [ -z "$work" ]; then
  if [ "$dry" = 1 ]; then work="<a new temp dir>"; else work="$(mktemp -d)"; fi
fi
checkout="$work/hearth"

if [ "$dry" = 1 ]; then
  echo "hearth-gate plan (dry run, nothing changed):"
  echo "  1. git clone $hearth (ref $ref) into $checkout"
  echo "  2. cd $checkout/app && npm ci --ignore-scripts"
  echo "  3. cd $checkout/app && npm install --install-links --no-save \"file:$repo\""
  echo "  4. cd $checkout/app && npm run typecheck"
  echo "  5. cd $checkout/app && npm test"
  exit 0
fi

mkdir -p "$work"
echo "1. clone $hearth ($ref) into $checkout"
rm -rf "$checkout"
git clone --quiet "$hearth" "$checkout"
git -C "$checkout" checkout --quiet "$ref"
if [ ! -f "$checkout/app/package.json" ]; then
  echo "hearth-gate: the clone has no app/package.json." >&2
  exit 1
fi
cd "$checkout/app"
for s in typecheck test; do
  if ! node -e "process.exit(((require('./package.json').scripts)||{})['$s']?0:1)"; then
    echo "hearth-gate: Hearth's app/package.json has no '$s' script, so the gate cannot run it." >&2
    exit 1
  fi
done
echo "2. npm ci --ignore-scripts"
npm ci --ignore-scripts
echo "3. npm install --install-links --no-save file:$repo"
npm install --install-links --no-save "file:$repo"
echo "4. npm run typecheck"
npm run typecheck
echo "5. npm test"
npm test
echo "OK: Hearth typechecks and passes its tests against this checkout of the library"
