// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR C (M2.3), BUG-8 red: the pressed look of Switch, Link, AlertDialog, AddCard, Avatar and ButtonGroup goes through pressedStyle (CS2-11, CS2-12).
import { render, screen } from '@testing-library/react-native';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { StyleSheet } from 'react-native';
import { STATE, AddCard, AlertDialog, Avatar, AvatarTile, ButtonGroup, Link, Switch, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const noop = () => {};
const SRC = path.join(__dirname, '..');
const icon = { sf: 'star', md: 'star' };

type Inst = ReturnType<typeof screen.UNSAFE_root.findAll>[number];
/** The Pressable (the node with an onPress) for a label; its style may be a function of { pressed } or a plain style. */
const pressableByLabel = (label: string | RegExp): Inst => {
  const all = screen.UNSAFE_root.findAll((n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && (typeof label === 'string' ? n.props.accessibilityLabel === label : label.test(String(n.props.accessibilityLabel ?? ''))));
  const withFn = all.find((n) => typeof n.props.style === 'function');
  const found = withFn ?? all[0];
  if (!found) throw new Error(`no pressable labelled ${String(label)}`);
  return found;
};
const styleAt = (label: string | RegExp, pressed: boolean) => {
  const s = pressableByLabel(label).props.style;
  return flat(typeof s === 'function' ? (s as (p: { pressed: boolean }) => unknown)({ pressed }) : s);
};
const opacityAt = (label: string | RegExp, pressed: boolean) => (styleAt(label, pressed).opacity as number | undefined) ?? 1;
describe('CS2-11 the pressed look of Switch, Link and the AlertDialog buttons goes through pressedStyle', () => {
  const cases: Array<[string, string, () => React.ReactElement]> = [
    ['Switch', 'Wi-Fi', () => el(Switch, { label: 'Wi-Fi', value: false, onValueChange: noop }) as React.ReactElement],
    ['Link', 'Terms', () => el(Link, { onPress: noop, children: 'Terms' }) as React.ReactElement],
    ['AlertDialog Keep', 'Keep', () => el(AlertDialog, { title: 'Delete?', keep: 'Keep', destroy: 'Delete', onKeep: noop, onDestroy: noop }) as React.ReactElement],
    ['AlertDialog Delete', 'Delete', () => el(AlertDialog, { title: 'Delete?', keep: 'Keep', destroy: 'Delete', onKeep: noop, onDestroy: noop }) as React.ReactElement],
  ];
  it.each(cases)('CS2-11 %s on ios: opacity is STATE.pressedOpacity (0.7) pressed and 1 at rest', (_n, label, ui) => {
    render(<P os="ios">{ui()}</P>);
    expect(opacityAt(label, false)).toBe(1);
    expect(opacityAt(label, true)).toBe(0.7);
    expect(STATE.pressedOpacity).toBe(0.7);
  });
  it.each(cases)('CS2-11 %s on android: opacity stays 1 pressed', (_n, label, ui) => {
    render(<P os="android">{ui()}</P>);
    expect(opacityAt(label, true)).toBe(1);
  });
});

// ----------------------------------------------------------------------------------------------------------
describe('CS2-12 AddCard, AvatarTile, Avatar and ButtonGroup dim through pressedStyle', () => {
  const cases: Array<[string, string | RegExp, () => React.ReactElement]> = [
    ['AddCard', 'Add a photo', () => el(AddCard, { label: 'Add a photo', title: 'Add', icon, onPress: noop }) as React.ReactElement],
    ['AvatarTile', /^Family,/, () => el(AvatarTile, { name: 'Family', count: 3, avatars: ['Ann Lee', 'Bo Kim'], picked: false, onPress: noop, across: 2 }) as React.ReactElement],
    ['Avatar', 'Ann Lee', () => el(Avatar, { name: 'Ann Lee', onPress: noop }) as React.ReactElement],
    ['ButtonGroup item', 'One', () => el(ButtonGroup, { label: 'Pick', items: [{ key: 'a', label: 'One', onPress: noop }, { key: 'b', label: 'Two', onPress: noop }] }) as React.ReactElement],
  ];
  it.each(cases)('CS2-12 %s on ios: opacity 0.7 pressed, 1 at rest', (_n, label, ui) => {
    render(<P os="ios">{ui()}</P>);
    expect(opacityAt(label, false)).toBe(1);
    expect(opacityAt(label, true)).toBe(0.7);
  });
  it.each(cases)('CS2-12 %s on android: opacity stays 1 pressed', (_n, label, ui) => {
    render(<P os="android">{ui()}</P>);
    expect(opacityAt(label, true)).toBe(1);
  });
  it('CS2-12 a source scan of kit.tsx and components finds 0 style literals of 0.7', () => {
    const files = [path.join(SRC, 'kit.tsx'), ...fs.readdirSync(path.join(SRC, 'components')).filter((f) => f.endsWith('.tsx')).map((f) => path.join(SRC, 'components', f))];
    const bad = files.filter((f) => /opacity:[^,}]*\b0\.7\b/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f));
    expect(bad).toEqual([]);
  });
});

