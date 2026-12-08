// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Storybook runs on the web, where the icon renderer draws text glyphs and never mounts SymbolView. The real expo-symbols
// web entry still pulls Android font files in with a bare `require(...)`, which throws `require is not defined` in the
// browser and leaves every story blank. This stand-in keeps the import harmless.
import type { ReactNode } from 'react';

export function SymbolView(): ReactNode {
  return null;
}
