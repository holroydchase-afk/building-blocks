// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-23 / ARCH-R1 (P1) and ARCH-R3 (P2), PR #138. Written first (red) by qa-tdd, 2026-12-06.
// Metro resolves every require('x') string at bundle time, so a bare require of an optional peer fails the
// native bundle ("Unable to resolve module") even when the code never runs. The require must sit inside a
// try/catch (as in src/native/datepickerNative.tsx and src/platform/push.ts) and throw a clear "install X"
// error on first use.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PLATFORM = join(__dirname, '..');
const PEERS = ['@react-native-async-storage/async-storage', 'expo-secure-store'];

function missing(name: string) {
  jest.doMock(name, () => { throw new Error(`Cannot find module '${name}'`); }, { virtual: true });
}

function loadPlatformWithout(names: string[]) {
  let mod: typeof import('../index') | undefined;
  jest.isolateModules(() => {
    names.forEach(missing);
    mod = require('../index') as typeof import('../index');
  });
  return mod as typeof import('../index');
}

afterEach(() => { jest.dontMock('@react-native-async-storage/async-storage'); jest.dontMock('expo-secure-store'); });

describe('CL-23 /platform with the optional peers absent (ARCH-R3)', () => {
  it('CL-23 importing /platform works with neither peer installed', () => {
    expect(() => loadPlatformWithout(PEERS)).not.toThrow();
  });

  it('CL-23 asyncStorageKV.getItem names the package to install when async-storage is missing', async () => {
    const p = loadPlatformWithout([PEERS[0]!]);
    await expect(Promise.resolve().then(() => p.asyncStorageKV.getItem('k'))).rejects.toThrow(/@react-native-async-storage\/async-storage/);
    await expect(Promise.resolve().then(() => p.asyncStorageKV.getItem('k'))).rejects.toThrow(/install/i);
  });

  it('CL-23 secureStoreKeys().get names the package to install when expo-secure-store is missing', async () => {
    const p = loadPlatformWithout([PEERS[1]!]);
    await expect(Promise.resolve().then(() => p.secureStoreKeys().get('k'))).rejects.toThrow(/expo-secure-store/);
    await expect(Promise.resolve().then(() => p.secureStoreKeys().get('k'))).rejects.toThrow(/install/i);
  });

  it('CL-23 secureSessionStorage first use names the missing package, not a raw resolver error', async () => {
    const p = loadPlatformWithout(PEERS);
    await expect(Promise.resolve().then(() => p.secureSessionStorage.setItem('k', 'v'))).rejects.toThrow(/install .*(expo-secure-store|async-storage)/i);
  });
});

const escapeRe = (t: string) => t.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

/** True when the character at `idx` sits inside a block opened by `try {`. */
function insideTry(src: string, idx: number): boolean {
  const stack: boolean[] = [];
  for (let i = 0; i < idx; i++) {
    const c = src[i];
    if (c === '{') stack.push(/\btry\s*$/.test(src.slice(Math.max(0, i - 12), i)));
    else if (c === '}') stack.pop();
  }
  return stack.some(Boolean);
}

describe('CL-23 source guard: no bare require of an optional peer in src/platform (ARCH-R1)', () => {
  const files = readdirSync(PLATFORM).filter((f) => /\.tsx?$/.test(f));
  for (const peer of PEERS) {
    it(`CL-23 no require('${peer}') outside a try/catch`, () => {
      const offenders: string[] = [];
      for (const f of files) {
        const src = readFileSync(join(PLATFORM, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length)).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length));
        const re = new RegExp(`require\\(\\s*['"]${escapeRe(peer)}['"]\\s*\\)`, 'g');
        for (let m = re.exec(src); m; m = re.exec(src)) if (!insideTry(src, m.index)) offenders.push(`${f}:${src.slice(0, m.index).split('\n').length}`);
      }
      expect(offenders).toEqual([]);
    });
  }

  it('CL-23 the guard itself sees a bare require (control)', () => {
    const bad = "const a = () => require('expo-secure-store');";
    const ok = "const a = () => { try { return require('expo-secure-store'); } catch { throw new Error('x'); } };";
    expect(insideTry(bad, bad.indexOf('require'))).toBe(false);
    expect(insideTry(ok, ok.indexOf('require'))).toBe(true);
  });
});
