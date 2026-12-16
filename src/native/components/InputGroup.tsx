// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CF-1..CF-6 InputGroup: one bordered box holding an optional start addon, a text input and an optional end addon, with 1 pt
// dividers between them. One focus ring on the box while the input is focused; a button addon draws its own ring only when it
// has focus. Looks like Field. Text addons are read as the input's hint, icon addons are hidden, a button addon is a real button.
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import type { Icon } from '../IconProvider';
import { noWebOutline, pressedStyle, SystemIcon, Txt, useErrorLink } from '../kit';
import { useTheme } from '../theme';
import { useTypingField } from '../typing';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';

export type InputGroupAddon =
  | { kind: 'text'; text: string }
  /** Decoration. `name` is a Material or SF name, or a full `{ sf, md }` icon. Hidden from screen readers. */
  | { kind: 'icon'; name: string | Icon }
  | { kind: 'button'; label: string; onPress: () => void; icon?: Icon };

export type InputGroupProps = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  /** The visible label above the box, and the input's accessible name. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  start?: InputGroupAddon;
  end?: InputGroupAddon;
  /** Words under the box, announced as an alert; marks the input invalid. */
  error?: string;
  testID?: string;
};

const CLEAR = 'transparent';
const DIVIDER = 1;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export function InputGroup({ label, value, onChangeText, start, end, error, testID = 'input-group', style, onFocus, onBlur, ...rest }: InputGroupProps) {
  const { c, os, extras, text: type, minTarget } = useTheme();
  const typing = useTypingField();
  const [inputFocused, setInputFocused] = useState(false);
  const [addonFocused, setAddonFocused] = useState<'start' | 'end' | null>(null);
  const web = os === 'web';
  const link = useErrorLink(error);
  const addonWords = [start, end].flatMap((a) => (a?.kind === 'text' ? [a.text] : [])).join(' ');
  // The error is read first, then the addon words, so a screen reader hears what is wrong before the unit.
  const hint = [error, addonWords].filter(Boolean).join('. ');

  // Like Field: a filled rounded box on iPhone and the web, Material's outlined box on Android. The web box is always 2 pt
  // wide so the ring appears without moving the words.
  const base: ViewStyle = os === 'android'
    ? { borderWidth: 1, borderColor: c.muted, backgroundColor: CLEAR, borderRadius: RADIUS.small }
    : { borderWidth: web ? 2 : 1, borderColor: c.line, backgroundColor: c.fill, borderRadius: RADIUS.medium };
  const ring: ViewStyle | null = web && inputFocused ? { borderWidth: 2, borderColor: c.accent } : null;
  const bad: ViewStyle | null = error ? { borderWidth: 2, borderColor: c.dangerText } : null;
  // A11Y-P2-16: with an error the danger border takes the ring's place, so a focused field also draws an outline
  // FOCUS.offset outside the box in the focus-ring colour (3:1 on the page). The border keeps its width: no size change.
  const errorFocus = web && inputFocused && error
    ? ({ outlineStyle: 'solid', outlineWidth: FOCUS.width, outlineOffset: FOCUS.offset, outlineColor: extras.focusRing } as ViewStyle)
    : null;

  const addon = (a: InputGroupAddon | undefined, side: 'start' | 'end') => {
    if (!a) return null;
    const id = `${testID}-${side}`;
    if (a.kind === 'button') {
      const on = web && addonFocused === side;
      return (
        <Pressable
          testID={id}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          onPress={a.onPress}
          onFocus={() => setAddonFocused(side)}
          onBlur={() => setAddonFocused((s) => (s === side ? null : s))}
          android_ripple={{ color: c.line }}
          style={({ pressed }) => [
            styles.addon, { minHeight: minTarget, minWidth: minTarget, ...pressedStyle(os, pressed) },
            web ? { borderWidth: 2, borderColor: on ? c.accent : CLEAR, borderRadius: RADIUS.small } : null,
          ]}
        >
          {a.icon ? <SystemIcon icon={a.icon} color={c.accent} size={20} /> : null}
          <Txt tone="accent" emphasized>{a.label}</Txt>
        </Pressable>
      );
    }
    if (a.kind === 'icon') {
      const icon: Icon = typeof a.name === 'string' ? { sf: a.name, md: a.name } : a.name;
      return (
        <View testID={id} {...hidden} style={[styles.addon, { minHeight: minTarget }]}>
          <SystemIcon icon={icon} color={c.muted} size={20} />
        </View>
      );
    }
    return (
      <View testID={id} style={[styles.addon, { minHeight: minTarget }]}>
        <Txt tone="muted">{a.text}</Txt>
      </View>
    );
  };
  const divider = (side: 'start' | 'end') => (
    <View testID={`${testID}-divider-${side}`} {...hidden} style={[styles.divider, { backgroundColor: c.line }]} />
  );

  const inputStyle: TextStyle[] = [styles.input, { minHeight: minTarget }, type('body') as TextStyle, { color: c.ink }, noWebOutline()];
  return (
    <View style={styles.wrap}>
      <Txt variant="headline">{label}</Txt>
      <View testID={`${testID}-box`} style={[styles.box, { minHeight: minTarget + 12 }, base, ring, bad, errorFocus]}>
        {addon(start, 'start')}
        {start ? divider('start') : null}
        <TextInput
          accessibilityLabel={label}
          {...link.input}
          accessibilityHint={hint || undefined}
          placeholderTextColor={c.muted}
          {...rest}
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          onFocus={(e) => { typing.onFocus(); setInputFocused(true); onFocus?.(e); }}
          onBlur={(e) => { typing.onBlur(); setInputFocused(false); onBlur?.(e); }}
          style={[inputStyle, style]}
        />
        {end ? divider('end') : null}
        {addon(end, 'end')}
      </View>
      {error ? (
        <View {...link.alert} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Txt variant="subheadline" tone="danger">{error}</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.xs },
  box: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'stretch', overflow: 'hidden' },
  input: { flex: 1, minWidth: 0, paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm },
  addon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.xs, paddingHorizontal: SPACE.md },
  divider: { width: DIVIDER, alignSelf: 'stretch' },
});
