// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { ChatEmpty, ChatNotFound, ChatTooLong, type ChatTransport, type ChatView } from './types';

/** Longest message text, after trimming. */
export const MAX_CHAT_TEXT = 4000;

interface StoredLine { id: number; sender_id: string; name: string; text: string; at: string }
interface Member { name: string; after: number; opened: boolean }
interface Conversation { members: Record<string, Member>; lines: StoredLine[] }

/** JSON-safe state of a fake hub, for `createFakeChatHub({ from })`. */
export interface FakeChatDump { next: number; conversations: Record<string, Conversation> }

export interface FakeChatHubOptions {
  now: () => string;
  from?: FakeChatDump;
}

export interface FakeChatHub {
  transportFor(userId: string): ChatTransport;
  addMember(conversation: string, userId: string, name: string): void;
  removeMember(conversation: string, userId: string): void;
  dump(): FakeChatDump;
}

const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/**
 * An in-memory chat for demos, web smoke tests and screen tests.
 * Not encrypted and not private: never for real messages. No network, no randomness.
 */
export function createFakeChatHub(options: FakeChatHubOptions): FakeChatHub {
  const state: FakeChatDump = options.from ? copy(options.from) : { next: 1, conversations: {} };

  const member = (conversation: string, userId: string): { conv: Conversation; me: Member } => {
    const conv = Object.hasOwn(state.conversations, conversation) ? state.conversations[conversation] : undefined;
    const me = conv && Object.hasOwn(conv.members, userId) ? conv.members[userId] : undefined;
    if (!conv || !me) throw new ChatNotFound();
    return { conv, me };
  };

  return {
    transportFor(userId) {
      return {
        open(conversation): Promise<ChatView> {
          try {
            const { conv, me } = member(conversation, userId);
            if (!me.opened) {
              me.opened = true;
              return Promise.resolve({ status: 'waiting', lines: [] });
            }
            const lines = conv.lines
              .filter((l) => l.id > me.after)
              .map((l) => ({ ...l, mine: l.sender_id === userId }));
            return Promise.resolve({ status: 'ready', lines });
          } catch (e) {
            return Promise.reject(e as Error);
          }
        },
        send(conversation, text): Promise<void> {
          try {
            const { conv, me } = member(conversation, userId);
            const t = String(text).trim();
            if (t === '') throw new ChatEmpty();
            if (t.length > MAX_CHAT_TEXT) throw new ChatTooLong();
            conv.lines.push({ id: state.next++, sender_id: userId, name: me.name, text: t, at: options.now() });
            return Promise.resolve();
          } catch (e) {
            return Promise.reject(e as Error);
          }
        },
      };
    },
    addMember(conversation, userId, name) {
      const conv = (state.conversations[conversation] ??= { members: {}, lines: [] });
      const existing = Object.hasOwn(conv.members, userId) ? conv.members[userId] : undefined;
      if (existing) {
        existing.name = name;
        return;
      }
      conv.members[userId] = { name, after: state.next - 1, opened: false };
    },
    removeMember(conversation, userId) {
      const conv = Object.hasOwn(state.conversations, conversation) ? state.conversations[conversation] : undefined;
      if (conv) delete conv.members[userId];
    },
    dump: () => copy(state),
  };
}
