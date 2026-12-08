// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The pure chat controller: no React, no timers, no console. Time and ids come only from the options.
import { MAX_FALLBACK_LENGTH, MAX_KIND_LENGTH, payloadAllowed } from './limits';
import { ChatBusy, ChatEmpty, ChatTooLong, type ChatAdapter, type ChatEvent, type ChatMessage, type ChatPart, type ChatState, type ChatStore, type ComponentRegistry } from './types';

export const DEFAULT_MAX_TEXT = 4000;
export const DEFAULT_MAX_PARTS = 20;
/** The error text when the adapter gave none. */
export const GENERIC_ERROR = 'Something went wrong';
const MAX_ERROR = 200;

export interface ChatOptions {
  adapter: ChatAdapter;
  registry?: ComponentRegistry;
  store?: ChatStore;
  now: () => number;
  newId: () => string;
  maxTextLength?: number;
  maxParts?: number;
}
export interface Chat {
  getState(): ChatState;
  subscribe(listener: () => void): () => void;
  /** Resolves when the reply ends. Rejects with ChatEmpty, ChatTooLong or ChatBusy; never because of the adapter. */
  send(text: string): Promise<void>;
  stop(): void;
  retry(): Promise<void>;
  reset(): void;
}

/** A deep copy of JSON-like data. Anything that cannot be copied becomes null. */
function copy<T>(v: T, depth = 0): T {
  if (v === null || typeof v !== 'object') return (typeof v === 'function' || typeof v === 'symbol' ? null : v) as T;
  if (depth > 12) return null as T;
  if (Array.isArray(v)) return v.map((x) => copy(x, depth + 1)) as T;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v)) Object.defineProperty(out, k, { value: copy((v as Record<string, unknown>)[k], depth + 1), enumerable: true, writable: true, configurable: true });
  return out as T;
}
const copyMessages = (m: ChatMessage[]): ChatMessage[] => m.map((x) => copy(x));
const textOf = (parts: ChatPart[]) => parts.reduce((n, p) => n + (p.type === 'text' ? p.text.length : 0), 0);

function plainError(m: unknown): string {
  if (typeof m !== 'string') return GENERIC_ERROR;
  const s = m.trim();
  return s ? s.slice(0, MAX_ERROR) : GENERIC_ERROR;
}

/** Shape-checks and caps saved messages with the live limits: text length, part count, fallback text, unique ids, no component parts from the user. */
function sanitizeLoaded(list: unknown, maxText: number, maxParts: number): ChatMessage[] {
  if (!Array.isArray(list)) return [];
  const out: ChatMessage[] = [];
  const ids = new Set<string>();
  for (const m of list as Partial<ChatMessage>[]) {
    if (!m || typeof m.id !== 'string' || ids.has(m.id) || (m.role !== 'user' && m.role !== 'assistant') || !Array.isArray(m.parts) || typeof m.at !== 'number') continue;
    ids.add(m.id);
    const parts: ChatPart[] = [];
    let room = maxText;
    for (const p of m.parts as Partial<ChatPart>[]) {
      if (parts.length >= maxParts) break;
      if (p && p.type === 'text' && typeof p.text === 'string') {
        if (room <= 0) continue;
        const text = p.text.slice(0, room);
        room -= text.length;
        parts.push({ type: 'text', text });
      } else if (p && p.type === 'component' && m.role === 'assistant' && typeof p.fallbackText === 'string' && payloadAllowed(p.kind, p.payload)) {
        const id = (p as { id?: unknown }).id;
        parts.push({ type: 'component', kind: p.kind as string, payload: copy(p.payload), fallbackText: p.fallbackText.slice(0, MAX_FALLBACK_LENGTH), ...(typeof id === 'string' && id !== '' ? { id } : {}) });
      }
    }
    out.push({ id: m.id, role: m.role, parts, status: m.status === 'error' ? 'error' : m.status === 'stopped' || m.status === 'streaming' ? 'stopped' : 'done', at: m.at });
  }
  return out;
}

export function createChat(opts: ChatOptions): Chat {
  const { adapter, registry, store, now, newId } = opts;
  const maxText = opts.maxTextLength ?? DEFAULT_MAX_TEXT;
  const maxParts = opts.maxParts ?? DEFAULT_MAX_PARTS;
  let state: ChatState = { status: 'idle', messages: [] };
  const listeners = new Set<() => void>();
  let run: { ac: AbortController; id: string | undefined } | undefined; // the reply that may still change state
  let touched = false;

  const set = (next: ChatState) => { state = next; for (const l of [...listeners]) l(); };
  const patchLast = (f: (m: ChatMessage) => ChatMessage, rest: Partial<ChatState>) => {
    const msgs = state.messages.slice();
    const i = msgs.length - 1;
    if (i >= 0) msgs[i] = f(msgs[i] as ChatMessage);
    set({ ...state, ...rest, messages: msgs });
  };

  if (store) {
    store.load().then((loaded) => {
      if (touched || state.messages.length > 0) return;
      const m = sanitizeLoaded(loaded, maxText, maxParts);
      if (m.length > 0) set({ status: 'idle', messages: m });
    }, () => undefined);
  }

  function fallbackFor(kind: string, payload: unknown): string {
    try { return String(registry?.get(kind)?.fallbackText(payload) ?? '(content not shown)').slice(0, MAX_FALLBACK_LENGTH); } catch { return '(content not shown)'; }
  }

  async function reply(): Promise<void> {
    const mine = { ac: new AbortController(), id: undefined as string | undefined };
    run = mine;
    const live = () => run === mine;
    set({ status: 'sending', messages: state.messages, error: undefined });
    const input = copyMessages(state.messages.filter((m) => m.status !== 'error'));
    let assistant: ChatMessage | undefined;
    let dropped = false;
    let replaced = false; // an update changed an earlier card, so a reply of only updates needs no bubble
    const begin = () => {
      if (assistant) return;
      assistant = { id: newId(), role: 'assistant', parts: [], status: 'streaming', at: now() };
      mine.id = assistant.id;
      set({ status: 'streaming', messages: [...state.messages, assistant] });
    };
    const update = (parts: ChatPart[]) => { patchLast((m) => ({ ...m, parts }), {}); };
    /** Swaps the most recent component part with this id, in any message. False when there is none. */
    const replacePart = (id: string, part: ChatPart): boolean => {
      for (let mi = state.messages.length - 1; mi >= 0; mi -= 1) {
        const msg = state.messages[mi] as ChatMessage;
        for (let pi = msg.parts.length - 1; pi >= 0; pi -= 1) {
          const old = msg.parts[pi] as ChatPart;
          if (old.type !== 'component' || old.id !== id) continue;
          const msgs = state.messages.slice();
          const parts = msg.parts.slice();
          parts[pi] = part;
          msgs[mi] = { ...msg, parts };
          set({ ...state, messages: msgs });
          return true;
        }
      }
      return false;
    };
    const finish = (status: 'done' | 'error', error?: string) => {
      if (status === 'done' && !assistant && replaced) {
        run = undefined;
        set({ ...state, status: 'idle', error: undefined });
        if (store) { try { store.save(copyMessages(state.messages)).catch(() => undefined); } catch { /* the store is optional */ } }
        return;
      }
      begin();
      let parts = (state.messages[state.messages.length - 1] as ChatMessage).parts.slice();
      if (status === 'done') {
        if (dropped) parts = [...parts, { type: 'text', text: '(more not shown)' }];
        if (parts.length === 0) parts = [{ type: 'text', text: '(no reply)' }];
      }
      run = undefined;
      patchLast((m) => ({ ...m, parts, status }), status === 'error' ? { status: 'error', error } : { status: 'idle', error: undefined });
      if (status === 'done' && store) { try { store.save(copyMessages(state.messages)).catch(() => undefined); } catch { /* the store is optional */ } }
    };

    let it: AsyncIterator<ChatEvent>;
    const aborted = new Promise<'abort'>((r) => { mine.ac.signal.addEventListener('abort', () => r('abort'), { once: true }); });
    try {
      it = adapter.stream({ messages: input, signal: mine.ac.signal })[Symbol.asyncIterator]();
    } catch {
      if (live()) finish('error', GENERIC_ERROR);
      return;
    }
    const drain = () => { void (async () => { try { for (;;) { const r = await it.next(); if (r.done) return; } } catch { /* ignored */ } })(); };
    const release = () => { try { void Promise.resolve(it.return?.()).catch(() => undefined); } catch { /* ignored */ } };
    try {
      for (;;) {
        const pending = it.next();
        pending.catch(() => undefined);
        const got = await Promise.race([pending, aborted]);
        if (!live()) { release(); return; }
        if (got === 'abort') return;
        if (got.done) { finish('done'); return; }
        const ev = got.value;
        if (!ev || typeof ev !== 'object') continue;
        if (ev.type === 'done') { finish('done'); drain(); return; }
        if (ev.type === 'error') { finish('error', plainError(ev.message)); drain(); return; }
        if (ev.type === 'component-update') {
          const id = (ev as { id?: unknown }).id;
          if (typeof id !== 'string' || id === '' || typeof ev.kind !== 'string') continue;
          if (!payloadAllowed(ev.kind, ev.payload)) continue; // an oversize replacement leaves the card as it was
          const part: ChatPart = { type: 'component', kind: ev.kind, payload: copy(ev.payload), fallbackText: fallbackFor(ev.kind, ev.payload), id };
          if (replacePart(id, part)) { replaced = true; continue; }
          begin();
          const cur = (state.messages[state.messages.length - 1] as ChatMessage).parts;
          if (cur.length >= maxParts) { dropped = true; continue; }
          update([...cur, part]);
          continue;
        }
        begin();
        const parts = (state.messages[state.messages.length - 1] as ChatMessage).parts;
        if (ev.type === 'text-delta') {
          if (typeof ev.text !== 'string' || ev.text === '') continue;
          const room = maxText - textOf(parts);
          if (room <= 0) continue;
          const add = ev.text.slice(0, room);
          const last = parts[parts.length - 1];
          if (last && last.type === 'text') update([...parts.slice(0, -1), { type: 'text', text: last.text + add }]);
          else if (parts.length < maxParts) update([...parts, { type: 'text', text: add }]);
          else dropped = true;
        } else if (ev.type === 'component') {
          if (typeof ev.kind !== 'string') continue;
          if (parts.length >= maxParts) { dropped = true; continue; }
          if (!payloadAllowed(ev.kind, ev.payload)) {
            // Too big, or a kind name that is too long: keep only a short plain note, never the payload.
            const note = ev.kind.length <= MAX_KIND_LENGTH ? fallbackFor(ev.kind, null) : '(content not shown)';
            const room = maxText - textOf(parts);
            if (room > 0) update([...parts, { type: 'text', text: note.slice(0, room) }]);
            continue;
          }
          const cid = (ev as { id?: unknown }).id;
          update([...parts, { type: 'component', kind: ev.kind, payload: copy(ev.payload), fallbackText: fallbackFor(ev.kind, ev.payload), ...(typeof cid === 'string' && cid !== '' ? { id: cid } : {}) }]);
        }
      }
    } catch {
      if (live()) finish('error', GENERIC_ERROR);
    }
  }

  return {
    getState: () => state,
    subscribe(l) { listeners.add(l); return () => { listeners.delete(l); }; },
    async send(raw) {
      const text = typeof raw === 'string' ? raw.trim() : '';
      if (state.status === 'sending' || state.status === 'streaming') throw new ChatBusy();
      if (text === '') throw new ChatEmpty();
      if (text.length > maxText) throw new ChatTooLong();
      touched = true;
      const user: ChatMessage = { id: newId(), role: 'user', parts: [{ type: 'text', text }], status: 'done', at: now() };
      state = { ...state, messages: [...state.messages, user] };
      await reply();
    },
    stop() {
      const r = run;
      if (!r) return;
      run = undefined;
      r.ac.abort();
      const last = state.messages[state.messages.length - 1];
      if (last && last.id === r.id) patchLast((m) => ({ ...m, status: 'stopped' }), { status: 'idle' });
      else set({ ...state, status: 'idle' });
    },
    async retry() {
      if (state.status !== 'error') return;
      const msgs = state.messages.slice();
      const last = msgs[msgs.length - 1];
      if (last && last.role === 'assistant') msgs.pop();
      if (!msgs.some((m) => m.role === 'user')) return;
      touched = true;
      state = { ...state, messages: msgs };
      await reply();
    },
    reset() {
      const r = run;
      run = undefined;
      touched = true;
      r?.ac.abort();
      set({ status: 'idle', messages: [] });
      if (store) {
        try { void Promise.resolve(store.clear ? store.clear() : store.save([])).catch(() => undefined); } catch { /* the store is optional */ }
      }
    },
  };
}
