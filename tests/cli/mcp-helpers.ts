// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Helpers for the AN-* tests (docs/product/SPEC-AGENT-NATIVE-CLI.md). Written first (red) by qa-tdd, M1.1.
// Assumptions the spec leaves open (change here only):
//  - the MCP server is `node <pkg>/cli/bin.mjs mcp`, newline-delimited JSON-RPC 2.0 on stdio, cwd = the app;
//  - a tool result carries its data either as `structuredContent` or as JSON in content[0].text; `payload()` takes either;
//  - `building-blocks --help` names every command (registry and mcp included), which also lets a test tell "command missing" from a typo.
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { CLI, makePkg, ROOT, SRC } from './helpers';

export type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Fails first, with a clear message, when the command does not exist yet (an unknown first word would otherwise fall through to `create`). */
export function requireCommand(cmd: string, bin: string = CLI): void {
  const r = spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8', timeout: 30000 });
  expect({ command: cmd, listedInHelp: new RegExp(`\\b${cmd}\\b`).test(`${r.stdout}${r.stderr}`) }).toEqual({ command: cmd, listedInHelp: true });
}

export type Reply = { jsonrpc?: string; id?: unknown; result?: Json; error?: { code: number; message: string } };
export type Session = { stdout: string; stderr: string; code: number | null; lines: string[]; replies: Reply[] };

/** Starts `node <bin> mcp`, writes the input chunks (waiting delayMs between them), closes stdin and waits for exit. */
export function mcpRun(opts: { cwd: string; input: string | string[]; bin?: string; delayMs?: number; nodeArgs?: string[]; timeoutMs?: number }): Promise<Session> {
  const bin = opts.bin ?? CLI;
  requireCommand('mcp', bin);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...(opts.nodeArgs ?? []), bin, 'mcp'], { cwd: opts.cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (d: string) => { stdout += d; });
    child.stderr.setEncoding('utf8').on('data', (d: string) => { stderr += d; });
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error(`mcp server did not exit after stdin closed within ${opts.timeoutMs ?? 20000} ms\nstdout: ${stdout}\nstderr: ${stderr}`)); }, opts.timeoutMs ?? 20000);
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      const lines = stdout.split('\n').filter((l) => l !== '');
      const replies = lines.map((l) => { try { return JSON.parse(l) as Reply; } catch { return { error: { code: -1, message: `NOT JSON: ${l}` } } as Reply; } });
      resolve({ stdout, stderr, code, lines, replies });
    });
    const chunks = Array.isArray(opts.input) ? opts.input : [opts.input];
    void (async () => {
      for (const c of chunks) {
        child.stdin.write(c);
        if (chunks.length > 1) await new Promise((r) => setTimeout(r, opts.delayMs ?? 150));
      }
      child.stdin.end();
    })();
  });
}

export const line = (o: unknown): string => `${JSON.stringify(o)}\n`;
export const rpc = (id: number | string | null, method: string, params?: unknown): Json => ({ jsonrpc: '2.0', id, method, ...(params === undefined ? {} : { params }) });
export const note = (method: string, params?: unknown): Json => ({ jsonrpc: '2.0', method, ...(params === undefined ? {} : { params }) });
export const INIT = rpc(1, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'qa', version: '0' } });
export const INITIALIZED = note('notifications/initialized');
export const callTool = (id: number, name: string, args?: unknown): Json => rpc(id, 'tools/call', { name, ...(args === undefined ? {} : { arguments: args }) });

/** One server run: initialize, then each tool call in order (ids 2..); returns every tool result in order. */
export async function tools(cwd: string, calls: Array<[string, unknown]>, opts: { bin?: string; nodeArgs?: string[] } = {}): Promise<{ results: Json[]; session: Session }> {
  const input = [INIT, INITIALIZED, ...calls.map(([n, a], i) => callTool(i + 2, n, a))].map(line).join('');
  const session = await mcpRun({ cwd, input, ...opts });
  const results = calls.map((_c, i) => {
    const r = session.replies.find((x) => x.id === i + 2);
    expect({ id: i + 2, answered: r !== undefined, error: r?.error }).toEqual({ id: i + 2, answered: true, error: undefined });
    return r!.result!;
  });
  return { results, session };
}
export const tool = async (cwd: string, name: string, args?: unknown, opts: { bin?: string; nodeArgs?: string[] } = {}): Promise<Json> => (await tools(cwd, [[name, args]], opts)).results[0]!;

export const textOf = (result: Json): string => ((result.content ?? []) as Array<{ type: string; text?: string }>).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n');
/** The tool's data: structuredContent, or the JSON in the text. */
export const payload = (result: Json): Json => (result.structuredContent ?? JSON.parse(textOf(result))) as Json;

/** A copy of the package whose src/native/index.ts is replaced (or extended) so a test can plant exports. */
export function plantPkg(opts: { files?: Record<string, string>; indexAppend?: string; indexReplace?: string }): string {
  const dir = makePkg();
  for (const [rel, text] of Object.entries(opts.files ?? {})) {
    fs.mkdirSync(path.dirname(path.join(dir, 'src', rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', rel), text);
  }
  const index = path.join(dir, 'src', 'native', 'index.ts');
  if (opts.indexReplace !== undefined) fs.writeFileSync(index, opts.indexReplace);
  if (opts.indexAppend) fs.appendFileSync(index, `\n${opts.indexAppend}\n`);
  return dir;
}
export const pkgBin = (dir: string): string => path.join(dir, 'cli', 'bin.mjs');
export const realFile = (rel: string): string => fs.readFileSync(path.join(SRC, rel), 'utf8');
export { ROOT };
