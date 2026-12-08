// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// EV-1..EV-7 Easy view as a separate opt-in layer (docs/product/SPEC-EASY-VIEW-LAYER.md, W2). Written first (red) by qa-tdd, 2026-12-02.
//
// ===== CONTRACT for the engineer =====
// src/native/preset.ts: ThemePreset = { name: string; type: 'standard' | 'easy'; minTarget: number; roomy: boolean }; STANDARD_PRESET.
// ThemeOptions.preset?: ThemePreset. useTheme() exposes preset, minTarget, type, roomy and the deprecated easyView boolean.
// src/easy-view/index.ts exports EASY_VIEW_PRESET ({ name: 'easy-view', type: 'easy', minTarget: 48, roomy: true }); package.json exports "./easy-view".
// Badge tone danger and the AppTabBar badge: borderWidth 2, borderColor = page colour (c.bg). Other tones: no ring.
// Modules the engineer has not made yet are required inside each test, so every test fails on its own, for its own reason.
import { render, renderHook, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { AppTabBar, Badge, paletteFor, ThemeProvider, TYPE, useTheme } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type Pal = (os: string, dark: boolean, theme?: string, high?: boolean) => Record<string, string>;
const pal = paletteFor as unknown as Pal;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
// The theme as a loose record, so tests can read fields the types don't have yet.
const themeWith = (props: Record<string, unknown>) => {
  const wrapper = ({ children }: { children?: React.ReactNode }) => <P {...props}>{children}</P>;
  return renderHook(() => useTheme() as unknown as Record<string, unknown>, { wrapper }).result.current;
};
const easyPreset = () => (require('../../easy-view') as { EASY_VIEW_PRESET: Record<string, unknown> }).EASY_VIEW_PRESET;
const sizes = (set: Record<string, { fontSize?: number }>) => Object.values(set).map((s) => s.fontSize ?? 0);

describe('EV-1 the default theme is the standard preset', () => {
  it('EV-1 preset.name standard, minTarget 44, roomy false, type is TYPE.standard', () => {
    const t = themeWith({});
    expect((t.preset as { name?: string } | undefined)?.name).toBe('standard');
    expect(t.minTarget).toBe(44);
    expect(t.roomy).toBe(false);
    expect(t.type).toBe(TYPE.standard);
  });
});

describe('EV-2 preset: EASY_VIEW_PRESET', () => {
  it('EV-2 minTarget 48, roomy, TYPE.easy, no style under 17', () => {
    const t = themeWith({ preset: easyPreset() });
    expect(t.minTarget).toBe(48);
    expect(t.roomy).toBe(true);
    expect(t.type).toBe(TYPE.easy);
    expect(Math.min(...sizes(t.type as never))).toBeGreaterThanOrEqual(17);
    expect((t.preset as { name: string }).name).toBe('easy-view');
  });
});

describe('EV-3 the deprecated easyView: true shim equals the preset', () => {
  it('EV-3 same minTarget, type and roomy; theme.easyView stays true', () => {
    const shim = themeWith({ easyView: true });
    const viaPreset = themeWith({ preset: easyPreset() });
    expect(shim.minTarget).toBe(viaPreset.minTarget);
    expect(shim.type).toBe(viaPreset.type);
    expect(shim.roomy).toBe(true);
    expect(shim.roomy).toBe(viaPreset.roomy);
    expect(shim.easyView).toBe(true);
    expect((shim.preset as { name?: string } | undefined)?.name).toBe('easy-view');
  });
  it('EV-3 theme.easyView is false by default and under the standard preset', () => {
    expect(themeWith({}).easyView).toBe(false);
    expect(themeWith({ preset: { name: 'standard', type: 'standard', minTarget: 44, roomy: false } }).easyView).toBe(false);
  });
});

describe('EV-4 an explicit preset wins over easyView', () => {
  it('EV-4 easyView: true with the standard preset is standard', () => {
    const t = themeWith({ easyView: true, preset: { name: 'standard', type: 'standard', minTarget: 44, roomy: false } });
    expect(t.minTarget).toBe(44);
    expect(t.roomy).toBe(false);
    expect(t.type).toBe(TYPE.standard);
    expect(t.easyView).toBe(false);
  });
  it('EV-4 easyView: false with the Easy view preset is easy', () => {
    const t = themeWith({ easyView: false, preset: easyPreset() });
    expect(t.minTarget).toBe(48);
    expect(t.roomy).toBe(true);
    expect(t.type).toBe(TYPE.easy);
    expect(t.easyView).toBe(true);
  });
});

describe('EV-5 the base components know nothing of Easy view', () => {
  it('EV-5 no file under components, kit.tsx or src/chat (tests aside) says easyView or "Easy view"', () => {
    const fs = require('fs') as typeof import('fs'); const path = require('path') as typeof import('path');
    const root = path.join(__dirname, '..', '..');
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) return e.name === '__tests__' || e.name === 'stories' ? [] : walk(p);
      return /\.tsx?$/.test(e.name) ? [p] : [];
    });
    const files = [...walk(path.join(root, 'native', 'components')), path.join(root, 'native', 'kit.tsx'), ...walk(path.join(root, 'chat'))];
    expect(files.length).toBeGreaterThan(3);
    const hits = files.filter((f) => /easyView|Easy view/i.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(root, f));
    expect(hits).toEqual([]);
  });
});

describe('EV-6 the easy-view subpath is exported', () => {
  it('EV-6 package.json exports ./easy-view pointing at src/easy-view/index.ts', () => {
    const pkg = require('../../../package.json') as { exports: Record<string, { default?: string; types?: string }> };
    expect(pkg.exports['./easy-view']).toEqual({ types: './src/easy-view/index.ts', default: './src/easy-view/index.ts' });
  });
  it('EV-6 the module exists and exports EASY_VIEW_PRESET', () => {
    expect(easyPreset()).toMatchObject({ name: 'easy-view', type: 'easy', minTarget: 48, roomy: true });
  });
});

describe('EV-7 danger count badges get a 2 px ring in the page colour (UX-R16)', () => {
  const ICON = { sf: 'house', md: 'home' };
  const ring = (id: string) => flat(screen.getByTestId(id, { includeHiddenElements: true }).props.style);
  for (const dark of [false, true]) {
    const bg = () => pal('ios', dark, 'paper').bg;
    it(`EV-7 Badge tone danger has borderWidth 2 and borderColor c.bg (${dark ? 'dark' : 'light'})`, () => {
      render(<P dark={dark}><Badge count={3} label="unread" tone="danger" testID="b" /></P>);
      expect(ring('b')).toMatchObject({ borderWidth: 2, borderColor: bg() });
    });
    it(`EV-7 AppTabBar badge has borderWidth 2 and borderColor c.bg (${dark ? 'dark' : 'light'})`, () => {
      render(<P dark={dark}><AppTabBar tabs={[{ key: 'inbox', label: 'Inbox', icon: ICON, badge: 3 }]} value="inbox" onChange={() => {}} testID="t" /></P>);
      expect(ring('t-inbox-badge')).toMatchObject({ borderWidth: 2, borderColor: bg() });
    });
  }
  it('EV-7 accent and neutral badges are unchanged: no 2 px ring', () => {
    for (const tone of ['accent', 'neutral'] as const) {
      const { unmount } = render(<P><Badge count={3} label="unread" tone={tone} testID="b" /></P>);
      expect(ring('b').borderWidth ?? 0).not.toBe(2);
      unmount();
    }
  });
  it('EV-7 the danger fill colour is unchanged', () => {
    render(<P><Badge count={3} label="unread" tone="danger" testID="b" /></P>);
    expect(ring('b').backgroundColor).toBe(pal('ios', false, 'paper').danger);
  });
});
