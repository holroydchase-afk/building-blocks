// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-CR (queue item 21, Dec 19, coverage floor): chat/registry.tsx was among the ten lowest-covered source files
// (functions 70%). These pin what resolve does when a component's render throws, when no context is passed, when the
// kind's fallback text is not usable, and when the part itself is not a component or throws while being read.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Pressable, Text } from 'react-native';
import { ThemeProvider } from '../../native';
import { createComponentRegistry, type ChatComponentContext, type ChatPart } from '../index';

const wrap = (ui: React.ReactNode) => render(<ThemeProvider>{ui}</ThemeProvider>);
const part = (kind: string, payload: unknown, fallbackText = 'part words'): ChatPart => ({ type: 'component', kind, payload, fallbackText });
const kind = (over: Record<string, unknown> = {}) => ({ kind: 'x', validate: (v: unknown) => ({ ok: true as const, value: v }), render: () => <Text>shown</Text>, fallbackText: () => 'kind words', ...over });

describe('COV-CR-1 a component that throws while drawing', () => {
  it('COV-CR-1 shows the kind\'s fallback words in its place, and logs nothing', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = createComponentRegistry();
    const Boom = (): React.ReactElement => { throw new Error('private text inside'); };
    r.register(kind({ render: () => <Boom /> }));
    wrap(<>{r.resolve(part('x', {}))}</>);
    expect(screen.getByText('kind words')).toBeTruthy();
    expect(screen.queryByText('shown')).toBeNull();
    for (const call of errors.mock.calls) expect(String(call[0])).not.toContain('private text inside');
    errors.mockRestore();
  });
});

describe('COV-CR-2 resolve without a context', () => {
  it('COV-CR-2 gives the component a send that does nothing and returns undefined', () => {
    const r = createComponentRegistry();
    let got: unknown = 'unset';
    r.register(kind({ render: (_v: unknown, ctx: ChatComponentContext) => <Pressable accessibilityRole="button" accessibilityLabel="Go" onPress={() => { got = ctx.send('hi'); }}><Text>Go</Text></Pressable> }));
    wrap(<>{r.resolve(part('x', {}))}</>);
    fireEvent.press(screen.getByRole('button', { name: 'Go' }));
    expect(got).toBeUndefined();
  });
});

describe('COV-CR-3 fallback words', () => {
  it('COV-CR-3 a kind whose fallback is empty or not a string falls back to the part\'s own words', () => {
    const r = createComponentRegistry();
    r.register(kind({ kind: 'empty', fallbackText: () => '', validate: () => ({ ok: false, error: 'no' }) }));
    r.register(kind({ kind: 'num', fallbackText: () => 42, validate: () => ({ ok: false, error: 'no' }) }));
    expect(r.resolve(part('empty', {}, 'own words'))).toBe('own words');
    expect(r.resolve(part('num', {}, 'own words'))).toBe('own words');
  });

  it('COV-CR-3 a part whose own fallback is not a string resolves to empty text, never to the value', () => {
    const r = createComponentRegistry();
    expect(r.resolve({ type: 'component', kind: 'unknown', payload: {}, fallbackText: 7 as unknown as string })).toBe('');
  });
});

describe('COV-CR-4 parts that are not components', () => {
  it('COV-CR-4 a text part, null and undefined resolve to empty text', () => {
    const r = createComponentRegistry();
    r.register(kind());
    expect(r.resolve({ type: 'text', text: 'hello' })).toBe('');
    expect(r.resolve(null as unknown as ChatPart)).toBe('');
    expect(r.resolve(undefined as unknown as ChatPart)).toBe('');
  });

  it('COV-CR-4 a part that throws while its kind is read resolves to its own fallback words', () => {
    const r = createComponentRegistry();
    r.register(kind());
    const hostile = { type: 'component', fallbackText: 'safe words', payload: {}, get kind(): string { throw new Error('boom'); } } as unknown as ChatPart;
    expect(r.resolve(hostile)).toBe('safe words');
  });
});
