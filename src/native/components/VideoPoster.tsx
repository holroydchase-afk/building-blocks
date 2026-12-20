// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// VideoPoster: a video shown as its still picture with a visible Play word. Where the poster has nothing else to open, the whole poster is one Play
// button. Where tapping the picture opens something else (a post, a gallery), the picture opens it and a separate Play button sits over its corner: the
// two are siblings, never one inside the other, so a screen reader reaches both. The app draws the picture (`image`) and starts the player (`onPlay`).
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { pressedStyle, SystemIcon, Txt } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';

export interface VideoPosterProps {
  /** The poster picture. */
  image: ReactNode;
  onPlay: () => void;
  playLabel?: string;
  playText?: string;
  /** Tapping the picture away from Play opens something else; Play then becomes its own button. */
  onOpen?: () => void;
  openLabel?: string;
  /** The picture only, with nothing to press (a surrounding viewer draws its own Play). */
  still?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function PlayWord({ text, ink, fill }: { text: string; ink: string; fill: string }) {
  const { minTarget } = useTheme();
  return (
    <View style={[styles.word, { backgroundColor: fill, minHeight: minTarget }]}>
      <SystemIcon icon={{ sf: 'play.fill', md: 'play_arrow' }} color={ink} size={18} />
      <Txt variant="headline" style={{ color: ink }}>{text}</Txt>
    </View>
  );
}

export function VideoPoster({ image, onPlay, playLabel = 'Play video', playText = 'Play', onOpen, openLabel = 'Open', still, style, testID }: VideoPosterProps) {
  const { os, minTarget } = useTheme();
  // The word sits on the picture, so it carries its own dark backing and white ink: readable on any frame.
  const ink = '#FFFFFF';
  const fill = 'rgba(0,0,0,0.72)';
  if (still) return <View style={[styles.box, style]} testID={testID}>{image}</View>;
  if (!onOpen) {
    return (
      <Pressable role="button" aria-label={playLabel} accessibilityLabel={playLabel} onPress={onPlay} testID={testID}
        style={({ pressed }) => [styles.box, { minHeight: minTarget }, pressedStyle(os, pressed), style]}>
        {image}
        <View style={styles.center} pointerEvents="none"><PlayWord text={playText} ink={ink} fill={fill} /></View>
      </Pressable>
    );
  }
  return (
    <View style={[styles.box, style]} testID={testID}>
      <Pressable role="button" aria-label={openLabel} accessibilityLabel={openLabel} onPress={onOpen}
        style={({ pressed }) => [StyleSheet.absoluteFill, pressedStyle(os, pressed)]}>
        {image}
      </Pressable>
      <Pressable role="button" aria-label={playLabel} accessibilityLabel={playLabel} onPress={onPlay}
        style={({ pressed }) => [styles.corner, { minHeight: minTarget, minWidth: minTarget }, pressedStyle(os, pressed)]}>
        <PlayWord text={playText} ink={ink} fill={fill} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', borderRadius: RADIUS.photo },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', start: SPACE.sm, bottom: SPACE.sm, justifyContent: 'center' },
  word: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, paddingHorizontal: SPACE.md, borderRadius: RADIUS.pill },
});
