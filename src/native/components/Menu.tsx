// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-11 Menu: the action popup. A trigger opens a list of actions: a BottomSheet on phones, an anchored panel on the web and
// on tablets. It closes after an item; a danger item is drawn in dangerText. (MenuRow is a list row, not a popup.)
import React, { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
type ViewNode = React.ComponentRef<typeof View>;
import type { Icon } from '../IconProvider';
import { BottomSheet, Txt, useWebFocusRing, pressedStyle } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';
import { Divider } from './Divider';
import { AnchoredLayer } from './_internal/AnchoredLayer';
import { focusNode, measureAnchor, useAnchored, type Rect } from './_internal/anchor';
import { GlyphIcon } from './_internal/GlyphIcon';
import { useListNav } from './_internal/useListNav';

export interface MenuItem { label: string; icon?: Icon; onPress: () => void; tone?: 'danger'; disabled?: boolean }
export interface MenuProps {
  /** A function draws the trigger yourself (it gets whether the menu is open); an object draws a standard one. */
  trigger: ((open: boolean) => ReactNode) | { label: string; icon?: Icon };
  items: (MenuItem | 'separator')[];
  /** The menu's name: the sheet's name, and the trigger's name when you draw it yourself. */
  label?: string;
  closeLabel?: string;
  /** Cannot be opened; the standard trigger reads and looks disabled. */
  disabled?: boolean;
  testID?: string;
  /** Start open (a story or a test that must show the list; a person opens it by tapping the trigger). */
  defaultOpen?: boolean;
  /** Controlled: whether the menu is open. With it, the menu opens and closes only through `onOpenChange`. */
  open?: boolean;
  /** Called when the menu asks to open or close (a tap, Escape, a choice, the scrim). */
  onOpenChange?: (open: boolean) => void;
  /** Words above the list, not part of it (who is signed in). Not a button and not reached by the arrow keys. */
  header?: ReactNode;
  /** The trigger's spoken hint. Default "menu". */
  triggerHint?: string;
}

const ICON_SIZE = 22;
const CLEAR = 'transparent';

export function Menu({ trigger, items, label, closeLabel = 'Close', testID = 'menu', defaultOpen = false, disabled = false, open, onOpenChange, header, triggerHint = 'menu' }: MenuProps) {
  const { c, os, minTarget, extras } = useTheme();
  const anchored = useAnchored();
  const web = os === 'web';
  const [innerOpen, setInnerOpen] = useState(defaultOpen && !disabled);
  const isOpen = open ?? innerOpen;
  const setOpen = useCallback((next: boolean) => {
    if (open === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  }, [open, onOpenChange]);
  const [rect, setRect] = useState<Rect | null>(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const node = useRef<ViewNode>(null);
  const rows = useRef<Record<number, ViewNode | null>>({});
  const ring = useWebFocusRing(focused);

  const custom = typeof trigger === 'function';
  const name = label ?? (custom ? 'Menu' : trigger.label);
  const triggerName = custom ? name : trigger.label;
  // Separators count as rows that cannot be reached, so an index is an index into `items`.
  const labels = useMemo(() => items.map((it) => (it === 'separator' ? '' : it.label)), [items]);
  const rowOff = useMemo(() => items.map((it) => it === 'separator' || !!it.disabled), [items]);

  const show = () => {
    if (disabled) return;
    setActive(Math.max(0, rowOff.indexOf(false)));
    setOpen(true);
    measureAnchor(node.current, setRect);
  };
  const close = useCallback(() => {
    setOpen(false);
    if (anchored) focusNode(node.current, 'trigger');
  }, [anchored, setOpen]);
  const run = useCallback((i: number) => {
    const it = items[i];
    if (!it || it === 'separator' || it.disabled) return;
    it.onPress();
    close();
  }, [items, close]);

  useEffect(() => { if (defaultOpen && !disabled) measureAnchor(node.current, setRect); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once on mount
  useEffect(() => {
    if (isOpen && anchored) focusNode(rows.current[active], 'option');
  }, [isOpen, anchored, active]);

  const onKeyDown = useListNav({ labels, disabled: rowOff, active, setActive, onEnter: run, onEscape: close });

  const list = items.map((it, i) => {
    if (it === 'separator') {
      return <View key={`sep-${i}`} style={styles.line}><Divider testID={`${testID}-separator-${i}`} /></View>;
    }
    const on = anchored && i === active;
    return (
      <Pressable
        key={`item-${i}`}
        ref={(n) => { rows.current[i] = n; }}
        testID={`${testID}-item-${i}`}
        accessibilityRole={web ? 'menuitem' : 'button'}
        accessibilityLabel={it.label}
        accessibilityState={{ disabled: !!it.disabled }}
        disabled={it.disabled || undefined}
        tabIndex={on ? 0 : -1}
        onPress={() => run(i)}
        android_ripple={{ color: c.line }}
        style={({ pressed }) => [styles.row, { minHeight: minTarget }, web ? { borderWidth: FOCUS.width, borderColor: on ? extras.focusRing : CLEAR, borderRadius: RADIUS.small } : null, on ? { backgroundColor: extras.hoverFill } : pressed ? { backgroundColor: extras.pressedFill } : null]}
      >
        {it.icon ? <GlyphIcon icon={it.icon} color={it.tone === 'danger' ? c.dangerText : c.ink} size={ICON_SIZE} /> : null}
        <Txt tone={it.disabled ? 'muted' : it.tone === 'danger' ? 'danger' : 'ink'}>{it.label}</Txt>
      </Pressable>
    );
  });

  return (
    <View>
      <Pressable
        ref={node}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={triggerName}
        accessibilityHint={triggerHint}
        accessibilityState={{ expanded: isOpen, disabled }}
        // QA-R8-2: react-native-web drops accessibilityState, so the web gets aria-expanded itself. Phones keep accessibilityState.
        {...(web ? { 'aria-haspopup': 'menu' as const, 'aria-expanded': isOpen } : null)}
        disabled={disabled || undefined}
        onPress={show}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...({ onKeyDown: (e: { key?: string; preventDefault?: () => void }) => { if (web && !isOpen && e.key === 'ArrowDown') { e.preventDefault?.(); show(); } } } as object)}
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
      {isOpen && !anchored ? <BottomSheet testID={`${testID}-sheet`} label={name} onClose={close} closeLabel={closeLabel}>{header}{list}</BottomSheet> : null}
      {isOpen && anchored ? (
        <AnchoredLayer id={testID} anchor={rect} role="menu" onClose={close} onKeyDown={onKeyDown} closeLabel={closeLabel}>{header}{list}</AnchoredLayer>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: SPACE.sm, paddingHorizontal: SPACE.md, borderRadius: RADIUS.medium },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm },
  line: { marginVertical: SPACE.xs },
});
