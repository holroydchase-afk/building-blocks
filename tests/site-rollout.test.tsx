// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-30, SITE-31, SITE-32 (docs/product/SPEC-SITE-ROLLOUT.md, PR 2): the first story of AlertDialog, BottomSheet and
// Modal is what the docs-site preview shows (site/main.tsx), so it must not be an open overlay (empty preview). Each
// first story renders exactly ONE trigger button and nothing open; pressing it opens the overlay; the other stories
// stay as they are (open at once). "Open" is measured against the unchanged Dark story: its text is the oracle.
// Written first (red) by qa-tdd, 2026-12-06. Never edited to get green.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React, { type ReactNode } from 'react';
import { MONO_PALETTE, ThemeProvider } from '../src/native';

const ROOT = join(__dirname, '..');

type Story = { render?: () => ReactNode; decorators?: ((s: () => ReactNode) => ReactNode)[] };
type PageData = { storyFile: string; firstStory: string };

/** pageData(name) straight from scripts/site-pages.mjs (does not depend on which pages the site lists). */
function pageOf(name: string): PageData {
  const code = `import { pageData } from ${JSON.stringify(join(ROOT, 'scripts', 'site-pages.mjs'))};
    const { storyFile, firstStory } = pageData(${JSON.stringify(name)});
    process.stdout.write(JSON.stringify({ storyFile, firstStory }));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`pageData(${name}) failed: ${r.stderr}`);
  return JSON.parse(r.stdout) as PageData;
}

function show(storyFile: string, exportName: string) {
  const mod = require(storyFile) as Record<string, Story>;
  const story = mod[exportName];
  if (!story?.render) throw new Error(`${storyFile}: story ${exportName} has no render`);
  const run = (story.decorators ?? []).reduce<() => ReactNode>((inner, d) => () => d(inner), story.render);
  const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: ReactNode }>;
  return render(<P palette={MONO_PALETTE} dark={false} os="web" followSystem={false}>{run()}</P>);
}

type N = { type: unknown; props: Record<string, any>; children: unknown[] }; // eslint-disable-line @typescript-eslint/no-explicit-any
const hosts = (pred: (n: N) => boolean): N[] => (screen.root as unknown as { findAll: (f: (n: N) => boolean) => N[] }).findAll((n) => typeof n.type === 'string' && pred(n));
const roleOf = (n: N) => n.props.accessibilityRole ?? n.props.role;
const buttons = () => hosts((n) => roleOf(n) === 'button' || roleOf(n) === 'link');
const dialogs = () => hosts((n) => ['dialog', 'alertdialog'].includes(roleOf(n)) || n.props.accessibilityViewIsModal === true);
const flat = (c: unknown): string => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(flat).join('') : typeof c === 'object' && c && 'children' in c ? flat((c as N).children) : '');
const texts = () => [...new Set(hosts((n) => n.type === 'Text').map((n) => flat(n.children).trim()).filter(Boolean))];
const labelOf = (n: N) => String(n.props.accessibilityLabel ?? n.props['aria-label'] ?? '');

/** The overlay's own words: what the unchanged Dark story shows when it is open. */
function oracle(storyFile: string): string[] {
  const view = show(storyFile, 'Dark');
  const t = texts();
  view.unmount();
  return t;
}

describe.each([
  ['SITE-30', 'AlertDialog'],
  ['SITE-31', 'BottomSheet'],
  ['SITE-32', 'Modal'],
] as const)('%s %s: the first story is one trigger, the overlay opens on press', (id, name) => {
  const { storyFile, firstStory } = pageOf(name);

  it(`${id} the Dark story (unchanged) is open at once, so the oracle is real`, () => {
    const words = oracle(storyFile);
    expect(words.length).toBeGreaterThan(1);
    show(storyFile, 'Dark');
    expect(texts()).toEqual(expect.arrayContaining(words));
  });

  it(`${id} the first story renders exactly one trigger button and no open overlay (preview is not empty)`, () => {
    const words = oracle(storyFile);
    show(storyFile, firstStory);
    const t = buttons().map(labelOf);
    expect({ name, triggers: t.length }).toEqual({ name, triggers: 1 });
    expect(dialogs()).toHaveLength(0);
    const shown = texts();
    const leaked = words.filter((w) => shown.includes(w) && !t.includes(w));
    expect({ name, overlayTextShownBeforeClick: leaked }).toEqual({ name, overlayTextShownBeforeClick: [] });
  });

  it(`${id} pressing the trigger opens the overlay (its words appear)`, () => {
    const words = oracle(storyFile);
    show(storyFile, firstStory);
    const trigger = buttons();
    expect(trigger).toHaveLength(1);
    fireEvent.press(trigger[0] as never);
    expect(texts()).toEqual(expect.arrayContaining(words));
  });
});

describe('SITE-31 BottomSheet: the LongContent story is unchanged (open at once, all twenty rows)', () => {
  it('SITE-31 LongContent shows Option 1 and Option 20 without a press', () => {
    const { storyFile } = pageOf('BottomSheet');
    show(storyFile, 'LongContent');
    expect(texts()).toEqual(expect.arrayContaining(['Option 1', 'Option 20']));
  });
});
