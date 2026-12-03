// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SEM-5 (the docs role table) and SEM-19 (claims wording) from docs/product/SPEC-SEMANTIC-TOKENS.md. Written first (red) by qa-tdd, 2026-12-03.
// SEM-18 (reviewer reads SEMANTIC-TOKENS.md and FIGMA.md) is manual: see docs/runs/2026-12-03-qa-tdd-semantic-red.md.
import fs from 'fs';
import path from 'path';
import { semanticFor } from '..';
import { ROLES, type RoleName } from './semanticFixture';

const ROOT = path.join(__dirname, '..', '..', '..');
const read = (p: string) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');

describe('SEM-5 the role table in SEMANTIC-TOKENS.md equals the generated table', () => {
  const doc = read(path.join(ROOT, 'docs', 'design', 'SEMANTIC-TOKENS.md'));
  const rows = doc.split('\n').filter((l) => l.trim().startsWith('|'));

  it('SEM-5 docs/design/SEMANTIC-TOKENS.md exists with a table', () => {
    expect(doc.length).toBeGreaterThan(0);
    expect(rows.length).toBeGreaterThan(43);
  });

  it('SEM-5 each of the 43 roles has exactly one row, naming it in backticks with its Paper light and Paper dark value (ASSUMED columns)', () => {
    const light = semanticFor('web', false, 'paper', false) as Record<RoleName, string>;
    const dark = semanticFor('web', true, 'paper', false) as Record<RoleName, string>;
    const bad: string[] = [];
    for (const r of ROLES) {
      const mine = rows.filter((l) => l.trim().startsWith(`| \`${r}\``));
      if (mine.length !== 1) { bad.push(`${r}: ${mine.length} rows`); continue; }
      const row = mine[0]!.toLowerCase();
      if (!row.includes(light[r].toLowerCase())) bad.push(`${r}: paper light ${light[r]} missing`);
      if (!row.includes(dark[r].toLowerCase())) bad.push(`${r}: paper dark ${dark[r]} missing`);
    }
    expect(bad).toEqual([]);
  });

  it('SEM-5 the doc says overlay is the dimmer and is not the popover surface', () => {
    expect(doc).toMatch(/overlay[^\n]*(dimmer|scrim)/i);
  });
});

describe('SEM-19 claims wording in README and the public design docs', () => {
  // Scope: README.md and docs/design/*.md. The spec and run logs under docs/product and docs/runs quote the phrases while forbidding one.
  const files = ['README.md', ...fs.readdirSync(path.join(ROOT, 'docs', 'design')).filter((f) => f.endsWith('.md')).map((f) => `docs/design/${f}`)];
  const text = files.map((f) => read(path.join(ROOT, f))).join('\n');
  const count = (re: RegExp) => (text.match(re) ?? []).length;

  it('SEM-19 "Figma variables payload generated" appears exactly 1 time', () => {
    expect(count(/Figma variables payload generated/g)).toBe(1);
  });

  it('SEM-19 "works in Figma" appears 0 times (any case)', () => {
    expect(count(/works in Figma/gi)).toBe(0);
  });

  it('SEM-19 FIGMA.md exists and says it was not imported into a real Figma file', () => {
    expect(read(path.join(ROOT, 'docs', 'design', 'FIGMA.md'))).toMatch(/not imported into a real Figma file/i);
  });
});
