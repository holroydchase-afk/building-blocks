// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-15 FAB: one floating main action above the tab bar space. It steps aside while a text field is focused.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Icon } from '../IconProvider';
import { useFabRoomReport } from '../fabRoom';
import { pressedStyle, SystemIcon, Txt } from '../kit';
import { useTabBarSpace } from '../tabBarSpace';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS, Z } from '../tokensExtra';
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
  /** Can't be tapped: the disabled fill and muted ink, nothing on press. */
  disabled?: boolean;
  /** Working: a spinner replaces the icon, presses are ignored, label and size stay. */
  busy?: boolean;
  testID?: string;
}

export function FAB({ label, icon, onPress, extended = true, position = 'end', testID, disabled, busy }: FABProps) {
  const { c, minTarget, os, extras, elevation } = useTheme();
  const space = useTabBarSpace();
  const typing = useTyping();
  const [focused, setFocused] = useState(false);
  const off = !!disabled || !!busy;
  const fill = disabled ? extras.disabledFill : c.accent;
  const ink = disabled ? c.muted : c.accentInk;
  // QA-R17: inside a Screen with fabSpace, tell it the layer's laid-out height (its room); 0 once hidden or gone, so the
  // Screen falls back to its estimate.
  const report = useFabRoomReport();
  useEffect(() => { if (typing) report?.(0); }, [typing, report]);
  useEffect(() => () => report?.(0), [report]);
  if (typing) return null;
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const ring = os === 'web' ? { borderWidth: FOCUS.width, borderColor: focused ? extras.focusRingOnAccent : 'transparent' } : null;
  return (
    <SafeAreaView
      edges={['bottom']}
      testID={sub('layer')}
      pointerEvents="box-none"
      {...(report ? { onLayout: (e: { nativeEvent: { layout: { height: number } } }) => report(e.nativeEvent.layout.height) } : null)}
      style={[styles.layer, position === 'center' ? styles.center : styles.end, { paddingBottom: space + SPACE.lg }]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled, busy: !!busy }}
        // QA-R8-7: react-native-web drops accessibilityState, so on the web busy is said with aria-busy. Phones keep accessibilityState.
        {...(os === 'web' && busy ? { 'aria-busy': true } : null)}
        disabled={off || undefined}
        onPress={onPress}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: c.accentInk }}
        style={({ pressed }) => [
          styles.button,
          { minHeight: minTarget, minWidth: minTarget, backgroundColor: fill },
          extended ? styles.wide : null,
          elevation(LIFT),
          ring,
          pressedStyle(os, pressed, { disabled, busy }),
        ]}
      >
        {busy ? <View style={styles.spin}><ActivityIndicator color={ink} /></View> : <SystemIcon icon={icon} color={ink} size={ICON_SIZE} />}
        {extended ? <Txt testID={sub('word')} emphasized style={{ color: ink }}>{label}</Txt> : null}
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
  spin: { width: ICON_SIZE, height: ICON_SIZE, alignItems: 'center', justifyContent: 'center' },
  layer: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: Z.sticky, paddingHorizontal: SPACE.lg, gap: SPACE.xs },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.sm, borderRadius: RADIUS.pill },
  end: { alignItems: 'flex-end' },
  center: { alignItems: 'center' },
  wide: { paddingHorizontal: SPACE.lg },
  caption: { alignItems: 'center' },
});
