// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-FIX-5..A11Y-FIX-8 (docs/product/A11Y-CODE-FOLLOWUPS.md, P1, web keyboard and focus). Written first (red) by qa-tdd,
// 2026-12-15. Every check runs on the web (ThemeProvider os="web") in all 40 theme, mode and contrast combinations, and
// the phones are checked to stay as they were.
//   A11Y-FIX-5 SwipeableRow action buttons: the focus ring contrasts 3:1 with the button's own fill (accent or danger).
//   A11Y-FIX-6 Switch: Space toggles exactly once (preventDefault), Enter is left to the press, disabled and busy ignore
//              keys, and the web draws no native switch (whose hidden checkbox was a second Tab stop).
//   A11Y-FIX-7 Tabs, segmented: the focus outline on the filled active pill contrasts 3:1 with the accent.
//   A11Y-FIX-8 StepScale: a focused row (selected or not) shows an indicator that differs from its unfocused look,
//              contrasts 3:1 with the page, and does not change the row's size.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Switch as RNSwitch } from 'react-native';
import { contrast, StepScale, SwipeableRow, Switch, Tabs, ThemeProvider } from '..';
import { buildTheme } from '../theme';
import { switchColors } from '../tokensExtra';
import { COMBOS, type Combo } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type Style = Record<string, unknown>;
const flat = (s: unknown, pressed = false): Style =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed }) : s) as never) ?? {}) as Style;
const noop = () => {};
const HEX = /^#[0-9a-f]{6}$/i;
/** Contrast of two colours, 0 when either is missing, clear or not a plain hex colour. */
const ratio = (a: unknown, b: unknown): number => (typeof a === 'string' && typeof b === 'string' && HEX.test(a) && HEX.test(b) ? contrast(a, b) : 0);
const web = (combo: Combo, ui: React.ReactElement) =>
  render(<P os="web" theme={combo.theme} dark={combo.dark} highContrast={combo.highContrast}>{ui}</P>);
const themeOf = (combo: Combo, os = 'web') => buildTheme({ os: os as 'web', theme: combo.theme, dark: combo.dark, highContrast: combo.highContrast });
/** The drawn track and thumb sit inside the switch's hidden (decorative) box, so queries must include hidden elements. */
const HIDDEN = { includeHiddenElements: true } as const;
const ALL = COMBOS.map((c) => [c.label, c] as const);
type KeyArg = { key: string; nativeEvent: { key: string; repeat?: boolean }; repeat?: boolean; preventDefault: jest.Mock };
const keyEvent = (key: string, repeat = false): KeyArg => ({ key, nativeEvent: { key, ...(repeat ? { repeat } : null) }, ...(repeat ? { repeat } : null), preventDefault: jest.fn() });

// ---------- A11Y-FIX-5 SwipeableRow action buttons ----------
describe('A11Y-FIX-5 SwipeableRow: a focused action button shows a ring that contrasts 3:1 with its own fill (web)', () => {
  const actions = [{ label: 'Archive', onPress: noop }, { label: 'Delete', onPress: noop, tone: 'danger' as const }];
  it.each(ALL)('A11Y-FIX-5 %s: accent and danger buttons, focused ring 3:1 on the fill and visibly different from rest', (_l, combo) => {
    const t = web(combo, <SwipeableRow actions={actions} testID="sw"><></></SwipeableRow>);
    fireEvent.press(t.getByTestId('sw-more'));
    const bad: string[] = [];
    for (const i of [0, 1]) {
      const id = `sw-action-${i}`;
      const rest = flat(t.getByTestId(id).props.style);
      fireEvent(t.getByTestId(id), 'focus');
      const on = flat(t.getByTestId(id).props.style);
      const fill = on.backgroundColor;
      if (!(Number(on.borderWidth) >= 2)) bad.push(`${id} focused border ${String(on.borderWidth)} wide`);
      if (on.borderWidth !== rest.borderWidth) bad.push(`${id} border width changes on focus (${String(rest.borderWidth)} -> ${String(on.borderWidth)})`);
      if (!(ratio(on.borderColor, fill) >= 3)) bad.push(`${id} ring ${String(on.borderColor)} on fill ${String(fill)} is ${ratio(on.borderColor, fill).toFixed(2)}:1`);
      if (on.borderColor === rest.borderColor) bad.push(`${id} looks the same focused and at rest`);
      fireEvent(t.getByTestId(id), 'blur');
      if (flat(t.getByTestId(id).props.style).borderColor !== rest.borderColor) bad.push(`${id} keeps the ring after blur`);
    }
    t.unmount();
    expect(bad).toEqual([]);
  });
  it('A11Y-FIX-5 on iPhone a focused action button draws no ring (unchanged)', () => {
    const t = render(<P os="ios"><SwipeableRow actions={actions} showMore testID="sw"><></></SwipeableRow></P>);
    fireEvent.press(t.getByTestId('sw-more'));
    for (const i of [0, 1]) {
      const before = flat(t.getByTestId(`sw-action-${i}`).props.style);
      fireEvent(t.getByTestId(`sw-action-${i}`), 'focus');
      expect(flat(t.getByTestId(`sw-action-${i}`).props.style)).toEqual(before);
    }
  });
});

// ---------- A11Y-FIX-6 Switch on the web ----------
describe('A11Y-FIX-6 Switch: Space on the web', () => {
  const sw = (props: Partial<React.ComponentProps<typeof Switch>> = {}, os = 'web') => {
    const onValueChange = jest.fn();
    render(<P os={os}><Switch label="Alerts" value={false} onValueChange={onValueChange} testID="sw" {...props} /></P>);
    return onValueChange;
  };
  const press = (k: KeyArg) => {
    const h = screen.getByTestId('sw').props.onKeyDown as ((e: KeyArg) => void) | undefined;
    expect(typeof h).toBe('function');
    act(() => { h?.(k); });
  };
  it('A11Y-FIX-6 Space toggles exactly once and stops the page from scrolling', () => {
    const onValueChange = sw();
    const k = keyEvent(' ');
    press(k);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(true);
    expect(k.preventDefault).toHaveBeenCalled();
  });
  it('A11Y-FIX-6 Space on an On switch turns it Off', () => {
    const onValueChange = sw({ value: true });
    press(keyEvent(' '));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(false);
  });
  it('A11Y-FIX-6 the old "Spacebar" key name also toggles once', () => {
    const onValueChange = sw();
    press(keyEvent('Spacebar'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
  it('A11Y-FIX-6 a held Space (key repeat) does not toggle again, and still does not scroll', () => {
    const onValueChange = sw();
    const k = keyEvent(' ', true);
    press(k);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(k.preventDefault).toHaveBeenCalled();
  });
  it('A11Y-FIX-6 Enter is left to the press (the key handler does not toggle it a second time) and a press still toggles once', () => {
    const onValueChange = sw();
    const k = keyEvent('Enter');
    press(k);
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('sw'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
  it('A11Y-FIX-6 other keys (Tab, a letter) do nothing and are not swallowed', () => {
    const onValueChange = sw();
    for (const key of ['Tab', 'a', 'ArrowRight']) {
      const k = keyEvent(key);
      press(k);
      expect(k.preventDefault).not.toHaveBeenCalled();
    }
    expect(onValueChange).not.toHaveBeenCalled();
  });
  it('A11Y-FIX-6 a disabled switch ignores Space', () => {
    const onValueChange = sw({ disabled: true });
    press(keyEvent(' '));
    expect(onValueChange).not.toHaveBeenCalled();
  });
  it('A11Y-FIX-6 a busy switch ignores Space', () => {
    const onValueChange = sw({ busy: true });
    press(keyEvent(' '));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('A11Y-FIX-6 Switch: one Tab stop on the web', () => {
  it('A11Y-FIX-6 the web draws no native switch (its hidden checkbox input was a second Tab stop) and nothing inside is a control', () => {
    const t = render(<P os="web"><Switch label="Alerts" value onValueChange={noop} testID="sw" /></P>);
    expect(t.UNSAFE_queryAllByType(RNSwitch)).toHaveLength(0);
    const controls = t.root.findAll((n) => typeof n.type === 'string' && (n.props.accessibilityRole === 'switch' || n.props.role === 'switch' || n.props.role === 'checkbox' || n.props.accessibilityRole === 'checkbox'));
    expect(controls).toHaveLength(1);
    const focusable = t.root.findAll((n) => typeof n.type === 'string' && (n.props.focusable === true || (typeof n.props.tabIndex === 'number' && n.props.tabIndex >= 0)));
    expect(focusable.filter((n) => n.props.testID !== 'sw')).toHaveLength(0);
  });
  it.each(ALL)('A11Y-FIX-6 %s: the web track and thumb use switchColors (thumb 3:1 on the track, track 3:1 on the page), on and off', (_l, combo) => {
    const theme = themeOf(combo);
    const want = switchColors(theme.c, combo.dark);
    const bad: string[] = [];
    for (const value of [true, false]) {
      const t = web(combo, <Switch label="Alerts" value={value} onValueChange={noop} testID="sw" />);
      const track = t.queryByTestId('sw-track', HIDDEN);
      const thumb = t.queryByTestId('sw-thumb', HIDDEN);
      if (!track || !thumb) { bad.push(`${value ? 'on' : 'off'}: no sw-track / sw-thumb drawn`); t.unmount(); continue; }
      const tr = flat(track.props.style).backgroundColor;
      const th = flat(thumb.props.style).backgroundColor;
      if (tr !== (value ? want.on : want.off)) bad.push(`${value ? 'on' : 'off'} track ${String(tr)}`);
      if (th !== want.thumb) bad.push(`thumb ${String(th)}`);
      if (!(ratio(th, tr) >= 3)) bad.push(`${value ? 'on' : 'off'} thumb on track ${ratio(th, tr).toFixed(2)}:1`);
      if (!(ratio(tr, theme.c.bg) >= 3)) bad.push(`${value ? 'on' : 'off'} track on page ${ratio(tr, theme.c.bg).toFixed(2)}:1`);
      t.unmount();
    }
    expect(bad).toEqual([]);
  });
  it('A11Y-FIX-6 on and off look different on the web: the thumb sits at opposite ends', () => {
    const at = (value: boolean) => {
      const t = render(<P os="web"><Switch label="Alerts" value={value} onValueChange={noop} testID="sw" /></P>);
      const s = flat(t.getByTestId('sw-track', HIDDEN).props.style);
      t.unmount();
      return s.justifyContent ?? s.alignItems;
    };
    expect(at(true)).not.toEqual(at(false));
  });
  it('A11Y-FIX-6 the web switch keeps the minTarget control box, and busy still shows the spinner in place of it', () => {
    const { minTarget } = buildTheme({ os: 'web' });
    const t = render(<P os="web"><Switch label="Alerts" value onValueChange={noop} testID="sw" /></P>);
    expect(Number(flat(t.getByTestId('sw').props.style).minHeight)).toBeGreaterThanOrEqual(minTarget);
    t.unmount();
    const b = render(<P os="web"><Switch label="Alerts" value busy onValueChange={noop} testID="sw" /></P>);
    expect(b.queryByTestId('sw-track', HIDDEN)).toBeNull();
  });
  it('A11Y-FIX-6 iPhone and Android still draw the native switch and add no key handler', () => {
    for (const os of ['ios', 'android']) {
      const t = render(<P os={os}><Switch label="Alerts" value onValueChange={noop} testID="sw" /></P>);
      expect(t.UNSAFE_queryAllByType(RNSwitch)).toHaveLength(1);
      expect(t.getByTestId('sw').props.onKeyDown).toBeUndefined();
      t.unmount();
    }
  });
});

// ---------- A11Y-FIX-7 Tabs segmented ----------
describe('A11Y-FIX-7 Tabs: the web focus outline on the filled active segmented tab contrasts 3:1 with the accent', () => {
  const TABS = [{ key: 'a', label: 'First' }, { key: 'b', label: 'Second' }];
  it.each(ALL)('A11Y-FIX-7 %s', (_l, combo) => {
    const theme = themeOf(combo);
    const bad: string[] = [];
    for (const variant of ['segmented', 'underline'] as const) {
      const t = web(combo, <Tabs testID="t" tabs={TABS} value="a" onChange={noop} variant={variant} />);
      for (const key of ['a', 'b']) {
        const id = `t-tab-${key}`;
        fireEvent(t.getByTestId(id), 'focus');
        const s = flat(t.getByTestId(id).props.style);
        const filled = variant === 'segmented' && key === 'a';
        const behind = filled ? theme.c.accent : theme.c.bg;
        if (s.outlineStyle !== 'solid' || !(Number(s.outlineWidth) >= 2)) bad.push(`${variant} ${key}: no solid 2 wide outline`);
        if (filled && !(ratio(s.outlineColor, behind) >= 3)) bad.push(`${variant} ${key}: outline ${String(s.outlineColor)} on accent ${behind} is ${ratio(s.outlineColor, behind).toFixed(2)}:1`);
        if (!filled && s.outlineColor !== theme.extras.focusRing) bad.push(`${variant} ${key}: outline ${String(s.outlineColor)} is not the focus ring ${theme.extras.focusRing}`);
        fireEvent(t.getByTestId(id), 'blur');
      }
      t.unmount();
    }
    expect(bad).toEqual([]);
  });
  it('A11Y-FIX-7 phones draw no outline on a focused segmented tab (unchanged)', () => {
    render(<P os="ios"><Tabs testID="t" tabs={TABS} value="a" onChange={noop} variant="segmented" /></P>);
    fireEvent(screen.getByTestId('t-tab-a'), 'focus');
    expect(flat(screen.getByTestId('t-tab-a').props.style).outlineWidth).toBeUndefined();
  });
});

// ---------- A11Y-FIX-8 StepScale ----------
describe('A11Y-FIX-8 StepScale: a focused row looks different from its unfocused self, 3:1 on the page, same size (web)', () => {
  const STEPS = [{ key: 'a', label: 'Low' }, { key: 'b', label: 'Medium', description: 'Some' }, { key: 'c', label: 'High' }];
  /** The focus indicator: an outline outside the row in a 3:1 colour against the page, or a border that changed to a colour
   *  3:1 against both the old border and the row's fill. Returns why not, or null. */
  const indicator = (rest: Style, on: Style, page: string): string | null => {
    const outline = Number(on.outlineWidth ?? 0) >= 2 && on.outlineStyle === 'solid' && Number(on.outlineOffset ?? 0) >= 0
      && ratio(on.outlineColor, page) >= 3 && rest.outlineWidth !== on.outlineWidth;
    const fill = typeof on.backgroundColor === 'string' && HEX.test(on.backgroundColor) ? on.backgroundColor : page;
    const border = on.borderColor !== rest.borderColor && ratio(on.borderColor, rest.borderColor) >= 3 && ratio(on.borderColor, fill) >= 3;
    return outline || border ? null : `no visible change: border ${String(rest.borderColor)} -> ${String(on.borderColor)}, outline ${String(on.outlineColor)} ${String(on.outlineWidth)}`;
  };
  it.each(ALL)('A11Y-FIX-8 %s: selected and unselected rows', (_l, combo) => {
    const theme = themeOf(combo);
    const t = web(combo, <StepScale label="Level" steps={STEPS} value="b" onChange={noop} testID="s" />);
    const bad: string[] = [];
    for (const key of ['b', 'c']) {
      const id = `s-row-${key}`;
      const rest = flat(t.getByTestId(id).props.style);
      fireEvent(t.getByTestId(id), 'focus');
      const on = flat(t.getByTestId(id).props.style);
      const why = indicator(rest, on, theme.c.bg);
      if (why) bad.push(`${key === 'b' ? 'selected' : 'unselected'}: ${why}`);
      if (on.borderWidth !== rest.borderWidth) bad.push(`${key}: border width ${String(rest.borderWidth)} -> ${String(on.borderWidth)} changes the row's size`);
      for (const p of ['padding', 'paddingVertical', 'paddingHorizontal', 'minHeight', 'margin']) if (on[p] !== rest[p]) bad.push(`${key}: ${p} changes on focus`);
      fireEvent(t.getByTestId(id), 'blur');
      const back = flat(t.getByTestId(id).props.style);
      if (back.borderColor !== rest.borderColor || back.outlineWidth !== rest.outlineWidth) bad.push(`${key}: does not return to its rest look after blur`);
    }
    t.unmount();
    expect(bad).toEqual([]);
  });
  it('A11Y-FIX-8 on iPhone focusing a row changes nothing (unchanged)', () => {
    render(<P os="ios"><StepScale label="Level" steps={STEPS} value="b" onChange={noop} testID="s" /></P>);
    for (const key of ['b', 'c']) {
      const before = flat(screen.getByTestId(`s-row-${key}`).props.style);
      fireEvent(screen.getByTestId(`s-row-${key}`), 'focus');
      expect(flat(screen.getByTestId(`s-row-${key}`).props.style)).toEqual(before);
    }
  });
});
