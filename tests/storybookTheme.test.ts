// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SB-1..SB-4: the Storybook chrome theme (.storybook/manager.ts). Read as text, no Storybook runtime.
// SB-2 updated for SITE-15 (docs/product/SPEC-SITE-REUSABLES.md lists the emerald pin as stale in PR 4):
// the catalog published at /building-blocks/storybook/ follows the site's black and white, greys only.
import fs from 'fs';
import path from 'path';

const src = fs.readFileSync(path.join(__dirname, '..', '.storybook', 'manager.ts'), 'utf8');

describe('Storybook chrome theme (.storybook/manager.ts)', () => {
  it("SB-1 brandTitle is 'Building Blocks'", () => {
    expect(src).toMatch(/brandTitle:\s*['"]Building Blocks['"]/);
  });

  it('SB-2 SITE-15 chrome is black and white: every colour a grey (R, G, B within 6), no emerald, white page', () => {
    const code = src.replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/#0B7A4B/i);
    const hexes = code.match(/#[0-9a-f]{6}\b/gi) ?? [];
    expect(hexes.length).toBeGreaterThan(0);
    const notGrey = hexes.filter((h) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      return Math.max(r, g, b) - Math.min(r, g, b) > 6;
    });
    expect(notGrey).toEqual([]);
    expect(code).not.toMatch(/#[0-9a-f]{3}\b['"]/i); // short hex would dodge the grey check
    expect(code).not.toMatch(/rgba?\(|hsla?\(/i);
    expect(src).toMatch(/appBg:\s*['"]#FFFFFF['"]/i);
  });

  it('SB-3 no network: no http(s) URLs and no CDN font links', () => {
    const code = src.replace(/^\s*\/\/.*$/gm, ''); // the header comment may say "CDN"; only code counts
    expect(code).not.toMatch(/https?:\/\//i);
    expect(code).not.toMatch(/fonts\.googleapis|fonts\.gstatic|cdn|@import|url\(/i);
  });

  it('SB-4 starts with the SPDX and copyright header lines', () => {
    const lines = src.split('\n');
    expect(lines[0]).toBe('// SPDX-License-Identifier: MIT');
    expect(lines[1]).toBe('// Copyright (C) 2026 Chase Holroyd');
  });
});
