// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-22 KeyboardAvoidingForm: a form that moves out of the keyboard's way. The footer (the submit button) rides above it.
import React, { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

export interface KeyboardAvoidingFormProps {
  children?: ReactNode;
  /** Fixed under the scrolling fields and above the keyboard (the submit button). */
  footer?: ReactNode;
  /** Scroll the children (default). Off: they are laid out in a plain view. */
  scroll?: boolean;
  testID?: string;
}

type Focused = { measureLayout?: (rel: unknown, ok: (x: number, y: number, w: number, h: number) => void, fail?: () => void) => void } | null;

export function KeyboardAvoidingForm({ children, footer, scroll = true, testID }: KeyboardAvoidingFormProps) {
  const { c, reduceMotion } = useTheme();
  const area = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  // When the keyboard shows, bring the focused field into view (the avoiding view only makes room).
  useEffect(() => {
    if (!scroll) return undefined;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      const field = (TextInput as unknown as { State?: { currentlyFocusedInput?: () => Focused } }).State?.currentlyFocusedInput?.();
      if (!field?.measureLayout || !content.current) return;
      try {
        field.measureLayout(content.current, (_x, y) => { area.current?.scrollTo({ y: Math.max(0, y - SPACE.lg), animated: !reduceMotion }); }, () => {});
      } catch { /* a field that cannot be measured stays where it is */ }
    });
    return () => sub.remove();
  }, [scroll, reduceMotion]);
  return (
    <KeyboardAvoidingView testID={testID} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.fill}>
      {scroll ? (
        <ScrollView ref={area} style={styles.fill} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View ref={content} style={styles.gap}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[styles.fill, styles.content, styles.gap]}>{children}</View>
      )}
      {footer ? (
        <View testID={testID ? `${testID}-footer` : undefined} style={[styles.footer, { backgroundColor: c.bg, borderTopColor: c.line }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: SPACE.lg },
  gap: { gap: SPACE.lg },
  footer: { paddingHorizontal: SPACE.lg, paddingTop: SPACE.md, paddingBottom: SPACE.md, borderTopWidth: StyleSheet.hairlineWidth },
});
