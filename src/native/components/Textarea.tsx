// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-4 Textarea: Field with several lines, a box that grows to a limit, and an optional "n of max" counter.
import React, { useEffect, useState, type ComponentProps } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View, type TextInputContentSizeChangeEvent } from 'react-native';
import { Field, Txt } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

/** Field's own vertical padding (kit Field: paddingVertical SPACE.md), top and bottom. The line box adds to it. */
const FIELD_PAD = SPACE.md * 2;
const NEAR_LIMIT = 0.9;

export type TextareaProps = ComponentProps<typeof Field> & {
  /** Lines the box shows when empty. Below 1 counts as 1. */
  rows?: number;
  /** Lines the box grows to, then it scrolls. Below `rows` counts as `rows`. */
  maxRows?: number;
  /** Characters allowed. Also shows "n of max" and warns a screen reader near and at the limit. */
  maxLength?: number;
  /** Show the "n of max" counter when `maxLength` is set. Default true. */
  showCount?: boolean;
  /** Said once when the text reaches 90 percent of `maxLength`. */
  nearLimitText?: string;
  /** Said once when the text reaches `maxLength`. */
  limitText?: string;
};

export function Textarea({
  rows = 3, maxRows = 8, maxLength, showCount = true, nearLimitText = 'Almost at the limit', limitText = 'Limit reached',
  value, defaultValue, onChangeText, onContentSizeChange, style, ...rest
}: TextareaProps) {
  const { text } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [typed, setTyped] = useState(defaultValue ?? '');
  const [content, setContent] = useState(0);
  const line = text('body').lineHeight as number * fontScale;
  const minRows = Math.max(1, rows);
  const top = Math.max(minRows, maxRows);
  const min = minRows * line + FIELD_PAD;
  const max = top * line + FIELD_PAD;
  const height = Math.min(max, Math.max(min, content + FIELD_PAD));
  const n = (value ?? typed).length;
  const limited = maxLength !== undefined;
  const announce = !limited ? '' : n >= maxLength ? limitText : n >= Math.ceil(maxLength * NEAR_LIMIT) ? nearLimitText : '';
  // VoiceOver ignores live regions, so on iPhone the words are also announced (Android and the web read the region).
  useEffect(() => { if (announce && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(announce); }, [announce]);
  return (
    <View>
      <Field
        {...rest}
        multiline
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        onChangeText={(t) => { setTyped(t); onChangeText?.(t); }}
        onContentSizeChange={(e: TextInputContentSizeChangeEvent) => { setContent(e.nativeEvent.contentSize.height); onContentSizeChange?.(e); }}
        style={[styles.top, { minHeight: min, height }, style]}
      />
      {limited && showCount ? <Txt variant="subheadline" tone="muted" style={styles.count}>{`${n} of ${maxLength}`}</Txt> : null}
      {limited ? (
        <View accessibilityLiveRegion="polite" accessible={announce !== ''}>
          {announce ? <Txt variant="subheadline">{announce}</Txt> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { textAlignVertical: 'top' },
  count: { textAlign: 'right' },
});
