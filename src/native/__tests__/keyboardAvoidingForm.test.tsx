// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-22.1..CG-22.3 KeyboardAvoidingForm (SPEC-COMPONENT-GAPS batch P9). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// KeyboardAvoidingForm({ children, footer?, scroll? = true, testID? }) in src/native/components/KeyboardAvoidingForm.tsx.
//   Root: core KeyboardAvoidingView (testID) with behavior 'padding' on iOS and 'height' on every other OS, style flex 1.
//   scroll true: inside it a core ScrollView (keyboardShouldPersistTaps 'handled', never scrollEnabled false, contentContainerStyle with
//   no fixed height or maxHeight, so contents scroll at any text size) holds the children. scroll false: a plain View holds them (no ScrollView).
//   The footer is a SIBLING after the scroll area, inside the avoiding view and never inside the ScrollView, so it rides above the keyboard.
//   When the keyboard shows (Keyboard 'keyboardDidShow') the focused text input (TextInput.State.currentlyFocusedInput()) is measured
//   relative to the scroll content (measureLayout) and the ScrollView scrollTo({ y }) puts it in view: y no more than the input's top and
//   no less than its top minus its height minus one SPACE.xl; animated unless Reduce Motion. The listener is removed on unmount.
//   The footer's wrapper View has testID `${testID}-footer`, no flex and no absolute position.
//   No new roles; children keep their order (footer last).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { Field, KeyboardAvoidingForm, ThemeProvider, useTyping } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
type N = { parent: N | null; props: Record<string, unknown>; type: unknown; children: unknown[]; findAll: (f: (n: N) => boolean) => N[] };
const asOS = (os: string) => jest.replaceProperty(Platform, 'OS', os as never);
const tall = StyleSheet.create({ t: { minHeight: 44 } });
afterEach(() => { jest.restoreAllMocks(); });

eachTheme('CG-22 KeyboardAvoidingForm renders children and footer in every theme with labels and targets', () => (
  <KeyboardAvoidingForm testID="form" footer={<Text accessibilityLabel="Save" accessibilityRole="button" style={tall.t}>Save</Text>}>
    <Field label="Name" value="" onChangeText={() => {}} />
  </KeyboardAvoidingForm>
), (tree) => {
  expect(tree.getByLabelText('Name')).toBeTruthy();
  expect(tree.getByText('Save')).toBeTruthy();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, 44);
});

describe('CG-22.1 wraps children in an avoiding view with the right behavior per OS', () => {
  it.each([['ios', 'padding'], ['android', 'height'], ['web', 'height']] as const)('%s uses %s', (os, behavior) => {
    asOS(os);
    render(<P><KeyboardAvoidingForm testID="form"><Text>Body</Text></KeyboardAvoidingForm></P>);
    const kav = screen.UNSAFE_getByType(KeyboardAvoidingView);
    expect(kav.props.behavior).toBe(behavior);
    expect(kav.props.testID).toBe('form');
    expect(flat(kav.props.style).flex).toBe(1);
  });
  it('the children are inside the avoiding view, in order, with the footer after them', () => {
    render(<P><KeyboardAvoidingForm footer={<Text>Footer</Text>}><Text>One</Text><Text>Two</Text></KeyboardAvoidingForm></P>);
    const kav = screen.UNSAFE_getByType(KeyboardAvoidingView) as unknown as N;
    const order = kav.findAll((n) => n.type === 'Text').map((t) => (t.children as unknown[]).join(''));
    expect(order).toEqual(['One', 'Two', 'Footer']);
  });
  it('scroll false renders no ScrollView and keeps children and footer', () => {
    render(<P><KeyboardAvoidingForm scroll={false} footer={<Text>Footer</Text>}><Text>One</Text></KeyboardAvoidingForm></P>);
    expect(screen.UNSAFE_queryByType(ScrollView)).toBeNull();
    expect(screen.getByText('One')).toBeTruthy();
    expect(screen.getByText('Footer')).toBeTruthy();
  });
  it('scroll defaults to true and taps reach buttons while a field is focused', () => {
    render(<P><KeyboardAvoidingForm><Text>One</Text></KeyboardAvoidingForm></P>);
    const sv = screen.UNSAFE_getByType(ScrollView);
    expect(sv.props.keyboardShouldPersistTaps).toBe('handled');
  });
  it('no footer renders nothing extra', () => {
    render(<P><KeyboardAvoidingForm><Text>One</Text></KeyboardAvoidingForm></P>);
    expect(screen.queryByText('Footer')).toBeNull();
  });
});

describe('CG-22.2 the footer stays above the keyboard', () => {
  it('the footer is outside the ScrollView, so it is not scrolled away and the avoiding view lifts it', () => {
    render(<P><KeyboardAvoidingForm footer={<Text>Footer</Text>}><Text>One</Text></KeyboardAvoidingForm></P>);
    const sv = screen.UNSAFE_getByType(ScrollView) as unknown as N;
    expect(sv.findAll((n) => n.type === 'Text' && (n.children as unknown[]).join('') === 'Footer')).toHaveLength(0);
    let p = screen.getByText('Footer') as unknown as N | null; let inKav = false;
    while (p) { if ((p.type as unknown) === KeyboardAvoidingView) inKav = true; p = p.parent; }
    expect(inKav).toBe(true);
  });
  it('a keyboard of any height shrinks only the scroll area: the scroll area flexes and the footer has no fixed offset', () => {
    render(<P><KeyboardAvoidingForm testID="form" footer={<Text>Footer</Text>}><Text>One</Text></KeyboardAvoidingForm></P>);
    const sv = screen.UNSAFE_getByType(ScrollView);
    expect(flat(sv.props.style).flex).toBe(1);
    const s = flat(screen.getByTestId('form-footer').props.style);
    expect(s.position).not.toBe('absolute');
    expect(s.flex).toBeUndefined();
  });
  it('when the keyboard shows, the focused field is scrolled into view (simulated keyboard)', () => {
    let show: (() => void) | undefined; const remove = jest.fn();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: () => void) => { if (name === 'keyboardDidShow') show = fn; return { remove }; }) as never);
    const field = { measureLayout: (_rel: unknown, ok: (x: number, y: number, w: number, h: number) => void) => ok(0, 700, 300, 48) };
    (TextInput as unknown as { State: Record<string, unknown> }).State.currentlyFocusedInput = () => field;
    const { unmount } = render(<P><KeyboardAvoidingForm><Text>One</Text></KeyboardAvoidingForm></P>);
    const inst = screen.UNSAFE_getByType(ScrollView).instance as { scrollTo?: (o: { y: number }) => void };
    const scrollTo = jest.fn(); inst.scrollTo = scrollTo;
    expect(show).toBeDefined();
    act(() => { show?.(); });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    const y = (scrollTo.mock.calls[0] as [{ y: number }])[0].y;
    expect(y).toBeLessThanOrEqual(700);
    expect(y).toBeGreaterThanOrEqual(700 - 48 - 32);
    unmount();
    expect(remove).toHaveBeenCalled();
  });
  it('a keyboard showing with no focused field does nothing', () => {
    let show: (() => void) | undefined;
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: () => void) => { if (name === 'keyboardDidShow') show = fn; return { remove: () => {} }; }) as never);
    (TextInput as unknown as { State: Record<string, unknown> }).State.currentlyFocusedInput = () => null;
    render(<P><KeyboardAvoidingForm><Text>One</Text></KeyboardAvoidingForm></P>);
    const inst = screen.UNSAFE_getByType(ScrollView).instance as { scrollTo?: (o: { y: number }) => void };
    const scrollTo = jest.fn(); inst.scrollTo = scrollTo;
    expect(() => act(() => { show?.(); })).not.toThrow();
    expect(scrollTo).not.toHaveBeenCalled();
  });
  it('works with useTyping: focusing a Field inside reports typing, blur ends it', () => {
    jest.useFakeTimers();
    let typing = false;
    function Probe() { typing = useTyping(); return null; }
    render(<P><KeyboardAvoidingForm><Field label="Name" value="" onChangeText={() => {}} /><Probe /></KeyboardAvoidingForm></P>);
    expect(typing).toBe(false);
    act(() => { fireEvent(screen.getByLabelText('Name'), 'focus'); });
    expect(typing).toBe(true);
    act(() => { fireEvent(screen.getByLabelText('Name'), 'blur'); jest.advanceTimersByTime(400); });
    expect(typing).toBe(false);
    jest.useRealTimers();
  });
});

describe('CG-22.3 contents still scroll at 200 percent text', () => {
  const withFontScale = (fontScale: number) => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
  };
  it.each([[1], [2]])('at font scale %s the ScrollView is scrollable and its content has no fixed height', (fs) => {
    withFontScale(fs);
    render(<P><KeyboardAvoidingForm><Text>One</Text></KeyboardAvoidingForm></P>);
    const sv = screen.UNSAFE_getByType(ScrollView);
    expect(sv.props.scrollEnabled).not.toBe(false);
    const c = flat(sv.props.contentContainerStyle);
    expect(c.height).toBeUndefined();
    expect(c.maxHeight).toBeUndefined();
  });
});
