// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AN-14 no network, telemetry or extra dependency (docs/product/SPEC-AGENT-NATIVE-CLI.md; CLI-16 extended to registry.mjs and the mcp code).
// Written first (red) by qa-tdd, M1.1: cli/registry.mjs and the mcp server do not exist yet.
import fs from 'fs';
import path from 'path';
import { ROOT } from './helpers';

const cliDir = path.join(ROOT, 'cli');
const files = (): string[] => (fs.existsSync(cliDir) ? (fs.readdirSync(cliDir, { recursive: true }) as string[]).filter((f) => /\.(mjs|js|cjs|ts)$/.test(f)).map((f) => path.join(cliDir, f)) : []);
const text = (f: string) => fs.readFileSync(f, 'utf8');
/** The files that must stay offline and child-process free: the registry reader and whatever answers the MCP methods. */
const guarded = (): string[] => files().filter((f) => path.basename(f) === 'registry.mjs' || /tools\/(list|call)/.test(text(f)));

describe('AN-14 the registry and the mcp server use Node only, offline, with no child process', () => {
  it('AN-14 cli/registry.mjs exists and at least one other cli file implements the MCP methods (tools/list, tools/call)', () => {
    const names = guarded().map((f) => path.relative(cliDir, f)).sort();
    expect(names).toContain('registry.mjs');
    expect(names.length).toBeGreaterThanOrEqual(2);
  });
  it('AN-14 none of them imports http, https, http2, net, tls, dgram, dns, worker_threads or child_process, or calls fetch, XMLHttpRequest or WebSocket', () => {
    const g = guarded();
    expect(g.length).toBeGreaterThan(1);
    const bad = g.flatMap((f) => text(f).split('\n').flatMap((l, i) => (
      /(?:from|import|require)\s*\(?\s*['"](?:node:)?(?:https?|http2|net|tls|dgram|dns|worker_threads|child_process)(?:\/[^'"]*)?['"]/.test(l)
      || /\b(?:fetch|XMLHttpRequest|WebSocket|execSync|spawnSync|execFile|spawn)\s*\(/.test(l) || /\bnew\s+(?:XMLHttpRequest|WebSocket)\b/.test(l)
        ? [`${path.relative(ROOT, f)}:${i + 1}`] : [])));
    expect(bad).toEqual([]);
  });
  it('AN-14 child_process is still imported by at most the one create delegation file (CLI-16), never by the registry or the server', () => {
    const users = files().filter((f) => /child_process/.test(text(f)));
    expect(guarded().length).toBeGreaterThan(1);
    expect(users.length).toBeLessThanOrEqual(1);
    expect(users.filter((f) => guarded().includes(f))).toEqual([]);
  });
  it('AN-14 every cli import is a node: builtin or a relative file, and no telemetry or analytics word appears', () => {
    expect(guarded().length).toBeGreaterThan(1);
    const imports = files().flatMap((f) => [...text(f).matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!));
    expect(imports.filter((s) => !s.startsWith('node:') && !s.startsWith('.'))).toEqual([]);
    expect(files().filter((f) => /telemetry|analytics|posthog|sentry|mixpanel/i.test(text(f)))).toEqual([]);
  });
  it('AN-14 package.json dependencies are unchanged (the official MCP SDK is not added)', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@noble/ciphers', '@noble/curves', '@noble/hashes', 'jpeg-js', 'ts-mls']);
    expect(guarded().length).toBeGreaterThan(1);
  });
  it('AN-14 the server writes protocol with stdout only and logs with stderr: no console.log in the mcp code', () => {
    const g = guarded();
    expect(g.length).toBeGreaterThan(1);
    expect(g.filter((f) => /\bconsole\.(log|info|debug)\s*\(/.test(text(f)))).toEqual([]);
  });
});
