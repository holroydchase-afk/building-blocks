// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FeedCard: one post as a compact card, like a standard photo feed. A round face with initials and the author, an optional More button, the media, one
// row of reactions, the words (title, caption, when), and a comment area (the newest comment, See all, a reply box). The app owns the data, the comments
// and every menu; this is the shell of slots, so one card reads the same wherever it is used. No lines between posts: the author's face is the divider.
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, pressedStyle, SystemIcon, Txt } from '../kit';
import { useTheme } from '../theme';
import { LABEL_SCALE_CAP, RADIUS, SPACE } from '../tokens';

export interface FeedReaction { id: string; glyph: string; label: string; count?: number }
export interface FeedCardProps {
  author: string;
  when: string;
  /** The letters in the round face. Default: the first letters of the first two words of `author`. */
  faceText?: string;
  onMore?: () => void;
  moreLabel?: string;
  media: ReactNode;
  reactions?: { items: FeedReaction[]; mine?: string | null; onPress: (id: string) => void };
  title?: string;
  caption?: string;
  /** A quiet line under the time, such as who can see it. */
  extra?: ReactNode;
  /** The newest comment, drawn by the app. */
  latest?: ReactNode;
  commentCount?: number;
  seeAllLabel?: (count: number) => string;
  onSeeAll?: () => void;
  /** The reply box, drawn by the app. */
  reply?: ReactNode;
  testID?: string;
}

const letters = (name: string): string => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0]!.toUpperCase()).join('');

export function FeedCard({
  author, when, faceText, onMore, moreLabel = 'Post options', media, reactions, title, caption, extra, latest, commentCount = 0,
  seeAllLabel = (n) => `See all ${n} comments`, onSeeAll, reply, testID = 'feed-card',
}: FeedCardProps) {
  const { c, os, minTarget, font } = useTheme();
  const face = faceText ?? letters(author);
  return (
    <Card testID={testID}>
      <View testID={`${testID}-head`} style={[styles.head, { minHeight: minTarget }]}>
        <View style={[styles.face, { backgroundColor: c.line }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[styles.faceText, font('semibold'), { color: c.ink }]}>{face}</Text>
        </View>
        <View style={styles.name}><Txt style={font('medium')} numberOfLines={1}>{author}</Txt></View>
        {onMore ? (
          <Pressable accessibilityRole="button" accessibilityLabel={moreLabel} onPress={onMore} hitSlop={4}
            style={({ pressed }) => [styles.more, { minWidth: minTarget, minHeight: minTarget }, pressedStyle(os, pressed)]}>
            <SystemIcon icon={{ sf: 'ellipsis', md: 'more_horiz' }} color={c.ink} size={24} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.media}>{media}</View>
      {reactions ? (
        <View style={styles.actions}>
          {reactions.items.map((r) => {
            const on = reactions.mine === r.id;
            const n = r.count ?? 0;
            const name = n > 0 ? `${r.label}, ${n}` : r.label;
            return (
              <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: on }}
                // QA-R10: react-native-web drops accessibilityState, so on the web mine is said with aria-pressed. Phones keep accessibilityState.
                {...(os === 'web' ? { 'aria-pressed': on } : null)} onPress={() => reactions.onPress(r.id)}
                style={({ pressed }) => [styles.react, { minHeight: minTarget, minWidth: minTarget, backgroundColor: on ? c.accentSoft : 'transparent' }, pressedStyle(os, pressed)]}>
                <Text style={styles.glyph}>{r.glyph}</Text>
                {n > 0 ? <Txt variant="subheadline" tone="muted">{String(n)}</Txt> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <View style={styles.words}>
        {title ? <Txt variant="headline">{title}</Txt> : null}
        {caption ? <Txt>{caption}</Txt> : null}
        <Txt variant="subheadline" tone="muted">{when}</Txt>
        {extra}
      </View>
      {latest || reply || (commentCount > 1 && onSeeAll) ? (
        <View style={styles.comments}>
          {latest}
          {commentCount > 1 && onSeeAll ? <Button label={seeAllLabel(commentCount)} variant="quiet" onPress={onSeeAll} /> : null}
          {reply}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  face: { width: 40, height: 40, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  faceText: { fontSize: 16 },
  name: { flex: 1 },
  more: { alignItems: 'center', justifyContent: 'center' },
  media: { marginTop: SPACE.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginTop: SPACE.sm },
  react: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.xs, paddingHorizontal: SPACE.md, borderRadius: RADIUS.pill },
  glyph: { fontSize: 22 },
  words: { gap: SPACE.xs, marginTop: SPACE.sm },
  comments: { gap: SPACE.sm, marginTop: SPACE.sm },
});
