// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR B (M2.2), written first (red), 2026-12-03: CS2-17..CS2-19, the three P3s. The disabled fill
// differs from the enabled fill with 3:1 ink on it and on the page (golden role included); a disabled OtpInput draws its
// fill on each box, not behind the gaps; the busy spinner box is the size of the icon it replaces, from one constant.
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { Choice, contrast, IconButton, MenuRow, OtpInput, paletteExtrasFor, paletteFor, semanticFor, ThemeProvider } from '..';
import { COMBOS } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const ROOT = path.join(__dirname, '..', '..', '..');

const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'design', 'semantic-tokens.json'), 'utf8')) as { roles: Record<string, Record<string, Record<string, string>>> };
const goldenKey = (dark: boolean, high: boolean) => `${dark ? 'dark' : 'light'}${high ? '-high-contrast' : ''}`;

describe('CS2-17 the disabled fill differs from the enabled fill and its ink holds 3:1 on both', () => {
  for (const c of COMBOS) {
    it(`CS2-17 ${c.label}`, () => {
      const p = paletteFor('ios', c.dark, c.theme, c.highContrast);
      const x = paletteExtrasFor('ios', c.dark, c.theme, c.highContrast);
      expect(x.disabledFill).not.toBe(p.fill);
      expect(contrast(x.disabledInk, x.disabledFill)).toBeGreaterThanOrEqual(3);
      expect(contrast(x.disabledInk, p.bg)).toBeGreaterThanOrEqual(3);
    });
    it(`CS2-17 ${c.label}: the committed golden disabled-foreground and disabled roles equal the derived values`, () => {
      const m = semanticFor('web', c.dark, c.theme, c.highContrast) as Record<string, string>;
      const x = paletteExtrasFor('web', c.dark, c.theme, c.highContrast);
      const g = golden.roles[c.theme]![goldenKey(c.dark, c.highContrast)]!;
      expect(g['disabled-foreground']).toBe(m['disabled-foreground']);
      expect(g['disabled']).toBe(x.disabledFill);
      expect(contrast(m['disabled-foreground']!, x.disabledFill)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe('CS2-18 a disabled OtpInput draws its fill on each box, not behind the gaps', () => {
  const otp = (extra: Record<string, unknown> = {}) => el(OtpInput, { label: 'Code', value: '12', onChange: () => {}, length: 6, testID: 'o', ...extra });
  const boxes = () => Array.from({ length: 6 }, (_, i) => screen.getByTestId(`o-box-${i}`, { includeHiddenElements: true }));
  for (const c of COMBOS) {
    it(`CS2-18 ${c.label}: disabled, the input is transparent and each of 6 boxes has disabledFill`, () => {
      render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{otp({ disabled: true })}</P>);
      const x = paletteExtrasFor('ios', c.dark, c.theme, c.highContrast);
      expect(flat(screen.getByTestId('o').props.style).backgroundColor).toBe('transparent');
      expect(boxes()).toHaveLength(6);
      for (const b of boxes()) expect(flat(b.props.style).backgroundColor).toBe(x.disabledFill);
    });
  }
  it('CS2-18 enabled: the input is transparent and no box has the disabled fill', () => {
    render(<P>{otp()}</P>);
    const x = paletteExtrasFor('ios', false, 'paper', false);
    expect(flat(screen.getByTestId('o').props.style).backgroundColor).toBe('transparent');
    for (const b of boxes()) {
      const bg = flat(b.props.style).backgroundColor;
      expect(bg === undefined || bg === 'transparent' || bg !== x.disabledFill).toBe(true);
    }
  });
  it('CS2-18 disabled then enabled again: the boxes lose the fill', () => {
    const { rerender } = render(<P>{otp({ disabled: true })}</P>);
    rerender(<P>{otp({ disabled: false })}</P>);
    const x = paletteExtrasFor('ios', false, 'paper', false);
    for (const b of boxes()) expect(flat(b.props.style).backgroundColor).not.toBe(x.disabledFill);
  });
});

describe('CS2-19 the busy spinner box is the size of the icon it replaces, from one constant', () => {
  const icon = { sf: 'star', md: 'star' };
  const at = (fontScale: number) => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
  };
  afterEach(() => { jest.restoreAllMocks(); });
  const spinBox = () => flat((screen.UNSAFE_getByType(ActivityIndicator) as unknown as { parent: { props: { style: unknown } } }).parent.props.style);

  const cases: Array<[string, number, () => React.ReactElement]> = [
    ['IconButton', 28, () => el(IconButton, { label: 'Icon', text: 'Icon', icon, onPress: () => {}, busy: true })],
    ['MenuRow', 26, () => el(MenuRow, { text: 'Row', icon, onPress: () => {}, busy: true })],
    ['Choice checkbox', 26, () => el(Choice, { label: 'Pick', title: 'Pick me', checked: false, kind: 'checkbox', onPress: () => {}, busy: true })],
    ['Choice radio', 26, () => el(Choice, { label: 'Pick', title: 'Pick me', checked: false, kind: 'radio', onPress: () => {}, busy: true })],
  ];
  for (const [fontScale, mult] of [[1, 1], [2, 2]] as const) {
    it.each(cases)(`CS2-19 %s at fontScale ${fontScale}: the spinner box is base x ${mult} wide and high`, (_n, base, ui) => {
      at(fontScale);
      render(<P>{ui()}</P>);
      const s = spinBox();
      const want = base * mult;
      expect([s.width, s.height]).toEqual([want, want]);
    });
  }
  it('CS2-19 at fontScale 1 IconButton is 28 and MenuRow and Choice are 26 (the base sizes)', () => {
    at(1);
    render(<P>{cases[0]![2]()}</P>);
    expect([spinBox().width, spinBox().height]).toEqual([28, 28]);
  });
  it('CS2-19 a source scan of kit.tsx finds 0 spinBox26 or spinBox28 styles with a literal width', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src', 'native', 'kit.tsx'), 'utf8');
    expect(src.match(/spinBox(26|28)\s*:\s*\{[^}]*width\s*:\s*\d+/g) ?? []).toEqual([]);
  });
});
