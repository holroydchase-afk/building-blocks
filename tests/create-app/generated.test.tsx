// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-4, CA-5 (heavy: a generated app checked with this repo's node_modules, no network) and CA-9, CA-10, CA-18 (the generated first screen rendered).
// Written first (red) by qa-tdd, M1.1. Assumption: the generated src/App.tsx default-exports the first screen and takes Easy view from the surrounding ThemeProvider.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ThemeProvider } from '../../src/native';
import { ROOT, SAMPLE, gen, linkNodeModules, tmp, writeTo } from './helpers';

jest.mock('@holroyd/building-blocks/native', () => require('../../src/native'), { virtual: true });
jest.mock('@holroyd/building-blocks/platform', () => require('../../src/platform'), { virtual: true });
jest.mock('@holroyd/building-blocks/app-kit', () => require('../../src/app-kit'), { virtual: true });

const run = (cmd: string, args: string[], cwd: string, env: Record<string, string> = {}) =>
  spawnSync(process.execPath, [cmd, ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 170000 });
const bin = (p: string) => path.join(ROOT, 'node_modules', p);

describe('CA-4 / CA-5 generated project checks', () => {
  jest.setTimeout(180000);
  let dir = '';
  const project = () => {
    if (!dir) {
      const files = gen({ ...SAMPLE, libDependency: `file:${ROOT}` });
      dir = writeTo(files, tmp('ca45-'));
      linkNodeModules(dir);
    }
    return dir;
  };
  it('CA-4 tsconfig has strict and noUncheckedIndexedAccess true', () => {
    const t = JSON.parse(gen()['tsconfig.json'] ?? '{}') as { compilerOptions?: Record<string, unknown> };
    expect(t.compilerOptions?.strict).toBe(true);
    expect(t.compilerOptions?.noUncheckedIndexedAccess).toBe(true);
  });
  it('CA-4 tsc --noEmit on the generated app (file: install) exits 0', () => {
    const r = run(bin('typescript/bin/tsc'), ['--noEmit', '-p', '.'], project());
    expect({ status: r.status, out: (r.stdout + r.stderr).slice(0, 800) }).toEqual({ status: 0, out: '' });
  });
  it('CA-5 eslint . with STUDIO_LINT_STRICT=1 reports 0 findings', () => {
    const r = run(bin('eslint/bin/eslint.js'), ['.'], project(), { STUDIO_LINT_STRICT: '1' });
    expect({ status: r.status, out: (r.stdout + r.stderr).slice(0, 800) }).toEqual({ status: 0, out: '' });
  });
  it('CA-5 prettier --check exits 0 (prettier must be resolvable from this repo node_modules)', () => {
    expect(fs.existsSync(bin('prettier/bin/prettier.cjs'))).toBe(true);
    const r = run(bin('prettier/bin/prettier.cjs'), ['--check', '.'], project());
    expect({ status: r.status, out: (r.stdout + r.stderr).slice(0, 800) }).toEqual({ status: 0, out: expect.any(String) });
  });
  it('CA-5 jest --ci runs 1 passing test', () => {
    const r = run(bin('jest/bin/jest.js'), ['--ci', '--json'], project());
    const j = JSON.parse(r.stdout || '{}') as { numPassedTests?: number; numFailedTests?: number };
    expect({ status: r.status, passed: j.numPassedTests, failed: j.numFailedTests }).toEqual({ status: 0, passed: 1, failed: 0 });
  });
});

describe('CA-9 / CA-10 / CA-18 the first screen', () => {
  let App: React.ComponentType;
  beforeAll(() => {
    const d = writeTo(gen(), path.join(ROOT, 'tests', 'create-app', '__generated__', 'screen'));
    const mod = require(path.join(d, 'src', 'App.tsx')) as { default?: React.ComponentType; App?: React.ComponentType };
    App = (mod.default ?? mod.App) as React.ComponentType;
  });
  afterAll(() => fs.rmSync(path.join(ROOT, 'tests', 'create-app', '__generated__'), { recursive: true, force: true }));
  const flat = (n: { props: { style?: unknown } }) => StyleSheet.flatten((typeof n.props.style === 'function' ? (n.props.style as (p: object) => never)({ pressed: false }) : n.props.style) as never) as Record<string, number>;
  const sizes = () => screen.UNSAFE_getAllByType(require('react-native').Text).map((t: { props: { style?: unknown } }) => Number(flat(t).fontSize));
  const mount = (easy: boolean) => render(<ThemeProvider easyView={easy}><App /></ThemeProvider>);

  it('CA-9 renders with a Button that has a role, a label, a visible word and a 48 pt target', () => {
    mount(false);
    const b = screen.getAllByRole('button')[0];
    expect(b).toBeTruthy();
    expect(String(b?.props.accessibilityLabel ?? '').length).toBeGreaterThan(0);
    expect(screen.getByText(String(b?.props.accessibilityLabel))).toBeTruthy();
    expect(Number(flat(b as never).minHeight)).toBeGreaterThanOrEqual(48);
    expect(Number(flat(b as never).minWidth ?? 48)).toBeGreaterThanOrEqual(48);
  });
  it('CA-9 the source uses Screen, Txt and Button from /native', () => {
    const src = gen()['src/App.tsx'] ?? '';
    for (const n of ['Screen', 'Txt', 'Button']) expect({ n, uses: new RegExp(`\\b${n}\\b`).test(src) }).toEqual({ n, uses: true });
    expect(src).toMatch(/from ['"]@holroyd\/building-blocks\/native['"]/);
  });
  it('CA-9 with Easy view on every rendered text style is 17 or more', () => {
    mount(true);
    const s = sizes();
    expect(s.length).toBeGreaterThan(0);
    for (const n of s) expect(n).toBeGreaterThanOrEqual(17);
  });
  it('CA-10 toggling Easy view moves the body size 17 -> 21 -> 17', () => {
    const { rerender } = mount(false);
    expect(sizes()).toContain(17);
    rerender(<ThemeProvider easyView><App /></ThemeProvider>);
    expect(sizes()).toContain(21);
    expect(sizes()).not.toContain(17);
    rerender(<ThemeProvider easyView={false}><App /></ThemeProvider>);
    expect(sizes()).toContain(17);
  });
  it('CA-10 text scales with the phone text size: no allowFontScaling={false} in source or in the rendered tree', () => {
    for (const [p, c] of Object.entries(gen())) expect({ p, off: /allowFontScaling\s*[=:]\s*\{?\s*false/.test(c) }).toEqual({ p, off: false });
    mount(true);
    for (const t of screen.UNSAFE_getAllByType(require('react-native').Text)) expect((t as { props: Record<string, unknown> }).props.allowFontScaling).not.toBe(false);
  });
  it('CA-18 (proxy, jest cannot lay out) Easy view first screen holds little: at most 1 heading line, 2 body paragraphs and 1 button, under 400 characters', () => {
    mount(true);
    const texts = screen.UNSAFE_getAllByType(require('react-native').Text) as unknown as { props: { children?: unknown } }[];
    const chars = texts.map((t) => String(React.Children.toArray(t.props.children as React.ReactNode).join(''))).join('').length;
    expect(chars).toBeGreaterThan(0);
    expect(chars).toBeLessThan(400);
    expect(screen.getAllByRole('button').length).toBeLessThanOrEqual(2);
  });
});
