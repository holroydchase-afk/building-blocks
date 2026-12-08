// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CS-1..CS-9 (docs/product/SPEC-CHAT-LAYER.md, "Scroll on append"): MessageList and ChatScreen. Written first, red, by qa-tdd.
// Front-door finding (headless chromium 360x640): cards appended to an existing assistant bubble (timeline + result + choices = 630 px)
// leave the bubble top 140 px above the header. Contract fixed here:
//  - the wrapper View of each component part reports onLayout (y relative to its bubble); a card's top = bubble y + part y.
//  - on the contentSizeChange that follows an APPEND of a component part to the existing last assistant message (same id, more parts,
//    new last part is a component) while the reader is at the end: ONE ref.scrollTo({ y }) and never scrollToEnd.
//    Card shorter than the viewport: cardBottom - viewport <= y <= cardTop (its top is in view). Taller: y === cardTop - SPACE.md
//    (CP-5/CP-6 in polish.test.tsx: a small margin above the card, clamped at 0).
//  - an in-place update (same part count) and a same-length re-render never scroll. Text growth, new messages and user-scrolled-away keep today's rules.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, Text } from 'react-native';
import { SPACE, ThemeProvider } from '../../native';
import { ChatScreen, createChat, createComponentRegistry, MessageList, type ChatEvent, type ChatMessage } from '../index';
import { controlled, flush, pinned } from './helpers';

const VP = 640;
const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height } } });
const registry = () => {
  const r = createComponentRegistry();
  r.register<{ label: string }>({ kind: 'Status', validate: (p) => ({ ok: true, value: p as { label: string } }), render: (v) => <Text>{`CARD ${v.label}`}</Text>, fallbackText: (p) => `card ${(p as { label: string }).label}` });
  return r;
};
const part = (label: string, id = label) => ({ type: 'component', kind: 'Status', payload: { label }, fallbackText: `card ${label}`, id }) as never;
const asst = (parts: unknown[], id = 'b'): ChatMessage => ({ id, role: 'assistant', status: 'done', at: 1, parts: parts as never });
const user: ChatMessage = { id: 'a', role: 'user', status: 'done', at: 1, parts: [{ type: 'text', text: 'hi' }] };
const ui = (messages: ChatMessage[]) => <ThemeProvider><MessageList messages={messages} registry={registry()} /></ThemeProvider>;

// Bubble 'b' at y 52, 630 tall: timeline (y 12, h 300), result (y 324, h 150), choices (y 486, h 120).
const BUBBLE_Y = 52;
const REL: Record<string, [number, number]> = { timeline: [12, 300], result: [324, 150], choices: [486, 120], huge: [486, 700] };

const spies = () => ({ end: jest.spyOn(ScrollView.prototype as never, 'scrollToEnd'), to: jest.spyOn(ScrollView.prototype as never, 'scrollTo') });
const lay = (label: string) => { const [y, h] = REL[label]!; fireEvent(screen.getByText(`CARD ${label}`), 'layout', layout(y, h)); };
const settle = (labels: string[], bubbleH: number) => {
  const sv = screen.UNSAFE_getByType(ScrollView);
  fireEvent(sv, 'layout', layout(0, VP));
  labels.forEach(lay); // cards first, then the bubble, so a bubble-only implementation is not fed card numbers
  fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(BUBBLE_Y, bubbleH));
  fireEvent(sv, 'contentSizeChange', 300, BUBBLE_Y + bubbleH + 16);
};
const mounted = () => {
  const s = spies();
  const view = render(ui([user, asst([part('timeline'), part('result')])]));
  settle(['timeline', 'result'], 482 + 12 - 12); // 494: two cards
  s.end.mockClear(); s.to.mockClear();
  return { view, ...s };
};
const ys = (to: jest.SpyInstance) => to.mock.calls.map((c) => (c[0] as { y: number }).y);
afterEach(() => jest.restoreAllMocks());

describe('CS-1..CS-2 appending a card to the existing assistant bubble scrolls to the new card', () => {
  it('CS-1 a card shorter than the viewport: one scrollTo that keeps its top in view, never scrollToEnd', () => {
    const { view, end, to } = mounted();
    view.rerender(ui([user, asst([part('timeline'), part('result'), part('choices')])]));
    settle(['timeline', 'result', 'choices'], 630);
    const top = BUBBLE_Y + REL.choices![0], bottom = top + REL.choices![1];
    expect({ scrolledToEnd: end.mock.calls.length > 0, calls: to.mock.calls.length, inRange: ys(to).every((y) => y >= bottom - VP && y <= top) }).toEqual({ scrolledToEnd: false, calls: 1, inRange: true });
  });
  it('CS-2 a card taller than the viewport aligns its own top less SPACE.md (bubble y + part y - margin), not the bubble top', () => {
    const { view, end, to } = mounted();
    view.rerender(ui([user, asst([part('timeline'), part('result'), part('huge')])]));
    settle(['timeline', 'result', 'huge'], 1210);
    expect({ scrolledToEnd: end.mock.calls.length > 0, ys: ys(to) }).toEqual({ scrolledToEnd: false, ys: [BUBBLE_Y + REL.huge![0] - SPACE.md] });
  });
});

describe('CS-3..CS-4 never scroll on an in-place update or a same-length re-render', () => {
  it('CS-3 a component-update that changes a card (same part count) and grows the content does not scroll', () => {
    const { view, end, to } = mounted();
    view.rerender(ui([user, asst([part('timeline'), { ...(part('result') as object), payload: { label: 'result' }, fallbackText: 'card result v2' } as never])]));
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'contentSizeChange', 300, 900);
    expect({ end: end.mock.calls.length, to: to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
  it('CS-4 re-rendering the same messages (new array, same length) with a size change does not scroll', () => {
    const { view, end, to } = mounted();
    view.rerender(ui([user, asst([part('timeline'), part('result')])]));
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'contentSizeChange', 300, 700);
    expect({ end: end.mock.calls.length, to: to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
});

describe('CS-5..CS-8 existing behaviour that must keep holding', () => {
  it('CS-5 (guard) text growing in the last message still follows the end', () => {
    const s = spies();
    const t = (text: string) => asst([{ type: 'text', text }]);
    const view = render(ui([user, t('hel')]));
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', layout(0, VP));
    s.end.mockClear();
    view.rerender(ui([user, t('hello there')]));
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'contentSizeChange', 300, 200);
    expect(s.end.mock.calls.length).toBeGreaterThan(0);
  });
  it('CS-6 (guard) a brand-new short assistant message after a card append still pins the bottom', () => {
    const { view, end, to } = mounted();
    view.rerender(ui([user, asst([part('timeline'), part('result')]), { ...user, id: 'c' }]));
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'contentSizeChange', 300, 600);
    expect({ end: end.mock.calls.length > 0, to: to.mock.calls.length }).toEqual({ end: true, to: 0 });
  });
  it('CS-7 when the reader has scrolled away, an appended card does not move the list', () => {
    const { view, end, to } = mounted();
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'scroll', { nativeEvent: { contentOffset: { x: 0, y: 0 }, contentSize: { width: 300, height: 2000 }, layoutMeasurement: { width: 300, height: VP } } });
    view.rerender(ui([user, asst([part('timeline'), part('result'), part('choices')])]));
    settle(['timeline', 'result', 'choices'], 630);
    expect({ end: end.mock.calls.length, to: to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
  it('CS-8 (guard) appending a text part (not a card) keeps following the end rather than jumping to a card', () => {
    const { view, end, to } = mounted();
    view.rerender(ui([user, asst([part('timeline'), part('result'), { type: 'text', text: 'Anything else?' }])]));
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'contentSizeChange', 300, 700);
    expect({ end: end.mock.calls.length > 0, to: to.mock.calls.length }).toEqual({ end: true, to: 0 });
  });
});

describe('CS-9 end to end through ChatScreen and the controller', () => {
  it('CS-9 a second streamed card appended to the open reply scrolls to that card; a component-update after it does not scroll', async () => {
    const s = spies();
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: registry(), ...pinned() });
    render(<ThemeProvider><ChatScreen chat={chat} registry={registry()} /></ThemeProvider>);
    const card = (label: string) => ({ type: 'component', id: label, kind: 'Status', payload: { label } }) as unknown as ChatEvent;
    const upd = (label: string) => ({ type: 'component-update', id: label, kind: 'Status', payload: { label } }) as unknown as ChatEvent;
    let p!: Promise<void>;
    await act(async () => { p = chat.send('go'); d.push(card('timeline')); await flush(); });
    const sv = screen.UNSAFE_getAllByType(ScrollView)[0]!;
    fireEvent(sv, 'layout', layout(0, VP));
    lay('timeline');
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(BUBBLE_Y, 324));
    fireEvent(sv, 'contentSizeChange', 300, 400);
    s.end.mockClear(); s.to.mockClear();
    await act(async () => { d.push(card('choices')); await flush(); });
    lay('timeline'); lay('choices');
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(BUBBLE_Y, 630));
    fireEvent(sv, 'contentSizeChange', 300, 700);
    expect({ end: s.end.mock.calls.length, ys: ys(s.to) }).toEqual({ end: 0, ys: [BUBBLE_Y + REL.choices![0] - SPACE.md] });
    s.end.mockClear(); s.to.mockClear();
    await act(async () => { d.push(upd('choices'), { type: 'done' }); d.end(); await p; await flush(); });
    fireEvent(sv, 'contentSizeChange', 300, 760);
    expect({ end: s.end.mock.calls.length, to: s.to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
});
