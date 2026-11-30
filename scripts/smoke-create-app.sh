#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Chase Holroyd
# CA-17a: generate an app from this repo, install it for real (library copied into node_modules, as a github: install would),
# run its typecheck, lint, format and tests, export it for the web, load the export in headless Chrome and check the first screen renders.
# Usage: scripts/smoke-create-app.sh [work-dir]   (CHROME=/path/to/chrome to pick a browser)
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"
work="${1:-$(mktemp -d)}"
chrome="${CHROME:-$(command -v google-chrome || command -v chromium || echo /opt/pw-browsers/chromium)}"
app="$work/smoke-app"
rm -rf "$app"

node "$repo/create-app/bin/create-app.mjs" "Smoke App" --out-dir "$app" --lib-dependency "file:$repo"
cd "$app"
npm install --install-links --no-audit --no-fund
npm run typecheck
STUDIO_LINT_STRICT=1 npm run lint
npm run format
npm test
# The starter targets phones, and the library lists the web pair as optional peers, so add them for this smoke test only (not saved to package.json).
npm install --no-save --install-links --no-audit --no-fund react-dom@19.3.0 react-native-web@~0.21.0
CI=1 npx expo export --platform web

port=8765
(cd dist && python3 -m http.server "$port" >/dev/null 2>&1) &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT
sleep 1
dom="$("$chrome" --headless --no-sandbox --disable-gpu --virtual-time-budget=10000 --dump-dom "http://localhost:$port/" 2>/dev/null)"
echo "$dom" | grep -q "Smoke App" || { echo "FAIL: first screen did not render 'Smoke App'"; echo "$dom" | head -c 2000; exit 1; }
echo "$dom" | grep -q "Turn Easy view on" || { echo "FAIL: Easy view button missing"; exit 1; }
echo "OK: generated app installs, passes its checks, exports for web and renders its first screen"
