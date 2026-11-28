// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one public entry of the /chat layer: import from '@holroyd/building-blocks/chat', never a deep path.
export { ChatEmpty, ChatNotFound, ChatTooLong, type ChatLine, type ChatTransport, type ChatView } from './types';
export {
  createChatRegistry,
  type ChatRegistry,
  type ChatRegistryOptions,
  type ConversationKind,
  type ResolvedConversation,
} from './registry';
export { createFakeChatHub, MAX_CHAT_TEXT, type FakeChatDump, type FakeChatHub, type FakeChatHubOptions } from './fake';
