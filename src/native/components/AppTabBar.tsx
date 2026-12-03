// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-17 App tab bar: the floating bar at the bottom of an app with an icon and a word per section, a count on a tab, and room
// for the screens above it. Steps aside while a text field is focused, so the keyboard never covers the field.
import React, { useContext, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaView } from 'react-native-safe-area-context';
import type { Icon } from '../IconProvider';
import { SystemIcon, useWebFocusRing } from '../kit';
import { TabBarSpaceContext } from '../tabBarSpace';
import { useTheme } from '../theme';
import { LABEL_SCALE_CAP, RADIUS, SPACE } from '../tokens';
import { STATE } from '../tokensExtra';
import { useTyping } from '../typing';

/** Sizes a preset might raise, in one place. */
const BAR_HEIGHT = 64;
/** The bar grows with the phone's text size (up to LABEL_SCALE_CAP) so the words and icons never clip. */
const barHeight = (fontScale: number) => BAR_HEIGHT + Math.round(20 * (Math.min(Math.max(Number.isFinite(fontScale) ? fontScale : 1, 1), LABEL_SCALE_CAP) - 1));
const ICON_SIZE = 24;
const BADGE_MAX = 99;
const CLEAR = 'transparent';

export interface AppTab {
  key: string;
  /** The word under the icon, and the spoken name. */
  label: string;
  icon: Icon;
  /** A count on the tab. 0, missing or not a number draws nothing. Spoken in full ("Inbox, 120"), drawn as 99+ above 99. */
  badge?: number;
}
export interface AppTabBarProps {
  tabs: AppTab[];
  /** The key of the selected tab. */
  value: string;
  onChange: (key: string) => void;
  /** Draw no words under the icons. Spoken names stay. Default false: words are shown. */
  iconOnly?: boolean;
  /** The screens. They sit inside `TabBarSpaceContext`, so a `Screen` leaves room for the bar. */
  children?: ReactNode;
  testID?: string;
}

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

function TabItem({ tab, selected, iconOnly, onPress, testID }: { tab: AppTab; selected: boolean; iconOnly: boolean; onPress: () => void; testID: string }) {
  const { c, extras, minTarget, text } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const count = typeof tab.badge === 'number' && Number.isFinite(tab.badge) && tab.badge > 0 ? Math.floor(tab.badge) : 0;
  const color = selected ? c.accent : c.muted;
  const fill = selected ? extras.selectedFill : CLEAR;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="tab"
      accessibilityLabel={count ? `${tab.label}, ${count}` : tab.label}
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={{ color: c.line, borderless: false }}
      style={[styles.tab, { minHeight: minTarget, minWidth: minTarget, backgroundColor: fill }, ring]}
    >
      {({ pressed }) => {
        const opacity = pressed ? STATE.pressedOpacity : 1;
        return (
        <View style={[styles.content, { opacity }]}>
          <View>
            <SystemIcon icon={tab.icon} color={color} size={ICON_SIZE} />
            {count ? (
              <View testID={`${testID}-badge`} {...hidden} style={[styles.badge, styles.ring, { backgroundColor: c.danger, borderColor: c.bg }]}>
                <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[text('caption1', true), { color: c.onDanger }]}>{count > BADGE_MAX ? `${BADGE_MAX}+` : String(count)}</Text>
              </View>
            ) : null}
          </View>
          {iconOnly ? null : (
            <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} numberOfLines={1} style={[text('caption1', selected), { color }]}>{tab.label}</Text>
          )}
        </View>
        );
      }}
    </Pressable>
  );
}

export function AppTabBar({ tabs, value, onChange, iconOnly = false, children, testID = 'tabs' }: AppTabBarProps) {
  const { c, fontScale } = useTheme();
  const height = barHeight(fontScale);
  const typing = useTyping();
  const inset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const space = typing ? 0 : height + SPACE.lg * 2 + inset;
  return (
    <TabBarSpaceContext.Provider value={space}>
      <View style={styles.root}>
        {children}
        {typing ? null : (
          <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.dock}>
            <View testID={testID} accessibilityRole="tablist" style={[styles.bar, { height, backgroundColor: c.surface, borderColor: c.line }]}>
              {tabs.map((t) => (
                <TabItem key={t.key} testID={`${testID}-${t.key}`} tab={t} selected={t.key === value} iconOnly={iconOnly} onPress={() => onChange(t.key)} />
              ))}
            </View>
          </SafeAreaView>
        )}
      </View>
    </TabBarSpaceContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: SPACE.lg, paddingBottom: SPACE.lg },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', borderRadius: RADIUS.pill, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: SPACE.sm },
  tab: { flexShrink: 1, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, paddingHorizontal: SPACE.md, paddingVertical: SPACE.xs },
  content: { alignItems: 'center', justifyContent: 'center', gap: SPACE.xs / 2 },
  ring: { borderWidth: 2 },
  badge: { position: 'absolute', top: -SPACE.xs, right: -SPACE.md, minWidth: SPACE.xl - SPACE.xs, paddingHorizontal: SPACE.xs, borderRadius: RADIUS.pill, alignItems: 'center' },
});
