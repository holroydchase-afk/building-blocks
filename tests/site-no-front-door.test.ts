// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PR 164, going public: the late-night "front door" experiment and the site feedback notes live in private storage,
// not in this public repo. Written first (red against origin/main) by qa-tdd, 2026-12-15. Never edited to get green.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');

describe('PR164 front door and site feedback are not in the public repo', () => {
  it('(a) site/public/front-door does not exist', () => {
    expect(existsSync(join(ROOT, 'site/public/front-door'))).toBe(false);
  });

  it('(b) site/main.tsx has no front-door link', () => {
    expect(readFileSync(join(ROOT, 'site/main.tsx'), 'utf8')).not.toMatch(/front-door/i);
  });

  it('(c) NOTICE has no three.js line', () => {
    expect(readFileSync(join(ROOT, 'NOTICE'), 'utf8')).not.toMatch(/three\.?js/i);
  });

  it('(d) docs/feedback does not exist', () => {
    expect(existsSync(join(ROOT, 'docs/feedback'))).toBe(false);
  });
});
