// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// announce: say a short status to the screen reader on every platform.
// iPhone and Android use AccessibilityInfo.announceForAccessibility. On the web that call does nothing (react-native-web), and a
// live region that mounts already filled is not read, so the words go to ONE shared, visually hidden role=status region appended
// to the page on first use: created empty, then written on a short timer, and cleared then rewritten so the same words twice are
// heard twice. No page (server render, tests without a DOM): nothing happens. Callers decide which platforms to announce on.
import { AccessibilityInfo } from 'react-native';

/** Long enough for a screen reader to notice a freshly added region before its text changes. */
export const ANNOUNCE_DELAY_MS = 150;

const HIDDEN: Record<string, string> = {
  position: 'absolute', width: '1px', height: '1px', margin: '-1px', padding: '0', border: '0', overflow: 'hidden',
  clip: 'rect(0 0 0 0)', clipPath: 'inset(50%)', whiteSpace: 'nowrap',
};

let region: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

function webRegion(doc: Document): HTMLElement | null {
  if (!doc.body) return null;
  if (region && region.isConnected && region.ownerDocument === doc) return region;
  const el = doc.createElement('div');
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-atomic', 'true');
  el.setAttribute('data-bb-announcer', '');
  Object.assign(el.style, HIDDEN);
  doc.body.appendChild(el);
  region = el;
  return el;
}

function announceWeb(text: string): void {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc) return;
  const el = webRegion(doc);
  if (!el) return;
  el.textContent = '';
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    el.textContent = text;
  }, ANNOUNCE_DELAY_MS);
}

/** Announce `text` on `os` ('ios', 'android' or 'web'). Empty text does nothing. */
export function announce(text: string, os: string): void {
  if (!text) return;
  if (os === 'web') announceWeb(text);
  else AccessibilityInfo.announceForAccessibility(text);
}
