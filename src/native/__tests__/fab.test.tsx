// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-15.1..CG-15.3 FAB (SPEC-COMPONENT-GAPS batch P5). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// FAB({ label, icon, onPress, extended? = true, position? = 'end' | 'center', testID }): `label` is required by type.
// Layer (testID `${testID}-layer`): absolute, left 0, right 0, bottom 0, zIndex Z.sticky, pointerEvents "box-none", inside a bottom
//   SafeAreaView, paddingBottom = useTabBarSpace() + SPACE.lg, paddingHorizontal SPACE.lg, alignItems 'flex-end' (end) or 'center'.
// Button (testID): Pressable, role button, accessibilityLabel = label, minHeight and minWidth >= theme.minTarget, pill, backgroundColor
//   c.accent. Extended: icon then the word (Text testID `${testID}-word`, colour c.accentInk, 4.5:1 on c.accent). Collapsed
//   (extended false): the icon alone in a round button, and the label drawn as a caption (Text testID `${testID}-caption`, outside the
//   button, in c.ink on the page), so the word is always visible once, never icon only.
// Hidden (renders nothing) while useTyping() is true; back SHOW_AGAIN_MS after the field blurs.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, FAB, Field, SHOW_AGAIN_MS, SPACE, TabBarSpaceContext, ThemeProvider, Z } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, number | string | undefined>;
const ICON = { sf: 'plus', md: 'add' };
const noop = () => {};
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('CG-15.1 label is required and is the accessible name; the word is visible when extended', () => {
  it('requires a label by type', () => {
    const missing = () =>
      // @ts-expect-error label is required
      <FAB icon={ICON} onPress={noop} testID="f" />;
    expect(typeof missing).toBe('function');
  });
  it('is one button named by the label, with the word drawn when extended (the default)', () => {
    render(<P><FAB label="Add photo" icon={ICON} onPress={noop} testID="f" /></P>);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Add photo' })).toBeTruthy();
    expect(screen.getByTestId('f-word').props.children).toBe('Add photo');
    expect(screen.queryByTestId('f-caption')).toBeNull();
  });
  it('collapsed: still named, icon only inside the button, the word as a caption outside it', () => {
    render(<P><FAB label="Add photo" icon={ICON} onPress={noop} extended={false} testID="f" /></P>);
    expect(screen.getByRole('button', { name: 'Add photo' })).toBeTruthy();
    expect(screen.queryByTestId('f-word')).toBeNull();
    expect(screen.getByTestId('f-caption').props.children).toBe('Add photo');
    expect(screen.getByTestId('f').findAll((n) => n.props.testID === 'f-caption')).toHaveLength(0);
  });
  it('calls onPress once', () => {
    const onPress = jest.fn();
    render(<P><FAB label="Add" icon={ICON} onPress={onPress} testID="f" /></P>);
    fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('CG-15.2 at least minTarget; above the tab bar space and the safe area', () => {
  const layer = () => flat(screen.getByTestId('f-layer').props.style);
  it('floats in an absolute layer that lets touches through', () => {
    render(<P><FAB label="Add" icon={ICON} onPress={noop} testID="f" /></P>);
    const el = screen.getByTestId('f-layer');
    expect(el.props.pointerEvents).toBe('box-none');
    expect(layer()).toMatchObject({ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: Z.sticky });
  });
  it('sits above the tab bar space', () => {
    render(<P><TabBarSpaceContext.Provider value={96}><FAB label="Add" icon={ICON} onPress={noop} testID="f" /></TabBarSpaceContext.Provider></P>);
    expect(layer().paddingBottom).toBe(96 + SPACE.lg);
  });
  it('with no tab bar it still keeps a gap from the edge', () => {
    render(<P><FAB label="Add" icon={ICON} onPress={noop} testID="f" /></P>);
    expect(layer().paddingBottom).toBe(SPACE.lg);
  });
  it('is inside a bottom safe area', () => {
    render(<P><FAB label="Add" icon={ICON} onPress={noop} testID="f" /></P>);
    const { SafeAreaView } = require('react-native-safe-area-context') as typeof import('react-native-safe-area-context');
    expect([...(screen.UNSAFE_getByType(SafeAreaView).props.edges as string[])]).toEqual(['bottom']);
  });
  it.each([['end', 'flex-end'], ['center', 'center'], [undefined, 'flex-end']] as const)('position %s aligns %s', (position, align) => {
    render(<P><FAB label="Add" icon={ICON} onPress={noop} position={position} testID="f" /></P>);
    expect(layer().alignItems).toBe(align);
  });
});

describe('CG-15.3 hidden while a text field is focused', () => {
  function Both() {
    return <P><Field label="Note" testID="field" /><FAB label="Add" icon={ICON} onPress={noop} testID="f" /></P>;
  }
  it('steps aside on focus and returns after the blur delay', () => {
    render(<Both />);
    expect(screen.getByTestId('f')).toBeTruthy();
    act(() => { fireEvent(screen.getByLabelText('Note'), 'focus'); });
    expect(screen.queryByTestId('f')).toBeNull();
    expect(screen.queryByTestId('f-layer')).toBeNull();
    act(() => { fireEvent(screen.getByLabelText('Note'), 'blur'); });
    expect(screen.queryByTestId('f')).toBeNull(); // not before the keyboard has gone
    act(() => { jest.advanceTimersByTime(SHOW_AGAIN_MS); });
    expect(screen.getByTestId('f')).toBeTruthy();
  });
});

eachTheme('CG-15.2/15.3 in every theme: labelled, 44 pt, word on accent 4.5:1', () => <FAB label="Add photo" icon={ICON} onPress={noop} testID="f" />, (tree, theme) => {
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
  const fill = flat(tree.getByTestId('f').props.style).backgroundColor as string;
  expect(fill).toBe(theme.c.accent);
  const ink = flat(tree.getByTestId('f-word').props.style).color as string;
  expect(ink).toBe(theme.c.accentInk);
  expect(contrast(ink, fill)).toBeGreaterThanOrEqual(4.5);
});

eachTheme('CG-15.1 collapsed in every theme: labelled, 44 pt, caption readable on the page', () => <FAB label="Add photo" icon={ICON} onPress={noop} extended={false} testID="f" />, (tree, theme) => {
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
  const cap = flat(tree.getByTestId('f-caption').props.style).color as string;
  expect(contrast(cap, theme.c.bg)).toBeGreaterThanOrEqual(4.5);
});
