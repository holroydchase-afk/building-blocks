// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { EmptyState, RADIUS, SPACE, Txt, useTheme } from '../native';
import type { ChatMessage, ComponentRegistry } from './types';

export interface MessageListProps {
  messages: ChatMessage[];
  /** How component parts are drawn. Without one they show their plain fallback text. */
  registry?: ComponentRegistry;
  /** What a drawn component calls to send a user message. */
  send?: (text: string) => void;
  /** False makes every component look-only (the chat is busy). Components in older messages are always look-only. */
  interactive?: boolean;
  emptyTitle?: string;
  emptyLine?: string;
}

const NO_SEND = () => undefined;
const nowMs = () => Date.now();

/** The conversation: bubbles in a scrolling list that stays on the newest message unless the reader scrolled up. */
export function MessageList({ messages, registry, send = NO_SEND, interactive = true, emptyTitle = 'Start a conversation', emptyLine = 'Type a message below and send it.' }: MessageListProps) {
  const { c, reduceMotion } = useTheme();
  const ref = useRef<ScrollViewInstance>(null);
  const atEnd = useRef(true);
  // Where the list last put the reader (null when it was at the top or unknown). Staying at or below it, less 80, still counts as
  // following: the content often keeps growing after the list scrolls, which leaves a gap to the end that is not the reader's doing.
  const placed = useRef<number | null>(null);
  // Our own animated scroll: its scroll events are throttled and arrive mid-way, so they say nothing about the reader until it lands.
  const glide = useRef<{ from: number; to: number; until: number } | null>(null);
  const offset = useRef(0);
  // Sending re-pins the list: for a moment after a new user message, a scroll event that reads as "away" is the browser clamping while the
  // content changes under it (the examples go, the reply arrives), not the reader.
  const pinUntil = useRef(0);
  // The size changed before the newest bubble reported where it sits: the first layout of that bubble finishes the alignment.
  const realign = useRef<string | null>(null);
  const viewport = useRef(0);
  const lastBubble = useRef<{ id: string; y: number; height: number } | null>(null);
  const lastIndex = messages.length - 1;
  // Card layouts inside the newest bubble (y relative to the bubble), and the card an append just added to it.
  // A card appended before it reported its own layout (the web order): wait for that layout, then bring it into view.
  const waiting = useRef<{ id: string; index: number } | null>(null);
  const partBox = useRef(new Map<number, { y: number; height: number }>());
  const prev = useRef<{ id: string; count: number } | null>(null);
  const appended = useRef<number | null>(null);
  const quiet = useRef(false); // an in-place card update or a same-length re-render: the next size change never scrolls
  useEffect(() => {
    const last = messages[messages.length - 1];
    const before = prev.current;
    if (last && last.role === 'user' && before && before.id !== last.id) { pinUntil.current = nowMs() + 1500; atEnd.current = true; }
    const grew = !!last && !!before && before.id === last.id && last.parts.length > before.count;
    appended.current = grew && last.role === 'assistant' && last.parts[last.parts.length - 1]?.type === 'component' ? last.parts.length - 1 : null;
    quiet.current = !grew && !!last && before?.id === last.id && before.count === last.parts.length && last.parts[last.parts.length - 1]?.type === 'component';
    if (!before || before.id !== last?.id) { partBox.current.clear(); waiting.current = null; }
    prev.current = last ? { id: last.id, count: last.parts.length } : null;
  }, [messages]);
  const place = (y: number | null, end: boolean) => {
    placed.current = y !== null && y > 0 ? y : null;
    glide.current = !reduceMotion && y !== null && y > offset.current ? { from: offset.current, to: y, until: nowMs() + 1000 } : null;
    if (end) ref.current?.scrollToEnd?.({ animated: !reduceMotion });
    else ref.current?.scrollTo?.({ y: y ?? 0, animated: !reduceMotion });
  };
  return (
    <ScrollView
      ref={ref}
      style={styles.fill}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={100}
      onScroll={(e) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        offset.current = contentOffset.y;
        const g = glide.current;
        if (g) {
          if (contentOffset.y >= g.to - 2 || nowMs() > g.until) glide.current = null;
          else if (contentOffset.y >= g.from - 2) return; // still on its way there: not the reader
          else glide.current = null;
        }
        atEnd.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 80 || (placed.current !== null && contentOffset.y >= placed.current - 80) || nowMs() < pinUntil.current;
      }}
      onLayout={(e) => { viewport.current = e.nativeEvent.layout.height; }}
      onContentSizeChange={(_w, h) => {
        const card = appended.current;
        appended.current = null;
        const still = quiet.current;
        quiet.current = false;
        if (!atEnd.current || still) return;
        const bubble = lastBubble.current;
        const box = card === null ? undefined : partBox.current.get(card);
        if (card !== null && !box && bubble && bubble.id === messages[lastIndex]?.id) { waiting.current = { id: bubble.id, index: card }; return; }
        if (bubble && box && bubble.id === messages[lastIndex]?.id) {
          // A card appended to the open reply: bring that card into view, not the end of the bubble.
          const top = Math.max(0, bubble.y + box.y - SPACE.md);
          place(top, false);
          return;
        }
        // A newest message taller than the screen is read from its start, never from its tail.
        const last = lastBubble.current;
        if (last && last.id === messages[lastIndex]?.id && viewport.current > 0 && last.height > viewport.current) place(last.y, false);
        else {
          if (last?.id !== messages[lastIndex]?.id) realign.current = messages[lastIndex]?.id ?? null;
          place(viewport.current > 0 ? h - viewport.current : null, true);
        }
      }}
    >
      {messages.length === 0 ? <EmptyState testID="chat-empty" title={emptyTitle} line={emptyLine} /> : null}
      {messages.map((m, mi) => {
        const mine = m.role === 'user';
        const readOnly = !interactive || mi !== lastIndex;
        let spoke = false;
        return (
          <View
            key={m.id}
            onLayout={mi === lastIndex ? (e) => { const { y, height } = e.nativeEvent.layout; const fresh = lastBubble.current?.id !== m.id; lastBubble.current = { id: m.id, y, height }; if (fresh && realign.current === m.id) { realign.current = null; if (atEnd.current && viewport.current > 0 && height > viewport.current) place(y, false); } } : undefined}
            testID={mine ? 'chat-bubble-user' : 'chat-bubble-assistant'}
            style={[styles.bubble, mine ? styles.mine : styles.theirs, m.parts.some((p) => p.type === 'component') ? styles.wide : null, { backgroundColor: c.bg, borderColor: c.accent }]}
          >
            {!mine && m.parts[0]?.type === 'component' ? <Txt style={styles.srOnly}>Assistant</Txt> : null}
            {m.parts.map((p, i) => {
              if (p.type === 'text') {
                const first = !spoke; spoke = true;
                return <Txt key={i} selectable label={first ? `${mine ? 'You' : 'Assistant'}: ${p.text}` : undefined}>{p.text}</Txt>;
              }
              const out = registry ? registry.resolve(p, { send, readOnly }) : p.fallbackText;
              if (typeof out === 'string') {
                const first = !spoke; spoke = true;
                return <Txt key={i} selectable label={first ? `${mine ? 'You' : 'Assistant'}: ${out}` : undefined}>{out}</Txt>;
              }
              return (
                <View key={i} onLayout={mi === lastIndex ? (e) => { const { y, height } = e.nativeEvent.layout; partBox.current.set(i, { y, height }); const w = waiting.current; if (w && w.index === i && w.id === m.id) { waiting.current = null; const b = lastBubble.current; if (atEnd.current && b && b.id === m.id) place(Math.max(0, b.y + y - SPACE.md), false); } } : undefined}>{out}</View>
              );
            })}
            {m.status === 'stopped' ? <Txt tone="muted">Stopped</Txt> : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingVertical: SPACE.md, gap: SPACE.md },
  bubble: { maxWidth: '88%', padding: SPACE.md, gap: SPACE.sm, borderRadius: RADIUS.medium},
  mine: { alignSelf: 'flex-end', borderWidth: 2 },
  theirs: { alignSelf: 'flex-start', borderWidth: 0 },
  wide: { alignSelf: 'stretch', maxWidth: '100%' },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});
