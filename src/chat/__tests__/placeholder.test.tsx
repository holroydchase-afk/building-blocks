// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CPH-1..CPH-9 (docs/product/SPEC-CHAT-LAYER.md, "Composer placeholder"): ChatScreen takes an optional string
// `composerPlaceholder`, passed to Composer as `placeholder`. Written first, red, by qa-tdd.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ThemeProvider } from '../../native';
import { ChatScreen, Composer, createChat, createComponentRegistry, registerBuiltIns } from '../index';
import { controlled, pinned } from './helpers';

const DEFAULT = 'Type a message';
const mkChat = () => {
  const r = createComponentRegistry(); registerBuiltIns(r);
  return createChat({ adapter: controlled().adapter, registry: r, ...pinned() });
};
const screenWith = (extra: Record<string, unknown> = {}) =>
  render(<ThemeProvider><ChatScreen chat={mkChat()} {...(extra as object)} /></ThemeProvider>);
const composerWith = (extra: Record<string, unknown> = {}) =>
  render(<ThemeProvider><Composer status="idle" onSend={() => undefined} onStop={() => undefined} {...(extra as object)} /></ThemeProvider>);
const input = () => screen.getByLabelText('Message');

describe('CPH-1..CPH-3 ChatScreen composerPlaceholder', () => {
  it('CPH-1 a product string shows as the input placeholder', () => {
    screenWith({ composerPlaceholder: 'Ask about your order' });
    expect(input().props.placeholder).toBe('Ask about your order');
  });
  it('CPH-2 (guard) without the prop the placeholder stays "Type a message"', () => {
    screenWith();
    expect(input().props.placeholder).toBe(DEFAULT);
  });
  it('CPH-3 an empty string falls back to the default', () => {
    screenWith({ composerPlaceholder: '' });
    expect(input().props.placeholder).toBe(DEFAULT);
  });
});

describe('CPH-4 non-string values are ignored', () => {
  it.each([[42], [null], [undefined], [{ a: 1 }], [['x']], [true]])('CPH-4 %p falls back to the default and does not crash', (v) => {
    screenWith({ composerPlaceholder: v });
    expect(input().props.placeholder).toBe(DEFAULT);
  });
});

describe('CPH-5..CPH-6 Composer placeholder prop', () => {
  it('CPH-5 Composer shows its placeholder prop', () => {
    composerWith({ placeholder: 'Say hi' });
    expect(input().props.placeholder).toBe('Say hi');
  });
  it('CPH-6 Composer with an empty or non-string placeholder uses the default', () => {
    for (const v of ['', 7, null]) {
      const view = composerWith({ placeholder: v });
      expect(input().props.placeholder).toBe(DEFAULT);
      view.unmount();
    }
  });
});

describe('CPH-7..CPH-9 the accessibility label stays sensible', () => {
  it('CPH-7 a custom placeholder does not change the label: still "Message"', () => {
    screenWith({ composerPlaceholder: 'Ask about your order' });
    expect(input().props.accessibilityLabel).toBe('Message');
  });
  it('CPH-8 the default label is "Message" with no props', () => {
    screenWith();
    expect(input().props.accessibilityLabel).toBe('Message');
  });
  it('CPH-9 a whitespace-only placeholder is kept as given only if non-empty (spec: only "" falls back)', () => {
    screenWith({ composerPlaceholder: ' ' });
    expect(input().props.placeholder).toBe(' ');
  });
});
