// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FUZZ-SF-POST SensitiveField post-build tests (qa-tdd, 2026-12-20), from what the autofill-hint diff revealed. The web attribute
// is worked out as react-native-web 0.21's TextInput does: autocomplete = autoComplete || autoCompleteType || 'on'.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { SensitiveField, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type Props = Record<string, unknown>;
const Any = SensitiveField as unknown as React.ComponentType<Props>;
const webAutocomplete = (p: Props) => (p.autoComplete as string) || (p.autoCompleteType as string) || 'on';

function rendered(os: string, kind: string, extra: Props): Props {
  const view = render(<P os={os}><Any kind={kind} label="Thing" value="" onChangeText={() => {}} {...extra} /></P>);
  const props = screen.getByLabelText('Thing').props as Props;
  view.unmount();
  return props;
}

describe('FUZZ-SF-POST-1 both directions of the autofill rule, on every platform', () => {
  it.each(['ios', 'android', 'web'])('%s: private stays off even when the caller asks for on; password keeps a caller hint that is on', (os) => {
    const priv = rendered(os, 'private', { autoComplete: 'email', autoCompleteType: 'on', importantForAutofill: 'yes', textContentType: 'username' });
    expect([priv.autoComplete, priv.importantForAutofill, priv.textContentType, webAutocomplete(priv)]).toEqual(['off', 'no', 'none', 'off']);
    const pw = rendered(os, 'password', { autoComplete: 'new-password', textContentType: 'newPassword' });
    expect([pw.autoComplete, pw.textContentType, pw.secureTextEntry]).toEqual(['new-password', 'newPassword', true]);
  });
});

describe('BUG-5 a non-string autofill hint cannot switch autofill off for a password or code', () => {
  // A JavaScript caller (or a loose type) can pass autoComplete={false} or 0. The build keeps it, so on the web the attribute
  // falls to a stray autoCompleteType "off" and password managers and one-time-code fill stop working.
  it('web: autoComplete false or 0 with autoCompleteType "off" keeps the password and code defaults', () => {
    const rows: Array<[string, unknown, string]> = [
      ['password', false, 'current-password'],
      ['password', 0, 'current-password'],
      ['code', false, 'one-time-code'],
      ['code', 0, 'one-time-code'],
    ];
    for (const [kind, given, want] of rows) {
      const p = rendered('web', kind, { autoComplete: given, autoCompleteType: 'off' });
      expect([kind, given, p.autoComplete, webAutocomplete(p)]).toEqual([kind, given, want, want]);
    }
  });
  it('iOS and Android: textContentType=false and importantForAutofill=0 fall back to the defaults', () => {
    for (const os of ['ios', 'android']) {
      const p = rendered(os, 'password', { textContentType: false, importantForAutofill: 0 });
      expect([os, p.textContentType, p.importantForAutofill]).toEqual([os, 'password', 'yes']);
    }
  });
});
