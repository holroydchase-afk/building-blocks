// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-8: the built docs site serves under /building-blocks/ (docs/eng/ADR-001-docs-site-base.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { assetUrls, badAssetUrls } from "../site-base-check.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

test("SITE-8 given an absolute /assets/ URL, then it fails naming it", () => {
  const html = `<link rel="stylesheet" href="/assets/index.css"><script type="module" src="/building-blocks/assets/a.js"></script>`;
  assert.deepEqual(badAssetUrls(html), ["/assets/index.css"]);
});

test("SITE-8 base-prefixed, relative, anchors and other sites pass; protocol-relative and srcset roots fail", () => {
  const ok = `<script src="./a.js"></script><link href="assets/b.css"><a href="#usage"></a><a href="https://example.com/x"></a><img src="data:image/png;base64,AA">`;
  assert.deepEqual(badAssetUrls(ok), []);
  const bad = `<script src="//cdn.example.com/x.js"></script><img srcset="/building-blocks/a.png 1x, /b.png 2x">`;
  assert.deepEqual(badAssetUrls(bad), ["//cdn.example.com/x.js", "/b.png"]);
  assert.equal(assetUrls(`<img src='/x.png'>`)[0], "/x.png");
});

test("SITE-8 the built site's index.html exists and every asset URL is under /building-blocks/ or relative", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "bb-site-"));
  try {
    execFileSync(process.execPath, [path.join(REPO, "node_modules/vite/bin/vite.js"), "build", "--config", "site/vite.config.ts", "--outDir", out, "--emptyOutDir", "--logLevel", "error"], { cwd: REPO, stdio: "pipe" });
    const file = path.join(out, "index.html");
    assert.ok(fs.existsSync(file), "built index.html exists");
    const html = fs.readFileSync(file, "utf8");
    assert.ok(assetUrls(html).some((u) => u.startsWith("/building-blocks/assets/")), "at least one asset under /building-blocks/assets/");
    assert.deepEqual(badAssetUrls(html), []);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
