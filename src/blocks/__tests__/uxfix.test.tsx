// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UXR-R1, UXR-R2, UXR-R6, UXR-R7 (docs/runs/2026-12-04-ux-reviewer-blocks.md). Written first (red) by qa-tdd, 2026-12-04.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { contrast, ThemeProvider, useTheme } from '../../native';
import { COMBOS, expectTargets } from './modes';
import { flat, mount, SAMPLE, type Props } from './helpers';

const P = ThemeProvider as unknown as React.ComponentType<Props>;
const palette = (c: (typeof COMBOS)[number]) => {
  let pal: Record<string, string> = {};
  const Probe = () => { pal = useTheme().c as unknown as Record<string, string>; return null; };
  render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast}><Probe /></P>).unmount();
  return pal;
};
const SETTINGS_DELETE: Props = { sections: [], footerAction: { label: 'Delete account', confirm: { title: 'Delete account?', body: 'This cannot be undone.', cancel: 'Cancel', confirm: 'Delete' }, onConfirm: () => {} } };

describe('UXR-R1 SignInForm email and password boxes have a 3:1 edge against the page (all 40 sets)', () => {
  it.each(COMBOS.map((c) => [c.label, c] as const))('UXR-R1 both inputs draw an edge at 3:1 against the page: %s', (_l, c) => {
    // Field's own `strongLine` only draws an underline rule, so the block may use that or a 1 pt outline; either way the edge is read from the input's own style.
    const pal = palette(c); // before the tree: a probe's unmount would otherwise clear `screen`
    const tree = render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{React.createElement(require('..').SignInForm, { onSubmit: () => {} })}</P>);
    const inputs = tree.root.findAll((n) => (n.type as unknown) === 'TextInput');
    expect(inputs.length).toBe(2);
    const weak = inputs.map((n) => {
      const s = flat(n.props.style);
      const edge = [s.borderColor, s.borderBottomColor].filter((x) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x as string)) as string[];
      const w = Math.max(Number(s.borderWidth ?? 0), Number(s.borderBottomWidth ?? 0));
      return `${String(n.props.accessibilityLabel)}: width ${w}, ratio ${edge.length && w >= 1 ? Math.min(...edge.map((e) => contrast(e, pal.bg!))).toFixed(2) : 'none'}`;
    }).filter((r) => /ratio none/.test(r) || Number(r.split('ratio ')[1]) < 3);
    expect(weak).toEqual([]);
    tree.unmount();
  });
});

describe('UXR-R2 SettingsList Delete account with confirm is not the filled danger button', () => {
  it.each(COMBOS.map((c) => [c.label, c] as const))('UXR-R2 secondary look, danger ink at 4.5:1, 44 pt: %s', (_l, c) => {
    const pal = palette(c); // before the tree: a probe's unmount would otherwise clear `screen`
    const tree = render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{React.createElement(require('..').SettingsList, SETTINGS_DELETE)}</P>);
    const b = screen.getByRole('button', { name: 'Delete account' });
    const bg = String(flat(b.props.style).backgroundColor);
    expect(bg.toLowerCase()).not.toBe(pal.danger!.toLowerCase());
    const word = tree.root.findAll((n) => (n.type as unknown) === 'Text' && n.props.children === 'Delete account')[0]!;
    const ink = String(flat(word.props.style).color);
    expect(ink.toLowerCase()).toBe(pal.dangerText!.toLowerCase());
    const surfaces = [pal.bg!, pal.surface!, pal.fill!];
    const under = /^#[0-9a-f]{6}$/i.test(bg) ? [bg, ...surfaces] : surfaces;
    expect(Math.max(...under.map((k) => contrast(ink, k)))).toBeGreaterThanOrEqual(4.5);
    expectTargets(tree, 44);
    tree.unmount();
  });
  it('UXR-R2 the confirm dialog still carries the filled danger button', () => {
    mount('SettingsList', SETTINGS_DELETE);
    const { fireEvent } = require('@testing-library/react-native');
    fireEvent.press(screen.getByText('Delete account'));
    const del = screen.getByRole('button', { name: /^Delete$/ });
    expect(String(flat(del.props.style).backgroundColor).toLowerCase()).not.toBe('transparent');
  });
});

describe('UXR-R6 SignInForm error banner title', () => {
  it('UXR-R6 the default banner title is not the generic word "Problem"', () => {
    mount('SignInForm', { ...SAMPLE.SignInForm });
    expect(screen.getByText('Wrong email or password')).toBeTruthy();
    expect(screen.queryByText('Problem')).toBeNull();
  });
});

describe('UXR-R7 SignInForm has a 200-character email story (BLK-18 manual item)', () => {
  it('UXR-R7 a story exports a form whose email field holds 200 characters', () => {
    const stories = require('../stories/SignInForm.stories') as Record<string, { render?: () => React.ReactElement }>;
    const lens = Object.entries(stories).filter(([k, v]) => k !== 'default' && v.render).map(([k, v]) => {
      const tree = render(<P>{v.render!()}</P>);
      const len = String(tree.root.findAll((n) => (n.type as unknown) === 'TextInput' && n.props.accessibilityLabel === 'Email')[0]?.props.value ?? '').length;
      tree.unmount();
      return [k, len] as const;
    });
    expect(lens.some(([, n]) => n === 200)).toBe(true);
  });
});
