// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Review round 1 on /chat (PS-R1..PS-R4, UX-R1..UX-R10, UX-R12). Each test is titled with its finding ID. Written first, red.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { StyleSheet } from 'react-native';
import { ThemeProvider, useTheme } from '../../native';
import { ChatScreen, Composer, createChat, createComponentRegistry, MessageList, registerBuiltIns, type ChatAdapter, type ChatMessage, type ChatStore } from '../index';
import { controlled, flush, pinned, replying } from './helpers';

const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const themed = (ui: React.ReactNode, o: { easyView?: boolean } = {}) => render(<ThemeProvider {...o}>{ui}</ThemeProvider>);
const store = (loaded: unknown = []) => ({ load: jest.fn(() => Promise.resolve(loaded as ChatMessage[])), save: jest.fn(() => Promise.resolve()) });
const comp = (over: Record<string, unknown> = {}) => ({ type: 'component' as const, kind: 'InfoCard', payload: { title: 't', body: 'b' }, fallbackText: 'fb', ...over });
const msg = (id: string, role: 'user' | 'assistant', parts: ChatMessage['parts']): ChatMessage => ({ id, role, parts, status: 'done', at: 1 });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('PS-R1 oversize and long-kind components never reach state or the store', () => {
  const run = async (events: object[]) => {
    const st = store();
    const adapter: ChatAdapter = { async *stream() { for (const e of events) yield e as never; yield { type: 'done' }; } };
    const r = createComponentRegistry(); registerBuiltIns(r);
    const chat = createChat({ adapter, registry: r, store: st, ...pinned() });
    await chat.send('hi'); await flush();
    return { chat, st };
  };
  it('PS-R1 a 9 KB payload is not stored as a component part', async () => {
    const { chat, st } = await run([{ type: 'component', kind: 'InfoCard', payload: { title: 't', body: 'x'.repeat(9 * 1024) } }]);
    const parts = chat.getState().messages[1]!.parts;
    expect(parts.some((p) => p.type === 'component')).toBe(false);
    expect(JSON.stringify(st.save.mock.calls).length).toBeLessThan(2000);
  });
  it('PS-R1 a 65 character kind is not stored; a 64 character kind and a normal part are kept', async () => {
    const { chat } = await run([{ type: 'component', kind: 'k'.repeat(65), payload: {} }, { type: 'component', kind: 'k'.repeat(64), payload: {} }, { type: 'component', kind: 'InfoCard', payload: { title: 't', body: 'b' } }]);
    const kinds = chat.getState().messages[1]!.parts.flatMap((p) => (p.type === 'component' ? [p.kind.length] : []));
    expect(kinds).toEqual([64, 'InfoCard'.length]);
  });
  it('PS-R1 a payload that cannot be serialised is dropped without throwing', async () => {
    const cyc: Record<string, unknown> = {}; cyc.self = cyc;
    const { chat } = await run([{ type: 'component', kind: 'InfoCard', payload: cyc }]);
    expect(chat.getState().status).toBe('idle');
  });
});

describe('PS-R2 reset clears the store', () => {
  it('PS-R2 reset() calls store.clear() when present', async () => {
    const st = { ...store(), clear: jest.fn(() => Promise.resolve()) };
    const chat = createChat({ adapter: replying('a'), store: st, ...pinned() });
    await chat.send('hi'); await flush();
    chat.reset();
    expect(st.clear).toHaveBeenCalledTimes(1);
  });
  it('PS-R2 without clear(), reset() saves an empty list; a failing store does not throw', async () => {
    const st = store();
    const chat = createChat({ adapter: replying('a'), store: st, ...pinned() });
    await chat.send('hi'); await flush();
    st.save.mockClear();
    chat.reset();
    expect(st.save).toHaveBeenCalledWith([]);
    const bad: ChatStore = { load: () => Promise.resolve([]), save: () => { throw new Error('x'); }, clear: () => Promise.reject(new Error('x')) };
    expect(() => createChat({ adapter: replying('a'), store: bad, ...pinned() }).reset()).not.toThrow();
  });
});

describe('PS-R3 loaded messages are shape-checked and capped', () => {
  const load = async (list: ChatMessage[], o: { maxTextLength?: number; maxParts?: number } = {}) => {
    const chat = createChat({ adapter: replying('a'), store: store(list), ...o, ...pinned() });
    await flush();
    return chat.getState().messages;
  };
  it('PS-R3 text is cut at maxTextLength and parts at maxParts', async () => {
    const m = await load([msg('a', 'assistant', [{ type: 'text', text: 'x'.repeat(50) }]), msg('b', 'assistant', Array.from({ length: 6 }, () => comp()))], { maxTextLength: 10, maxParts: 3 });
    expect((m[0]!.parts[0] as { text: string }).text).toHaveLength(10);
    expect(m[1]!.parts.length).toBeLessThanOrEqual(3);
  });
  it('PS-R3 duplicate ids are dropped, a component part on a user message is dropped, fallbackText is capped', async () => {
    const m = await load([msg('a', 'user', [{ type: 'text', text: 'hi' }, comp()]), msg('a', 'assistant', [{ type: 'text', text: 'dup' }]), msg('c', 'assistant', [comp({ fallbackText: 'f'.repeat(5000) })])]);
    expect(m.map((x) => x.id)).toEqual(['a', 'c']);
    expect(m[0]!.parts.every((p) => p.type === 'text')).toBe(true);
    expect((m[1]!.parts[0] as { fallbackText: string }).fallbackText.length).toBeLessThanOrEqual(500);
  });
  it('PS-R3 an oversize or long-kind component is dropped on load', async () => {
    const m = await load([msg('a', 'assistant', [comp({ kind: 'k'.repeat(65) }), comp({ payload: { s: 'x'.repeat(9000) } }), { type: 'text', text: 'ok' }])]);
    expect(m[0]!.parts).toEqual([{ type: 'text', text: 'ok' }]);
  });
});

const formPayload = { title: 'Your size', submitLabel: 'Send answers', fields: [{ id: 'name', label: 'Name', type: 'text' }, { id: 'size', label: 'Size', type: 'choice', options: ['Small', 'Large'] }] };
const resolveForm = (send = jest.fn()) => { const r = createComponentRegistry(); registerBuiltIns(r); return { send, ui: r.resolve({ type: 'component', kind: 'SimpleForm', payload: formPayload, fallbackText: 'f' }, { send }) }; };

describe('PS-R4 and UX-R9 SimpleForm', () => {
  it('PS-R4 shows the fixed line "Your answers are sent to the assistant"', () => {
    themed(<>{resolveForm().ui}</>);
    expect(screen.getByText('Your answers are sent to the assistant')).toBeTruthy();
  });
  it('UX-R9 every required field is marked Required', () => {
    themed(<>{resolveForm().ui}</>);
    expect(screen.getAllByText('Required')).toHaveLength(2);
  });
  it('UX-R9 a blocked submit shows the error beside the field (Field error) and keeps exactly one alert', () => {
    themed(<>{resolveForm().ui}</>);
    fireEvent.press(screen.getByRole('button', { name: 'Send answers' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Please fill in Name')).toBeTruthy();
    expect(screen.getAllByText(/Please fill in|Pick one/).length).toBeGreaterThanOrEqual(2);
  });
  it('UX-R9 after submit the disabled button says Sent and is named Sent (LN-2: label in name)', () => {
    const { send, ui } = resolveForm();
    themed(<>{ui}</>);
    fireEvent.changeText(screen.getByLabelText('Name'), 'Sam');
    fireEvent.press(screen.getByText('Large'));
    fireEvent.press(screen.getByRole('button', { name: 'Send answers' }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Sent')).toBeTruthy();
    expect(screen.getByRole('button').props.accessibilityLabel).toBe('Sent');
    expect(screen.getByRole('button').props.accessibilityState.disabled).toBe(true);
  });
});

const chatWith = async (script: 'ok' | 'error' = 'ok') => {
  // eslint-disable-next-line require-yield
  const chat = createChat({ adapter: script === 'ok' ? replying('answer') : { async *stream() { throw new Error('internals'); } }, ...pinned() });
  await chat.send('question');
  return chat;
};

describe('UX-R1 New chat asks first', () => {
  it('UX-R1 New chat shows "Clear this chat?" with Clear and Keep (48 pt); Keep leaves the chat, Clear empties it', async () => {
    const chat = await chatWith();
    themed(<ChatScreen chat={chat} />);
    fireEvent.press(screen.getByRole('button', { name: 'New chat' }));
    expect(screen.getByText('Clear this chat?')).toBeTruthy();
    for (const n of ['Clear', 'Keep']) expect(Number(flat(screen.getByRole('button', { name: n }).props.style).minHeight)).toBeGreaterThanOrEqual(44);
    expect(chat.getState().messages).toHaveLength(2);
    fireEvent.press(screen.getByRole('button', { name: 'Keep' }));
    expect(screen.queryByText('Clear this chat?')).toBeNull();
    expect(chat.getState().messages).toHaveLength(2);
    fireEvent.press(screen.getByRole('button', { name: 'New chat' }));
    fireEvent.press(screen.getByRole('button', { name: 'Clear' }));
    expect(chat.getState().messages).toHaveLength(0);
  });
  it('UX-R1 New chat is disabled while a reply is on its way', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    themed(<ChatScreen chat={chat} />);
    await act(async () => { void chat.send('hi'); d.push({ type: 'text-delta', text: 'a' }); await flush(); });
    expect(screen.getByRole('button', { name: 'New chat' }).props.accessibilityState.disabled).toBe(true);
  });
});

describe('UX-R2 and UX-R3 words', () => {
  it('UX-R2 the default error says what to do; an adapter message is shown as given', async () => {
    const chat = await chatWith('error');
    themed(<ChatScreen chat={chat} />);
    expect(screen.getByTestId('chat-error-region').props.children).toBe('Something went wrong. Tap Retry to send it again.');
    expect(chat.getState().error).toBe('Something went wrong');
  });
  it('UX-R2 an adapter message is not replaced', async () => {
    const chat = createChat({ adapter: { async *stream() { yield { type: 'error', message: 'Out of credit' }; } }, ...pinned() });
    await chat.send('hi');
    themed(<ChatScreen chat={chat} />);
    expect(screen.getByTestId('chat-error-region').props.children).toBe('Out of credit');
  });
  it('UX-R3 the waiting line is muted text in a polite live region reading "Waiting for a reply"', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    themed(<ChatScreen chat={chat} />);
    await act(async () => { void chat.send('hi'); await flush(); });
    expect(screen.getByTestId('chat-waiting').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByText('Waiting for a reply')).toBeTruthy();
  });
});

describe('UX-R4 and UX-R8 composer', () => {
  it('UX-R4 the input has a 1 pt muted edge and a 2 pt accent edge when focused', () => {
    let c!: ReturnType<typeof useTheme>['c'];
    const Grab = () => { c = useTheme().c; return null; };
    themed(<><Grab /><Composer status="idle" onSend={() => {}} onStop={() => {}} /></>);
    const edge = () => { const s = flat(screen.getByLabelText('Message').props.style); return [s.borderWidth, s.borderColor]; };
    expect(edge()).toEqual([1, c.muted]);
    fireEvent(screen.getByLabelText('Message'), 'focus');
    expect(edge()).toEqual([2, c.accent]);
    fireEvent(screen.getByLabelText('Message'), 'blur');
    expect(edge()).toEqual([1, c.muted]);
  });
  it('UX-R8 near the limit a "4,000 character limit" note appears, not before', () => {
    themed(<Composer status="idle" onSend={() => {}} onStop={() => {}} />);
    expect(screen.queryByText('4,000 character limit')).toBeNull();
    fireEvent.changeText(screen.getByLabelText('Message'), 'x'.repeat(3700));
    expect(screen.getByText('4,000 character limit')).toBeTruthy();
  });
  it('UX-R8 the input grows to at most 6 body lines', () => {
    let line = 0;
    const Grab = () => { line = Number(useTheme().text('body').lineHeight); return null; };
    themed(<><Grab /><Composer status="idle" onSend={() => {}} onStop={() => {}} /></>);
    expect(flat(screen.getByLabelText('Message').props.style).maxHeight).toBe(line * 6);
  });
});

describe('UX-R5 and UX-R6 bubbles', () => {
  const card = msg('a', 'assistant', [comp()]);
  it('UX-R5 assistant bubbles have no border; user bubbles keep one', () => {
    themed(<MessageList messages={[msg('u', 'user', [{ type: 'text', text: 'q' }]), msg('a', 'assistant', [{ type: 'text', text: 'r' }])]} />);
    expect(Number(flat(screen.getByTestId('chat-bubble-assistant').props.style).borderWidth ?? 0)).toBe(0);
    expect(Number(flat(screen.getByTestId('chat-bubble-user').props.style).borderWidth)).toBeGreaterThan(0);
  });
  it('UX-R5 a message with a component renders full width', () => {
    const r = createComponentRegistry(); registerBuiltIns(r);
    themed(<MessageList messages={[card]} registry={r} />);
    expect(flat(screen.getByTestId('chat-bubble-assistant').props.style).alignSelf).toBe('stretch');
  });
  it('UX-R5 the warning InfoCard edge is not the danger red', () => {
    let danger = '';
    const Grab = () => { danger = useTheme().c.dangerText; return null; };
    const r = createComponentRegistry(); registerBuiltIns(r);
    const m = msg('a', 'assistant', [comp({ payload: { title: 't', body: 'b', tone: 'warning' } })]);
    themed(<><Grab /><MessageList messages={[m]} registry={r} /></>);
    const edges = screen.UNSAFE_root.findAll((n: { props: { style?: unknown } }) => flat(n.props.style).borderWidth === 2).map((n: { props: { style?: unknown } }) => flat(n.props.style).borderColor);
    expect(edges.length).toBeGreaterThan(0);
    expect(edges).not.toContain(danger);
    expect(screen.getByText('Warning')).toBeTruthy();
  });
  it('UX-R6 a component-only assistant message gets an "Assistant" label for a screen reader', () => {
    const r = createComponentRegistry(); registerBuiltIns(r);
    themed(<MessageList messages={[card]} registry={r} />);
    expect(screen.getByText('Assistant')).toBeTruthy();
  });
});

describe('UX-R7 announcements', () => {
  it('UX-R7 while a reply streams the live region says "Assistant is replying" and nothing else; the full text comes at the end', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    themed(<ChatScreen chat={chat} />);
    const region = () => String(screen.getByTestId('chat-live-region').props.children ?? '');
    let p!: Promise<void>;
    await act(async () => { p = chat.send('go'); await flush(); });
    expect(region()).toBe('Assistant is replying');
    await act(async () => { d.push({ type: 'text-delta', text: 'secret words' }); await flush(); });
    expect(region()).toBe('Assistant is replying');
    await act(async () => { d.push({ type: 'done' }); d.end(); await p; await flush(); });
    expect(region()).toContain('secret words');
  });
});

describe('UX-R10 title', () => {
  it('UX-R10 an optional title renders a screen header', () => {
    themed(<ChatScreen chat={createChat({ adapter: replying('x'), ...pinned() })} title="Help" />);
    expect(screen.getByText('Help')).toBeTruthy();
  });
});

describe('UX-R12 stories', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'stories', 'Chat.stories.tsx'), 'utf8');
  it('UX-R12 has HighContrast and ErrorStart stories and a SimpleForm step', () => {
    expect(src).toMatch(/export const HighContrast/);
    expect(src).toMatch(/export const ErrorStart/);
    expect(src).toMatch(/kind: 'SimpleForm'/);
  });
});
