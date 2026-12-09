// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Review round 1 for the agent-native CLI: UXR-R1..R8 (docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md, AC-R1..R8)
// and PS-R1..R3, PS-R4 (docs/runs/2026-12-08-privacy-security-agent-native-cli.md). Written first (red) by qa-tdd.
// Not covered: UXR-R3 live-client folder (needs a real client), UXR-R7(c) the TTY hint (needs a pty), PS-R5, PS-R6 (P3, not cheap).
import fs from 'fs';
import path from 'path';
import { makeApp, ROOT, run, tmp } from './helpers';
import { INIT, INITIALIZED, line, mcpRun, payload, rpc, textOf, tool, tools, type Json } from './mcp-helpers';

const read = (...p: string[]): string => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const addDoc = (app: string, args: Json) => tool(app, 'add_component', args);
const listing = (dir: string): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String) : []);

describe('UXR-R1 search matches plain phrases and suggests near names', () => {
  it('UXR-R1 "date picker", "Date-Picker" and "date_picker" put DatePicker first', async () => {
    const { results } = await tools(makeApp(), [['search_components', { query: 'date picker' }], ['search_components', { query: 'Date-Picker' }], ['search_components', { query: 'date_picker' }]]);
    for (const r of results) {
      const t = textOf(r);
      const firstRow = t.split('\n').find((l) => /^- /.test(l)) ?? t.slice(0, 120);
      expect({ firstRow: /^- DatePicker\b/.test(firstRow) ? 'DatePicker' : firstRow }).toEqual({ firstRow: 'DatePicker' });
    }
  });
  it('UXR-R1 a query with no match names up to 3 near components ("datepickr" -> DatePicker)', async () => {
    const t = textOf(await tool(makeApp(), 'search_components', { query: 'datepickr' }));
    expect(t).toMatch(/Did you mean:?[^\n]*DatePicker/);
  });
});

describe('UXR-R2 add_component speaks as a tool, not as the CLI', () => {
  it('UXR-R2 fresh app: no "Next: building-blocks", one merged npx expo install line, "Import where you use it"', async () => {
    const t = textOf(await addDoc(makeApp(), { name: 'DatePicker' }));
    expect(t).not.toMatch(/Next: building-blocks/);
    const installs = t.split('\n').filter((l) => /npx expo install/.test(l));
    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatch(/expo-symbols/);
    expect(installs[0]).toMatch(/react-native-safe-area-context/);
    expect(t).toMatch(/Import where you use it/);
  });
});

describe('UXR-R3 wrong-folder error and the config snippet', () => {
  it('UXR-R3 server started in a folder with no package.json names that folder and "app\'s root"', async () => {
    const dir = tmp('cli-nopkg-');
    const r = await tool(dir, 'add_component', { name: 'Button' });
    expect(r.isError).toBe(true);
    const t = textOf(r);
    expect(t.includes(dir) || t.includes(fs.realpathSync(dir))).toBe(true);
    expect(t).toMatch(/app's root/);
  });
  it('UXR-R3 AGENT.md gives the claude mcp add one-liner and says the path is relative to the app\'s root', () => {
    const a = read('AGENT.md');
    expect(a).toMatch(/claude mcp add building-blocks/);
    expect(a).toMatch(/relative to the app's root/);
  });
  it.each(['README.md', 'docs/GETTING-STARTED.md'])('UXR-R3 %s keeps one sentence and a link to AGENT.md, not a second copy of the snippet', (f) => {
    const own = read(f);
    expect(own).not.toMatch(/"mcpServers"/);
    expect(own).toMatch(/AGENT\.md/);
  });
  it('UXR-R3 llms.txt keeps a snippet identical to the one in AGENT.md', () => {
    const re = /\{\s*"mcpServers"[^\n]*\}\}\}/;
    expect(re.exec(read('llms.txt'))?.[0]).toBe(re.exec(read('AGENT.md'))?.[0]);
  });
});

describe('UXR-R4 get_component is small by default', () => {
  it('UXR-R4 Chip: default result under 20 KB, every file listed with its size', async () => {
    const r = await tool(makeApp(), 'get_component', { name: 'Chip' });
    expect(JSON.stringify(r).length).toBeLessThan(20 * 1024);
    const files = payload(r).files as Array<{ path: string; size?: number; text?: string }>;
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect({ path: f.path, size: typeof f.size }).toEqual({ path: f.path, size: 'number' });
  });
  it('UXR-R4 files:[one path] returns only that file\'s text', async () => {
    const r = await tool(makeApp(), 'get_component', { name: 'Chip', files: ['native/kit.tsx'] }); // test change (ENG-R4): Chip lives in native/kit.tsx
    const files = (payload(r).files as Array<{ path: string; text?: string }>).filter((f) => f.text !== undefined);
    expect(files.map((f) => f.path)).toEqual(['native/kit.tsx']);
    expect(files[0]!.text).toBe(read('src', 'native/kit.tsx'));
  });
});

describe('UXR-R5 add_component has structuredContent', () => {
  it('UXR-R5 carries initRan, written, identical, kept, imports, install', async () => {
    const r = await addDoc(makeApp(), { name: 'Badge' });
    const p = r.structuredContent as Json | undefined;
    expect(p).toBeDefined();
    expect(Object.keys(p ?? {})).toEqual(expect.arrayContaining(['initRan', 'written', 'identical', 'kept', 'imports', 'install']));
    expect(p?.initRan).toBe(true);
  });
});

describe('UXR-R6 hooks are reachable through MCP', () => {
  it('UXR-R6 list_components kind:"hook" lists useTheme and get_component reads it', async () => {
    const { results } = await tools(makeApp(), [['list_components', { kind: 'hook' }], ['get_component', { name: 'useTheme' }]]);
    expect(textOf(results[0]!)).toMatch(/useTheme/);
    expect(results[1]!.isError).not.toBe(true);
    expect(textOf(results[1]!)).not.toMatch(/Unknown component/);
  });
});

describe('UXR-R7 small gaps', () => {
  it('UXR-R7 registry --json exits 0 with the same stdout as registry', () => {
    const app = makeApp();
    const plain = run(['registry'], app);
    const json = run(['registry', '--json'], app);
    expect({ status: json.status, same: json.stdout === plain.stdout }).toEqual({ status: 0, same: true });
  });
  it('UXR-R7 every registry entry has a one-line summary', () => {
    const m = JSON.parse(run(['registry'], makeApp()).stdout) as { components: Array<{ name: string; summary?: string }> };
    expect(m.components.filter((c) => typeof c.summary !== 'string' || c.summary === '' || c.summary.includes('\n')).map((c) => c.name)).toEqual([]);
  });
  it('UXR-R7 a search with more than 10 matches says "Showing 10 of N"', async () => {
    expect(textOf(await tool(makeApp(), 'search_components', { query: 'e' }))).toMatch(/Showing 10 of \d+/);
  });
});

describe('UXR-R8 AGENT.md opens with a quick start and has no #<tag> placeholder', () => {
  it('UXR-R8 first section is the quick start with the config snippet and "list, get, add"', () => {
    const a = read('AGENT.md');
    const sections = a.split(/^## /m).slice(1);
    const first = sections[0] ?? '';
    expect(first.split('\n')[0]).toMatch(/quick start/i);
    expect(first).toMatch(/"mcpServers"/);
    expect(first).toMatch(/list[\s\S]*get[\s\S]*add/);
  });
  it('UXR-R8 no `#<tag>` placeholder anywhere in AGENT.md', () => {
    expect(read('AGENT.md')).not.toMatch(/#<tag>/);
  });
});

describe('PS-R1 an agent-chosen dir cannot point at tool-trusted folders', () => {
  it.each(['.git', '.github/workflows', '.claude', '.husky', 'node_modules', 'node_modules/native', '.hidden'])('PS-R1 add_component dir "%s" is refused and nothing is written', async (dir) => {
    const app = makeApp();
    const before = listing(app);
    const r = await addDoc(app, { name: 'Button', dir });
    expect({ dir, isError: r.isError }).toEqual({ dir, isError: true });
    expect(listing(app)).toEqual(before);
  });
  it('PS-R1 a normal dir ("lib/ui") still works', async () => {
    const app = makeApp();
    const r = await addDoc(app, { name: 'Button', dir: 'lib/ui' });
    expect(r.isError).not.toBe(true);
    expect(fs.existsSync(path.join(app, 'lib', 'ui'))).toBe(true);
  });
});

describe('PS-R2 input size limits', () => {
  it('PS-R2 a 1 MB name is refused fast, without echoing it back', async () => {
    const t0 = Date.now();
    const r = await tool(makeApp(), 'get_component', { name: 'x'.repeat(1024 * 1024) });
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(r.isError).toBe(true);
    expect(textOf(r).length).toBeLessThan(1000);
  }, 30000);
  it('PS-R2 a 100 KB query and a 100 KB dir are refused without echoing', async () => {
    const { results } = await tools(makeApp(), [['search_components', { query: 'q'.repeat(100_000) }], ['add_component', { name: 'Button', dir: 'd'.repeat(100_000) }]]);
    for (const r of results) {
      expect(r.isError).toBe(true);
      expect(textOf(r).length).toBeLessThan(1000);
    }
  });
  it('PS-R2 a 2 MB input line gets -32600 and the server still answers the next request', async () => {
    const s = await mcpRun({ cwd: makeApp(), input: `${line(INIT)}${line(INITIALIZED)}${'a'.repeat(2 * 1024 * 1024)}\n${line(rpc(9, 'ping'))}` });
    expect(s.replies.some((x) => x.error?.code === -32600)).toBe(true);
    expect(s.replies.find((x) => x.id === 9)?.error).toBeUndefined();
    expect(s.replies.some((x) => x.id === 9)).toBe(true);
  });
});

describe('PS-R3 the agent\'s dir is not persisted into building-blocks.json unless it is allowed', () => {
  it('PS-R3 a refused dir leaves no building-blocks.json naming it', async () => {
    const app = makeApp();
    await addDoc(app, { name: 'Button', dir: '.github/workflows' });
    const cfg = path.join(app, 'building-blocks.json');
    expect(fs.existsSync(cfg) ? fs.readFileSync(cfg, 'utf8') : '').not.toMatch(/\.github/);
  });
});

describe('PS-R4 a directory where a file should go is refused before any write', () => {
  it('PS-R4 add_component answers with a clear refusal, not an internal error, and writes no other file', async () => {
    const app = makeApp();
    expect(run(['init'], app).status).toBe(0);
    const kit = path.join(app, 'src', 'building-blocks', 'native', 'kit.tsx');
    fs.rmSync(kit, { force: true });
    fs.mkdirSync(kit, { recursive: true });
    const before = listing(app);
    const r = await addDoc(app, { name: 'Badge' });
    expect(r.isError).toBe(true);
    expect(textOf(r)).not.toMatch(/internal error/i);
    expect(listing(app)).toEqual(before);
  });
});
