// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CR-11..CR-14 (docs/product/SPEC-CHAT-LAYER.md, "Update a card in place"): MessageList and ChatScreen. Written first, red, by qa-tdd.
// Fixed here: the live region says "Card updated: <fallbackText>" once per real change (iOS also calls announceForAccessibility once);
// an update whose fallbackText is unchanged announces nothing. A card's `id` is never shown or spoken.
import { act, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Platform, Text } from 'react-native';
import { ThemeProvider } from '../../native';
import { ChatScreen, createChat, createComponentRegistry, MessageList, type ChatEvent, type ChatMessage } from '../index';
import { controlled, flush, pinned } from './helpers';

const themed = (ui: React.ReactNode) => render(<ThemeProvider>{ui}</ThemeProvider>);
const upd = (id: string, payload: unknown) => ({ type: 'component-update', id, kind: 'Status', payload }) as unknown as ChatEvent;
const card = (id: string, payload: unknown) => ({ type: 'component', id, kind: 'Status', payload }) as unknown as ChatEvent;
const registry = () => {
  const r = createComponentRegistry();
  r.register<{ label: string }>({ kind: 'Status', validate: (p) => (typeof (p as { label?: unknown })?.label === 'string' ? { ok: true, value: p as { label: string } } : { ok: false, error: 'bad' }), render: (v) => <Text>{`STATUS ${v.label}`}</Text>, fallbackText: (p) => `status ${(p as { label: string }).label}` });
  return r;
};
const cardMsg = (id: string, role: 'user' | 'assistant', label?: string): ChatMessage => ({ id, role, status: 'done', at: 1, parts: label === undefined ? [{ type: 'text', text: `text ${id}` }] : [{ type: 'component', kind: 'Status', payload: { label }, fallbackText: `status ${label}`, id: 'c1' } as never] });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('CR-11 MessageList shows the replacement in place', () => {
  it('CR-11 re-rendering with a replaced card shows the new content, not the old, in the same position among the bubbles', () => {
    const r = registry();
    const before = [cardMsg('a', 'user'), cardMsg('b', 'assistant', 'Packed'), cardMsg('c', 'user'), cardMsg('d', 'assistant')];
    const view = themed(<MessageList messages={before} registry={r} />);
    expect(screen.getByText('STATUS Packed')).toBeTruthy();
    const order = () => screen.getAllByText(/^(text [a-d]|STATUS .*)$/).map((n) => String(n.props.children));
    expect(order()).toEqual(['text a', 'STATUS Packed', 'text c', 'text d']);
    view.rerender(<ThemeProvider><MessageList messages={[before[0]!, cardMsg('b', 'assistant', 'Shipped'), before[2]!, before[3]!]} registry={r} /></ThemeProvider>);
    expect(screen.queryByText('STATUS Packed')).toBeNull();
    expect(order()).toEqual(['text a', 'STATUS Shipped', 'text c', 'text d']);
    expect(screen.getAllByTestId('chat-bubble-assistant')).toHaveLength(2);
  });
  it('CR-11 the id is never drawn on screen', () => {
    themed(<MessageList messages={[cardMsg('b', 'assistant', 'Packed')]} registry={registry()} />);
    expect(screen.queryByText(/c1/)).toBeNull();
  });
  it('CR-11 end to end: a controller replace updates a mounted ChatScreen and leaves one card, not two', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: registry(), ...pinned() });
    themed(<ChatScreen chat={chat} registry={registry()} />);
    let p!: Promise<void>;
    await act(async () => { p = chat.send('go'); d.push(card('c1', { label: 'Packed' })); await flush(); });
    expect(screen.getAllByText('STATUS Packed')).toHaveLength(1);
    await act(async () => { d.push(upd('c1', { label: 'Shipped' }), { type: 'done' }); d.end(); await p; await flush(); });
    expect(screen.queryByText('STATUS Packed')).toBeNull();
    expect(screen.getAllByText('STATUS Shipped')).toHaveLength(1);
  });
});

describe('CR-12 a replaced card keeps its interactivity rules', () => {
  it('CR-12 a card replaced in an older message stays look-only (older messages are always look-only)', async () => {
    const send = jest.fn();
    const r = createComponentRegistry();
    r.register<{ n: string }>({ kind: 'Status', validate: (p) => ({ ok: true, value: p as { n: string } }), render: (v, ctx) => <Text accessibilityState={{ disabled: Boolean(ctx.readOnly) }}>{`BTN ${v.n}`}</Text>, fallbackText: () => 'x' });
    const m = (n: string): ChatMessage => ({ id: 'b', role: 'assistant', status: 'done', at: 1, parts: [{ type: 'component', kind: 'Status', payload: { n }, fallbackText: 'x', id: 'c1' } as never] });
    const view = themed(<MessageList messages={[m('one'), cardMsg('z', 'user')]} registry={r} send={send} />);
    expect(screen.getByText('BTN one').props.accessibilityState.disabled).toBe(true);
    view.rerender(<ThemeProvider><MessageList messages={[m('two'), cardMsg('z', 'user')]} registry={r} send={send} /></ThemeProvider>);
    expect(screen.getByText('BTN two').props.accessibilityState.disabled).toBe(true);
  });
});

describe('CR-13 screen readers: no re-announce flood', () => {
  const region = () => String(screen.getByTestId('chat-live-region').props.children ?? '');
  const setup = async () => {
    jest.useFakeTimers({ now: 0 });
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: registry(), ...pinned() });
    themed(<ChatScreen chat={chat} registry={registry()} />);
    let p!: Promise<void>;
    await act(async () => { p = chat.send('go'); d.push(card('c1', { label: 'Packed' }), { type: 'done' }); d.end(); await p; await flush(); });
    return { d, chat };
  };
  it('CR-13 50 updates of one card in 1 second (while streaming) change the polite region at most once', async () => {
    jest.useFakeTimers({ now: 0 });
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: registry(), ...pinned() });
    themed(<ChatScreen chat={chat} registry={registry()} />);
    await act(async () => { void chat.send('go'); d.push(card('c1', { label: 'start' })); await flush(); });
    const seen: string[] = [region()];
    for (let i = 0; i < 50; i += 1) { await act(async () => { d.push(upd('c1', { label: `step ${i}` })); await flush(); jest.advanceTimersByTime(20); }); seen.push(region()); }
    expect(new Set(seen).size - 1).toBeLessThanOrEqual(1);
    expect(screen.getAllByText(/^STATUS /)).toHaveLength(1);
  });
  it('CR-13 an update that changes nothing the reader hears (same fallbackText) announces nothing: region text and iOS announcements unchanged', async () => {
    const original = Platform.OS;
    Platform.OS = 'ios';
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const { d, chat } = await setup();
    const callsBefore = spy.mock.calls.length;
    let p!: Promise<void>;
    await act(async () => { p = chat.send('again'); d.push({ type: 'text-delta', text: 'Still packed.' } as ChatEvent, upd('c1', { label: 'Packed' }), { type: 'done' }); d.end(); await p; await flush(); });
    expect(region()).not.toMatch(/updated/i);
    expect(spy.mock.calls.slice(callsBefore).some((c) => /updated/i.test(String(c[0])))).toBe(false);
    Platform.OS = original;
  });
  it('CR-13 a real change to a card in an earlier message is announced once as "Card updated: ..." and is not repeated by later renders', async () => {
    const original = Platform.OS;
    Platform.OS = 'ios';
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const { d, chat } = await setup();
    let p!: Promise<void>;
    await act(async () => { p = chat.send('again'); d.push({ type: 'text-delta', text: 'Done.' } as ChatEvent, upd('c1', { label: 'Shipped' }), { type: 'done' }); d.end(); await p; await flush(); });
    expect(region()).toContain('Card updated: status Shipped');
    for (let i = 0; i < 5; i += 1) await act(async () => { jest.advanceTimersByTime(1000); });
    const heard = spy.mock.calls.filter((c) => /Card updated: status Shipped/.test(String(c[0])));
    expect(heard).toHaveLength(1);
    expect(screen.getByTestId('chat-live-region').props.accessibilityLiveRegion).toBe('polite');
    Platform.OS = original;
  });
});

describe('CR-14 plain-text fallback is replaced too', () => {
  it('CR-14 with no registry the list shows the new fallbackText and not the old', () => {
    const view = themed(<MessageList messages={[cardMsg('b', 'assistant', 'Packed')]} />);
    expect(screen.getByText('status Packed')).toBeTruthy();
    view.rerender(<ThemeProvider><MessageList messages={[cardMsg('b', 'assistant', 'Shipped')]} /></ThemeProvider>);
    expect(screen.queryByText('status Packed')).toBeNull();
    expect(screen.getByText('status Shipped')).toBeTruthy();
  });
});
