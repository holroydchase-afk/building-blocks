// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Button, MIN_TARGET, RADIUS, SPACE, Txt, useTheme, useTypingField } from '../native';
import type { ChatStatus } from './types';

export interface ComposerProps {
  status: ChatStatus;
  onSend: (text: string) => void;
  onStop: () => void;
  maxLength?: number;
}

const withCommas = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** The box grows to this many body lines, then scrolls. */
const MAX_LINES = 6;
/** The limit note shows from this share of the limit. */
const NOTE_FROM = 0.9;

/** The message box with Send. While a reply is on its way Send becomes Stop. Send is disabled, never hidden, when empty. */
export function Composer({ status, onSend, onStop, maxLength = 4000 }: ComposerProps) {
  const { c, text: type } = useTheme();
  const typing = useTypingField();
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const busy = status === 'sending' || status === 'streaming';
  const empty = value.trim() === '';
  const body = type('body');
  const edge = focused ? 2 : 1; // the edge plus the padding stay 2 pt wide, so focusing never moves the words
  return (
    <View style={[styles.box, { borderTopColor: c.line }]}>
      {value.length >= maxLength * NOTE_FROM ? <Txt tone="muted">{`${withCommas(maxLength)} character limit`}</Txt> : null}
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Message"
          placeholder="Type a message"
          placeholderTextColor={c.muted}
          value={value}
          onChangeText={setValue}
          onFocus={() => { typing.onFocus(); setFocused(true); }}
          onBlur={() => { typing.onBlur(); setFocused(false); }}
          multiline
          maxLength={maxLength}
          style={[styles.input, body, { color: c.ink, backgroundColor: c.fill, maxHeight: Number(body.lineHeight ?? 24) * MAX_LINES, borderWidth: edge, borderColor: focused ? c.accent : c.muted, paddingHorizontal: SPACE.md + 2 - edge, paddingVertical: SPACE.sm + 2 - edge }]}
        />
        {busy ? (
          <Button label="Stop" variant="secondary" onPress={onStop} />
        ) : (
          <Button label="Send" disabled={empty} onPress={() => { const t = value.trim(); if (t === '') return; setValue(''); onSend(t); }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: SPACE.xs, padding: SPACE.sm, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: SPACE.sm },
  input: { flex: 1, minHeight: MIN_TARGET, borderRadius: RADIUS.medium },
});
