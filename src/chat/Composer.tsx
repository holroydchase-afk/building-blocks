// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { Button, RADIUS, SPACE, Txt, useTheme, useTypingField } from '../native';
import type { ChatStatus } from './types';

export interface ComposerProps {
  /** The input's placeholder words. Default "Type a message"; an empty or non-string value falls back to it. */
  placeholder?: string;
  status: ChatStatus;
  onSend: (text: string) => void;
  onStop: () => void;
  maxLength?: number;
  /** Not editable and Send disabled (Stop still works while a reply is in flight). */
  disabled?: boolean;
  /** Read aloud as the input's hint while disabled. */
  disabledHint?: string;
}

const withCommas = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** The box grows to this many body lines, then scrolls. */
const MAX_LINES = 6;
/** The limit note shows from this share of the limit. */
const NOTE_FROM = 0.9;

/** The message box with Send. While a reply is on its way Send becomes Stop. Send is disabled, never hidden, when empty. */
export function Composer({ status, onSend, onStop, maxLength = 4000, placeholder, disabled = false, disabledHint }: ComposerProps) {
  const { c, text: type, minTarget } = useTheme();
  const typing = useTypingField();
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [grown, setGrown] = useState<number | undefined>(undefined);
  const busy = status === 'sending' || status === 'streaming';
  const empty = value.trim() === '';
  const body = type('body');
  const edge = focused ? 2 : 1; // the edge plus the padding stay 2 pt wide, so focusing never moves the words
  return (
    <View style={styles.box}>
      {value.length >= maxLength * NOTE_FROM ? <Txt tone="muted">{`${withCommas(maxLength)} character limit`}</Txt> : null}
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Message"
          {...(disabled && disabledHint ? { accessibilityHint: disabledHint } : {})}
          editable={!disabled}
          placeholder={typeof placeholder === 'string' && placeholder !== '' ? placeholder : 'Type a message'}
          placeholderTextColor={c.muted}
          value={value}
          onChangeText={setValue}
          onFocus={() => { typing.onFocus(); setFocused(true); }}
          onBlur={() => { typing.onBlur(); setFocused(false); }}
          multiline
          rows={1}
          // Native reports the content height; on the web the box does not grow by itself, so measure the text there.
          onContentSizeChange={(e) => Platform.OS !== 'web' && setGrown(e.nativeEvent.contentSize.height + 2 * (SPACE.sm + 2))}
          onChange={(e) => {
            const t = (e.nativeEvent as { target?: unknown }).target as { style?: { height?: string }; scrollHeight?: number } | undefined;
            if (t && typeof t.scrollHeight === 'number') {
              if (t.style) t.style.height = 'auto';
              setGrown(t.scrollHeight + 2);
            }
          }}
          maxLength={maxLength}
          style={[styles.input, body, { minHeight: minTarget, ...(grown === undefined ? null : { height: Math.max(grown, minTarget) }), color: c.ink, backgroundColor: c.fill, maxHeight: Number(body.lineHeight ?? 24) * MAX_LINES, borderWidth: edge, borderColor: focused ? c.accent : c.muted, paddingHorizontal: SPACE.md + 2 - edge, paddingVertical: SPACE.sm + 2 - edge }]}
        />
        {busy ? (
          <Button label="Stop" variant="secondary" onPress={onStop} />
        ) : (
          <Button label="Send" disabled={empty || disabled} onPress={() => { const t = value.trim(); if (t === '' || disabled) return; setValue(''); setGrown(undefined); onSend(t); }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: SPACE.xs, paddingVertical: SPACE.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm },
  input: { flex: 1, borderRadius: RADIUS.medium },
});
