// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AN-5 (initialize, ping), AN-6 (tools/list), AN-12 (robustness), AN-13 (stdout hygiene) (docs/product/SPEC-AGENT-NATIVE-CLI.md).
// Written first (red) by qa-tdd, M1.1: `building-blocks mcp` does not exist yet. The client is a pipe: `node cli/bin.mjs mcp`.
import { makeApp, pkgVersion } from './helpers';
import { callTool, INIT, INITIALIZED, line, mcpRun, note, rpc, type Json } from './mcp-helpers';

const app = () => makeApp();

describe('AN-5 initialize, initialized and ping', () => {
  it('AN-5 initialize with 2025-03-26 echoes that version, offers a tools capability and names the server', async () => {
    const s = await mcpRun({ cwd: app(), input: line(INIT) });
    expect(s.code).toBe(0);
    expect(s.replies).toHaveLength(1);
    const r = s.replies[0]!;
    expect(r.jsonrpc).toBe('2.0');
    expect(r.id).toBe(1);
    expect(r.result?.protocolVersion).toBe('2025-03-26');
    expect(r.result?.capabilities?.tools).toBeDefined();
    expect(typeof r.result?.serverInfo?.name).toBe('string');
    expect(r.result?.serverInfo?.name).toMatch(/building-blocks/);
    expect(typeof r.result?.serverInfo?.version).toBe('string');
    expect(r.result?.serverInfo?.version).toBe(pkgVersion());
  });
  it('AN-5 initialize with an unknown version 1999-01-01 answers the newest version the server knows, never the unknown one', async () => {
    const s = await mcpRun({ cwd: app(), input: line(rpc(7, 'initialize', { protocolVersion: '1999-01-01', capabilities: {}, clientInfo: { name: 'qa', version: '0' } })) });
    const v = s.replies[0]?.result?.protocolVersion as string;
    expect(v).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(v).not.toBe('1999-01-01');
    expect(v >= '2025-03-26').toBe(true);
  });
  it('AN-5 notifications/initialized produces 0 output bytes', async () => {
    const s = await mcpRun({ cwd: app(), input: line(INITIALIZED) });
    expect({ code: s.code, stdout: s.stdout }).toEqual({ code: 0, stdout: '' });
  });
  it('AN-5 ping returns {}', async () => {
    const s = await mcpRun({ cwd: app(), input: line(rpc(9, 'ping')) });
    expect(s.replies).toEqual([{ jsonrpc: '2.0', id: 9, result: {} }]);
  });
  it('AN-5 a notification never gets a reply, even for a method the server does not know', async () => {
    const s = await mcpRun({ cwd: app(), input: line(note('notifications/nonsense')) + line(note('ping')) });
    expect({ code: s.code, stdout: s.stdout }).toEqual({ code: 0, stdout: '' });
  });
});

describe('AN-6 tools/list', () => {
  it('AN-6 returns exactly the 4 tools, each with a description, an object schema and a read-only or writes hint', async () => {
    const s = await mcpRun({ cwd: app(), input: line(INIT) + line(INITIALIZED) + line(rpc(2, 'tools/list')) });
    const list = s.replies.find((r) => r.id === 2)?.result?.tools as Json[];
    expect(list.map((t) => t.name).sort()).toEqual(['add_component', 'get_component', 'list_components', 'search_components']);
    for (const t of list) {
      expect({ name: t.name, description: typeof t.description === 'string' && t.description.trim().length > 20 }).toEqual({ name: t.name, description: true });
      expect({ name: t.name, type: t.inputSchema?.type }).toEqual({ name: t.name, type: 'object' });
      expect({ name: t.name, readOnlyHint: t.annotations?.readOnlyHint }).toEqual({ name: t.name, readOnlyHint: t.name !== 'add_component' });
    }
    const by = Object.fromEntries(list.map((t) => [t.name, t]));
    expect(by.get_component.inputSchema.required).toEqual(['name']);
    expect(by.search_components.inputSchema.required).toEqual(['query']);
    expect(by.add_component.inputSchema.required).toEqual(['name']);
    expect(Object.keys(by.add_component.inputSchema.properties).sort()).toEqual(['dir', 'dry_run', 'name']);
  });
});

describe('AN-12 the server survives bad input and keeps answering', () => {
  it('AN-12 invalid JSON gets a -32700 reply with id null, and the next request is still answered', async () => {
    const s = await mcpRun({ cwd: app(), input: `{not json\n${line(rpc(2, 'ping'))}` });
    expect(s.code).toBe(0);
    expect(s.replies[0]).toMatchObject({ jsonrpc: '2.0', id: null, error: { code: -32700 } });
    expect(s.replies[1]).toEqual({ jsonrpc: '2.0', id: 2, result: {} });
  });
  it('AN-12 an unknown method with an id gets -32601 with that id', async () => {
    const s = await mcpRun({ cwd: app(), input: line(rpc('abc', 'resources/list')) + line(rpc(3, 'ping')) });
    expect(s.replies[0]).toMatchObject({ jsonrpc: '2.0', id: 'abc', error: { code: -32601 } });
    expect(s.replies[1]).toEqual({ jsonrpc: '2.0', id: 3, result: {} });
  });
  it('AN-12 tools/call for an unknown tool, or with arguments of the wrong type, is an isError result or -32602, never a crash', async () => {
    const bad = [
      callTool(2, 'no_such_tool', {}),
      callTool(3, 'get_component', { name: 42 }),
      callTool(4, 'get_component', 'Badge'),
      callTool(5, 'search_components', { query: ['date'] }),
      callTool(6, 'add_component', { name: 'badge', dry_run: 'yes' }),
      rpc(7, 'tools/call'),
      rpc(8, 'tools/call', { arguments: {} }),
    ];
    const s = await mcpRun({ cwd: app(), input: bad.map(line).join('') + line(rpc(99, 'ping')) });
    expect(s.code).toBe(0);
    for (const id of [2, 3, 4, 5, 6, 7, 8]) {
      const r = s.replies.find((x) => x.id === id);
      const ok = r?.result?.isError === true || r?.error?.code === -32602;
      expect({ id, ok, reply: r }).toEqual({ id, ok: true, reply: r });
    }
    expect(s.replies.find((x) => x.id === 99)).toEqual({ jsonrpc: '2.0', id: 99, result: {} });
  });
  it('AN-12 100 requests on one pipe get 100 replies, in order', async () => {
    const reqs = Array.from({ length: 100 }, (_v, i) => (i % 2 ? callTool(i + 1, 'list_components', {}) : rpc(i + 1, 'ping')));
    const s = await mcpRun({ cwd: app(), input: reqs.map(line).join('') });
    expect(s.replies.map((r) => r.id)).toEqual(Array.from({ length: 100 }, (_v, i) => i + 1));
    expect(s.replies.every((r) => r.error === undefined)).toBe(true);
  });
  it('AN-12 a request split across 2 stdin chunks is handled as one request', async () => {
    const whole = JSON.stringify(rpc(5, 'ping'));
    const s = await mcpRun({ cwd: app(), input: [whole.slice(0, 9), `${whole.slice(9)}\n`], delayMs: 200 });
    expect(s.replies).toEqual([{ jsonrpc: '2.0', id: 5, result: {} }]);
  });
  it('AN-12 two requests and half of a third in one chunk: the first two are answered at once, the third when its line ends', async () => {
    const third = JSON.stringify(rpc(3, 'ping'));
    const s = await mcpRun({ cwd: app(), input: [line(rpc(1, 'ping')) + line(rpc(2, 'ping')) + third.slice(0, 6), `${third.slice(6)}\n`], delayMs: 200 });
    expect(s.replies.map((r) => r.id)).toEqual([1, 2, 3]);
  });
  it('AN-12 closing stdin exits 0, with or without a request, and nothing is left unanswered', async () => {
    const none = await mcpRun({ cwd: app(), input: '' });
    expect({ code: none.code, stdout: none.stdout }).toEqual({ code: 0, stdout: '' });
    const noNewline = await mcpRun({ cwd: app(), input: JSON.stringify(rpc(4, 'ping')) });
    expect(noNewline.code).toBe(0);
    expect(noNewline.replies).toEqual([{ jsonrpc: '2.0', id: 4, result: {} }]);
  });
});

describe('AN-13 stdout carries protocol only', () => {
  it('AN-13 across every scenario, 100% of stdout lines are JSON-RPC 2.0 messages, and stderr text never appears on stdout', async () => {
    const dir = app();
    const input = [
      line(INIT), line(INITIALIZED), line(rpc(2, 'ping')), line(rpc(3, 'tools/list')),
      line(callTool(4, 'list_components', {})), line(callTool(5, 'search_components', { query: 'date' })), line(callTool(6, 'get_component', { name: 'Badge' })),
      line(callTool(7, 'add_component', { name: 'badge', dry_run: true })), line(callTool(8, 'add_component', { name: 'badge' })),
      '{broken\n', line(rpc(9, 'nope/nope')), line(callTool(10, 'get_component', { name: 'Nope' })),
      line(rpc(11, 'tools/call', null)), line(rpc(12, 'tools/call', { name: 'add_component', arguments: null })), line(rpc(13, 'tools/call', { name: ['x'], arguments: [] })),
      line(callTool(14, 'add_component', { name: 'badge', dir: '../x' })),
    ].join('');
    const s = await mcpRun({ cwd: dir, input });
    expect(s.lines.length).toBeGreaterThanOrEqual(14);
    const bad = s.lines.filter((l) => { try { const o = JSON.parse(l) as Json; return o.jsonrpc !== '2.0' || !('id' in o) || !('result' in o || 'error' in o); } catch { return true; } });
    expect(bad).toEqual([]);
    for (const err of s.stderr.split('\n').filter((l) => l.trim().length > 8)) expect(s.stdout).not.toContain(err);
    expect(s.code).toBe(0);
    expect(s.replies.find((r) => r.id === 4)).toBeDefined(); // the server kept answering after every hostile payload
  });
  it('AN-13 hostile tools/call shapes (params null, arguments null or an array, a name that is not a string) never end the process and never write a stack trace to stdout', async () => {
    const hostile = [rpc(2, 'tools/call', null), rpc(3, 'tools/call', { name: 'get_component', arguments: null }), rpc(4, 'tools/call', { name: 'get_component', arguments: [1] }), rpc(5, 'tools/call', { name: { a: 1 }, arguments: {} }), rpc(6, 'tools/call', 'text'), rpc(7, 'tools/list', 5), rpc(8, 'initialize', null)];
    const s = await mcpRun({ cwd: app(), input: hostile.map(line).join('') + line(rpc(9, 'ping')) });
    expect(s.code).toBe(0);
    expect(s.stdout).not.toMatch(/\bat \S+ \(|node:internal|TypeError|ReferenceError/);
    expect(s.replies.map((r) => r.id)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(s.replies.find((r) => r.id === 9)).toEqual({ jsonrpc: '2.0', id: 9, result: {} });
  });
});
