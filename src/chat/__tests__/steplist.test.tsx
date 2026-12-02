// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SL-1..SL-16 (docs/product/SPEC-CHAT-LAYER.md, "StepList card"): the front-door product's step list as a fourth built-in chat kind.
// Written first, red, by qa-tdd. Names fixed here where the request was silent: status words Waiting, Working, Done, Stopped, Unreadable;
// testIDs steplist-row-<id>, steplist-mark-<id> and steplist-shape-<status> (the drawn shape inside the mark).
import { act, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { contrast, ThemeProvider, useTheme } from '../../native';
import { ChatScreen, createChat, createComponentRegistry, MAX_PAYLOAD_BYTES, MessageList, registerBuiltIns, type ChatEvent, type ChatMessage, type ChatPart } from '../index';
import { controlled, flush, pinned } from './helpers';

type Status = 'waiting' | 'working' | 'done' | 'stopped' | 'unreadable';
type Step = { id: string; label: string; status: Status; note?: string };
const WORD: Record<Status, string> = { waiting: 'Waiting', working: 'Working', done: 'Done', stopped: 'Stopped', unreadable: 'Unreadable' };
const STATUSES = Object.keys(WORD) as Status[];
const flat = (s: unknown): Record<string, unknown> => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const reg = () => { const r = createComponentRegistry(); registerBuiltIns(r); return r; };
const steps = (...s: Status[]): Step[] => s.map((status, i) => ({ id: `s${i + 1}`, label: `Step ${i + 1}`, status }));
const part = (payload: unknown, fallbackText = 'plain words'): ChatPart => ({ type: 'component', kind: 'StepList', payload, fallbackText });
const themed = (ui: React.ReactNode, o: { dark?: boolean; reduceMotion?: boolean } = {}) => render(<ThemeProvider {...o}>{ui}</ThemeProvider>);
const show = (payload: unknown, o: { dark?: boolean; reduceMotion?: boolean } = {}) => { const r = reg(); const out = r.resolve(part(payload)); return themed(<>{out}</>, o); };
const msg = (payload: unknown): ChatMessage => ({ id: 'a', role: 'assistant', status: 'done', at: 1, parts: [part(payload)] });
const ok = (over: Record<string, unknown> = {}) => ({ title: 'Reading your documents', steps: steps('done', 'working', 'waiting'), ...over });
const grab = () => { const g = { c: undefined as unknown as ReturnType<typeof useTheme>['c'] }; const G = () => { g.c = useTheme().c; return null; }; return { g, G }; };
const row = (id: string) => screen.getByTestId(`steplist-row-${id}`);
const colorOf = (n: { props: Record<string, unknown> }): string | undefined => { const s = flat(n.props.style); return (s.color ?? s.borderColor ?? s.backgroundColor ?? n.props.color) as string | undefined; };
afterEach(() => jest.restoreAllMocks());

describe('SL-1 registration', () => {
  it('SL-1 registerBuiltIns adds StepList after the three existing kinds; the order of the others is unchanged', () => {
    expect(reg().kinds()).toEqual(['ChoiceButtons', 'InfoCard', 'SimpleForm', 'StepList']);
  });
  it('SL-1 registering StepList again throws (one registry, once)', () => {
    expect(() => registerBuiltIns(reg())).toThrow();
  });
});

describe('SL-2 each row is one accessible element: label, status word, optional note', () => {
  it.each(STATUSES)('SL-2 a %s row reads "<label>, <word>"', (status) => {
    show(ok({ steps: [{ id: 'a', label: 'Passport', status }] }));
    const r = row('a');
    expect(r.props.accessible).toBe(true);
    expect(r.props.accessibilityLabel).toBe(`Passport, ${WORD[status]}`);
  });
  it('SL-2 a note is appended after the status word', () => {
    show(ok({ steps: [{ id: 'a', label: 'Passport', status: 'unreadable', note: 'Too blurry, try again' }] }));
    expect(row('a').props.accessibilityLabel).toBe('Passport, Unreadable, Too blurry, try again');
  });
  it('SL-2 the row is not a button or link: nothing in a StepList is tappable', () => {
    show(ok());
    const tree = screen.UNSAFE_root as unknown as { findAll: (f: (n: { props: Record<string, unknown> }) => boolean) => unknown[] };
    expect(tree.findAll((n) => ['button', 'link'].includes(String(n.props.accessibilityRole)) || typeof n.props.onPress === 'function')).toHaveLength(0);
  });
  it('SL-2 one accessible row per step, in order (3 steps, 3 rows)', () => {
    show(ok());
    expect(screen.getAllByTestId(/^steplist-row-/).map((n) => n.props.testID)).toEqual(['steplist-row-s1', 'steplist-row-s2', 'steplist-row-s3']);
  });
});

describe('SL-3 the words are drawn, not only spoken', () => {
  it('SL-3 every row draws its label and its status word as text, label first', () => {
    show(ok({ steps: STATUSES.map((s, i) => ({ id: `r${i}`, label: `Task ${s}`, status: s })) }));
    STATUSES.forEach((s, i) => {
      const r = within(row(`r${i}`));
      const texts = r.getAllByText(/./).map((n) => String(n.props.children));
      expect(texts.indexOf(`Task ${s}`)).toBeGreaterThanOrEqual(0);
      expect(texts.indexOf(WORD[s])).toBeGreaterThan(texts.indexOf(`Task ${s}`));
    });
  });
  it('SL-3 a note is drawn as text; the footer is drawn once below the rows', () => {
    show(ok({ steps: [{ id: 'a', label: 'Passport', status: 'stopped', note: 'Needs a second page' }], footer: 'We will text you' }));
    expect(screen.getByText('Needs a second page')).toBeTruthy();
    expect(screen.getAllByText('We will text you')).toHaveLength(1);
  });
  it('SL-3 the title is a header', () => {
    show(ok());
    expect(screen.getByRole('header', { name: 'Reading your documents' })).toBeTruthy();
  });
});

describe('SL-4 marks are shapes, not colour alone', () => {
  it('SL-4 each status draws a different shape (waiting dot, working spinner, done check, stopped stop-sign, unreadable question mark)', () => {
    show(ok({ steps: STATUSES.map((s, i) => ({ id: `r${i}`, label: `T${i}`, status: s })) }));
    STATUSES.forEach((s, i) => expect(within(screen.getByTestId(`steplist-mark-r${i}`, { includeHiddenElements: true })).getByTestId(`steplist-shape-${s}`, { includeHiddenElements: true })).toBeTruthy());
  });
  it('SL-4 a mark is hidden from screen readers (the row already says the word) and never has its own accessible name', () => {
    show(ok());
    for (const id of ['s1', 's2', 's3']) {
      const m = screen.getByTestId(`steplist-mark-${id}`, { includeHiddenElements: true });
      expect(m.props.accessibilityElementsHidden === true || m.props.importantForAccessibility === 'no-hide-descendants').toBe(true);
      expect(m.props.accessibilityLabel).toBeUndefined();
    }
  });
  it('SL-4 working is the platform spinner when motion is allowed', () => {
    show(ok({ steps: steps('working') }));
    expect(screen.UNSAFE_getAllByType(ActivityIndicator)).toHaveLength(1);
  });
  it('SL-4 working with Reduce Motion is a static ring: no ActivityIndicator, the shape is still there', () => {
    show(ok({ steps: steps('working') }), { reduceMotion: true });
    expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
    expect(within(screen.getByTestId('steplist-mark-s1', { includeHiddenElements: true })).getByTestId('steplist-shape-working', { includeHiddenElements: true })).toBeTruthy();
  });
  it('SL-4 the other four marks never use an ActivityIndicator, with or without Reduce Motion', () => {
    for (const reduceMotion of [false, true]) {
      const v = show(ok({ steps: steps('waiting', 'done', 'stopped', 'unreadable') }), { reduceMotion });
      expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
      v.unmount();
    }
  });
});

describe('SL-5 one line at 360 wide: the label gives way, the status word never does', () => {
  const long = 'L'.repeat(80);
  it('SL-5 the label is one line with a tail ellipsis and may shrink; the status word has no line limit and does not shrink', () => {
    show(ok({ steps: [{ id: 'a', label: long, status: 'unreadable' }] }));
    const label = within(row('a')).getByText(long);
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.ellipsizeMode).toBe('tail');
    expect(flat(label.props.style).flexShrink).toBeGreaterThanOrEqual(1);
    const word = within(row('a')).getByText('Unreadable');
    expect(word.props.numberOfLines).toBeUndefined();
    expect(flat(word.props.style).flexShrink).toBe(0);
  });
  it('SL-5 the main line of the row is a horizontal row (mark, label, word)', () => {
    show(ok());
    const label = within(row('s1')).getByText('Step 1');
    let p = label.parent as { props: Record<string, unknown>; parent: unknown } | null;
    let found = false;
    while (p && p !== (row('s1').parent as unknown)) { if (flat(p.props.style).flexDirection === 'row') { found = true; break; } p = p.parent as typeof p; }
    expect(found).toBe(true);
  });
  it('SL-5 no text in the card turns off font scaling', () => {
    show(ok({ steps: [{ id: 'a', label: 'x', status: 'done', note: 'n' }], footer: 'f' }));
    expect(screen.UNSAFE_getAllByType(Text).filter((t) => t.props.allowFontScaling === false)).toHaveLength(0);
  });
});

describe('SL-6 card chrome matches InfoCard', () => {
  const edge = () => { const c = (screen.UNSAFE_root as unknown as { findAll: (f: (n: { type: unknown; props: Record<string, unknown> }) => boolean) => { props: Record<string, unknown> }[] }).findAll((n) => typeof n.type === 'string' && flat(n.props.style).borderWidth !== undefined && flat(n.props.style).borderRadius !== undefined && n.props.testID === undefined); return flat(c[0]!.props.style); };
  it('SL-6 info (and no tone): 1 pt solid border in the line colour', () => {
    for (const tone of ['info', undefined]) {
      const { g, G } = grab();
      const v = themed(<><G />{reg().resolve(part(ok(tone ? { tone } : {})))}</>);
      expect({ w: edge().borderWidth, color: edge().borderColor, style: edge().borderStyle }).toEqual({ w: 1, color: g.c.line, style: 'solid' });
      v.unmount();
    }
  });
  it('SL-6 warning: 2 pt dashed ink edge, never red', () => {
    const { g, G } = grab();
    themed(<><G />{reg().resolve(part(ok({ tone: 'warning' })))}</>);
    expect({ w: edge().borderWidth, style: edge().borderStyle, color: edge().borderColor }).toEqual({ w: 2, style: 'dashed', color: g.c.ink });
  });
  it('SL-6 success: 2 pt solid safe-colour edge', () => {
    const { g, G } = grab();
    themed(<><G />{reg().resolve(part(ok({ tone: 'success' })))}</>);
    expect({ w: edge().borderWidth, style: edge().borderStyle, color: edge().borderColor }).toEqual({ w: 2, style: 'solid', color: g.c.safe });
  });
  it('SL-6 an unknown tone is treated as info, like InfoCard (the card still shows)', () => {
    const { g, G } = grab();
    themed(<><G />{reg().resolve(part(ok({ tone: 'neon' })))}</>);
    expect(edge().borderColor).toBe(g.c.line);
    expect(screen.getByText('Reading your documents')).toBeTruthy();
  });
});

describe('SL-7 contrast in both themes: words 4.5:1, marks 3:1 against the card page colour', () => {
  it.each([false, true])('SL-7 dark=%s: title, labels, status words, notes, footer >= 4.5; every shape >= 3', (dark) => {
    const { g, G } = grab();
    themed(<><G />{reg().resolve(part(ok({ steps: STATUSES.map((s, i) => ({ id: `r${i}`, label: `Lab${i}`, status: s, note: `Note${i}` })), footer: 'Foot' })))}</>, { dark });
    for (const t of ['Reading your documents', ...STATUSES.map((s) => WORD[s]), 'Lab0', 'Note0', 'Foot']) {
      const col = colorOf(screen.getByText(t));
      expect({ t, ratio: col ? contrast(col, g.c.bg) >= 4.5 : true }).toEqual({ t, ratio: true });
    }
    STATUSES.forEach((s) => {
      const col = colorOf(screen.getByTestId(`steplist-shape-${s}`, { includeHiddenElements: true }));
      expect({ s, defined: col !== undefined }).toEqual({ s, defined: true });
      expect({ s, ok: contrast(col!, g.c.bg) >= 3 }).toEqual({ s, ok: true });
    });
  });
});

describe('SL-8 replace in place by id (CR-1..CR-14 generic mechanism)', () => {
  const sl = (id: string, payload: unknown) => ({ type: 'component', id, kind: 'StepList', payload }) as unknown as ChatEvent;
  const slu = (id: string, payload: unknown) => ({ type: 'component-update', id, kind: 'StepList', payload }) as unknown as ChatEvent;
  it('SL-8 a StepList updated by id re-renders the new statuses in place: one card, one row per step, old words gone', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: reg(), ...pinned() });
    themed(<ChatScreen chat={chat} registry={reg()} />);
    let p!: Promise<void>;
    await act(async () => { p = chat.send('go'); d.push(sl('plan', ok({ steps: steps('working', 'waiting') }))); await flush(); });
    expect(row('s1').props.accessibilityLabel).toBe('Step 1, Working');
    expect(row('s2').props.accessibilityLabel).toBe('Step 2, Waiting');
    await act(async () => { d.push(slu('plan', ok({ steps: steps('done', 'working') })), { type: 'done' }); d.end(); await p; await flush(); });
    expect(screen.getAllByTestId(/^steplist-row-/)).toHaveLength(2);
    expect(row('s1').props.accessibilityLabel).toBe('Step 1, Done');
    expect(row('s2').props.accessibilityLabel).toBe('Step 2, Working');
    expect(screen.getAllByText('Reading your documents')).toHaveLength(1);
    expect(screen.queryByText('Waiting')).toBeNull();
  });
  it('SL-8 an update with an invalid payload still replaces in place (the controller does not validate) and draws as text: no rows, no second card', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, registry: reg(), ...pinned() });
    themed(<ChatScreen chat={chat} registry={reg()} />);
    let p!: Promise<void>;
    await act(async () => { p = chat.send('go'); d.push(sl('plan', ok()), slu('plan', { title: 'Plan changed', steps: [] }), { type: 'done' }); d.end(); await p; await flush(); });
    expect(screen.queryAllByTestId(/^steplist-row-/)).toHaveLength(0);
    expect(screen.getAllByText('Plan changed')).toHaveLength(1);
    expect(screen.queryByText('Reading your documents')).toBeNull();
    expect(screen.getAllByTestId('chat-bubble-assistant')).toHaveLength(1);
  });
  it('SL-8 a StepList in an older message stays look-only and still renders its words', () => {
    themed(<MessageList messages={[msg(ok()), { id: 'u', role: 'user', status: 'done', at: 2, parts: [{ type: 'text', text: 'ok' }] }]} registry={reg()} />);
    expect(row('s2').props.accessibilityLabel).toBe('Step 2, Working');
  });
});

describe('SL-9 invalid payloads fall back to text, never throw', () => {
  const bigLabel = (n: number) => 'x'.repeat(n);
  const cases: [string, unknown][] = [
    ['missing title', { steps: steps('done') }],
    ['empty title', { title: '   ', steps: steps('done') }],
    ['title over 80', { title: 'T'.repeat(81), steps: steps('done') }],
    ['non-string title', { title: 7, steps: steps('done') }],
    ['steps not an array', { title: 't', steps: 'done' }],
    ['steps missing', { title: 't' }],
    ['empty steps', { title: 't', steps: [] }],
    ['13 steps', { title: 't', steps: Array.from({ length: 13 }, (_, i) => ({ id: `i${i}`, label: 'l', status: 'done' })) }],
    ['unknown status', { title: 't', steps: [{ id: 'a', label: 'l', status: 'finished' }] }],
    ['status in another case', { title: 't', steps: [{ id: 'a', label: 'l', status: 'Done' }] }],
    ['label over 80', { title: 't', steps: [{ id: 'a', label: bigLabel(81), status: 'done' }] }],
    ['empty label', { title: 't', steps: [{ id: 'a', label: '', status: 'done' }] }],
    ['whitespace label', { title: 't', steps: [{ id: 'a', label: '  ', status: 'done' }] }],
    ['missing id', { title: 't', steps: [{ label: 'l', status: 'done' }] }],
    ['empty id', { title: 't', steps: [{ id: '', label: 'l', status: 'done' }] }],
    ['id over 64', { title: 't', steps: [{ id: 'i'.repeat(65), label: 'l', status: 'done' }] }],
    ['numeric id', { title: 't', steps: [{ id: 3, label: 'l', status: 'done' }] }],
    ['duplicate ids', { title: 't', steps: [{ id: 'a', label: 'l', status: 'done' }, { id: 'a', label: 'm', status: 'waiting' }] }],
    ['a step that is null', { title: 't', steps: [null] }],
    ['a step that is a string', { title: 't', steps: ['done'] }],
    ['non-string note', { title: 't', steps: [{ id: 'a', label: 'l', status: 'done', note: 5 }] }],
    ['note over 120', { title: 't', steps: [{ id: 'a', label: 'l', status: 'done', note: 'n'.repeat(121) }] }],
    ['non-string footer', { title: 't', steps: steps('done'), footer: 3 }],
    ['footer over 200', { title: 't', steps: steps('done'), footer: 'f'.repeat(201) }],
    ['forbidden key html in a step', { title: 't', steps: [{ id: 'a', label: 'l', status: 'done', html: '<b>' }] }],
    ['forbidden key onPress at top level', { title: 't', steps: steps('done'), onPress: 'x' }],
    ['null payload', null],
    ['array payload', [1, 2]],
    ['string payload', 'steps'],
  ];
  it.each(cases)('SL-9 %s: resolve returns text, not an element', (_n, payload) => {
    const out = reg().resolve(part(payload, 'plain words'));
    expect(typeof out).toBe('string');
  });
  it('SL-9 the fallback is the title when there is one, else "(steps not shown)", else the part\'s own text never throws', () => {
    expect(reg().resolve(part({ title: 'Reading', steps: [] }, 'own'))).toBe('Reading');
    expect(reg().resolve(part({ steps: [] }, 'own'))).toBe('(steps not shown)');
    expect(() => reg().resolve(part(null, 'own'))).not.toThrow();
  });
  it('SL-9 a payload over 8 KB falls back even when every field is valid-looking', () => {
    const payload = ok({ extra: 'z'.repeat(MAX_PAYLOAD_BYTES) });
    expect(typeof reg().resolve(part(payload))).toBe('string');
  });
  it('SL-9 a fallen-back card is drawn as plain text in the bubble, with no rows', () => {
    themed(<MessageList messages={[msg({ title: 'Reading', steps: [] })]} registry={reg()} />);
    expect(screen.getByText('Reading')).toBeTruthy();
    expect(screen.queryAllByTestId(/^steplist-row-/)).toHaveLength(0);
  });
});

describe('SL-10 boundaries that are valid', () => {
  it('SL-10 exactly 12 steps render 12 rows', () => {
    show({ title: 't', steps: Array.from({ length: 12 }, (_, i) => ({ id: `i${i}`, label: `l${i}`, status: 'waiting' })) });
    expect(screen.getAllByTestId(/^steplist-row-/)).toHaveLength(12);
  });
  it('SL-10 exactly 1 step, an 80-character label, an 80-character title and a 64-character id all render', () => {
    show({ title: 'T'.repeat(80), steps: [{ id: 'i'.repeat(64), label: 'L'.repeat(80), status: 'done' }] });
    expect(screen.getAllByTestId(/^steplist-row-/)).toHaveLength(1);
  });
  it('SL-10 a 120-character note and a 200-character footer render', () => {
    show({ title: 't', steps: [{ id: 'a', label: 'l', status: 'done', note: 'n'.repeat(120) }], footer: 'f'.repeat(200) });
    expect(screen.getByText('n'.repeat(120))).toBeTruthy();
    expect(screen.getByText('f'.repeat(200))).toBeTruthy();
  });
  it('SL-10 no tone, no footer and no notes is a valid card with only title and rows', () => {
    show({ title: 't', steps: steps('done') });
    expect(screen.getAllByTestId(/^steplist-row-/)).toHaveLength(1);
  });
  it('SL-10 two steps may share a label (ids differ) and unicode labels render as given', () => {
    show({ title: 't', steps: [{ id: 'a', label: 'Passeport 📄', status: 'done' }, { id: 'b', label: 'Passeport 📄', status: 'waiting' }] });
    expect(row('a').props.accessibilityLabel).toBe('Passeport 📄, Done');
    expect(row('b').props.accessibilityLabel).toBe('Passeport 📄, Waiting');
  });
  it('SL-10 unknown extra fields on a step or the card are ignored, not drawn', () => {
    show({ title: 't', steps: [{ id: 'a', label: 'l', status: 'done', secret: 'SHOULD-NOT-SHOW' }], extra: 'ALSO-NOT' });
    expect(screen.queryByText(/SHOULD-NOT-SHOW|ALSO-NOT/)).toBeNull();
  });
  it('SL-10 the payload object is not mutated by validation or render', () => {
    const payload = ok({ tone: 'neon', extra: 1 });
    const before = JSON.stringify(payload);
    reg().resolve(part(payload));
    expect(JSON.stringify(payload)).toBe(before);
  });
  it('SL-10 text that looks like markup or code is shown as plain text', () => {
    show({ title: '<b>t</b>', steps: [{ id: 'a', label: '<script>x</script>', status: 'done' }] });
    expect(screen.getByText('<script>x</script>')).toBeTruthy();
  });
});

describe('SL-11 the id is never drawn or spoken', () => {
  it('SL-11 a step id appears in no visible text and in no accessibility label', () => {
    show({ title: 't', steps: [{ id: 'secret-id-77', label: 'Passport', status: 'done' }] });
    expect(screen.queryByText(/secret-id-77/)).toBeNull();
    expect(screen.queryByLabelText(/secret-id-77/)).toBeNull();
  });
});
