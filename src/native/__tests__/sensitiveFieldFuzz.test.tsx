// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FUZZ-SF-1..FUZZ-SF-3 SensitiveField generated-props hardening (queue issue: scrubForLog and SensitiveField fuzz hardening).
// Written first (red), 2026-12-19. Seeded and deterministic (mulberry32, no dependency). For every kind, platform and generated
// mix of caller props:
//   - autocorrect and spellcheck are never on (the props, and the attributes react-native-web would write on the web);
//   - kind `private` never leaves autofill on (autoComplete, importantForAutofill, textContentType, and the web attribute);
//   - kinds `password` and `code` (and an unknown kind) never have autofill switched off by the caller in any spelling, so
//     password managers and one-time-code fill keep working; `password` and an unknown kind stay masked.
// The web attributes are worked out the way react-native-web 0.21's TextInput does: autocomplete = autoComplete ||
// autoCompleteType || 'on'; autocorrect = autoCorrect ? 'on' : 'off'; spellcheck = spellCheck ?? autoCorrect.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { SensitiveField, ThemeProvider } from '..';

type Rand = () => number;
function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T;

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type Props = Record<string, unknown>;
const OSES = ['ios', 'android', 'web'] as const;
const KINDS = ['password', 'code', 'private', 'bogus', '', 'PASSWORD'] as const;
// A missing prop is modelled by the key being absent; `undefined` stands for "not passed".
const CHOICES: Record<string, readonly unknown[]> = {
  autoCorrect: [undefined, true, false, 'true', 1],
  spellCheck: [undefined, true, false, 'true', 1],
  autoComplete: [undefined, 'off', 'OFF', 'Off', ' off ', 'none', 'NO', '', '   ', 'on', 'email', 'username', 'new-password', 'one-time-code', null],
  autoCompleteType: [undefined, 'off', 'on', 'password'],
  textContentType: [undefined, 'none', 'NONE', ' none', '', 'username', 'password', 'newPassword', 'oneTimeCode', null],
  importantForAutofill: [undefined, 'no', 'No', 'NO', 'noExcludeDescendants', 'NOEXCLUDEDESCENDANTS', ' no ', '', 'auto', 'yes', null],
  secureTextEntry: [undefined, true, false],
  autoCapitalize: [undefined, 'sentences', 'words', 'characters', 'none'],
};
const OFF_WORDS = new Set(['off', 'none', 'no', 'noexcludedescendants']);
const norm = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : v);
const autofillOff = (v: unknown) => v === undefined || v === null || norm(v) === '' || OFF_WORDS.has(norm(v) as string);

function genProps(r: Rand): Props {
  const p: Props = {};
  for (const [k, xs] of Object.entries(CHOICES)) {
    const v = pick(r, xs);
    if (v !== undefined) p[k] = v;
  }
  return p;
}
const webAttrs = (p: Props) => ({
  autocomplete: (p.autoComplete as string) || (p.autoCompleteType as string) || 'on',
  autocorrect: p.autoCorrect ? 'on' : 'off',
  spellcheck: p.spellCheck != null ? p.spellCheck : p.autoCorrect,
});

const CASES = Array.from({ length: 150 }, (_, i) => {
  const r = mulberry32(3850_000 + i);
  return { seed: 3850_000 + i, os: pick(r, OSES), kind: pick(r, KINDS), extra: genProps(r) };
});

function rendered(os: string, kind: string, extra: Props): Props {
  const view = render(<P os={os}><SensitiveField kind={kind as 'password'} label="Thing" value="" onChangeText={() => {}} {...extra} /></P>);
  const props = screen.getByLabelText('Thing').props as Props;
  view.unmount();
  return props;
}

describe('FUZZ-SF-1 autocorrect and spellcheck are never on', () => {
  it('150 seeded kind x platform x caller-prop mixes', () => {
    const failures: string[] = [];
    for (const { seed, os, kind, extra } of CASES) {
      const p = rendered(os, kind, extra);
      if (p.autoCorrect !== false) failures.push(`seed ${seed} ${os} ${kind}: autoCorrect ${String(p.autoCorrect)}`);
      if (p.spellCheck !== false) failures.push(`seed ${seed} ${os} ${kind}: spellCheck ${String(p.spellCheck)}`);
      const w = webAttrs(p);
      if (w.autocorrect !== 'off') failures.push(`seed ${seed} ${os} ${kind}: web autocorrect ${w.autocorrect}`);
      if (w.spellcheck !== false) failures.push(`seed ${seed} ${os} ${kind}: web spellcheck ${String(w.spellcheck)}`);
    }
    expect(failures).toEqual([]);
  });
});

describe('FUZZ-SF-2 kind private never leaves autofill on', () => {
  it('every generated caller mix on every platform', () => {
    const failures: string[] = [];
    for (const { seed, os, extra } of CASES) {
      const p = rendered(os, 'private', extra);
      if (p.autoComplete !== 'off') failures.push(`seed ${seed} ${os}: autoComplete ${String(p.autoComplete)}`);
      if (p.importantForAutofill !== 'no') failures.push(`seed ${seed} ${os}: importantForAutofill ${String(p.importantForAutofill)}`);
      if (p.textContentType !== 'none') failures.push(`seed ${seed} ${os}: textContentType ${String(p.textContentType)}`);
      if (webAttrs(p).autocomplete !== 'off') failures.push(`seed ${seed} ${os}: web autocomplete ${webAttrs(p).autocomplete}`);
    }
    expect(failures).toEqual([]);
  });
});

describe('FUZZ-SF-3 credentials keep autofill on and passwords stay masked, whatever the caller passes', () => {
  it('kinds password, code and unknown kinds on every platform', () => {
    const failures: string[] = [];
    for (const { seed, os, kind, extra } of CASES) {
      const k = kind === 'private' ? 'password' : kind;
      const p = rendered(os, k, extra);
      const tag = `seed ${seed} ${os} ${JSON.stringify(k)} given ${JSON.stringify(extra)}`;
      if (autofillOff(p.autoComplete)) failures.push(`${tag}: autoComplete ${JSON.stringify(p.autoComplete)}`);
      if (autofillOff(p.textContentType)) failures.push(`${tag}: textContentType ${JSON.stringify(p.textContentType)}`);
      if (autofillOff(p.importantForAutofill)) failures.push(`${tag}: importantForAutofill ${JSON.stringify(p.importantForAutofill)}`);
      if (autofillOff(webAttrs(p).autocomplete)) failures.push(`${tag}: web autocomplete ${JSON.stringify(webAttrs(p).autocomplete)}`);
      if (k !== 'code' && p.secureTextEntry !== true) failures.push(`${tag}: not masked`);
      if (p.autoCapitalize !== 'none') failures.push(`${tag}: autoCapitalize ${String(p.autoCapitalize)}`);
    }
    expect(failures).toEqual([]);
  });
});
