// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AN-15 (docs/product/SPEC-AGENT-NATIVE-CLI.md): the registry command, the mcp server, a lowercase example and the config snippet
// are documented where agents and people look. AD-1..AD-6 and CLI-17 in agent-docs.test.ts must stay green.
// Written first (red) by qa-tdd, M1.1.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const read = (...p: string[]) => (fs.existsSync(path.join(ROOT, ...p)) ? fs.readFileSync(path.join(ROOT, ...p), 'utf8') : '');
const DOCS: Array<[string, () => string]> = [['README.md', () => read('README.md')], ['AGENT.md', () => read('AGENT.md')], ['llms.txt', () => read('llms.txt')]];
const SNIPPET = { mcpServers: { 'building-blocks': { command: 'node', args: ['../building-blocks/cli/bin.mjs', 'mcp'] } } };
const mentions = (text: string, c: string) => new RegExp(`building-blocks\\s+${c}\\b`).test(text);
/** Every {...} in the text that parses as JSON and has mcpServers, tolerant of how the snippet is wrapped across lines. */
const snippets = (text: string): unknown[] => {
  const found: unknown[] = [];
  for (let i = text.indexOf('{'); i >= 0; i = text.indexOf('{', i + 1)) {
    if (!/^\{\s*"mcpServers"/.test(text.slice(i, i + 40))) continue;
    for (let j = text.indexOf('}', i); j >= 0; j = text.indexOf('}', j + 1)) {
      try { found.push(JSON.parse(text.slice(i, j + 1))); break; } catch { /* keep growing */ }
    }
  }
  return found;
};

describe.each(DOCS)('AN-15 %s documents registry and mcp', (name, get) => {
  it(`AN-15 ${name} mentions "building-blocks registry" and "building-blocks mcp"`, () => {
    const t = get();
    expect(t).not.toBe('');
    expect(['registry', 'mcp'].filter((c) => !mentions(t, c))).toEqual([]);
  });
  it(`AN-15 ${name} has a lowercase example: building-blocks add date-picker`, () => {
    expect(get()).toMatch(/building-blocks add date-picker\b/);
  });
  // Test change (ENG-R1, UXR-R3): README keeps one sentence and links to AGENT.md instead of repeating the config snippet.
  it(`AN-15 ${name} ${name === 'README.md' ? 'links to AGENT.md for the MCP config (one sentence, no snippet copy)' : 'carries the MCP config snippet for an app root, exactly as the spec gives it'}`, () => {
    if (name === 'README.md') {
      expect(get()).toMatch(/\[AGENT\.md\]\(AGENT\.md\)/);
      expect(snippets(get())).toEqual([]);
    } else {
      expect(snippets(get())).toContainEqual(SNIPPET);
    }
  });
  it(`AN-15 ${name} also shows the clone form: node ../building-blocks/cli/bin.mjs mcp`, () => {
    expect(get()).toContain('node ../building-blocks/cli/bin.mjs mcp');
  });
});

describe('AN-15 the other places the spec calls stale', () => {
  it('AN-15 AGENT.md "Copy into an existing app" section covers registry, mcp, and says add_component sets the app up itself', () => {
    const t = read('AGENT.md');
    const section = /^##+ .*Copy into an existing app[^\n]*\n([\s\S]*?)(?=^## |\s*$(?![\s\S]))/m.exec(t)?.[1] ?? '';
    expect(section).not.toBe('');
    expect(section).toMatch(/building-blocks registry/);
    expect(section).toMatch(/building-blocks mcp/);
    expect(section).toMatch(/add_component/);
    expect(section).toMatch(/list_components|search_components|get_component/);
  });
  it('AN-15 gen-llms.mjs itself emits the registry and mcp lines, and a regenerated llms.txt is clean (--check exits 0)', () => {
    const src = read('scripts', 'gen-llms.mjs');
    expect(src).toMatch(/building-blocks registry/);
    expect(src).toMatch(/building-blocks mcp/);
    expect(src).toMatch(/add date-picker/);
    const r = spawnSync('node', [path.join(ROOT, 'scripts', 'gen-llms.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status).toBe(0);
  });
  it('AN-15 docs/GETTING-STARTED.md "Copy into an existing app" mentions registry and mcp and the add_component tool', () => {
    const t = read('docs', 'GETTING-STARTED.md');
    expect(t).toMatch(/^##+ .*Copy into an existing app/m);
    expect(t).toMatch(/building-blocks registry/);
    expect(t).toMatch(/building-blocks mcp/);
    expect(t).toMatch(/add_component/);
  });
  it('AN-15 HANDOFF.md records the agent-native CLI (SPEC-AGENT-NATIVE-CLI, mcp) and that nothing is tagged, published or checked in a real client yet', () => {
    const t = read('HANDOFF.md');
    expect(t).toMatch(/SPEC-AGENT-NATIVE-CLI|building-blocks mcp/);
    expect(t).toMatch(/AN-16/);
  });
  it('AN-15 claims stay "works from a clone": the docs do not say the bare commands work from npm or a package install', () => {
    for (const [n, get] of DOCS) {
      expect({ n, hits: get().split('\n').filter((l) => /\b(npm install|npm i|npx)\b[^\n]*building-blocks[^\n]*\b(mcp|registry)\b/.test(l) && !/github:|after a (release|tag)|once|from a tag/i.test(l)) }).toEqual({ n, hits: [] });
    }
    expect(read('AGENT.md')).toMatch(/building-blocks mcp/);
  });
  it('AN-15 the new docs keep the AD-5 rules: no product words, no advice to turn off font scaling', () => {
    const BAD = /hearth|grandparent|postcard|\bfamily\b|\bcircles?\b/i;
    const scrub = (l: string) => l.replace(/font[-_. ]?family|\bfamily:|['"][\w.]*circle[\w.]*['"]/gi, '');
    for (const [n, get] of DOCS.filter(([k]) => k !== 'README.md')) {
      const t = get();
      expect(t).not.toBe('');
      expect({ n, hits: t.split('\n').filter((l) => BAD.test(scrub(l))) }).toEqual({ n, hits: [] });
    }
    expect(read('AGENT.md')).toMatch(/building-blocks registry/);
  });
});
