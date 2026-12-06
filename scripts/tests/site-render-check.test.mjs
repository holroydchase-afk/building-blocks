// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-27, SITE-28, SITE-43 (docs/product/SPEC-SITE-ROLLOUT.md, PR 1): the render sweep
//   node scripts/site-render-check.mjs <built site>
// opens components/<slug>/ for every folder under components/ at 390 x 844 in light and dark (?mode=dark), and prints ONE
// line per page: `ok <slug>` or `FAIL <slug> <reason>`. Exit 1 on any page error, console error (either mode), an empty
// preview, no code, sideways scroll (scrollWidth > 390) or a preview taller than one screen (844 px; the button page may be
// 3 screens). One bad page never stops the others. 0 pages -> exit 1 with "0 pages".
// Contract the fixtures pin (the engineer builds to it):
//   - preview box = `.preview` or `[data-preview]`; "empty" = no child element or 0 visible px;
//   - code = a visible <pre><code> whose text is non-empty and contains "<" (a Code tab button named "Code", if present, is clicked first);
//   - the FAIL reason line names its cause: console / error, empty, scroll or wide, no code, tall.
// Browser cases need Playwright and skip, labeled, where it is missing (CI's npm test job). Written first (red, the
// script does not exist) by qa-tdd, 2026-12-06. Never edited to get green.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fakeStaticSite, hasPlaywright, tmpDir } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "site-render-check.mjs");
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8", timeout: 150000 });
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";

const code = (n) => `<pre><code>&lt;${n} /&gt;</code></pre>`;
const box = (n, inner) => `<div class="preview" data-preview="${n}" style="margin:0;padding:0;border:0">${inner}</div>`;
const block = (w, h) => `<div style="width:${w}px;height:${h}px;background:#ccc">x</div>`;
const good = (n) => box(n, block(300, 100)) + code(n);
const lines = (out) => out.split("\n").filter((l) => /^(ok|FAIL) /.test(l));
const withSite = (tag, pages, fn) => {
  const dir = fakeStaticSite(tmpDir(tag), pages);
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

test("SITE-28 the script exists (red until the engineer writes scripts/site-render-check.mjs)", () => {
  assert.ok(fs.existsSync(SCRIPT), "scripts/site-render-check.mjs is missing");
});

test("SITE-27 a built site with 0 pages exits 1 with '0 pages'", () => {
  withSite("rc-empty", {}, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /0 pages/);
  });
});

test("SITE-27 no argument exits non-zero (never a silent pass)", () => {
  const r = run();
  assert.notEqual(r.status, 0, r.stdout + r.stderr);
});

test("SITE-27 four pages (ok, console error, empty preview, 440 px wide): 3 FAIL lines naming each reason, exit 1, one line per page", { skip: NO_PW, timeout: 150000 }, () => {
  withSite("rc-four", {
    Fine: good("Fine"),
    Noisy: good("Noisy") + `<script>console.error("boom")</script>`,
    Hollow: box("Hollow", "") + code("Hollow"),
    Wide: box("Wide", block(440, 100)) + code("Wide"),
  }, (dir) => {
    const r = run(dir);
    const out = r.stdout + r.stderr;
    assert.equal(r.status, 1, out);
    const ls = lines(r.stdout);
    assert.equal(ls.length, 4, `one line per page:\n${r.stdout}`);
    assert.ok(ls.some((l) => /^ok fine/.test(l)), out);
    assert.ok(ls.some((l) => /^FAIL noisy.*(console|error)/i.test(l)), out);
    assert.ok(ls.some((l) => /^FAIL hollow.*empty/i.test(l)), out);
    assert.ok(ls.some((l) => /^FAIL wide.*(scroll|wide|width|440)/i.test(l)), out);
    assert.equal(ls.filter((l) => l.startsWith("FAIL")).length, 3, "exactly 3 FAIL lines");
  });
});

test("SITE-27 an uncaught page error fails by name and the rest are still checked", { skip: NO_PW, timeout: 150000 }, () => {
  withSite("rc-pageerr", { Crash: good("Crash") + `<script>throw new Error("kaboom")</script>`, Fine: good("Fine") }, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^FAIL crash/m);
    assert.match(r.stdout, /^ok fine/m);
  });
});

test("SITE-27 a page with no code on it fails 'no code'; an empty <pre> and a block without '<' are not code", { skip: NO_PW, timeout: 150000 }, () => {
  withSite("rc-nocode", {
    Bare: box("Bare", block(300, 100)),
    Blank: box("Blank", block(300, 100)) + "<pre><code></code></pre>",
    Plain: box("Plain", block(300, 100)) + "<pre><code>npm install x</code></pre>",
  }, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    for (const s of ["bare", "blank", "plain"]) assert.match(r.stdout, new RegExp(`^FAIL ${s}.*code`, "mi"));
  });
});

test("SITE-27 a fault that only shows in dark mode (?mode=dark) still fails the page", { skip: NO_PW, timeout: 150000 }, () => {
  withSite("rc-dark", { Moody: good("Moody") + `<script>if (location.search.includes("dark")) console.error("dark only")</script>` }, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^FAIL moody/m);
  });
});

test("SITE-27 all pages good -> exit 0 and one ok line each", { skip: NO_PW, timeout: 150000 }, () => {
  withSite("rc-good", { Alpha: good("Alpha"), Beta: good("Beta") }, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(lines(r.stdout).map((l) => l.split(" ")[0]), ["ok", "ok"]);
  });
});

test("SITE-43 phone budget: a preview of exactly 844 px is ok, 845 px fails 'tall'", { skip: NO_PW, timeout: 150000 }, () => {
  withSite("rc-tall", { Fits: box("Fits", block(300, 844)) + code("Fits"), Tall: box("Tall", block(300, 845)) + code("Tall") }, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^ok fits/m);
    assert.match(r.stdout, /^FAIL tall.*(tall|screen|height)/mi);
  });
});

test("SITE-43 the button page may be 3 screens (2532 px) tall, no more", { skip: NO_PW, timeout: 150000 }, () => {
  withSite("rc-button", { Button: box("Button", block(300, 2532)) + code("Button") }, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /^ok button/m);
  });
  withSite("rc-button2", { Button: box("Button", block(300, 2533)) + code("Button") }, (dir) => {
    const r = run(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^FAIL button.*(tall|screen|height)/mi);
  });
});
