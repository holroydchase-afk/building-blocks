// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// npm run build:figma: writes docs/design/figma-variables.json from figmaVariables() (src/native/semantic.ts).
// The file is generated, gitignored and not part of the package (docs/design/FIGMA.md). Needs Node 22.18 or newer
// (it runs the TypeScript source by type stripping; the hook below only adds the missing ".ts" to relative imports).
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (e?.code === 'ERR_MODULE_NOT_FOUND' && specifier.startsWith('.') && !path.extname(specifier)) return next(`${specifier}.ts`, context);
      throw e;
    }
  },
});

const { figmaVariables } = await import(new URL('../src/native/semantic.ts', import.meta.url).href);
const out = path.join(root, 'docs', 'design', 'figma-variables.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(figmaVariables(), null, 2)}\n`);
