// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Jest transform for create-app/index.mjs (and scripts/check-private.mjs): jest-expo runs tests as CommonJS and
// cannot load .mjs natively, so compile ESM to CJS and map import.meta.url to the file's own URL.
const babel = require('@babel/core');
module.exports = {
  process(src, filename) {
    const code = src.replace(/import\.meta\.url/g, "require('node:url').pathToFileURL(__filename).href");
    const out = babel.transformSync(code, {
      filename,
      babelrc: false,
      configFile: false,
      sourceType: 'module',
      plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
    });
    return { code: out.code };
  },
};
