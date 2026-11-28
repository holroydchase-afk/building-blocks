// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one public entry of the /messenger layer: import from '@holroyd/building-blocks/messenger', never a deep path.
export { MessengerEmpty, MessengerNotFound, MessengerTooLong, type MessengerLine, type MessengerTransport, type MessengerView } from './types';
export {
  createMessengerRegistry,
  type MessengerRegistry,
  type MessengerRegistryOptions,
  type ConversationKind,
  type ResolvedConversation,
} from './registry';
export { createFakeMessengerHub, MAX_MESSENGER_TEXT, type FakeMessengerDump, type FakeMessengerHub, type FakeMessengerHubOptions } from './fake';
