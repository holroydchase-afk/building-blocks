// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useEffect, useRef, type ReactNode } from 'react';
import { Modal as CoreModal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../kit';
import { useTheme } from '../theme';
import { dialogRadius, RADIUS, SPACE } from '../tokens';
import { focusInto, lockBodyScroll, nextTabIndex, rememberOpener } from './_internal/focus';

export type ModalProps = {
  visible: boolean;
  onClose: () => void;
  /** The dialog's accessible name and its visible heading. */
  title: string;
  /** The Close button's words and name. */
  closeLabel?: string;
  children?: ReactNode;
  /** Actions pinned under the body; they stay reachable while the body scrolls. */
  footer?: ReactNode;
  /** md: a centred card; full: the whole screen. */
  size?: 'md' | 'full';
  /** A tap on the dimmed area behind closes it (default true). The Close button is always there either way. */
  dismissOnBackdrop?: boolean;
  testID?: string;
};

const MAX_WIDTH = 560;
const MAX_HEIGHT = '88%';
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
type Dom = { querySelectorAll?: (s: string) => ArrayLike<{ focus: () => void }> };
type KeyEvent = { key?: string; shiftKey?: boolean; nativeEvent?: { key?: string }; preventDefault?: () => void };

/** The general container for a focused task: a titled card centred over a dimmed screen, or the whole screen (`size="full"`).
 *  Built on the core Modal. A visible Close button is always in the header (never gesture-only); the phone's back action,
 *  Escape on the web and a tap on the backdrop (unless turned off) also close it. Focus moves in on open, is trapped on the
 *  web, and goes back to the opener on close; the page behind stops scrolling on the web. The body scrolls and the footer
 *  stays put. For a yes/no decision use AlertDialog; for a short list of choices on a phone use BottomSheet. */
export function Modal({ visible, onClose, title, closeLabel = 'Close', children, footer, size = 'md', dismissOnBackdrop = true, testID }: ModalProps) {
  const { c, os, dark, extras, reduceMotion, text: type } = useTheme();
  const dialog = useRef<unknown>(null);
  const heading = useRef<unknown>(null);
  const web = os === 'web';

  useEffect(() => {
    if (!visible) return undefined;
    const restore = rememberOpener();
    const unlock = web ? lockBodyScroll() : undefined;
    focusInto(web ? dialog.current : heading.current);
    return () => { unlock?.(); restore(); };
  }, [visible, web]);

  if (!visible) return null;

  const id = testID ?? 'modal';
  const full = size === 'full';
  const corner = { borderRadius: full ? 0 : dialogRadius(os) };
  const surface = dark ? extras.overlay : c.surface;
  const onKeyDown = (e: KeyEvent) => {
    const k = e.nativeEvent?.key ?? e.key;
    if (k === 'Escape') { onClose(); return; }
    if (k !== 'Tab') return;
    const root = dialog.current as Dom | null;
    const items = Array.from(root?.querySelectorAll?.(FOCUSABLE) ?? []);
    const active = (globalThis as { document?: { activeElement?: unknown } }).document?.activeElement;
    const to = nextTabIndex(items.length, items.findIndex((n) => n === active), !!e.shiftKey);
    if (to === null) return;
    e.preventDefault?.();
    items[to]?.focus();
  };

  return (
    <CoreModal transparent visible animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        {/* The dimmed area. Not a second Close for screen readers: the visible Close button is the one. */}
        <View
          testID={`${id}-backdrop`}
          accessible={false}
          importantForAccessibility="no"
          onStartShouldSetResponder={() => dismissOnBackdrop}
          onResponderRelease={dismissOnBackdrop ? onClose : undefined}
          style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]}
        />
        <SafeAreaView edges={full ? ['top', 'bottom'] : []} style={full ? styles.fullWrap : styles.mdWrap} pointerEvents="box-none">
          <View
            ref={dialog as never}
            testID={testID}
            role="dialog"
            accessibilityViewIsModal
            aria-modal
            accessibilityLabel={title}
            {...(web ? { tabIndex: -1, onKeyDown } : {})}
            style={[full ? styles.full : styles.md, { backgroundColor: surface }, corner, web ? ({ outlineStyle: 'none' } as object) : null]}
          >
            <View style={styles.header}>
              <Text ref={heading as never} accessibilityRole="header" aria-level={2} style={[type('title3'), styles.title, { color: c.ink }]}>{title}</Text>
              <Button label={closeLabel} variant="quiet" onPress={onClose} />
            </View>
            <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">{children}</ScrollView>
            {footer ? <View style={[styles.footer, { borderTopColor: c.line }]}>{footer}</View> : null}
          </View>
        </SafeAreaView>
      </View>
    </CoreModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mdWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.lg },
  fullWrap: { flex: 1 },
  md: { width: '100%', maxWidth: MAX_WIDTH, maxHeight: MAX_HEIGHT, overflow: 'hidden', borderRadius: RADIUS.photo },
  full: { flex: 1, width: '100%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingLeft: SPACE.lg, paddingRight: SPACE.sm, paddingTop: SPACE.sm },
  title: { flex: 1 },
  body: { flexShrink: 1 },
  bodyContent: { padding: SPACE.lg, gap: SPACE.md },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, padding: SPACE.lg, gap: SPACE.sm },
});
