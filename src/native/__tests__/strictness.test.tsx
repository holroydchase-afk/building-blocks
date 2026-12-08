// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Open P2s QA-R5..R9: stricter Screen, large-text and dark-mode contrast checks. Written first (red).
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Choice, Field, MIN_TARGET, Notice, paletteFor, Screen, THEME_NAMES, ThemeProvider, TYPE, Txt } from '..';

type Pal = Record<string, string>;
const pal = (dark: boolean, theme: string, high: boolean): Pal => (paletteFor as unknown as (os: string, d: boolean, t: string, h: boolean) => Pal)('ios', dark, theme, high);
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const AnyField = Field as unknown as React.ComponentType<Record<string, unknown>>;
const AnyChoice = Choice as unknown as React.ComponentType<Record<string, unknown>>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('QA-R6 text-on-fill pairs the components really draw (all 40 sets)', () => {
  for (const n of THEME_NAMES) for (const dark of [false, true]) for (const high of [false, true]) {
    it(`${n} ${dark ? 'dark' : 'light'}${high ? ' high' : ''}: button, danger, safe and surface text reach 4.5:1`, () => {
      const c = pal(dark, n, high);
      const fails: string[] = [];
      const need = (fg: string, on: string, r = 4.5) => {
        const v = contrast(c[fg]!, c[on]!);
        if (!(v >= r)) fails.push(`${fg} on ${on}: ${v.toFixed(2)} < ${r}`);
      };
      need('accentInk', 'accent'); need('onDanger', 'danger');
      need('dangerText', 'bg'); need('dangerText', 'surface');
      need('safe', 'bg'); need('safe', 'safeSoft'); need('ink', 'safeSoft'); need('ink', 'accentSoft');
      need('accent', 'surface'); need('muted', 'surface');
      need('ink', 'bg', 7); // the hard rule: ink on the page is 7:1 (surface is 4.5:1 by design, CL-7)
      expect(fails).toEqual([]);
    });
  }
});

describe('QA-R7 large text: Easy view keeps every drawn text at 17 or more', () => {
  it.each([false, true])('dark=%s: every Text the kit draws is at least 17 in Easy view', (dark) => {
    const { UNSAFE_getAllByType } = render(
      <P easyView dark={dark}>
        <Screen footer={<Button label="Save" onPress={() => {}} />}>
          <Txt variant="body">Words</Txt><Txt tone="muted">Quiet words</Txt>
          <Notice text="Saved." onClose={() => {}} />
          <AnyField label="Name" value="" onChangeText={() => {}} />
          <AnyChoice kind="switch" label="Bigger text" title="Bigger text" checked onPress={() => {}} />
          <Card><Txt>In a card</Txt></Card>
        </Screen>
      </P>,
    );
    const all = UNSAFE_getAllByType(Text).map((t) => ({ text: String(t.props.children), size: Number(flat(t.props.style).fontSize) }));
    // A Text with no numeric fontSize would be skipped silently, so every Text must state one.
    expect(all.filter((t) => !Number.isFinite(t.size))).toEqual([]);
    expect(all.length).toBeGreaterThanOrEqual(8); // the words above really were drawn
    expect(all.filter((t) => t.size < 17)).toEqual([]);
  });

  it('every named text style: Txt draws it at 17 or more in Easy view, and the smaller ones really shrink without it', () => {
    const names = Object.keys(TYPE.standard) as (keyof typeof TYPE.standard)[];
    const sizes = (easyView: boolean) => {
      const { UNSAFE_getAllByType, unmount } = render(<P easyView={easyView}>{names.map((n) => <Txt key={n} variant={n}>{n}</Txt>)}</P>);
      const out = UNSAFE_getAllByType(Text).map((t) => Number(flat(t.props.style).fontSize));
      unmount();
      return out;
    };
    const easy = sizes(true);
    expect(easy).toHaveLength(names.length);
    expect(easy.filter((x) => !(x >= 17))).toEqual([]);
    expect(sizes(false).some((x) => x < 17)).toBe(true); // control: without Easy view the check can fail
  });

  it('control: the same screen without Easy view does draw something under 17, so the check above can fail', () => {
    const { UNSAFE_getAllByType } = render(
      <P><Notice text="Saved." onClose={() => {}} /><AnyChoice kind="switch" label="Bigger text" title="Bigger text" checked onPress={() => {}} /><Txt tone="muted" variant="caption1">Quiet</Txt></P>,
    );
    expect(UNSAFE_getAllByType(Text).some((t) => Number(flat(t.props.style).fontSize) < 17)).toBe(true);
  });

  it('text keeps scaling: no drawn Text turns scaling off, and caps are 1.5 or more', () => {
    const { UNSAFE_getAllByType } = render(<P easyView><Notice text="Saved." onClose={() => {}} /><Button label="Go" onPress={() => {}} /></P>);
    for (const t of UNSAFE_getAllByType(Text)) {
      expect(t.props.allowFontScaling).not.toBe(false);
      if (t.props.maxFontSizeMultiplier !== undefined) expect(Number(t.props.maxFontSizeMultiplier)).toBeGreaterThanOrEqual(1.5);
    }
  });

  it('the Button is at least 48 pt tall and grows (minHeight, not height) for large text', () => {
    render(<P easyView><Button label="Go" onPress={() => {}} /></P>);
    const s = flat(screen.getByRole('button', { name: 'Go' }).props.style);
    expect(Number(s.minHeight)).toBeGreaterThanOrEqual(MIN_TARGET);
    expect(s.height).toBeUndefined();
  });
});

describe('QA-R5 Screen contract', () => {
  it('scroll (default): the content is inside one ScrollView and the footer is outside it', () => {
    const { UNSAFE_getAllByType } = render(<P><Screen footer={<Text>FOOT</Text>}><Text>BODY</Text></Screen></P>);
    const sv = UNSAFE_getAllByType(ScrollView);
    expect(sv).toHaveLength(1);
    expect(sv[0]!.findAllByType(Text).map((t: { props: { children?: unknown } }) => t.props.children)).toEqual(['BODY']);
    expect(sv[0]!.props.keyboardShouldPersistTaps).toBe('handled');
    expect(sv[0]!.props.automaticallyAdjustKeyboardInsets).toBe(true);
    expect(sv[0]!.findAllByType(Text).map((t: { props: { children?: unknown } }) => t.props.children)).not.toContain('FOOT');
    expect(screen.getByText('FOOT')).toBeTruthy();
  });

  it('scroll=false: no ScrollView at all, and the footer is still drawn', () => {
    const { UNSAFE_queryAllByType } = render(<P><Screen scroll={false} footer={<Text>FOOT</Text>}><Text>BODY</Text></Screen></P>);
    expect(UNSAFE_queryAllByType(ScrollView)).toHaveLength(0);
    expect(screen.getByText('FOOT')).toBeTruthy();
    expect(screen.getByText('BODY')).toBeTruthy();
  });

  it('no footer: nothing extra is drawn under the content', () => {
    render(<P><Screen testID="s"><Text>BODY</Text></Screen></P>);
    expect(screen.getByTestId('s').children).toHaveLength(1);
  });

  it.each([['paper', false], ['paper', true], ['avocado', true], ['red-cabbage', false]] as const)('%s dark=%s: the page and the footer use the theme page color', (theme, dark) => {
    render(<P theme={theme} dark={dark}><Screen testID="s" footer={<Text>FOOT</Text>}><Text>BODY</Text></Screen></P>);
    const bg = pal(dark, theme, false).bg;
    expect(flat(screen.getByTestId('s').props.style).backgroundColor).toBe(bg);
    expect(flat(screen.getByText('FOOT').parent?.parent?.props.style).backgroundColor).toBe(bg);
  });

  it('safe area: top, left and right are kept; the bottom is the footer\'s or the tab bar\'s', () => {
    const { UNSAFE_getByType } = render(<P><Screen testID="s"><Text>BODY</Text></Screen></P>);
    expect([...(UNSAFE_getByType(SafeAreaView).props.edges as string[])].sort()).toEqual(['left', 'right', 'top']);
  });
});
