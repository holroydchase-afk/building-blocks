// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one deliberate way to (re)make visual baselines: runs tests/visual/visual.browser.test.mjs with VISUAL_UPDATE=1,
// so every listed component's light and dark shot is written to tests/visual/baselines/ (and to --out DIR/baselines
// for a CI artifact). Needs Playwright with Chromium and a Storybook build; without them it fails and says why.
// Run it on the Mac runner only (same machine every time): abundance-town's mac-bb-browser dispatch with
// update_baselines=true does this. See docs/eng/VISUAL-BASELINES.md.
//   node tests/visual/update-baselines.mjs [--out DIR] [--only Button,Card] [--storybook DIR]
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const env = { ...process.env, VISUAL_UPDATE: '1', VISUAL_REQUIRE_BROWSER: '1' };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const v = argv[i + 1];
  if (argv[i] === '--out' && v) { env.VISUAL_OUT = path.resolve(v); i++; }
  else if (argv[i] === '--only' && v) { env.VISUAL_ONLY = v; i++; }
  else if (argv[i] === '--storybook' && v) { env.VISUAL_STORYBOOK = path.resolve(v); i++; }
  else { console.error(`usage: update-baselines.mjs [--out DIR] [--only A,B] [--storybook DIR]\nunknown argument: ${argv[i]}`); process.exit(2); }
}
const r = spawnSync(process.execPath, ['--test', path.join(HERE, 'visual.browser.test.mjs')], { env, stdio: 'inherit' });
if (r.status !== 0) console.error('update-baselines: cannot run or a shot failed; no baselines were changed by a failed shot (see above)');
process.exit(r.status ?? 1);
