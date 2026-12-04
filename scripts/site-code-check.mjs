#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-4 (docs/product/SPEC-SITE-REUSABLES.md): every docs page of Button, Checkbox, Accordion and Toast in the BUILT
// Storybook shows at least one visible code block whose text is non-empty and contains "<".
//   node scripts/site-code-check.mjs [--storybook storybook-static] [--pages Button,Checkbox,Accordion,Toast]
// Prints one PASS or FAIL line per page; exit 0 all pass, 1 any page fails (or 0 docs pages), 2 usage or no build.
// Not part of `npm test` (it fails until the page PRs land); its fixture tests are scripts/tests/site-code-check.test.mjs.
// Only network use: a static server bound to 127.0.0.1 for the built Storybook. Needs Playwright with Chromium.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export const SITE_PAGES = ["Button", "Checkbox", "Accordion", "Toast"];

/** Docs entries whose title's last segment equals a name (any case). Throws "0 docs pages" when the index has none. */
export function findDocsPages(index, names) {
  const docs = Object.values(index?.entries ?? {}).filter((e) => e?.type === "docs");
  if (docs.length === 0) throw new Error("0 docs pages in index.json: the build produced nothing to check");
  const found = [];
  const missing = [];
  for (const name of names) {
    const hits = docs.filter((e) => String(e.title ?? "").split("/").pop().trim().toLowerCase() === name.toLowerCase());
    if (hits.length === 0) missing.push(name);
    for (const e of hits) found.push({ name, id: e.id });
  }
  return { found, missing };
}

/** True when at least one block's text is non-empty and contains "<". */
export const hasCode = (texts) => texts.some((t) => t.trim() !== "" && t.includes("<"));

/** Playwright from node_modules, else from NODE_PATH (the sandbox installs it globally). Throws the real error. */
export function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req("playwright"); } catch { /* fall back to NODE_PATH */ }
  for (const p of (process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean)) {
    try { return req(path.join(p, "playwright")); } catch { /* next */ }
  }
  return req("playwright");
}

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf" };

/** A static server for a built Storybook folder on 127.0.0.1 (random port). */
export function serve(root) {
  root = path.resolve(root);
  const server = http.createServer((req, res) => {
    try {
      const p = path.resolve(root, "." + decodeURIComponent(new URL(req.url, "http://x").pathname));
      if (p !== root && !p.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
      const f = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, "index.html") : p;
      const data = fs.readFileSync(f);
      res.writeHead(200, { "content-type": MIME[path.extname(f)] ?? "application/octet-stream" }).end(data);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

/** iframe URL for a docs or story entry, with the site's light/dark global. */
export function entryUrl(base, id, mode = "light") {
  const u = new URL("iframe.html", base.replace(/\/+$/, "") + "/");
  u.searchParams.set("id", id);
  u.searchParams.set("viewMode", id.endsWith("--docs") ? "docs" : "story");
  u.searchParams.set("globals", `mode:${mode}`);
  return u.toString();
}

/** Opens an entry and waits until it has rendered (docs or story root filled), fonts ready and a short settle. */
export async function openEntry(page, base, id, mode = "light") {
  await page.goto(entryUrl(base, id, mode), { waitUntil: "load" });
  const sel = id.endsWith("--docs") ? "#storybook-docs" : "#storybook-root";
  await page.waitForFunction((s) => (document.querySelector(s)?.childElementCount ?? 0) > 0, sel, { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

export function readIndex(storybook) {
  const file = path.join(storybook, "index.json");
  if (!fs.existsSync(file)) throw Object.assign(new Error(`no index.json in ${storybook}: build Storybook first (npm run build-storybook)`), { code: 2 });
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

async function main(argv) {
  let storybook = "storybook-static";
  let names = SITE_PAGES;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--storybook") storybook = argv[++i];
    else if (argv[i] === "--pages") names = String(argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    else { console.error(`usage: site-code-check.mjs [--storybook DIR] [--pages A,B]\nunknown argument: ${argv[i]}`); return 2; }
  }
  if (!storybook || names.length === 0) { console.error("usage: site-code-check.mjs [--storybook DIR] [--pages A,B]"); return 2; }
  let found, missing;
  try { ({ found, missing } = findDocsPages(readIndex(storybook), names)); }
  catch (e) { console.error(`FAIL ${e.message}`); return e.code === 2 ? 2 : 1; }
  let failed = missing.length;
  for (const name of missing) console.log(`FAIL ${name}: no docs page in index.json`);
  if (found.length) {
    const { chromium } = loadPlaywright();
    const { server, base } = await serve(storybook);
    const browser = await chromium.launch();
    try {
      for (const { name, id } of found) {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        try {
          await openEntry(page, base, id);
          const texts = await page.locator("pre").evaluateAll((els) => els
            .filter((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden"; })
            .map((el) => el.innerText));
          const n = texts.filter((t) => hasCode([t])).length;
          if (n > 0) console.log(`PASS ${name} ${id} (${n} code block${n === 1 ? "" : "s"})`);
          else { failed++; console.log(`FAIL ${name} ${id}: 0 visible code blocks containing "<" (${texts.length} pre block${texts.length === 1 ? "" : "s"} seen)`); }
        } catch (e) {
          failed++; console.log(`FAIL ${name} ${id}: page did not render (${String(e?.message ?? e).split("\n")[0].slice(0, 120)})`);
        } finally { await page.close(); }
      }
    } finally { await browser.close(); server.close(); }
  }
  console.log(failed ? `site-code-check: ${failed} of ${names.length} page(s) failed` : `site-code-check: all ${found.length} docs page(s) show code`);
  return failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(`site-code-check: ${e?.message ?? e}`); process.exit(2); });
}
