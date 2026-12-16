// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Coverage batch 1 (HANDOFF "Coverage lane, item 2"): tests for the paths of FAB, Link, AppTabBar, Popover, AddCard, Screen,
// and the shared AnchoredLayer and GlyphIcon parts that no other test ran. Written by qa-tdd, 2026-12-15, against built code
// (coverage, not a new feature), so these were green on their first run. Each test checks what a person sees or hears.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React, { type ReactNode } from 'react';
import { Animated, Dimensions, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AddCard, AppTabBar, FAB, FOCUS, IconProvider, Link, Menu, paletteExtrasFor, paletteFor, Popover, Screen, SPACE, TabBarSpaceContext,
  ThemeProvider, useTabBarSpace, type IconOpts, type Icon,
} from '..';
import * as anchor from '../components/_internal/anchor';
import { buildTheme, ThemeContext, type Theme } from '../theme';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const noop = () => {};
const star: Icon = { sf: 'star', md: 'star' };
const webExtras = paletteExtrasFor('web', false, 'paper', false);
const webInk = paletteFor('web', false, 'paper', false);
type Node = ReturnType<typeof screen.getByTestId>;
interface Walk { type: unknown; props: Record<string, unknown>; parent: Walk | null }
/** A node and every node above it, nearest first. */
const lineage = (start: unknown): Walk[] => { const out: Walk[] = []; for (let n = start as Walk | null; n; n = n.parent) out.push(n); return out; };

/** Focus, then blur, a web control and return its flattened style at rest, focused and blurred. */
function ringSteps(get: () => Node) {
  const rest = flat(get().props.style);
  fireEvent(get(), 'focus');
  const focused = flat(get().props.style);
  fireEvent(get(), 'blur');
  const blurred = flat(get().props.style);
  return { rest, focused, blurred };
}

describe('COV focus rings fire on focus and clear on blur (FAB, Link, AppTabBar tab, Popover trigger)', () => {
  it('COV-1 FAB on the web: transparent 2 wide edge at rest, the on-accent focus ring when focused, transparent again after blur', () => {
    render(<P os="web" theme="paper"><FAB label="New item" icon={star} onPress={noop} testID="fab" /></P>);
    const { rest, focused, blurred } = ringSteps(() => screen.getByTestId('fab'));
    expect(rest.borderWidth).toBe(FOCUS.width);
    expect(rest.borderColor).toBe('transparent');
    expect(focused.borderWidth).toBe(FOCUS.width);
    expect(focused.borderColor).toBe(webExtras.focusRingOnAccent);
    expect(blurred.borderWidth).toBe(FOCUS.width);
    expect(blurred.borderColor).toBe('transparent');
  });
  it('COV-2 FAB on ios draws no ring edge: focusing and blurring leave its look unchanged', () => {
    render(<P os="ios" theme="paper"><FAB label="New item" icon={star} onPress={noop} testID="fab" /></P>);
    const { rest, focused, blurred } = ringSteps(() => screen.getByTestId('fab'));
    expect(rest.borderColor).toBeUndefined();
    expect(focused).toEqual(rest);
    expect(blurred).toEqual(rest);
  });
  it('COV-3 Link on the web: focus ring colour when focused, transparent after blur, the same 2 wide edge throughout', () => {
    render(<P os="web" theme="paper"><Link onPress={noop} testID="lnk">Read the terms</Link></P>);
    const { rest, focused, blurred } = ringSteps(() => screen.getByTestId('lnk'));
    expect(rest.borderColor).toBe('transparent');
    expect(focused.borderColor).toBe(webExtras.focusRing);
    expect(blurred.borderColor).toBe('transparent');
    expect([rest.borderWidth, focused.borderWidth, blurred.borderWidth]).toEqual([FOCUS.width, FOCUS.width, FOCUS.width]);
  });
  it('COV-4 AppTabBar tab on the web: the focused tab gets the ring, the other tab does not, and blur clears it', () => {
    const tabs = [{ key: 'home', label: 'Home', icon: star }, { key: 'inbox', label: 'Inbox', icon: star }];
    render(<P os="web" theme="paper"><AppTabBar tabs={tabs} value="home" onChange={noop} /></P>);
    const { rest, focused, blurred } = ringSteps(() => screen.getByTestId('tabs-inbox'));
    expect(rest.borderColor).toBe('transparent');
    fireEvent(screen.getByTestId('tabs-inbox'), 'focus');
    expect(flat(screen.getByTestId('tabs-home').props.style).borderColor).toBe('transparent');
    expect(focused.borderColor).toBe(webExtras.focusRing);
    expect(focused.borderWidth).toBe(FOCUS.width);
    expect(blurred.borderColor).toBe('transparent');
  });
  it('COV-5 Popover trigger on the web: focus ring colour when focused, transparent after blur', () => {
    render(<P os="web" theme="paper"><Popover trigger={{ label: 'Details' }} testID="pop"><Text>Inside</Text></Popover></P>);
    const { rest, focused, blurred } = ringSteps(() => screen.getByTestId('pop'));
    expect(rest.borderColor).toBe('transparent');
    expect(focused.borderColor).toBe(webExtras.focusRing);
    expect(focused.borderWidth).toBe(FOCUS.width);
    expect(blurred.borderColor).toBe('transparent');
  });
  it('COV-6 focus and blur change nothing on ios for Link, an AppTabBar tab and the Popover trigger', () => {
    render(
      <P os="ios" theme="paper">
        <Link onPress={noop} testID="lnk">Read the terms</Link>
        <AppTabBar tabs={[{ key: 'home', label: 'Home', icon: star }]} value="home" onChange={noop} />
        <Popover trigger={{ label: 'Details' }} testID="pop"><Text>Inside</Text></Popover>
      </P>,
    );
    for (const id of ['lnk', 'tabs-home', 'pop']) {
      const { rest, focused, blurred } = ringSteps(() => screen.getByTestId(id));
      expect(focused).toEqual(rest);
      expect(blurred).toEqual(rest);
    }
  });
});

describe('COV Link with a text style that sets no line height', () => {
  /** A theme whose text styles carry no lineHeight (a product's own type set might leave it out). */
  const noLeading = (base: Theme): Theme => ({ ...base, text: (n, e) => { const s = { ...base.text(n, e) }; delete s.lineHeight; return s; } });
  const withTheme = (t: Theme, ui: ReactNode) => render(<ThemeContext.Provider value={t}>{ui}</ThemeContext.Provider>);
  it('COV-7 an inline link still reaches the full target through hitSlop (half the target above and below), with no line height to lean on', () => {
    const t = noLeading(buildTheme({ os: 'web' }));
    withTheme(t, <Link inline onPress={noop} testID="lnk">Terms</Link>);
    const n = screen.getByTestId('lnk');
    expect(flat(n.props.style).minHeight).toBe(0);
    const half = Math.ceil(t.minTarget / 2);
    expect(n.props.hitSlop).toEqual({ top: half, bottom: half, left: half, right: half });
    expect(n.props.hitSlop.top + n.props.hitSlop.bottom).toBeGreaterThanOrEqual(t.minTarget);
  });
  it('COV-8 a block link keeps the full minimum target height and draws its words without a line height', () => {
    const t = noLeading(buildTheme({ os: 'ios' }));
    withTheme(t, <Link onPress={noop} testID="lnk">Terms</Link>);
    const n = screen.getByTestId('lnk');
    expect(flat(n.props.style).minHeight).toBe(t.minTarget);
    expect(n.props.hitSlop).toBeUndefined();
    expect(flat(screen.getByText('Terms').props.style).lineHeight).toBeUndefined();
    expect(flat(screen.getByText('Terms').props.style).textDecorationLine).toBe('underline');
  });
});

describe('COV AppTabBar with a text size that is not a finite number', () => {
  const Probe = () => { const s = useTabBarSpace(); return <Text testID="space">{String(s)}</Text>; };
  const barAt = (fontScale: number) => {
    const r = render(<P os="ios" theme="paper" fontScale={fontScale}><AppTabBar tabs={[{ key: 'a', label: 'Alpha', icon: star }]} value="a" onChange={noop}><Probe /></AppTabBar></P>);
    const out = { height: flat(screen.getByTestId('tabs').props.style).height, space: Number(screen.getByTestId('space').props.children) };
    r.unmount();
    return out;
  };
  it.each([['NaN', NaN], ['Infinity', Infinity], ['-Infinity', -Infinity]])('COV-9 fontScale %s draws the bar at its normal height and leaves the screens the same room as fontScale 1', (_n, fs) => {
    const normal = barAt(1);
    const odd = barAt(fs);
    expect(normal.height).toBe(64);
    expect(odd.height).toBe(64);
    expect(odd.space).toBe(normal.space);
    expect(odd.space).toBe(64 + SPACE.lg * 2);
  });
});

describe('COV Popover trigger name and icon', () => {
  afterEach(() => jest.restoreAllMocks());
  it('COV-10 a trigger drawn by a function with no label or title is named "Popover", and so is the phone sheet it opens', () => {
    render(<Popover trigger={(o) => <Text>{o ? 'Hide' : 'Show'}</Text>} testID="pop"><Text>Inside</Text></Popover>);
    expect(screen.getByTestId('pop').props.accessibilityLabel).toBe('Popover');
    expect(screen.getByLabelText('Popover')).toBeTruthy();
    fireEvent.press(screen.getByTestId('pop'));
    expect(screen.getByText('Hide')).toBeTruthy();
    expect(screen.getByTestId('pop-sheet').props.accessibilityLabel).toBe('Popover');
  });
  it('COV-11 on the web the anchored panel of an unlabelled function trigger is a dialog named "Popover"', () => {
    render(<P os="web" theme="paper"><Popover trigger={() => <Text>More</Text>} testID="pop"><Text>Inside</Text></Popover></P>);
    fireEvent.press(screen.getByTestId('pop'));
    expect(screen.getByTestId('pop-list').props.role).toBe('dialog');
    expect(screen.getByTestId('pop-list').props.accessibilityLabel).toBe('Popover');
  });
  it('COV-12 an object trigger with an icon draws the icon in the accent colour; disabled draws it muted and pressing opens nothing', () => {
    const seen: { icon: Icon; opts: IconOpts }[] = [];
    const draw = (icon: Icon, opts: IconOpts) => { seen.push({ icon, opts }); return <Text testID="glyph">*</Text>; };
    const { rerender } = render(<P os="ios" theme="paper"><IconProvider render={draw}><Popover trigger={{ label: 'Details', icon: star }} testID="pop"><Text>Inside</Text></Popover></IconProvider></P>);
    const ink = buildTheme({ os: 'ios', theme: 'paper' }).c;
    expect(seen.at(-1)).toEqual({ icon: star, opts: { color: ink.accent, size: 22 } });
    expect(screen.getByText('Details')).toBeTruthy();
    rerender(<P os="ios" theme="paper"><IconProvider render={draw}><Popover disabled trigger={{ label: 'Details', icon: star }} testID="pop"><Text>Inside</Text></Popover></IconProvider></P>);
    expect(seen.at(-1)?.opts.color).toBe(ink.muted);
    expect(screen.getByTestId('pop').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    fireEvent.press(screen.getByTestId('pop'));
    expect(screen.queryByText('Inside')).toBeNull();
  });
  it('COV-13 with the default renderer on the web the icon is a hidden text glyph: accent when enabled, muted when disabled', () => {
    const glyphColour = (disabled: boolean) => {
      const r = render(<P os="web" theme="paper"><Popover disabled={disabled} trigger={{ label: 'Details', icon: star }} testID="pop" /></P>);
      const glyph = screen.getByText('S', { includeHiddenElements: true });
      const colour = flat(glyph.props.style).color;
      const hidden = lineage(glyph).some((n) => n.props['aria-hidden'] === true);
      r.unmount();
      return { colour, hidden };
    };
    expect(glyphColour(false)).toEqual({ colour: webInk.accent, hidden: true });
    expect(glyphColour(true)).toEqual({ colour: webInk.muted, hidden: true });
  });
});

describe('COV GlyphIcon with an IconProvider renderer', () => {
  it('COV-14 Menu rows with icons are drawn by the provider renderer (its output shown, no default glyph), with the row ink and danger colour', () => {
    const calls: { icon: Icon; opts: IconOpts }[] = [];
    const draw = (icon: Icon, opts: IconOpts) => { calls.push({ icon, opts }); return <Text testID={`mine-${icon.md}`}>{`[${icon.md}]`}</Text>; };
    const edit: Icon = { sf: 'pencil', md: 'edit' };
    const bin: Icon = { sf: 'trash', md: 'delete' };
    render(
      <P os="web" theme="paper">
        <IconProvider render={draw}>
          <Menu trigger={{ label: 'Actions' }} testID="menu" items={[{ label: 'Rename', icon: edit, onPress: noop }, { label: 'Remove', icon: bin, onPress: noop, tone: 'danger' }]} />
        </IconProvider>
      </P>,
    );
    fireEvent.press(screen.getByTestId('menu'));
    expect(screen.getByTestId('mine-edit')).toBeTruthy();
    expect(screen.getByTestId('mine-delete')).toBeTruthy();
    expect(screen.queryByText('E')).toBeNull();
    expect(screen.queryByText('D')).toBeNull();
    const c = buildTheme({ os: 'web', theme: 'paper' }).c;
    expect(calls.find((x) => x.icon === edit)?.opts.color).toBe(c.ink);
    expect(calls.find((x) => x.icon === bin)?.opts.color).toBe(c.dangerText);
    expect(screen.getByText('Rename')).toBeTruthy();
  });
});

describe('COV AnchoredLayer moves when the panel reports its real height', () => {
  afterEach(() => jest.restoreAllMocks());
  it('COV-15 a panel that turns out too tall for below flips above the trigger (top and maxHeight follow), and back below when it shrinks', () => {
    const real = Dimensions.get('window');
    act(() => { Dimensions.set({ window: { ...real, width: 1024, height: 1000 } }); });
    try {
      const trigger = { x: 40, y: 600, width: 120, height: 44 };
      jest.spyOn(anchor, 'measureAnchor').mockImplementation((_n, done) => done(trigger));
      render(<P os="web" theme="paper"><Popover trigger={{ label: 'Details' }} testID="pop"><Text>Inside</Text></Popover></P>);
      fireEvent.press(screen.getByTestId('pop'));
      const panel = () => flat(screen.getByTestId('pop-list').props.style);
      // Before layout: the 320 guess fits below (344 of room), so the panel sits just under the trigger.
      expect(panel().top).toBe(trigger.y + trigger.height + SPACE.xs);
      expect(panel().maxHeight).toBe(1000 - (trigger.y + trigger.height) - SPACE.xs - SPACE.sm);
      const layout = (height: number) => fireEvent(screen.getByTestId('pop-list'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 220, height } } });
      layout(500);
      expect(Number(panel().top)).toBeLessThan(trigger.y);
      expect(panel().top).toBe(trigger.y - SPACE.xs - 500);
      expect(panel().maxHeight).toBe(trigger.y - SPACE.xs - SPACE.sm);
      layout(120);
      expect(panel().top).toBe(trigger.y + trigger.height + SPACE.xs);
    } finally { act(() => { Dimensions.set({ window: real }); }); }
  });
});

describe('COV AddCard press animation and Reduce Motion', () => {
  afterEach(() => jest.restoreAllMocks());
  const pressCycle = (reduceMotion: boolean) => {
    const timing = jest.spyOn(Animated, 'timing').mockImplementation(() => ({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() }) as never);
    render(<P os="ios" theme="paper" reduceMotion={reduceMotion}><AddCard label="Add a note" title="Add" icon={star} onPress={noop} /></P>);
    fireEvent(screen.getByLabelText('Add a note'), 'pressIn');
    fireEvent(screen.getByLabelText('Add a note'), 'pressOut');
    return timing;
  };
  it('COV-16 with Reduce Motion off a press shrinks the card to 0.98 over 120 ms and lets go back to 1, on the native driver', () => {
    const timing = pressCycle(false);
    expect(timing).toHaveBeenCalledTimes(2);
    expect(timing.mock.calls.map((c) => c[1])).toEqual([
      expect.objectContaining({ toValue: 0.98, duration: 120, useNativeDriver: true }),
      expect.objectContaining({ toValue: 1, duration: 120, useNativeDriver: true }),
    ]);
  });
  it('COV-17 with Reduce Motion on a press starts no animation and the card stays at full size', () => {
    const timing = pressCycle(true);
    expect(timing).not.toHaveBeenCalled();
    const card = screen.UNSAFE_root.findAll((n) => typeof n.type !== 'string' && flat(n.props.style).transform !== undefined)[0];
    const scale = (flat(card?.props.style).transform as { scale: Animated.Value }[])[0]?.scale;
    expect((scale as unknown as { __getValue: () => number }).__getValue()).toBe(1);
  });
  it('COV-18 on the web the press animation runs without the native driver', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const timing = pressCycle(false);
    expect(timing.mock.calls.map((c) => (c[1] as { useNativeDriver: boolean }).useNativeDriver)).toEqual([false, false]);
  });
});

describe('COV Screen footer, scroll and tab bar room', () => {
  const SPACE_UNDER = 96;
  /** The host View that holds the footer: walk up from the footer's own words to the View with the top rule. */
  const footerBox = () => {
    const n = lineage(screen.getByTestId('foot')).find((x) => x.type === 'View' && flat(x.props.style).borderTopColor !== undefined);
    return n ? flat(n.props.style) : null;
  };
  const scrollPad = () => flat(screen.UNSAFE_getByType(ScrollView).props.contentContainerStyle).paddingBottom;
  /** The host View that wraps the body when scroll is false. */
  const bodyBox = () => {
    const n = lineage(screen.getByTestId('inner')).slice(1).find((x) => x.type === 'View');
    return n ? flat(n.props.style) : null;
  };
  /** The screen's own bottom padding, the same with or without a footer when there is no tab bar. */
  const BASE = SPACE.xxl;
  const draw = (ui: ReactNode, under?: number) => render(
    <P os="ios" theme="paper">{under === undefined ? ui : <TabBarSpaceContext.Provider value={under}>{ui}</TabBarSpaceContext.Provider>}</P>);
  const foot = <Text testID="foot">Save</Text>;

  it('COV-19 a footer with no tab bar space sits on the page with only its own bottom padding, and the scroll area keeps its usual padding', () => {
    draw(<Screen footer={foot}><Text>Body</Text></Screen>);
    expect(footerBox()?.paddingBottom).toBe(SPACE.md);
    expect(footerBox()?.backgroundColor).toBe(buildTheme({ os: 'ios', theme: 'paper' }).c.bg);
    expect(scrollPad()).toBe(BASE);
  });
  it('COV-20 a footer above a floating tab bar adds the tab bar space to its bottom padding, and the scroll area adds none (the footer holds it)', () => {
    draw(<Screen footer={foot}><Text>Body</Text></Screen>, SPACE_UNDER);
    expect(footerBox()?.paddingBottom).toBe(SPACE.md + SPACE_UNDER);
    expect(scrollPad()).toBe(BASE);
  });
  it('COV-21 no footer above a floating tab bar: the scrolling words get room under them (SPACE.xxl plus the tab bar space)', () => {
    draw(<Screen><Text>Body</Text></Screen>, SPACE_UNDER);
    expect(scrollPad()).toBe(SPACE.xxl + SPACE_UNDER);
    expect(screen.queryByTestId('foot')).toBeNull();
  });
  it('COV-22 scroll false with tab bar space and no footer: a plain View (no ScrollView) with the same room at its bottom', () => {
    draw(<Screen scroll={false}><View testID="inner" /></Screen>, SPACE_UNDER);
    expect(screen.UNSAFE_queryAllByType(ScrollView)).toHaveLength(0);
    expect(bodyBox()?.paddingBottom).toBe(SPACE.xxl + SPACE_UNDER);
    expect(bodyBox()?.flex).toBe(1);
  });
  it('COV-23 scroll false with a footer and tab bar space: the body adds no tab bar room, the footer carries the tab bar space', () => {
    draw(<Screen scroll={false} footer={foot}><View testID="inner" /></Screen>, SPACE_UNDER);
    expect(screen.UNSAFE_queryAllByType(ScrollView)).toHaveLength(0);
    expect(bodyBox()?.paddingBottom).toBe(BASE);
    expect(footerBox()?.paddingBottom).toBe(SPACE.md + SPACE_UNDER);
  });
  it('COV-24 no footer and no tab bar: the scroll area keeps only its usual padding and no footer is drawn', () => {
    draw(<Screen><Text>Body</Text></Screen>);
    expect(scrollPad()).toBe(BASE);
    expect(screen.queryByTestId('foot')).toBeNull();
  });
});
