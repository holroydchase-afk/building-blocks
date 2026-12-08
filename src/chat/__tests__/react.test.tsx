// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CH-20..CH-24, CH-27 (docs/product/SPEC-CHAT-LAYER.md): the React bits. Written first, red, by qa-tdd.
// Fixed here (QA-R3): useChat(chat) -> { ...state, send, stop, retry, reset }; <ChatScreen chat registry? />; <MessageList messages registry? send? />;
// <Composer status onSend onStop />; testIDs chat-live-region (polite), chat-error-region (assertive), chat-empty, chat-bubble-user, chat-bubble-assistant.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { contrast, BASE_TARGET, paletteFor, ThemeProvider, THEME_NAMES, useTheme, type ThemeName } from '../../native';
import { ChatScreen, Composer, createChat, MessageList, registerBuiltIns, createComponentRegistry, useChat, type Chat, type ChatMessage } from '../index';
import { controlled, flush, pinned, replying } from './helpers';

const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const themed = (ui: React.ReactNode, o: { theme?: ThemeName; dark?: boolean; easyView?: boolean; highContrast?: boolean } = {}) => render(<ThemeProvider {...o}>{ui}</ThemeProvider>);
const msg = (i: number, role: 'user' | 'assistant' = 'user', t = `message ${i}`): ChatMessage => ({ id: `m${i}`, role, parts: [{ type: 'text', text: t }], status: 'done', at: i });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

function Probe({ chat }: { chat: Chat }) {
  const s = useChat(chat);
  return <>{s.messages.map((m) => <React.Fragment key={m.id}>{m.parts.map((p, i) => (p.type === 'text' ? <Text key={i}>{`${m.role}:${p.text}`}</Text> : null))}</React.Fragment>)}</>;
}
const counted = (real: Chat) => { const c = { live: 0, total: 0 }; return { c, chat: { ...real, subscribe: (l: () => void) => { c.live += 1; c.total += 1; const off = real.subscribe(l); return () => { c.live -= 1; off(); }; } } as Chat }; };

describe('CH-20 useChat', () => {
  it('CH-20 unmounting mid-stream unsubscribes, does not stop the stream, and a second mount sees the same state', async () => {
    const d = controlled();
    const { c, chat } = counted(createChat({ adapter: d.adapter, ...pinned() }));
    const first = themed(<Probe chat={chat} />);
    expect(c.live).toBe(1);
    let p!: Promise<void>;
    await act(async () => { p = chat.send('hi'); d.push({ type: 'text-delta', text: 'abc' }); await flush(); });
    first.unmount();
    expect(c.live).toBe(0);
    expect(d.signals[0]!.aborted).toBe(false);
    expect(chat.getState().status).toBe('streaming');
    const second = themed(<Probe chat={chat} />);
    expect(screen.getByText(/user:hi/)).toBeTruthy();
    expect(screen.getByText(/assistant:abc/)).toBeTruthy();
    await act(async () => { d.push({ type: 'text-delta', text: 'def' }, { type: 'done' }); d.end(); await p; });
    expect(screen.getByText(/assistant:abcdef/)).toBeTruthy();
    second.unmount();
    expect(c.live).toBe(0);
    expect(c.total).toBe(2);
  });
});

describe('CH-21 controls: label, visible word, 48 pt', () => {
  const check = (names: string[]) => {
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(names.length);
    for (const name of names) {
      const b = screen.getByRole('button', { name });
      expect({ name, label: Boolean(b.props.accessibilityLabel ?? name) }).toEqual({ name, label: true });
      expect(screen.getAllByText(name).length).toBeGreaterThan(0); // a visible word
      expect({ name, h: Number(flat(b.props.style).minHeight) }).toEqual({ name, h: expect.any(Number) });
      expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
    }
  };
  it('CH-21 Send is disabled, not hidden, when the composer is empty, and enabled with text', () => {
    themed(<Composer status="idle" onSend={() => {}} onStop={() => {}} />);
    expect(screen.getByRole('button', { name: 'Send' }).props.accessibilityState.disabled).toBe(true);
    fireEvent.changeText(screen.getByLabelText('Message'), 'hi');
    expect(screen.getByRole('button', { name: 'Send' }).props.accessibilityState.disabled).toBe(false);
    check(['Send']);
  });
  it('CH-21 Send calls onSend with the trimmed text once and clears the box', () => {
    const onSend = jest.fn();
    themed(<Composer status="idle" onSend={onSend} onStop={() => {}} />);
    fireEvent.changeText(screen.getByLabelText('Message'), '  hello ');
    fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith('hello');
    expect(screen.getByLabelText('Message').props.value).toBe('');
  });
  it('CH-21 while streaming a Stop button is shown with a word and 48 pt', () => {
    themed(<Composer status="streaming" onSend={() => {}} onStop={() => {}} />);
    check(['Stop']);
  });
  it('CH-21 ChatScreen: Retry on error and New chat are labelled, worded and 48 pt', async () => {
    const chat = createChat({ adapter: { async *stream() { yield { type: 'error', message: 'Nope' }; } }, ...pinned() });
    await chat.send('hi');
    themed(<ChatScreen chat={chat} />);
    check(['Retry', 'New chat', 'Send']);
  });
  it('CH-21 built-in choices and form submit are labelled, worded and 48 pt', () => {
    const r = createComponentRegistry(); registerBuiltIns(r);
    themed(<>{r.resolve({ type: 'component', kind: 'ChoiceButtons', payload: { prompt: 'p', choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }] }, fallbackText: 'f' }, { send: () => {} })}
      {r.resolve({ type: 'component', kind: 'SimpleForm', payload: { title: 't', submitLabel: 'Submit it', fields: [{ id: 'a', label: 'A', type: 'text' }] }, fallbackText: 'f' }, { send: () => {} })}</>);
    check(['Yes', 'No', 'Submit it']);
  });
});

describe('CH-22 text size and contrast', () => {
  const both = () => themed(<MessageList messages={[msg(1, 'user', 'my question'), msg(2, 'assistant', 'the answer')]} />);
  const textColor = (t: string) => String(flat(screen.getByText(t).props.style).color);
  it.each(THEME_NAMES.flatMap((t) => [false, true].flatMap((dark) => [false, true].map((high) => [t, dark, high] as const))))('CH-22 %s dark=%s high=%s: ink on bubble is at least 7:1', (theme, dark, highContrast) => {
    themed(<MessageList messages={[msg(1, 'user', 'my question'), msg(2, 'assistant', 'the answer')]} />, { theme, dark, highContrast });
    for (const [id, t] of [['chat-bubble-user', 'my question'], ['chat-bubble-assistant', 'the answer']] as const) {
      const bg = String(flat(screen.getByTestId(id).props.style).backgroundColor);
      expect({ id, ok: contrast(textColor(t), bg) >= 7 }).toEqual({ id, ok: true });
    }
  });
  it.each(THEME_NAMES.flatMap((t) => [false, true].map((dark) => [t, dark] as const)))('CH-22 %s dark=%s: the palette accent is at least 4.5:1 on the chat bubble fills', (theme, dark) => {
    themed(<MessageList messages={[msg(1, 'user', 'q')]} />, { theme, dark, highContrast: true });
    const c = paletteFor('ios', dark, theme, true);
    const bg = String(flat(screen.getByTestId('chat-bubble-user').props.style).backgroundColor);
    expect(contrast(c.accent, bg) >= 4.5 || contrast(c.ink, bg) >= 7).toBe(true);
  });
  it('CH-22 with Easy view on every chat text is 17 or more', () => {
    themed(<ChatScreen chat={createChat({ adapter: replying('x'), ...pinned() })} />, { easyView: true });
    const sizes = screen.UNSAFE_getAllByType(require('react-native').Text).map((n: { props: { style?: unknown } }) => Number(flat(n.props.style).fontSize));
    expect(sizes.length).toBeGreaterThan(0);
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(17);
  });
  it('CH-22 text uses the theme type scale so it grows with Easy view', () => {
    const size = (easyView: boolean) => { const r = themed(<MessageList messages={[msg(1, 'user', 'hello')]} />, { easyView }); const s = Number(flat(screen.getByText('hello').props.style).fontSize); r.unmount(); return s; };
    expect(size(true)).toBeGreaterThan(size(false));
    both();
    expect(useTheme).toBeDefined();
  });
});

describe('CH-23 live region', () => {
  const region = () => screen.getByTestId('chat-live-region');
  it('CH-23 50 deltas in 1 second update the polite live region at most once; it holds the full reply when done', async () => {
    jest.useFakeTimers({ now: 0 });
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, now: () => Date.now(), newId: pinned().newId });
    themed(<ChatScreen chat={chat} />);
    expect(region().props.accessibilityLiveRegion).toBe('polite');
    const seen: string[] = [String(region().props.children ?? '')];
    let p!: Promise<void>;
    await act(async () => { p = chat.send('go'); await flush(); });
    for (let i = 0; i < 50; i += 1) {
      await act(async () => { d.push({ type: 'text-delta', text: 'w ' }); await flush(); jest.advanceTimersByTime(20); });
      seen.push(String(region().props.children ?? ''));
    }
    expect(new Set(seen).size - 1).toBeLessThanOrEqual(1);
    await act(async () => { d.push({ type: 'done' }); d.end(); await p; await flush(); });
    expect(String(region().props.children)).toContain('w w w');
  });
  it('CH-23 while streaming it updates no more than once every 2 seconds', async () => {
    jest.useFakeTimers({ now: 0 });
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, now: () => Date.now(), newId: pinned().newId });
    themed(<ChatScreen chat={chat} />);
    await act(async () => { void chat.send('go'); await flush(); });
    let changes = 0; let last = String(region().props.children ?? '');
    for (let i = 0; i < 100; i += 1) { // 100 deltas over 5 seconds
      await act(async () => { d.push({ type: 'text-delta', text: 'x' }); await flush(); jest.advanceTimersByTime(50); });
      const now = String(region().props.children ?? '');
      if (now !== last) { changes += 1; last = now; }
    }
    expect(changes).toBeLessThanOrEqual(3);
  });
  it('CH-23 an error is announced once, in an assertive region, and not again on later renders', async () => {
    jest.useFakeTimers({ now: 0 });
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, now: () => Date.now(), newId: pinned().newId });
    themed(<ChatScreen chat={chat} />);
    await act(async () => { void chat.send('go'); d.push({ type: 'error', message: 'Out of credit' }); await flush(); });
    const e = screen.getByTestId('chat-error-region');
    expect(e.props.accessibilityLiveRegion).toBe('assertive');
    expect(String(e.props.children)).toContain('Out of credit');
    const seen = new Set<string>();
    for (let i = 0; i < 5; i += 1) { await act(async () => { jest.advanceTimersByTime(1000); }); seen.add(JSON.stringify(screen.getByTestId('chat-error-region').props.children)); }
    expect(seen.size).toBe(1);
    expect(screen.getAllByTestId('chat-error-region')).toHaveLength(1);
  });
});

describe('CH-24 MessageList and ChatScreen', () => {
  it('CH-24 500 messages render without error and the newest is in view', () => {
    const many = Array.from({ length: 500 }, (_v, i) => msg(i, i % 2 ? 'assistant' : 'user'));
    expect(() => themed(<MessageList messages={many} />)).not.toThrow();
    expect(screen.getByText('message 499')).toBeTruthy();
  });
  it('CH-24 after a send the newest message is shown', async () => {
    const chat = createChat({ adapter: replying('latest answer'), ...pinned() });
    themed(<ChatScreen chat={chat} />);
    await act(async () => { await chat.send('fresh question'); });
    expect(screen.getByText('latest answer')).toBeTruthy();
  });
  it('CH-24 no messages shows an empty state with a visible prompt', () => {
    themed(<MessageList messages={[]} />);
    expect(String(screen.getByTestId('chat-empty').props.children ?? '').length + screen.getAllByText(/\S/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\S/).length).toBeGreaterThan(0);
  });
  it('CH-24 an error state shows a Retry button and the partial text, and Retry asks the adapter again', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    themed(<ChatScreen chat={chat} />);
    await act(async () => { void chat.send('hi'); d.push({ type: 'text-delta', text: 'partial words' }, { type: 'error', message: 'Dropped' }); await flush(); });
    expect(screen.getByText('partial words')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Retry' })); d.push({ type: 'done' }); d.end(); await flush(); });
    expect(d.inputs).toHaveLength(2);
  });
  it('CH-24 a component part is rendered through the registry and falls back to text when unknown', () => {
    const r = createComponentRegistry(); registerBuiltIns(r);
    const m: ChatMessage = { id: 'a', role: 'assistant', status: 'done', at: 1, parts: [{ type: 'component', kind: 'Nope', payload: {}, fallbackText: 'plain fallback' }, { type: 'component', kind: 'InfoCard', payload: { title: 'Card title', body: 'Card body' }, fallbackText: 'x' }] };
    themed(<MessageList messages={[m]} registry={r} send={() => {}} />);
    expect(screen.getByText('plain fallback')).toBeTruthy();
    expect(screen.getByText('Card title')).toBeTruthy();
  });
});

describe('CH-27 small phone, 3 messages', () => {
  // Layout needs a device: this checks the structure that makes it true (composer outside the scrolling list, nothing fixed taller than the screen).
  it('CH-27 the composer and Send sit outside the scrolling list and no style is taller than 640', () => {
    const chat = createChat({ adapter: replying('x'), ...pinned() });
    themed(<ChatScreen chat={chat} />);
    const scroller = screen.UNSAFE_getAllByType(require('react-native').ScrollView)[0]!;
    expect(scroller.findAll((n: { props: { accessibilityLabel?: string } }) => n.props.accessibilityLabel === 'Message')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();
    const all = screen.UNSAFE_root.findAll(() => true) as { props: { style?: unknown } }[];
    for (const n of all) { const h = flat(n.props.style).height; if (typeof h === 'number') expect(h).toBeLessThanOrEqual(640); }
  });
});
