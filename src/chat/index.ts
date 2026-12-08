// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one public entry of the /chat layer: import from '@holroyd/building-blocks/chat', never a deep path.
export { ChatBusy, ChatEmpty, ChatTooLong } from './types';
export type {
  ChatAdapter, ChatComponentContext, ChatComponentKind, ChatEvent, ChatMessage, ChatMessageStatus, ChatPart, ChatState, ChatStatus, ChatStore,
  ComponentRegistry, Validation,
} from './types';
export { createChat, GENERIC_ERROR, DEFAULT_MAX_PARTS, DEFAULT_MAX_TEXT, type Chat, type ChatOptions } from './controller';
export { createComponentRegistry } from './registry';
export { MAX_KIND_LENGTH, MAX_PAYLOAD_BYTES } from './limits';
export { registerBuiltIns, type ChoiceButtonsValue, type FormField, type InfoCardValue, type SimpleFormValue } from './builtins';
export { createFakeChatAdapter, type FakeChatClock, type FakeChatOptions, type FakeChatStep } from './fake';
export { useChat } from './useChat';
export { MessageList, type MessageListProps } from './MessageList';
export { Composer, type ComposerProps } from './Composer';
export { ChatScreen, type ChatScreenProps } from './ChatScreen';
