#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-5 and SITE-6 (docs/product/SPEC-SITE-REUSABLES.md): side-by-side shots of our built Storybook pages next to
// reference screenshots of other sites.
//   node scripts/site-shots.mjs [--storybook storybook-static] [--mode light|dark] <page> <ref.png> [<page> <ref.png> ...] <out-dir>
// <page> is an index.json entry id (native-button--docs) or a component name (Button: its docs page).
// Writes <out-dir>/<page>-vs-<ref name>.png per pair: ours on the left, captured at the reference's width and height,
// the reference on the right. A bad pair (missing or unreadable ref, unknown page, render error) is named and the
// rest still run. Exit 0 all written, 1 any pair failed or <out-dir> is inside this repo, 2 usage or no build.
// Reference shots stay outside the repo (public): the out-dir must be outside it too. Needs Playwright with Chromium.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findDocsPages, loadPlaywright, openEntry, readIndex, serve } from "./site-code-check.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const USAGE = "usage: site-shots.mjs [--storybook DIR] [--mode light|dark] <page> <ref.png> [<page> <ref.png> ...] <out-dir>";

/** Real path of p, resolving symlinks on the longest part that exists (p itself may not exist yet). */
function realish(p) {
  let cur = path.resolve(p);
  const rest = [];
  while (!fs.existsSync(cur)) {
    const up = path.dirname(cur);
    if (up === cur) break;
    rest.unshift(path.basename(cur));
    cur = up;
  }
  return path.join(fs.existsSync(cur) ? fs.realpathSync(cur) : cur, ...rest);
}

/** True when dir is the repo root or anything under it, after following symlinks. */
export function insideRepo(dir, repo = REPO) {
  const d = realish(dir);
  const r = realish(repo);
  return d === r || d.startsWith(r + path.sep);
}

/** Width and height of a PNG, or throws "not a PNG". */
export function pngSize(buf) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!Buffer.isBuffer(buf) || buf.length < 24 || !buf.subarray(0, 8).equals(sig) || buf.toString("latin1", 12, 16) !== "IHDR") throw new Error("not a PNG");
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (!width || !height || width > 8000 || height > 8000) throw new Error(`unusable PNG size ${width}x${height}`);
  return { width, height };
}

const slug = (s) => String(s).replace(/\.png$/i, "").replace(/[^A-Za-z0-9._-]+/g, "-");

export function parseArgs(argv) {
  const opts = { storybook: "storybook-static", mode: "light" };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--storybook") opts.storybook = argv[++i];
    else if (argv[i] === "--mode") opts.mode = argv[++i];
    else if (argv[i].startsWith("--")) throw new Error(`unknown option ${argv[i]}`);
    else pos.push(argv[i]);
  }
  if (opts.mode !== "light" && opts.mode !== "dark") throw new Error(`--mode must be light or dark, got ${opts.mode}`);
  if (pos.length < 3 || pos.length % 2 === 0) throw new Error("need one or more <page> <ref.png> pairs, then <out-dir>");
  const outDir = pos.pop();
  const pairs = [];
  for (let i = 0; i < pos.length; i += 2) pairs.push({ page: pos[i], ref: pos[i + 1] });
  return { ...opts, outDir, pairs };
}

function resolvePage(index, page) {
  if (index.entries?.[page]) return page;
  const { found } = findDocsPages(index, [page]);
  if (!found.length) throw new Error(`no entry or docs page named ${page} in index.json`);
  return found[0].id;
}

async function main(argv) {
  let a;
  try { a = parseArgs(argv); } catch (e) { console.error(`${USAGE}\n${e.message}`); return 2; }
  if (insideRepo(a.outDir)) {
    console.error(`site-shots: refusing ${a.outDir}: it is inside the repo (${REPO}); reference shots stay outside this public repo`);
    return 1;
  }
  let index;
  try { index = readIndex(a.storybook); } catch (e) { console.error(`site-shots: ${e.message}`); return 2; }
  fs.mkdirSync(a.outDir, { recursive: true });
  const failures = [];
  const { chromium } = loadPlaywright();
  const { server, base } = await serve(a.storybook);
  const browser = await chromium.launch();
  try {
    for (const { page: name, ref } of a.pairs) {
      try {
        if (!fs.existsSync(ref)) throw new Error(`reference missing: ${ref}`);
        const refBuf = fs.readFileSync(ref);
        let size;
        try { size = pngSize(refBuf); } catch (e) { throw new Error(`reference ${ref}: ${e.message}`); }
        const id = resolvePage(index, name);
        const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, colorScheme: a.mode });
        try {
          const page = await ctx.newPage();
          await openEntry(page, base, id, a.mode);
          const ours = await page.screenshot();
          const pair = await ctx.newPage();
          await pair.setViewportSize({ width: size.width * 2, height: size.height });
          const img = (b) => `<img src="data:image/png;base64,${b.toString("base64")}" width="${size.width}" height="${size.height}" style="display:block">`;
          await pair.setContent(`<!doctype html><html><body style="margin:0;display:flex;background:#888">${img(ours)}${img(refBuf)}</body></html>`);
          await pair.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
          const out = path.join(a.outDir, `${slug(name)}-vs-${slug(path.basename(ref))}.png`);
          await pair.screenshot({ path: out });
          console.log(`wrote ${out} (${size.width * 2}x${size.height}: ours ${id} left, ${path.basename(ref)} right)`);
        } finally { await ctx.close(); }
      } catch (e) {
        failures.push(name);
        console.error(`FAIL ${name}: ${String(e?.message ?? e).split("\n")[0].slice(0, 200)}`);
      }
    }
  } finally { await browser.close(); server.close(); }
  if (failures.length) console.error(`site-shots: ${failures.length} of ${a.pairs.length} pair(s) failed: ${failures.join(", ")}`);
  return failures.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(`site-shots: ${e?.message ?? e}`); process.exit(2); });
}
