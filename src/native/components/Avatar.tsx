// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-14 Avatar: a person's picture, or their letters on a soft accent disc. The name is the spoken label.
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { pressedStyle, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { contrast, LABEL_SCALE_CAP, RADIUS } from '../tokens';

/** Disc sizes in points. `md` is the usual one and is the theme's tap target (`theme.minTarget`), so it is 0 here. */
const SIZES = { sm: 32, md: 0, lg: 64 } as const;
/** The status dot is under a third of the disc (12 pt or more on the usual size). */
const DOT_SHARE = 0.3;
const DOT_EDGE = 2;

export type AvatarSize = keyof typeof SIZES;
export interface AvatarProps {
  /** The person's name: the accessible label, and where the letters come from. */
  name: string;
  /** A picture address. If it is missing or fails to load, the letters show instead. */
  src?: string;
  size?: AvatarSize;
  /** A word such as "Online". Drawn as a dot and added to the spoken label, so it is never colour alone. */
  status?: string;
  /** Makes the avatar a button named by `name`. */
  onPress?: () => void;
  /** Hide it from screen readers because the name is drawn right beside it. Ignored when `onPress` is set: a button is
   *  never hidden (a dev build warns once). */
  decorative?: boolean;
  testID?: string;
}

/** First letter of each of the first two words, upper case; '?' for a blank name. */
function lettersOf(name: string): string {
  const out = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0]!.toUpperCase()).join('');
  return out || '?';
}

export function Avatar({ name, src, size = 'md', status, onPress, decorative, testID }: AvatarProps) {
  const { c, os, minTarget, highContrast, text } = useTheme();
  // The address that failed, so a new `src` gets its own try.
  const [failed, setFailed] = useState<string | undefined>();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const side = size === 'md' ? minTarget : SIZES[size];
  const showImage = !!src && failed !== src;
  // Letters in the accent when it reads 4.5:1 (7:1 in high contrast) on the soft fill, else in ink. In a high-contrast
  // set where neither does, the disc falls back to the first plain fill (fill, surface, page) that ink does read on.
  const need = highContrast ? 7 : 4.5;
  const fills = [c.accentSoft, c.fill, c.surface, c.bg];
  const inks = [c.accent, c.ink];
  const pairs = fills.flatMap((f) => inks.map((i) => [f, i] as const));
  const [fillColor, ink] = pairs.find(([f, i]) => contrast(i, f) >= need) ?? pairs[inks.indexOf(c.ink)]!;
  const dot = Math.round(side * DOT_SHARE);
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const label = status ? `${name}, ${status}` : name;
  // A working button is never hidden from screen readers, whatever `decorative` says.
  const hidden = !!decorative && !onPress;
  const warned = useRef(false);
  useEffect(() => {
    if (!decorative || !onPress || warned.current || typeof __DEV__ === 'undefined' || !__DEV__) return;
    warned.current = true;
    console.warn('Avatar: decorative is ignored when onPress is set, because a button must stay reachable by screen readers.');
  });
  const hide = hidden ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : null;
  const disc = (
    <View testID={sub('frame')} style={{ width: side, height: side }}>
      <View testID={sub('fill')} style={[styles.disc, { width: side, height: side, backgroundColor: fillColor }]}>
        {showImage ? (
          <Image
            testID={sub('image')}
            accessibilityIgnoresInvertColors
            source={{ uri: src }}
            accessibilityElementsHidden
            importantForAccessibility="no"
            onError={() => setFailed(src)}
            style={{ width: side, height: side }}
          />
        ) : (
          <Text
            testID={sub('initials')}
            maxFontSizeMultiplier={LABEL_SCALE_CAP}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={[text(size === 'sm' ? 'footnote' : size === 'md' ? 'headline' : 'title3'), { color: ink }]}
          >
            {lettersOf(name)}
          </Text>
        )}
      </View>
      {/* Outside the clipping disc, so the dot is whole. */}
      {status ? <View testID={sub('status')} style={[styles.dot, { width: dot, height: dot, backgroundColor: c.safe, borderColor: c.surface }]} /> : null}
    </View>
  );
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={label} {...hide} style={{ width: side, height: side }}>
        {disc}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hide}
      style={({ pressed }) => [styles.hit, { minWidth: Math.max(side, minTarget), minHeight: Math.max(side, minTarget) }, pressedStyle(os, pressed), ring]}
    >
      {disc}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disc: { borderRadius: RADIUS.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hit: { alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill },
  dot: { position: 'absolute', right: 0, bottom: 0, borderRadius: RADIUS.pill, borderWidth: DOT_EDGE },
});
