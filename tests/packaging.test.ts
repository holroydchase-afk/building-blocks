// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PK-1, PK-2, PK-3, PK-5, PK-6 (docs/product/SPEC-AGENT-DOCS-AND-PACKAGING.md, PR 2). Written first (red) by qa-tdd, 2026-12-03.
// PK-4 is the existing scripts/smoke-create-app.sh (run by hand, not here).
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const exists = (...p: string[]) => fs.existsSync(path.join(ROOT, ...p));

const pkg = JSON.parse(read('package.json')) as { main?: string; bin?: Record<string, string>; exports: Record<string, unknown> };

let cached: string[] | undefined;
const packed = (): string[] => {
  if (cached) return cached;
  const r = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  expect({ status: r.status, stderr: r.status === 0 ? '' : r.stderr.slice(0, 300) }).toEqual({ status: 0, stderr: '' });
  const out = JSON.parse(r.stdout) as { files: { path: string }[] }[];
  cached = out[0]!.files.map((f) => f.path);
  return cached;
};

const exportTargets = (): string[] => {
  const targets: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') targets.push(v.replace(/^\.\//, ''));
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(pkg.exports);
  return [...new Set(targets)];
};

describe('PK-1 the tarball is an allowlist', () => {
  it('PK-1 package.json declares a files allowlist', () => {
    const p = JSON.parse(read('package.json')) as { files?: string[] };
    expect(Array.isArray(p.files)).toBe(true);
  });
  it('PK-1 nothing from tests, storybook, agent, CI or scripts folders, and not index.js', () => {
    const bad = packed().filter((f) => /^(tests|\.storybook|\.rnstorybook|\.claude|\.github|scripts)\//.test(f) || f === 'index.js');
    expect(bad).toEqual([]);
  });
  it('PK-1 no __tests__, stories or test fixtures under src', () => {
    const bad = packed().filter((f) => f.startsWith('src/') && /(__tests__|__fixtures__|__mocks__|\.stories\.|\.test\.|\.spec\.|\/fixtures\/)/.test(f));
    expect(bad).toEqual([]);
  });
  it('PK-1 no docs/runs, docs/reviews or docs/cycles', () => {
    const bad = packed().filter((f) => /^docs\/(runs|reviews|cycles)\//.test(f));
    expect(bad).toEqual([]);
  });
  it('PK-1 the public files are there: AGENT.md, llms.txt, README, LICENSE, NOTICE, create-app, src, docs/components', () => {
    const files = packed();
    const has = (pred: (f: string) => boolean) => files.some(pred);
    expect({
      agent: files.includes('AGENT.md'),
      llms: files.includes('llms.txt'),
      readme: files.includes('README.md'),
      license: files.includes('LICENSE'),
      notice: files.includes('NOTICE'),
      createApp: has((f) => f.startsWith('create-app/')),
      createAppBin: files.includes('create-app/bin/create-app.mjs'),
      cli: has((f) => f.startsWith('cli/')),
      cliBin: files.includes('cli/bin.mjs'),
      cliIndex: files.includes('cli/index.mjs'),
      src: has((f) => f.startsWith('src/')),
      components: has((f) => f.startsWith('docs/components/')),
      gettingStarted: files.includes('docs/GETTING-STARTED.md'),
    }).toEqual({ agent: true, llms: true, readme: true, license: true, notice: true, createApp: true, createAppBin: true, cli: true, cliBin: true, cliIndex: true, src: true, components: true, gettingStarted: true });
  });
});

describe('PK-1 / CLI-15 the copy-in CLI ships and nothing else from scripts or tests does', () => {
  it('CLI-15 PK-1 cli/ is in the tarball, as plain JavaScript (no .ts under cli/)', () => {
    const cli = packed().filter((f) => f.startsWith('cli/'));
    expect(cli).toEqual(expect.arrayContaining(['cli/bin.mjs', 'cli/index.mjs']));
    expect(cli.filter((f) => /\.tsx?$/.test(f))).toEqual([]);
  });
  it('CLI-15 PK-1 the files allowlist names cli, and nothing from scripts/ or tests/ sneaks in with it', () => {
    const p = JSON.parse(read('package.json')) as { files?: string[] };
    expect(p.files).toContain('cli');
    expect(packed().filter((f) => /^(scripts|tests)\//.test(f))).toEqual([]);
  });
  it('CLI-15 PK-1 no test or story file under cli/ is packed', () => {
    expect(packed()).toContain('cli/bin.mjs');
    expect(packed().filter((f) => f.startsWith('cli/') && /(__tests__|\.test\.|\.spec\.|\.stories\.|fixtures)/.test(f))).toEqual([]);
  });
});

describe('PK-2 main no longer points at the catalog entry', () => {
  it('PK-2 package.json has no main, or one that is not index.js', () => {
    expect(pkg.main === undefined || !/(^|\/)index\.js$/.test(pkg.main)).toBe(true);
  });
  it('PK-2 index.js and app.json still exist for the on-device catalog (expo export in CI)', () => {
    expect({ index: exists('index.js'), app: exists('app.json') }).toEqual({ index: true, app: true });
  });
});

describe('PK-3 every exports target is in the tarball', () => {
  it('PK-3 every export target (read from package.json, 23 today) is packed', () => {
    const targets = exportTargets();
    expect(targets.length).toBeGreaterThanOrEqual(20);
    const files = new Set(packed());
    expect(targets.filter((t) => !files.has(t))).toEqual([]);
  });
});

describe('CLI-15 PK-3 the bins', () => {
  it('CLI-15 PK-3 bin has both create-app and building-blocks, and every bin target is in the tarball', () => {
    expect(Object.keys(pkg.bin ?? {}).sort()).toEqual(['building-blocks', 'create-app']);
    expect(pkg.bin!['building-blocks']!.replace(/^\.\//, '')).toBe('cli/bin.mjs');
    const files = new Set(packed());
    expect(Object.values(pkg.bin!).map((t) => t.replace(/^\.\//, '')).filter((t) => !files.has(t))).toEqual([]);
  });
  it('CLI-15 PK-3 the building-blocks bin is the one npx picks for the unscoped package name (bin named like the package)', () => {
    const unscoped = (JSON.parse(read('package.json')) as { name: string }).name.split('/').pop();
    expect(Object.keys(pkg.bin ?? {})).toContain(unscoped);
  });
  it('CLI-15 PK-3 the bin files start with a node shebang', () => {
    expect(Object.values(pkg.bin ?? {}).map((t) => [t, read(t).split('\n')[0]])).toEqual(Object.values(pkg.bin ?? {}).map((t) => [t, '#!/usr/bin/env node']));
    expect(Object.keys(pkg.bin ?? {}).length).toBe(2);
  });
});

describe('PK-5 getting-started explains publishing and local development', () => {
  const section = () => {
    const m = /^##+ .*Publishing and local development[^\n]*\n([\s\S]*?)(?=^## |\s*$(?![\s\S]))/m.exec(read('docs', 'GETTING-STARTED.md'));
    return m ? m[1]! : '';
  };
  it('PK-5 has a "Publishing and local development" section', () => {
    expect(section()).not.toBe('');
  });
  it('PK-5 says the package is source-only', () => {
    expect(section()).toMatch(/source[- ]only/i);
  });
  it('PK-5 names the Metro settings for a sibling-folder setup', () => {
    expect(section()).toMatch(/metro/i);
    expect(section()).toMatch(/watchFolders/);
    expect(section()).toMatch(/nodeModulesPaths|extraNodeModules|unstable_enableSymlinks|disableHierarchicalLookup/);
  });
  it('PK-5 says private stays until Chase gives the go', () => {
    expect(section()).toMatch(/`?private`?/);
    expect(section()).toMatch(/Chase/);
  });
});

describe('PK-6 HANDOFF records the version/tag mismatch as an open item', () => {
  it('PK-6 an open-item line names the 0.2.0 manifest and the v0.3.0 tag', () => {
    const lines = read('HANDOFF.md').split('\n');
    const hit = lines.filter((l) => /open/i.test(l) && /0\.2\.0/.test(l) && /v0\.3\.0/.test(l) && /manifest|version/i.test(l));
    expect(hit.length).toBeGreaterThan(0);
  });
});
