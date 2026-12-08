// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Button, Row, Screen, ScreenHeader, SPACE, Txt, useTheme } from '../native';
import { registerBuiltIns } from './builtins';
import { Composer } from './Composer';
import { GENERIC_ERROR, type Chat } from './controller';
import { MessageList } from './MessageList';
import { createComponentRegistry } from './registry';
import type { ChatMessage, ChatStatus, ComponentRegistry } from './types';
import { useChat } from './useChat';

/** What the screen says when the adapter gave no message of its own. */
export const FRIENDLY_ERROR = 'Something went wrong. Tap Retry to send it again.';
const REPLYING = 'Assistant is replying';

let shared: ComponentRegistry | undefined;
/** One registry with the three built-ins, made on first use. */
function defaultRegistry(): ComponentRegistry {
  if (!shared) { shared = createComponentRegistry(); registerBuiltIns(shared); }
  return shared;
}

function spoken(m: ChatMessage | undefined): string {
  if (!m || m.role !== 'assistant') return '';
  return 'Assistant said: ' + m.parts.map((p) => (p.type === 'text' ? p.text : p.fallbackText)).join(' ');
}

/** The newest fallback text of each card that has an id, by id. */
function cardsOf(messages: ChatMessage[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of messages) for (const p of m.parts) if (p.type === 'component' && p.id !== undefined) out.set(p.id, p.fallbackText);
  return out;
}

function announce(text: string) {
  if (Platform.OS !== 'ios' || text === '') return; // Android reads the live region itself; iPhone needs an announcement
  try { AccessibilityInfo.announceForAccessibility?.(text); } catch { /* no screen reader */ }
}

/** What the polite live region holds: "Assistant is replying" once when a reply starts, never the words as they stream,
 *  and the whole reply once when it ends, plus "Card updated: ..." once for each card whose words really changed.
 *  An error is the assertive region's job. */
function useAnnouncement(text: string, lastId: string | undefined, cards: Map<string, string>, status: ChatStatus): string {
  const [shown, setShown] = useState('');
  const seen = useRef<string>(text); // what the reader already has: the text at mount counts
  const before = useRef(cards); // the cards as they were when the reader last heard about them
  const startId = useRef<string | undefined>(undefined);
  const started = useRef(false);
  // The live region mirrors the controller's status, so these effects set state on purpose.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (status === 'sending' || status === 'streaming') {
      if (!started.current) { started.current = true; startId.current = lastId; setShown(REPLYING); announce(REPLYING); }
      return;
    }
    const wasReply = started.current;
    started.current = false;
    const prev = before.current;
    before.current = cards;
    if (status === 'error') { setShown(''); return; }
    const fresh = wasReply && lastId !== startId.current; // a new bubble is always read, even with the same words
    const textChanged = fresh || text !== seen.current;
    seen.current = text;
    const lines: string[] = [];
    if (textChanged && text !== '') lines.push(text);
    for (const [id, words] of cards) if (prev.has(id) && prev.get(id) !== words) lines.push(`Card updated: ${words}`);
    if (lines.length === 0) return;
    const out = lines.join(' ');
    setShown(out);
    announce(out);
  }, [text, lastId, cards, status]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return shown;
}

export interface ChatScreenProps {
  chat: Chat;
  registry?: ComponentRegistry;
  /** A large title above the conversation. Leave it out when the screen already has a header (a navigation bar). */
  title?: string;
  /** The empty state's words before the first message. Defaults: "Start a conversation" and a line about typing below. */
  emptyTitle?: string;
  emptyLine?: string;
  /** The composer's placeholder words. Default "Type a message". */
  composerPlaceholder?: string;
  /** Only boolean true disables the composer: the input is not editable and Send is disabled. */
  composerDisabled?: boolean;
  /** While disabled: the placeholder, a visible hint line and the input's accessibility hint. Blank or non-string is ignored. */
  composerDisabledText?: string;
  /** Takes New chat's place on the title row (or the standalone line when there is no title). */
  headerSlot?: ReactNode;
  /** Only boolean true hides New chat. */
  hideNewChat?: boolean;
}

/** A whole chat screen: list, error with Retry, composer, New chat (asks first), and the screen reader announcements. */
export function ChatScreen({ chat, registry, title, emptyTitle, emptyLine, composerPlaceholder, composerDisabled, composerDisabledText, headerSlot, hideNewChat }: ChatScreenProps) {
  const { c, text: type } = useTheme();
  const s = useChat(chat);
  const reg = useMemo(() => registry ?? defaultRegistry(), [registry]);
  const [asking, setAsking] = useState(false);
  const busy = s.status === 'sending' || s.status === 'streaming';
  const cards = useMemo(() => cardsOf(s.messages), [s.messages]);
  const live = useAnnouncement(spoken(s.messages[s.messages.length - 1]), s.messages[s.messages.length - 1]?.id, cards, s.status);
  const failure = s.status === 'error' ? (s.error === undefined || s.error === GENERIC_ERROR ? FRIENDLY_ERROR : s.error) : undefined;
  useEffect(() => { if (failure) announce(failure); }, [failure]);
  const send = (t: string) => { chat.send(t).catch(() => undefined); };
  const off = composerDisabled === true;
  const hint = off && typeof composerDisabledText === 'string' && composerDisabledText.trim() !== '' ? composerDisabledText : undefined;
  const slot = headerSlot !== undefined && headerSlot !== null && headerSlot !== false ? headerSlot : undefined;
  // New chat (or its Clear/Keep question) shows only once there is something to clear.
  const newChat = hideNewChat === true || s.messages.length === 0 ? null : asking && !busy ? (
    <Row align="center" wrap justify="flex-end">
      <Txt>Clear this chat?</Txt>
      <Button label="Clear" variant="secondary" onPress={() => { setAsking(false); chat.reset(); }} />
      <Button label="Keep" variant="tinted" onPress={() => setAsking(false)} />
    </Row>
  ) : (
    <Button label="New chat" variant="quiet" disabled={busy} onPress={() => setAsking(true)} />
  );
  return (
    <Screen
      scroll={false}
      footer={
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {hint ? <View style={styles.hint}><Txt tone="muted">{hint}</Txt></View> : null}
          <Composer status={s.status} onSend={send} onStop={chat.stop} placeholder={hint ?? composerPlaceholder} disabled={off} disabledHint={hint} />
        </KeyboardAvoidingView>
      }
    >
      <Text testID="chat-live-region" accessibilityLiveRegion="polite" style={[type('body'), styles.hidden, { color: c.ink }]}>{live}</Text>
      {title ? (
        <Row align="center" justify="space-between" wrap>
          <View style={styles.titleBox}><ScreenHeader title={title} /></View>
          {slot ?? newChat}
        </Row>
      ) : slot !== undefined || newChat !== null ? (
        <Row justify="flex-end" align="center" wrap>{slot ?? newChat}</Row>
      ) : null}
      <MessageList messages={s.messages} registry={reg} send={send} interactive={s.status === 'idle'} emptyTitle={emptyTitle} emptyLine={emptyLine} />
      {s.status === 'sending' ? (
        <View testID="chat-waiting" accessibilityLiveRegion="polite" style={styles.waiting}><Txt tone="muted">Waiting for a reply</Txt></View>
      ) : null}
      {failure ? (
        <View style={styles.error}>
          <Text testID="chat-error-region" accessibilityLiveRegion="assertive" style={[type('body'), { color: c.dangerText }]}>{failure}</Text>
          <Button label="Retry" variant="tinted" onPress={() => { chat.retry().catch(() => undefined); }} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBox: { flexShrink: 1 },
  hint: { paddingHorizontal: SPACE.md, paddingTop: SPACE.sm },
  hidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  waiting: { paddingHorizontal: SPACE.md, paddingBottom: SPACE.sm },
  error: { gap: SPACE.sm, paddingHorizontal: SPACE.md, paddingBottom: SPACE.sm, alignItems: 'flex-start' },
});
