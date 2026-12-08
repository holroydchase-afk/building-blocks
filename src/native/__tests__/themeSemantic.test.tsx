// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TS-1..TS-5: theme.semantic (follow-up of docs/product/SPEC-SEMANTIC-TOKENS.md). Written first (red) by qa-tdd, 2026-12-03.
// Contract: buildTheme(opts).semantic === semanticFor(os, dark, theme, theme.highContrast); useTheme() exposes it; fallback is Paper light.
import fs from 'fs';
import path from 'path';
import React, { useEffect } from 'react';
import { render } from '@testing-library/react-native';
import { buildTheme, useTheme, type Theme } from '../theme';
import { ThemeProvider } from '../ThemeProvider';
import { THEME_NAMES, type OS } from '../tokens';
import { ROLE_NAMES, semanticFor } from '../semantic';

// `semantic` is not on Theme yet: read it through a loose type so the test compiles and fails at runtime.
type Sem = Record<string, string>;
const sem = (t: Theme): Sem | undefined => (t as unknown as { semantic?: Sem }).semantic;
const OSES: OS[] = ['ios', 'android', 'web'];

describe('TS-1 buildTheme().semantic equals semanticFor for the resolved settings', () => {
  for (const theme of THEME_NAMES) {
    it(`TS-1 ${theme}: every dark x highContrast x os`, () => {
      const bad: string[] = [];
      for (const dark of [false, true]) for (const highContrast of [false, true]) for (const os of OSES) {
        const t = buildTheme({ theme, dark, highContrast, os });
        const want = semanticFor(t.os, t.dark, t.theme, t.highContrast);
        if (JSON.stringify(sem(t)) !== JSON.stringify(want)) bad.push(`${os} dark=${dark} hc=${highContrast}`);
      }
      expect(bad).toEqual([]);
    });
  }
});

function Probe({ onTheme }: { onTheme: (t: Theme) => void }) {
  const t = useTheme();
  useEffect(() => { onTheme(t); });
  return null;
}
function seen(props: React.ComponentProps<typeof ThemeProvider>): Theme {
  let got: Theme | undefined;
  render(<ThemeProvider followSystem={false} {...props}><Probe onTheme={(t) => { got = t; }} /></ThemeProvider>);
  return got!;
}

describe('TS-2 useTheme() inside ThemeProvider', () => {
  it('TS-2 exposes all 43 roles as strings', () => {
    const s = sem(seen({ os: 'web' }));
    expect(ROLE_NAMES).toHaveLength(43);
    expect(s).toBeDefined();
    expect(Object.keys(s ?? {}).sort()).toEqual([...ROLE_NAMES].sort());
  });
  it('TS-2 values change with dark', () => {
    expect(sem(seen({ os: 'web', dark: true }))).not.toEqual(sem(seen({ os: 'web', dark: false })));
    expect(sem(seen({ os: 'web', dark: true }))).toEqual(semanticFor('web', true, 'paper', false));
  });
  it('TS-2 values change with theme', () => {
    expect(sem(seen({ os: 'web', theme: 'fig' }))).not.toEqual(sem(seen({ os: 'web', theme: 'paper' })));
    expect(sem(seen({ os: 'web', theme: 'fig' }))).toEqual(semanticFor('web', false, 'fig', false));
  });
});

describe('TS-3 outside any provider', () => {
  it('TS-3 semantic is the Paper light set', () => {
    let t!: Theme;
    render(<Probe onTheme={(x) => { t = x; }} />);
    expect(sem(t)).toEqual(semanticFor(t.os, false, 'paper', false));
  });
});

describe('TS-4 semantic is plain strings and not shared mutable state', () => {
  it('TS-4 an object of strings only', () => {
    const s = sem(buildTheme({ os: 'web' }));
    expect(s).toBeDefined();
    expect(Object.values(s ?? {}).every((v) => typeof v === 'string')).toBe(true);
  });
  it('TS-4 mutating one result does not change another or the generator', () => {
    const a = buildTheme({ os: 'web' });
    const b = buildTheme({ os: 'web' });
    const sa = sem(a);
    const sb = sem(b);
    expect(sa).toBeDefined();
    const before = JSON.stringify(sb);
    try { (sa as Sem)[ROLE_NAMES[0]!] = 'MUTATED'; } catch { /* frozen: also fine */ }
    expect(JSON.stringify(sem(b))).toBe(before);
    expect(JSON.stringify(sem(buildTheme({ os: 'web' })))).toBe(JSON.stringify(semanticFor('web', false, 'paper', false)));
    expect(sa).not.toBe(sb);
  });
});

describe('TS-5 docs', () => {
  it("TS-5 docs/design/SEMANTIC-TOKENS.md mentions 'theme.semantic'", () => {
    const p = path.join(__dirname, '..', '..', '..', 'docs', 'design', 'SEMANTIC-TOKENS.md');
    expect(fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '').toContain('theme.semantic');
  });
});
