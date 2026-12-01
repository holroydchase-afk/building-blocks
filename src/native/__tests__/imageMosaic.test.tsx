// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-71 ImageTile and CL-72 Mosaic (kit gaps batch 3). Written first (red) by qa-tdd, 2026-11-28.
// Accessibility is the contract: role, label, 48 pt target, a chip that scales up to LABEL_SCALE_CAP, 17 or more in Easy view,
// the chip reads 7:1 in every theme and mode.
//
// ===== CONTRACT for the engineer (kit.tsx; mosaic.ts holds the maths) =====
// ImageTile({ children, onPress?, label, extra?, compact?, testID? }): a RADIUS.photo rounded tile that clips its children, wrapped in a
//   shadow box with photoShadow(dark) (none in dark), minHeight and minWidth 48. With onPress it is a button named `label`; without,
//   plain (no role, no handler). extra > 0 draws a solid dark chip bottom-right reading "+extra" in headline style, white text, the
//   same chip in light and dark, maxFontSizeMultiplier = LABEL_SCALE_CAP, pointerEvents none.
// Mosaic({ items, renderItem(item, { index, wide, compact }), labelFor(index, total, extra), onOpen(index), testID? }): at most 4 tiles by
//   mosaicShape/mosaicTiles (the single item uses clampAspect); the last tile of 5 or more carries extra = n - 4; the tile's name is
//   labelFor(index, total, extra) (no default English); onOpen gets the index in the full list; null when empty; keyed by id (duplicates
//   do not crash or warn); a renderItem that throws gives an empty tile (error boundary per tile) and the rest stay.
import fs from 'fs';
import path from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { contrast, ImageTile, LABEL_SCALE_CAP, BASE_TARGET, Mosaic, photoShadow, RADIUS, THEME_NAMES, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
type Node = { props: Record<string, unknown>; parent: Node | null; type: unknown };
const all = () => screen.UNSAFE_root.findAll(() => true) as unknown as Node[];
const styled = (pred: (st: Record<string, unknown>) => boolean) => all().filter((n: Node) => pred(flat(n.props.style)));
const sizes = () => (screen.UNSAFE_root.findAll((n: { type: unknown }) => typeof n.type === 'string' && n.type === 'Text') as unknown as Node[]).map((n: Node) => Number(flat(n.props.style).fontSize)).filter((x: number) => !Number.isNaN(x));
const SETS = THEME_NAMES.flatMap((t: string) => [[t, false], [t, true]] as const);

type Item = { id: string; width?: number; height?: number };
const mk = (n: number): Item[] => Array.from({ length: n }, (_v: unknown, i: number) => ({ id: `i${i}`, width: 400, height: 300 }));
const labelFor = (i: number, total: number, extra: number) => `Open ${i + 1} of ${total}${extra ? ` and ${extra} more` : ''}`;
const draw = (it: Item, o: { index: number; wide: boolean; compact: boolean }) => <Text>{`${it.id}:${o.index}:${o.wide ? 'wide' : 'small'}:${o.compact ? 'compact' : 'full'}`}</Text>;
const chipOf = () => {
  let n: Node | null = (screen.getByText('+3') as unknown as Node);
  while (n && flat(n.props.style).backgroundColor === undefined) n = n.parent;
  return n;
};
afterEach(() => { jest.restoreAllMocks(); });

describe('CL-71 ImageTile', () => {
  it('with onPress it is a button named by its label, 48 pt, and a press calls onPress once', () => {
    const onPress = jest.fn();
    render(<P><ImageTile label="Open the first" onPress={onPress}><Text>x</Text></ImageTile></P>);
    const b = screen.getByRole('button', { name: 'Open the first' });
    expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
    expect(Number(flat(b.props.style).minWidth)).toBeGreaterThanOrEqual(BASE_TARGET);
    fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('without onPress it is plain: no button, children shown', () => {
    render(<P><ImageTile label="Just a picture" testID="t"><Text>inside</Text></ImageTile></P>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('inside')).toBeTruthy();
    expect(screen.getByTestId('t').props.onPress).toBeUndefined();
  });
  it('has the photo corner (16) and clips its children', () => {
    render(<P><ImageTile label="a" onPress={() => {}}><Text>x</Text></ImageTile></P>);
    const b = screen.getByRole('button');
    expect(RADIUS.photo).toBe(16);
    expect(flat(b.props.style).borderRadius).toBe(RADIUS.photo);
    expect(flat(b.props.style).overflow).toBe('hidden');
  });
  it('is never smaller than 48 pt even without onPress', () => {
    render(<P><ImageTile label="a" testID="t"><Text>x</Text></ImageTile></P>);
    expect(styled((s: Record<string, unknown>) => Number(s.minHeight) >= BASE_TARGET && Number(s.minWidth) >= BASE_TARGET).length).toBeGreaterThan(0);
  });
  it('light mode has the photoShadow wrapper; dark mode has none', () => {
    render(<P dark={false}><ImageTile label="a" onPress={() => {}}><Text>x</Text></ImageTile></P>);
    expect(styled((s: Record<string, unknown>) => s.boxShadow === photoShadow(false)?.boxShadow).length).toBeGreaterThan(0);
    screen.unmount();
    render(<P dark><ImageTile label="a" onPress={() => {}}><Text>x</Text></ImageTile></P>);
    expect(styled((s: Record<string, unknown>) => s.boxShadow !== undefined)).toHaveLength(0);
  });
  it.each([[0], [-2], [Number.NaN], [undefined]])('extra %s draws no chip', (extra?: number) => {
    render(<P><ImageTile label="a" extra={extra} onPress={() => {}}><Text>x</Text></ImageTile></P>);
    expect(screen.queryByText(/^\+/)).toBeNull();
  });
  it('extra 3 draws "+3" in the headline style, white, and it does not take touches', () => {
    render(<P><ImageTile label="a" extra={3} onPress={() => {}}><Text>x</Text></ImageTile></P>);
    const t = screen.getByText('+3');
    expect(flat(t.props.style).color).toBe('#FFFFFF');
    expect(Number(flat(t.props.style).fontSize)).toBe(17);
    expect(flat(t.props.style).fontWeight).toBe('600');
    expect(chipOf()?.props.pointerEvents).toBe('none');
  });
  it('the chip scales with text size, up to LABEL_SCALE_CAP and no further, and font scaling is never off', () => {
    render(<P><ImageTile label="a" extra={3} onPress={() => {}}><Text>x</Text></ImageTile></P>);
    const t = screen.getByText('+3');
    expect(t.props.maxFontSizeMultiplier).toBe(LABEL_SCALE_CAP);
    expect(t.props.allowFontScaling).not.toBe(false);
  });
  it('Easy view keeps the chip text at 17 or more', () => {
    render(<P easyView><ImageTile label="a" extra={12} onPress={() => {}}><Text>x</Text></ImageTile></P>);
    expect(Math.min(...sizes())).toBeGreaterThanOrEqual(17);
  });
  it.each(SETS.map(([t, dark]) => [`${t} dark=${dark}`, t, dark] as const))('the chip is solid dark with white text at 7:1 or more, %s', (_n: string, t: string, dark: boolean) => {
    render(<P theme={t} dark={dark}><ImageTile label="a" extra={3} onPress={() => {}}><Text>x</Text></ImageTile></P>);
    const bg = String(flat(chipOf()?.props.style).backgroundColor);
    expect(bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(contrast('#FFFFFF', bg)).toBeGreaterThanOrEqual(7);
  });
  it('the chip is the same colour in light and dark', () => {
    const bgs: string[] = [];
    for (const dark of [false, true]) {
      render(<P dark={dark}><ImageTile label="a" extra={3} onPress={() => {}}><Text>x</Text></ImageTile></P>);
      bgs.push(String(flat(chipOf()?.props.style).backgroundColor));
      screen.unmount();
    }
    expect(bgs[0]).toBe(bgs[1]);
  });
  it('has no default wording: the label is exactly what was given', () => {
    render(<P><ImageTile label="Ouvrir" extra={2} onPress={() => {}}><Text>x</Text></ImageTile></P>);
    expect(screen.getByLabelText('Ouvrir')).toBeTruthy();
    expect(screen.queryByLabelText(/open|more/i)).toBeNull();
  });
});

describe('CL-72 Mosaic', () => {
  it('returns null for an empty list', () => {
    render(<P><Mosaic items={[]} renderItem={draw} labelFor={labelFor} onOpen={() => {}} testID="m" /></P>);
    expect(screen.queryByTestId('m')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it.each([[1, 1], [2, 2], [3, 3], [4, 4], [5, 4], [9, 4], [100, 4]])('%s items draw %s tiles, never more than 4', (n: number, tiles: number) => {
    render(<P><Mosaic items={mk(n)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getAllByRole('button')).toHaveLength(tiles);
  });
  it('renderItem is called only for the tiles shown, with index, wide and compact (3 items: one wide, two small and compact)', () => {
    render(<P><Mosaic items={mk(3)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getByText('i0:0:wide:full')).toBeTruthy();
    expect(screen.getByText('i1:1:small:compact')).toBeTruthy();
    expect(screen.getByText('i2:2:small:compact')).toBeTruthy();
  });
  it('2 items are both small and compact; 1 item is wide and not compact', () => {
    render(<P><Mosaic items={mk(2)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getByText('i0:0:small:compact')).toBeTruthy();
    expect(screen.getByText('i1:1:small:compact')).toBeTruthy();
    screen.unmount();
    render(<P><Mosaic items={mk(1)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getByText('i0:0:wide:full')).toBeTruthy();
  });
  it('9 items draw only the first 4, the last carrying "+5", and labelFor is told (index, total 9, extra)', () => {
    const lf = jest.fn(labelFor);
    render(<P><Mosaic items={mk(9)} renderItem={draw} labelFor={lf} onOpen={() => {}} /></P>);
    expect(screen.getByText('+5')).toBeTruthy();
    expect(screen.queryByText(/^i4:/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Open 4 of 9 and 5 more' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open 1 of 9' })).toBeTruthy();
    expect(lf).toHaveBeenCalledWith(0, 9, 0);
    expect(lf).toHaveBeenCalledWith(3, 9, 5);
  });
  it('exactly 4 items show no chip; 5 items show "+1"', () => {
    render(<P><Mosaic items={mk(4)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.queryByText(/^\+/)).toBeNull();
    screen.unmount();
    render(<P><Mosaic items={mk(5)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getByText('+1')).toBeTruthy();
  });
  it('a tap calls onOpen with the index of that tile, once', () => {
    const onOpen = jest.fn();
    render(<P><Mosaic items={mk(9)} renderItem={draw} labelFor={labelFor} onOpen={onOpen} /></P>);
    fireEvent.press(screen.getByRole('button', { name: 'Open 3 of 9' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(2);
    fireEvent.press(screen.getByRole('button', { name: 'Open 4 of 9 and 5 more' }));
    expect(onOpen).toHaveBeenLastCalledWith(3);
  });
  it('has no default English: every spoken name comes from labelFor', () => {
    render(<P><Mosaic items={mk(6)} renderItem={draw} labelFor={(i: number) => `tuile ${i}`} onOpen={() => {}} /></P>);
    const names = screen.getAllByRole('button').map((b: { props: Record<string, unknown> }) => b.props.accessibilityLabel);
    expect(names).toEqual(['tuile 0', 'tuile 1', 'tuile 2', 'tuile 3']);
  });
  it('every tile is at least 48 pt', () => {
    render(<P><Mosaic items={mk(4)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    for (const b of screen.getAllByRole('button')) {
      expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
      expect(Number(flat(b.props.style).minWidth)).toBeGreaterThanOrEqual(BASE_TARGET);
    }
  });
  it('shapes: 4 items use a 3:2 tile and squares; 2 items use 4:5; 1 item uses its own shape clamped to 0.8..1.5', () => {
    const ratios = () => Array.from(new Set(styled((s: Record<string, unknown>) => typeof s.aspectRatio === 'number').map((n: Node) => flat(n.props.style).aspectRatio)));
    render(<P><Mosaic items={mk(4)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(ratios().sort()).toEqual([1, 1.5]);
    screen.unmount();
    render(<P><Mosaic items={mk(2)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(ratios()).toEqual([0.8]);
    screen.unmount();
    render(<P><Mosaic items={[{ id: 'a', width: 1000, height: 3000 }]} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(ratios()).toEqual([0.8]);
    screen.unmount();
    render(<P><Mosaic items={[{ id: 'a', width: 9000, height: 1000 }]} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(ratios()).toEqual([1.5]);
    screen.unmount();
    render(<P><Mosaic items={[{ id: 'a' }]} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(ratios()).toEqual([4 / 3]);
  });
  it('tiles are 16 pt round with 8 pt gaps (SPACE.sm)', () => {
    render(<P><Mosaic items={mk(4)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    for (const b of screen.getAllByRole('button')) expect(flat(b.props.style).borderRadius).toBe(16);
    expect(styled((s: Record<string, unknown>) => s.gap === 8).length).toBeGreaterThan(0);
  });
  it('duplicate ids do not crash and raise no duplicate-key warning', () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const items: Item[] = [{ id: 'same' }, { id: 'same' }, { id: 'same' }];
    render(<P><Mosaic items={items} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(err.mock.calls.map((c: unknown[]) => String(c[0])).filter((m: string) => /same key|unique "key"/i.test(m))).toEqual([]);
  });
  it('a renderItem that throws gives an empty tile; the other tiles and the whole mosaic stay', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onOpen = jest.fn();
    const rd = (it: Item, o: { index: number; wide: boolean; compact: boolean }) => {
      if (o.index === 1) throw new Error('boom');
      return draw(it, o);
    };
    render(<P><Mosaic items={mk(4)} renderItem={rd} labelFor={labelFor} onOpen={onOpen} /></P>);
    expect(screen.getByText('i0:0:wide:full')).toBeTruthy();
    expect(screen.getByText('i2:2:small:compact')).toBeTruthy();
    expect(screen.getByText('i3:3:small:compact')).toBeTruthy();
    expect(screen.queryByText(/^i1:/)).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(4);
    fireEvent.press(screen.getByRole('button', { name: 'Open 2 of 4' }));
    expect(onOpen).toHaveBeenCalledWith(1);
  });
  it('if every renderItem throws, the tiles are still there', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const rd = (): React.ReactElement => { throw new Error('boom'); };
    render(<P><Mosaic items={mk(3)} renderItem={rd} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
  it('the "+N" chip and its Easy view size: 17 or more', () => {
    render(<P easyView><Mosaic items={mk(9)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(Math.min(...sizes())).toBeGreaterThanOrEqual(17);
  });
  it('changing the items re-draws: a longer list adds tiles up to 4 and the chip count follows', () => {
    const { rerender } = render(<P><Mosaic items={mk(2)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    rerender(<P><Mosaic items={mk(7)} renderItem={draw} labelFor={labelFor} onOpen={() => {}} /></P>);
    expect(screen.getAllByRole('button')).toHaveLength(4);
    expect(screen.getByText('+3')).toBeTruthy();
  });
});

describe('CL-70 public names and wording', () => {
  it('the index exports the components and the maths as functions', () => {
    const api = require('..') as Record<string, unknown>;
    for (const n of ['ImageTile', 'Mosaic', 'mosaicShape', 'mosaicTiles', 'clampAspect']) expect({ n, type: typeof api[n] }).toEqual({ n, type: 'function' });
  });
  it('the new docs and stories say "image" or "item", never "photo"', () => {
    const files = ['docs/components/ImageTile.md', 'docs/components/Mosaic.md', 'src/native/stories/ImageTile.stories.tsx', 'src/native/stories/Mosaic.stories.tsx'];
    const bad = files.filter((f: string) => { const p = path.join(__dirname, '..', '..', '..', f); return !fs.existsSync(p) || /photo/i.test(fs.readFileSync(p, 'utf8')); });
    expect(bad).toEqual([]);
  });
});
