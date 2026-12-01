// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-28.1..CG-28.4 Banner (SPEC-COMPONENT-GAPS batch P9). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Banner({ title?, text, tone? = 'info' | 'good' | 'warning' | 'danger', toneLabel?, action?: { label, onPress }, onClose?, closeLabel? = 'Close', testID? })
//   in src/native/components/Banner.tsx. The ROOT view (testID) is the box: it gets Notice's box look through a shared internal exported
//   from kit.tsx (not from index.ts, and Notice is changed to use it, behaviour unchanged): same borderRadius, borderWidth and padding as Notice.
//   Its backgroundColor is the tone's soft fill; every Text inside it that is not inside a button has a colour with 4.5:1 on that fill.
//   ONE live region (a View, accessibilityLiveRegion 'polite'; 'assertive' for danger; accessibilityRole 'alert') holds the tone word,
//   the title (headline) and the text, each once. The tone word (toneLabel, default info "Note", good "Done", warning "Warning",
//   danger "Problem") is visible text so tone is never colour alone. The action (kit Button, label and word = action.label) and Close
//   (label and word = closeLabel, only with onClose) are outside the live region, targets at least theme.minTarget. Never auto-dismisses.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Banner, contrast, Notice, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
type N = { parent: N | null; props: Record<string, unknown>; type: unknown; children: unknown[]; findAll: (f: (n: N) => boolean) => N[] };
const TONES = ['info', 'good', 'warning', 'danger'] as const;
const WORD = { info: 'Note', good: 'Done', warning: 'Warning', danger: 'Problem' } as const;
const textOf = (n: N) => n.findAll((x) => x.type === 'Text').map((t) => (t.children as unknown[]).join('')).join('|');
const regions = () => screen.UNSAFE_root.findAll((n: N) => typeof n.type === 'string' && !!n.props.accessibilityLiveRegion && n.props.accessibilityLiveRegion !== 'none') as unknown as N[];
const insideButton = (n: N) => { let p: N | null = n.parent; while (p) { if (p.props.accessibilityRole === 'button') return true; p = p.parent; } return false; };

for (const tone of TONES) {
  eachTheme(`CG-28.2/28.3 Banner ${tone}: labelled buttons, targets, scalable, text on the fill is 4.5:1, a word names the tone`,
    () => <Banner testID="b" tone={tone} title="Heads up" text="Your plan changes soon." action={{ label: 'Review plan', onPress: () => {} }} onClose={() => {}} />,
    (tree) => {
      expectLabelled(tree);
      expectScalable(tree);
      expectTargets(tree, 44);
      const box = tree.getByTestId('b');
      const fill = String(flat(box.props.style).backgroundColor);
      expect(fill).toMatch(/^#|^rgb/);
      const bad = (box as unknown as N).findAll((n) => n.type === 'Text' && !insideButton(n))
        .map((t) => [(t.children as unknown[]).join(''), String(flat(t.props.style).color)] as const)
        .filter(([, color]) => !(contrast(color, fill) >= 4.5));
      expect(bad).toEqual([]);
      expect(tree.getByText(WORD[tone])).toBeTruthy();
    });
}

describe('CG-28.3 each tone has its own word and its own fill', () => {
  it('the four tones differ by word and by fill', () => {
    const words = new Set<string>(); const fills = new Set<string>();
    for (const tone of TONES) {
      const { unmount } = render(<P><Banner testID="b" tone={tone} text="Hello" /></P>);
      fills.add(String(flat(screen.getByTestId('b').props.style).backgroundColor));
      words.add(WORD[tone]);
      expect(screen.getByText(WORD[tone])).toBeTruthy();
      unmount();
    }
    expect(words.size).toBe(4);
    expect(fills.size).toBe(4);
  });
  it('toneLabel replaces the word (any language)', () => {
    render(<P><Banner tone="warning" toneLabel="Atencion" text="Hello" /></P>);
    expect(screen.getByText('Atencion')).toBeTruthy();
    expect(screen.queryByText('Warning')).toBeNull();
  });
  it('defaults to the info tone', () => {
    render(<P><Banner text="Hello" /></P>);
    expect(screen.getByText('Note')).toBeTruthy();
  });
});

describe('CG-28.1 one live region announces the title and text once; danger is assertive', () => {
  it.each([['info', 'polite'], ['good', 'polite'], ['warning', 'polite'], ['danger', 'assertive']] as const)('%s tone is %s', (tone, live) => {
    render(<P><Banner tone={tone} title="Heads up" text="Your plan changes soon." action={{ label: 'Review', onPress: () => {} }} onClose={() => {}} /></P>);
    const r = regions();
    expect(r).toHaveLength(1);
    expect((r[0] as N).props.accessibilityLiveRegion).toBe(live);
    expect((r[0] as N).props.accessibilityRole).toBe('alert');
    const said = textOf(r[0] as N);
    expect(said).toContain('Heads up');
    expect(said).toContain('Your plan changes soon.');
    expect(said).toContain(WORD[tone]);
  });
  it('the title and text each appear once in the whole banner', () => {
    render(<P><Banner title="Heads up" text="Your plan changes soon." action={{ label: 'Review', onPress: () => {} }} onClose={() => {}} /></P>);
    expect(screen.getAllByText('Heads up')).toHaveLength(1);
    expect(screen.getAllByText('Your plan changes soon.')).toHaveLength(1);
  });
  it('the buttons are outside the live region', () => {
    render(<P><Banner text="Hello" action={{ label: 'Review', onPress: () => {} }} onClose={() => {}} /></P>);
    const r = regions()[0] as N;
    expect(r.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
  });
  it('title is optional', () => {
    render(<P><Banner text="Just this" /></P>);
    expect(screen.getByText('Just this')).toBeTruthy();
    expect(regions()).toHaveLength(1);
  });
});

describe('CG-28.2 action and Close', () => {
  it('the action is a button named and worded by its label and calls onPress once', () => {
    const onPress = jest.fn();
    render(<P><Banner text="Hello" action={{ label: 'Review plan', onPress }} /></P>);
    expect(screen.getByText('Review plan')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Review plan' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('Close shows only with onClose, says Close, and calls it once', () => {
    const { unmount } = render(<P><Banner text="Hello" /></P>);
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    const onClose = jest.fn();
    render(<P><Banner text="Hello" onClose={onClose} /></P>);
    expect(screen.getByText('Close')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('closeLabel is the word and the name', () => {
    render(<P><Banner text="Hello" onClose={() => {}} closeLabel="Cerrar" /></P>);
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeTruthy();
    expect(screen.getByText('Cerrar')).toBeTruthy();
  });
  it('pressing Close does not remove the banner by itself (the app removes it)', () => {
    render(<P><Banner text="Still here" onClose={() => {}} /></P>);
    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByText('Still here')).toBeTruthy();
  });
});

describe('CG-28.1 never auto-dismisses', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  it('is still there and silent after a minute', () => {
    const onClose = jest.fn();
    render(<P><Banner text="Stays" onClose={onClose} action={{ label: 'Go', onPress: () => {} }} /></P>);
    act(() => { jest.advanceTimersByTime(60_000); });
    expect(screen.getByText('Stays')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('CG-28.4 shares Notice\'s box look and leaves Notice unchanged', () => {
  it('same radius, border width and padding as Notice', () => {
    render(<P><Notice text="One" /><Banner testID="b" text="Two" /></P>);
    const banner = flat(screen.getByTestId('b').props.style);
    const note = screen.getByText('One') as unknown as N;
    let box: N | null = note; // the Notice's own box: the nearest ancestor with a border
    while (box && !flat(box.props.style).borderWidth) box = box.parent;
    const n = flat((box as N).props.style);
    expect(banner.borderRadius).toBe(n.borderRadius);
    expect(banner.borderWidth).toBe(n.borderWidth);
    expect(banner.padding).toBe(n.padding);
  });
  it('Notice still has its alert text and its OK button', () => {
    const onClose = jest.fn();
    render(<P><Notice text="Saved" onClose={onClose} /></P>);
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'OK, hide this message' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
