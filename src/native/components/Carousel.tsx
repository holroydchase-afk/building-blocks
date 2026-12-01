// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-25 Carousel: slides that page sideways (core ScrollView, no library), with Previous and Next buttons, dots and a
// "2 of 5" counter. It never advances by itself.
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';

/** Sizes a preset might raise, in one place. */
const DOT = 8;
const DOT_ACTIVE = 24; // the current dot is wider, so it is told apart by shape and not by color alone

const LTR = { direction: 'ltr' } as const; // a plain object: on the web a StyleSheet would reject `direction`
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export interface CarouselProps<T> {
  items: readonly T[];
  renderItem: (item: T, index: number) => ReactNode;
  keyExtractor: (item: T, index: number) => string;
  /** Names the region for a screen reader ("Photos"). */
  label: string;
  /** The page shown (0-based). Give it to control the carousel; leave it out and the carousel keeps its own. */
  index?: number;
  /** Called once each time the page changes, from a button or a finished swipe. */
  onIndexChange?: (index: number) => void;
  showArrows?: boolean;
  /** Words on the buttons. */
  previousLabel?: string;
  nextLabel?: string;
  /** The words for a position, drawn as the counter and spoken for each slide. Default: "2 of 5". */
  positionText?: (position: number, total: number) => string;
  testID?: string;
}

const clampPage = (v: number, total: number): number => (total < 1 ? 0 : Math.min(total - 1, Math.max(0, Math.round(Number.isNaN(v) ? 0 : v))));
const defaultPosition = (n: number, total: number) => `${n} of ${total}`;

function NavButton({ word, onPress, disabled, testID }: { word: string; onPress: () => void; disabled: boolean; testID?: string }) {
  const { c, text, minTarget } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={word}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.button, { minHeight: minTarget, minWidth: minTarget }, ring]}
    >
      {/* A disabled button stays readable: muted ink, never faded. */}
      <Text style={[text('body'), { color: disabled ? c.muted : c.accent }]}>{word}</Text>
    </Pressable>
  );
}

export function Carousel<T>({
  items, renderItem, keyExtractor, label, index, onIndexChange, showArrows = true,
  previousLabel = 'Previous', nextLabel = 'Next', positionText = defaultPosition, testID,
}: CarouselProps<T>) {
  const { c, text, reduceMotion, os } = useTheme();
  const total = items.length;
  const rtl = I18nManager.isRTL;
  const [own, setOwn] = useState(0);
  const [width, setWidth] = useState(0);
  const page = clampPage(index ?? own, total);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const shown = useRef<string | null>(null); // "page@width" the scroller is known to show
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);

  // Right-to-left: the scroller stays left-to-right and the slides are laid out reversed, so page p sits at (total - 1 - p).
  const slot = (p: number) => (rtl ? total - 1 - p : p);
  const offsetOf = (p: number) => slot(p) * width;
  const pageAt = (x: number, w: number) => clampPage(rtl ? total - 1 - Math.round(x / w) : Math.round(x / w), total);

  const go = (to: number) => {
    const next = clampPage(to, total);
    if (next === page) return;
    if (index === undefined) setOwn(next);
    onIndexChange?.(next);
  };

  // Keep the scroller on the page: after a button, a new index prop, a measure or a turn of the phone.
  useEffect(() => {
    if (!width || total < 1) return;
    const key = `${page}@${width}`;
    if (shown.current === key) return;
    const still = shown.current === null || shown.current.split('@')[1] !== String(width);
    shown.current = key;
    scroller.current?.scrollTo({ x: offsetOf(page), y: 0, animated: !still && !reduceMotion });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, width, total, rtl, reduceMotion]);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const w = e.nativeEvent.layoutMeasurement?.width || width;
    if (!w || total < 1) return;
    const p = pageAt(e.nativeEvent.contentOffset.x, w);
    shown.current = `${p}@${width}`;
    go(p);
  };

  // VoiceOver ignores live regions: on iPhone a change of page is also announced.
  const said = useRef(page);
  useEffect(() => {
    if (said.current === page) return;
    said.current = page;
    if (Platform.OS === 'ios' && total > 0) AccessibilityInfo.announceForAccessibility(positionText(page + 1, total));
  }, [page, total, positionText]);

  const order = items.map((_, i) => i);
  if (rtl) order.reverse();
  const counter = total > 0 ? positionText(page + 1, total) : '';

  return (
    <View testID={testID} role="region" accessibilityLabel={label} aria-roledescription="carousel" style={styles.root}>
      <ScrollView
        ref={scroller}
        testID={sub('scroll')}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
        onMomentumScrollEnd={onEnd}
        // The browser takes a dir attribute (it rejects a direction style); phones take the style.
        {...(rtl && os === 'web' ? { dir: 'ltr' as const } : null)}
        style={rtl && os !== 'web' ? LTR : undefined}
        contentContainerStyle={rtl && os !== 'web' ? LTR : undefined}
      >
        {order.map((i) => {
          const item = items[i] as T;
          const current = i === page;
          return (
            <View
              key={keyExtractor(item, i)}
              testID={sub(`slide-${i}`)}
              role="group"
              accessibilityLabel={positionText(i + 1, total)}
              {...(current ? null : hidden)}
              style={width ? { width } : styles.slideFlex}
            >
              {renderItem(item, i)}
            </View>
          );
        })}
      </ScrollView>
      {total > 0 ? (
        <View style={styles.controls}>
          {showArrows ? <NavButton testID={sub('prev')} word={previousLabel} disabled={page <= 0} onPress={() => go(page - 1)} /> : null}
          <View style={styles.middle}>
            <Text testID={sub('count')} accessibilityLiveRegion="polite" style={[text('subheadline'), { color: c.muted }]}>{counter}</Text>
            <View testID={sub('dots')} {...hidden} style={styles.dots}>
              {items.map((item, i) => (
                <View
                  key={keyExtractor(item, i)}
                  testID={sub(`dot-${i}`)}
                  style={{ height: DOT, width: i === page ? DOT_ACTIVE : DOT, borderRadius: RADIUS.pill, backgroundColor: i === page ? c.accent : c.muted }}
                />
              ))}
            </View>
          </View>
          {showArrows ? <NavButton testID={sub('next')} word={nextLabel} disabled={page >= total - 1} onPress={() => go(page + 1)} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACE.sm },
  slideFlex: { flexGrow: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  middle: { flex: 1, alignItems: 'center', gap: SPACE.sm },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: SPACE.xs },
  button: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: SPACE.md },
});
