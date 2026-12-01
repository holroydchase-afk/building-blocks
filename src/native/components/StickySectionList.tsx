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
  const { c } = useTheme();
  const shown = sections.filter((s) => s.data.length > 0);
  return (
    <SectionList<T, StickySection<T>>
      testID={testID}
      accessibilityRole="list"
      sections={shown as StickySection<T>[]}
      keyExtractor={keyExtractor}
      renderItem={({ item, index, section }) => renderItem({ item, index, section })}
      stickySectionHeadersEnabled={stickyHeaders}
      renderSectionHeader={({ section }) => (
        // A solid page color, so rows scrolling underneath never show through.
        <View testID={testID ? `${testID}-header-${section.key}` : undefined} style={[styles.header, { backgroundColor: c.bg }]}>
          <Txt variant="headline" role="header">{section.title}</Txt>
        </View>
      )}
    />
  );
}
