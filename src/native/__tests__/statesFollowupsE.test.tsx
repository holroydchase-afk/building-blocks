// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR E (follow-ups), red first: CS2-36 (QA-R11, BUG-11) Stepper web focus ring; CS2-27 (UX-R3, BUG-12) focused Field with an error.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, Field, FOCUS, paletteExtrasFor, Stepper, ThemeProvider } from '..';
import { eachTheme } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const noop = () => {};
const stepper = () => <Stepper steps={['Cart', 'Pay', 'Done']} current={2} onStepPress={noop} testID="st" />;
const stepNode = () => screen.getByTestId('st-step-0');

describe('CS2-36 / QA-R11 BUG-11 Stepper finished step on the web: 2 wide ring in extras.focusRing when focused, transparent but still 2 wide at rest, none on ios', () => {
  it('CS2-36 web: at rest the step button has a transparent border of FOCUS.width (2)', () => {
    render(<P os="web">{stepper()}</P>);
    expect(FOCUS.width).toBe(2);
    expect(flat(stepNode().props.style).borderWidth).toBe(2);
    expect(flat(stepNode().props.style).borderColor).toBe('transparent');
  });
  it('CS2-36 web: focused, the border is 2 wide in the focus-ring colour; blurred, transparent and still 2 wide', () => {
    const x = paletteExtrasFor('web', false, 'paper', false);
    render(<P os="web">{stepper()}</P>);
    fireEvent(stepNode(), 'focus');
    expect(flat(stepNode().props.style).borderWidth).toBe(2);
    expect(flat(stepNode().props.style).borderColor).toBe(x.focusRing);
    fireEvent(stepNode(), 'blur');
    expect(flat(stepNode().props.style).borderWidth).toBe(2);
    expect(flat(stepNode().props.style).borderColor).toBe('transparent');
  });
  it('CS2-36 ios draws no ring: focusing changes nothing and no edge in the ring colour', () => {
    const x = paletteExtrasFor('ios', false, 'paper', false);
    render(<P os="ios">{stepper()}</P>);
    const before = flat(stepNode().props.style);
    fireEvent(stepNode(), 'focus');
    const after = flat(stepNode().props.style);
    expect(after).toEqual(before);
    expect([x.focusRing, x.focusRingOnAccent]).not.toContain(after.borderColor);
  });
});

const field = () => <Field label="Email" error="Enter a valid email" />;
const input = () => screen.getByLabelText('Email');

describe('CS2-27 / UX-R3 BUG-12 focused Field with an error on the web: keeps its 2 wide danger edge and adds an outer 2 wide focus ring (boxShadow in extras.focusRing), so it differs from the unfocused error Field', () => {
  it('CS2-27 web: the focused error Field is not styled the same as the unfocused one', () => {
    render(<P os="web">{field()}</P>);
    const rest = { ...flat(input().props.style) };
    fireEvent(input(), 'focus');
    expect(flat(input().props.style)).not.toEqual(rest);
  });
  it('CS2-27 web: focused, the danger edge stays (2 wide, dangerText) and the outer ring is a 2px boxShadow in the focus-ring colour; at rest there is no ring', () => {
    const x = paletteExtrasFor('web', false, 'paper', false);
    const bad = flat((render(<P os="web">{field()}</P>), input().props.style));
    expect(bad.boxShadow ?? '').not.toContain(x.focusRing);
    fireEvent(input(), 'focus');
    const s = flat(input().props.style);
    expect(s.borderWidth).toBe(2);
    expect(s.borderColor).toBe(bad.borderColor);
    expect(String(s.boxShadow)).toContain(x.focusRing);
    expect(String(s.boxShadow)).toMatch(/\b2px\b/);
    fireEvent(input(), 'blur');
    expect(String(flat(input().props.style).boxShadow ?? '')).not.toContain(x.focusRing);
  });
  it('CS2-27 ios: focus changes nothing on an error Field (no ring colour anywhere)', () => {
    const x = paletteExtrasFor('ios', false, 'paper', false);
    render(<P os="ios">{field()}</P>);
    const before = flat(input().props.style);
    fireEvent(input(), 'focus');
    const after = flat(input().props.style);
    expect(after).toEqual(before);
    expect(JSON.stringify(after)).not.toContain(x.focusRing);
  });
  it('CS2-27 web: a focused Field without an error still shows the plain focus edge (unchanged)', () => {
    const x = paletteExtrasFor('web', false, 'paper', false);
    render(<P os="web"><Field label="Email" /></P>);
    fireEvent(input(), 'focus');
    expect(flat(input().props.style).borderColor).toBe(x.focusRing);
  });
  eachTheme('CS2-27 the outer ring colour is at least 3:1 against the page', () => <P os="web">{null}</P>, (_t, theme) => {
    expect(contrast(theme.extras.focusRing, theme.c.bg)).toBeGreaterThanOrEqual(3);
  });
});
