// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Writes llms.txt: one line per layer (package.json exports) and one per docs/components page.
//   node scripts/gen-llms.mjs [--check] [--docs <dir>] [--out <file>]
// Default docs dir docs/components, default out llms.txt. The Components section reads the manifest (cli/registry.mjs). The Blocks section reads docs/blocks (when it exists). --check writes nothing and exits 1 on drift.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGE_NAME } from '../cli/brand.mjs';
import { RULE_TEXT } from '../cli/problem-first.mjs';
import { buildManifest, docSummary } from '../cli/registry.mjs';
import { dataTypesText } from '../cli/privacy.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const val = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const docsDir = path.resolve(ROOT, val('--docs', 'docs/components'));
const outFile = path.resolve(ROOT, val('--out', 'llms.txt'));

const LAYERS = {
  './native': 'Tokens, themes, ThemeProvider and the accessible components.',
  './semantic.css': 'Generated CSS variables for the semantic color roles (prefix --bb-).',
  './semantic-tokens.json': 'The semantic roles per theme and mode, plus motion, space, radius and z as plain data.',
  './sage.css': 'The Sage look as one web sheet: every semantic role light and dark, plus type, space, radius, target and focus variables (prefix --bb-).',
  './blocks': 'Ready-made parts of a screen built from the components: SignInForm, VerifyCode, UserMenu, SettingsList.',
  './easy-view': 'The opt-in Easy view preset (48 pt targets, larger text).',
  './datepicker-native': 'Optional native date and time picker for DatePicker.',
  './platform': 'Device pieces: key/value storage, secure session, haptics, bytes, base64, random.',
  './platform/secure-session.web': 'Web version of encrypted session storage.',
  './platform/upload-store.web': 'Web version of the upload queue store.',
  './app-kit': 'Small app helpers: error boundary, formatting, navigation context, parseStored, withTimeout.',
  './crypto': 'AES-GCM and media sealing helpers.',
  './media-cache': 'Cache and kept store for downloaded media.',
  './messenger': 'End-to-end encrypted group messaging engine (MLS) with relay template.',
  './chat': 'Chat screen for talking to an assistant: controller, model port and component registry.',
  './media': 'Clean, compress and prepare images and short videos on the device.',
  './media/expo': 'Expo adapters for the media layer.',
  './media/testing': 'Fixture builders for media tests.',
  './upload': 'Resumable upload queue that sends prepared items in steps.',
  './upload/testing': 'In-memory server and helpers for upload tests.',
  './visibility': 'Who-can-see-what core: Postgres registry of kinds and can_see.',
  './visibility/supabase.sql': 'SQL template for the visibility core (copy into your migrations).',
  './visibility/test.sql': 'SQL conformance kit for the visibility core.',
};

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const lines = [
  '# Building Blocks',
  '',
  '> Shared React Native base: tokens, theme, accessible components, device and app pieces. Source-only, private package `@holroyd/building-blocks`. Read AGENT.md first.',
  '',
  '## Copy into an existing app',
  '- Own the source instead of importing it: in an Expo app run `building-blocks init` (theme foundation, writes building-blocks.json), `building-blocks add <component>` (the component and what it needs; names are not case-sensitive and slugs work, for example `building-blocks add date-picker`; `--dry-run`, `--overwrite`, `--dir`) and `building-blocks list` (names). From a clone: `node cli/bin.mjs init`. Offline; prints one `npx expo install` line and never runs it. See AGENT.md.',
  '- Machine-readable: `building-blocks registry` prints the component manifest as JSON (name, slug, summary, files, packages, docs). `building-blocks mcp` runs a local MCP server on stdio with the tools list_components, search_components, get_component and add_component (add_component sets the app up itself). The path in the config is relative to the app\'s root, where the server must start (the same server starts with `node ../building-blocks/cli/bin.mjs mcp`). From a clone: `claude mcp add building-blocks -- node <path-to-clone>/cli/bin.mjs mcp`, or this client config:',
  '',
  '```json',
  '{"mcpServers": {"building-blocks": {"command": "node", "args": ["../building-blocks/cli/bin.mjs", "mcp"]}}}',
  '```',
  '',
  `- The package-name form \`npx -y ${PACKAGE_NAME} mcp\` works from a tag that ships the bin, not before; until then the form that works is the node form above, from a clone.`,
  '',
  '## Problem first',
  RULE_TEXT,
  '',
  '## Layers',
];
for (const sub of Object.keys(pkg.exports).filter((k) => k !== './package.json')) {
  lines.push(`- [@holroyd/building-blocks/${sub.slice(2)}](AGENT.md): ${LAYERS[sub] ?? 'See AGENT.md.'}`);
}
const section = (title, dir, rel) => {
  lines.push('', `## ${title}`);
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
    const name = f.replace(/\.md$/, '');
    lines.push(`- [${name}](${rel}/${f}): ${docSummary(fs.readFileSync(path.join(dir, f), 'utf8'))}`);
  }
};
// Components come from the manifest (the entries that have a docs page), so this list cannot drift from `building-blocks registry`.
lines.push('', '## Components', '(privacy: data types the component code handles. A declaration by the authors, not proof and not a compliance claim; a component with no privacy note is not declared, and the scan found none.)');
for (const c of buildManifest().components.filter((x) => x.docs !== null).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
  const f = path.join(docsDir, `${c.name}.md`);
  lines.push(`- [${c.name}](${c.docs}): ${fs.existsSync(f) ? docSummary(fs.readFileSync(f, 'utf8')) : ''}${c.privacy ? ` (privacy: ${dataTypesText(c.privacy)})` : ''}`);
}
// Docs pages for names the manifest does not list as components (for example FAB, an ALL-CAPS export, and Toast, whose page covers ToastProvider and useToast).
const listed = new Set(buildManifest().components.map((c) => c.name));
const others = fs.existsSync(docsDir) ? fs.readdirSync(docsDir).filter((x) => x.endsWith('.md') && !listed.has(x.replace(/\.md$/, ''))).sort() : [];
if (others.length) {
  lines.push('', '## Also documented');
  for (const f of others) lines.push(`- [${f.replace(/\.md$/, '')}](docs/components/${f}): ${docSummary(fs.readFileSync(path.join(docsDir, f), 'utf8'))}`);
}
section('Blocks', path.join(ROOT, 'docs', 'blocks'), 'docs/blocks');
const out = lines.join('\n') + '\n';

if (flag('--check')) {
  const cur = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : null;
  if (cur !== out) {
    console.error(`${path.relative(ROOT, outFile)} is out of date: run node scripts/gen-llms.mjs`);
    process.exit(1);
  }
  console.log('llms.txt is up to date');
} else {
  fs.writeFileSync(outFile, out);
}
