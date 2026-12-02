// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CH-14..CH-19 (docs/product/SPEC-CHAT-LAYER.md): component registry and the three built-ins. Written first, red, by qa-tdd.
// Fixed here where the spec is silent (QA-R3): registerBuiltIns(registry) adds 'ChoiceButtons', 'InfoCard', 'SimpleForm';
// resolve(part, ctx?) passes ctx = { send(text) } to render; a validate result is { ok, value } or { ok, error }.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { ThemeProvider } from '../../native';
import { createComponentRegistry, registerBuiltIns, type ChatPart } from '../index';

const wrap = (ui: React.ReactNode) => render(<ThemeProvider>{ui}</ThemeProvider>);
const part = (kind: string, payload: unknown, fallbackText = 'plain words'): ChatPart => ({ type: 'component', kind, payload, fallbackText });
const kind = (over: Record<string, unknown> = {}) => ({ kind: 'x', validate: (v: unknown) => ({ ok: true as const, value: v }), render: () => <></>, fallbackText: () => 'fallback x', ...over });
const built = () => { const r = createComponentRegistry(); registerBuiltIns(r); return r; };

describe('CH-14 register', () => {
  it('CH-14 register adds a kind, get of unknown is undefined, kinds() keeps registration order', () => {
    const r = createComponentRegistry();
    r.register(kind({ kind: 'zeta' })); r.register(kind({ kind: 'alpha' }));
    expect(r.get('zeta')?.kind).toBe('zeta');
    expect(r.get('nope')).toBeUndefined();
    expect(r.kinds()).toEqual(['zeta', 'alpha']);
  });
  it('CH-14 the same kind twice throws and does not disturb the first', () => {
    const r = createComponentRegistry();
    r.register(kind());
    expect(() => r.register(kind())).toThrow();
    expect(r.kinds()).toEqual(['x']);
  });
});

describe('CH-15 resolve never throws', () => {
  it('CH-15 a valid payload resolves to a rendered element', () => {
    const r = createComponentRegistry();
    r.register(kind({ render: (v: { n: number }) => <Text>{`n=${v.n}`}</Text> }));
    const out = r.resolve(part('x', { n: 3 }));
    expect(React.isValidElement(out)).toBe(true);
    wrap(<>{out}</>);
    expect(screen.getByText('n=3')).toBeTruthy();
  });
  it('CH-15 an unknown kind gives the part fallbackText', () => {
    expect(createComponentRegistry().resolve(part('ghost', {}, 'from the part'))).toBe('from the part');
  });
  it.each([
    ['an invalid payload', { validate: () => ({ ok: false as const, error: 'no' }) }, {}],
    ['a payload over 8 KB', {}, { s: 'a'.repeat(9 * 1024) }],
    ['a render that throws', { render: () => { throw new Error('x'); } }, {}],
    ['a validate that throws', { validate: () => { throw new Error('x'); } }, {}],
  ])('CH-15 %s gives the kind fallbackText and does not throw', (_n, over, payload) => {
    const r = createComponentRegistry();
    r.register(kind(over));
    let out: unknown;
    expect(() => { out = r.resolve(part('x', payload)); }).not.toThrow();
    expect(out).toBe('fallback x');
  });
  it('CH-15 a payload just under 8 KB is still accepted', () => {
    const r = createComponentRegistry();
    r.register(kind({ render: () => <>ok-render</> }));
    expect(typeof r.resolve(part('x', { s: 'a'.repeat(8 * 1024 - 64) }))).not.toBe('string');
  });
  it('CH-15 a render that throws while React renders it (not at resolve time) is also contained as text', () => {
    const r = createComponentRegistry();
    r.register(kind({ render: () => { throw new Error('late'); } }));
    expect(() => wrap(<Text>{r.resolve(part('x', {}))}</Text>)).not.toThrow();
    expect(screen.getByText('fallback x')).toBeTruthy();
  });
});

describe('CH-16 nothing from the model is markup', () => {
  it('CH-16 "<script>x</script>" and "javascript:alert(1)" in a ChoiceButtons label show as literal text', () => {
    const r = built();
    wrap(<>{r.resolve(part('ChoiceButtons', { prompt: '<script>x</script>', choices: [{ id: 'a', label: 'javascript:alert(1)' }, { id: 'b', label: 'No' }] }), { send: jest.fn() })}</>);
    expect(screen.getByText('<script>x</script>')).toBeTruthy();
    expect(screen.getByText('javascript:alert(1)')).toBeTruthy();
  });
  it.each([['ChoiceButtons', { prompt: 'p', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] }], ['InfoCard', { title: 't', body: 'b' }], ['SimpleForm', { title: 't', submitLabel: 'Go', fields: [{ id: 'a', label: 'A', type: 'text' }] }]])('CH-16 %s validators reject render, html, onPress and __proto__ keys', (k, base) => {
    const v = built().get(k)!.validate;
    expect(v(base).ok).toBe(true);
    for (const key of ['render', 'html', 'onPress']) expect({ key, ok: v({ ...base, [key]: 'x' }).ok }).toEqual({ key, ok: false });
    const parsed = JSON.parse(JSON.stringify(base).replace(/^\{/, '{"__proto__":{"polluted":1},'));
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(true);
    expect(v(parsed).ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it('CH-16 a nested forbidden key inside choices is rejected too', () => {
    const v = built().get('ChoiceButtons')!.validate;
    expect(v({ prompt: 'p', choices: [{ id: 'a', label: 'A', onPress: 'x' }, { id: 'b', label: 'B' }] }).ok).toBe(false);
  });
});

describe('CH-17 ChoiceButtons', () => {
  const ok = { prompt: 'Ready?', choices: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }] };
  it.each([
    ['0 choices', { prompt: 'p', choices: [] }],
    ['7 choices', { prompt: 'p', choices: Array.from({ length: 7 }, (_v, i) => ({ id: `c${i}`, label: `L${i}` })) }],
    ['an empty label', { prompt: 'p', choices: [{ id: 'a', label: '' }, { id: 'b', label: 'B' }] }],
    ['a 41 character label', { prompt: 'p', choices: [{ id: 'a', label: 'x'.repeat(41) }, { id: 'b', label: 'B' }] }],
    ['no prompt', { choices: ok.choices }],
    ['not an object', 'Yes'],
    ['null', null],
  ])('CH-17 invalid shape (%s) falls back to text', (_n, payload) => {
    expect(typeof built().resolve(part('ChoiceButtons', payload), { send: jest.fn() })).toBe('string');
  });
  it('CH-17 boundaries: 1, 2 and 6 choices and a 40 character label are valid', () => {
    const v = built().get('ChoiceButtons')!.validate;
    expect(v({ prompt: 'p', choices: Array.from({ length: 6 }, (_x, i) => ({ id: `c${i}`, label: 'x'.repeat(40) })) }).ok).toBe(true);
    expect(v(ok).ok).toBe(true);
    expect(v({ prompt: 'p', choices: [{ id: 'a', label: 'A' }] }).ok).toBe(true);
  });
  it('CH-17 tapping Yes twice calls send("Yes") once and both buttons end up disabled', () => {
    const send = jest.fn();
    wrap(<>{built().resolve(part('ChoiceButtons', ok), { send })}</>);
    const yes = screen.getByRole('button', { name: 'Yes' });
    fireEvent.press(yes); fireEvent.press(screen.getByRole('button', { name: 'Yes' }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('Yes');
    expect(screen.getByRole('button', { name: 'Yes' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'No' }).props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'No' }));
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('CH-18 InfoCard', () => {
  it('CH-18 renders title and body', () => {
    wrap(<>{built().resolve(part('InfoCard', { title: 'Heads up', body: 'Plain body', tone: 'warning' }))}</>);
    expect(screen.getByText('Heads up')).toBeTruthy();
    expect(screen.getByText('Plain body')).toBeTruthy();
  });
  it('CH-18 an unknown tone "loud" becomes "info"; the three tones are kept', () => {
    const v = built().get('InfoCard')!.validate;
    const loud = v({ title: 't', body: 'b', tone: 'loud' });
    expect(loud).toMatchObject({ ok: true, value: { tone: 'info' } });
    for (const t of ['info', 'warning', 'success']) expect(v({ title: 't', body: 'b', tone: t })).toMatchObject({ ok: true, value: { tone: t } });
    expect(v({ title: 't', body: 'b' })).toMatchObject({ ok: true, value: { tone: 'info' } });
  });
  it('CH-18 limits: title 80 ok and 81 not; body 600 ok and 601 falls back to text', () => {
    const r = built(); const v = r.get('InfoCard')!.validate;
    expect(v({ title: 'a'.repeat(80), body: 'b'.repeat(600) }).ok).toBe(true);
    expect(v({ title: 'a'.repeat(81), body: 'b' }).ok).toBe(false);
    expect(typeof r.resolve(part('InfoCard', { title: 't', body: 'b'.repeat(601) }))).toBe('string');
  });
});

describe('CH-19 SimpleForm', () => {
  const payload = { title: 'Your size', submitLabel: 'Send answers', fields: [{ id: 'name', label: 'Name', type: 'text' }, { id: 'size', label: 'Size', type: 'choice', options: ['Small', 'Large'] }] };
  it('CH-19 submit with Name Sam and Size Large sends one message of two lines, then the form is read only', () => {
    const send = jest.fn();
    wrap(<>{built().resolve(part('SimpleForm', payload), { send })}</>);
    fireEvent.changeText(screen.getByLabelText('Name'), 'Sam');
    fireEvent.press(screen.getByText('Large'));
    fireEvent.press(screen.getByRole('button', { name: 'Send answers' }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('Name: Sam\nSize: Large');
    expect(screen.getByRole('button', { name: 'Send answers' }).props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Send answers' }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Name').props.editable).toBe(false);
  });
  it('CH-19 an empty required text field blocks submit and shows a visible message', () => {
    const send = jest.fn();
    wrap(<>{built().resolve(part('SimpleForm', payload), { send })}</>);
    fireEvent.press(screen.getByRole('button', { name: 'Send answers' }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Name'), '   ');
    fireEvent.press(screen.getByRole('button', { name: 'Send answers' }));
    expect(send).not.toHaveBeenCalled(); // blank is still empty
  });
  it('CH-19 0 and 7 fields are invalid, 1 and 6 are valid', () => {
    const v = built().get('SimpleForm')!.validate;
    const f = (n: number) => Array.from({ length: n }, (_x, i) => ({ id: `f${i}`, label: `F${i}`, type: 'text' }));
    expect(v({ ...payload, fields: f(0) }).ok).toBe(false);
    expect(v({ ...payload, fields: f(7) }).ok).toBe(false);
    expect(v({ ...payload, fields: f(1) }).ok).toBe(true);
    expect(v({ ...payload, fields: f(6) }).ok).toBe(true);
  });
});
