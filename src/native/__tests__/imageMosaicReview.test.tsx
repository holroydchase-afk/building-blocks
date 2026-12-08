// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-73..CL-79 ImageTile and Mosaic review fixes (kit gaps batch 3, UX-R1..R7). Written first (red) by qa-tdd, 2026-11-28.
//
// ===== CONTRACT for the engineer (kit.tsx, mosaic.ts, docs, stories) =====
// UX-R1: in a dev build (__DEV__ true), when extra > 0 and labelFor's text does not contain String(extra), Mosaic calls console.warn once
//   per mount (not per render), with a plain message that holds no item content. Read __DEV__ at render time, not at import time.
// UX-R2: ImageTile with no onPress and a label is one accessible node: accessible true, accessibilityRole 'image', accessibilityLabel = label;
//   nothing below it is a separate stop (the +N chip text). No label = plain decorative view (no role, no label, not accessible). `label` optional.
// UX-R3: labelFor that throws or returns '' = inert tile (no button), dev build warns once per mount, the +N chip text stays readable.
// UX-R4: per-tile boundary resets when the item identity or the items array reference changes. Mosaic gets optional onError(index, error);
//   called once per failure; a throwing onError is ignored.
// UX-R5: the +N chip is one line (numberOfLines 1), maxWidth '100%' (or a number no bigger than the tile), with a light hairline border
//   (borderWidth > 0 and <= 1, white at low opacity as rgba, alpha at most 0.5).
// UX-R6/R7: docs and stories reworded (checked by reading the files below).
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ImageTile, LABEL_SCALE_CAP, Mosaic, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
type Node = { props: Record<string, unknown>; parent: Node | null; type: unknown; children: unknown[] };
const g = globalThis as unknown as { __DEV__: boolean };
const realDev = g.__DEV__;

type Item = { id: string; width?: number; height?: number };
const mk = (n: number): Item[] => Array.from({ length: n }, (_v: unknown, i: number) => ({ id: `i${i}`, width: 400, height: 300 }));
type Opts = { index: number; wide: boolean; compact: boolean };
const draw = (it: Item, o: Opts) => <Text>{`${it.id}:${o.index}`}</Text>;
const goodLabel = (i: number, total: number, extra: number) => `Open ${i + 1} of ${total}${extra ? ` and ${extra} more` : ''}`;
const noCount = (i: number, total: number) => `Open ${i + 1} of ${total}`;
const noop = () => {};

beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { jest.restoreAllMocks(); g.__DEV__ = realDev; });

describe('CL-73 UX-R1 Mosaic warns in a dev build when the label leaves out the extra count', () => {
  it('warns once when extra > 0 and the label does not contain the count', () => {
    g.__DEV__ = true;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<P><Mosaic items={mk(9)} renderItem={draw} labelFor={noCount} onOpen={noop} /></P>);
    expect(warn).toHaveBeenCalledTimes(1);
    const msg = String(warn.mock.calls[0]?.[0]);
    expect(msg.length).toBeGreaterThan(10);
    expect(msg).not.toMatch(/Open \d of/);
    expect(msg).not.toMatch(/i\d/);
  });
  it('is still once after a rerender (once per mount, not per render)', () => {
    g.__DEV__ = true;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const items = mk(9);
    const view = render(<P><Mosaic items={items} renderItem={draw} labelFor={noCount} onOpen={noop} /></P>);
    view.rerender(<P><Mosaic items={items} renderItem={draw} labelFor={noCount} onOpen={noop} /></P>);
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('is silent when the label says the count', () => {
    g.__DEV__ = true;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<P><Mosaic items={mk(9)} renderItem={draw} labelFor={goodLabel} onOpen={noop} /></P>);
    expect(warn).not.toHaveBeenCalled();
  });
  it('is silent when there is no extra, even if the label has no count', () => {
    g.__DEV__ = true;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<P><Mosaic items={mk(4)} renderItem={draw} labelFor={noCount} onOpen={noop} /></P>);
    expect(warn).not.toHaveBeenCalled();
  });
  it('is silent in production (__DEV__ false)', () => {
    g.__DEV__ = false;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<P><Mosaic items={mk(9)} renderItem={draw} labelFor={noCount} onOpen={noop} /></P>);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('CL-74 UX-R2 ImageTile without onPress is one image stop', () => {
  it('with a label it is accessible, role image, named by the label', () => {
    render(<P><ImageTile label="A sunny beach" testID="t"><Text>x</Text></ImageTile></P>);
    const n = screen.getByRole('image', { name: 'A sunny beach' }) as unknown as Node;
    expect(n.props.accessible).toBe(true);
    expect(n.props.accessibilityLabel).toBe('A sunny beach');
    expect(n.props.accessibilityRole).toBe('image');
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('the +N chip text is not a separate stop under the image node', () => {
    render(<P><ImageTile label="Beach, and 3 more" extra={3}><Text>x</Text></ImageTile></P>);
    const img = screen.getByRole('image', { name: 'Beach, and 3 more' }) as unknown as Node;
    const below = (img as unknown as { findAll: (p: (n: Node) => boolean) => Node[] }).findAll((n: Node) => n !== img && n.props.accessible === true);
    expect(below).toHaveLength(0);
    expect(screen.getByText('+3')).toBeTruthy();
  });
  it('without a label it is a plain decorative view: no role, no label, not accessible', () => {
    render(<P><ImageTile testID="t"><Text>inside</Text></ImageTile></P>);
    const n = screen.getByTestId('t') as unknown as Node;
    expect(n.props.accessibilityRole).toBeUndefined();
    expect(n.props.accessibilityLabel).toBeUndefined();
    expect(n.props.accessible).not.toBe(true);
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.getByText('inside')).toBeTruthy();
  });
});

describe('CL-75 UX-R3 a tile whose labelFor throws or returns empty is inert and warns once', () => {
  const throwing = (): string => { throw new Error('nope'); };
  const empty = (): string => '';
  it.each([['throws', throwing], ['returns empty', empty]] as const)('labelFor that %s: no button, warns once in dev, +N stays readable', (_n: string, lf: (i: number, t: number, e: number) => string) => {
    g.__DEV__ = true;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const items = mk(5);
    const view = render(<P><Mosaic items={items} renderItem={draw} labelFor={lf} onOpen={noop} /></P>);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText('+1')).toBeTruthy();
    expect(warn.mock.calls.length).toBeGreaterThanOrEqual(1);
    const first = warn.mock.calls.length;
    view.rerender(<P><Mosaic items={items} renderItem={draw} labelFor={lf} onOpen={noop} /></P>);
    expect(warn).toHaveBeenCalledTimes(first);
    expect(String(warn.mock.calls[0]?.[0])).not.toMatch(/i\d/);
  });
  it('is silent in production', () => {
    g.__DEV__ = false;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<P><Mosaic items={mk(3)} renderItem={draw} labelFor={throwing} onOpen={noop} /></P>);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('CL-76 UX-R4 the tile boundary resets and onError reports', () => {
  it('a tile that threw recovers after a rerender with a new items array and working data', () => {
    const bad = (it: Item, o: Opts): React.ReactElement => { if (o.index === 1) throw new Error('boom'); return draw(it, o); };
    const view = render(<P><Mosaic items={mk(3)} renderItem={bad} labelFor={goodLabel} onOpen={noop} /></P>);
    expect(screen.queryByText('i1:1')).toBeNull();
    view.rerender(<P><Mosaic items={mk(3)} renderItem={draw} labelFor={goodLabel} onOpen={noop} /></P>);
    expect(screen.getByText('i1:1')).toBeTruthy();
  });
  it('a tile recovers when the item at that place has a different id', () => {
    const bad = (it: Item): React.ReactElement => { if (it.id === 'i1') throw new Error('boom'); return draw(it, { index: 1, wide: false, compact: true }); };
    const view = render(<P><Mosaic items={mk(3)} renderItem={bad} labelFor={goodLabel} onOpen={noop} /></P>);
    expect(screen.queryByText('i1:1')).toBeNull();
    view.rerender(<P><Mosaic items={[{ id: 'i0' }, { id: 'z9' }, { id: 'i2' }]} renderItem={bad} labelFor={goodLabel} onOpen={noop} /></P>);
    expect(screen.getByText('z9:1')).toBeTruthy();
  });
  it('onError is called once per failure with the index and the error', () => {
    const onError = jest.fn();
    const boom = new Error('boom');
    const bad = (it: Item, o: Opts): React.ReactElement => { if (o.index === 2) throw boom; return draw(it, o); };
    render(<P><Mosaic items={mk(4)} renderItem={bad} labelFor={goodLabel} onOpen={noop} onError={onError} /></P>);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(2, boom);
  });
  it('a throwing onError is ignored: the mosaic and the other tiles stay', () => {
    const onError = jest.fn((_i: number, _e: unknown) => { throw new Error('reporter broke'); });
    const bad = (it: Item, o: Opts): React.ReactElement => { if (o.index === 1) throw new Error('boom'); return draw(it, o); };
    render(<P><Mosaic items={mk(4)} renderItem={bad} labelFor={goodLabel} onOpen={noop} onError={onError} /></P>);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByText('i0:0')).toBeTruthy();
    expect(screen.getByText('i2:2')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(4);
  });
  it('no onError given: a failure is still fine', () => {
    const bad = (): React.ReactElement => { throw new Error('boom'); };
    render(<P><Mosaic items={mk(2)} renderItem={bad} labelFor={goodLabel} onOpen={noop} /></P>);
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });
});

describe('CL-77 UX-R5 the +N chip stays inside a small tile and reads on dark images', () => {
  const chip = (): Node => {
    let n: Node | null = screen.getByText('+1234') as unknown as Node;
    while (n && flat(n.props.style).backgroundColor === undefined) n = n.parent;
    return n as Node;
  };
  it('+1234 is one line and the chip has a maxWidth that fits a 90 pt tile', () => {
    render(<P><View style={{ width: 90, height: 90 }}><ImageTile label="x, and 1234 more" extra={1234}><Text>x</Text></ImageTile></View></P>); // eslint-disable-line react-native/no-inline-styles
    const t = screen.getByText('+1234') as unknown as Node;
    expect(t.props.numberOfLines).toBe(1);
    expect(t.props.maxFontSizeMultiplier).toBe(LABEL_SCALE_CAP);
    const mw = flat(chip().props.style).maxWidth;
    expect(mw === '100%' || (typeof mw === 'number' && mw <= 90)).toBe(true);
  });
  it('the chip has a light hairline border (white at low opacity)', () => {
    render(<P><ImageTile label="x, and 1234 more" extra={1234}><Text>x</Text></ImageTile></P>);
    const s = flat(chip().props.style);
    expect(Number(s.borderWidth)).toBeGreaterThan(0);
    expect(Number(s.borderWidth)).toBeLessThanOrEqual(1);
    const m = /^rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([0-9.]+)\s*\)$/.exec(String(s.borderColor));
    expect(m).not.toBeNull();
    expect(Number(m?.[1])).toBeGreaterThan(0);
    expect(Number(m?.[1])).toBeLessThanOrEqual(0.5);
  });
});

describe('CL-78 UX-R6 UX-R7 docs and stories', () => {
  const read = (...p: string[]) => fs.readFileSync(path.join(__dirname, '..', '..', '..', ...p), 'utf8');
  const mosaicDoc = read('docs', 'components', 'Mosaic.md');
  const tileDoc = read('docs', 'components', 'ImageTile.md');
  const stories = read('src', 'native', 'stories', 'Mosaic.stories.tsx');
  it('Mosaic.md says labelFor is required and must say the extra count', () => {
    expect(mosaicDoc).toMatch(/labelFor[^\n]*\b(required|must)\b/i);
    expect(mosaicDoc).toMatch(/\bmust\b[^\n]*\b(extra|count)\b|\b(extra|count)\b[^\n]*\bmust\b/i);
  });
  it('the docs call 48 pt a minimum inside the aspect box', () => {
    expect(`${mosaicDoc}\n${tileDoc}`).toMatch(/minimum/i);
    expect(`${mosaicDoc}\n${tileDoc}`).toMatch(/aspect/i);
  });
  it('Mosaic.md says duplicate ids are keyed by order of occurrence', () => {
    expect(mosaicDoc).toMatch(/duplicate/i);
    expect(mosaicDoc).toMatch(/order of occurrence/i);
  });
  it('ImageTile.md says label is optional and what a tile without one is', () => {
    expect(tileDoc).toMatch(/label[^\n]*optional|optional[^\n]*label/i);
    expect(tileDoc).toMatch(/image/i);
  });
  it('Mosaic.md names onError', () => { expect(mosaicDoc).toMatch(/onError/); });
  it('stories cover an odd aspect, a long count (+1234) and right-to-left', () => {
    expect(stories).toMatch(/1234/);
    expect(stories).toMatch(/rtl/i);
    expect(stories).toMatch(/aspect|width:\s*\d+,\s*height:\s*\d+/i);
    expect(stories.match(/export const /g)?.length ?? 0).toBeGreaterThanOrEqual(4);
  });
});
