// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CF-13..CF-22 Combobox: an editable field that filters a list of options by label as you type, and holds exactly one chosen
// option (free text is never accepted). On the web and in windows 768 wide or more the list is anchored under the field and
// focus stays in the input; on phones a BottomSheet holds a search input and the list. At most COMBOBOX_MAX_ROWS rows are drawn.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';
type ViewNode = React.ComponentRef<typeof View>;
import { BottomSheet, Field, noWebOutline, Txt, useErrorLink, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';
import { AnchoredLayer } from './_internal/AnchoredLayer';
import { focusNode, measureAnchor, useAnchored, type Rect } from './_internal/anchor';
import { useListNav, type KeyEventLike } from './_internal/useListNav';

export interface ComboboxOption { value: string; label: string; detail?: string; disabled?: boolean }
export interface ComboboxProps {
  /** The visible label above the field, and the field's accessible name. */
  label: string;
  /** The chosen option's value. A value that matches no option shows an empty field. */
  value: string;
  options: readonly ComboboxOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  /** Said in the list (and by the live region) when nothing matches. */
  emptyText?: string;
  /** What the live region says for a count, for example "3 results". */
  resultsLabel?: (count: number) => string;
  closeLabel?: string;
  /** The sheet's search input name on phones. */
  searchLabel?: string;
  /** Words under the field, announced as an alert; marks the field invalid. */
  error?: string;
  testID?: string;
}

/** The most rows drawn at once; the count still states the whole total. */
export const COMBOBOX_MAX_ROWS = 100;

/** Trimmed, case-insensitive, literal match on the label (never a pattern). Empty or blank shows everything. */
const filterOptions = (options: readonly ComboboxOption[], query: string): ComboboxOption[] => {
  const w = query.trim().toLowerCase();
  return w ? options.filter((o) => o.label.toLowerCase().includes(w)) : [...options];
};
const defaultResults = (n: number) => (n === 1 ? '1 result' : `${n} results`);
const CLEAR = 'transparent';
const CHECK = '✓';
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export function Combobox({
  label, value, options, onChange, placeholder, emptyText = 'No results', resultsLabel = defaultResults, closeLabel = 'Close',
  searchLabel = 'Search', error, testID = 'combobox',
}: ComboboxProps) {
  const { c, os, text: type, minTarget, extras } = useTheme();
  const anchored = useAnchored();
  const web = os === 'web';
  const [isOpen, setOpen] = useState(false);
  // null: not editing, the field shows the chosen label. A string: what the person has typed (kept after Escape closes the list).
  const [query, setQuery] = useState<string | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<ViewNode>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const ring = useWebFocusRing(focused);
  const link = useErrorLink(error);

  const matches = useMemo(() => filterOptions(options, query ?? ''), [options, query]);
  const shown = useMemo(() => matches.slice(0, COMBOBOX_MAX_ROWS), [matches]);
  const disabled = useMemo(() => shown.map((o) => !!o.disabled), [shown]);
  const labels = useMemo(() => shown.map((o) => o.label), [shown]);
  const current = options.find((o) => o.value === value);
  const firstEnabled = Math.max(0, disabled.indexOf(false));
  // The active row goes back to the first enabled row whenever the rows change (a new query or new options).
  const rowsKey = shown.map((o) => `${o.value}${o.disabled ? '!' : ''}`).join('\n');
  const [seenRows, setSeenRows] = useState(rowsKey);
  if (seenRows !== rowsKey) { setSeenRows(rowsKey); setActive(firstEnabled); }

  const close = useCallback(() => { setOpen(false); }, []);
  const restore = useCallback(() => { setOpen(false); setQuery(null); }, []);
  const open = () => { setOpen(true); measureAnchor(wrap.current, setRect); };
  const pick = useCallback((i: number) => {
    const o = shown[i];
    if (!o || o.disabled) return;
    if (o.value !== value) onChange(o.value);
    setOpen(false);
    setQuery(null);
    if (anchored) focusNode(input.current, 'trigger');
  }, [shown, value, onChange, anchored]);

  const nav = useListNav({ labels, disabled, active, setActive, onEnter: pick, onEscape: close, typing: false });
  const onKeyDown = (e: KeyEventLike) => {
    const k = e.key ?? '';
    if (isOpen) {
      if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === 'Escape') nav(e);
      return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault?.(); open(); } else if (k === 'Escape') { e.preventDefault?.(); setQuery(null); }
  };
  const typed = (q: string) => { setQuery(q); if (anchored) open(); };

  // Said only while the list is open, and its words only change when the count changes.
  const count = !isOpen ? '' : matches.length === 0 ? emptyText : resultsLabel(matches.length);
  // VoiceOver ignores live regions, so on iPhone the same words are also announced, once per change of count.
  useEffect(() => { if (count && os === 'ios') AccessibilityInfo.announceForAccessibility(count); }, [count, os]);
  const region = (
    <View testID={`${testID}-count`} accessibilityLiveRegion="polite" style={count ? styles.count : null}>
      {count ? <Txt variant="subheadline" tone="muted">{count}</Txt> : null}
    </View>
  );
  const box: TextStyle = os === 'android'
    ? { borderWidth: 1, borderColor: c.muted, backgroundColor: CLEAR, borderRadius: RADIUS.small }
    : { borderWidth: 0, backgroundColor: c.fill, borderRadius: RADIUS.medium };
  const bad: TextStyle | null = error ? { borderWidth: 2, borderColor: c.dangerText } : null;
  const activeId = isOpen && anchored && shown[active] ? `${testID}-option-${shown[active]?.value}` : undefined;

  const list = (
    <>
      {shown.map((o, i) => {
        const selected = o.value === value;
        const on = anchored && i === active;
        const id = `${testID}-option-${o.value}`;
        return (
          <Pressable
            key={o.value}
            testID={id}
            nativeID={id}
            accessibilityRole="radio"
            {...(web ? { role: 'option' as const, 'aria-selected': selected, onMouseDown: (e: { preventDefault?: () => void }) => e.preventDefault?.() } : null)}
            accessibilityLabel={o.detail ? `${o.label}, ${o.detail}` : o.label}
            accessibilityState={{ selected, disabled: !!o.disabled }}
            disabled={o.disabled || undefined}
            // Focus stays in the input; rows are never tab stops.
            tabIndex={-1}
            onPress={() => pick(i)}
            android_ripple={{ color: c.line }}
            style={({ pressed }) => [
              styles.row, { minHeight: minTarget }, web ? { borderWidth: FOCUS.width, borderColor: on ? extras.focusRing : CLEAR, borderRadius: RADIUS.small } : null,
              selected ? { backgroundColor: c.accentSoft } : on ? { backgroundColor: extras.hoverFill } : pressed ? { backgroundColor: extras.pressedFill } : null,
            ]}
          >
            <View style={styles.words}>
              <Txt emphasized={selected} tone={o.disabled ? 'muted' : 'ink'}>{o.label}</Txt>
              {o.detail ? <Txt variant="subheadline" tone="muted">{o.detail}</Txt> : null}
            </View>
            {selected ? <Text {...hidden} style={[styles.mark, { color: c.accent }]}>{CHECK}</Text> : null}
          </Pressable>
        );
      })}
    </>
  );

  return (
    <View style={styles.wrap}>
      <Txt variant="headline">{label}</Txt>
      <View ref={wrap}>
        <TextInput
          ref={input}
          testID={testID}
          accessibilityRole="combobox"
          accessibilityLabel={label}
          accessibilityState={{ expanded: isOpen }}
          {...link.input}
          {...(web ? { role: 'combobox' as const, 'aria-expanded': isOpen, 'aria-controls': isOpen ? `${testID}-list` : undefined, 'aria-autocomplete': 'list' as const } : null)}
          {...(activeId ? { 'aria-activedescendant': activeId } : null)}
          value={anchored ? (query ?? current?.label ?? '') : (current?.label ?? '')}
          placeholder={placeholder}
          placeholderTextColor={c.muted}
          // On a phone the field opens the sheet; the keyboard belongs to the sheet's search input, not to this field.
          {...(anchored ? { onChangeText: typed } : { onPress: open, showSoftInputOnFocus: false })}
          {...({ onKeyDown } as object)}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); if (anchored) restore(); }}
          style={[styles.input, { minHeight: minTarget + 12 }, type('body') as TextStyle, { color: c.ink }, box, ring, bad, noWebOutline()]}
        />
        {anchored ? region : null}
      </View>
      {error ? (
        <View {...link.alert} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Txt variant="subheadline" tone="danger">{error}</Txt>
        </View>
      ) : null}
      {isOpen && !anchored ? (
        <BottomSheet testID={`${testID}-sheet`} label={label} onClose={restore} closeLabel={closeLabel}>
          <Field label={searchLabel} value={query ?? ''} onChangeText={setQuery} testID={`${testID}-search`} />
          {region}
          {list}
        </BottomSheet>
      ) : null}
      {isOpen && anchored ? (
        <AnchoredLayer id={testID} anchor={rect} role="listbox" onClose={restore} onKeyDown={onKeyDown} closeLabel={closeLabel}>
          {list}
        </AnchoredLayer>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.xs },
  input: { paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm },
  count: { paddingHorizontal: SPACE.md, paddingVertical: SPACE.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm },
  words: { flex: 1 },
  mark: { fontSize: 20, fontWeight: '700' },
});
