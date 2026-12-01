// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30 native adapter, the optional peer (SPEC-COMPONENT-GAPS batch P13; architect decision). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer: src/native/datepickerNative.tsx, package subpath `./datepicker-native` =====
// The ONLY file that names '@react-native-community/datetimepicker' (a guarded require inside try/catch, so no type import and no hard dependency).
//   loadNativePicker(): NativePickerComponent | null     null when the module is missing or throws on load or has no default export.
//   NativeDateTimePicker: NativePickerComponent | null   = loadNativePicker() at import. Passed to <DatePicker nativePicker={NativeDateTimePicker} />.
// The component renders the library's picker with value, mode, minimumDate = min, maximumDate = max, locale, and maps its onChange(event, date):
//   event.type 'set' with a date -> props.onChange(clampDate(date, min, max, mode === 'date' ? 'day' : 'minute')) exactly once per event;
//   'dismissed' -> props.onDismiss(); a 'set' with no date does nothing.
// package.json: exports './datepicker-native' -> ./src/native/datepickerNative.tsx; peerDependencies and a devDependency for the package, peerDependenciesMeta optional true.
// The main entries (src/native/index.ts and everything it imports, src/app-kit/index.ts) never mention the package name.
import { render } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React from 'react';

const PKG = '@react-native-community/datetimepicker';
const ROOT = path.resolve(__dirname, '../../..');
type Ev = { type: 'set' | 'dismissed'; nativeEvent?: object };
let seen: Record<string, unknown>[] = [];

function loadWith(factory: (() => unknown) | null) {
  let mod: typeof import('../datepickerNative') | null = null;
  jest.isolateModules(() => {
    if (factory) jest.doMock(PKG, factory); else jest.dontMock(PKG);
    mod = require('../datepickerNative');
  });
  return mod as unknown as typeof import('../datepickerNative');
}
const goodPackage = () => ({ __esModule: true, default: (p: Record<string, unknown>) => { seen.push(p); return null; } });
beforeEach(() => { seen = []; });
afterEach(() => { jest.dontMock(PKG); jest.resetModules(); });

describe('CG-30 adapter with the package present (jest.mock, no real native module)', () => {
  const props = (over: object = {}) => ({ mode: 'date' as const, value: new Date(2026, 2, 10, 14, 5), onChange: jest.fn(), onDismiss: jest.fn(), ...over });
  it('renders the library with value, mode, min, max and locale passed through', () => {
    const { NativeDateTimePicker } = loadWith(goodPackage);
    expect(NativeDateTimePicker).not.toBeNull();
    const Native = NativeDateTimePicker as React.ComponentType<ReturnType<typeof props>>;
    const min = new Date(2026, 2, 1); const max = new Date(2026, 2, 30);
    render(<Native {...props({ min, max, locale: 'en-GB', mode: 'time' })} />);
    expect(seen[0]).toMatchObject({ mode: 'time', minimumDate: min, maximumDate: max, locale: 'en-GB' });
    expect(seen[0]?.value).toEqual(new Date(2026, 2, 10, 14, 5));
  });
  it("'set' fires onChange once with the date clamped to min and max", () => {
    const { NativeDateTimePicker } = loadWith(goodPackage);
    const Native = NativeDateTimePicker as React.ComponentType<ReturnType<typeof props>>;
    const p = props({ min: new Date(2026, 2, 12), max: new Date(2026, 2, 20) });
    render(<Native {...p} />);
    const fire = seen[0]?.onChange as (e: Ev, d?: Date) => void;
    fire({ type: 'set' }, new Date(2026, 2, 25, 8, 0));
    expect(p.onChange).toHaveBeenCalledTimes(1);
    expect((p.onChange.mock.calls[0] as Date[])[0]?.getDate()).toBe(20);
    fire({ type: 'set' }, new Date(2026, 2, 1, 8, 0));
    expect((p.onChange.mock.calls[1] as Date[])[0]?.getDate()).toBe(12);
    expect(p.onDismiss).not.toHaveBeenCalled();
  });
  it("'dismissed' changes nothing but calls onDismiss; a 'set' with no date is ignored", () => {
    const { NativeDateTimePicker } = loadWith(goodPackage);
    const Native = NativeDateTimePicker as React.ComponentType<ReturnType<typeof props>>;
    const p = props();
    render(<Native {...p} />);
    const fire = seen[0]?.onChange as (e: Ev, d?: Date) => void;
    fire({ type: 'dismissed' });
    fire({ type: 'set' });
    expect(p.onChange).not.toHaveBeenCalled();
    expect(p.onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('CG-30 adapter with the package missing or broken', () => {
  it('a require that throws gives null, so the fallback calendar is used', () => {
    const mod = loadWith(() => { throw new Error("Cannot find module '@react-native-community/datetimepicker'"); });
    expect(mod.NativeDateTimePicker).toBeNull();
    expect(mod.loadNativePicker()).toBeNull();
  });
  it('a module with no usable default export gives null', () => {
    expect(loadWith(() => ({ __esModule: true })).NativeDateTimePicker).toBeNull();
    expect(loadWith(() => ({ default: 'not a component' })).NativeDateTimePicker).toBeNull();
  });
});

describe('CG-30 the main entry never imports the native package', () => {
  const read = (f: string) => fs.readFileSync(f, 'utf8');
  const resolve = (from: string, spec: string) => {
    const base = path.resolve(path.dirname(from), spec);
    return [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
  };
  function graph(entry: string): string[] {
    const seenFiles = new Set<string>(); const todo = [entry];
    while (todo.length) {
      const f = todo.pop() as string;
      if (seenFiles.has(f)) continue;
      seenFiles.add(f);
      for (const m of read(f).matchAll(/(?:from|import|require\()\s*['"](\.[^'"]*)['"]/g)) { const r = resolve(f, m[1] as string); if (r) todo.push(r); }
    }
    return [...seenFiles];
  }
  it.each(['src/native/index.ts', 'src/app-kit/index.ts'])('%s import graph does not contain the package name', (entry) => {
    const files = graph(path.join(ROOT, entry));
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter((f) => read(f).includes(PKG)).map((f) => path.relative(ROOT, f))).toEqual([]);
    expect(files.map((f) => path.basename(f))).not.toContain('datepickerNative.tsx');
  });
  it('only datepickerNative.tsx under src names the package', () => {
    const hits: string[] = [];
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (/\.(ts|tsx)$/.test(e.name) && read(p).includes(PKG)) hits.push(path.relative(ROOT, p));
    });
    walk(path.join(ROOT, 'src'));
    expect(hits).toEqual(['src/native/datepickerNative.tsx']);
  });
  it('web render never requires the native module', () => {
    const touched = jest.fn();
    jest.isolateModules(() => {
      jest.doMock(PKG, () => { touched(); return goodPackage(); });
      require('../index');
      require('../components/DatePicker');
    });
    expect(touched).not.toHaveBeenCalled();
  });
});

describe('CG-30 package.json declares an optional peer and the subpath', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as Record<string, Record<string, unknown>>;
  it('peer is optional, ranged, and also a devDependency', () => {
    expect(pkg.peerDependencies?.[PKG]).toMatch(/^~9\./);
    expect((pkg.peerDependenciesMeta?.[PKG] as { optional?: boolean }).optional).toBe(true);
    expect(pkg.devDependencies?.[PKG]).toMatch(/^9\./);
    expect(pkg.dependencies?.[PKG]).toBeUndefined();
  });
  it('the subpath export points at the adapter file', () => {
    const e = pkg.exports?.['./datepicker-native'] as { default?: string } | undefined;
    expect(e?.default).toBe('./src/native/datepickerNative.tsx');
    expect(fs.existsSync(path.join(ROOT, 'src/native/datepickerNative.tsx'))).toBe(true);
  });
});
