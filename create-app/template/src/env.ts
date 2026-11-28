// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one place the app reads its environment. Expo inlines EXPO_PUBLIC_* values only when they are written
// out by name, so every key is listed in `env` below.

export type Env = {
  EXPO_PUBLIC_API_URL: string;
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
  return { EXPO_PUBLIC_API_URL: url ?? DEFAULTS.EXPO_PUBLIC_API_URL };
}

export const env: Env = parseEnv({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});
