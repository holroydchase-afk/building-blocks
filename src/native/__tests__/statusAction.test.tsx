// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-5.1..PP-5.11 StatusAction (SPEC-PORTED-PIECES). Written first (red) by qa-tdd, 2026-12-07.
//
// ===== CONTRACT for the engineer =====
// StatusAction({ label, tone: 'start' | 'stop' | 'neutral', onPress, icon?: ReactNode, busy?, disabled?, testID? }).
//   Pure helper at src/native/components/_internal/statusLook.ts (not exported from the package), tested below as a plain function:
//     statusLook(tone: string, c: Colors): { fill: string; ink: string }
//       'start' -> fill c.safe; 'neutral' -> fill c.accent, ink c.accentInk; 'stop' -> a calm fill that is a colour OF THE PALETTE
//       (one of Object.values(c)) and is NOT c.danger and NOT c.dangerText; an unknown tone behaves as 'neutral'. ink is whatever
//       gives >= 4.5:1 on the fill (the palette has no "on safe" token: pick c.ink/c.bg/accentInk by contrast, or add one).
//   Component: ONE Pressable `${testID}` (accessibilityRole button, accessibilityLabel = label, accessibilityState { disabled, busy }),
//   style backgroundColor = statusLook fill, borderRadius large enough for a circle, minWidth and minHeight 160 (a local constant, >= theme.minTarget),
//   NO fixed width/height (it grows at large text), alignItems/justifyContent center. The label is drawn as a Text `${testID}-label`
//   (color = ink, textAlign center, no numberOfLines) inside it. Icon: a ReactNode wrapped in `${testID}-icon`
//   (accessibilityElementsHidden, importantForAccessibility "no-hide-descendants", aria-hidden) ABOVE the label; with no icon there is no wrapper
//   at all. busy: an ActivityIndicator `${testID}-busy` takes the icon's place (also with no icon), state { busy: true }, presses call nothing,
//   label stays drawn and spoken, root width/height/minWidth/minHeight styles are the same as when not busy. disabled (or busy + disabled):
//   state { disabled: true }, backgroundColor extras.disabledFill, label color extras.disabledInk, presses call nothing. Pressed look via
//   pressedStyle (opacity 0.7, none when disabled or busy); no scale animation (no Animated call). Web: onKeyDown: Enter and " " call onPress
//   once (preventDefault), only when not disabled/busy; focused: style outlineStyle solid, outlineWidth 2, outlineOffset 2, outlineColor
//   extras.focusRing; blur or a phone draws none. testID defaults are used only in tests; the component works without a testID.
//   STATE_COVERAGE row `StatusAction` to add: { pressed: 'CS-1 via pressedStyle', disabled: 'CS-4', busy: 'CS-9', focus: 'CS-12 (own ring, not rendered)',
//   error: 'n/a: no error state' } (cells with IDs must cite a real CS test title).
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { contrast, StatusAction, STATE, ThemeProvider } from '..';
import { statusLook } from '../components/_internal/statusLook';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const asStyle = (s: unknown, pressed: boolean) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed }) : s) as never) ?? {}) as Record<string, number | string | undefined>;
const flat = (s: unknown) => asStyle(s, false);
const H = { includeHiddenElements: true };
const noop = () => {};
/** The Pressable itself: the host View only gets the resolved style, so the style function is read from the element that owns it. */
const pressable = () => screen.UNSAFE_getAllByProps({ testID: 'sa' }).find((x) => typeof x.props.style === 'function')!;
const btn = () => screen.getByTestId('sa', H);
const sa = (props: Record<string, unknown> = {}) => <P><StatusAction label="Clock in" tone="start" onPress={noop} testID="sa" {...props} /></P>;
const theme = () => require('../theme').buildTheme() as { c: Record<string, string>; extras: Record<string, string>; minTarget: number };
afterEach(() => { jest.restoreAllMocks(); });

describe('PP-5 pure helper (statusLook)', () => {
  it('PP-5.1 start uses the good token, neutral the accent', () => {
    const { c } = theme();
    expect(statusLook('start', c as never).fill).toBe(c.safe);
    expect(statusLook('neutral', c as never)).toEqual({ fill: c.accent, ink: c.accentInk });
  });
  it('PP-5.1 stop is a palette colour that is neither danger nor dangerText', () => {
    const { c } = theme();
    const { fill } = statusLook('stop', c as never);
    expect(Object.values(c)).toContain(fill);
    expect(fill).not.toBe(c.danger);
    expect(fill).not.toBe(c.dangerText);
  });
  it('PP-5.1 an unknown tone behaves as neutral', () => {
    const { c } = theme();
    expect(statusLook('banana', c as never)).toEqual(statusLook('neutral', c as never));
  });
  it('PP-5.10 ink is 4.5:1 on the fill for every tone', () => {
    const { c } = theme();
    for (const t of ['start', 'stop', 'neutral']) { const l = statusLook(t, c as never); expect(contrast(l.ink, l.fill)).toBeGreaterThanOrEqual(4.5); }
  });
});

describe('PP-5.1 role, name and tone fill', () => {
  it('PP-5.1 start is a button named by its label with the good-token fill', () => {
    const { c } = theme();
    render(sa());
    expect(screen.getByRole('button', { name: 'Clock in' })).toBe(btn());
    expect(btn().props.accessibilityLabel).toBe('Clock in');
    expect(flat(btn().props.style).backgroundColor).toBe(c.safe);
  });
  it('PP-5.1 neutral uses the accent; stop does not use danger', () => {
    const { c } = theme();
    render(sa({ tone: 'neutral' }));
    expect(flat(btn().props.style).backgroundColor).toBe(c.accent);
  });
  it('PP-5.1 stop fill is not c.danger and not c.dangerText', () => {
    const { c } = theme();
    render(sa({ tone: 'stop', label: 'Clock out' }));
    const fill = flat(btn().props.style).backgroundColor;
    expect(fill).not.toBe(c.danger);
    expect(fill).not.toBe(c.dangerText);
  });
});

eachTheme('PP-5.1 stop is never the danger colour in any of the 40 combos', () => <StatusAction label="Clock out" tone="stop" onPress={noop} testID="sa" />, (tree, th) => {
  const fill = flat(tree.getByTestId('sa', H).props.style).backgroundColor;
  expect(fill).not.toBe(th.c.danger);
  expect(fill).not.toBe(th.c.dangerText);
});

describe('PP-5.2 not colour alone', () => {
  it('PP-5.2 the label is drawn for every tone, and different labels draw different words', () => {
    const drawn = (tone: string, label: string) => { const r = render(sa({ tone, label })); const t = screen.getByTestId('sa-label', H).props.children; r.unmount(); return t; };
    expect(drawn('start', 'Clock in')).toBe('Clock in');
    expect(drawn('stop', 'Clock out')).toBe('Clock out');
    expect(drawn('neutral', 'Pause')).toBe('Pause');
  });
  it('PP-5.2 the drawn label equals the spoken name', () => {
    render(sa({ label: 'Clock out', tone: 'stop' }));
    expect(screen.getByText('Clock out', H)).toBeTruthy();
    expect(btn().props.accessibilityLabel).toBe('Clock out');
  });
});

describe('PP-5.3 pressing', () => {
  it('PP-5.3 one press calls onPress once', () => {
    const onPress = jest.fn();
    render(sa({ onPress }));
    fireEvent.press(btn());
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('PP-5.3 two presses in one tick call it twice while busy is false (the parent owns busy)', () => {
    const onPress = jest.fn();
    render(sa({ onPress }));
    fireEvent.press(btn());
    fireEvent.press(btn());
    expect(onPress).toHaveBeenCalledTimes(2);
  });
  it('PP-5.3 busy going false lets the press through again', () => {
    const onPress = jest.fn();
    const { rerender } = render(sa({ onPress, busy: true }));
    fireEvent.press(btn());
    rerender(sa({ onPress, busy: false }));
    fireEvent.press(btn());
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('PP-5.4 busy', () => {
  it('PP-5.4 state busy, 0 calls on two presses, label drawn and spoken unchanged', () => {
    const onPress = jest.fn();
    render(sa({ onPress, busy: true }));
    expect(btn().props.accessibilityState).toMatchObject({ busy: true });
    fireEvent.press(btn());
    fireEvent.press(btn());
    expect(onPress).not.toHaveBeenCalled();
    expect(btn().props.accessibilityLabel).toBe('Clock in');
    expect(screen.getByTestId('sa-label', H).props.children).toBe('Clock in');
  });
  it('PP-5.4 an indicator replaces the icon', () => {
    render(sa({ busy: true, icon: <Text>ICON</Text> }));
    expect(screen.getByTestId('sa-busy', H)).toBeTruthy();
    expect(screen.queryByText('ICON', H)).toBeNull();
  });
  it('PP-5.4 busy with no icon still shows the indicator; not busy shows none', () => {
    const a = render(sa({ busy: true })); expect(screen.getByTestId('sa-busy', H)).toBeTruthy(); a.unmount();
    render(sa());
    expect(screen.queryByTestId('sa-busy', H)).toBeNull();
  });
  it('PP-5.4 the size does not change when busy', () => {
    const pick = (s: Record<string, unknown>) => ({ w: s.width, h: s.height, mw: s.minWidth, mh: s.minHeight, r: s.borderRadius });
    const a = render(sa({ icon: <Text>I</Text> })); const idle = pick(flat(btn().props.style)); a.unmount();
    render(sa({ icon: <Text>I</Text>, busy: true }));
    expect(pick(flat(btn().props.style))).toEqual(idle);
  });
  it('PP-5.4 busy shows the label as words with Reduce Motion and starts no animation', () => {
    const loop = jest.spyOn(Animated, 'loop'); const timing = jest.spyOn(Animated, 'timing');
    render(<P reduceMotion><StatusAction label="Clock in" tone="start" onPress={noop} busy testID="sa" /></P>);
    expect(screen.getByText('Clock in', H)).toBeTruthy();
    expect(loop).not.toHaveBeenCalled(); expect(timing).not.toHaveBeenCalled();
  });
});

describe('PP-5.5 disabled', () => {
  it('PP-5.5 state disabled, disabled fill and ink, no press', () => {
    const { extras } = theme();
    const onPress = jest.fn();
    render(sa({ disabled: true, onPress }));
    expect(btn().props.accessibilityState).toMatchObject({ disabled: true });
    expect(flat(btn().props.style).backgroundColor).toBe(extras.disabledFill);
    expect(flat(screen.getByTestId('sa-label', H).props.style).color).toBe(extras.disabledInk);
    fireEvent.press(btn());
    expect(onPress).not.toHaveBeenCalled();
  });
  it('PP-5.5 busy and disabled together behave as disabled', () => {
    const { extras } = theme();
    const onPress = jest.fn();
    render(sa({ disabled: true, busy: true, onPress }));
    expect(btn().props.accessibilityState).toMatchObject({ disabled: true });
    expect(flat(btn().props.style).backgroundColor).toBe(extras.disabledFill);
    fireEvent.press(btn());
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('PP-5.6 icon slot', () => {
  it('PP-5.6 no icon: no icon wrapper, the label is centred', () => {
    render(sa());
    expect(screen.queryByTestId('sa-icon', H)).toBeNull();
    expect(flat(screen.getByTestId('sa-label', H).props.style).textAlign).toBe('center');
    expect(flat(btn().props.style).alignItems).toBe('center');
    expect(flat(btn().props.style).justifyContent).toBe('center');
  });
  it('PP-5.6 an icon is decoration: hidden from readers, and the name is only the label', () => {
    render(sa({ icon: <Text>PLAY</Text> }));
    const w = screen.getByTestId('sa-icon', H);
    expect(w.props.accessibilityElementsHidden).toBe(true);
    expect(w.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(w.props['aria-hidden']).toBe(true);
    expect(btn().props.accessibilityLabel).toBe('Clock in');
    expect(screen.queryByLabelText(/PLAY/)).toBeNull();
  });
  it('PP-5.6 the icon is drawn above the label', () => {
    const tree = render(sa({ icon: <Text>PLAY</Text> }));
    const ids = tree.root.findAll((n) => typeof n.type === 'string' && !!n.props.testID).map((n) => String(n.props.testID));
    expect(ids.indexOf('sa-icon')).toBeLessThan(ids.indexOf('sa-label'));
  });
});

describe('PP-5.7 pressed look, no scale animation', () => {
  it('PP-5.7 pressed is opacity 0.7 through pressedStyle; at rest 1', () => {
    render(sa());
    expect(asStyle(pressable().props.style, true).opacity).toBe(STATE.pressedOpacity);
    expect(asStyle(pressable().props.style, false).opacity).toBe(1);
  });
  it('PP-5.7 no pressed look while busy or disabled', () => {
    const a = render(sa({ busy: true })); expect(asStyle(pressable().props.style, true).opacity).toBe(1); a.unmount();
    render(sa({ disabled: true }));
    expect(asStyle(pressable().props.style, true).opacity).toBe(1);
  });
  it('PP-5.7 pressing starts no animation and sets no transform', () => {
    const spring = jest.spyOn(Animated, 'spring'); const timing = jest.spyOn(Animated, 'timing');
    render(sa());
    fireEvent(btn(), 'pressIn');
    expect(spring).not.toHaveBeenCalled(); expect(timing).not.toHaveBeenCalled();
    expect(asStyle(pressable().props.style, true).transform).toBeUndefined();
  });
});

describe('PP-5.8 web: ring, Enter and Space', () => {
  const web = (props: Record<string, unknown> = {}) => <P os="web"><StatusAction label="Clock in" tone="start" onPress={noop} testID="sa" {...props} /></P>;
  const kd = (k: string) => { const preventDefault = jest.fn(); fireEvent(btn(), 'keyDown', { key: k, nativeEvent: { key: k }, preventDefault }); return preventDefault; };
  it('PP-5.8 a focused button draws a 2 wide solid outline offset 2 in the focus-ring colour; blur removes it', () => {
    const { extras } = require('../theme').buildTheme({ os: 'web' }) as { extras: Record<string, string> };
    render(web());
    expect(flat(btn().props.style).outlineWidth).toBeUndefined();
    fireEvent(btn(), 'focus');
    const s = flat(btn().props.style);
    expect(s.outlineStyle).toBe('solid');
    expect(s.outlineWidth).toBe(2);
    expect(s.outlineOffset).toBe(2);
    expect(s.outlineColor).toBe(extras.focusRing);
    fireEvent(btn(), 'blur');
    expect(flat(btn().props.style).outlineWidth).toBeUndefined();
  });
  it('PP-5.8 phones draw no ring', () => {
    render(sa());
    fireEvent(btn(), 'focus');
    expect(flat(btn().props.style).outlineWidth).toBeUndefined();
  });
  it.each([['Enter'], [' ']])('PP-5.8 key %p presses it once', (k) => {
    const onPress = jest.fn();
    render(web({ onPress }));
    const stop = kd(k);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalled();
  });
  it('PP-5.8 other keys do nothing and are not swallowed', () => {
    const onPress = jest.fn();
    render(web({ onPress }));
    for (const k of ['a', 'Tab', 'Escape', 'ArrowDown']) expect(kd(k)).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
  });
  it.each([['busy'], ['disabled']])('PP-5.8 Enter does nothing while %s', (flag) => {
    const onPress = jest.fn();
    render(web({ onPress, [flag]: true }));
    kd('Enter');
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('PP-5.9 size and wrapping', () => {
  it('PP-5.9 at 200 percent text a long label wraps, the circle grows (min sizes, no fixed size) and nothing is truncated', () => {
    const { minTarget } = theme();
    const tree = render(<P fontScale={2}><StatusAction label="Clock out of the job" tone="stop" onPress={noop} testID="sa" /></P>);
    const s = flat(btn().props.style);
    expect(Number(s.minWidth)).toBeGreaterThanOrEqual(160);
    expect(Number(s.minHeight)).toBeGreaterThanOrEqual(160);
    expect(Number(s.minWidth)).toBeGreaterThanOrEqual(minTarget);
    expect(s.width).toBeUndefined();
    expect(s.height).toBeUndefined();
    expect(Number(s.borderRadius)).toBeGreaterThanOrEqual(80);
    const label = screen.getByTestId('sa-label', H);
    expect(label.props.numberOfLines).toBeUndefined();
    expect(label.props.ellipsizeMode).toBeUndefined();
    expect(screen.getByText('Clock out of the job', H)).toBeTruthy();
    expectTargets(tree, minTarget);
    expectLabelled(tree);
    expectScalable(tree);
  });
});

for (const tone of ['start', 'stop', 'neutral'] as const) {
  eachTheme(`PP-5.10 StatusAction ${tone}: ink on the fill 4.5:1, focus ring 3:1 on page`, () => <StatusAction label="Clock in" tone={tone} onPress={noop} testID="sa" />, (tree, th) => {
    const fill = flat(tree.getByTestId('sa', H).props.style).backgroundColor as string;
    const ink = flat(tree.getByTestId('sa-label', H).props.style).color as string;
    expect(contrast(ink, fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(th.extras.focusRing, th.c.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(th.extras.focusRing, th.c.surface)).toBeGreaterThanOrEqual(3);
    expectLabelled(tree);
    expectScalable(tree);
    expectTargets(tree, th.minTarget);
  });
}

describe('PP-5.11 shipping', () => {
  it('PP-5.11 StatusAction is exported from the entry', () => {
    expect(typeof (require('..') as Record<string, unknown>).StatusAction).toBe('function');
  });
});
