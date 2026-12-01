// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useEffect, useMemo, useRef, useState } from 'react';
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

function announce(text: string) {
  if (Platform.OS !== 'ios' || text === '') return; // Android reads the live region itself; iPhone needs an announcement
  try { AccessibilityInfo.announceForAccessibility?.(text); } catch { /* no screen reader */ }
}

/** What the polite live region holds: "Assistant is replying" once when a reply starts, never the words as they stream,
 *  and the whole reply once when it ends. An error is the assertive region's job. */
function useAnnouncement(text: string, status: ChatStatus): string {
  const [shown, setShown] = useState('');
  const seen = useRef<string | undefined>(text); // what the reader already has: the text at mount counts
  const started = useRef(false);
  // The live region mirrors the controller's status, so these effects set state on purpose.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (status === 'sending' || status === 'streaming') {
      if (!started.current) { started.current = true; seen.current = undefined; setShown(REPLYING); announce(REPLYING); }
      return;
    }
    started.current = false;
    if (status === 'error') { setShown(''); return; }
    if (text === seen.current) return;
    seen.current = text;
    setShown(text);
    announce(text);
  }, [text, status]);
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
}

/** A whole chat screen: list, error with Retry, composer, New chat (asks first), and the screen reader announcements. */
export function ChatScreen({ chat, registry, title, emptyTitle, emptyLine }: ChatScreenProps) {
  const { c, text: type } = useTheme();
  const s = useChat(chat);
  const reg = useMemo(() => registry ?? defaultRegistry(), [registry]);
  const [asking, setAsking] = useState(false);
  const busy = s.status === 'sending' || s.status === 'streaming';
  const live = useAnnouncement(spoken(s.messages[s.messages.length - 1]), s.status);
  const failure = s.status === 'error' ? (s.error === undefined || s.error === GENERIC_ERROR ? FRIENDLY_ERROR : s.error) : undefined;
  useEffect(() => { if (failure) announce(failure); }, [failure]);
  const send = (t: string) => { chat.send(t).catch(() => undefined); };
  return (
    <Screen
      scroll={false}
      footer={
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Composer status={s.status} onSend={send} onStop={chat.stop} />
        </KeyboardAvoidingView>
      }
    >
      {title ? <ScreenHeader title={title} /> : null}
      <Text testID="chat-live-region" accessibilityLiveRegion="polite" style={[type('body'), styles.hidden, { color: c.ink }]}>{live}</Text>
      {s.messages.length > 0 ? (
        asking && !busy ? (
          <Row align="center" wrap justify="flex-end">
            <Txt>Clear this chat?</Txt>
            <Button label="Clear" variant="secondary" onPress={() => { setAsking(false); chat.reset(); }} />
            <Button label="Keep" variant="tinted" onPress={() => setAsking(false)} />
          </Row>
        ) : (
          <Row justify="flex-end"><Button label="New chat" variant="quiet" disabled={busy} onPress={() => setAsking(true)} /></Row>
        )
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
  hidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  waiting: { paddingHorizontal: SPACE.md, paddingBottom: SPACE.sm },
  error: { gap: SPACE.sm, paddingHorizontal: SPACE.md, paddingBottom: SPACE.sm, alignItems: 'flex-start' },
});
