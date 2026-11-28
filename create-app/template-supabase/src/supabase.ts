// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { createClient } from '@supabase/supabase-js';

import { env, parseEnv, type Env } from './env';

/** Builds the client from the typed environment. Set both keys in your environment; nothing is hard-coded here. */
export function createSupabaseClient(config: Env = env) {
  const { EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_ANON_KEY: key } = parseEnv(config);
  if (!url || !key) {
    throw new Error(
      'Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY before creating the client.',
    );
  }
  return createClient(url, key);
}
