// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-29 StickySectionList: a list in titled sections whose headers stay at the top while their section scrolls.
import React, { type ReactElement } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { Txt } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

const styles = StyleSheet.create({
  header: { paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm },
});

export interface StickySection<T> { key: string; title: string; data: readonly T[] }
export interface StickySectionListProps<T> {
  sections: readonly StickySection<T>[];
  renderItem: (info: { item: T; index: number; section: StickySection<T> }) => ReactElement | null;
  keyExtractor: (item: T, index: number) => string;
  /** Headers stay at the top while their section scrolls. Default true. */
  stickyHeaders?: boolean;
  testID?: string;
}

export function StickySectionList<T>({ sections, renderItem, keyExtractor, stickyHeaders = true, testID }: StickySectionListProps<T>) {
  const { c, os } = useTheme();
  const shown = sections.filter((s) => s.data.length > 0);
  // A11Y-P2-5: on the web a list may own only list items, so each row and each section header sits inside one. Phones keep the
  // rows and headers as they were. A row the app draws as nothing (null) gets no list item, so the count stays right.
  const item = (key: string | undefined, child: ReactElement | null) =>
    os === 'web' && child !== null ? <View testID={key} role="listitem">{child}</View> : child;
  return (
    <SectionList<T, StickySection<T>>
      testID={testID}
      accessibilityRole="list"
      // A11Y-AXE-56: on the web the list scrolls on its own, so it is a Tab stop and the arrow keys can scroll it (WCAG 2.1.1).
      {...(os === 'web' ? { focusable: true } : null)}
      sections={shown as StickySection<T>[]}
      keyExtractor={keyExtractor}
      renderItem={({ item: row, index, section }) => item(undefined, renderItem({ item: row, index, section }))}
      stickySectionHeadersEnabled={stickyHeaders}
      renderSectionHeader={({ section }) => item(testID ? `${testID}-headeritem-${section.key}` : undefined, (
        // A solid page color, so rows scrolling underneath never show through.
        <View testID={testID ? `${testID}-header-${section.key}` : undefined} style={[styles.header, { backgroundColor: c.bg }]}>
          <Txt variant="headline" role="header">{section.title}</Txt>
        </View>
      ))}
    />
  );
}
