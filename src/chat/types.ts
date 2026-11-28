// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shapes a chat screen talks to. Structurally the same as common encrypted messenger libraries, so one plugs in with no adapter.

export interface ChatLine {
  id: number;
  sender_id: string;
  name: string;
  text: string;
  /** ISO 8601 time. */
  at: string;
  mine: boolean;
}

export interface ChatView {
  status: 'ready' | 'waiting';
  lines: ChatLine[];
}

export interface ChatTransport {
  open(conversation: string): Promise<ChatView>;
  send(conversation: string, text: string): Promise<void>;
}

/** A refusal that behaves as "not found": same for a stranger, a removed member and an unknown conversation. */
export class ChatNotFound extends Error {
  readonly code = 'P0002';
  constructor() {
    super('Conversation not found');
    this.name = 'ChatNotFound';
  }
}
export class ChatEmpty extends Error {
  constructor() {
    super('Message is empty');
    this.name = 'ChatEmpty';
  }
}
export class ChatTooLong extends Error {
  constructor() {
    super('Message is too long');
    this.name = 'ChatTooLong';
  }
}
