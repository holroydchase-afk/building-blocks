// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Types for the docs site: CSS side-effect imports, and Storybook's react-native-web Vite plugin (shipped without types).
declare module '*.css';
declare module '@storybook/react-native-web-vite/vite-plugin' {
  import type { PluginOption } from 'vite';
  export function storybookReactNativeWeb(): PluginOption[];
}
// react-dom ships without types and the repo has no @types/react-dom; the site needs only createRoot.
declare module 'react-dom/client' {
  import type { ReactNode } from 'react';
  export function createRoot(container: Element): { render(children: ReactNode): void; unmount(): void };
}
// The generated page data (site/vite.config.ts, scripts/site-pages.mjs).
declare module 'virtual:site-pages' {
  import type { ReactNode } from 'react';
  export interface SiteProp { name: string; description: string }
  export interface SitePage {
    name: string; slug: string; firstStory: string; lead: string; install: string; usage: string;
    props: SiteProp[]; sections: string[]; storybookId: string;
    doc: string; accessibility: string; standards: { name: string; items: string[] }[];
  }
  export const site: { pages: SitePage[]; blocks: { name: string; storybookId: string }[]; install: string };
  export const stories: Record<string, Record<string, { render?: () => ReactNode; decorators?: ((Story: () => ReactNode) => ReactNode)[]; parameters?: { layout?: string } } | undefined>>;
}
