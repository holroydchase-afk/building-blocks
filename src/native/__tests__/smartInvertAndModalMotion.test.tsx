// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// ACCESSIBILITY-MAP items: (1) Modal under Reduce Motion swaps movement for a fade, never a snap (animationType 'fade',
// not 'none'); (2) Smart Invert: every <Image> opts out with accessibilityIgnoresInvertColors so photos are not inverted.
// Written first (red) by qa-tdd, 2026-12-06.
import { render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { Image, Modal as RNModal } from 'react-native';
import { Avatar, ImageViewer, Modal, Txt } from '..';
import { lineOf, Root, rootPath } from './parityHelpers';

describe('MOTION-1 Modal under Reduce Motion fades instead of snapping', () => {
  const animation = (reduceMotion: boolean) => {
    render(<Root reduceMotion={reduceMotion}><Modal testID="m" visible onClose={() => {}} title="T"><Txt>b</Txt></Modal></Root>);
    return screen.UNSAFE_getByType(RNModal).props.animationType;
  };
  it('MOTION-1 not reduced: fade', () => { expect(animation(false)).toBe('fade'); });
  it('MOTION-1 reduced: still fade, never none', () => { expect(animation(true)).toBe('fade'); });
});

describe('INVERT-1 photos opt out of Smart Invert', () => {
  it('INVERT-1 Avatar image carries accessibilityIgnoresInvertColors', () => {
    render(<Root><Avatar name="Ada Lovelace" src="https://example.com/a.png" testID="a" /></Root>);
    expect(screen.getByTestId('a-image', { includeHiddenElements: true }).props.accessibilityIgnoresInvertColors).toBe(true);
  });
  it('INVERT-1 ImageViewer image carries accessibilityIgnoresInvertColors', () => {
    const items = [{ id: 'x', source: { uri: 'https://example.com/x.png' }, label: 'X' }];
    render(<Root><ImageViewer visible items={items} index={0} onIndexChange={() => {}} onClose={() => {}} /></Root>);
    const imgs = screen.UNSAFE_getAllByType(Image);
    expect(imgs.length).toBeGreaterThan(0);
    for (const i of imgs) expect(i.props.accessibilityIgnoresInvertColors).toBe(true);
  });
});

describe('INVERT-2 source scan: no <Image> under src without accessibilityIgnoresInvertColors', () => {
  const files: { rel: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!/^(__tests__|stories)$/.test(e.name)) walk(p); }
      else if (/\.tsx$/.test(e.name)) files.push({ rel: path.relative(rootPath(), p), text: fs.readFileSync(p, 'utf8') });
    }
  };
  walk(rootPath('src'));
  /** Opening tag of each <Image ...>, brace-aware so `=>` and object literals do not end it early. */
  const tags = files.flatMap((f) => [...f.text.matchAll(/<Image\b/g)].map((m) => {
    let depth = 0; let i = m.index! + 6;
    for (; i < f.text.length; i++) {
      const ch = f.text[i];
      if (ch === '{') depth++; else if (ch === '}') depth--;
      else if (depth === 0 && ch === '>') break;
    }
    return { f, at: m.index!, tag: f.text.slice(m.index!, i + 1) };
  }));
  it('INVERT-2 sanity: the scan finds the Avatar and ImageViewer images', () => {
    const rels = tags.map((t) => t.f.rel);
    expect(rels).toContain('src/native/components/Avatar.tsx');
    expect(rels).toContain('src/native/components/ImageViewer.tsx');
  });
  it('INVERT-2 every <Image> sets accessibilityIgnoresInvertColors', () => {
    const bad = tags
      .filter((t) => !/\baccessibilityIgnoresInvertColors(=\{true\}|\s|\/|>)/.test(t.tag))
      .map((t) => `${t.f.rel}:${lineOf(t.f.text, t.at)}`);
    expect(bad).toEqual([]);
  });
});
