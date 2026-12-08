// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { andList } from '../app-kit';

export interface ConversationKind {
  kind: string;
  people(conversation: string): string[];
  title(conversation: string, viewer: string): string;
}

export interface ResolvedConversation {
  kind: string;
  people: string[];
  title: (conversation: string, viewer: string) => string;
}

export interface MessengerRegistryOptions {
  /** Maps a conversation id to its kind name; undefined for an unknown conversation. */
  kindOf?: (conversation: string) => string | undefined;
  /** Maps a person id to a name, used by the title fallback. */
  names?: Record<string, string>;
}

export interface MessengerRegistry {
  register(kind: ConversationKind): void;
  get(kind: string): ConversationKind | undefined;
  kinds(): string[];
  resolve(conversation: string): ResolvedConversation | null;
}

export function createMessengerRegistry(options: MessengerRegistryOptions = {}): MessengerRegistry {
  const map = new Map<string, ConversationKind>();
  const names = options.names ?? {};

  const resolve = (conversation: string): ResolvedConversation | null => {
    try {
      if (typeof conversation !== 'string' || !options.kindOf) return null;
      const name = options.kindOf(conversation);
      const def = typeof name === 'string' ? map.get(name) : undefined;
      if (!def) return null;
      const title = (c: string, viewer: string): string => {
        try {
          const t = def.title(c, viewer);
          if (typeof t === 'string' && t.trim() !== '') return t;
        } catch {
          // fall through to the joined names
        }
        let others: string[] = [];
        try {
          others = def.people(c).filter((p) => p !== viewer);
        } catch {
          others = [];
        }
        return andList(others.map((p) => names[p] ?? p));
      };
      return { kind: def.kind, people: def.people(conversation), title };
    } catch {
      return null;
    }
  };

  return {
    register(k) {
      if (map.has(k.kind)) throw new Error(`Conversation kind already registered: ${k.kind}`);
      map.set(k.kind, k);
    },
    get: (k) => map.get(k),
    kinds: () => [...map.keys()],
    resolve,
  };
}
