// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-29.1..CG-29.3 StickySectionList (SPEC-COMPONENT-GAPS batch P10). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// StickySectionList<T>({ sections: { key, title, data: T[] }[], renderItem({ item, index, section }), keyExtractor(item, index), stickyHeaders? = true, testID? }).
//   Wraps core SectionList (testID `${testID}`, accessibilityRole "list", stickySectionHeadersEnabled = stickyHeaders). Sections with
//   no data are dropped before rendering. Each header: a View `${testID}-header-${key}` with backgroundColor c.bg (solid) holding a
//   Txt headline role "header" (name = title) in c.ink.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { SectionList, StyleSheet, Text } from 'react-native';
import { contrast, StickySectionList, ThemeProvider } from '..';
import { eachTheme, expectScalable } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
interface Row { id: string; name: string }
const SECTIONS = [
  { key: 'a', title: 'Today', data: [{ id: '1', name: 'one' }, { id: '2', name: 'two' }] },
  { key: 'b', title: 'Empty one', data: [] as Row[] },
  { key: 'c', title: 'Earlier', data: [{ id: '3', name: 'three' }] },
];
const list = (extra: Record<string, unknown> = {}) => (
  <StickySectionList<Row> sections={SECTIONS} keyExtractor={(r) => r.id} renderItem={({ item }) => <Text>{item.name}</Text>} testID="l" {...extra} />
);

describe('CG-29.1 headers are headers named by title; sticky by default', () => {
  it('draws every item and a header per non-empty section, role header', () => {
    render(<P>{list()}</P>);
    for (const w of ['one', 'two', 'three']) expect(screen.getByText(w)).toBeTruthy();
    const headers = screen.getAllByRole('header');
    expect(headers.map((h) => h.props.children)).toEqual(['Today', 'Earlier']);
    expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
  });
  it('is a list and sticky by default', () => {
    render(<P>{list()}</P>);
    const sl = screen.UNSAFE_getByType(SectionList);
    expect(sl.props.stickySectionHeadersEnabled).toBe(true);
    expect(screen.getByTestId('l').props.accessibilityRole).toBe('list');
  });
  it('stickyHeaders={false} turns it off', () => {
    render(<P>{list({ stickyHeaders: false })}</P>);
    expect(screen.UNSAFE_getByType(SectionList).props.stickySectionHeadersEnabled).toBe(false);
  });
  it('passes the section to renderItem', () => {
    const seen: string[] = [];
    render(<P><StickySectionList<Row> sections={SECTIONS} keyExtractor={(r) => r.id} renderItem={({ item, section }) => { seen.push(`${section.key}:${item.id}`); return <Text>{item.name}</Text>; }} /></P>);
    expect(seen).toEqual(['a:1', 'a:2', 'c:3']);
  });
});

describe('CG-29.3 empty sections are not rendered', () => {
  it('drops a section with no data, and its header', () => {
    render(<P>{list()}</P>);
    expect(screen.queryByText('Empty one')).toBeNull();
    expect(screen.queryByTestId('l-header-b')).toBeNull();
  });
  it('no sections or all empty renders no headers and does not crash', () => {
    render(<P><StickySectionList<Row> sections={[]} keyExtractor={(r) => r.id} renderItem={() => null} testID="l" /></P>);
    expect(screen.queryAllByRole('header')).toHaveLength(0);
    render(<P><StickySectionList<Row> sections={[{ key: 'x', title: 'X', data: [] }]} keyExtractor={(r) => r.id} renderItem={() => null} testID="m" /></P>);
    expect(screen.queryByText('X')).toBeNull();
  });
});

eachTheme('CG-29.2 solid page background and 4.5:1 header text in every theme and mode', () => list(), (tree, theme) => {
  const h = flat(tree.getByTestId('l-header-a').props.style);
  expect(h.backgroundColor).toBe(theme.c.bg);
  expect(contrast(theme.c.ink, String(h.backgroundColor))).toBeGreaterThanOrEqual(4.5);
  expect(tree.getByRole('header', { name: 'Today' })).toBeTruthy();
  expectScalable(tree);
});
