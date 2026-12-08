// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-60..CL-69: the UX review of Badge, ListRow, Row, Stack and ScreenHeader (UX-R1..UX-R10). Written first (red) by qa-tdd, 2026-11-28.
import { render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import { Badge, contrast, LABEL_SCALE_CAP, ListRow, BASE_TARGET, paletteFor, ScreenHeader, THEME_NAMES, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const root = path.join(__dirname, '..', '..', '..');
const doc = (n: string): string => fs.readFileSync(path.join(root, 'docs', 'components', `${n}.md`), 'utf8');
const SETS = THEME_NAMES.flatMap((t) => [[t, false], [t, true]] as const).flatMap(([t, d]) => [[t, d, false], [t, d, true]] as const);
const withFont = (fontScale: number, width: number) => {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  jest.spyOn(dims, 'default').mockReturnValue({ width, height: 844, scale: 3, fontScale });
};
afterEach(() => { jest.restoreAllMocks(); });

interface TNode { type: unknown; props: Record<string, unknown>; parent: TNode | null; children?: unknown[] }
const hasAccessibleAncestor = (n: TNode): boolean => { for (let p = n.parent; p; p = p.parent) if (p.props && p.props.accessible === true) return true; return false; };
const hostTexts = () => screen.UNSAFE_root.findAll((n: { type: unknown }) => typeof n.type === 'string' && n.type === 'Text') as unknown as TNode[];

describe('CL-60 UX-R1 a Badge never shows colour alone', () => {
  it('with no count it shows its label as a visible word in the pill', () => {
    render(<P><Badge label="Unread" testID="b" /></P>);
    expect(screen.getByText('Unread')).toBeTruthy();
  });
  it('with a count it still shows the number', () => {
    render(<P><Badge count={3} label="new" testID="b" /></P>);
    expect(screen.getByText('3')).toBeTruthy();
  });
  it('a bare dot (no text inside the pill) no longer exists', () => {
    render(<P><Badge label="Unread" testID="b" /></P>);
    expect(hostTexts().length).toBeGreaterThan(0);
  });
  it('Badge.md says the label is shown as a word', () => {
    expect(doc('Badge')).toMatch(/visible word/i);
    expect(doc('Badge')).not.toMatch(/\ba dot\b/i);
  });
});

describe('CL-61 UX-R2 the spoken name includes the number', () => {
  it('with a count the name is "count, label"', () => {
    render(<P><Badge count={3} label="unread" testID="b" /></P>);
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('3, unread');
  });
  it('over 99 the spoken number is the shown "99+"', () => {
    render(<P><Badge count={150} label="unread" testID="b" /></P>);
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('99+, unread');
  });
  it('with no count showing the name is the label alone', () => {
    render(<P><Badge count={0} label="unread" testID="b" /></P>);
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('unread');
  });
  it('a ListRow name appends the badge spoken name', () => {
    render(<P><ListRow title="Inbox" subtitle="Family" value="Today" badge={{ count: 3, label: 'unread' }} onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Inbox, Family, Today, 3, unread' })).toBeTruthy();
  });
});

describe('CL-62 UX-R3 a ListRow value has no physical right alignment', () => {
  it.each([[false], [true]])('isRTL %s: value textAlign is not "right"', (rtl) => {
    const prev = I18nManager.isRTL;
    (I18nManager as { isRTL: boolean }).isRTL = rtl;
    try {
      render(<P><ListRow title="Plan" value="Free" /></P>);
      const ta = flat(screen.getByText('Free').props.style).textAlign;
      expect(ta === undefined || ta === 'auto').toBe(true);
    } finally { (I18nManager as { isRTL: boolean }).isRTL = prev; }
  });
});

describe('CL-63 UX-R4 selected row contrast in every theme, mode and high-contrast set', () => {
  it.each(SETS)('%s dark=%s high=%s: muted on accentSoft >= 4.5 and ink on accentSoft >= 4.5 (text on a tint is body text on a fill; the 7:1 rule is ink on the page)', (theme, dark, high) => {
    const c = paletteFor('ios', dark, theme, high);
    expect({ muted: contrast(c.muted, c.accentSoft) >= 4.5, ink: contrast(c.ink, c.accentSoft) >= 4.5 }).toEqual({ muted: true, ink: true });
  });
  it('in any set where muted fails on accentSoft, a selected row uses ink for subtitle and value', () => {
    for (const [theme, dark, high] of SETS) {
      const c = paletteFor('ios', dark, theme, high);
      if (contrast(c.muted, c.accentSoft) >= 4.5) continue;
      const { unmount } = render(<P theme={theme} dark={dark} highContrast={high}><ListRow title="T" subtitle="Sub" value="Val" selected /></P>);
      expect({ theme, dark, high, sub: flat(screen.getByText('Sub').props.style).color, val: flat(screen.getByText('Val').props.style).color })
        .toEqual({ theme, dark, high, sub: c.ink, val: c.ink });
      unmount();
    }
  });
});

describe('CL-64 UX-R5 Badge.md matches the code', () => {
  const d = doc('Badge');
  it.each([[/zero|\b0\b/i], [/negative/i], [/NaN|not-a-number/i], [/rounds? down/i], [/Infinity|infinite/i], [/renders nothing|shows nothing/i]])('mentions %s', (re) => {
    expect(d).toMatch(re);
  });
  it('count 0 / negative / NaN / Infinity with a label shows the label; without a label nothing', () => {
    for (const count of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const a = render(<P><Badge count={count} label="Unread" testID="b" /></P>);
      expect(screen.getByText('Unread')).toBeTruthy();
      a.unmount();
      const b = render(<P><Badge count={count} testID="b" /></P>);
      expect(screen.queryByTestId('b')).toBeNull();
      b.unmount();
    }
  });
  it('a fractional count rounds down', () => {
    render(<P><Badge count={2.9} label="new" /></P>);
    expect(screen.getByText('2')).toBeTruthy();
  });
});

describe('CL-65 UX-R6 Badge text is capped and cannot clip the row title', () => {
  it('the pill text uses maxFontSizeMultiplier = LABEL_SCALE_CAP', () => {
    render(<P><Badge count={5} label="new" /></P>);
    expect(screen.getByText('5').props.maxFontSizeMultiplier).toBe(LABEL_SCALE_CAP);
  });
  it('the label word in a no-count pill is capped too', () => {
    render(<P><Badge label="Unread" /></P>);
    expect(screen.getByText('Unread').props.maxFontSizeMultiplier).toBe(LABEL_SCALE_CAP);
  });
  it('at fontScale 3 and 320 pt the title is not clipped: no line limit, no hidden overflow on it or its ancestors', () => {
    withFont(3, 320);
    render(<P><ListRow title="A fairly long row title that must wrap" badge={{ count: 12, label: 'unread' }} onPress={() => {}} /></P>);
    const t = screen.getByText('A fairly long row title that must wrap') as unknown as TNode;
    expect(t.props.numberOfLines).toBeUndefined();
    for (let n: TNode | null = t; n && n.props; n = n.parent) expect(flat(n.props.style).overflow).not.toBe('hidden');
    expect(screen.getByText('12').props.maxFontSizeMultiplier).toBe(LABEL_SCALE_CAP);
  });
  it('Badge.md states Easy view is 17+ and standard is the caption size', () => {
    expect(doc('Badge')).toMatch(/17/);
    expect(doc('Badge')).toMatch(/caption/i);
  });
});

describe('CL-66 UX-R7 a static selected row keeps separate screen reader stops in order', () => {
  const stops = () => hostTexts().concat(screen.UNSAFE_root.findAll((n: { props: Record<string, unknown> }) => n.props.accessibilityRole === 'text' && n.props.accessible === true) as unknown as TNode[])
    .filter((n) => (n.props.accessible === true || n.props.accessible === undefined) && !hasAccessibleAncestor(n));
  it('the row itself is not one merged accessible node', () => {
    render(<P><ListRow title="Plan" subtitle="Sub" value="Free" badge={{ count: 2, label: 'new' }} selected testID="r" /></P>);
    expect(screen.getByTestId('r').props.accessible).not.toBe(true);
    expect(screen.getByTestId('r').props.accessibilityLabel).toBeUndefined();
  });
  it('title, subtitle, value, badge are stops in that order', () => {
    render(<P><ListRow title="Plan" subtitle="Sub" value="Free" badge={{ count: 2, label: 'new' }} selected /></P>);
    const names = stops().map((n) => (typeof n.props.accessibilityLabel === 'string' ? n.props.accessibilityLabel : String((n.props.children as unknown) ?? '')));
    expect(names).toEqual(['Plan', 'Sub', 'Free', '2, new']);
  });
  it('the selected state is on the title element', () => {
    render(<P><ListRow title="Plan" subtitle="Sub" selected /></P>);
    expect(screen.getByText('Plan').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  });
});

describe('CL-67 UX-R8 only a pressable ListRow forces the minimum height', () => {
  it('a static row has no minHeight', () => {
    render(<P><ListRow title="Plan" testID="r" /></P>);
    expect(flat(screen.getByTestId('r').props.style).minHeight).toBeUndefined();
  });
  it('a static row has no minHeight in Easy view either', () => {
    render(<P easyView><ListRow title="Plan" testID="r" /></P>);
    expect(flat(screen.getByTestId('r').props.style).minHeight).toBeUndefined();
  });
  it('a pressable row keeps 44 (48 in Easy view)', () => {
    const a = render(<P><ListRow title="Plan" onPress={() => {}} testID="r" /></P>);
    expect(flat(screen.getByTestId('r').props.style).minHeight).toBe(BASE_TARGET);
    a.unmount();
    render(<P easyView><ListRow title="Plan" onPress={() => {}} testID="r" /></P>);
    expect(flat(screen.getByTestId('r').props.style).minHeight).toBe(48);
  });
  it('ListRow.md says static rows do not force the height', () => {
    expect(doc('ListRow')).toMatch(/static[^.]*(minimum|min height|height)/i);
  });
});

describe('CL-68 UX-R9 folded ScreenHeader crossfades and never drops the title below 0.5', () => {
  it('right after folding, the title wrapper opacity is at least 0.5', () => {
    const r = render(<P><ScreenHeader title="Gallery" subtitle="Today" folded={false} /></P>);
    r.rerender(<P><ScreenHeader title="Gallery" subtitle="Today" folded /></P>);
    let n: TNode | null = screen.getByText('Gallery') as unknown as TNode;
    let op: unknown;
    for (; n && n.props; n = n.parent) { op = flat(n.props.style).opacity; if (op !== undefined) break; }
    expect(Number(op)).toBeGreaterThanOrEqual(0.5);
  });
  it('the subtitle is hidden when folded', () => {
    render(<P><ScreenHeader title="Gallery" subtitle="Today" folded /></P>);
    expect(screen.queryByText('Today')).toBeNull();
  });
  it('ScreenHeader.md says the subtitle hides when folded and the title crossfades', () => {
    expect(doc('ScreenHeader')).toMatch(/subtitle[^.]*(hides|hidden)[^.]*folded|folded[^.]*subtitle[^.]*(hides|hidden)/i);
    expect(doc('ScreenHeader')).toMatch(/crossfade/i);
  });
});

describe('CL-69 UX-R10 Row and Stack say what justify and align take; a long wrapped Row story', () => {
  it.each([['Row'], ['Stack']])('%s.md names flex values and that RTL flips only the direction', (n) => {
    expect(doc(n)).toMatch(/flex/i);
    expect(doc(n)).toMatch(/RTL|right-to-left/i);
    expect(doc(n)).toMatch(/only the direction/i);
  });
  it('Row.stories has a story with a long wrapped Row at 320 pt width', () => {
    const s = fs.readFileSync(path.join(root, 'src', 'native', 'stories', 'Row.stories.tsx'), 'utf8');
    expect(s).toMatch(/320/);
    expect(s).toMatch(/export const \w*(Long|Wrapped|Narrow)\w*/);
  });
});
