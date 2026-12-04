// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SB-1..SB-4: the Storybook chrome theme (.storybook/manager.ts). Read as text, no Storybook runtime.
import fs from 'fs';
import path from 'path';

const src = fs.readFileSync(path.join(__dirname, '..', '.storybook', 'manager.ts'), 'utf8');

describe('Storybook chrome theme (.storybook/manager.ts)', () => {
  it("SB-1 brandTitle is 'Building Blocks'", () => {
    expect(src).toMatch(/brandTitle:\s*['"]Building Blocks['"]/);
  });

  it('SB-2 accent is emerald #0B7A4B and the page background is white', () => {
    expect(src).toMatch(/colorPrimary:\s*['"]#0B7A4B['"]/i);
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
