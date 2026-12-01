// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useRef } from 'react';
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

/** The conversation: bubbles in a scrolling list that stays on the newest message unless the reader scrolled up. */
export function MessageList({ messages, registry, send = NO_SEND, interactive = true, emptyTitle = 'Start a conversation', emptyLine = 'Type a message below and send it.' }: MessageListProps) {
  const { c, reduceMotion } = useTheme();
  const ref = useRef<ScrollViewInstance>(null);
  const atEnd = useRef(true);
  const viewport = useRef(0);
  const lastBubble = useRef<{ id: string; y: number; height: number } | null>(null);
  const lastIndex = messages.length - 1;
  return (
    <ScrollView
      ref={ref}
      style={styles.fill}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={100}
      onScroll={(e) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        atEnd.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 80;
      }}
      onLayout={(e) => { viewport.current = e.nativeEvent.layout.height; }}
      onContentSizeChange={() => {
        if (!atEnd.current) return;
        // A newest message taller than the screen is read from its start, never from its tail.
        const last = lastBubble.current;
        if (last && last.id === messages[lastIndex]?.id && viewport.current > 0 && last.height > viewport.current) ref.current?.scrollTo?.({ y: last.y, animated: !reduceMotion });
        else ref.current?.scrollToEnd?.({ animated: !reduceMotion });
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
            onLayout={mi === lastIndex ? (e) => { const { y, height } = e.nativeEvent.layout; lastBubble.current = { id: m.id, y, height }; } : undefined}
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
              return <View key={i}>{out}</View>;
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
  content: { padding: SPACE.md, gap: SPACE.md },
  bubble: { maxWidth: '88%', padding: SPACE.md, gap: SPACE.sm, borderRadius: RADIUS.medium},
  mine: { alignSelf: 'flex-end', borderWidth: 2 },
  theirs: { alignSelf: 'flex-start', borderWidth: 0 },
  wide: { alignSelf: 'stretch', maxWidth: '100%' },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});
