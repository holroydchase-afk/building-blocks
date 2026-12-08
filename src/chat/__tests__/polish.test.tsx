// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CP-1..CP-14 (docs/product/SPEC-CHAT-LAYER.md, "Chat polish"): the front-door product's UX review (5/10 at 360x640) asked for four
// kit-level fixes in src/chat. Written first, red, by qa-tdd. Jest cannot measure pixels, so layout is proved through styles:
// the left edge of a thing is the sum of the horizontal padding and margin of its host ancestors.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { contrast, SPACE, ThemeProvider, useTheme } from '../../native';
import { ChatScreen, Composer, createChat, createComponentRegistry, MessageList, registerBuiltIns, type ChatMessage } from '../index';
import { controlled, flush, pinned } from './helpers';

type Inst = ReturnType<typeof screen.getByTestId>;
const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const num = (v: unknown) => (typeof v === 'number' ? v : 0);
const themed = (ui: React.ReactNode, o: { dark?: boolean } = {}) => render(<ThemeProvider {...o}>{ui}</ThemeProvider>);
const grab = () => { const g = { c: undefined as unknown as ReturnType<typeof useTheme>['c'], minTarget: 0 }; const G = () => { const t = useTheme(); g.c = t.c; g.minTarget = t.minTarget; return null; }; return { g, G }; };
const reg = () => { const r = createComponentRegistry(); registerBuiltIns(r); return r; };
const card = (payload: Record<string, unknown>): ChatMessage => ({ id: 'a', role: 'assistant', status: 'done', at: 1, parts: [{ type: 'component', kind: 'InfoCard', payload, fallbackText: 'fb' }] });
const hosts = (n: Inst): Inst[] => { const out: Inst[] = []; for (let p = n.parent as Inst | null; p; p = p.parent as Inst | null) if (typeof p.type === 'string') out.push(p); return out; };
/** Left edge: the horizontal padding and margin of every host ancestor (not the node itself). */
const inset = (n: Inst) => hosts(n).reduce((sum, p) => { const s = flat(p.props.style); return sum + num(s.paddingLeft ?? s.paddingHorizontal ?? s.padding) + num(s.marginLeft ?? s.marginHorizontal ?? s.margin); }, 0);
const edges = (root: Inst) => (root as unknown as { findAll: (f: (n: Inst) => boolean) => Inst[] }).findAll((n) => typeof n.type === 'string' && flat(n.props.style).borderWidth !== undefined && flat(n.props.style).borderWidth !== 0);
const cardEdge = () => { const c = edges(screen.UNSAFE_root).filter((n) => n.props.testID === undefined && flat(n.props.style).borderRadius !== undefined); return flat(c[0]!.props.style); };

const readyChat = async (n = 1) => {
  const d = controlled();
  const chat = createChat({ adapter: d.adapter, registry: reg(), ...pinned() });
  for (let i = 0; i < n; i += 1) { const p = chat.send('hi'); d.push({ type: 'text-delta', text: 'ok' }, { type: 'done' }); await act(async () => { await p; await flush(); }); }
  return chat;
};

afterEach(() => jest.restoreAllMocks());

describe('CP-1..CP-4 only tappable and warning cards get a heavy edge; info is a neutral hairline', () => {
  it('CP-1 an info InfoCard has a 1 pt border in the theme line colour (not the 2 pt accent)', () => {
    const { g, G } = grab();
    themed(<><G /><MessageList messages={[card({ title: 't', body: 'b', tone: 'info' })]} registry={reg()} /></>);
    expect({ w: cardEdge().borderWidth, color: cardEdge().borderColor }).toEqual({ w: 1, color: g.c.line });
  });
  it('CP-2 an InfoCard with no tone (the default) is the same hairline', () => {
    const { g, G } = grab();
    themed(<><G /><MessageList messages={[card({ title: 't', body: 'b' })]} registry={reg()} /></>);
    expect({ w: cardEdge().borderWidth, color: cardEdge().borderColor }).toEqual({ w: 1, color: g.c.line });
  });
  it('CP-3 (guard) a warning card keeps its heavy dashed ink edge, never red; the word Warning stays', () => {
    const { g, G } = grab();
    themed(<><G /><MessageList messages={[card({ title: 't', body: 'b', tone: 'warning' })]} registry={reg()} /></>);
    expect({ w: cardEdge().borderWidth, style: cardEdge().borderStyle, color: cardEdge().borderColor }).toEqual({ w: 2, style: 'dashed', color: g.c.ink });
    expect(cardEdge().borderColor).not.toBe(g.c.dangerText);
    expect(screen.getByText('Warning')).toBeTruthy();
  });
  it('CP-4 the hairline is the same in dark mode, and no info card edge is the accent colour in either mode', () => {
    for (const dark of [false, true]) {
      const { g, G } = grab();
      const view = themed(<><G /><MessageList messages={[card({ title: 't', body: 'b', tone: 'info' })]} registry={reg()} /></>, { dark });
      expect({ dark, w: cardEdge().borderWidth, color: cardEdge().borderColor }).toEqual({ dark, w: 1, color: g.c.line });
      expect(cardEdge().borderColor).not.toBe(g.c.accent);
      view.unmount();
    }
  });
});

describe('CP-5..CP-6 the appended card keeps a small margin above it', () => {
  const VP = 640;
  const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height } } });
  const part = (id: string) => ({ type: 'component', kind: 'InfoCard', payload: { title: id, body: 'b' }, fallbackText: id, id }) as never;
  const msgs = (ids: string[], bubble = 'b'): ChatMessage[] => [{ id: 'u', role: 'user', status: 'done', at: 1, parts: [{ type: 'text', text: 'hi' }] }, { id: bubble, role: 'assistant', status: 'done', at: 1, parts: ids.map(part) }];
  const ui = (ids: string[]) => <ThemeProvider><MessageList messages={msgs(ids)} registry={reg()} /></ThemeProvider>;
  const run = (bubbleY: number, cardY: number, cardH: number) => {
    const to = jest.spyOn(ScrollView.prototype as never, 'scrollTo');
    const end = jest.spyOn(ScrollView.prototype as never, 'scrollToEnd');
    const view = render(ui(['one']));
    const sv = screen.UNSAFE_getByType(ScrollView);
    fireEvent(sv, 'layout', layout(0, VP));
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(bubbleY, 200));
    fireEvent(sv, 'contentSizeChange', 300, 400);
    to.mockClear(); end.mockClear();
    view.rerender(ui(['one', 'two']));
    // the wrapper View of the second card is the parent of its title text
    fireEvent(screen.getByText('two').parent!.parent!.parent!, 'layout', layout(cardY, cardH));
    fireEvent(screen.getByTestId('chat-bubble-assistant'), 'layout', layout(bubbleY, cardY + cardH + 24));
    fireEvent(sv, 'contentSizeChange', 300, bubbleY + cardY + cardH + 40);
    return { ys: to.mock.calls.map((c) => (c[0] as { y: number }).y), ends: end.mock.calls.length };
  };
  it('CP-5 one scrollTo at (bubble y + card y) minus SPACE.md, so the card top is not flush with the header', () => {
    const r = run(52, 324, 150);
    expect(r).toEqual({ ys: [52 + 324 - SPACE.md], ends: 0 });
  });
  it('CP-6 the margin never scrolls past the start of the content: y is clamped at 0', () => {
    const r = run(0, 4, 150);
    expect(r).toEqual({ ys: [0], ends: 0 });
  });
});

describe('CP-7..CP-8 New chat sits on the title row', () => {
  const rowOf = (n: Inst) => hosts(n).find((p) => flat(p.props.style).flexDirection === 'row');
  it('CP-7 with a title and messages, the title and New chat share one row, New chat trailing; no row holds New chat alone', async () => {
    const chat = await readyChat();
    themed(<ChatScreen chat={chat} title="Assistant" />);
    const title = screen.getByRole('header', { name: 'Assistant' });
    const row = rowOf(title)!;
    expect(row).toBeTruthy();
    expect(row.findAll((n) => n.props.accessibilityLabel === 'New chat' && typeof n.type === 'string').length).toBeGreaterThan(0);
    const style = flat(row.props.style);
    expect(['space-between', 'flex-end']).toContain(style.justifyContent);
    const own = rowOf(screen.getByRole('button', { name: 'New chat' }));
    expect(own).toBe(row); // the nearest row around New chat is the title row, not a band of its own
  });
  it('CP-8 asking "Clear this chat?" keeps Clear and Keep on that same title row, and Keep brings New chat back there', async () => {
    const chat = await readyChat();
    themed(<ChatScreen chat={chat} title="Assistant" />);
    fireEvent.press(screen.getByRole('button', { name: 'New chat' }));
    const title = screen.getByRole('header', { name: 'Assistant' });
    const row = rowOf(title)!;
    expect(row.findAll((n) => n.props.accessibilityLabel === 'Clear' && typeof n.type === 'string').length).toBeGreaterThan(0);
    fireEvent.press(screen.getByRole('button', { name: 'Keep' }));
    expect(rowOf(screen.getByRole('button', { name: 'New chat' }))).toBe(rowOf(screen.getByRole('header', { name: 'Assistant' })));
  });
});

describe('CP-9..CP-11 one divider above the composer, Send colour, Send aligned to the first line', () => {
  const dividers = () => (screen.UNSAFE_root as unknown as { findAll: (f: (n: Inst) => boolean) => Inst[] }).findAll((n) => typeof n.type === 'string' && num(flat(n.props.style).borderTopWidth) > 0);
  it('CP-9 ChatScreen draws exactly one divider line (borderTopWidth) between the list and the composer, in the line colour', async () => {
    const { g, G } = grab();
    const chat = await readyChat();
    themed(<><G /><ChatScreen chat={chat} /></>);
    const found = dividers() as Inst[];
    expect({ count: found.length, colors: found.map((n) => flat(n.props.style).borderTopColor) }).toEqual({ count: 1, colors: [g.c.line] });
  });
  it('CP-10 the Composer on its own has no divider (the host screen owns it), so a second one cannot stack', () => {
    themed(<Composer status="idle" onSend={() => {}} onStop={() => {}} />);
    expect((dividers() as Inst[]).length).toBe(0);
  });
  it('CP-11 Send is the accent colour with text, a muted fill when empty, in both themes; label contrast is AA when enabled', () => {
    for (const dark of [false, true]) {
      const { g, G } = grab();
      const view = themed(<><G /><Composer status="idle" onSend={() => {}} onStop={() => {}} /></>, { dark });
      const bg = () => flat(screen.getByRole('button', { name: 'Send' }).props.style).backgroundColor;
      expect({ dark, empty: bg() }).toEqual({ dark, empty: g.c.fill });
      fireEvent.changeText(screen.getByLabelText('Message'), 'hi');
      expect({ dark, typed: bg() }).toEqual({ dark, typed: g.c.accent });
      expect(contrast(g.c.accentInk, g.c.accent)).toBeGreaterThanOrEqual(4.5);
      view.unmount();
    }
  });
  it('CP-12 Send lines up with the first text line: the composer row aligns to the start, and Send and the input share the 44 pt target height', () => {
    const { g, G } = grab();
    themed(<><G /><Composer status="idle" onSend={() => {}} onStop={() => {}} /></>);
    const row = hosts(screen.getByLabelText('Message')).find((p) => flat(p.props.style).flexDirection === 'row')!;
    expect(flat(row.props.style).alignItems).toBe('flex-start');
    expect(Number(flat(screen.getByRole('button', { name: 'Send' }).props.style).minHeight)).toBeGreaterThanOrEqual(g.minTarget);
    expect(Number(flat(screen.getByLabelText('Message').props.style).minHeight)).toBeGreaterThanOrEqual(g.minTarget);
    expect(g.minTarget).toBeGreaterThanOrEqual(44);
  });
});

describe('CP-13..CP-14 one left gutter for the title, the cards and the composer', () => {
  it('CP-13 the title, a card bubble and the message box start at the same left inset', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: reg(), ...pinned() });
    const p = chat.send('hi');
    d.push({ type: 'component', id: 'c', kind: 'InfoCard', payload: { title: 'Card title', body: 'b', tone: 'info' } } as never, { type: 'done' });
    await act(async () => { await p; await flush(); });
    themed(<ChatScreen chat={chat} title="Assistant" />);
    const at = { title: inset(screen.getByRole('header', { name: 'Assistant' })), card: inset(screen.getByTestId('chat-bubble-assistant')), composer: inset(screen.getByLabelText('Message')) };
    expect(at.card).toBe(at.title);
    expect(at.composer).toBe(at.title);
  });
  it('CP-14 the shared gutter is one SPACE token (not a sum of two), and the screen still has some', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: reg(), ...pinned() });
    const p = chat.send('hi');
    d.push({ type: 'component', id: 'c', kind: 'InfoCard', payload: { title: 'Card title', body: 'b' } } as never, { type: 'done' });
    await act(async () => { await p; await flush(); });
    themed(<ChatScreen chat={chat} title="Assistant" />);
    const gutter = inset(screen.getByRole('header', { name: 'Assistant' }));
    expect(Object.values(SPACE)).toContain(gutter);
    expect(gutter).toBeGreaterThan(0);
  });
});
