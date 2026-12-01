// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30.5 The in-kit month calendar behind DatePicker: month title, Previous and Next month buttons with words, a grid of day cells. Each cell says its full
// name ("Tuesday 3 March 2026"), the selected day is marked by a heavy ring and bold words as well as colour, and the keyboard moves a roving tab stop.
// Not exported from the package: DatePicker is the public piece.
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Txt } from '../../kit';
import { useTheme } from '../../theme';
import { RADIUS, SPACE } from '../../tokens';
import { isDayDisabled, isoAddDays, isoAddMonths, moveDay, spokenDate } from '../../../app-kit/dateMath';
import { isoDay, isoOf, monthGrid, monthTitle, parseIso, WEEKDAY_INITIALS } from '../../../app-kit/dayPicker';
import { focusNode } from './anchor';

/** Sizes in one place. */
const RING_SELECTED = 3;
const RING_TODAY = 1;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export interface CalendarGridProps {
  testID: string;
  /** The day that has the tab stop; its month is the month shown. */
  active: string;
  /** The chosen day. */
  selected: string;
  /** Today, as `YYYY-MM-DD`. */
  today: string;
  min?: Date | null;
  max?: Date | null;
  onActive: (iso: string) => void;
  onSelect: (iso: string) => void;
  onEscape: () => void;
  previousMonthLabel: string;
  nextMonthLabel: string;
}

type KeyEvent = { key?: string; shiftKey?: boolean; preventDefault?: () => void };

export function CalendarGrid({ testID, active, selected, today, min, max, onActive, onSelect, onEscape, previousMonthLabel, nextMonthLabel }: CalendarGridProps) {
  const { c, extras, minTarget } = useTheme();
  const cells = useRef<Record<string, unknown>>({});
  const first = useRef(true);
  const p = parseIso(active) ?? { year: 1970, month0: 0, day: 1 };
  const minIso = min ? isoOf(min) : undefined;
  const maxIso = max ? isoOf(max) : undefined;
  const clampIso = (iso: string) => (minIso && iso < minIso ? minIso : maxIso && iso > maxIso ? maxIso : iso);
  const prevMonthEnd = isoAddDays(isoDay(p.year, p.month0, 1), -1);
  const nextMonthStart = isoAddDays(isoDay(p.year, p.month0, 28), 4).slice(0, 8) + '01';
  const canPrev = !minIso || prevMonthEnd >= minIso;
  const canNext = !maxIso || nextMonthStart <= maxIso;

  // Focus follows the active day after a key moves it (not on first draw, so opening does not steal focus twice).
  useEffect(() => {
    if (first.current) { first.current = false; focusNode(cells.current[active], 'option'); return; }
    focusNode(cells.current[active], 'option');
  }, [active]);

  const onKeyDown = (e: KeyEvent) => {
    if (e.key === 'Escape') { e.preventDefault?.(); onEscape(); return; }
    const next = moveDay(active, e.key ?? '', !!e.shiftKey, minIso, maxIso);
    if (next) { e.preventDefault?.(); onActive(next); }
  };

  return (
    <View>
      <View accessibilityLiveRegion="polite">
        <Txt testID={`${testID}-month-title`} variant="headline" style={styles.title}>{monthTitle(p.year, p.month0)}</Txt>
      </View>
      <View style={styles.nav}>
        <View style={styles.navButton}>
          <Button testID={`${testID}-prev-month`} label={previousMonthLabel} variant="secondary" disabled={!canPrev} onPress={() => onActive(clampIso(isoAddMonths(active, -1)))} />
        </View>
        <View style={styles.navButton}>
          <Button testID={`${testID}-next-month`} label={nextMonthLabel} variant="secondary" disabled={!canNext} onPress={() => onActive(clampIso(isoAddMonths(active, 1)))} />
        </View>
      </View>
      <View style={styles.week} {...hidden}>
        {WEEKDAY_INITIALS.map((w, i) => (
          <View key={i} style={styles.cell}><Txt variant="footnote" tone="muted">{w}</Txt></View>
        ))}
      </View>
      <View testID={`${testID}-grid`} {...({ onKeyDown } as object)}>
        {monthGrid(p.year, p.month0).map((week, wi) => (
          <View key={wi} style={styles.week}>
            {week.map((day, di) => {
              if (day === null) return <View key={di} style={styles.cell} {...hidden} />;
              const iso = isoDay(p.year, p.month0, day);
              const isSelected = iso === selected;
              const isToday = iso === today;
              const off = isDayDisabled(iso, min, max);
              const spoken = `${spokenDate(iso)}${isToday ? ', today' : ''}`;
              const ink = isSelected ? c.accentInk : off ? c.muted : c.ink;
              return (
                <Pressable
                  key={iso}
                  ref={(n) => { cells.current[iso] = n; }}
                  testID={`${testID}-day-${iso}`}
                  accessibilityRole="button"
                  accessibilityLabel={spoken}
                  accessibilityState={{ selected: isSelected, disabled: off }}
                  disabled={off || undefined}
                  tabIndex={iso === active ? 0 : -1}
                  onPress={() => onSelect(iso)}
                  android_ripple={{ color: c.line }}
                  style={({ pressed }) => [
                    styles.cell, styles.day, { minHeight: minTarget },
                    isSelected ? { backgroundColor: c.accent, borderWidth: RING_SELECTED, borderColor: c.ink }
                      : isToday ? { borderWidth: RING_TODAY, borderColor: c.ink, backgroundColor: pressed ? extras.pressedFill : undefined }
                      : pressed ? { backgroundColor: extras.pressedFill } : null,
                  ]}
                >
                  <Txt variant="body" emphasized={isSelected} style={{ color: ink }}>{String(day)}</Txt>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: 'center', paddingVertical: SPACE.xs },
  nav: { flexDirection: 'row', gap: SPACE.sm, paddingBottom: SPACE.xs },
  navButton: { flex: 1 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  day: { borderRadius: RADIUS.small },
});
