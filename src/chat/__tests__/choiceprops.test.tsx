// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CX-1..CX-27 (docs/product/SPEC-CHAT-LAYER.md, "Primary choice, disabled composer, header slot"): the front-door product asks for
// (1) a `primary` choice in ChoiceButtons, (2) ChatScreen `composerDisabled` / `composerDisabledText`, (3) ChatScreen `headerSlot` / `hideNewChat`.
// Written first, red, by qa-tdd, 2026-12-02.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { contrast, ThemeProvider, useTheme } from '../../native';
import { ChatScreen, createChat, createComponentRegistry, registerBuiltIns, type ChatPart } from '../index';
import { controlled, flush, pinned } from './helpers';

type Inst = ReturnType<typeof screen.getByTestId>;
const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const themed = (ui: React.ReactNode, o: { dark?: boolean } = {}) => render(<ThemeProvider {...o}>{ui}</ThemeProvider>);
const grab = () => { let c!: ReturnType<typeof useTheme>['c']; const G = () => { const t = useTheme(); React.useEffect(() => { c = t.c; }); return null; }; const g = { get c() { return c; } }; return { g, G }; };
const reg = () => { const r = createComponentRegistry(); registerBuiltIns(r); return r; };
const part = (payload: unknown): ChatPart => ({ type: 'component', kind: 'ChoiceButtons', payload, fallbackText: 'plain words' });
const L = (id: string, extra: object = {}) => ({ id, label: `Label ${id}`, ...extra });
const cards = (choices: unknown[], ctx: { send: jest.Mock; readOnly?: boolean } = { send: jest.fn() }) => <>{reg().resolve(part({ prompt: 'Pick one', choices }), ctx)}</>;
const btn = (id: string) => screen.getByRole('button', { name: `Label ${id}` });
const fillOf = (id: string) => flat(btn(id).props.style).backgroundColor;
const inkOf = (id: string) => flat(screen.getByText(`Label ${id}`).props.style).color;

describe('CX-1..CX-4 ChoiceButtons: one primary choice is filled', () => {
  it.each([[false], [true]])('CX-1 (dark=%s) the primary choice has the accent fill and accent-ink words; the others keep the tinted look', (dark) => {
    const { g, G } = grab();
    themed(<><G />{cards([L('a'), L('b', { primary: true }), L('c')])}</>, { dark });
    expect({ b: fillOf('b'), bInk: inkOf('b') }).toEqual({ b: g.c.accent, bInk: g.c.accentInk });
    expect({ a: fillOf('a'), c: fillOf('c'), aInk: inkOf('a') }).toEqual({ a: g.c.accentSoft, c: g.c.accentSoft, aInk: g.c.accent });
  });
  it.each([[false], [true]])('CX-2 (dark=%s) the primary fill and words pass 4.5:1 as drawn, not only as tokens', (dark) => {
    const { g, G } = grab();
    themed(<><G />{cards([L('a', { primary: true })])}</>, { dark });
    expect(fillOf('a')).toBe(g.c.accent); // it is really the filled look being measured
    expect(contrast(String(inkOf('a')), String(fillOf('a')))).toBeGreaterThanOrEqual(4.5);
  });
  it('CX-3 when several choices are primary only the first is filled', () => {
    const { g, G } = grab();
    themed(<><G />{cards([L('a'), L('b', { primary: true }), L('c', { primary: true }), L('d', { primary: true })])}</>);
    expect([fillOf('b'), fillOf('c'), fillOf('d')]).toEqual([g.c.accent, g.c.accentSoft, g.c.accentSoft]);
  });
  it('CX-4 (guard) with no primary, every choice looks exactly as before (tinted)', () => {
    const { g, G } = grab();
    themed(<><G />{cards([L('a'), L('b')])}</>);
    expect([fillOf('a'), fillOf('b')]).toEqual([g.c.accentSoft, g.c.accentSoft]);
  });
});

describe('CX-5..CX-7 primary only counts when it is exactly boolean true', () => {
  it.each([['false', false], ['string true', 'true'], ['one', 1], ['object', {}], ['null', null], ['array', [true]]])('CX-5 primary %s is ignored: card still valid, choice not filled', (_n, v) => {
    const { g, G } = grab();
    themed(<><G />{cards([L('a', { primary: v })])}</>);
    expect(btn('a')).toBeTruthy(); // rendered as buttons, not the text fallback
    expect(fillOf('a')).toBe(g.c.accentSoft);
  });
  it('CX-6 a bad non-boolean primary on an early choice does not use up the single primary slot', () => {
    const { g, G } = grab();
    themed(<><G />{cards([L('a', { primary: 'yes' }), L('b', { primary: true })])}</>);
    expect([fillOf('a'), fillOf('b')]).toEqual([g.c.accentSoft, g.c.accent]);
  });
  it('CX-7 primary does not loosen validation: 0 and 7 choices still fall back to text, with primary set', () => {
    const r = reg();
    const mk = (n: number) => ({ prompt: 'p', choices: Array.from({ length: n }, (_x, i) => ({ id: `c${i}`, label: `L${i}`, primary: i === 0 })) });
    expect(typeof r.resolve(part(mk(0)), { send: jest.fn() })).toBe('string');
    expect(typeof r.resolve(part(mk(7)), { send: jest.fn() })).toBe('string');
    expect(typeof r.resolve(part(mk(6)), { send: jest.fn() })).not.toBe('string');
    expect(typeof r.resolve(part(mk(1)), { send: jest.fn() })).not.toBe('string');
  });
});

describe('CX-8..CX-10 a primary choice is still a plain accessible button', () => {
  it('CX-8 its accessible name is the label alone (no "primary" added), role button, 44 pt target', () => {
    themed(cards([L('a', { primary: true }), L('b')]));
    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel ?? '')).not.toContain('primary');
    expect(screen.getByRole('button', { name: 'Label a' })).toBeTruthy();
    expect(Number(flat(btn('a').props.style).minHeight)).toBeGreaterThanOrEqual(44);
  });
  it('CX-9 tapping it sends its label once, then every choice is disabled', () => {
    const send = jest.fn();
    themed(cards([L('a', { primary: true }), L('b')], { send }));
    fireEvent.press(btn('a'));
    fireEvent.press(btn('a'));
    fireEvent.press(btn('b'));
    expect(send.mock.calls).toEqual([['Label a']]);
    expect([btn('a'), btn('b')].map((b) => b.props.accessibilityState.disabled)).toEqual([true, true]);
  });
  it('CX-10 read only: a primary choice is shown disabled and sends nothing', () => {
    const send = jest.fn();
    themed(cards([L('a', { primary: true })], { send, readOnly: true }));
    fireEvent.press(btn('a'));
    expect(send).not.toHaveBeenCalled();
    expect(btn('a').props.accessibilityState.disabled).toBe(true);
  });
});

const mkChat = () => createChat({ adapter: controlled().adapter, registry: reg(), ...pinned() });
const withMessages = async () => {
  const d = controlled();
  const chat = createChat({ adapter: d.adapter, registry: reg(), ...pinned() });
  const p = chat.send('hi'); d.push({ type: 'text-delta', text: 'ok' }, { type: 'done' });
  await act(async () => { await p; await flush(); });
  return chat;
};
const input = () => screen.getByLabelText('Message');
const DEFAULT = 'Type a message';
const hint = (extra: Record<string, unknown>) => ({ composerDisabled: true, composerDisabledText: 'Sign in to chat', ...extra });
const view = (chat: ReturnType<typeof mkChat>, extra: Record<string, unknown> = {}) => themed(<ChatScreen chat={chat} {...(extra as object)} />);

describe('CX-11..CX-18 ChatScreen composerDisabled / composerDisabledText', () => {
  it('CX-11 (guard) by default the input is editable with the default placeholder and no hint line', () => {
    view(mkChat());
    expect(input().props.editable).not.toBe(false);
    expect(input().props.placeholder).toBe(DEFAULT);
  });
  it('CX-12 composerDisabled: the input is not editable and Send is disabled', () => {
    view(mkChat(), { composerDisabled: true });
    expect(input().props.editable).toBe(false);
    expect(screen.getByRole('button', { name: 'Send' }).props.accessibilityState.disabled).toBe(true);
  });
  it('CX-13 text already typed cannot be sent once the composer is disabled', async () => {
    const chat = await withMessages();
    const send = jest.spyOn(chat, 'send');
    const ui = (off: boolean) => <ThemeProvider><ChatScreen chat={chat} composerDisabled={off} /></ThemeProvider>;
    const v = render(ui(false));
    fireEvent.changeText(input(), 'half typed');
    v.rerender(ui(true));
    const s = screen.getByRole('button', { name: 'Send' });
    fireEvent.press(s);
    expect(s.props.accessibilityState.disabled).toBe(true);
    expect(send).not.toHaveBeenCalled();
  });
  it('CX-14 composerDisabledText is the placeholder AND a visible hint line', () => {
    view(mkChat(), hint({}));
    expect(input().props.placeholder).toBe('Sign in to chat');
    expect(screen.getByText('Sign in to chat')).toBeTruthy();
  });
  it('CX-15 screen readers get the text too: accessibilityHint (or the label) on the input carries it, and the name "Message" stays', () => {
    view(mkChat(), hint({}));
    const p = input().props;
    expect(String(p.accessibilityHint ?? '') + ' ' + String(p.accessibilityLabel ?? '')).toContain('Sign in to chat');
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();
    expect(String(p.accessibilityLabel)).toContain('Message');
  });
  it('CX-16 disabled with no text: default placeholder, not editable, no hint line invented', () => {
    view(mkChat(), { composerDisabled: true });
    expect(input().props.placeholder).toBe(DEFAULT);
    expect(screen.queryByText(DEFAULT)).toBeNull(); // placeholder is a prop, not a visible line
    expect(String(input().props.accessibilityHint ?? '')).toBe('');
  });
  it('CX-17 composerDisabledText without composerDisabled is ignored: normal placeholder, no hint line', () => {
    view(mkChat(), { composerDisabledText: 'Sign in to chat' });
    expect(input().props.placeholder).toBe(DEFAULT);
    expect(screen.queryByText('Sign in to chat')).toBeNull();
    expect(input().props.editable).not.toBe(false);
  });
  it.each([['string true', 'true'], ['one', 1], ['object', {}], ['null', null], ['undefined', undefined], ['array', [true]]])('CX-18 composerDisabled %s is ignored (not boolean): composer stays usable', (_n, v) => {
    view(mkChat(), { composerDisabled: v, composerDisabledText: 'Sign in to chat' });
    expect(input().props.editable).not.toBe(false);
    expect(input().props.placeholder).toBe(DEFAULT);
    expect(screen.queryByText('Sign in to chat')).toBeNull();
  });
});

describe('CX-19..CX-23 composerDisabledText edges and state changes', () => {
  it.each([['empty', ''], ['spaces', '   '], ['number', 42], ['object', { a: 1 }], ['null', null]])('CX-19 a %s composerDisabledText falls back to the default placeholder with no hint line, still disabled', (_n, t) => {
    view(mkChat(), { composerDisabled: true, composerDisabledText: t });
    expect(input().props.editable).toBe(false);
    expect(input().props.placeholder).toBe(DEFAULT);
  });
  it('CX-20 the disabled text wins over composerPlaceholder while disabled; composerPlaceholder is back once enabled', () => {
    const chat = mkChat();
    const ui = (off: boolean) => <ThemeProvider><ChatScreen chat={chat} composerPlaceholder="Ask about your order" composerDisabled={off} composerDisabledText="Sign in to chat" /></ThemeProvider>;
    const v = render(ui(true));
    expect(input().props.placeholder).toBe('Sign in to chat');
    v.rerender(ui(false));
    expect(input().props.placeholder).toBe('Ask about your order');
    expect(input().props.editable).not.toBe(false);
    expect(screen.queryByText('Sign in to chat')).toBeNull();
  });
  it('CX-21 the hint also shows on the empty state (no messages yet) and with messages', async () => {
    const v = view(mkChat(), hint({}));
    expect(screen.getByText('Sign in to chat')).toBeTruthy();
    v.unmount();
    view(await withMessages(), hint({}));
    expect(screen.getByText('Sign in to chat')).toBeTruthy();
  });
  it('CX-22 the hint line is text in the theme muted tone (or ink) and legible: contrast at least 4.5:1 on the page, light and dark', () => {
    for (const dark of [false, true]) {
      const { g, G } = grab();
      const v = themed(<><G /><ChatScreen chat={mkChat()} {...hint({})} /></>, { dark });
      const color = String(flat(screen.getByText('Sign in to chat').props.style).color);
      expect(contrast(color, g.c.bg)).toBeGreaterThanOrEqual(4.5);
      v.unmount();
    }
  });
  it('CX-23 (guard) a reply in flight with the composer disabled still offers Stop', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: reg(), ...pinned() });
    const ui = (off: boolean) => <ThemeProvider><ChatScreen chat={chat} composerDisabled={off} /></ThemeProvider>;
    const v = render(ui(false));
    await act(async () => { chat.send('hi').catch(() => undefined); await flush(); });
    v.rerender(ui(true));
    expect(screen.getByRole('button', { name: 'Stop' }).props.accessibilityState?.disabled).not.toBe(true);
  });
});

describe('CX-24..CX-27 headerSlot and hideNewChat', () => {
  const Slot = () => <Text>Signed in as Pat</Text>;
  it('CX-24 (guard) by default New chat is on the title row once there are messages', async () => {
    view(await withMessages(), { title: 'Help' });
    expect(screen.getByRole('button', { name: 'New chat' })).toBeTruthy();
  });
  it('CX-25 with a title, headerSlot replaces New chat on the title row, even when there are messages', async () => {
    view(await withMessages(), { title: 'Help', headerSlot: <Slot /> });
    expect(screen.getByText('Signed in as Pat')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New chat' })).toBeNull();
    // same row as the title: a host ancestor of the slot with flexDirection row also contains the title
    const slot = screen.getByText('Signed in as Pat') as Inst;
    let row: Inst | null = null;
    for (let p = slot.parent as Inst | null; p && !row; p = p.parent as Inst | null) {
      if (typeof p.type === 'string' && flat(p.props.style).flexDirection === 'row') row = p;
    }
    expect(row).not.toBeNull();
    expect((row as unknown as { findAll: (f: (n: Inst) => boolean) => Inst[] }).findAll((n) => n.props.children === 'Help').length).toBeGreaterThan(0);
  });
  it('CX-26 headerSlot shows on an empty chat too (the app content is not tied to having messages)', () => {
    view(mkChat(), { title: 'Help', headerSlot: <Slot /> });
    expect(screen.getByText('Signed in as Pat')).toBeTruthy();
  });
  it('CX-27 hideNewChat with a title hides New chat and keeps the title; with no title it hides the standalone New chat', async () => {
    const chat = await withMessages();
    const v = view(chat, { title: 'Help', hideNewChat: true });
    expect(screen.getByText('Help')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New chat' })).toBeNull();
    v.unmount();
    view(chat, { hideNewChat: true });
    expect(screen.queryByRole('button', { name: 'New chat' })).toBeNull();
  });
  it('CX-28 a non-boolean hideNewChat is ignored and New chat stays (title and no title)', async () => {
    const chat = await withMessages();
    for (const title of ['Help', undefined]) {
      const v = view(chat, { title, hideNewChat: 'yes' });
      expect(screen.getByRole('button', { name: 'New chat' })).toBeTruthy();
      v.unmount();
    }
  });
  it('CX-29 a hidden New chat leaves no Clear/Keep question behind', async () => {
    view(await withMessages(), { title: 'Help', hideNewChat: true });
    expect(screen.queryByText('Clear this chat?')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });
});
