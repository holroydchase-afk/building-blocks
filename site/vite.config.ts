// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The docs site (docs/eng/ADR-001-docs-site-base.md): a static Vite site that renders our components through
// react-native-web, served under /building-blocks/ (SITE-8). The react-native-web plugin is the one Storybook's
// framework already ships (`@storybook/react-native-web-vite/vite-plugin`), so this adds no dependency.
// Page data is generated at build time by scripts/site-pages.mjs (SITE-9..11) and served as `virtual:site-pages`;
// every component page is a real file at components/<slug>/index.html, so deep links work on Pages.
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { storybookReactNativeWeb } from '@storybook/react-native-web-vite/vite-plugin';
import { siteData, agentFiles } from '../scripts/site-pages.mjs';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const VIRTUAL = 'virtual:site-pages';

function sitePages(): Plugin {
  const data = siteData();
  return {
    name: 'site-pages',
    enforce: 'post',
    resolveId: (id) => (id === VIRTUAL ? `\0${VIRTUAL}` : null),
    load(id) {
      if (id !== `\0${VIRTUAL}`) return null;
      const pages = data.pages.map(({ storyFile: _f, ...p }) => p);
      const imports = data.pages.map((p, i) => `import * as s${i} from ${JSON.stringify(p.storyFile)};`).join('\n');
      const stories = data.pages.map((p, i) => `${JSON.stringify(p.slug)}: s${i}`).join(', ');
      return `${imports}\nexport const site = ${JSON.stringify({ ...data, pages })};\nexport const stories = { ${stories} };\n`;
    },
    generateBundle(_opts, bundle) {
      for (const [fileName, source] of Object.entries(agentFiles())) this.emitFile({ type: 'asset', fileName, source });
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') return;
      // Component pages get the same shell minus the root-only ARC-R5 redirect.
      const html = String(index.source).replace(/\s*<!-- storybook-redirect:[\s\S]*?<!-- \/storybook-redirect -->/, '');
      for (const p of data.pages) {
        this.emitFile({
          type: 'asset',
          fileName: `components/${p.slug}/index.html`,
          source: html.replace(/<title>[^<]*<\/title>/, `<title>${p.name} - Building Blocks</title>`),
        });
      }
    },
  };
}

export default defineConfig({
  root: here('.'),
  base: '/building-blocks/',
  plugins: [storybookReactNativeWeb(), sitePages()],
  // expo-symbols reaches the browser with a bare require(); the same stand-in Storybook uses.
  resolve: { alias: { 'expo-symbols': here('../.storybook/expo-symbols-web.tsx') } },
  build: { outDir: here('../site-dist'), emptyOutDir: true },
});
