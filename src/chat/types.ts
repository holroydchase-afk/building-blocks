// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The shapes of the /chat layer (docs/product/SPEC-CHAT-LAYER.md). No React, no network, no key: pure types and errors.
import type { ReactElement } from 'react';

/** A component part may carry an `id` so a later `component-update` can replace it. The id is never drawn or spoken. */
export type ChatPart = { type: 'text'; text: string } | { type: 'component'; kind: string; payload: unknown; fallbackText: string; id?: string };
export type ChatMessageStatus = 'streaming' | 'done' | 'error' | 'stopped';
export interface ChatMessage { id: string; role: 'user' | 'assistant'; parts: ChatPart[]; status: ChatMessageStatus; at: number }
export type ChatStatus = 'idle' | 'sending' | 'streaming' | 'error';
export interface ChatState { status: ChatStatus; messages: ChatMessage[]; error?: string }

export type ChatEvent =
  | { type: 'text-delta'; text: string }
  | { type: 'component'; kind: string; payload: unknown; id?: string }
  /** Replaces the most recent component part with this id (appends when none has it). */
  | { type: 'component-update'; id: string; kind: string; payload: unknown }
  | { type: 'done' }
  | { type: 'error'; message: string };

/** The one port to a model. The product writes it against its own server; no key and no network call lives in this block. */
export interface ChatAdapter { stream(input: { messages: ChatMessage[]; signal: AbortSignal }): AsyncIterable<ChatEvent> }

/** Optional saving of finished conversations. The default keeps everything in memory only. */
export interface ChatStore {
  load(): Promise<ChatMessage[]>;
  save(messages: ChatMessage[]): Promise<void>;
  /** Called by reset() so a cleared chat is not loaded again. When absent, reset() saves an empty list instead. */
  clear?(): Promise<void>;
}

export type Validation<T> = { ok: true; value: T } | { ok: false; error: string };
/** What a rendered component can do: send a user message, and whether it is now look-only (an old message, or the chat is busy). */
export interface ChatComponentContext { send(text: string): void; readOnly?: boolean }
export interface ChatComponentKind<T = unknown> {
  kind: string;
  validate(payload: unknown): Validation<T>;
  render(value: T, ctx: ChatComponentContext): ReactElement | null;
  fallbackText(payload: unknown): string;
}
export interface ComponentRegistry {
  register<T>(def: ChatComponentKind<T>): void;
  get(kind: string): ChatComponentKind | undefined;
  kinds(): string[];
  /** A rendered element, or plain text. Never throws. */
  resolve(part: ChatPart, ctx?: ChatComponentContext): ReactElement | string;
}

export class ChatEmpty extends Error {
  constructor() { super('Message is empty'); this.name = 'ChatEmpty'; }
}
export class ChatTooLong extends Error {
  constructor() { super('Message is too long'); this.name = 'ChatTooLong'; }
}
export class ChatBusy extends Error {
  constructor() { super('A reply is already on its way'); this.name = 'ChatBusy'; }
}
