// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CS-20..CS-27 (docs/product/SPEC-CHAT-LAYER.md, bubbles and composer; MVP-o-matic front door review K2 and K3). Written first, by qa-tdd.
// K2: the user bubble's 2 px accent border reads like an error outline. Contract: borderWidth <= 1, borderColor is not the theme accent, text keeps
//     4.5:1 on the bubble fill in light/dark x normal/high contrast, the bubble still differs from the assistant one (fill or border), the
//     assistant bubble stays borderless and component ("wide") bubbles keep their shape.
// K3 (recheck): the composer is multiline, minHeight = the theme's target, maxHeight = MAX_LINES (6) body lines, no fixed height.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, SPACE, ThemeProvider, useTheme } from '../../native';
import { Composer, MessageList, type ChatMessage } from '../index';

const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
type Opts = { dark?: boolean; highContrast?: boolean; easyView?: boolean };
type Theme = ReturnType<typeof useTheme>;
const grabbed: { theme?: Theme } = {};
function Grab({ onTheme }: { onTheme: (t: Theme) => void }) { onTheme(useTheme()); return null; }
const getTheme = (): Theme => grabbed.theme as Theme;
const themed = (ui: React.ReactNode, o: Opts = {}) => render(<ThemeProvider {...o}><Grab onTheme={(t) => { grabbed.theme = t; }} />{ui}</ThemeProvider>);
const msg = (id: string, role: 'user' | 'assistant', parts: ChatMessage['parts']): ChatMessage => ({ id, role, parts, status: 'done', at: 1 });
const text = (t: string) => ({ type: 'text', text: t }) as ChatMessage['parts'][number];
const convo = [msg('u', 'user', [text('my question')]), msg('a', 'assistant', [text('the answer')])];
const SETS: [string, Opts][] = [
  ['light', {}], ['dark', { dark: true }], ['light high-contrast', { highContrast: true }], ['dark high-contrast', { dark: true, highContrast: true }],
];

describe.each(SETS)('CS-20..CS-23 user bubble (%s)', (_name, o) => {
  it('CS-20 the user bubble has a border of at most 1 pt', () => {
    themed(<MessageList messages={convo} />, o);
    expect(Number(flat(screen.getByTestId('chat-bubble-user').props.style).borderWidth ?? 0)).toBeLessThanOrEqual(1);
  });
  it('CS-21 the user bubble border is not the accent colour (no error-outline look)', () => {
    themed(<MessageList messages={convo} />, o);
    const s = flat(screen.getByTestId('chat-bubble-user').props.style);
    expect(String(s.borderColor).toLowerCase()).not.toBe(getTheme().c.accent.toLowerCase());
  });
  it('CS-22 user text keeps 4.5:1 against the bubble fill', () => {
    themed(<MessageList messages={convo} />, o);
    const bg = String(flat(screen.getByTestId('chat-bubble-user').props.style).backgroundColor);
    const ink = String(flat(screen.getByText('my question').props.style).color);
    expect(contrast(ink, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('CS-23 the user bubble still differs from the assistant bubble: its own fill, or a visible border', () => {
    themed(<MessageList messages={convo} />, o);
    const s = flat(screen.getByTestId('chat-bubble-user').props.style);
    const filled = String(s.backgroundColor).toLowerCase() !== getTheme().c.bg.toLowerCase();
    const bordered = Number(s.borderWidth ?? 0) > 0 && String(s.borderColor).toLowerCase() !== String(s.backgroundColor).toLowerCase();
    expect(filled || bordered).toBe(true);
  });
});

describe('CS-24..CS-25 other bubbles are unchanged', () => {
  it('CS-24 the assistant text bubble has borderWidth 0', () => {
    themed(<MessageList messages={convo} />);
    expect(Number(flat(screen.getByTestId('chat-bubble-assistant').props.style).borderWidth)).toBe(0);
  });
  it('CS-25 a bubble holding a component part keeps the wide shape (stretch, full width)', () => {
    const wide = msg('w', 'assistant', [{ type: 'component', kind: 'Status', payload: {}, fallbackText: 'card text', id: 'p' } as never]);
    themed(<MessageList messages={[wide]} />);
    const s = flat(screen.getByTestId('chat-bubble-assistant').props.style);
    expect(s.alignSelf).toBe('stretch');
    expect(s.maxWidth).toBe('100%');
  });
});

describe('CS-26..CS-27 composer auto-grow contract (K3 recheck of main)', () => {
  const input = () => screen.getByLabelText('Message');
  it('CS-26 the input is multiline, minHeight is the theme target, and there is no fixed height', () => {
    themed(<Composer status="idle" onSend={() => {}} onStop={() => {}} />);
    const s = flat(input().props.style);
    expect(input().props.multiline).toBe(true);
    expect(s.minHeight).toBe(getTheme().minTarget);
    expect(getTheme().minTarget).toBe(44);
    expect(s.height).toBeUndefined();
  });
  it('CS-27 maxHeight is 6 body lines, and follows Easy view text sizes', () => {
    for (const o of [{}, { easyView: true }]) {
      const { unmount } = themed(<Composer status="idle" onSend={() => {}} onStop={() => {}} />, o);
      const body = getTheme().text('body');
      expect(flat(input().props.style).maxHeight).toBe(Number(body.lineHeight) * 6);
      unmount();
    }
  });
});

describe('CS-28..CS-29 composer really grows with its text (K3, real browser showed a fixed 64 px)', () => {
  const input = () => screen.getByLabelText('Message');
  it('CS-28 a content-size report sets the height: content + padding + edges, never below minHeight', () => {
    themed(<Composer status="idle" onSend={() => {}} onStop={() => {}} />);
    const pad = 2 * (SPACE.sm + 2);
    fireEvent(input(), 'contentSizeChange', { nativeEvent: { contentSize: { width: 100, height: 96 } } });
    expect(flat(input().props.style).height).toBe(96 + pad);
    fireEvent(input(), 'contentSizeChange', { nativeEvent: { contentSize: { width: 100, height: 10 } } });
    expect(flat(input().props.style).height).toBe(Math.max(10 + pad, getTheme().minTarget));
  });
  it('CS-29 web: a change event reporting scrollHeight sets the height (edges added)', () => {
    themed(<Composer status="idle" onSend={() => {}} onStop={() => {}} />);
    const target = { style: {}, scrollHeight: 120 };
    fireEvent(input(), 'change', { target, nativeEvent: { target } });
    expect(flat(input().props.style).height).toBe(120 + 2);
  });
});
