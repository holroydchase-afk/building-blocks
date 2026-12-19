// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Post-build, qa-tdd on PR #195 (abundance-town#376), 2026-12-19. docs/components/VideoPoster.md now says the Play word
// is white on a 72 percent black backing, "about 9:1 even over a white frame, above the 4.5:1 minimum", and cites WCAG
// 1.4.3. The PR said that number was computed, not covered by a test. These tests read the colours the word is drawn
// with, lay the backing over the lightest and darkest frame a picture can have, and check the ratio the page states.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { ThemeProvider, VideoPoster } from '..';
import { contrast } from '../tokens';
import { COMBOS } from './modes';

type Node = ReturnType<typeof screen.getByText>;
const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;

/** #RRGGBB or rgba(r,g,b,a) laid over an opaque #RRGGBB frame, as an opaque #RRGGBB. */
function over(color: string, frame: string): string {
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(color.replace(/\s+/g, ''));
  const [r, g, b, a] = m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : [...hex(color), 1];
  const f = hex(frame);
  return `#${[r, g, b].map((c, i) => Math.round(c! * a! + f[i]! * (1 - a!)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** The Play word's ink and the backing colour of the nearest view behind it. */
function playColours(word: string): { ink: string; fill: string } {
  const text = screen.getByText(word);
  const ink = String(flat(text.props.style).color);
  let n: Node | null = text.parent;
  while (n && !flat(n.props.style).backgroundColor) n = n.parent;
  if (!n) throw new Error(`no backing behind "${word}"`);
  return { ink, fill: String(flat(n.props.style).backgroundColor) };
}

const SHAPES = [
  ['one Play button', { }],
  ['Play over the corner (with onOpen)', { onOpen: () => {}, openLabel: 'Open' }],
] as const;

describe('VideoPoster 1.4.3 post: the Play word reads at 4.5:1 or more on any frame', () => {
  it.each(SHAPES)('%s: over a white frame it is about 9:1, as the doc says', (_l, extra) => {
    render(<ThemeProvider><VideoPoster image={<Text>a</Text>} onPlay={() => {}} {...extra} /></ThemeProvider>);
    const { ink, fill } = playColours('Play');
    const ratio = contrast(over(ink, '#FFFFFF'), over(fill, '#FFFFFF'));
    expect(ratio).toBeGreaterThanOrEqual(8.5);
    expect(ratio).toBeLessThan(9.5);
  });

  it.each(SHAPES)('%s: over white, black and mid-grey frames it never drops under 4.5:1', (_l, extra) => {
    render(<ThemeProvider><VideoPoster image={<Text>a</Text>} onPlay={() => {}} {...extra} /></ThemeProvider>);
    const { ink, fill } = playColours('Play');
    for (const frame of ['#FFFFFF', '#000000', '#808080', '#FFFF00']) {
      expect({ frame, ratio: contrast(over(ink, frame), over(fill, frame)) >= 4.5 }).toEqual({ frame, ratio: true });
    }
  });

  it('a long custom Play word is drawn with the same ink and backing (the ratio does not depend on the words)', () => {
    render(<ThemeProvider><VideoPoster image={<Text>a</Text>} onPlay={() => {}} playText="Watch the whole clip" /></ThemeProvider>);
    const { ink, fill } = playColours('Watch the whole clip');
    expect(contrast(over(ink, '#FFFFFF'), over(fill, '#FFFFFF'))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(COMBOS.filter((c) => !c.highContrast).map((c) => [c.label, c] as const))('%s: the backing holds in every theme and mode', (_l, c) => {
    render(<ThemeProvider theme={c.theme} dark={c.dark}><VideoPoster image={<Text>a</Text>} onPlay={() => {}} /></ThemeProvider>);
    const { ink, fill } = playColours('Play');
    expect(contrast(over(ink, '#FFFFFF'), over(fill, '#FFFFFF'))).toBeGreaterThanOrEqual(4.5);
  });
});
