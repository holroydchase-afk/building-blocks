// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-7 SensitiveField: a Field whose keyboard learns nothing (MASVS-STORAGE-2, MASVS-PRIVACY-1). It never logs and never echoes the value.
import React, { type ComponentProps } from 'react';
import { Field } from '../kit';

export type SensitiveKind = 'password' | 'code' | 'private';
export type SensitiveFieldProps = Omit<ComponentProps<typeof Field>, 'autoCorrect' | 'spellCheck'> & {
  /** What the box holds: a `password`, a one-time `code`, or other `private` text that is not a credential. */
  kind: SensitiveKind;
  /** Ignored: autocorrect stays off. */
  autoCorrect?: boolean;
  /** Ignored: spellcheck stays off. */
  spellCheck?: boolean;
};

export function SensitiveField({ kind, autoCorrect: _ac, spellCheck: _sc, ...rest }: SensitiveFieldProps) {
  // Caller props cannot turn autocorrect, spellcheck or (for credentials) capitalisation back on, and an unknown kind falls to `private`.
  const quiet = { autoCorrect: false, spellCheck: false } as const;
  if (kind === 'password') {
    return <Field autoComplete="password" textContentType="password" {...rest} {...quiet} autoCapitalize="none" secureTextEntry />;
  }
  if (kind === 'code') {
    return <Field autoComplete="one-time-code" textContentType="oneTimeCode" {...rest} {...quiet} autoCapitalize="none" />;
  }
  return <Field {...rest} {...quiet} autoComplete="off" importantForAutofill="no" textContentType="none" secureTextEntry={false} />;
}
