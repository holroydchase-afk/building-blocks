// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FC-1..FC-9 FeedCard: one post as a compact card, like a standard photo feed. Written first (red). Carried from the seed app's post card,
// with its data, comments and menus left to the app: the card is a shell of slots plus the head, the reaction row and the words.
//
// ===== CONTRACT =====
// FeedCard({ author, when, faceText?, onMore?, moreLabel? = 'Post options', media, reactions?: { items: {id, glyph, label, count?}[], mine?: string|null, onPress(id) },
//   title?, caption?, extra?: ReactNode, latest?: ReactNode, commentCount?: number, seeAllLabel?: (n) => string, onSeeAll?, reply?: ReactNode, testID? = 'feed-card' })
// in src/native/components/FeedCard.tsx. Order: head (round face with initials, hidden from screen readers; author; More button only with onMore), media slot,
// reaction row, words (title, caption, when, extra), comment area (latest, See all when commentCount > 1 and onSeeAll, reply). Everything optional is absent when not given.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { FeedCard, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const REACTIONS = { items: [{ id: 'love', glyph: '❤️', label: 'Love it', count: 3 }, { id: 'haha', glyph: '😂', label: 'Haha' }], mine: null as string | null, onPress: jest.fn() };
const wrap = (props: Record<string, unknown> = {}) => render(<ThemeProvider><FeedCard author="Ana Lopez" when="3 hours ago" media={<Text>the media</Text>} {...props} /></ThemeProvider>);

describe('FC-1 the head', () => {
  it('shows the author, initials in a round face hidden from screen readers, and the media', () => {
    wrap();
    expect(screen.getByText('Ana Lopez')).toBeTruthy();
    const face = screen.getByText('AL', { includeHiddenElements: true });
    let n = face as unknown as { parent: { props: Record<string, unknown>; parent: unknown } | null }; let hidden = false;
    while (n.parent && !hidden) { hidden = n.parent.props.accessibilityElementsHidden === true || n.parent.props.importantForAccessibility === 'no-hide-descendants'; n = n.parent as typeof n; }
    expect(hidden).toBe(true);
    expect(screen.getByText('the media')).toBeTruthy();
  });
  it('faceText overrides the initials', () => {
    wrap({ faceText: 'ZZ' });
    expect(screen.getByText('ZZ', { includeHiddenElements: true })).toBeTruthy();
  });
  it('a one-word name gives one letter', () => {
    wrap({ author: 'Mom' });
    expect(screen.getByText('M', { includeHiddenElements: true })).toBeTruthy();
  });
  it('FC-2 More shows only with onMore, is named by moreLabel, and presses', () => {
    const onMore = jest.fn();
    wrap();
    expect(screen.queryByRole('button', { name: 'Post options' })).toBeNull();
    screen.unmount();
    wrap({ onMore, moreLabel: 'More about this post' });
    fireEvent.press(screen.getByRole('button', { name: 'More about this post' }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });
});

describe('FC-3 the reaction row', () => {
  it('has no row without reactions', () => {
    wrap();
    expect(screen.queryByRole('button', { name: /Love it/ })).toBeNull();
  });
  it('one button per reaction, named by its label with the count, the glyph on it; zero counts are not shown', () => {
    wrap({ reactions: REACTIONS });
    expect(screen.getByRole('button', { name: 'Love it, 3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Haha' })).toBeTruthy();
    expect(screen.getByText('❤️')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
  });
  it('FC-4 mine is selected, the others are not, and a press reports the id', () => {
    const onPress = jest.fn();
    wrap({ reactions: { ...REACTIONS, mine: 'haha', onPress } });
    expect(screen.getByRole('button', { name: 'Haha' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('button', { name: 'Love it, 3' }).props.accessibilityState.selected).toBe(false);
    fireEvent.press(screen.getByRole('button', { name: 'Love it, 3' }));
    expect(onPress).toHaveBeenCalledWith('love');
  });
});

describe('FC-5 the words', () => {
  it('shows the title, the caption, the time and the extra line, each once', () => {
    wrap({ title: 'Beach week', caption: 'We found a crab.', extra: <Text>Only Mom and Dad can see this</Text> });
    expect(screen.getByText('Beach week')).toBeTruthy();
    expect(screen.getByText('We found a crab.')).toBeTruthy();
    expect(screen.getByText('3 hours ago')).toBeTruthy();
    expect(screen.getByText('Only Mom and Dad can see this')).toBeTruthy();
  });
  it('with no title or caption it shows only the time', () => {
    wrap();
    expect(screen.getByText('3 hours ago')).toBeTruthy();
    expect(screen.queryByText('Beach week')).toBeNull();
  });
});

describe('FC-6 the comment area', () => {
  it('shows the latest comment and the reply slot', () => {
    wrap({ latest: <Text>Ben: so cute</Text>, reply: <Text>reply box</Text> });
    expect(screen.getByText('Ben: so cute')).toBeTruthy();
    expect(screen.getByText('reply box')).toBeTruthy();
  });
  it('See all appears only past one comment with onSeeAll, with the count in its words', () => {
    const onSeeAll = jest.fn();
    wrap({ commentCount: 5, onSeeAll, seeAllLabel: (n: number) => `See all ${n} comments` });
    fireEvent.press(screen.getByRole('button', { name: 'See all 5 comments' }));
    expect(onSeeAll).toHaveBeenCalledTimes(1);
    screen.unmount();
    wrap({ commentCount: 1, onSeeAll, seeAllLabel: (n: number) => `See all ${n} comments` });
    expect(screen.queryByRole('button', { name: /See all/ })).toBeNull();
    screen.unmount();
    wrap({ commentCount: 5, seeAllLabel: (n: number) => `See all ${n} comments` });
    expect(screen.queryByRole('button', { name: /See all/ })).toBeNull();
  });
  it('the default See all words count the comments', () => {
    wrap({ commentCount: 4, onSeeAll: () => {} });
    expect(screen.getByRole('button', { name: 'See all 4 comments' })).toBeTruthy();
  });
});

describe('FC-7 the card', () => {
  it('is one card with the testID and parts derive from it', () => {
    wrap({ testID: 'post-1' });
    expect(screen.getByTestId('post-1')).toBeTruthy();
    expect(screen.getByTestId('post-1-head')).toBeTruthy();
  });
  it('FC-8 the author line truncates to one line instead of growing the row', () => {
    wrap({ author: 'A very long author name '.repeat(8) });
    const t = screen.getByText(/A very long author name/);
    expect(t.props.numberOfLines).toBe(1);
  });
  it('FC-9 the card is not a button itself (its parts are)', () => {
    wrap();
    const card = screen.getByTestId('feed-card');
    expect(card.props.accessibilityRole).not.toBe('button');
    expect(card.props.accessible).not.toBe(true);
  });
});

eachTheme('FC-10 FeedCard in every theme: labelled, scalable, targets',
  () => <FeedCard author="Ana Lopez" when="Just now" media={<Text>m</Text>} onMore={() => {}} reactions={{ ...REACTIONS, mine: 'love' }} title="T" caption="C" latest={<Text>x</Text>} commentCount={3} onSeeAll={() => {}} reply={<Text>r</Text>} />,
  (tree) => { expectLabelled(tree); expectScalable(tree); expectTargets(tree, 44); });

describe('QA-R1/R3 initials and order', () => {
  it('an emoji first character stays whole in the face, and an empty author does not crash', () => {
    wrap({ author: '🌊 Surf Club' });
    expect(screen.getByText('🌊S', { includeHiddenElements: true })).toBeTruthy();
    screen.unmount();
    wrap({ author: '   ' });
    expect(screen.getByTestId('feed-card-head')).toBeTruthy();
  });
  it('draws head, media, reactions, words, then comments, in that order', () => {
    wrap({ onMore: () => {}, reactions: REACTIONS, caption: 'CAPTION', latest: <Text>LATEST</Text> });
    const texts = screen.UNSAFE_root.findAll((n: { type: unknown }) => n.type === 'Text').map((t: { children: unknown[] }) => (t.children as unknown[]).join(''));
    const at = (w: string) => texts.findIndex((t: string) => t.includes(w));
    expect(at('Ana Lopez')).toBeLessThan(at('the media'));
    expect(at('the media')).toBeLessThan(at('Love it') === -1 ? at('❤️') : at('Love it'));
    expect(at('❤️')).toBeLessThan(at('CAPTION'));
    expect(at('CAPTION')).toBeLessThan(at('LATEST'));
  });
});
