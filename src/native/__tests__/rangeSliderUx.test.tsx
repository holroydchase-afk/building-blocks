// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UX fix round for PR 159 (docs/runs/2026-12-11-ux-reviewer-rangeslider.md). Written first (red) by qa-tdd, 2026-12-11.
// UXR-R1: a disabled RangeSlider's fill (the span between the handles) must be 3:1 against its track.
// UXR-R2: a disabled RangeSlider's label and value use the muted tone, still 4.5:1 on the page.
// BASE-AC: each handle's box is at least theme.minTarget wide and tall (the drawn thumb stays 28).
// UXR-R3 (focus ring radius) and UXR-R4 (200% text) are deferred: they need a device or web build.
import { StyleSheet } from 'react-native';
import React from 'react';
import { contrast, RangeSlider } from '..';
import { eachTheme } from './modes';

const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const off = () => <RangeSlider label="Pay" low={100} high={200} onChange={() => {}} min={0} max={300} step={10} disabled testID="r" />;
const on = () => <RangeSlider label="Pay" low={100} high={200} onChange={() => {}} min={0} max={300} step={10} testID="r" />;

eachTheme('UXR-R1 disabled RangeSlider: the fill between the handles is at least 3:1 against its track', off, (tree) => {
  const fill = flat(tree.getByTestId('r-fill').props.style).backgroundColor as string;
  const track = flat(tree.getByTestId('r-track').props.style).backgroundColor as string;
  expect(contrast(fill, track)).toBeGreaterThanOrEqual(3);
});

eachTheme('UXR-R2 disabled RangeSlider: label and value use the muted tone, still 4.5:1 on the page', off, (tree, theme) => {
  for (const text of ['Pay', '100 to 200']) {
    const color = flat(tree.getByText(text).props.style).color as string;
    expect(color).toBe(theme.c.muted);
    expect(contrast(color, theme.c.bg)).toBeGreaterThanOrEqual(4.5);
  }
});

eachTheme('UXR-R2 enabled RangeSlider keeps label and value in full ink (both directions)', on, (tree, theme) => {
  for (const text of ['Pay', '100 to 200']) expect(flat(tree.getByText(text).props.style).color).toBe(theme.c.ink);
});

eachTheme('BASE-AC each handle box is at least theme.minTarget wide and tall (enabled)', on, (tree, theme) => {
  for (const id of ['r-low', 'r-high']) {
    const s = flat(tree.getByTestId(id).props.style);
    expect(Number(s.width)).toBeGreaterThanOrEqual(theme.minTarget);
    expect(Number(s.minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
  }
  for (const id of ['r-low-thumb', 'r-high-thumb']) expect(flat(tree.getByTestId(id).props.style).width).toBe(28);
});

eachTheme('BASE-AC each handle box is at least theme.minTarget wide and tall (disabled)', off, (tree, theme) => {
  for (const id of ['r-low', 'r-high']) {
    const s = flat(tree.getByTestId(id).props.style);
    expect(Number(s.width)).toBeGreaterThanOrEqual(theme.minTarget);
    expect(Number(s.minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
  }
});
