// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { useSyncExternalStore } from 'react';
import type { Chat } from './controller';
import type { ChatState } from './types';

/** The chat's state, kept in step by useSyncExternalStore, with its actions. Unmounting only unsubscribes: it never stops a reply. */
export function useChat(chat: Chat): ChatState & Pick<Chat, 'send' | 'stop' | 'retry' | 'reset'> {
  const state = useSyncExternalStore(chat.subscribe, chat.getState, chat.getState);
  return { ...state, send: chat.send, stop: chat.stop, retry: chat.retry, reset: chat.reset };
}
