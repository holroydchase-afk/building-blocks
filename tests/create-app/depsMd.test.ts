// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MV-6: a generated app ships DEPS.md with one `name | reason` line per dependency (the MVP-o-matic privacy-deps gate
// reads it), and the template can't grow a dependency without a reason.
import { gen } from './helpers';

const files = gen();
const pkg = JSON.parse(files['package.json'] as string) as Record<string, Record<string, string> | undefined>;
// The privacy-deps gate counts all four groups, so the test does too.
const names = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'].flatMap((k) => Object.keys(pkg[k] ?? {}));

const reasons = new Map<string, string>();
for (const raw of (files['DEPS.md'] ?? '').split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  const i = line.indexOf('|');
  if (i < 0) continue;
  reasons.set(line.slice(0, i).replace(/[`\s]/g, '').toLowerCase(), line.slice(i + 1).trim());
}

describe('MV-6 generated DEPS.md', () => {
  it('MV-6 the app ships a DEPS.md', () => {
    expect(files['DEPS.md']).toBeDefined();
  });
  it.each(names)('MV-6 %s has a reason line of real words', (n) => {
    const r = reasons.get(n.toLowerCase()) ?? '';
    expect(r.replace(/[^\p{L}\p{N}]/gu, '').length).toBeGreaterThanOrEqual(10);
  });
  it('MV-6 no line names a dependency the app does not have', () => {
    expect([...reasons.keys()].filter((k) => !names.map((n) => n.toLowerCase()).includes(k))).toEqual([]);
  });
});
