// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-1 Select: a field-looking button that shows the current choice and opens a list. A BottomSheet on phones, an anchored
// list on the web and on tablets. Single choice, closes on pick, Close always visible.
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
type ViewNode = React.ComponentRef<typeof View>;
import { BottomSheet, Field, Txt, pressedStyle, useErrorLink, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';
import { AnchoredLayer } from './_internal/AnchoredLayer';
import { focusNode, measureAnchor, useAnchored, type Rect } from './_internal/anchor';
import { useListNav } from './_internal/useListNav';

export interface SelectOption { value: string; label: string; detail?: string; disabled?: boolean }
export interface SelectProps {
  /** The visible label above the trigger, and the list's name. */
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  /** Words under the trigger, announced as an alert; marks the trigger invalid. */
  error?: string;
  /** Cannot be opened; reads and looks disabled. */
  disabled?: boolean;
  /** A search Field above the list that filters by label and announces how many are left. */
  searchable?: boolean;
  closeLabel?: string;
  searchLabel?: string;
  /** What the count says after a search, for example "3 results". */
  resultsLabel?: (count: number) => string;
  testID?: string;
}

const filterOptions = (options: SelectOption[], query: string): SelectOption[] => {
  const w = query.trim().toLowerCase();
  return w ? options.filter((o) => o.label.toLowerCase().includes(w)) : options;
};
const defaultResults = (n: number) => (n === 1 ? '1 result' : `${n} results`);
const CLEAR = 'transparent';
const CHEVRON = '▾';
const CHECK = '✓';
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export function Select({
  label, value, options, onChange, placeholder = 'Choose', error, disabled = false, searchable = false, closeLabel = 'Close', searchLabel = 'Search',
  resultsLabel = defaultResults, testID = 'select',
}: SelectProps) {
  const { c, os, minTarget, extras } = useTheme();
  const anchored = useAnchored();
  const web = os === 'web';
  const [isOpen, setOpen] = useState(false);
  const listId = `${useId()}-list`;
  const [query, setQuery] = useState('');
  const [rect, setRect] = useState<Rect | null>(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const trigger = useRef<ViewNode>(null);
  const layer = useRef<ViewNode>(null);
  const rows = useRef<Record<number, ViewNode | null>>({});
  const ring = useWebFocusRing(focused);

  const shown = useMemo(() => filterOptions(options, query), [options, query]);
  const labels = useMemo(() => shown.map((o) => o.label), [shown]);
  const rowOff = useMemo(() => shown.map((o) => !!o.disabled), [shown]);
  const current = options.find((o) => o.value === value);
  const shownWord = current ? current.label : placeholder;

  const startIndex = (list: SelectOption[]) => {
    const chosen = list.findIndex((o) => o.value === value && !o.disabled);
    return chosen >= 0 ? chosen : Math.max(0, list.findIndex((o) => !o.disabled));
  };
  const show = () => {
    if (disabled) return;
    setQuery('');
    setActive(startIndex(options));
    setOpen(true);
    measureAnchor(trigger.current, setRect);
  };
  // The active row follows the filter, so Enter after a search picks the first match.
  const search = (q: string) => { setQuery(q); setActive(startIndex(filterOptions(options, q))); };
  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    if (anchored) focusNode(trigger.current, 'trigger');
  }, [anchored]);
  const pick = useCallback((i: number) => {
    const o = shown[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    close();
  }, [shown, onChange, close]);

  // Focus enters the list when it opens (the search field, or the chosen row) and follows the active row on the web.
  useEffect(() => {
    if (!isOpen || !anchored) return;
    if (searchable) focusNode(layer.current, 'search');
    else focusNode(rows.current[active], 'option');
  }, [isOpen, anchored, searchable, active]);

  const onKeyDown = useListNav({ labels, disabled: rowOff, active, setActive, onEnter: pick, onEscape: close, typing: !searchable });

  const box: TextStyle = os === 'android'
    ? { borderWidth: 1, borderColor: c.muted, backgroundColor: 'transparent', borderRadius: RADIUS.small }
    : { borderWidth: 0, backgroundColor: c.fill, borderRadius: RADIUS.medium };
  const link = useErrorLink(error);
  const off: TextStyle | null = disabled ? { backgroundColor: os === 'android' ? 'transparent' : extras.disabledFill } : null;
  const bad: TextStyle | null = error ? { borderWidth: 2, borderColor: c.dangerText } : null;

  const list = (
    <>
      {searchable ? (
        <View style={styles.search}>
          <Field label={searchLabel} value={query} onChangeText={search} testID={`${testID}-search`} autoFocus={anchored} />
          <View testID={`${testID}-count`} accessibilityLiveRegion="polite">
            <Txt variant="subheadline" tone="muted">{resultsLabel(shown.length)}</Txt>
          </View>
        </View>
      ) : null}
      {shown.map((o, i) => {
        const selected = o.value === value;
        const on = anchored && i === active;
        return (
          <Pressable
            key={o.value}
            ref={(n) => { rows.current[i] = n; }}
            testID={`${testID}-option-${o.value}`}
            accessibilityRole="radio"
            {...(web ? { role: 'option' as const, 'aria-selected': selected } : null)}
            accessibilityLabel={o.detail ? `${o.label}, ${o.detail}` : o.label}
            accessibilityState={{ selected, disabled: !!o.disabled }}
            disabled={o.disabled || undefined}
            tabIndex={on ? 0 : -1}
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
            {selected ? <Text testID={`${testID}-option-${o.value}-mark`} {...hidden} style={[styles.mark, { color: c.accent }]}>{CHECK}</Text> : null}
          </Pressable>
        );
      })}
    </>
  );

  return (
    <View style={styles.wrap}>
      <Txt variant="headline">{label}</Txt>
      <Pressable
        ref={trigger}
        testID={testID}
        accessibilityRole={web ? 'combobox' : 'button'}
        // QA-R13: on the web the open state is aria-expanded's alone (the combobox pattern keeps state out of the name), so the
        // web name is "Label, choice". Phones keep the word in the name.
        accessibilityLabel={web ? `${label}, ${shownWord}` : `${label}, ${shownWord}, ${isOpen ? 'expanded' : 'collapsed'}`}
        accessibilityState={{ expanded: isOpen, disabled }}
        // QA-R8-3: react-native-web drops accessibilityState, so the web combobox gets aria-expanded itself. Phones keep accessibilityState.
        {...(web ? { 'aria-expanded': isOpen } : null)}
        // A11Y-AXE-55: an open combobox names the listbox it controls (WAI-ARIA 1.2 combobox: aria-controls is required while expanded).
        {...(web && isOpen && anchored ? { 'aria-controls': listId } : null)}
        {...link.input}
        disabled={disabled || undefined}
        onPress={show}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...({ onKeyDown: (e: { key?: string; preventDefault?: () => void }) => { if (web && !isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault?.(); show(); } } } as object)}
        android_ripple={{ color: c.line }}
        style={({ pressed }) => [styles.trigger, { minHeight: minTarget, ...pressedStyle(os, pressed, { disabled }) }, box, off, ring, bad]}
      >
        <Txt tone={current && !disabled ? 'ink' : 'muted'} style={styles.value}>{shownWord}</Txt>
        <Text {...hidden} style={[styles.chevron, { color: c.muted }]}>{CHEVRON}</Text>
      </Pressable>
      {error ? (
        <View {...link.alert} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Txt variant="subheadline" tone="danger">{error}</Txt>
        </View>
      ) : null}
      {isOpen && !anchored ? (
        <BottomSheet testID={`${testID}-sheet`} label={label} onClose={close} closeLabel={closeLabel}>{list}</BottomSheet>
      ) : null}
      {isOpen && anchored ? (
        <AnchoredLayer id={testID} anchor={rect} role="listbox" name={label} listId={listId} onClose={close} onKeyDown={onKeyDown} closeLabel={closeLabel}>
          <View ref={layer}>{list}</View>
        </AnchoredLayer>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.xs },
  trigger: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm },
  value: { flex: 1 },
  chevron: { fontSize: 16 },
  search: { paddingHorizontal: SPACE.md, gap: SPACE.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm },
  words: { flex: 1 },
  mark: { fontSize: 20, fontWeight: '700' },
});
