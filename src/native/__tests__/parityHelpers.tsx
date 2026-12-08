// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-6..BBT-8 (SPEC-BB-THEME, BB-B). Shared by the parity_* tests: how a product sets the theme up (all five settings
// and a bundled font map) and the small style readers they share. Written by qa-tdd, 2026-11-30.
import { render } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React, { type ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { ThemeProvider, type Fonts, type ThemeName } from '..';

/** A bundled three-weight font map, like a product's own (names are made up). */
export const FONTS: Fonts = { regular: 'Sample_400Regular', medium: 'Sample_500Medium', semibold: 'Sample_600SemiBold' };

export interface Setup { theme?: ThemeName; dark?: boolean; easyView?: boolean; highContrast?: boolean; reduceMotion?: boolean; fonts?: Fonts | null; os?: 'ios' | 'android' | 'web' }

/** The product's root: one ThemeProvider with every setting, and the font map unless `fonts: null`. */
export function Root({ children, fonts, ...s }: Setup & { children?: React.ReactNode }) {
  return <ThemeProvider {...s} fonts={fonts === null ? undefined : (fonts ?? FONTS)}>{children}</ThemeProvider>;
}

export function renderThemed(ui: ReactElement, s: Setup = {}) {
  return render(<Root {...s}>{ui}</Root>);
}

/** A style prop (or a Pressable's style function) as one flat object. */
export const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;

const ROOT = path.join(__dirname, '..', '..', '..');
export const rootPath = (...p: string[]) => path.join(ROOT, ...p);
export const readRoot = (...p: string[]) => fs.readFileSync(rootPath(...p), 'utf8');

/** The library's own source files (no tests, no stories) as { rel, text }. */
export function nativeSources(): { rel: string; text: string }[] {
  const dir = rootPath('src', 'native');
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.(ts|tsx)$/.test(e.name))
    .map((e) => ({ rel: `src/native/${e.name}`, text: fs.readFileSync(path.join(dir, e.name), 'utf8') }));
}
export const lineOf = (text: string, i: number) => text.slice(0, i).split('\n').length;

export const THEME_ORDER: ThemeName[] = ['paper', 'avocado', 'pomegranate', 'blood-orange', 'kiwi', 'fig', 'dragon-fruit', 'watermelon', 'beet', 'red-cabbage'];
