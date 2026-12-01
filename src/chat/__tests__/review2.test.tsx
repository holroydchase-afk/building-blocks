// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Cycle building-blocks v1, review round 1 on /chat: GitHub issue #76 (front-door findings), items 1 to 5. Written first, red, by qa-tdd, 2026-12-01.
// Contract for the engineer (where the issue leaves it open):
//  1 (P1) MessageList: when a newly added message is taller than the viewport it scrolls to that message's START (scrollTo with y = the
//         bubble's layout y), never scrollToEnd. A message that fits still pins the bottom. Needs the ScrollView's and the bubble's onLayout.
//  2 (P1) SimpleForm field: optional `defaultValue` (string, 1..200) prefills it; optional `required: false` (default true). An empty
//         optional field submits its default (or an empty answer if it has none) and never blocks; "Required" shows only on required fields.
//  3 (P2) InfoCard payload `label`: a string replaces the tone word ("Note"); an empty string hides it.
//  4 (P2) ChatScreen props `emptyTitle` and `emptyLine` reach the empty state.
//  5 (P2) ChoiceButtons choice `variant: 'quiet'` draws a quiet button (no fill) so Skip does not look like the primary action.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { ThemeProvider } from '../../native';
import { ChatScreen, createChat, createComponentRegistry, MessageList, registerBuiltIns, type ChatMessage } from '../index';
import { pinned, replying } from './helpers';

const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const themed = (ui: React.ReactNode) => render(<ThemeProvider>{ui}</ThemeProvider>);
const msg = (id: string, role: 'user' | 'assistant', text: string): ChatMessage => ({ id, role, parts: [{ type: 'text', text }], status: 'done', at: 1 });
const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height } } });
afterEach(() => jest.restoreAllMocks());

describe('CHAT-76-1 scroll a new tall message to its top (P1)', () => {
  const setup = (lastHeight: number) => {
    const end = jest.spyOn(ScrollView.prototype as never, 'scrollToEnd');
    const to = jest.spyOn(ScrollView.prototype as never, 'scrollTo');
    const first = [msg('a', 'user', 'hi')];
    const ui = (list: ChatMessage[]) => <ThemeProvider><MessageList messages={list} /></ThemeProvider>;
    const r = render(ui(first));
    r.rerender(ui([...first, msg('b', 'assistant', 'long answer')]));
    const sv = screen.UNSAFE_getByType(ScrollView);
    fireEvent(sv, 'layout', layout(0, 600)); // the viewport is 600 tall
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(400, lastHeight));
    fireEvent(sv, 'contentSizeChange', 300, 400 + lastHeight);
    return { end, to };
  };
  it('CHAT-76-1 a message taller than the viewport scrolls so its start (y 400) is in view, not the bottom', () => {
    const { end, to } = setup(1200);
    expect({ scrolledToEnd: end.mock.calls.length > 0, startTargets: to.mock.calls.map((c) => (c[0] as { y: number }).y) }).toEqual({ scrolledToEnd: false, startTargets: [400] });
  });
  it('CHAT-76-1 a message that fits the viewport still pins the bottom (no regression)', () => {
    const { end } = setup(100);
    expect(end.mock.calls.length).toBeGreaterThan(0);
  });
});

const reg = () => { const r = createComponentRegistry(); registerBuiltIns(r); return r; };
const form = (fields: unknown[], send = jest.fn()) => {
  const ui = reg().resolve({ type: 'component', kind: 'SimpleForm', payload: { title: 'Edit', submitLabel: 'Save it', fields }, fallbackText: 'f' }, { send });
  themed(<>{ui}</>);
  return send;
};

describe('CHAT-76-2 SimpleForm defaultValue and required:false (P1)', () => {
  it('CHAT-76-2 a text field with a defaultValue starts filled', () => {
    form([{ id: 'n', label: 'Name', type: 'text', defaultValue: 'Sam' }]);
    expect(screen.getByLabelText('Name').props.value).toBe('Sam');
  });
  it('CHAT-76-2 a choice field with a defaultValue starts picked', () => {
    form([{ id: 's', label: 'Size', type: 'choice', options: ['Small', 'Large'], defaultValue: 'Large' }]);
    expect(screen.getByRole('radio', { name: 'Size: Large' }).props.accessibilityState).toMatchObject({ checked: true });
  });
  it('CHAT-76-2 an optional field emptied by the person submits its default and is not blocked', () => {
    const send = form([{ id: 'n', label: 'Name', type: 'text', defaultValue: 'Sam', required: false }]);
    fireEvent.changeText(screen.getByLabelText('Name'), '');
    fireEvent.press(screen.getByRole('button', { name: 'Save it' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(send).toHaveBeenCalledWith('Name: Sam');
  });
  it('CHAT-76-2 an optional field with no default and no answer does not block submit', () => {
    const send = form([{ id: 'a', label: 'Nickname', type: 'text', required: false }, { id: 'b', label: 'City', type: 'text' }]);
    fireEvent.changeText(screen.getByLabelText('City'), 'Charlotte');
    fireEvent.press(screen.getByRole('button', { name: 'Save it' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
    expect(String(send.mock.calls[0]![0])).toContain('City: Charlotte');
  });
  it('CHAT-76-2 a required field is still enforced, and only required fields say Required', () => {
    const send = form([{ id: 'a', label: 'Nickname', type: 'text', required: false }, { id: 'b', label: 'City', type: 'text' }]);
    expect(screen.getAllByText('Required')).toHaveLength(1);
    fireEvent.press(screen.getByRole('button', { name: 'Save it' }));
    expect(screen.getByText('Please fill in City')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });
  it('CHAT-76-2 a non-string defaultValue or one that is not an option falls back to the plain text', () => {
    const r = reg();
    const bad = (f: object) => typeof r.resolve({ type: 'component', kind: 'SimpleForm', payload: { title: 't', submitLabel: 's', fields: [f] }, fallbackText: 'f' }, { send: () => {} });
    expect(bad({ id: 'a', label: 'A', type: 'text', defaultValue: 5 })).toBe('string');
    expect(bad({ id: 'a', label: 'A', type: 'choice', options: ['x', 'y'], defaultValue: 'z' })).toBe('string');
  });
});

describe('CHAT-76-3 InfoCard label (P2)', () => {
  const card = (payload: object) => themed(<>{reg().resolve({ type: 'component', kind: 'InfoCard', payload: { title: 'Heads up', body: 'Body', ...payload }, fallbackText: 'f' }, { send: () => {} })}</>);
  it('CHAT-76-3 a label replaces the word Note', () => { card({ label: 'Tip' }); expect(screen.getByText('Tip')).toBeTruthy(); expect(screen.queryByText('Note')).toBeNull(); });
  it('CHAT-76-3 an empty label hides the word, title and body stay', () => { card({ label: '' }); expect(screen.queryByText('Note')).toBeNull(); expect(screen.getByText('Heads up')).toBeTruthy(); expect(screen.getByText('Body')).toBeTruthy(); });
  it('CHAT-76-3 without a label the tone word still shows', () => { card({}); expect(screen.getByText('Note')).toBeTruthy(); });
});

describe('CHAT-76-4 empty state text on ChatScreen (P2)', () => {
  it('CHAT-76-4 emptyTitle and emptyLine replace "Start a conversation"', () => {
    const chat = createChat({ adapter: replying('x'), ...pinned() });
    const P = ChatScreen as unknown as React.ComponentType<Record<string, unknown>>;
    themed(<P chat={chat} emptyTitle="What should we plan?" emptyLine="Tell me about your trip." />);
    expect(screen.getByText('What should we plan?')).toBeTruthy();
    expect(screen.getByText('Tell me about your trip.')).toBeTruthy();
    expect(screen.queryByText('Start a conversation')).toBeNull();
  });
});

describe('CHAT-76-5 a quiet choice button (P2)', () => {
  it('CHAT-76-5 a choice with variant quiet has no fill; the others keep theirs', () => {
    themed(<>{reg().resolve({ type: 'component', kind: 'ChoiceButtons', payload: { prompt: 'Next?', choices: [{ id: 'g', label: 'Fix it' }, { id: 's', label: 'Skip', variant: 'quiet' }] }, fallbackText: 'f' }, { send: () => {} })}</>);
    const fix = flat(screen.getByRole('button', { name: 'Fix it' }).props.style).backgroundColor;
    const skip = flat(screen.getByRole('button', { name: 'Skip' }).props.style).backgroundColor;
    expect({ fixFilled: fix !== 'transparent', skipFilled: skip !== 'transparent' }).toEqual({ fixFilled: true, skipFilled: false });
  });
});
