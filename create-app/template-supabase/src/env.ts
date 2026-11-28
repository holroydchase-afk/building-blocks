// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one place the app reads its environment. Expo inlines EXPO_PUBLIC_* values only when they are written
// out by name, so every key is listed in `env` below.

export type Env = {
  EXPO_PUBLIC_API_URL: string;
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
};

type RawEnv = Readonly<Record<string, string | undefined>>;

const DEFAULTS: Env = {
  EXPO_PUBLIC_API_URL: 'http://localhost:3000',
};

const HTTP_URL = /^https?:\/\/[^\s/$.?#][^\s]*$/;

/** Checks the raw values and returns the typed result. Unknown keys are ignored; a bad value names its key. */
export function parseEnv(raw: RawEnv): Env {
  const url = raw.EXPO_PUBLIC_API_URL;
  if (url !== undefined && !HTTP_URL.test(url)) {
    throw new Error('Invalid EXPO_PUBLIC_API_URL: expected an http or https URL.');
  }
  const result: Env = { EXPO_PUBLIC_API_URL: url ?? DEFAULTS.EXPO_PUBLIC_API_URL };

  const supabaseUrl = raw.EXPO_PUBLIC_SUPABASE_URL;
  if (supabaseUrl !== undefined) {
    if (!HTTP_URL.test(supabaseUrl)) {
      throw new Error('Invalid EXPO_PUBLIC_SUPABASE_URL: expected an http or https URL.');
    }
    result.EXPO_PUBLIC_SUPABASE_URL = supabaseUrl;
  }
  const supabaseKey = raw.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (supabaseKey !== undefined) {
    if (supabaseKey.trim() === '') {
      throw new Error('Invalid EXPO_PUBLIC_SUPABASE_ANON_KEY: expected a non-empty key.');
    }
    result.EXPO_PUBLIC_SUPABASE_ANON_KEY = supabaseKey;
  }
  return result;
}

export const env: Env = parseEnv({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});
