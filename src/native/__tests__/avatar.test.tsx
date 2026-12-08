// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-14.1..CG-14.3 Avatar (SPEC-COMPONENT-GAPS batch P5). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Avatar({ name, src?, size? = 'md' | 'sm' | 'lg', status?, onPress?, decorative?, testID? }). `decorative` is an addition to the spec's props:
//   the name is drawn next to the avatar, so the avatar hides itself from screen readers (accessibilityElementsHidden,
//   importantForAccessibility "no-hide-descendants"). AvatarTile is untouched.
// Root (testID) holds one round box (testID `${testID}-fill`): style width === height, sm < md < lg, borderRadius RADIUS.pill,
//   backgroundColor c.accentSoft (in a high-contrast set where no letter colour reaches 7:1 on it: the first of c.fill, c.surface, c.bg that does), overflow hidden; the picture and letters sit inside it.
// Picture: when `src` is set an <Image source={{ uri: src }}> (testID `${testID}-image`) fills the root; its onError (or no src) shows the
//   letters instead (Text testID `${testID}-initials`): the first letter of each of the first two words, upper case, '?' for a blank name.
//   Letters are drawn in c.accent or, when that is under 4.5:1 on c.accentSoft (7:1 in high contrast), in c.ink.
// Name: the root is `accessible` with accessibilityLabel = name (`${name}, ${status}` when status is set) and NO accessibilityRole.
//   The picture and the letters inside are hidden from the tree (the root speaks). status is a word ("Online"), drawn as a dot
//   (testID `${testID}-status`) in c.safe with a c.surface edge; it is never colour alone because the word is in the label.
// onPress: the root becomes a Pressable, role button, same label, minWidth and minHeight >= theme.minTarget (a small avatar gets the room as
//   a hit area), onPress called once; the web focus ring is useWebFocusRing's.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Avatar, contrast, RADIUS, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, number | string | undefined>;
const initials = () => (screen.getByTestId('a-initials', { includeHiddenElements: true }).props.children as string);

describe('CG-14.1 name is the accessible label; letters when src is missing or fails', () => {
  it('speaks the name, with no role, on one element', () => {
    render(<P><Avatar name="Ada Lovelace" testID="a" /></P>);
    const el = screen.getByLabelText('Ada Lovelace');
    expect(el.props.accessible).toBe(true);
    expect(el.props.accessibilityRole).toBeUndefined();
    expect(screen.getAllByLabelText('Ada Lovelace')).toHaveLength(1);
  });
  it.each([
    ['Ada Lovelace', 'AL'], ['ada lovelace', 'AL'], ['Ada', 'A'], ['Ada Byron Lovelace', 'AB'], ['  Ada   Lovelace  ', 'AL'],
    ['élan vital', 'ÉV'], ['', '?'], ['   ', '?'],
  ])('draws %j as %j when there is no picture', (name, letters) => {
    render(<P><Avatar name={name} testID="a" /></P>);
    expect(initials()).toBe(letters);
    expect(screen.queryByTestId('a-image', { includeHiddenElements: true })).toBeNull();
  });
  it('draws the picture when src is set, and no letters', () => {
    render(<P><Avatar name="Ada Lovelace" src="https://example.com/a.png" testID="a" /></P>);
    const img = screen.getByTestId('a-image', { includeHiddenElements: true });
    expect(img.props.source).toEqual({ uri: 'https://example.com/a.png' });
    expect(screen.queryByTestId('a-initials', { includeHiddenElements: true })).toBeNull();
  });
  it('falls back to the letters when the picture fails to load', () => {
    render(<P><Avatar name="Ada Lovelace" src="https://example.com/a.png" testID="a" /></P>);
    fireEvent(screen.getByTestId('a-image', { includeHiddenElements: true }), 'error');
    expect(initials()).toBe('AL');
    expect(screen.queryByTestId('a-image', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByLabelText('Ada Lovelace')).toBeTruthy();
  });
  it('tries a new src after a failed one', () => {
    const r = render(<P><Avatar name="Ada" src="https://example.com/a.png" testID="a" /></P>);
    fireEvent(screen.getByTestId('a-image', { includeHiddenElements: true }), 'error');
    r.rerender(<P><Avatar name="Ada" src="https://example.com/b.png" testID="a" /></P>);
    expect(screen.getByTestId('a-image', { includeHiddenElements: true }).props.source).toEqual({ uri: 'https://example.com/b.png' });
  });
  it('the picture and letters are hidden from the tree so the name is read once', () => {
    render(<P><Avatar name="Ada Lovelace" testID="a" /></P>);
    expect(screen.queryByText('AL')).toBeNull(); // hidden by default in the accessibility tree
    expect(screen.getByText('AL', { includeHiddenElements: true })).toBeTruthy();
  });
  it('decorative hides the whole avatar (the name is drawn beside it)', () => {
    render(<P><Avatar name="Ada Lovelace" decorative testID="a" /></P>);
    const root = screen.getByTestId('a', { includeHiddenElements: true });
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(screen.queryByLabelText('Ada Lovelace')).toBeNull();
  });
  it('sizes: sm < md < lg, always round', () => {
    const side = (size?: 'sm' | 'md' | 'lg') => {
      const r = render(<P><Avatar name="Ada" size={size} testID="a" /></P>);
      const s = flat(screen.getByTestId('a-fill', { includeHiddenElements: true }).props.style);
      r.unmount();
      expect(s.width).toBe(s.height);
      expect(s.borderRadius).toBe(RADIUS.pill);
      return Number(s.width);
    };
    const [sm, md, lg] = [side('sm'), side('md'), side('lg')];
    expect(sm).toBeGreaterThan(0);
    expect(sm).toBeLessThan(md);
    expect(md).toBeLessThan(lg);
    expect(side()).toBe(md);
  });
});

describe('CG-14.2 onPress makes it a button of at least minTarget; without it there is no role', () => {
  it('is a button named by the name and calls onPress once', () => {
    const onPress = jest.fn();
    render(<P><Avatar name="Ada Lovelace" onPress={onPress} testID="a" /></P>);
    fireEvent.press(screen.getByRole('button', { name: 'Ada Lovelace' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('without onPress there is no button', () => {
    render(<P><Avatar name="Ada Lovelace" testID="a" /></P>);
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('a small avatar still gets a hit area of minTarget', () => {
    const { buildTheme } = require('../theme') as typeof import('../theme');
    render(<P><Avatar name="Ada" size="sm" onPress={() => {}} testID="a" /></P>);
    const s = flat(screen.getByRole('button').props.style);
    expect(Number(s.minWidth)).toBeGreaterThanOrEqual(buildTheme().minTarget);
    expect(Number(s.minHeight)).toBeGreaterThanOrEqual(buildTheme().minTarget);
  });
});

describe('CG-14.3 status adds its word to the label, never colour only', () => {
  it('puts the word in the spoken name and draws a dot', () => {
    render(<P><Avatar name="Ada Lovelace" status="Online" testID="a" /></P>);
    expect(screen.getByLabelText('Ada Lovelace, Online')).toBeTruthy();
    expect(screen.getByTestId('a-status', { includeHiddenElements: true })).toBeTruthy();
  });
  it('UX-R1 the dot is not clipped: it is not inside the clipping disc, and its parent does not clip', () => {
    render(<P><Avatar name="Ada Lovelace" status="Online" testID="a" /></P>);
    const dot = screen.getByTestId('a-status', { includeHiddenElements: true });
    type N = { parent: N | null; props: Record<string, unknown> };
    for (let n = dot.parent as unknown as N | null; n; n = n.parent) {
      expect(n.props.testID).not.toBe('a-fill');
      expect(flat(n.props.style).overflow).not.toBe('hidden');
    }
    expect(flat(dot.props.style).position).toBe('absolute');
  });
  it('UX-R1 the dot is big enough to see on a medium avatar (at least 12 pt)', () => {
    render(<P><Avatar name="Ada Lovelace" status="Online" testID="a" /></P>);
    expect(Number(flat(screen.getByTestId('a-status', { includeHiddenElements: true }).props.style).width)).toBeGreaterThanOrEqual(12);
  });
  it('no status, no dot', () => {
    render(<P><Avatar name="Ada Lovelace" testID="a" /></P>);
    expect(screen.queryByTestId('a-status', { includeHiddenElements: true })).toBeNull();
  });
  it('a pressable avatar says its status too', () => {
    render(<P><Avatar name="Ada Lovelace" status="Away" onPress={() => {}} testID="a" /></P>);
    expect(screen.getByRole('button', { name: 'Ada Lovelace, Away' })).toBeTruthy();
  });
});

eachTheme('CG-14.3 letters 4.5:1 on their fill in every theme and mode; labelled, scalable, 44 pt when pressable',
  () => <Avatar name="Ada Lovelace" status="Online" onPress={() => {}} testID="a" />, (tree, theme) => {
    const fill = flat(tree.getByTestId('a-fill', { includeHiddenElements: true }).props.style).backgroundColor as string;
    // Normal contrast always draws the soft accent fill; a high-contrast set may fall back to a plainer fill to reach 7:1.
    expect(theme.highContrast ? [theme.c.accentSoft, theme.c.fill, theme.c.surface, theme.c.bg] : [theme.c.accentSoft]).toContain(fill);
    const ink = flat(tree.getByTestId('a-initials', { includeHiddenElements: true }).props.style).color as string;
    expect([theme.c.accent, theme.c.ink]).toContain(ink);
    expect(contrast(ink, fill)).toBeGreaterThanOrEqual(theme.highContrast ? 7 : 4.5);
    expect(flat(tree.getByTestId('a-status', { includeHiddenElements: true }).props.style).backgroundColor).toBe(theme.c.safe);
    expectLabelled(tree);
    expectScalable(tree);
    expectTargets(tree, theme.minTarget);
  });

describe('letters never stop text scaling', () => {
  it('lets the letters grow with the phone text size, capped so they stay in the circle', () => {
    render(<P><Avatar name="Ada Lovelace" testID="a" /></P>);
    const t = screen.getByTestId('a-initials', { includeHiddenElements: true });
    expect(t.props.allowFontScaling).not.toBe(false);
    expect(typeof t.props.maxFontSizeMultiplier).toBe('number');
  });
});
