// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R12 Hearth conformance gate (scripts/hearth-gate.sh). Written first (red) by qa-tdd, 2026-12-03.
// Everything here runs offline: --dry-run only, with local fixture directories.
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'hearth-gate.sh');
const scriptText = (): string => fs.readFileSync(SCRIPT, 'utf8');

const run = (args: string[]) =>
  spawnSync('bash', [SCRIPT, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: { ...process.env, HTTPS_PROXY: '', HTTP_PROXY: '', https_proxy: '', http_proxy: '' } });

const tmp: string[] = [];
const mkTmp = (): string => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hearth-gate-'));
  tmp.push(d);
  return d;
};
afterAll(() => tmp.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('QA-R12 hearth-gate script file', () => {
  it('QA-R12 exists and is executable', () => {
    expect(fs.existsSync(SCRIPT)).toBe(true);
    expect(fs.statSync(SCRIPT).mode & 0o111).not.toBe(0);
  });
  it('QA-R12 starts with a bash shebang and the SPDX + copyright header like smoke-create-app.sh', () => {
    const lines = scriptText().split('\n');
    expect(lines[0]).toBe('#!/usr/bin/env bash');
    expect(lines[1]).toBe('# SPDX-License-Identifier: MIT');
    expect(lines[2]).toBe('# Copyright (C) 2026 Chase Holroyd');
  });
  it('QA-R12 never publishes and never pushes', () => {
    const t = scriptText();
    expect(t).not.toMatch(/npm\s+publish/);
    expect(t).not.toMatch(/git\s+push/);
  });
});

describe('QA-R12 hearth-gate --dry-run', () => {
  it('QA-R12 exits 0 offline and names clone, install, typecheck, test in that order', () => {
    const r = run(['--dry-run']);
    expect({ status: r.status, stderr: r.stderr }).toEqual({ status: 0, stderr: '' });
    const out = r.stdout;
    const at = (re: RegExp) => out.search(re);
    const clone = at(/clone/i);
    const install = at(/install --install-links/);
    const typecheck = at(/npm run typecheck/);
    const test = at(/npm test/);
    expect(clone).toBeGreaterThanOrEqual(0);
    expect(install).toBeGreaterThan(clone);
    expect(typecheck).toBeGreaterThan(install);
    expect(test).toBeGreaterThan(typecheck);
    expect(out).toMatch(/holroydchase-afk\/hearth/);
    expect(out).toMatch(/--no-save/);
    expect(out).toContain(`file:${ROOT}`);
    expect(out).toMatch(/npm ci --ignore-scripts/);
  });
  it('QA-R12 numbers its steps', () => {
    const r = run(['--dry-run']);
    expect(r.stdout).toMatch(/^\s*1[.)]/m);
    expect(r.stdout).toMatch(/^\s*5[.)]/m);
  });
  it('QA-R12 honours --ref and --work in the plan', () => {
    const work = path.join(mkTmp(), 'w');
    const r = run(['--dry-run', '--ref', 'release-x', '--work', work]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('release-x');
    expect(r.stdout).toContain(work);
    expect(fs.existsSync(work)).toBe(false);
  });
  it('QA-R12 dry-run does not touch this repo', () => {
    const before = spawnSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).stdout;
    run(['--dry-run']);
    const after = spawnSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).stdout;
    expect(after).toBe(before);
  });
});

describe('QA-R12 hearth-gate with a local --hearth path', () => {
  it('QA-R12 a path without app/package.json fails non-zero with a clear message', () => {
    const dir = mkTmp();
    const r = run(['--dry-run', '--hearth', dir]);
    expect(r.status).not.toBe(0);
    expect(r.stderr + r.stdout).toMatch(/app\/package\.json/);
  });
  it('QA-R12 a path with app/package.json is accepted and named in the dry-run plan', () => {
    const dir = mkTmp();
    fs.mkdirSync(path.join(dir, 'app'));
    fs.writeFileSync(path.join(dir, 'app', 'package.json'), JSON.stringify({ name: 'fake-hearth-app', version: '0.0.0', scripts: { test: 'node -e "process.exit(0)"', typecheck: 'node -e "process.exit(0)"' } }));
    const r = run(['--dry-run', '--hearth', dir]);
    expect({ status: r.status, stderr: r.stderr }).toEqual({ status: 0, stderr: '' });
    expect(r.stdout).toContain(dir);
  });
});
