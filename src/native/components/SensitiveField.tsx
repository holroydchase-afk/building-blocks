// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-7 SensitiveField: a Field with a quiet keyboard (MASVS-STORAGE-2, MASVS-PRIVACY-1). The component itself never logs and never echoes the value.
import React, { type ComponentProps } from 'react';
import { Field } from '../kit';
import { useTheme } from '../theme';

export type SensitiveKind = 'password' | 'code' | 'private';
export type SensitiveFieldProps = Omit<ComponentProps<typeof Field>, 'autoCorrect' | 'spellCheck'> & {
  /** What the box holds: a `password`, a one-time `code`, or other `private` text that is not a credential. */
  kind: SensitiveKind;
  /** Ignored: autocorrect stays off. */
  autoCorrect?: boolean;
  /** Ignored: spellcheck stays off. */
  spellCheck?: boolean;
};

const AUTOFILL_OFF = new Set<unknown>(['off', 'none', 'no', 'noexcludedescendants']);
// Keep a caller's autofill hint unless it turns autofill off in any spelling ("OFF", " no ", "noExcludeDescendants"), is blank
// (the web then falls back to "on" or to a stray autoCompleteType) or is null; then use the default.
const offOrBlank = (given: unknown) =>
  given === undefined || given === null || (typeof given === 'string' && (given.trim() === '' || AUTOFILL_OFF.has(given.trim().toLowerCase())));
const hint = <T,>(given: T | null | undefined, fallback: T): T => (offOrBlank(given) ? fallback : (given as T));

export function SensitiveField({ kind, autoCorrect: _ac, spellCheck: _sc, ...rest }: SensitiveFieldProps) {
  // Caller props cannot turn autocorrect, spellcheck or (for credentials) capitalisation back on, nor turn autofill off for a
  // password or code. An unknown kind falls to the masked password behaviour.
  const quiet = { autoCorrect: false, spellCheck: false } as const;
  // A11Y-P2-15: "password" is not an HTML autocomplete token; the web's sign-in token is current-password.
  const { os } = useTheme();
  if (kind === 'private') {
    return <Field edge {...rest} {...quiet} autoComplete="off" importantForAutofill="no" textContentType="none" secureTextEntry={false} />;
  }
  if (kind === 'code') {
    return (
      <Field
        edge
        {...rest}
        {...quiet}
        autoComplete={hint(rest.autoComplete, 'one-time-code')}
        textContentType={hint(rest.textContentType, 'oneTimeCode')}
        importantForAutofill={hint(rest.importantForAutofill, 'yes')}
        autoCapitalize="none"
      />
    );
  }
  return (
    <Field
      edge
      {...rest}
      {...quiet}
      autoComplete={hint(rest.autoComplete, os === 'web' ? 'current-password' : 'password')}
      textContentType={hint(rest.textContentType, 'password')}
      importantForAutofill={hint(rest.importantForAutofill, 'yes')}
      autoCapitalize="none"
      secureTextEntry
    />
  );
}
