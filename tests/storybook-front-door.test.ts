// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SB-1..SB-9, SB-13, SB-14 (docs/product/SPEC-STORYBOOK-FRONT-DOOR.md): the hosted Storybook opens on Introduction, then
// Getting started, with search left on. Source-file checks only; the built-index checks (SB-10, SB-11) live in
// scripts/tests/storybook-front-door.test.mjs. Written first (red) by qa-tdd, 2026-12-04. Never edited to get green.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const DOCS_DIR = join(ROOT, 'src', 'docs');
const PAGES = ['Introduction.mdx', 'GettingStarted.mdx'] as const;

/** Read a repo file, or fail with a clear reason (a missing page is a red test, never a quiet pass). */
const read = (rel: string): string => {
  const p = join(ROOT, rel);
  if (!existsSync(p)) throw new Error(`${rel} does not exist (0 entries found)`);
  return readFileSync(p, 'utf8');
};
const readIfPresent = (rel: string): string => (existsSync(join(ROOT, rel)) ? readFileSync(join(ROOT, rel), 'utf8') : '');
const intro = (): string => read('src/docs/Introduction.mdx');
const started = (): string => read('src/docs/GettingStarted.mdx');
const guide = (): string => read('docs/GETTING-STARTED.md');

/** Lines inside ``` fences, trimmed, blanks and comment lines dropped. */
const fenced = (text: string): string[] => {
  const out: string[] = [];
  let inside = false;
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) { inside = !inside; continue; }
    if (inside && line.trim() && !line.trim().startsWith('#')) out.push(line.trim());
  }
  return out;
};
const COMMAND = /^(npm|npx|node|git|cd|npm_config_\w+=\S+\s+npx)\b/;
const commands = (text: string): string[] => fenced(text).filter((l) => COMMAND.test(l));
const installTag = (text: string): string | undefined =>
  /npm install github:holroydchase-afk\/building-blocks#(v\d+\.\d+\.\d+)/.exec(text)?.[1];

describe('SB-13 the front-door pages exist (an empty src/docs fails, never passes quietly)', () => {
  const found = (): string[] => (existsSync(DOCS_DIR) ? readdirSync(DOCS_DIR).filter((f) => f.endsWith('.mdx')) : []);
  it('SB-13 src/docs has both MDX files; 0 entries found fails', () => {
    const entries = found();
    expect({ count: entries.length, missing: PAGES.filter((p) => !entries.includes(p)) }).toEqual({ count: 2, missing: [] });
  });
});

describe('SB-1 Introduction page', () => {
  it('SB-1 has Meta title "Introduction"', () => {
    expect(intro()).toMatch(/<Meta\s+title="Introduction"\s*\/>/);
  });
  it('SB-1 shows the name and a one-line promise (accessible, React Native, theme, app layers, MIT)', () => {
    const t = intro();
    expect(t).toMatch(/Building Blocks/);
    const promise = t.split('\n').find((l) => /accessible/i.test(l) && /React Native/.test(l) && /theme/i.test(l) && /\bMIT\b/.test(l));
    expect(promise).toBeDefined();
    expect(promise).toMatch(/layers?/i);
  });
  it('SB-1 shows the install line with a version tag', () => {
    expect(intro()).toMatch(/^\s*npm install github:holroydchase-afk\/building-blocks#v\d+\.\d+\.\d+\s*$/m);
  });
  it('SB-1 links to the GitHub repo, to Getting started and to the Native components', () => {
    const t = intro();
    expect(t).toMatch(/https:\/\/github\.com\/holroydchase-afk\/building-blocks/);
    expect(t).toMatch(/path=\/docs\/getting-started--docs/);
    expect(t).toMatch(/path=\/(docs|story)\/native-/);
  });
});

describe('SB-2 the install tag equals the tag in docs/GETTING-STARTED.md', () => {
  it('SB-2 the guide itself names a tag (else the parity check proves nothing)', () => {
    expect(installTag(guide())).toMatch(/^v\d+\.\d+\.\d+$/);
  });
  it('SB-2 Introduction install tag equals the guide tag', () => {
    expect(installTag(intro())).toBe(installTag(guide()));
  });
  it('SB-2 Getting started install tag equals the guide tag', () => {
    expect(installTag(started())).toBe(installTag(guide()));
  });
});

describe('SB-3 Getting started page', () => {
  it('SB-3 has Meta title "Getting started"', () => {
    expect(started()).toMatch(/<Meta\s+title="Getting started"\s*\/>/);
  });
  it('SB-3 part 1: install with the peers note', () => {
    const t = started();
    expect(t).toMatch(/npm install github:holroydchase-afk\/building-blocks#v/);
    expect(t).toMatch(/peer/i);
  });
  it('SB-3 part 2: the minimal ThemeProvider plus Screen example, copied from the guide', () => {
    const t = started();
    expect(t).toMatch(/<ThemeProvider/);
    expect(t).toMatch(/<Screen/);
    const g = guide();
    const block = /```tsx\n([\s\S]*?)```/.exec(g)?.[1] ?? '';
    expect(block).toContain('ThemeProvider');
    const mdxLines = new Set(t.split('\n').map((l) => l.trim()));
    const missing = block.split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => !mdxLines.has(l));
    expect(missing).toEqual([]);
  });
  it('SB-3 part 3: the pick-your-layers table has one row for each of the ten layers', () => {
    // UX-R1: the layers are list lines ("- `/native`: ...") now that MDX has no table support.
    const rows = started().split('\n').filter((l) => l.trim().startsWith('|') || l.startsWith('- `'));
    const layers = ['/native', '/platform', '/app-kit', '/media', '/crypto', '/media-cache', '/upload', '/messenger', '/chat', '/visibility'];
    const missing = layers.filter((layer) => !rows.some((r) => r.includes(`\`${layer}\``)));
    expect(missing).toEqual([]);
  });
  it('SB-3 part 4: the create-app line carries the same tag', () => {
    const line = started().split('\n').find((l) => /npx github:holroydchase-afk\/building-blocks#v\d+\.\d+\.\d+/.test(l));
    expect(line).toBeDefined();
    expect(line).toContain(`#${installTag(guide())}`);
  });
});

describe('SB-4 no product words in the front-door pages', () => {
  const FORBIDDEN = /hearth|family|photo|grandparent|component library/i;
  it.each(PAGES)('SB-4 %s has no forbidden word', (name) => {
    const text = read(`src/docs/${name}`);
    expect(text.match(new RegExp(FORBIDDEN.source, 'gi')) ?? []).toEqual([]);
  });
});

describe('SB-5 truthful claims', () => {
  it.each(PAGES)('SB-5 %s says it is not on npm and states no download, star or user count', (name) => {
    const text = read(`src/docs/${name}`);
    if (name === 'Introduction.mdx' || name === 'GettingStarted.mdx') expect(text).toMatch(/not on npm/i);
    expect(text).not.toMatch(/\d+\s*(downloads|stars|users)/i);
  });
  it('SB-5 the pages say it installs from GitHub', () => {
    expect(started()).toMatch(/GitHub/);
    expect(intro()).toMatch(/GitHub/);
  });
});

describe('SB-6 main.ts lists the MDX pages and still lists stories', () => {
  const stories = (): string => /stories:\s*\[([\s\S]*?)\]/.exec(read('.storybook/main.ts'))?.[1] ?? '';
  it('SB-6 the stories globs include src/**/*.mdx', () => {
    expect(stories()).toMatch(/src\/\*\*\/\*\.mdx/);
  });
  it('SB-6 the stories globs still include *.stories', () => {
    expect(stories()).toMatch(/\*\.stories/);
  });
});

describe('SB-7 sidebar order', () => {
  it("SB-7 preview.tsx sets parameters.options.storySort.order to Introduction, Getting started, Native, Chat, '*'", () => {
    const t = read('.storybook/preview.tsx').replace(/"/g, "'");
    expect(t).toMatch(/options:\s*\{[\s\S]*storySort:\s*\{[\s\S]*?order:\s*\[\s*'Introduction',\s*'Getting started',\s*'Native',\s*'Chat',\s*'\*',?\s*\]/);
  });
});

describe('SB-8 search stays on (read only; manager.ts belongs to PR 110)', () => {
  const files = ['.storybook/main.ts', '.storybook/manager.ts', '.storybook/preview.tsx'];
  it('SB-8 no showSearch: false anywhere in the Storybook config', () => {
    for (const f of files) expect([f, /showSearch\s*:\s*false/.test(readIfPresent(f))]).toEqual([f, false]);
  });
  it('SB-8 no sidebar override that hides or disables it', () => {
    for (const f of files) expect([f, /sidebar\s*:\s*\{[^}]*(hidden|disable|showSearch|search)/i.test(readIfPresent(f))]).toEqual([f, false]);
  });
  it('SB-8 main.ts exists (the config under test is really read)', () => {
    expect(readIfPresent('.storybook/main.ts')).toContain('stories');
  });
});

// Spec correction 2026-12-04: the spec assumed "/" focuses search; the built manager binds Ctrl/Cmd+K (checked in a browser).
describe('SB-9 the Introduction names the real search shortcut (Ctrl/Cmd+K)', () => {
  it('SB-9 mentions the K shortcut next to the word search', () => {
    expect(intro()).toMatch(/<kbd>K<\/kbd>[^\n]*search|search[^\n]*<kbd>K<\/kbd>/i);
  });
});

describe('SB-14 claim parity: every command in the pages is a line in docs/GETTING-STARTED.md', () => {
  const guideLines = (): Set<string> => new Set(fenced(guide()));
  it('SB-14 the pages carry at least the install and create-app commands (0 commands found fails)', () => {
    expect(commands(intro()).length).toBeGreaterThanOrEqual(1);
    expect(commands(started()).length).toBeGreaterThanOrEqual(2);
  });
  it.each(PAGES)('SB-14 %s has no command that is missing from the guide', (name) => {
    const g = guideLines();
    const orphans = commands(read(`src/docs/${name}`)).filter((c) => !g.has(c));
    expect(orphans).toEqual([]);
  });
});

// UX-R1 (ux-reviewer, 2026-12-04, P1): MDX here has no GFM, so a pipe table rendered as raw text. Written red before the fix.
describe('UX-R1 no raw pipe table in the docs pages', () => {
  it.each(PAGES)('UX-R1 %s has no markdown table rows', (page) => {
    const src = readFileSync(join(DOCS_DIR, page), 'utf8');
    expect(src.split('\n').filter((l) => /^\s*\|.*\|\s*$/.test(l))).toEqual([]);
  });
  it('UX-R1 the layers are a list: one "- `/layer`" line each', () => {
    const lines = readFileSync(join(DOCS_DIR, 'GettingStarted.mdx'), 'utf8').split('\n');
    for (const layer of ['/native', '/platform', '/app-kit', '/media', '/crypto', '/media-cache', '/upload', '/messenger', '/chat', '/visibility']) {
      expect(lines.some((l) => l.startsWith(`- \`${layer}\``))).toBe(true);
    }
  });
});
