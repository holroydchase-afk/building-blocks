// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-18.1..CG-18.5 Image viewer (SPEC-COMPONENT-GAPS batch P7). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// ImageViewer({ visible, items: { id, source, label }[], index, onIndexChange(i), onClose, closeLabel? = 'Close', previousLabel? = 'Previous',
//   nextLabel? = 'Next', zoomInLabel? = 'Zoom in', zoomOutLabel? = 'Zoom out', counterText? = (n, total) => `${n} of ${total}`, testID? = 'viewer' })
//   Built on react-native's own Modal for now (switch to our Modal after PR #60 merges): transparent, visible = visible, onRequestClose = onClose
//   (Android back), animationType 'none' with theme.reduceMotion else 'fade'. Nothing rendered when not visible or items is empty.
//   Root (testID) role "dialog", accessibilityViewIsModal, aria-modal, accessibilityLabel = the current item's label. Colours come from the
//   DARK palette of the active theme (paletteFor(os, true, theme, highContrast)) in light and dark alike: backdrop = its bg, words and
//   button text = its ink, so controls are on a dark scrim at 4.5:1 whatever the app's mode.
//   Image `${testID}-image`: accessibilityRole "image", accessibilityLabel = current label, source = current source. Stage `${testID}-stage`
//   holds it with transform [{ scale }]: 1, or ZOOM_SCALE (> 1) when zoomed. Gesture surface `${testID}-pan` (PanResponder handlers).
//   Buttons (Pressable, role button, label = word = prop): Close; Previous and Next (disabled, state { disabled: true } but still drawn at full
//   strength, at the ends: no call); Zoom in and Zoom out (use pinchZoom: in -> pinchZoom(>= 1.25, zoomed) true, out -> pinchZoom(<= 0.8) false;
//   the one that changes nothing is disabled the same way). Counter text `${testID}-counter` = counterText(index + 1, items.length).
//   Changing index (props) resets zoom. Gestures on `${testID}-pan`, via responder events: horizontal drag of 50 or more while not zoomed ->
//   onIndexChange(index +/- 1) (never past the ends); drag down for sheetShouldClose(dy, vy) while not zoomed -> onClose; two touches: the distance
//   at the last move over the distance at the first two-touch event is the ratio, applied on release as zoomed = pinchZoom(ratio, zoomed);
//   two taps (no movement) within 300 ms (touchHistory.mostRecentTimeStamp, not Date) toggle zoom. On iPhone only (VoiceOver ignores live regions) an index change announces `${label}, ${counter}`.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Modal, Platform, StyleSheet } from 'react-native';
import { contrast, ImageViewer, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const ITEMS = [
  { id: 'a', source: { uri: 'sample://a' }, label: 'Red barn' },
  { id: 'b', source: { uri: 'sample://b' }, label: 'Blue lake' },
  { id: 'c', source: { uri: 'sample://c' }, label: 'Green hill' },
];
const view = (props: Record<string, unknown> = {}, theme: Record<string, unknown> = {}) => render(
  <P {...theme}><ImageViewer visible items={ITEMS} index={1} onIndexChange={() => {}} onClose={() => {}} {...props} /></P>,
);
const scale = () => ((flat(screen.getByTestId('viewer-stage').props.style).transform as { scale: number }[] | undefined) ?? []).find((t) => 'scale' in t)?.scale ?? 1;

eachTheme('CG-18.1/18.5 viewer in every theme: dialog, labelled controls at minTarget, ink on the dark scrim 4.5:1, scalable words', () => <ImageViewer visible items={ITEMS} index={1} onIndexChange={() => {}} onClose={() => {}} />, (tree, theme) => {
  const root = tree.getByTestId('viewer');
  expect(root.props.role).toBe('dialog');
  expect(root.props.accessibilityViewIsModal).toBe(true);
  expect(root.props['aria-modal']).toBe(true);
  expect(root.props.accessibilityLabel).toBe('Blue lake');
  for (const w of ['Close', 'Previous', 'Next', 'Zoom in', 'Zoom out']) expect(tree.getByRole('button', { name: w })).toBeTruthy();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
  const back = flat(root.props.style).backgroundColor as string;
  expect(contrast(back, '#FFFFFF')).toBeGreaterThanOrEqual(4.5); // dark
  for (const t of ['Close', 'Previous', 'Next', 'Zoom in', 'Zoom out', '2 of 3']) {
    const color = flat(tree.getByText(t).props.style).color as string;
    expect(contrast(color, back)).toBeGreaterThanOrEqual(4.5);
  }
});

describe('CG-18.1 Modal semantics and a labelled Close', () => {
  it('uses the core Modal: visible, transparent, Android back closes', () => {
    const onClose = jest.fn();
    view({ onClose });
    const m = screen.UNSAFE_getByType(Modal);
    expect(m.props.visible).toBe(true);
    expect(m.props.transparent).toBe(true);
    m.props.onRequestClose();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('draws nothing when not visible', () => {
    view({ visible: false });
    expect(screen.queryByTestId('viewer')).toBeNull();
    expect(screen.queryByText('Close')).toBeNull();
  });
  it('draws nothing (and does not throw) with no items', () => {
    view({ items: [], index: 0 });
    expect(screen.queryByTestId('viewer')).toBeNull();
  });
  it('Close is a visible labelled button that calls onClose once, and honours closeLabel', () => {
    const onClose = jest.fn();
    view({ onClose, closeLabel: 'Done' });
    expect(screen.queryByText('Close')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('animates as a fade, also with Reduce Motion (opacity only; SPEC-SYSTEM-ACCESSIBILITY-2 AX-3)', () => {
    const a = view(); expect(screen.UNSAFE_getByType(Modal).props.animationType).toBe('fade'); a.unmount();
    view({}, { reduceMotion: true });
    expect(screen.UNSAFE_getByType(Modal).props.animationType).toBe('fade');
  });
});

describe('CG-18.2 Previous and Next change index; disabled and readable at the ends; counter matches', () => {
  it('shows "2 of 3" and a custom counter', () => {
    const a = view(); expect(screen.getByTestId('viewer-counter').props.children).toBe('2 of 3'); a.unmount();
    view({ counterText: (n: number, t: number) => `${n}/${t}` });
    expect(screen.getByText('2/3')).toBeTruthy();
  });
  it('Next and Previous call onIndexChange with the neighbour', () => {
    const onIndexChange = jest.fn();
    view({ onIndexChange });
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    fireEvent.press(screen.getByRole('button', { name: 'Previous' }));
    expect(onIndexChange.mock.calls).toEqual([[2], [0]]);
  });
  it('at the first item Previous is disabled, still readable, and does nothing', () => {
    const onIndexChange = jest.fn();
    view({ index: 0, onIndexChange });
    const prev = screen.getByRole('button', { name: 'Previous' });
    expect(prev.props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(prev);
    expect(onIndexChange).not.toHaveBeenCalled();
    expect(flat(screen.getByText('Previous').props.style).opacity ?? 1).toBe(1);
    expect(screen.getByTestId('viewer-counter').props.children).toBe('1 of 3');
  });
  it('at the last item Next is disabled and does nothing', () => {
    const onIndexChange = jest.fn();
    view({ index: 2, onIndexChange });
    const next = screen.getByRole('button', { name: 'Next' });
    expect(next.props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(next);
    expect(onIndexChange).not.toHaveBeenCalled();
  });
  it('a single image disables both', () => {
    view({ items: [ITEMS[0]], index: 0 });
    expect(screen.getByRole('button', { name: 'Previous' }).props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Next' }).props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('viewer-counter').props.children).toBe('1 of 1');
  });
  it.each([[-3], [99], [Number.NaN]])('an out-of-range index %s is clamped to a real item', (index) => {
    view({ index });
    expect(screen.getByTestId('viewer-image').props.accessibilityLabel).toMatch(/Red barn|Green hill/);
  });
  it('word props replace Previous, Next and the zoom words', () => {
    view({ previousLabel: 'Back', nextLabel: 'Forward', zoomInLabel: 'Bigger', zoomOutLabel: 'Smaller' });
    for (const w of ['Back', 'Forward', 'Bigger', 'Smaller']) expect(screen.getByRole('button', { name: w })).toBeTruthy();
  });
});

describe('CG-18.3 Zoom in and Zoom out use the pinchZoom clamps', () => {
  it('starts at 1, Zoom in zooms, Zoom out returns to 1', () => {
    view();
    expect(scale()).toBe(1);
    fireEvent.press(screen.getByRole('button', { name: 'Zoom in' }));
    expect(scale()).toBeGreaterThan(1);
    fireEvent.press(screen.getByRole('button', { name: 'Zoom out' }));
    expect(scale()).toBe(1);
  });
  it('the button that would change nothing is disabled but readable', () => {
    view();
    expect(screen.getByRole('button', { name: 'Zoom out' }).props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Zoom in' }).props.accessibilityState?.disabled).toBeFalsy();
    fireEvent.press(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByRole('button', { name: 'Zoom in' }).props.accessibilityState?.disabled).toBe(true);
    expect(flat(screen.getByText('Zoom in').props.style).opacity ?? 1).toBe(1);
  });
  it('changing the item resets the zoom', () => {
    const { rerender } = view();
    fireEvent.press(screen.getByRole('button', { name: 'Zoom in' }));
    rerender(<P><ImageViewer visible items={ITEMS} index={2} onIndexChange={() => {}} onClose={() => {}} /></P>);
    expect(scale()).toBe(1);
  });
});

describe('CG-18.4 every item announces its label', () => {
  it('the image is an image named by the current label and shows the current source', () => {
    view();
    const img = screen.getByTestId('viewer-image');
    expect(img.props.accessibilityRole).toBe('image');
    expect(img.props.accessibilityLabel).toBe('Blue lake');
    expect(img.props.source).toEqual({ uri: 'sample://b' });
  });
  it('follows the index prop', () => {
    const { rerender } = view();
    rerender(<P><ImageViewer visible items={ITEMS} index={2} onIndexChange={() => {}} onClose={() => {}} /></P>);
    expect(screen.getByTestId('viewer-image').props.accessibilityLabel).toBe('Green hill');
    expect(screen.getByTestId('viewer').props.accessibilityLabel).toBe('Green hill');
  });
  it('a missing label fails the types', () => {
    // @ts-expect-error label is required on every item
    const bad = <ImageViewer visible items={[{ id: 'x', source: { uri: 'sample://x' } }]} index={0} onIndexChange={() => {}} onClose={() => {}} />;
    expect(bad).toBeTruthy();
  });
  it('on iPhone an index change announces the label and counter; first show does not', () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}).mockClear();
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { rerender } = view();
    expect(say).not.toHaveBeenCalled();
    rerender(<P><ImageViewer visible items={ITEMS} index={2} onIndexChange={() => {}} onClose={() => {}} /></P>);
    expect(say).toHaveBeenCalledWith('Green hill, 3 of 3');
    say.mockRestore();
  });
});

// Gestures on the pan surface, through the responder events (as the sheet tests do).
const touch = (x: number, y: number, active: boolean, t = 1) => ({
  touchHistory: {
    indexOfSingleActiveTouch: 0, numberActiveTouches: active ? 1 : 0, mostRecentTimeStamp: t,
    touchBank: [{ touchActive: active, startPageX: 0, startPageY: 0, startTimeStamp: 0, currentPageX: x, currentPageY: y, currentTimeStamp: t, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }],
  },
  nativeEvent: { touches: [] as { pageX: number; pageY: number }[] },
});
const two = (gap: number, active = true) => {
  const a = { touchActive: active, startPageX: 100, startPageY: 100, startTimeStamp: 0, currentPageX: 100, currentPageY: 100, currentTimeStamp: 1, previousPageX: 100, previousPageY: 100, previousTimeStamp: 0 };
  const b = { ...a, startPageX: 100 + 100, currentPageX: 100 + gap };
  return {
    touchHistory: { indexOfSingleActiveTouch: -1, numberActiveTouches: active ? 2 : 0, mostRecentTimeStamp: 1, touchBank: [a, b] },
    nativeEvent: { touches: active ? [{ pageX: 100, pageY: 100 }, { pageX: 100 + gap, pageY: 100 }] : [] },
  };
};
const drag = (dx: number, dy: number, t = 1000) => {
  const pan = screen.getByTestId('viewer-pan');
  act(() => { pan.props.onResponderGrant(touch(0, 0, true, 0)); });
  act(() => { pan.props.onResponderMove(touch(dx, dy, true, t)); });
  act(() => { pan.props.onResponderRelease(touch(dx, dy, false, t)); });
};

describe('CG-18.2/18.3 gestures never replace the buttons but work', () => {
  it('a drag left of 80 pt goes to the next image, right to the previous', () => {
    const onIndexChange = jest.fn();
    view({ onIndexChange });
    drag(-80, 0); drag(80, 0);
    expect(onIndexChange.mock.calls).toEqual([[2], [0]]);
  });
  it('a short drag (20 pt) or a drag past an end changes nothing', () => {
    const onIndexChange = jest.fn();
    view({ onIndexChange, index: 0 });
    drag(-20, 0); drag(100, 0);
    expect(onIndexChange).not.toHaveBeenCalled();
  });
  it('a drag down of 120 pt closes; 30 pt does not', () => {
    const onClose = jest.fn();
    view({ onClose });
    drag(0, 30);
    expect(onClose).not.toHaveBeenCalled();
    drag(0, 120);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('while zoomed a drag moves the picture instead of changing image or closing', () => {
    const onClose = jest.fn(); const onIndexChange = jest.fn();
    view({ onClose, onIndexChange });
    fireEvent.press(screen.getByRole('button', { name: 'Zoom in' }));
    drag(-120, 0); drag(0, 150);
    expect(onClose).not.toHaveBeenCalled();
    expect(onIndexChange).not.toHaveBeenCalled();
  });
  it('a pinch spread of 40 percent zooms in, a squeeze of 30 percent zooms out, a small one keeps it', () => {
    view();
    const pan = screen.getByTestId('viewer-pan');
    const pinch = (gap: number) => {
      act(() => { pan.props.onResponderGrant(two(100)); });
      act(() => { pan.props.onResponderMove(two(gap)); });
      act(() => { pan.props.onResponderRelease(two(gap, false)); });
    };
    pinch(105); expect(scale()).toBe(1);
    pinch(140); expect(scale()).toBeGreaterThan(1);
    pinch(110); expect(scale()).toBeGreaterThan(1);
    pinch(70); expect(scale()).toBe(1);
  });
  it('two quick taps toggle zoom; two slow taps do not', () => {
    let now = 1000;
    view();
    const pan = screen.getByTestId('viewer-pan');
    const tap = () => { act(() => { pan.props.onResponderGrant(touch(5, 5, true, now)); }); act(() => { pan.props.onResponderRelease(touch(5, 5, false, now)); }); };
    tap(); now += 150; tap();
    expect(scale()).toBeGreaterThan(1);
    now += 150; tap(); now += 150; tap();
    expect(scale()).toBe(1);
    now += 1000; tap(); now += 1000; tap();
    expect(scale()).toBe(1);
  });
});
