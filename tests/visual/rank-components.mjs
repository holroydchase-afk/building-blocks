// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Prints how often src renders each Native component that has a Light and a Dark story (tests and the component's own
// story left out), most-used first, and marks the ones with baselines. The list in tests/visual/components.mjs is this
// script's top 20 on Dec 20; it is not re-derived automatically, because changing it means new baselines.
//   node tests/visual/rank-components.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rankComponents } from './visual-lib.mjs';
import { VISUAL_COMPONENTS } from './components.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const listed = new Set(VISUAL_COMPONENTS);
rankComponents(ROOT).forEach((r, i) => console.log(`${String(i + 1).padStart(3)}  ${String(r.uses).padStart(4)}  ${r.name}${listed.has(r.name) ? '  (baseline)' : ''}`));
