// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-13 Accordion: a stack of headers that each open a body of content.
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

/** Sizes a preset might raise, in one place. */
const CHEVRON_SIZE = 10;
const CHEVRON_EDGE = 2;

export interface AccordionItem {
  key: string;
  /** Drawn on the header and spoken as its name. */
  title: string;
  children: ReactNode;
  /** A muted line under the title. */
  detail?: string;
}
export interface AccordionProps {
  items: AccordionItem[];
  /** Let several items stay open at once. Default: opening one closes the others. */
  multiple?: boolean;
  /** Keys open on first render (only the first counts unless `multiple`). */
  defaultOpen?: string[];
  testID?: string;
}

interface KeyEvent { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }
interface Focusable { focus?: () => void }

export function Accordion({ items, multiple = false, defaultOpen, testID }: AccordionProps) {
  const [open, setOpen] = useState<string[]>(() => {
    const known = (defaultOpen ?? []).filter((k) => items.some((i) => i.key === k));
    return multiple ? known : known.slice(0, 1);
  });
  const [touched, setTouched] = useState(false); // opening animates only once a person has toggled something
  const refs = useRef(new Map<string, Focusable | null>());
  const toggle = (key: string) => { setTouched(true); setOpen((now) => (now.includes(key) ? now.filter((k) => k !== key) : multiple ? [...now, key] : [key])); };
  const move = (to: number) => refs.current.get(items[(to + items.length) % items.length]?.key ?? '')?.focus?.();
  const suffix = (s: string, key: string) => (testID ? `${testID}-${s}-${key}` : undefined);
  return (
    <View testID={testID}>
      {items.map((item, i) => (
        <Section
          key={item.key}
          item={item}
          open={open.includes(item.key)}
          animate={touched}
          onToggle={() => toggle(item.key)}
          onKey={(k) => {
            const to = k === 'ArrowDown' ? i + 1 : k === 'ArrowUp' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? items.length - 1 : null;
            if (to === null) return false;
            move(to);
            return true;
          }}
          setRef={(r) => { refs.current.set(item.key, r); }}
          headerID={suffix('header', item.key)}
          bodyID={suffix('body', item.key)}
          chevronID={suffix('chevron', item.key)}
        />
      ))}
    </View>
  );
}

function Section({ item, open, animate, onToggle, onKey, setRef, headerID, bodyID, chevronID }: {
  item: AccordionItem; open: boolean; animate: boolean; onToggle: () => void; onKey: (key: string) => boolean;
  setRef: (r: Focusable | null) => void; headerID?: string; bodyID?: string; chevronID?: string;
}) {
  const { c, os, minTarget, reduceMotion, motion } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const [turn] = useState(() => new Animated.Value(open ? 1 : 0));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduceMotion) { turn.setValue(open ? 1 : 0); return; }
    Animated.timing(turn, { toValue: open ? 1 : 0, duration: motion('fast').duration, useNativeDriver: os !== 'web' }).start();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const keys = os === 'web'
    ? { onKeyDown: (e: KeyEvent) => { if (onKey(e.key ?? e.nativeEvent?.key ?? '')) e.preventDefault?.(); } }
    : null;
  return (
    <View>
      <Pressable
        ref={setRef as never}
        testID={headerID}
        accessibilityRole="button"
        accessibilityLabel={item.title}
        accessibilityState={{ expanded: open }}
        // QA-R8-1: react-native-web drops accessibilityState, so the web gets aria-expanded itself. Phones keep accessibilityState.
        {...(os === 'web' ? { 'aria-expanded': open } : null)}
        {...keys}
        onPress={onToggle}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={({ pressed }) => [styles.header, { minHeight: minTarget }, ring, pressed ? { backgroundColor: c.fill } : null]}
      >
        <View style={styles.titles}>
          <Txt variant="body">{item.title}</Txt>
          {item.detail ? <Txt variant="subheadline" tone="muted">{item.detail}</Txt> : null}
        </View>
        <Animated.View
          testID={chevronID}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden
          style={[styles.chevron, { borderColor: c.muted, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['45deg', '225deg'] }) }] }]}
        />
      </Pressable>
      {open ? <Body testID={bodyID} title={item.title} inset={typeof ring?.borderWidth === 'number' ? ring.borderWidth : 0} animate={animate && !reduceMotion} duration={motion('base').duration}>{item.children}</Body> : null}
    </View>
  );
}

/** The open content. While it opens (never on first render, never with Reduce Motion) its height grows from 0 to the
 *  measured height; once settled it is a plain view, so large text can never clip. */
/** `inset` is the header's web focus-ring edge, so the body's words start where the header's words do. */
function Body({ testID, title, inset, animate, duration, children }: { testID?: string; title: string; inset: number; animate: boolean; duration: number; children: ReactNode }) {
  const [settled, setSettled] = useState(!animate);
  const [height] = useState(() => new Animated.Value(0));
  const [measured, setMeasured] = useState<number | null>(null);
  useEffect(() => {
    if (settled || measured === null) return;
    Animated.timing(height, { toValue: measured, duration, useNativeDriver: false }).start(() => setSettled(true));
  }, [measured]); // eslint-disable-line react-hooks/exhaustive-deps
  const region = { role: 'region', accessibilityLabel: title } as const;
  if (settled) return <View testID={testID} {...region} style={[styles.body, { paddingStart: inset }]}>{children}</View>;
  return (
    <Animated.View testID={testID} {...region} style={[styles.clip, { height }]}>
      <View style={styles.measure} onLayout={(e) => setMeasured(e.nativeEvent.layout.height)}>
        <View style={[styles.body, { paddingStart: inset }]}>{children}</View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.md, paddingVertical: SPACE.sm },
  titles: { flex: 1, gap: SPACE.xs },
  chevron: { width: CHEVRON_SIZE, height: CHEVRON_SIZE, borderRightWidth: CHEVRON_EDGE, borderBottomWidth: CHEVRON_EDGE },
  body: { paddingBottom: SPACE.md },
  clip: { overflow: 'hidden' },
  measure: { position: 'absolute', left: 0, right: 0, top: 0 },
});
