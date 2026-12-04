// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PR 4 deploy switch (docs/product/SPEC-SITE-REUSABLES.md, docs/eng/ADR-001-docs-site-base.md): Pages serves the
// static docs site at /building-blocks/, checks SITE-8 before upload, and Storybook stays buildable as the developer
// catalog (its build is exercised by scripts/tests/site-reusables-index.test.mjs). Read as text, no CI runtime.
// Written first (red) by qa-tdd, 2026-12-04.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const yml = fs.readFileSync(path.join(ROOT, ".github", "workflows", "pages.yml"), "utf8");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));

test("SITE-8 deploy: pages.yml builds the static site, checks its base, then uploads site-dist", () => {
  const build = yml.search(/npm run build-site\b/);
  const check = yml.search(/npm run check-site-base\b|site-base-check\.mjs/);
  const upload = yml.search(/upload-pages-artifact/);
  assert.ok(build !== -1, "pages.yml does not run npm run build-site");
  assert.ok(check > build, "pages.yml does not run the SITE-8 base check after the build");
  assert.ok(upload > check, "upload comes before the base check");
  assert.match(yml.slice(upload), /path:\s*site-dist\b/, "Pages artifact is not site-dist");
});

test("PR 4 Storybook stays buildable: the build-storybook script is kept", () => {
  assert.match(pkg.scripts?.["build-storybook"] ?? "", /storybook build/);
});
