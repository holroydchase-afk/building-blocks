// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CS-10..CS-12 (docs/product/SPEC-CHAT-LAYER.md, "Scroll on append"): MessageList stays "following" after its own scroll. Written first, red, by qa-tdd.
// Front-door finding (real browser 360x640): after MessageList scrolls itself (scrollTo(last.y) for a newest bubble taller than the viewport),
// the scroll event reports a position whose gap to a content that then GROWS (a card finishes laying out, the reply arrives) is over 80 px,
// so onScroll flipped atEnd to false and the next contentSizeChange never scrolled: the newest card stayed below the fold. Contract fixed here:
//  - after its own scroll the list keeps following until the reader scrolls UP more than 80 px from the position it placed them at.
//  - a short list (no placement by the list) keeps today's rule: a measured gap of 80 px or more means the reader scrolled away.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView } from 'react-native';
import { ThemeProvider } from '../../native';
import { MessageList, type ChatMessage } from '../index';

const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height } } });
const scroll = (y: number, content: number, viewport: number) => ({ nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 300, height: content }, layoutMeasurement: { width: 300, height: viewport } } });
const text = (id: string, role: 'user' | 'assistant', t: string): ChatMessage => ({ id, role, status: 'done', at: 1, parts: [{ type: 'text', text: t }] });
const ui = (messages: ChatMessage[]) => <ThemeProvider><MessageList messages={messages} /></ThemeProvider>;
const spies = () => ({ end: jest.spyOn(ScrollView.prototype as never, 'scrollToEnd'), to: jest.spyOn(ScrollView.prototype as never, 'scrollTo') });
const ys = (to: jest.SpyInstance) => to.mock.calls.map((c) => (c[0] as { y: number }).y);
afterEach(() => jest.restoreAllMocks());

// Viewport 300; the newest (assistant) bubble sits at y 100 and is 400 tall, taller than the viewport, so the list places the reader at y 100.
const placed = () => {
  const s = spies();
  render(ui([text('a', 'user', 'hi'), text('b', 'assistant', 'a long reply')]));
  const sv = screen.UNSAFE_getByType(ScrollView);
  fireEvent(sv, 'layout', layout(0, 300));
  fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(100, 400));
  fireEvent(sv, 'contentSizeChange', 300, 520);
  return { sv, ...s };
};

describe('CS-10..CS-11 after the list scrolls itself to a tall newest bubble', () => {
  it('CS-10 a scroll event at the placed position, then the bubble and content growing, scrolls to the bubble top again', () => {
    const { sv, to } = placed();
    expect(ys(to)).toEqual([100]); // the placement itself
    fireEvent(sv, 'scroll', scroll(100, 520, 300)); // measured gap 120: the old rule drops "following" here
    to.mockClear();
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(100, 700));
    fireEvent(sv, 'contentSizeChange', 300, 820);
    expect(ys(to)).toEqual([100]);
  });
  it('CS-11 (guard) a reader who scrolled up more than 80 px above the placed position is left alone when the content grows', () => {
    const { sv, end, to } = placed();
    fireEvent(sv, 'scroll', scroll(100, 520, 300)); // the glide landed at the placed y 100
    fireEvent(sv, 'scroll', scroll(0, 520, 300)); // the reader scrolled up 100 px
    end.mockClear(); to.mockClear();
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(100, 700));
    fireEvent(sv, 'contentSizeChange', 300, 820);
    expect({ end: end.mock.calls.length, to: to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
});

describe('CS-13 the list own animated scroll glides from 0 to the placed y 100', () => {
  it('CS-13 a throttled mid-glide scroll event (y 30, between start and target) is not the reader: growth still scrolls to the bubble top', () => {
    const { sv, to } = placed();
    fireEvent(sv, 'scroll', scroll(30, 520, 300)); // old rule reads gap 190 and drops following
    to.mockClear();
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(100, 700));
    fireEvent(sv, 'contentSizeChange', 300, 820);
    expect(ys(to)).toEqual([100]);
  });
});

describe('CS-12 a short list the list never placed', () => {
  it('CS-12 (guard, as CS-7) a scroll event far from the end means the reader scrolled away: appending does not scroll', () => {
    const s = spies();
    const view = render(ui([text('a', 'user', 'hi')]));
    const sv = screen.UNSAFE_getByType(ScrollView);
    fireEvent(sv, 'layout', layout(0, 640));
    fireEvent(sv, 'contentSizeChange', 300, 200); // short content: scrollToEnd, no placement
    fireEvent(sv, 'scroll', scroll(0, 2000, 640));
    s.end.mockClear(); s.to.mockClear();
    view.rerender(ui([text('a', 'user', 'hi'), text('b', 'assistant', 'reply')]));
    fireEvent(sv, 'contentSizeChange', 300, 2100);
    expect({ end: s.end.mock.calls.length, to: s.to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
});

// CS-14..CS-15: sending re-pins. The browser clamps scrollTop while the content briefly shrinks and fires a scroll event (223 -> 184) that reads as
// "reader scrolled away" before the reply's contentSizeChange arrives. Appending a NEW USER message keeps the list following for the next 1.5 s.
const awayThenAppend = (withUser: boolean) => {
  const s = spies();
  const a = text('a', 'assistant', 'hello');
  const view = render(ui([a]));
  const sv = screen.UNSAFE_getByType(ScrollView);
  fireEvent(sv, 'layout', layout(0, 640));
  fireEvent(sv, 'contentSizeChange', 300, 500);
  fireEvent(sv, 'scroll', scroll(0, 2000, 640)); // reader away, as CS-12
  let msgs = [a];
  if (withUser) { msgs = [a, text('u2', 'user', 'tap')]; view.rerender(ui(msgs)); }
  fireEvent(sv, 'scroll', scroll(184, 984, 640)); // browser clamp while the content shrinks: gap 160
  msgs = [...msgs, text('r', 'assistant', 'reply')];
  view.rerender(ui(msgs));
  s.end.mockClear(); s.to.mockClear();
  fireEvent(screen.getAllByTestId('chat-bubble-assistant').slice(-1)[0]!, 'layout', layout(900, 100));
  fireEvent(sv, 'contentSizeChange', 300, 1000);
  return s;
};
describe('CS-14..CS-15 sending a user message re-pins the list for a moment', () => {
  it('CS-14 a clamp-induced "away" scroll event right after a new user message does not stop the reply being scrolled to', () => {
    const s = awayThenAppend(true);
    expect(s.end.mock.calls.length + s.to.mock.calls.length).toBeGreaterThan(0);
  });
  it('CS-15 (guard) the same sequence without a new user message: a reader who scrolled away stays away', () => {
    const s = awayThenAppend(false);
    expect({ end: s.end.mock.calls.length, to: s.to.mock.calls.length }).toEqual({ end: 0, to: 0 });
  });
});
