// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-10 Link: underlined accent text that opens a URL (Linking.openURL, no network of our own) or runs a handler.
import React from 'react';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme';
import { useWebFocusRing } from '../kit';

/** What the spoken label adds for a link that leaves the app. */
const EXTERNAL_WORDS = ', opens in browser';

const styles = StyleSheet.create({
  block: { justifyContent: 'center', alignSelf: 'flex-start' },
  underline: { textDecorationLine: 'underline' },
});

interface Common {
  children: string;
  /** Adds "opens in browser" to the spoken label. */
  external?: boolean;
  tone?: 'accent' | 'ink';
  /** Inside a line of text or a row: keeps the line's height and reaches the target with hitSlop. */
  inline?: boolean;
  testID?: string;
}
export type LinkProps = Common & ({ onPress: () => void; href?: never } | { href: string; onPress?: never });

export function Link({ children, onPress, href, external, tone = 'accent', inline, testID }: LinkProps) {
  const { c, text, minTarget } = useTheme();
  const [focused, setFocused] = React.useState(false);
  const ring = useWebFocusRing(focused);
  const body = text('body');
  const slop = Math.max(0, Math.ceil((minTarget - Number(body.lineHeight ?? 0)) / 2));
  return (
    <Pressable
      testID={testID}
      accessibilityRole="link"
      accessibilityLabel={external ? `${children}${EXTERNAL_WORDS}` : children}
      onPress={() => { if (href !== undefined) void Linking.openURL(href); else onPress?.(); }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={inline ? { top: slop, bottom: slop, left: slop, right: slop } : undefined}
      style={[inline ? { minHeight: Number(body.lineHeight ?? 0) } : [styles.block, { minHeight: minTarget }], ring]}
    >
      <Text style={[body, styles.underline, { color: tone === 'ink' ? c.ink : c.accent }]}>{children}</Text>
    </Pressable>
  );
}
