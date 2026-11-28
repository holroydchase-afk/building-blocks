// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shapes a messenger screen talks to. Structurally the same as common encrypted messenger libraries, so one plugs in with no adapter.

export interface MessengerLine {
  id: number;
  sender_id: string;
  name: string;
  text: string;
  /** ISO 8601 time. */
  at: string;
  mine: boolean;
}

export interface MessengerView {
  status: 'ready' | 'waiting';
  lines: MessengerLine[];
}

export interface MessengerTransport {
  open(conversation: string): Promise<MessengerView>;
  send(conversation: string, text: string): Promise<void>;
}

/** A refusal that behaves as "not found": same for a stranger, a removed member and an unknown conversation. */
export class MessengerNotFound extends Error {
  readonly code = 'P0002';
  constructor() {
    super('Conversation not found');
    this.name = 'MessengerNotFound';
  }
}
export class MessengerEmpty extends Error {
  constructor() {
    super('Message is empty');
    this.name = 'MessengerEmpty';
  }
}
export class MessengerTooLong extends Error {
  constructor() {
    super('Message is too long');
    this.name = 'MessengerTooLong';
  }
}
