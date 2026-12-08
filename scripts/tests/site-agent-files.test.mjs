// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Agent files on the live docs site: https://chaseholroyd.com/building-blocks/llms.txt and /AGENTS.md returned 404.
// A fresh `npm run build-site` must publish both at the site root (non-empty), link llms.txt from the page head,
// and every relative link in the published llms.txt must resolve (to AGENTS.md or an absolute URL).
// SITE_DIST=<built folder> reuses a build. Written first (red) by qa-tdd.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = process.env.SITE_DIST || buildSite(ROOT);
const read = (f) => fs.readFileSync(path.join(dist, f), "utf8");

test("SITE-AGENT-1 built site root has a non-empty llms.txt and AGENTS.md", () => {
  for (const f of ["llms.txt", "AGENTS.md"]) {
    assert.ok(fs.existsSync(path.join(dist, f)), `${f} missing from the built site`);
    assert.ok(read(f).trim().length > 0, `${f} is empty`);
  }
  assert.equal(read("AGENTS.md"), fs.readFileSync(path.join(ROOT, "AGENT.md"), "utf8"));
});

test("SITE-AGENT-2 the page head advertises llms.txt as markdown", () => {
  for (const f of ["index.html", "components/button/index.html"]) {
    const head = read(f).match(/<head[\s\S]*?<\/head>/)[0];
    assert.match(head, /<link[^>]+rel="alternate"[^>]+type="text\/markdown"[^>]+href="\/building-blocks\/llms\.txt"/, f);
  }
});

test("SITE-AGENT-3 relative links in the published llms.txt resolve", () => {
  const links = [...read("llms.txt").matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(links.length > 0);
  for (const l of links) {
    if (/^https?:\/\//.test(l)) continue;
    assert.ok(fs.existsSync(path.join(dist, l)), `llms.txt link ${l} does not resolve in the built site`);
  }
});
