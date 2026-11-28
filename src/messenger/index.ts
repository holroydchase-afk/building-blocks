// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one public entry of the /messenger layer: import from '@holroyd/building-blocks/messenger', never a deep path.
export {
  EpochConflict, MessengerEmpty, MessengerNotFound, MessengerTooLong,
  type ClaimedKeyPackage, type MessengerLine, type MessengerTransport, type MessengerView, type Relay, type RelayRow, type RelayRowKind,
  type Roster, type RosterMember, type Store,
} from './types';
export { Messenger, memoryStore, type MessengerOptions } from './engine/engine';
export { messengerCiphersuite, MESSENGER_SUITE, type RandomBytes } from './engine/crypto';
export {
  createMessengerRegistry,
  type MessengerRegistry,
  type MessengerRegistryOptions,
  type ConversationKind,
  type ResolvedConversation,
} from './registry';
export { createFakeMessengerHub, MAX_MESSENGER_TEXT, type FakeMessengerDump, type FakeMessengerHub, type FakeMessengerHubOptions } from './fake';
