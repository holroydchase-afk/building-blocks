// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-3 StepScale: an ordered ladder of numbered, described levels where one is picked (or just shown, when read-only).
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { pressedStyle, Txt } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';
import { focusInto } from './_internal/focus';
import { selectedIndex, stepName, stepNavTarget, tabStop } from './_internal/stepMath';

/** Sizes a preset might raise, in one place. */
const BADGE = 32;
const EDGE = 1;
const CLEAR = 'transparent';
const EDGE_ON = 2;
const CHECK = '✓';
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export interface StepScaleStep { key: string; label: string; description?: string }
export interface StepScaleProps {
  /** Names the group; also drawn above the rows. */
  label: string;
  /** In order. The number drawn and spoken is the position, 1-based. */
  steps: StepScaleStep[];
  /** The key of the selected step. Unknown or missing selects nothing. */
  value?: string;
  /** Called with the key of a step that is pressed (or reached by arrow keys). Not called for the selected one. */
  onChange?: (key: string) => void;
  /** Shows the scale without letting it change: normal contrast, not pressable, the selected row still announced. */
  readOnly?: boolean;
  /** Cannot be changed and looks dimmed. Wins over `readOnly`. */
  disabled?: boolean;
  testID?: string;
}

interface KeyEvent { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }
interface RowProps {
  step: StepScaleStep; n: number; selected: boolean; mode: 'live' | 'readOnly' | 'disabled'; tab: 0 | -1;
  pick: () => void; onKey?: (e: KeyEvent) => void; setRef: (node: unknown) => void; testID?: string; sub: (s: string) => string | undefined;
}

function Row({ step, n, selected, mode, tab, pick, onKey, setRef, sub }: RowProps) {
  const { c, extras, minTarget, os } = useTheme();
  const [focused, setFocused] = useState(false);
  // A11Y-FIX-8: the selected row's edge is already the accent, often the same colour as the focus ring, so a focused row
  // also draws an outline FOCUS.offset outside its edge in the focus-ring colour (3:1 on the page and surface). The edge
  // keeps its own width, so focusing never changes the row's size. Web only; phones keep their own focus look.
  const ring = os === 'web' && focused
    ? ({ borderColor: extras.focusRing, outlineStyle: 'solid', outlineWidth: FOCUS.width, outlineOffset: FOCUS.offset, outlineColor: extras.focusRing } as ViewStyle)
    : null;
  const off = mode === 'disabled';
  const ink = off ? extras.disabledInk : c.ink;
  const muted = off ? extras.disabledInk : c.muted;
  const look = {
    minHeight: minTarget,
    borderColor: selected ? c.accent : c.tabLine,
    borderWidth: selected ? EDGE_ON : EDGE,
    backgroundColor: off ? extras.disabledFill : selected ? c.accentSoft : CLEAR,
  };
  const body = (
    <>
      <View testID={sub(`badge-${step.key}`)} {...hidden} style={[styles.badge, { backgroundColor: selected ? c.accent : CLEAR, borderColor: selected ? c.accent : c.tabLine }]}>
        <Txt variant="subheadline" emphasized style={{ color: off ? extras.disabledInk : selected ? c.accentInk : c.ink }}>{String(n)}</Txt>
      </View>
      <View style={styles.words}>
        <Txt testID={sub(`label-${step.key}`)} variant="headline" style={[{ color: ink }, selected ? styles.bold : null]}>{step.label}</Txt>
        {step.description ? <Txt testID={sub(`desc-${step.key}`)} variant="subheadline" style={{ color: muted }}>{step.description}</Txt> : null}
      </View>
      {selected ? <View testID={sub(`check-${step.key}`)} {...hidden}><Txt variant="headline" style={{ color: ink }}>{CHECK}</Txt></View> : null}
    </>
  );
  const name = stepName(n, step.label, step.description);
  if (mode === 'readOnly') {
    // A11Y-P2-3: react-native-web drops accessibilityState, and a radiogroup must own radios, so on the web a read-only row is a
    // radio with aria-checked (the group says aria-readonly). It has no press. QA-R18: the APG read-only radio group stays
    // focusable, so the checked row (else the first) is the one Tab stop and the others -1 (react-native-web makes every
    // radio a Tab stop by default); the arrows, Home and End move focus only (onKey), and a focused row draws the web
    // focus outline. Phones keep a plain row that says selected.
    const web = os === 'web'
      ? { accessibilityRole: 'radio' as const, 'aria-checked': selected, tabIndex: tab, ref: setRef as never, onKeyDown: onKey, onFocus: () => setFocused(true), onBlur: () => setFocused(false) }
      : null;
    return (
      <View testID={sub(`row-${step.key}`)} accessible accessibilityLabel={name} accessibilityState={{ selected }} {...web} style={[styles.row, look, ring]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      ref={setRef as never}
      testID={sub(`row-${step.key}`)}
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: selected, disabled: off }}
      aria-checked={selected}
      disabled={off || undefined}
      onPress={pick}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(os === 'web' ? { tabIndex: tab, onKeyDown: off ? undefined : onKey } : null)}
      android_ripple={{ color: c.tabLine }}
      style={({ pressed }) => [styles.row, look, pressedStyle(os, pressed, { disabled: off }), ring]}
    >
      {body}
    </Pressable>
  );
}

export function StepScale({ label, steps, value, onChange, readOnly = false, disabled = false, testID }: StepScaleProps) {
  const { os } = useTheme();
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const nodes = useRef<unknown[]>([]);
  const current = selectedIndex(steps, value);
  const stop = tabStop(steps, value);
  const mode = disabled ? 'disabled' : readOnly ? 'readOnly' : 'live';
  const choose = (i: number) => {
    const key = steps[i]?.key;
    if (key !== undefined && key !== value) onChange?.(key);
  };
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} {...(os === 'web' && mode === 'readOnly' ? { 'aria-readonly': true } : null)} style={styles.root}>
      <Txt variant="headline">{label}</Txt>
      {steps.map((step, i) => (
        <Row
          key={step.key}
          step={step}
          n={i + 1}
          selected={i === current}
          mode={mode}
          tab={i === stop ? 0 : -1}
          testID={testID}
          sub={sub}
          pick={() => choose(i)}
          setRef={(node) => { nodes.current[i] = node; }}
          onKey={(e) => {
            const target = stepNavTarget(e.key ?? e.nativeEvent?.key ?? '', i, steps.length);
            if (target === null) return;
            e.preventDefault?.();
            // QA-R18: read-only moves focus only; the value never changes from the keyboard.
            if (mode !== 'readOnly') choose(target);
            focusInto(nodes.current[target]);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', gap: SPACE.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingVertical: SPACE.sm, paddingHorizontal: SPACE.md, borderRadius: RADIUS.medium },
  badge: { width: BADGE, height: BADGE, borderRadius: RADIUS.pill, borderWidth: EDGE, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: SPACE.xs },
  bold: { fontWeight: '700' },
});
