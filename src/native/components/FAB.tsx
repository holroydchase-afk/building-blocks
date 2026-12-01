// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-15 FAB: one floating main action above the tab bar space. It steps aside while a text field is focused.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Icon } from '../IconProvider';
import { SystemIcon, Txt } from '../kit';
import { useTabBarSpace } from '../tabBarSpace';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS, STATE, Z } from '../tokensExtra';
import { useTyping } from '../typing';

const ICON_SIZE = 24;
/** Level of the shadow under the button. */
const LIFT = 3;

export interface FABProps {
  /** What the button does. Required: it is the spoken name and the word drawn beside (or under) the icon. */
  label: string;
  icon: Icon;
  onPress: () => void;
  /** Icon and word (default), or the icon alone with the word as a caption under it. */
  extended?: boolean;
  position?: 'end' | 'center';
  testID?: string;
}

export function FAB({ label, icon, onPress, extended = true, position = 'end', testID }: FABProps) {
  const { c, minTarget, os, extras, elevation } = useTheme();
  const space = useTabBarSpace();
  const typing = useTyping();
  const [focused, setFocused] = useState(false);
  if (typing) return null;
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const ring = os === 'web' ? { borderWidth: FOCUS.width, borderColor: focused ? extras.focusRingOnAccent : 'transparent' } : null;
  return (
    <SafeAreaView
      edges={['bottom']}
      testID={sub('layer')}
      pointerEvents="box-none"
      style={[styles.layer, position === 'center' ? styles.center : styles.end, { paddingBottom: space + SPACE.lg }]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: c.accentInk }}
        style={({ pressed }) => [
          styles.button,
          { minHeight: minTarget, minWidth: minTarget, backgroundColor: c.accent },
          extended ? styles.wide : null,
          elevation(LIFT),
          ring,
          pressed ? { opacity: STATE.pressedOpacity } : null,
        ]}
      >
        <SystemIcon icon={icon} color={c.accentInk} size={ICON_SIZE} />
        {extended ? <Txt testID={sub('word')} emphasized style={{ color: c.accentInk }}>{label}</Txt> : null}
      </Pressable>
      {extended ? null : (
        <View style={styles.caption}>
          <Txt testID={sub('caption')} variant="footnote">{label}</Txt>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: Z.sticky, paddingHorizontal: SPACE.lg, gap: SPACE.xs },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.sm, borderRadius: RADIUS.pill },
  end: { alignItems: 'flex-end' },
  center: { alignItems: 'center' },
  wide: { paddingHorizontal: SPACE.lg },
  caption: { alignItems: 'center' },
});
