// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-16 Skeleton: a quiet placeholder shape shown while content loads. It is never announced: the screen says "Loading"
// some other way (a Spinner or a live region), because a skeleton must not be the only loading signal.
import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, type DimensionValue } from 'react-native';
import { useTheme } from '../theme';
import { RADIUS } from '../tokens';

const PULSE_LOW = 0.5; // opacity at the dim end of the pulse
const PULSE_MS = 900; // each way
const LAST_LINE_WIDTH = '60%';

export interface SkeletonProps {
  variant?: 'text' | 'rect' | 'round';
  /** Text only: how many lines (at least 1). */
  lines?: number;
  width?: DimensionValue;
  height?: number;
  testID?: string;
}

export function Skeleton({ variant = 'text', lines = 1, width, height, testID }: SkeletonProps) {
  const { c, text, minTarget, reduceMotion } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: PULSE_LOW, duration: PULSE_MS, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: PULSE_MS, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, pulse]);
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
  const fill = { backgroundColor: c.fill };
  let bars: React.ReactNode;
  let rootStyle: object = {};
  if (variant === 'text') {
    const body = text('body');
    const count = Number.isFinite(lines) ? Math.max(1, Math.floor(lines)) : 1;
    const bar = Number(body.fontSize) * fontScale;
    rootStyle = { width: width ?? '100%', gap: (Number(body.lineHeight) - Number(body.fontSize)) * fontScale };
    const sizeOf = (i: number): { height: number; width: DimensionValue } => ({ height: bar, width: count > 1 && i === count - 1 ? LAST_LINE_WIDTH : '100%' });
    bars = Array.from({ length: count }, (_, i) => <Animated.View key={i} testID={sub(`line-${i}`)} style={[fill, styles.line, sizeOf(i)]} />);
  } else if (variant === 'round') {
    const side = (typeof width === 'number' ? width : undefined) ?? height ?? minTarget;
    bars = <Animated.View testID={sub('bar')} style={[fill, { width: side, height: side, borderRadius: RADIUS.pill }]} />;
  } else {
    bars = <Animated.View testID={sub('bar')} style={[fill, { width: width ?? '100%', height: height ?? minTarget * 2, borderRadius: RADIUS.medium }]} />;
  }
  return (
    <Animated.View testID={testID} {...hidden} style={[rootStyle, { opacity: pulse }]}>
      {bars}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { borderRadius: RADIUS.small },
});
