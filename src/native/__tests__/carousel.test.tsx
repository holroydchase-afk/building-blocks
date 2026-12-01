// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-25.1..CG-25.4 Carousel (SPEC-COMPONENT-GAPS batch P12). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Carousel({ items, renderItem(item, index), keyExtractor(item, index), label, index?, onIndexChange?, showArrows? = true,
//            previousLabel? = 'Previous', nextLabel? = 'Next', positionText?(n, total) = `${n} of ${total}`, testID? }).
//   Root `testID` is role "region" named by `label`. A core horizontal ScrollView `${testID}-scroll` with pagingEnabled draws
//   one slide per item, `${testID}-slide-${i}`, each as large as the scroll view's measured layout width (onLayout on the
//   scroll view). Slide: role "group", accessibilityLabel positionText(i + 1, N). Every slide except the current one has
//   accessibilityElementsHidden, importantForAccessibility "no-hide-descendants" and aria-hidden.
//   Controls: buttons `${testID}-prev` / `-next` labelled previousLabel / nextLabel (the words are drawn as well), only when
//   showArrows. At an end the button is `disabled` (accessibilityState.disabled, no opacity fade) and does nothing.
//   Counter text `${testID}-count` = positionText(current + 1, N), a polite live region. Dots `${testID}-dots` (decorative:
//   hidden from the accessibility tree), one `${testID}-dot-${i}` per item; the active dot is wider than the others.
//   Index: controlled when `index` is given (the display follows the prop; pressing only calls onIndexChange), else internal.
//   Clamped to 0..N-1. onIndexChange(next) fires once per change, from a button press or from a finished swipe
//   (onMomentumScrollEnd: round(offsetX / width), RTL: logical i sits at offset (N - 1 - i) * width, and the slides are laid out
//   reversed under `direction: ltr` so the first item is on the right). No timers: no auto-advance. Reduce motion: scrollTo without animation.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nManager, ScrollView, StyleSheet } from 'react-native';
import { Carousel, contrast, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const ITEMS = ['a', 'b', 'c', 'd', 'e'];
const W = 300;
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); (I18nManager as { isRTL: boolean }).isRTL = false; });

type Extra = Partial<React.ComponentProps<typeof Carousel<string>>>;
const ui = (extra: Extra = {}) => (
  <Carousel items={ITEMS} renderItem={(s) => <>{null}{s}</>} keyExtractor={(s) => s} label="Photos" testID="c" {...extra} />
);
const mount = (extra: Extra = {}, props: Record<string, unknown> = {}) => {
  const r = render(<P {...props}>{ui(extra)}</P>);
  act(() => { fireEvent(screen.getByTestId('c-scroll'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: W, height: 200 } } }); });
  return r;
};
const swipeTo = (x: number) => act(() => { fireEvent(screen.getByTestId('c-scroll'), 'momentumScrollEnd', { nativeEvent: { contentOffset: { x, y: 0 }, layoutMeasurement: { width: W, height: 200 }, contentSize: { width: W * 5, height: 200 } } }); });
const ALL = { includeHiddenElements: true } as const; // the slides and dots are hidden from the accessibility tree on purpose
const hiddenOf = (i: number) => screen.getByTestId(`c-slide-${i}`, ALL).props;
const slideIds = () => screen.getAllByTestId(/^c-slide-\d$/, ALL).map((n) => String(n.props.testID));
const isHidden = (i: number) => hiddenOf(i).accessibilityElementsHidden === true && hiddenOf(i).importantForAccessibility === 'no-hide-descendants' && hiddenOf(i)['aria-hidden'] === true;

describe('CG-25.1 region named by label; each slide announces n of N; off-screen slides are hidden', () => {
  it('is one region named by its label, with a horizontal paging ScrollView', () => {
    mount();
    expect(screen.getByTestId('c').props.role).toBe('region');
    expect(screen.getByLabelText('Photos')).toBe(screen.getByTestId('c'));
    const sv = screen.getByTestId('c-scroll');
    expect(sv.props.horizontal).toBe(true);
    expect(sv.props.pagingEnabled).toBe(true);
  });
  it('draws one slide per item through renderItem, keyed by keyExtractor', () => {
    const renderItem = jest.fn((s: string) => <>{s}</>);
    const keyExtractor = jest.fn((s: string) => `k-${s}`);
    mount({ renderItem, keyExtractor });
    expect(slideIds()).toHaveLength(5);
    expect(renderItem).toHaveBeenCalledWith('c', 2);
    expect(keyExtractor).toHaveBeenCalledWith('c', 2);
  });
  it('each slide is a group announcing "n of N"', () => {
    mount();
    ITEMS.forEach((_, i) => {
      expect(hiddenOf(i).role).toBe('group');
      expect(hiddenOf(i).accessibilityLabel).toBe(`${i + 1} of 5`);
    });
  });
  it('slides are as wide as the measured layout', () => {
    mount();
    expect(flat(hiddenOf(0).style).width).toBe(W);
  });
  it('only the current slide is exposed; the others are hidden from screen readers, and that follows the page', () => {
    mount();
    expect(isHidden(0)).toBe(false);
    [1, 2, 3, 4].forEach((i) => expect(isHidden(i)).toBe(true));
    fireEvent.press(screen.getByLabelText('Next'));
    expect(isHidden(0)).toBe(true);
    expect(isHidden(1)).toBe(false);
  });
  it('words are props: previousLabel, nextLabel and positionText', () => {
    mount({ previousLabel: 'Back', nextLabel: 'Forward', positionText: (n, t) => `Slide ${n}/${t}` });
    expect(screen.getByLabelText('Back')).toBeTruthy();
    expect(screen.getByLabelText('Forward')).toBeTruthy();
    expect(screen.getByTestId('c-count').props.children).toBe('Slide 1/5');
    expect(hiddenOf(0).accessibilityLabel).toBe('Slide 1/5');
  });
  it('an empty list draws the region with no slides, no controls enabled and does not crash', () => {
    mount({ items: [] });
    expect(screen.queryAllByTestId(/^c-slide-\d$/, ALL)).toHaveLength(0);
    expect(screen.getByTestId('c').props.role).toBe('region');
  });
});

describe('CG-25.2 Previous and Next change the page, are disabled at the ends; onIndexChange fires once per change', () => {
  it('shows "1 of 5" and Previous is disabled but readable at the start', () => {
    mount();
    expect(screen.getByText('1 of 5')).toBeTruthy();
    const prev = screen.getByLabelText('Previous');
    expect(prev.props.accessibilityState).toMatchObject({ disabled: true });
    expect(flat(prev.props.style).opacity ?? 1).toBe(1);
    expect(screen.getByLabelText('Next').props.accessibilityState).toMatchObject({ disabled: false });
  });
  it('Next and Previous move one page and fire onIndexChange once each', () => {
    const onIndexChange = jest.fn();
    mount({ onIndexChange });
    fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByText('2 of 5')).toBeTruthy();
    expect(onIndexChange).toHaveBeenCalledTimes(1);
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    fireEvent.press(screen.getByLabelText('Previous'));
    expect(screen.getByText('1 of 5')).toBeTruthy();
    expect(onIndexChange).toHaveBeenCalledTimes(2);
    expect(onIndexChange).toHaveBeenLastCalledWith(0);
  });
  it('Next is disabled at the last page and pressing it does nothing; Previous at the first likewise', () => {
    const onIndexChange = jest.fn();
    mount({ onIndexChange });
    fireEvent.press(screen.getByLabelText('Previous'));
    expect(onIndexChange).not.toHaveBeenCalled();
    for (let i = 0; i < 4; i += 1) fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByText('5 of 5')).toBeTruthy();
    expect(screen.getByLabelText('Next').props.accessibilityState).toMatchObject({ disabled: true });
    onIndexChange.mockClear();
    fireEvent.press(screen.getByLabelText('Next'));
    expect(onIndexChange).not.toHaveBeenCalled();
    expect(screen.getByText('5 of 5')).toBeTruthy();
  });
  it('a finished swipe changes the page and fires once; repeating the same offset does not fire again', () => {
    const onIndexChange = jest.fn();
    mount({ onIndexChange });
    swipeTo(2 * W);
    expect(screen.getByText('3 of 5')).toBeTruthy();
    expect(onIndexChange).toHaveBeenCalledTimes(1);
    expect(onIndexChange).toHaveBeenCalledWith(2);
    swipeTo(2 * W);
    swipeTo(2 * W + 4);
    expect(onIndexChange).toHaveBeenCalledTimes(1);
  });
  it('a button press followed by the scroll finishing at that page fires once in total', () => {
    const onIndexChange = jest.fn();
    mount({ onIndexChange });
    fireEvent.press(screen.getByLabelText('Next'));
    swipeTo(W);
    expect(onIndexChange).toHaveBeenCalledTimes(1);
  });
  it('a swipe past the end is clamped to the last page', () => {
    mount();
    swipeTo(99 * W);
    expect(screen.getByText('5 of 5')).toBeTruthy();
    swipeTo(-3 * W);
    expect(screen.getByText('1 of 5')).toBeTruthy();
  });
  it('a button scrolls the ScrollView to the page, without animation under reduce motion', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    mount();
    fireEvent.press(screen.getByLabelText('Next'));
    expect(scrollTo).toHaveBeenLastCalledWith({ x: W, y: 0, animated: true });
    screen.unmount();
    scrollTo.mockClear();
    mount({}, { reduceMotion: true });
    fireEvent.press(screen.getByLabelText('Next'));
    expect(scrollTo).toHaveBeenLastCalledWith({ x: W, y: 0, animated: false });
  });
  it('controlled: shows the index prop, and a press only reports the request', () => {
    const onIndexChange = jest.fn();
    const r = mount({ index: 1, onIndexChange });
    expect(screen.getByText('2 of 5')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Next'));
    expect(onIndexChange).toHaveBeenCalledTimes(1);
    expect(onIndexChange).toHaveBeenCalledWith(2);
    expect(screen.getByText('2 of 5')).toBeTruthy();
    r.rerender(<P>{ui({ index: 2, onIndexChange })}</P>);
    expect(screen.getByText('3 of 5')).toBeTruthy();
    expect(isHidden(2)).toBe(false);
    expect(onIndexChange).toHaveBeenCalledTimes(1);
  });
  it.each([[-3, '1 of 5'], [99, '5 of 5'], [Number.NaN, '1 of 5'], [2.6, '4 of 5']])('index %s is clamped to a whole page: %s', (index, words) => {
    mount({ index });
    expect(screen.getByText(words)).toBeTruthy();
  });
  it('showArrows={false} draws no buttons; the counter and dots stay', () => {
    mount({ showArrows: false });
    expect(screen.queryByLabelText('Previous')).toBeNull();
    expect(screen.queryByLabelText('Next')).toBeNull();
    expect(screen.getByText('1 of 5')).toBeTruthy();
    expect(screen.getByTestId('c-dots', ALL)).toBeTruthy();
  });
  it('a single item has both buttons disabled', () => {
    mount({ items: ['a'] });
    expect(screen.getByLabelText('Previous').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText('Next').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('1 of 1')).toBeTruthy();
  });
  it('the buttons draw their words, not only an icon', () => {
    mount();
    expect(screen.getAllByText('Previous').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Next').length).toBeGreaterThan(0);
  });
});

eachTheme('CG-25.2 targets at least minTarget, labelled, text scales', () => ui(), (tree, theme) => {
  expectTargets(tree, theme.minTarget);
  expectLabelled(tree);
  expectScalable(tree);
  expect(tree.getByLabelText('Previous')).toBeTruthy();
});

describe('CG-25.3 no auto-advance; dots are decorative, the counter is text; right-to-left reverses the order', () => {
  it('never advances by itself and starts no timer', () => {
    jest.useFakeTimers();
    const setIv = jest.spyOn(globalThis, 'setInterval');
    const onIndexChange = jest.fn();
    mount({ onIndexChange });
    act(() => { jest.advanceTimersByTime(120000); });
    expect(screen.getByText('1 of 5')).toBeTruthy();
    expect(onIndexChange).not.toHaveBeenCalled();
    expect(setIv).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/auto|play|pause/i)).toBeNull();
  });
  it('the dots are hidden from screen readers and are not controls; the counter is readable text and a polite live region', () => {
    mount();
    const dots = screen.getByTestId('c-dots', ALL).props;
    expect(dots.accessibilityElementsHidden).toBe(true);
    expect(dots.importantForAccessibility).toBe('no-hide-descendants');
    expect(dots['aria-hidden']).toBe(true);
    expect(screen.getAllByTestId(/^c-dot-\d$/, ALL)).toHaveLength(5);
    expect(screen.getByTestId('c-dot-0', ALL).props.onPress).toBeUndefined();
    const count = screen.getByTestId('c-count').props;
    expect(count.accessibilityElementsHidden).not.toBe(true);
    expect(count.accessibilityLiveRegion).toBe('polite');
  });
  it('the active dot is told apart by size, not colour alone', () => {
    mount();
    fireEvent.press(screen.getByLabelText('Next'));
    const w = (i: number) => Number(flat(screen.getByTestId(`c-dot-${i}`, ALL).props.style).width);
    expect(w(1)).toBeGreaterThan(w(0));
    expect(w(1)).toBeGreaterThan(w(2));
    expect(w(0)).toBe(w(2));
  });
  it('right-to-left lays the slides out reversed under a left-to-right scroller, so the first item is on the right', () => {
    (I18nManager as { isRTL: boolean }).isRTL = true;
    mount();
    expect(flat(screen.getByTestId('c-scroll').props.contentContainerStyle).direction).toBe('ltr');
    const order = slideIds();
    expect(order).toEqual(['c-slide-4', 'c-slide-3', 'c-slide-2', 'c-slide-1', 'c-slide-0']);
    expect(hiddenOf(0).accessibilityLabel).toBe('1 of 5');
  });
  it('right-to-left maps pages to offsets from the other end, for swipes and for buttons', () => {
    (I18nManager as { isRTL: boolean }).isRTL = true;
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    const onIndexChange = jest.fn();
    mount({ onIndexChange });
    fireEvent.press(screen.getByLabelText('Next'));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ x: 3 * W }));
    swipeTo(0);
    expect(screen.getByText('5 of 5')).toBeTruthy();
    expect(onIndexChange).toHaveBeenLastCalledWith(4);
  });
  it('left-to-right keeps the order and the offsets', () => {
    mount();
    const order = slideIds();
    expect(order[0]).toBe('c-slide-0');
    expect(flat(screen.getByTestId('c-scroll').props.contentContainerStyle).direction).not.toBe('rtl');
  });
});

eachTheme('CG-25.4 dots against their background 3:1 in every theme and mode', () => ui(), (tree, theme) => {
  const bg = [theme.c.bg, theme.c.surface];
  for (const i of [0, 1]) {
    const color = flat(tree.getByTestId(`c-dot-${i}`, ALL).props.style).backgroundColor as string;
    for (const b of bg) expect(contrast(color, b)).toBeGreaterThanOrEqual(3);
  }
  expect(flat(tree.getByTestId('c-dot-0', ALL).props.style).backgroundColor).toBe(theme.c.accent);
  expect(flat(tree.getByTestId('c-dot-1', ALL).props.style).backgroundColor).not.toBe(theme.c.accent);
});

describe('UX-R1 on the web, right-to-left uses the dir attribute, not an invalid direction style', () => {
  it('web: dir="ltr" on the scroller and no direction style; phone: direction style and no dir', () => {
    (I18nManager as { isRTL: boolean }).isRTL = true;
    mount({}, { os: 'web' });
    const sv = screen.getByTestId('c-scroll').props;
    expect(sv.dir).toBe('ltr');
    expect(flat(sv.style).direction).toBeUndefined();
    expect(flat(sv.contentContainerStyle).direction).toBeUndefined();
    screen.unmount();
    mount();
    const ph = screen.getByTestId('c-scroll').props;
    expect(ph.dir).toBeUndefined();
    expect(flat(ph.contentContainerStyle).direction).toBe('ltr');
  });
});
