// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The component registry: what the model may ask the screen to show. Every payload is validated by the kind's own
// validator; anything wrong, too big or throwing becomes plain text. Nothing here ever throws out of resolve.
import React, { Component, type ReactElement, type ReactNode } from 'react';
import { Txt } from '../native';
import { byteLength, MAX_PAYLOAD_BYTES } from './limits';
import type { ChatComponentContext, ChatComponentKind, ChatPart, ComponentRegistry } from './types';

class PartBoundary extends Component<{ fallback: string; children?: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { /* nothing is logged: the text may be private */ }
  override render() { return this.state.failed ? <Txt>{this.props.fallback}</Txt> : this.props.children; }
}

const NO_SEND: ChatComponentContext = { send: () => undefined };

export function createComponentRegistry(): ComponentRegistry {
  const kinds = new Map<string, ChatComponentKind>();
  const text = (v: unknown): string => (typeof v === 'string' ? v : '');
  return {
    register<T>(def: ChatComponentKind<T>) {
      if (kinds.has(def.kind)) throw new Error(`Chat component kind already registered: ${def.kind}`);
      kinds.set(def.kind, def as unknown as ChatComponentKind);
    },
    get: (kind) => kinds.get(kind),
    kinds: () => [...kinds.keys()],
    resolve(part: ChatPart, ctx: ChatComponentContext = NO_SEND): ReactElement | string {
      const partFallback = part && part.type === 'component' ? text(part.fallbackText) : '';
      try {
        if (!part || part.type !== 'component') return partFallback;
        const def = kinds.get(part.kind);
        if (!def) return partFallback;
        let fallback = partFallback;
        try { fallback = text(def.fallbackText(part.payload)) || partFallback; } catch { /* keep the part's own */ }
        try {
          const json = JSON.stringify(part.payload);
          if (json === undefined || byteLength(json) > MAX_PAYLOAD_BYTES) return fallback;
          const v = def.validate(part.payload);
          if (!v || !v.ok) return fallback;
          return <PartBoundary fallback={fallback}>{def.render(v.value, ctx)}</PartBoundary>;
        } catch {
          return fallback;
        }
      } catch {
        return partFallback;
      }
    },
  };
}
