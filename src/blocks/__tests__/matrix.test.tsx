// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-4, BLK-5, BLK-6 the 40-set matrix over all four blocks (SPEC-BLOCKS M3.5). Written first (red) by qa-tdd, 2026-12-04.
import { render } from '@testing-library/react-native';
import React from 'react';
import { Animated } from 'react-native';
import { contrast, ThemeProvider } from '../../native';
import { COMBOS, expectLabelled, expectScalable, expectTargets } from '../../native/__tests__/modes';
import { block, BLOCK_NAMES, flat, SAMPLE, type Props } from './helpers';

const P = ThemeProvider as unknown as React.ComponentType<Props>;
const draw = (n: (typeof BLOCK_NAMES)[number], c: (typeof COMBOS)[number], extra: Props = {}) => {
  const B = block(n);
  return render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast} {...extra}><B {...SAMPLE[n]} /></P>);
};

describe.each(BLOCK_NAMES)('%s in all 40 sets', (n) => {
  it.each(COMBOS.map((c) => [c.label, c] as const))('BLK-4 every tappable has a label and a 44 pt target, text scales: %s', (_l, c) => {
    const tree = draw(n, c);
    expectLabelled(tree);
    expectTargets(tree, 44);
    expectScalable(tree);
    tree.unmount();
  });
  it.each(COMBOS.map((c) => [c.label, c] as const))('BLK-5 text colours are 4.5:1 against a surface they can sit on: %s', (_l, c) => {
    const tree = draw(n, c);
    const bg = ['bg', 'surface', 'fill', 'accentSoft', 'safeSoft'] as const;
    const { buildTheme } = require('../../native/theme');
    const pal = buildTheme({ theme: c.theme, dark: c.dark, highContrast: c.highContrast }).c as Record<string, string>;
    const bad = tree.root.findAll((x) => (x.type as unknown) === 'Text').map((x) => String(flat(x.props.style).color ?? '')).filter((col) => /^#[0-9a-f]{6}$/i.test(col)).filter((col) => Math.max(...bg.map((k) => contrast(col, pal[k]!))) < 4.5);
    expect(bad).toEqual([]);
    tree.unmount();
  });
  it(`BLK-5 at fontScale 2 no label has numberOfLines 1 and 0 clipped (${n})`, () => {
    const tree = draw(n, COMBOS[0]!, { fontScale: 2 });
    const clipped = tree.root.findAll((x) => (x.type as unknown) === 'Text' && x.props.numberOfLines === 1);
    expect(clipped.length).toBe(0);
    tree.unmount();
  });
  it(`BLK-6 reduceMotion on: 0 animations start (${n})`, () => {
    const timing = jest.spyOn(Animated, 'timing'); const spring = jest.spyOn(Animated, 'spring');
    const tree = draw(n, COMBOS[0]!, { reduceMotion: true });
    expect(timing.mock.calls.length + spring.mock.calls.length).toBe(0);
    tree.unmount();
    jest.restoreAllMocks();
  });
});
