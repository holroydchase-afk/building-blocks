// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// `building-blocks mcp`: a local MCP server on stdio (docs/product/SPEC-AGENT-NATIVE-CLI.md). Newline-delimited JSON-RPC 2.0, no dependency,
// no network, no child process. stdout carries protocol only; anything else goes to stderr. Every answer comes from the manifest.
import fs from 'node:fs';
import path from 'node:path';
import { buildManifest, docSummary, Fail, describeMiss, PKG_ROOT, resolveName, SRC } from './registry.mjs';

const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']; // newest first
const MAX_RESULTS = 10;

const TOOLS = [
  {
    name: 'list_components',
    description: 'List every Building Blocks component: its name, its kebab-case slug, a one-line summary and whether a docs page exists. Start here when you do not know what is available.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'search_components',
    description: 'Find components by a word (for example "date" or "sheet"). Matches the name, the slug and the first line of the docs page, case-insensitive, and returns at most 10, best first.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'A word or part of a name. Must not be empty.' } }, required: ['query'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_component',
    description: 'Read a component without copying it: its source files (the component and everything it imports), the npm packages it needs and its docs page as markdown. The name may be the exported name (DatePicker), any case (datepicker) or the slug (date-picker).',
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'Component name or slug.' } }, required: ['name'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'add_component',
    description: 'Copy a component, and the files it needs, into the app in the current folder, so the app owns the source. Sets the app up first when building-blocks.json is missing (and says so). Writes only inside the app, keeps files you edited, never installs: it returns the import line and the one `npx expo install` command to run. Use dry_run to preview.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Component name or slug, for example Button or date-picker.' },
        dir: { type: 'string', description: 'Folder inside the app for the copied source. Default: the folder in building-blocks.json, else src/building-blocks.' },
        dry_run: { type: 'boolean', description: 'Show what would be written and write nothing.' },
      },
      required: ['name'],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (t) => ({ content: [{ type: 'text', text: t }] });
const problem = (t) => ({ content: [{ type: 'text', text: t }], isError: true });

// The package does not change while the server runs, so the manifest and the docs are read once.
let cachedManifest;
const manifest = () => { cachedManifest ??= buildManifest(); return cachedManifest; };
const docsCache = new Map();
const readDocs = (docs) => {
  if (!docs) return null;
  if (!docsCache.has(docs)) {
    try { docsCache.set(docs, fs.readFileSync(path.join(PKG_ROOT, docs), 'utf8')); } catch { docsCache.set(docs, null); }
  }
  return docsCache.get(docs);
};
const summaryOf = (c) => (c.docs ? docSummary(readDocs(c.docs) ?? '') : '');
const countLine = (n) => `${n} components`;
const row = (c) => `- ${c.name} (${c.slug})${c.docs ? '' : ' [no docs page]'}${summaryOf(c) ? `: ${summaryOf(c)}` : ''}`;

function find(components, given) {
  const r = resolveName(given, components.map((c) => c.name));
  if (!r.name) return { error: describeMiss(r) };
  return { component: components.find((c) => c.name === r.name) };
}

/** The tool handlers: each takes validated arguments and returns a tool result (a Fail or any error becomes an isError result). */
function handlers(ctx) {
  return {
    list_components() {
      const { components } = manifest();
      return text([...components.map(row), countLine(components.length)].join('\n'));
    },
    search_components({ query }) {
      const q = query.trim().toLowerCase();
      if (!q) return problem('The query is empty. Give a word such as "date" or "button"; list_components shows everything.');
      const scored = manifest().components
        .map((c) => {
          const name = c.name.toLowerCase();
          let score = 0;
          if (name === q || c.slug === q) score = 100;
          else if (name.startsWith(q) || c.slug.startsWith(q)) score = 80;
          else if (name.includes(q) || c.slug.includes(q)) score = 60;
          else if (summaryOf(c).toLowerCase().includes(q)) score = 20;
          return { c, score };
        })
        .filter((x) => x.score > 0)
        .sort((x, y) => y.score - x.score || x.c.name.localeCompare(y.c.name))
        .slice(0, MAX_RESULTS);
      return text([...scored.map((x) => row(x.c)), scored.length ? countLine(scored.length) : `${countLine(0)} match "${query.trim()}". Try list_components.`].join('\n'));
    },
    get_component({ name }) {
      const found = find(manifest().components, name);
      if (found.error) return problem(`${found.error}\nSee the components with list_components.`);
      const c = found.component;
      const data = { name: c.name, slug: c.slug, files: c.files.map((f) => ({ path: f, text: fs.readFileSync(path.join(SRC, f), 'utf8') })), packages: c.packages, docs: readDocs(c.docs) };
      return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data };
    },
    add_component({ name, dir, dry_run }) {
      const lines = [];
      ctx.addForAgent(ctx.cwd, { name, dir, dryRun: dry_run === true }, (l = '') => lines.push(l));
      return text(lines.join('\n'));
    },
  };
}

/** Checks tool arguments against the tool's schema by hand (string, boolean, required). Returns an error text or undefined. */
function checkArgs(tool, args) {
  if (!isObject(args)) return 'The arguments must be an object.';
  const { properties, required = [] } = tool.inputSchema;
  for (const k of required) if (typeof args[k] !== 'string') return `"${k}" is required and must be a string.`;
  for (const [k, spec] of Object.entries(properties)) {
    if (args[k] !== undefined && typeof args[k] !== spec.type) return `"${k}" must be a ${spec.type}.`;
  }
  return undefined;
}

const reply = (id, result) => ({ jsonrpc: '2.0', id, result });
const errorReply = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

/** Handles one parsed message; returns the reply object, or undefined (notifications get none). */
function handle(msg, ctx, table, version) {
  if (!isObject(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    // A response from the client, or something that is not JSON-RPC: only a request with an id is answered.
    return isObject(msg) && 'id' in msg && typeof msg.method !== 'string' && ('result' in msg || 'error' in msg) ? undefined : errorReply(isObject(msg) && 'id' in msg ? msg.id : null, -32600, 'Invalid Request');
  }
  const isRequest = 'id' in msg;
  const params = isObject(msg.params) ? msg.params : {};
  switch (msg.method) {
    case 'initialize': {
      const asked = params.protocolVersion;
      return isRequest ? reply(msg.id, {
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'building-blocks', version },
      }) : undefined;
    }
    case 'ping':
      return isRequest ? reply(msg.id, {}) : undefined;
    case 'tools/list':
      return isRequest ? reply(msg.id, { tools: TOOLS }) : undefined;
    case 'tools/call': {
      if (!isRequest) return undefined;
      if (!isObject(msg.params) || typeof params.name !== 'string') return errorReply(msg.id, -32602, 'tools/call needs params with a tool name (a string).');
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) return errorReply(msg.id, -32602, `Unknown tool "${params.name}". Tools: ${TOOLS.map((t) => t.name).join(', ')}.`);
      const bad = checkArgs(tool, params.arguments ?? {});
      if (bad) return reply(msg.id, problem(`${bad} See tools/list for the schema of ${tool.name}.`));
      try {
        return reply(msg.id, table[tool.name](params.arguments ?? {}));
      } catch (e) {
        if (e instanceof Fail) return reply(msg.id, problem(e.message));
        process.stderr.write(`building-blocks mcp: internal error in ${tool.name}: ${e?.stack ?? e}\n`);
        return reply(msg.id, problem(`${tool.name} failed unexpectedly; the cause was written to the server's error log.`));
      }
    }
    default:
      return isRequest ? errorReply(msg.id, -32601, `Method not found: ${msg.method}`) : undefined;
  }
}

/** Reads stdin line by line until it closes; resolves then. `ctx` is { cwd, addForAgent }, the copy command, passed in by the CLI. */
export function runMcp(ctx) {
  const version = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;
  const table = handlers(ctx);
  const send = (obj) => process.stdout.write(`${JSON.stringify(obj)}\n`);
  const onLine = (raw) => {
    const line = raw.trim();
    if (!line) return;
    let msg;
    try { msg = JSON.parse(line); } catch { send(errorReply(null, -32700, 'Parse error')); return; }
    const out = handle(msg, ctx, table, version);
    if (out) send(out);
  };
  return new Promise((resolve) => {
    let buffer = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      buffer += chunk;
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, i);
        buffer = buffer.slice(i + 1);
        onLine(line);
      }
    });
    process.stdin.on('end', () => { onLine(buffer); buffer = ''; resolve(); });
    process.stdin.on('error', () => resolve());
  });
}
