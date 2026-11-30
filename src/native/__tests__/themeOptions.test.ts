// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-3 (SPEC-BB-THEME, BB-A). Written first (red) by qa-tdd, 2026-11-30: portableTokens({ name, font }) and
// themesCss({ attribute, header }) take the product's words as options. With none, today's output stays byte for byte
// and holds no product word. Options used here: name: string; font: { description: string; rules: string };
// attribute: string (the html attribute, e.g. 'data-acme-theme'); header: string (the opening comment block, as text).
import fs from 'fs';
import path from 'path';
import { portableTokens, themesCss } from '..';

type Font = { description: string; rules: string };
const tokens = portableTokens as unknown as (o?: { name?: string; font?: Font }) => Record<string, any>;
const css = themesCss as unknown as (o?: { attribute?: string; header?: string }) => string;

const DESIGN = path.join(__dirname, '..', '..', '..', 'docs', 'design');
const FONT: Font = { description: 'Acme Sans (bundled)', rules: 'Regular for reading; semibold for titles.' };
const HEADER = '/* Acme themes.\n   Use: <html data-acme-theme="avocado"> */';

describe('BBT-3 portableTokens options', () => {
  it('BBT-3 with no options the output is byte for byte docs/design/tokens.json, called bare or with {}', () => {
    const file = fs.readFileSync(path.join(DESIGN, 'tokens.json'), 'utf8');
    expect(JSON.stringify(tokens(), null, 2) + '\n').toBe(file);
    expect(JSON.stringify(tokens({}), null, 2) + '\n').toBe(file);
  });
  it('BBT-3 the name goes into the description', () => {
    const d = tokens({ name: 'Acme' }).$description as string;
    expect(d).toContain('Acme');
    expect(d).toMatch(/^Acme design tokens/);
    expect(tokens({ name: 'Zed' }).$description).toContain('Zed');
    expect(tokens({ name: 'Zed' }).$description).not.toContain('Acme');
  });
  it('BBT-3 the font description goes in as given and the default font words go out', () => {
    const t = tokens({ name: 'Acme', font: FONT });
    const f = JSON.stringify(t.font);
    expect(f).toContain(FONT.description);
    expect(f).toContain(FONT.rules);
    expect(f).not.toContain('system-ui');
    expect(f).not.toContain('A product may pass its own font');
  });
  it('BBT-3 options change only the words: type, space, radius, target, colours and themes are the same', () => {
    const a = tokens();
    const b = tokens({ name: 'Acme', font: FONT });
    for (const k of ['type', 'space', 'radius', 'target', 'color', 'roles', 'themes']) expect(b[k]).toEqual(a[k]);
    expect(Object.keys(b.font.weight ? b.font : {})).toEqual(expect.arrayContaining(['weight']));
    expect(b.font.weight).toEqual({ regular: 400, medium: 500, semibold: 600 });
  });
  it('BBT-3 the default output holds no product word, in either direction of the option', () => {
    const BAD = /hearth|grandparent|postcard|\bfamily\b|\bcircles?\b/i;
    expect(JSON.stringify(tokens())).not.toMatch(BAD);
    // the font block's own key is `family` (the shape the app's generated file has), so only that key is let through
    expect(JSON.stringify(tokens({ name: 'Acme', font: FONT })).replace('"family":', '')).not.toMatch(BAD);
  });
});

describe('BBT-3 themesCss options', () => {
  it('BBT-3 with no options the output is byte for byte docs/design/themes.css, called bare or with {}', () => {
    const file = fs.readFileSync(path.join(DESIGN, 'themes.css'), 'utf8');
    expect(css()).toBe(file);
    expect(css({})).toBe(file);
  });
  it('BBT-3 the attribute replaces data-theme in every selector, for all 10 themes', () => {
    const out = css({ attribute: 'data-acme-theme' });
    expect(out).not.toContain('[data-theme="');
    const sels = out.match(/\[data-acme-theme="[a-z-]+"\]/g) ?? [];
    expect(new Set(sels).size).toBe(10);
    expect(out).toContain(':root, [data-acme-theme="paper"] {');
    expect(out).toContain(':root:not([data-mode="light"]), [data-acme-theme="paper"]:not([data-mode="light"]) {');
    expect(out).toContain('[data-acme-theme="red-cabbage"][data-contrast="more"][data-mode="dark"] {');
  });
  it('BBT-3 the header option replaces the opening comment and nothing after it changes but the attribute', () => {
    const base = css();
    const out = css({ attribute: 'data-acme-theme', header: HEADER });
    expect(out.startsWith(HEADER + '\n')).toBe(true);
    const tail = (s: string) => s.slice(s.indexOf('\n\n:root {'));
    expect(tail(out)).toBe(tail(base).split('[data-theme="').join('[data-acme-theme="'));
  });
  it('BBT-3 the header alone keeps the default selectors', () => {
    const out = css({ header: HEADER });
    expect(out.startsWith(HEADER + '\n')).toBe(true);
    expect(out).toContain('[data-theme="avocado"]');
  });
  it('BBT-3 the default output holds no product word, and a custom header is the only place a product word can come from', () => {
    const BAD = /hearth|grandparent|postcard|\bfamily\b|\bcircles?\b/i;
    expect(css()).not.toMatch(BAD);
    expect(css({ attribute: 'data-acme-theme', header: HEADER })).not.toMatch(BAD);
  });
});
