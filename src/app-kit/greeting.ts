// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A large-title greeting: morning before 12:00, afternoon 12:00-16:59, evening from 17:00, then the name when there is one.
export interface GreetingWords { morning?: string; afternoon?: string; evening?: string }

export function greeting(now: Date, name: string | null, words: GreetingWords = {}): string {
  const h = now.getHours();
  const text = h < 12 ? (words.morning ?? 'Good morning') : h < 17 ? (words.afternoon ?? 'Good afternoon') : (words.evening ?? 'Good evening');
  const who = name?.trim();
  return who ? `${text}, ${who}` : text;
}
