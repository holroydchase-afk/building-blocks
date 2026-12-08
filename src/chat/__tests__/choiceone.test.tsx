// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CB-1..CB-8 (docs/product/SPEC-CHAT-LAYER.md, CH-17): ChoiceButtons takes 1 to 6 choices so a lone "Start over" can be a button.
// Written first, red, by qa-tdd, 2026-12-02. 0 and 7 or more still fall back to text, exactly as before.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { ThemeProvider } from '../../native';
import { createComponentRegistry, registerBuiltIns, type ChatPart } from '../index';

const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const wrap = (ui: React.ReactNode) => render(<ThemeProvider>{ui}</ThemeProvider>);
const part = (payload: unknown): ChatPart => ({ type: 'component', kind: 'ChoiceButtons', payload, fallbackText: 'plain words' });
const built = () => { const r = createComponentRegistry(); registerBuiltIns(r); return r; };
const choices = (n: number) => Array.from({ length: n }, (_x, i) => ({ id: `c${i}`, label: `Pick ${i}` }));
const one = { prompt: 'All done.', choices: [{ id: 'again', label: 'Start over' }] };

describe('CB-1..CB-4 choice count range is 1 to 6', () => {
  it('CB-1 one choice validates', () => {
    expect(built().get('ChoiceButtons')!.validate(one).ok).toBe(true);
  });
  it.each([1, 2, 6])('CB-2 %i choices validate', (n) => {
    expect(built().get('ChoiceButtons')!.validate({ prompt: 'p', choices: choices(n) }).ok).toBe(true);
  });
  it.each([[0, 'zero'], [7, 'seven'], [20, 'twenty']])('CB-3 %i choices (%s) still fall back to text', (n) => {
    expect(typeof built().resolve(part({ prompt: 'p', choices: choices(n) }), { send: jest.fn() })).toBe('string');
  });
  it.each([['choices missing', { prompt: 'p' }], ['choices not an array', { prompt: 'p', choices: 'Start over' }], ['choices an object', { prompt: 'p', choices: { id: 'a', label: 'A' } }], ['one choice, empty label', { prompt: 'p', choices: [{ id: 'a', label: '' }] }], ['one choice, no id', { prompt: 'p', choices: [{ label: 'A' }] }], ['one choice, 41 char label', { prompt: 'p', choices: [{ id: 'a', label: 'x'.repeat(41) }] }], ['one choice with onPress', { prompt: 'p', choices: [{ id: 'a', label: 'A', onPress: 'x' }] }]])('CB-4 a bad shape (%s) still falls back', (_n, payload) => {
    expect(typeof built().resolve(part(payload), { send: jest.fn() })).toBe('string');
  });
});

describe('CB-5..CB-8 a lone choice is a real, accessible button', () => {
  it('CB-5 renders the prompt and one button with role button and its label', () => {
    wrap(<>{built().resolve(part(one), { send: jest.fn() })}</>);
    expect(screen.getByText('All done.')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Start over' })).toBeTruthy();
  });
  it('CB-6 the lone button has a target of at least 44 pt', () => {
    wrap(<>{built().resolve(part(one), { send: jest.fn() })}</>);
    expect(Number(flat(screen.getByRole('button', { name: 'Start over' }).props.style).minHeight)).toBeGreaterThanOrEqual(44);
  });
  it('CB-7 tapping it twice sends its label once and then it is disabled', () => {
    const send = jest.fn();
    wrap(<>{built().resolve(part(one), { send })}</>);
    fireEvent.press(screen.getByRole('button', { name: 'Start over' }));
    fireEvent.press(screen.getByRole('button', { name: 'Start over' }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('Start over');
    expect(screen.getByRole('button', { name: 'Start over' }).props.accessibilityState.disabled).toBe(true);
  });
  it('CB-8 read only: the lone button is shown disabled and sends nothing; a quiet variant has no fill', () => {
    const send = jest.fn();
    wrap(<>{built().resolve(part({ prompt: 'p', choices: [{ id: 'a', label: 'Start over', variant: 'quiet' }] }), { send, readOnly: true })}</>);
    const b = screen.getByRole('button', { name: 'Start over' });
    fireEvent.press(b);
    expect(send).not.toHaveBeenCalled();
    expect(b.props.accessibilityState.disabled).toBe(true);
    expect(flat(b.props.style).backgroundColor).toBe('transparent');
  });
});
