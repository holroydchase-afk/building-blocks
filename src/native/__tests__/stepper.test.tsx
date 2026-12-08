// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-23.1..CG-23.3 Stepper (SPEC-COMPONENT-GAPS batch P9). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Stepper({ steps: string[], current: number, onStepPress?: (index: number) => void, testID? }) in src/native/components/Stepper.tsx.
//   `current` is the 0-based index of the current step. Steps before it are "complete", it is "current", later ones are "upcoming".
//   current below 0 counts as 0 and above the last step as the last. Root: role list (testID). Each step: role listitem, accessible,
//   testID `${testID}-step-${i}`, accessibilityLabel `Step ${i + 1} of ${n}, ${name}, ${complete|current|upcoming}`. Its marker has testID
//   `${testID}-mark-${i}`: a circle (borderRadius >= half its size, minWidth/minHeight at least theme.minTarget / 2 is NOT required;
//   the step's own hit area is). Marker content differs by state, not only colour: complete shows the glyph "✓"; current and upcoming show
//   the number i + 1; current is filled and has the heavier border, upcoming is not filled (transparent) with a thinner border.
//   Marks (fill, or border where not filled) are 3:1 on the page (theme.c.bg) in every theme and mode; the glyph or number is 3:1 on the
//   marker's fill (or on the page when not filled). The step name sits under its marker; when the window is narrow (width / steps.length < 80)
//   only the current name is drawn (the others stay in the spoken label). With onStepPress, ONLY complete steps are buttons (role button,
//   same label, onPress calls onStepPress(i), hit area at least theme.minTarget both ways); current and upcoming are never pressable.
//   Without onStepPress nothing is a button. Text never sets allowFontScaling false.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, Stepper, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
type N = { parent: N | null; props: Record<string, unknown>; type: unknown; children: unknown[]; findAll: (f: (n: N) => boolean) => N[] };
const STEPS = ['Account', 'Profile', 'Review', 'Done'];
const role = (n: { props: Record<string, unknown> }) => n.props.role ?? n.props.accessibilityRole;
const mark = (i: number) => screen.getByTestId(`s-mark-${i}`) as unknown as N;
const markText = (i: number) => mark(i).findAll((n) => n.type === 'Text').map((t) => (t.children as unknown[]).join('')).join('');
const withWidth = (width: number) => {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  jest.spyOn(dims, 'default').mockReturnValue({ width, height: 844, scale: 3, fontScale: 1 });
};
beforeEach(() => withWidth(390));
afterEach(() => { jest.restoreAllMocks(); });

eachTheme('CG-23.2/23.3 Stepper marks are 3:1 on the page, labelled, scalable, targets 44', (theme) => (
  <Stepper testID="s" steps={STEPS} current={2} onStepPress={() => {}} key={theme.minTarget} />
), (tree, theme) => {
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, 44);
  const bg = theme.c.bg;
  for (let i = 0; i < STEPS.length; i += 1) {
    const m = tree.getByTestId(`s-mark-${i}`) as unknown as N;
    const s = flat(m.props.style);
    const filled = !!s.backgroundColor && s.backgroundColor !== 'transparent';
    const edge = String(filled ? s.backgroundColor : s.borderColor);
    expect(contrast(edge, bg)).toBeGreaterThanOrEqual(3);
    const glyph = m.findAll((n) => n.type === 'Text')[0] as N;
    expect(contrast(String(flat(glyph.props.style).color), filled ? edge : bg)).toBeGreaterThanOrEqual(3);
  }
});

describe('CG-23.1 spoken name per step: position, name and state', () => {
  it('current 1 of 4: complete, current, upcoming, upcoming', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={1} /></P>);
    expect(screen.getByLabelText('Step 1 of 4, Account, complete')).toBeTruthy();
    expect(screen.getByLabelText('Step 2 of 4, Profile, current')).toBeTruthy();
    expect(screen.getByLabelText('Step 3 of 4, Review, upcoming')).toBeTruthy();
    expect(screen.getByLabelText('Step 4 of 4, Done, upcoming')).toBeTruthy();
  });
  it('the root is a list and each step is a list item', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={1} /></P>);
    expect(role(screen.getByTestId('s'))).toBe('list');
    for (let i = 0; i < 4; i += 1) expect(role(screen.getByTestId(`s-step-${i}`))).toBe('listitem');
  });
  it('first step current: nothing complete', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={0} /></P>);
    expect(screen.getByLabelText('Step 1 of 4, Account, current')).toBeTruthy();
    expect(screen.queryByLabelText(/complete/)).toBeNull();
  });
  it('last step current: all earlier steps complete', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={3} /></P>);
    expect(screen.getAllByLabelText(/, complete$/)).toHaveLength(3);
    expect(screen.getByLabelText('Step 4 of 4, Done, current')).toBeTruthy();
  });
  it('an out-of-range current is clamped to the first or last step', () => {
    const { unmount } = render(<P><Stepper testID="s" steps={STEPS} current={-4} /></P>);
    expect(screen.getByLabelText('Step 1 of 4, Account, current')).toBeTruthy();
    unmount();
    render(<P><Stepper testID="s" steps={STEPS} current={99} /></P>);
    expect(screen.getByLabelText('Step 4 of 4, Done, current')).toBeTruthy();
  });
  it('no steps renders an empty list without crashing', () => {
    render(<P><Stepper testID="s" steps={[]} current={0} /></P>);
    expect(role(screen.getByTestId('s'))).toBe('list');
  });
  it('one step', () => {
    render(<P><Stepper testID="s" steps={['Only']} current={0} /></P>);
    expect(screen.getByLabelText('Step 1 of 1, Only, current')).toBeTruthy();
  });
});

describe('CG-23.2 states differ by shape or word, not only colour', () => {
  it('complete shows a check, current and upcoming show their number', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={2} /></P>);
    expect(markText(0)).toBe('✓');
    expect(markText(1)).toBe('✓');
    expect(markText(2)).toBe('3');
    expect(markText(3)).toBe('4');
  });
  it('current is filled with the heavier border, upcoming is not filled with a thinner one', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={1} /></P>);
    const cur = flat(mark(1).props.style); const up = flat(mark(2).props.style);
    expect(cur.backgroundColor).not.toBe('transparent');
    expect(up.backgroundColor ?? 'transparent').toBe('transparent');
    expect(Number(cur.borderWidth ?? 0)).toBeGreaterThan(Number(up.borderWidth ?? 0));
    expect(Number(up.borderWidth ?? 0)).toBeGreaterThan(0);
  });
  it('markers are circles', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={1} /></P>);
    const s = flat(mark(0).props.style);
    expect(Number(s.borderRadius)).toBeGreaterThanOrEqual(Number(s.width ?? s.minWidth) / 2);
  });
});

describe('words under the markers', () => {
  it('wide: every name is drawn', () => {
    withWidth(390);
    render(<P><Stepper testID="s" steps={STEPS} current={1} /></P>);
    for (const n of STEPS) expect(screen.getByText(n)).toBeTruthy();
  });
  it('narrow: only the current name is drawn, the others stay in the spoken label', () => {
    withWidth(300);
    render(<P><Stepper testID="s" steps={STEPS} current={1} /></P>);
    expect(screen.getByText('Profile')).toBeTruthy();
    for (const n of ['Account', 'Review', 'Done']) expect(screen.queryByText(n)).toBeNull();
    expect(screen.getByLabelText('Step 1 of 4, Account, complete')).toBeTruthy();
  });
});

describe('CG-23.3 onStepPress only on completed steps', () => {
  it('only complete steps are buttons, named by the same spoken label', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={2} onStepPress={() => {}} /></P>);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Step 1 of 4, Account, complete' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Step 2 of 4, Profile, complete' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /current/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /upcoming/ })).toBeNull();
  });
  it('pressing a complete step calls onStepPress with its index', () => {
    const onStepPress = jest.fn();
    render(<P><Stepper testID="s" steps={STEPS} current={2} onStepPress={onStepPress} /></P>);
    fireEvent.press(screen.getByRole('button', { name: 'Step 2 of 4, Profile, complete' }));
    expect(onStepPress).toHaveBeenCalledTimes(1);
    expect(onStepPress).toHaveBeenCalledWith(1);
  });
  it('pressing the current or an upcoming step does nothing', () => {
    const onStepPress = jest.fn();
    render(<P><Stepper testID="s" steps={STEPS} current={1} onStepPress={onStepPress} /></P>);
    fireEvent.press(screen.getByTestId('s-step-1'));
    fireEvent.press(screen.getByTestId('s-step-2'));
    expect(onStepPress).not.toHaveBeenCalled();
  });
  it('without onStepPress nothing is a button', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={3} /></P>);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
  it('a complete step is at least minTarget in both directions', () => {
    render(<P><Stepper testID="s" steps={STEPS} current={2} onStepPress={() => {}} /></P>);
    const s = flat(screen.getByRole('button', { name: 'Step 1 of 4, Account, complete' }).props.style);
    expect(Number(s.minHeight ?? 0)).toBeGreaterThanOrEqual(44);
    expect(Number(s.minWidth ?? 0)).toBeGreaterThanOrEqual(44);
  });
});
