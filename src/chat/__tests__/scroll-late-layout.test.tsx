// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CS-16..CS-19 (docs/product/SPEC-CHAT-LAYER.md, "Scroll on append"): late card layout. Written first, red, by qa-tdd.
// Front-door finding (real browser 360x640): on web the ScrollView contentSizeChange fires BEFORE the new card's wrapper onLayout, so MessageList has no
// partBox for the appended card and falls back to the bubble top (Copy button at 1254 px in a 640 viewport). Contract fixed here:
//  - a contentSizeChange that follows an append of a component part whose layout is not known yet does NOT scroll (no scrollTo, no scrollToEnd).
//  - that part's own onLayout then triggers ONE scrollTo by the CS-1/CS-2 rule (shorter than viewport: cardBottom - VP <= y <= cardTop; taller:
//    y === bubble y + part y - SPACE.md), only if the reader is still following. Re-layout of a part that was not just appended never scrolls.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, Text } from 'react-native';
import { SPACE, ThemeProvider } from '../../native';
import { createComponentRegistry, MessageList, type ChatMessage } from '../index';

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


// Web order: rerender, bubble layout (grown), contentSizeChange, and only then the new card's own layout.
const append = (view: ReturnType<typeof mounted>['view'], label: string, bubbleH: number) => {
  view.rerender(ui([user, asst([part('timeline'), part('result'), part(label)])]));
  fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(BUBBLE_Y, bubbleH));
  fireEvent(screen.UNSAFE_getByType(ScrollView), 'contentSizeChange', 300, BUBBLE_Y + bubbleH + 16);
};

describe('CS-16..CS-19 a card whose layout arrives after contentSizeChange', () => {
  it('CS-16 waits for the new card layout, then does one scrollTo that keeps the card in view, never scrollToEnd', () => {
    const { view, end, to } = mounted();
    append(view, 'choices', 630);
    const before = { end: end.mock.calls.length, to: to.mock.calls.length };
    lay('choices');
    const top = BUBBLE_Y + REL.choices![0], bottom = top + REL.choices![1];
    expect({ before, after: { end: end.mock.calls.length, calls: to.mock.calls.length, inRange: ys(to).every((y) => y >= bottom - VP && y <= top) } })
      .toEqual({ before: { end: 0, to: 0 }, after: { end: 0, calls: 1, inRange: true } });
  });
  it('CS-17 a card taller than the viewport aligns its own top less SPACE.md after its late layout', () => {
    const { view, end, to } = mounted();
    append(view, 'huge', 1210);
    const before = to.mock.calls.length;
    lay('huge');
    expect({ before, end: end.mock.calls.length, ys: ys(to) }).toEqual({ before: 0, end: 0, ys: [BUBBLE_Y + REL.huge![0] - SPACE.md] });
  });
  it('CS-18 (guard) when the reader scrolled away first, the late layout does not move the list', () => {
    const { view, end, to } = mounted();
    fireEvent(screen.UNSAFE_getByType(ScrollView), 'scroll', { nativeEvent: { contentOffset: { x: 0, y: 0 }, contentSize: { width: 300, height: 2000 }, layoutMeasurement: { width: 300, height: VP } } });
    append(view, 'choices', 630);
    lay('choices');
    expect({ end: end.mock.calls.length, to: to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
  it('CS-19 (guard) a re-layout of an older card, before or after the append has been handled, never scrolls', () => {
    const { view, end, to } = mounted();
    lay('timeline'); // nothing appended yet
    const idle = to.mock.calls.length;
    append(view, 'choices', 630);
    lay('choices');
    end.mockClear(); to.mockClear();
    fireEvent(screen.getByText('CARD timeline'), 'layout', layout(12, 340));
    fireEvent(screen.getByText('CARD result'), 'layout', layout(364, 150));
    expect({ idle, end: end.mock.calls.length, to: to.mock.calls.length }).toEqual({ idle: 0, end: 0, to: 0 });
  });
});
