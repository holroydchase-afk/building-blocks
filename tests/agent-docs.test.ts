// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AD-1..AD-6 (docs/product/SPEC-AGENT-DOCS-AND-PACKAGING.md, PR 1). Written first (red) by qa-tdd, 2026-12-03.
// Interface assumed for the script: node scripts/gen-llms.mjs [--check] [--docs <dir>] [--out <file>]
//   default docs dir docs/components, default out llms.txt at the repo root; --check writes nothing and
//   exits 1 when generating from --docs would differ from the committed --out file.
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const exists = (...p: string[]) => fs.existsSync(path.join(ROOT, ...p));
const agentMd = () => (exists('AGENT.md') ? read('AGENT.md') : '');
const llms = () => (exists('llms.txt') ? read('llms.txt') : '');
const gen = (...args: string[]) => spawnSync('node', [path.join(ROOT, 'scripts', 'gen-llms.mjs'), ...args], { cwd: ROOT, encoding: 'utf8' });
const missingScript = (r: { stderr: string }) => /Cannot find module|MODULE_NOT_FOUND/.test(r.stderr);

const pkg = JSON.parse(read('package.json')) as { exports: Record<string, unknown> };
const SUBPATHS = Object.keys(pkg.exports).filter((k) => k !== './package.json');

// Same product-word list as CL-10 in tests/contract.test.ts.
const BAD = /hearth|grandparent|postcard|\bfamily\b|\bcircles?\b/i;
const scrub = (l: string) => l.replace(/font[-_. ]?family|\bfamily:|['"][\w.]*circle[\w.]*['"]/gi, '');
const NEGATED = /\b(never|do not|don't|must not|not)\b/i;

describe('AD-1 AGENT.md lists every layer', () => {
  it('AD-1 AGENT.md exists at the repo root', () => {
    expect(exists('AGENT.md')).toBe(true);
  });
  it('AD-1 every non-package.json exports subpath appears in AGENT.md', () => {
    expect(SUBPATHS.length).toBeGreaterThan(0);
    const text = agentMd();
    const missing = SUBPATHS.filter((s) => !text.includes(`@holroyd/building-blocks/${s.slice(2)}`) && !text.includes(`\`${s}\``));
    expect(text).not.toBe('');
    expect(missing).toEqual([]);
  });
});

describe('AD-2 gen-llms --check detects drift', () => {
  it('AD-2 scripts/gen-llms.mjs exists and llms.txt is committed', () => {
    expect({ script: exists('scripts', 'gen-llms.mjs'), llms: exists('llms.txt') }).toEqual({ script: true, llms: true });
  });
  it('AD-2 --check exits 0 on the committed llms.txt', () => {
    const r = gen('--check');
    expect({ status: r.status, missing: missingScript(r) }).toEqual({ status: 0, missing: false });
  });
  it('AD-2 --check exits 1 when a page\'s "What it is for" text changes (temp copy; the repo is not touched)', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ad2-'));
    try {
      const docs = path.join(tmp, 'components');
      fs.cpSync(path.join(ROOT, 'docs', 'components'), docs, { recursive: true });
      const unchanged = gen('--check', '--docs', docs);
      expect({ status: unchanged.status, missing: missingScript(unchanged) }).toEqual({ status: 0, missing: false });
      const page = path.join(docs, 'Accordion.md');
      const before = fs.readFileSync(page, 'utf8');
      const after = before.replace(/(## What it is for\n)/, '$1A changed sentence that the committed llms.txt does not have. ');
      expect(after).not.toBe(before);
      fs.writeFileSync(page, after);
      const drifted = gen('--check', '--docs', docs);
      expect(missingScript(drifted)).toBe(false);
      expect(drifted.status).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('AD-3 llms.txt covers every documented component and matches the generator', () => {
  it('AD-3 each component exported from src/native/index.ts with a docs/components page appears in llms.txt', () => {
    const api = require('../src/native') as Record<string, unknown>;
    const pages = fs.readdirSync(path.join(ROOT, 'docs', 'components')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
    const documented = pages.filter((n) => api[n] !== undefined);
    expect(documented.length).toBeGreaterThan(10);
    const text = llms();
    const missing = documented.filter((n) => !new RegExp(`\\b${n}\\b`).test(text));
    expect(text.length > 0 ? missing : documented).toEqual([]);
  });
  it('AD-3 generated output equals the committed llms.txt', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ad3-'));
    try {
      const out = path.join(tmp, 'llms.txt');
      const r = gen('--out', out);
      expect({ status: r.status, missing: missingScript(r) }).toEqual({ status: 0, missing: false });
      expect(fs.readFileSync(out, 'utf8')).toBe(llms());
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('AD-4 AGENT.md targets equal the code', () => {
  it('AD-4 AGENT.md states 44 (baseline) and 48 (Easy view), equal to the presets', () => {
    const { STANDARD_PRESET } = require('../src/native/preset') as { STANDARD_PRESET: { minTarget: number } };
    const { EASY_VIEW_PRESET } = require('../src/easy-view') as { EASY_VIEW_PRESET: { minTarget: number } };
    const text = agentMd();
    expect(text).not.toBe('');
    expect(text).toMatch(new RegExp(`\\b${STANDARD_PRESET.minTarget}\\s*(pt|points)\\b`));
    expect(text).toMatch(new RegExp(`\\b${EASY_VIEW_PRESET.minTarget}\\s*(pt|points)\\b`));
    expect([STANDARD_PRESET.minTarget, EASY_VIEW_PRESET.minTarget]).toEqual([44, 48]);
  });
});

describe('AD-5 no product words and no advice to turn off font scaling', () => {
  for (const [name, get] of [['AGENT.md', agentMd], ['llms.txt', llms]] as const) {
    it(`AD-5 ${name} exists and has no banned words`, () => {
      const text = get();
      expect(text).not.toBe('');
      const hits = text.split('\n').flatMap((l, i) => (BAD.test(scrub(l)) ? [`${name}:${i + 1}`] : []));
      expect(hits).toEqual([]);
    });
    it(`AD-5 ${name} never advises allowFontScaling={false}`, () => {
      const text = get();
      expect(text).not.toBe('');
      const hits = text.split('\n').flatMap((l, i) => (/allowFontScaling\s*=\s*\{?\s*false/.test(l) && !NEGATED.test(l) ? [`${name}:${i + 1}`] : []));
      expect(hits).toEqual([]);
    });
  }
});

describe('AD-6 linked from README and clean of personal data', () => {
  it('AD-6 README.md links AGENT.md and llms.txt', () => {
    const readme = read('README.md');
    expect(readme).toMatch(/\]\((\.\/)?AGENT\.md\)/);
    expect(readme).toMatch(/\]\((\.\/)?llms\.txt\)/);
  });
  it('AD-6 scripts/check-private.mjs finds nothing in AGENT.md or llms.txt', () => {
    expect({ agent: exists('AGENT.md'), llms: exists('llms.txt') }).toEqual({ agent: true, llms: true });
    const code = `import { scanText } from './scripts/check-private.mjs'; import fs from 'node:fs';
      const bad = ['AGENT.md','llms.txt'].flatMap((f) => scanText(fs.readFileSync(f,'utf8')).map((h) => f + ':' + h.line + ':' + h.kind));
      console.log(JSON.stringify(bad));`;
    const r = spawnSync('node', ['--input-type=module', '-e', code], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout.trim()) as string[]).toEqual([]);
    const whole = spawnSync('node', ['scripts/check-private.mjs'], { cwd: ROOT, encoding: 'utf8' });
    expect(whole.status).toBe(0);
  });
});
