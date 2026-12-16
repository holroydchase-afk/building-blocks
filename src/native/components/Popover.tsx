// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-19 Popover: a trigger opens a small panel of anything (words, a form, a picture). A BottomSheet on phones, a panel anchored
// to the trigger on the web and on tablets. It never depends on hover or touch-and-hold, and always has a visible Close.
import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
type ViewNode = React.ComponentRef<typeof View>;
import type { Icon } from '../IconProvider';
import { BottomSheet, Txt, useWebFocusRing, pressedStyle } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { AnchoredLayer } from './_internal/AnchoredLayer';
import { focusNode, measureAnchor, useAnchored, type Rect } from './_internal/anchor';
import { GlyphIcon } from './_internal/GlyphIcon';
import type { KeyEventLike } from './_internal/useListNav';

export interface PopoverProps {
  /** A function draws the trigger yourself (it gets whether the popover is open); an object draws a standard one. */
  trigger: ((open: boolean) => ReactNode) | { label: string; icon?: Icon };
  children?: ReactNode;
  /** The panel's visible heading and accessible name. */
  title?: string;
  /** The popover's name when it has no title: the sheet's name, and the trigger's name when you draw it yourself. */
  label?: string;
  closeLabel?: string;
  /** Which side of the trigger to try first. It flips when there is no room. */
  placement?: 'bottom' | 'top';
  /** Cannot be opened; the standard trigger reads and looks disabled. */
  disabled?: boolean;
  testID?: string;
}

const ICON_SIZE = 22;

export function Popover({ trigger, children, title, label, closeLabel = 'Close', placement = 'bottom', testID = 'popover', disabled = false }: PopoverProps) {
  const { c, os, minTarget } = useTheme();
  const anchored = useAnchored();
  const web = os === 'web';
  const [isOpen, setOpen] = useState(false);
  const [rect, setRect] = useState<Rect | null>(null);
  const [focused, setFocused] = useState(false);
  const node = useRef<ViewNode>(null);
  const panel = useRef<ViewNode>(null);
  const ring = useWebFocusRing(focused);

  const custom = typeof trigger === 'function';
  const triggerName = custom ? (label ?? 'Popover') : trigger.label;
  const name = title ?? label ?? triggerName;

  const show = () => {
    if (disabled) return;
    setOpen(true);
    measureAnchor(node.current, setRect);
  };
  const close = useCallback(() => {
    setOpen(false);
    if (anchored) focusNode(node.current, 'trigger');
  }, [anchored]);
  // Only Escape matters: a popover holds anything, so arrows and letters stay with what is inside.
  const onKeyDown = useCallback((e: KeyEventLike) => { if (e.key === 'Escape') { e.preventDefault?.(); close(); } }, [close]);

  // Focus enters the panel when it opens (the web), so Escape and Tab work from inside it.
  useEffect(() => {
    if (isOpen && anchored) focusNode(panel.current, 'panel');
  }, [isOpen, anchored]);

  const body = (
    <View ref={panel} tabIndex={-1} style={styles.body}>
      {title ? <Txt variant="headline" role="header">{title}</Txt> : null}
      {children}
    </View>
  );
  return (
    <View>
      <Pressable
        ref={node}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={triggerName}
        accessibilityState={{ expanded: isOpen, disabled }}
        // QA-R8-4: react-native-web drops accessibilityState, so the web gets aria-expanded itself. Phones keep accessibilityState.
        {...(web ? { 'aria-haspopup': 'dialog' as const, 'aria-expanded': isOpen } : null)}
        disabled={disabled || undefined}
        onPress={show}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: c.line }}
        style={({ pressed }) => [styles.trigger, { minHeight: minTarget, ...pressedStyle(os, pressed, { disabled }) }, ring]}
      >
        {custom ? trigger(isOpen) : (
          <>
            {trigger.icon ? <GlyphIcon icon={trigger.icon} color={disabled ? c.muted : c.accent} size={ICON_SIZE} /> : null}
            <Txt tone={disabled ? 'muted' : 'accent'} emphasized>{trigger.label}</Txt>
          </>
        )}
      </Pressable>
      {isOpen && !anchored ? <BottomSheet testID={`${testID}-sheet`} label={name} onClose={close} closeLabel={closeLabel}>{body}</BottomSheet> : null}
      {isOpen && anchored ? (
        <AnchoredLayer id={testID} anchor={rect} role="dialog" name={name} prefer={placement === 'top' ? 'above' : 'below'} onClose={close} onKeyDown={onKeyDown} closeLabel={closeLabel}>
          {body}
        </AnchoredLayer>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: SPACE.sm, paddingHorizontal: SPACE.md, borderRadius: RADIUS.medium },
  body: { gap: SPACE.sm, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm },
});
