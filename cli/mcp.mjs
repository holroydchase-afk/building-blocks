// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// `building-blocks mcp`: a local MCP server on stdio (docs/product/SPEC-AGENT-NATIVE-CLI.md). Newline-delimited JSON-RPC 2.0, no dependency,
// no network, no child process. stdout carries protocol only; anything else goes to stderr. Every answer comes from the manifest.
import fs from 'node:fs';
import path from 'node:path';
import { RULE_TEXT } from './problem-first.mjs';
import { dataTypesText } from './privacy.mjs';
import { buildManifest, docSummary, entryFor, Fail, describeMiss, namedExports, PKG_ROOT, resolveName, suggest, SRC } from './registry.mjs';

const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']; // newest first
const MAX_RESULTS = 10;
const MAX_STRING = 200; // characters in a name, query or dir; a longer one is refused without being echoed
const MAX_LINE = 1.5 * 1024 * 1024; // bytes in one JSON-RPC line (a 1 MB argument still fits and is refused as a tool error)
const KINDS = ['component', 'hook', 'token', 'all'];

const TOOLS = [
  {
    name: 'list_components',
    description: 'List every Building Blocks component: its name, its kebab-case slug, a one-line summary and whether a docs page exists. Start here when you do not know what is available. kind: "hook" lists hooks (useTheme), "token" lists constants and tokens, "all" lists everything; the default is components.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', description: 'component (default), hook, token or all.' } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'search_components',
    description: 'Find components by a word (for example "date" or "sheet"). Plain phrases work ("date picker", "date-picker", "datepicker"): it matches the name, the slug and the first line of the docs page, case-insensitive, returns at most 10 best first, and suggests near names when nothing matches.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'A word or part of a name. Must not be empty.' } }, required: ['query'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_component',
    description: 'Read a component (or a hook such as useTheme) without copying it: its docs page as markdown, the npm packages it needs and every file it uses with its size. Source text is only returned for the paths you list in files, so ask for the one you need. The name may be the exported name (DatePicker), any case (datepicker) or the slug (date-picker). If the ask is only a solution with no problem, first reply with a short playful retort ending: What problem are you trying to solve?',
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'Component name or slug.' }, files: { type: 'array', items: { type: 'string' }, description: 'Paths from the file list (for example native/components/Chip.tsx) whose source text you want.' } }, required: ['name'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'add_component',
    description: 'Copy a component, and the files it needs, into the app in the current folder, so the app owns the source. Sets the app up first when building-blocks.json is missing (and says so). Writes only inside the app, keeps files you edited, never installs: it returns the import line and the one `npx expo install` command to run (also as structured fields). The folder may not be hidden or node_modules. Use dry_run to preview. If the ask is only a solution with no problem, first reply with a short playful retort ending: What problem are you trying to solve?',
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
const row = (c) => `- ${c.name} (${c.slug})${c.docs ? '' : ' [no docs page]'}${summaryOf(c) ? `: ${summaryOf(c)}` : ''}${c.privacy ? ` (privacy: ${dataTypesText(c.privacy)})` : ''}`;

/** Resolves a name or slug to an exported name (components, hooks, tokens); returns { entry } or { error }. */
function find(given) {
  const all = namedExports();
  const r = resolveName(given, all.map((e) => e.name));
  if (!r.name) return { error: describeMiss(r) };
  const exported = all.find((e) => e.name === r.name);
  const fromManifest = manifest().components.find((c) => c.name === r.name);
  return { entry: fromManifest ?? entryFor(exported), kind: exported.kind };
}

const words = (q) => q.toLowerCase().split(/[\s_-]+/).filter(Boolean);

/** The tool handlers: each takes validated arguments and returns a tool result (a Fail or any error becomes an isError result). */
function handlers(ctx) {
  return {
    list_components({ kind = 'component' }) {
      if (!KINDS.includes(kind)) return problem(`"kind" must be one of: ${KINDS.join(', ')}.`);
      if (kind === 'component') {
        const { components } = manifest();
        return text([...components.map(row), countLine(components.length)].join('\n'));
      }
      const keep = (e) => (kind === 'all' ? true : kind === 'hook' ? e.kind === 'hook' : e.kind === 'constant' || e.kind === 'token');
      const docsOf = new Map(manifest().components.map((c) => [c.name, c]));
      const rows = namedExports().filter(keep).map((e) => (docsOf.has(e.name) ? row(docsOf.get(e.name)) : `- ${e.name} (${e.slug}) [${e.kind}]`));
      return text([...rows, `${rows.length} names`].join('\n'));
    },
    search_components({ query }) {
      const ws = words(query);
      if (!ws.length) return problem('The query is empty. Give a word such as "date" or "button"; list_components shows everything.');
      const joined = ws.join('');
      const hay = (c) => ({ name: c.name.toLowerCase(), slug: c.slug.replace(/-/g, ''), sum: summaryOf(c).toLowerCase() });
      const scored = manifest().components
        .map((c) => {
          const h = hay(c);
          let score = 0;
          if (h.name === joined || h.slug === joined) score = 100;
          else if (h.name.startsWith(joined) || h.slug.startsWith(joined)) score = 80;
          else if (h.name.includes(joined) || h.slug.includes(joined)) score = 60;
          else if (ws.every((w) => h.name.includes(w) || h.slug.includes(w) || h.sum.includes(w))) score = 40;
          else if (ws.some((w) => h.name.includes(w) || h.slug.includes(w))) score = 20;
          else if (ws.some((w) => h.sum.includes(w))) score = 10;
          return { c, score };
        })
        .filter((x) => x.score > 0)
        .sort((x, y) => y.score - x.score || x.c.name.localeCompare(y.c.name));
      const shown = scored.slice(0, MAX_RESULTS);
      if (!shown.length) {
        const near = suggest(joined, manifest().components.map((c) => c.name));
        return text(`${countLine(0)} match "${ws.join(' ')}".${near.length ? ` Did you mean: ${near.join(', ')}?` : ''} Or try list_components.`);
      }
      return text([...shown.map((x) => row(x.c)), scored.length > shown.length ? `Showing ${shown.length} of ${scored.length} components; narrow the query to see the rest.` : countLine(shown.length)].join('\n'));
    },
    get_component({ name, files }) {
      const found = find(name);
      if (found.error) return problem(`${found.error}\nSee the components with list_components.`);
      const c = found.entry;
      const wanted = files ?? [];
      const missing = wanted.filter((f) => !c.files.includes(f));
      if (missing.length) return problem(`Not a file of ${c.name}: ${missing.map((f) => JSON.stringify(f.slice(0, 80))).join(', ')}. Its files: ${c.files.join(', ')}.`);
      const data = {
        name: c.name,
        slug: c.slug,
        kind: found.kind,
        files: c.files.map((f) => ({ path: f, size: fs.statSync(path.join(SRC, f)).size, ...(wanted.includes(f) ? { text: fs.readFileSync(path.join(SRC, f), 'utf8') } : {}) })),
        packages: c.packages,
        docs: readDocs(c.docs),
        privacy: c.privacy ?? null,
        note: wanted.length ? undefined : 'Source text is not included; pass files: [one or more paths from this list] to read them.',
      };
      return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data };
    },
    add_component({ name, dir, dry_run }) {
      const lines = [];
      const r = ctx.addForAgent(ctx.cwd, { name, dir, dryRun: dry_run === true }, (l = '') => lines.push(l));
      const result = text(lines.join('\n'));
      result.structuredContent = { initRan: r.initRan, written: r.written, identical: r.identical, kept: r.kept, imports: r.imports, install: r.install };
      return result;
    },
  };
}

/** Checks tool arguments against the tool's schema by hand (string, boolean, list of strings, required, length). Returns an error text or undefined. */
function checkArgs(tool, args) {
  if (!isObject(args)) return 'The arguments must be an object.';
  const { properties, required = [] } = tool.inputSchema;
  for (const k of required) if (typeof args[k] !== 'string') return `"${k}" is required and must be a string.`;
  for (const [k, spec] of Object.entries(properties)) {
    const v = args[k];
    if (v === undefined) continue;
    if (spec.type === 'array') {
      if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) return `"${k}" must be a list of strings.`;
      if (v.length > 50 || v.some((x) => x.length > MAX_STRING)) return `"${k}" is too long (at most 50 items of ${MAX_STRING} characters).`;
    } else if (typeof v !== spec.type) return `"${k}" must be a ${spec.type}.`;
    else if (spec.type === 'string' && v.length > MAX_STRING) return `"${k}" is too long (at most ${MAX_STRING} characters).`;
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
        instructions: RULE_TEXT,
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
  if (ctx.interactive) process.stderr.write('building-blocks mcp: waiting for an MCP client on stdin (Ctrl-C to stop)\n');
  return new Promise((resolve) => {
    let buffer = '';
    let skipping = false; // inside a line longer than MAX_LINE: drop it up to its newline
    const tooLong = () => send(errorReply(null, -32600, 'Invalid Request: the line is too long'));
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      let rest = chunk;
      if (skipping) {
        const nl = rest.indexOf('\n');
        if (nl < 0) return;
        skipping = false;
        rest = rest.slice(nl + 1);
      }
      buffer += rest;
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, i);
        buffer = buffer.slice(i + 1);
        if (line.length > MAX_LINE) tooLong(); else onLine(line);
      }
      if (buffer.length > MAX_LINE) { buffer = ''; skipping = true; tooLong(); }
    });
    process.stdin.on('end', () => { if (!skipping) onLine(buffer); buffer = ''; resolve(); });
    process.stdin.on('error', () => resolve());
  });
}
