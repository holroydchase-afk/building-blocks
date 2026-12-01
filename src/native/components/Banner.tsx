// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-28 Banner: a full-width message that stays until the app removes it. Notice's box look, plus a title, four tones and one action.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { boxButtonStyle, Button, NoticeBox, Txt } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

export type BannerTone = 'info' | 'good' | 'warning' | 'danger';

/** The word that names each tone, so the tone is never colour alone. */
const TONE_WORDS: Record<BannerTone, string> = { info: 'Note', good: 'Done', warning: 'Warning', danger: 'Problem' };

export interface BannerProps {
  title?: string;
  text: string;
  tone?: BannerTone;
  /** Replaces the tone's word ("Note", "Done", "Warning", "Problem"). */
  toneLabel?: string;
  action?: { label: string; onPress: () => void };
  /** Shows a Close button. The app removes the banner; it never goes away by itself. */
  onClose?: () => void;
  closeLabel?: string;
  testID?: string;
}

export function Banner({ title, text, tone = 'info', toneLabel, action, onClose, closeLabel = 'Close', testID }: BannerProps) {
  const { c, extras } = useTheme();
  const shape = boxButtonStyle(c.muted);
  const fill = { info: c.accentSoft, good: c.safeSoft, warning: extras.warningSoft, danger: extras.dangerSoft }[tone];
  return (
    <NoticeBox testID={testID} fill={fill} style={styles.box}>
      <View accessible accessibilityRole="alert" accessibilityLiveRegion={tone === 'danger' ? 'assertive' : 'polite'} style={styles.words}>
        <Txt variant="subheadline" emphasized>{toneLabel ?? TONE_WORDS[tone]}</Txt>
        {title ? <Txt variant="headline">{title}</Txt> : null}
        <Txt>{text}</Txt>
      </View>
      {action || onClose ? (
        <View style={styles.buttons}>
          {action ? <Button variant="secondary" label={action.label} style={shape} onPress={action.onPress} /> : null}
          {onClose ? <Button variant="secondary" label={closeLabel} style={shape} onPress={onClose} /> : null}
        </View>
      ) : null}
    </NoticeBox>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'column', alignItems: 'stretch', alignSelf: 'stretch' },
  words: { gap: SPACE.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm },
});
