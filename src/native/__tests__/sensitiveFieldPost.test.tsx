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
