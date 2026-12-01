// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The web key handler for a Select or Menu list: arrows, Home, End, Enter, Escape and type-ahead. Not exported from the package.
import { useCallback, useEffect, useRef } from 'react';
import { moveActive, typeAhead } from './listKeys';

export interface KeyEventLike { key?: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; preventDefault?: () => void }
const TYPE_AHEAD_MS = 600;

export function useListNav({ labels, disabled, active, setActive, onEnter, onEscape, typing = true }: {
  labels: readonly string[]; disabled: readonly boolean[]; active: number; setActive: (i: number) => void;
  onEnter: (i: number) => void; onEscape: () => void;
  /** Letters jump to a matching row. Off while a search field is taking the typing. */
  typing?: boolean;
}): (e: KeyEventLike) => void {
  const buffer = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return useCallback((e: KeyEventLike) => {
    const k = e.key ?? '';
    if (k === 'Escape') { e.preventDefault?.(); onEscape(); return; }
    if (k === 'Enter') { e.preventDefault?.(); if (active >= 0 && !disabled[active]) onEnter(active); return; }
    const next = moveActive(k, active, disabled);
    if (next !== null) { e.preventDefault?.(); setActive(next); return; }
    if (typing && k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      buffer.current += k;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { buffer.current = ''; }, TYPE_AHEAD_MS);
      const from = buffer.current.length > 1 ? active - 1 : active;
      const i = typeAhead(buffer.current, labels, disabled, from);
      if (i >= 0) setActive(i);
    }
  }, [labels, disabled, active, setActive, onEnter, onEscape, typing]);
}
