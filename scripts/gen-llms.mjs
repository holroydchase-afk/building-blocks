// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Writes llms.txt: one line per layer (package.json exports) and one per docs/components page.
//   node scripts/gen-llms.mjs [--check] [--docs <dir>] [--out <file>]
// Default docs dir docs/components, default out llms.txt. The Blocks section reads docs/blocks (when it exists). --check writes nothing and exits 1 on drift.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
  './figma-variables.json': 'Figma Variables REST payload generated from the tokens (not yet imported into Figma).',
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
  '- Own the source instead of importing it: in an Expo app run `building-blocks init` (theme foundation, writes building-blocks.json), `building-blocks add <component>` (the component and what it needs; `--dry-run`, `--overwrite`, `--dir`) and `building-blocks list` (names). From a clone: `node cli/bin.mjs init`. Offline; prints one `npx expo install` line and never runs it. See AGENT.md.',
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
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const m = text.match(/## What it is for\n+([\s\S]*?)(?:\n\s*\n|\n## |$)/);
    const para = (m ? m[1] : '').replace(/\s+/g, ' ').trim();
    const first = para.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? para;
    lines.push(`- [${name}](${rel}/${f}): ${first}`);
  }
};
section('Components', docsDir, 'docs/components');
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
