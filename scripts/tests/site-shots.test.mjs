// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-5 and SITE-6 (docs/product/SPEC-SITE-REUSABLES.md, PR 2): scripts/site-shots.mjs writes one side-by-side PNG
// per page, ours left at the reference's size and the reference right, and refuses an output folder inside the repo.
// Fixtures only (a fake built Storybook and solid PNGs made at runtime); reference shots never enter the repo.
// Browser cases need Playwright and skip, labeled, where it is missing (CI). Written first (red) by qa-tdd, 2026-12-04.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fakeStorybook, hasPlaywright, pngSize, solidPng, tmpDir } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "site-shots.mjs");
const mod = () => import(SCRIPT);
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8", timeout: 180000 });
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";
const NAMES = ["Button", "Checkbox", "Accordion", "Toast"];
const pngs = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".png")) : []);

function site(dir) {
  return fakeStorybook(dir, Object.fromEntries(NAMES.map((n) =>
    [`native-${n.toLowerCase()}--docs`, { title: `Native/${n}`, html: `<h1>${n}</h1><pre><code>&lt;${n} /&gt;</code></pre>` }])));
}

test("SITE-6 insideRepo: the repo root, a child folder and a ../ path back in are inside; a sibling and /tmp are not", async () => {
  const { insideRepo } = await mod();
  assert.equal(insideRepo(ROOT, ROOT), true);
  assert.equal(insideRepo(path.join(ROOT, "docs", "shots"), ROOT), true);
  assert.equal(insideRepo(path.join(ROOT, "..", path.basename(ROOT), "x"), ROOT), true);
  assert.equal(insideRepo(ROOT + "-shots", ROOT), false, "a sibling whose name starts with the repo's is outside");
  assert.equal(insideRepo(tmpDir("site6"), ROOT), false);
});

test("SITE-6 insideRepo follows a symlink that points into the repo", async () => {
  const { insideRepo } = await mod();
  const dir = tmpDir("site6-link");
  try {
    const link = path.join(dir, "into-repo");
    fs.symlinkSync(path.join(ROOT, "docs"), link);
    assert.equal(insideRepo(path.join(link, "shots"), ROOT), true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-6 CLI: an out-dir inside the repo exits 1 and writes nothing", () => {
  const out = path.join(ROOT, "site6-should-not-exist");
  const ref = path.join(tmpDir("site6-ref"), "ref-x.png");
  fs.writeFileSync(ref, solidPng(40, 30));
  try {
    const r = run("--storybook", site(tmpDir("site6-sb")), "Button", ref, out);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /inside the repo/);
    assert.equal(fs.existsSync(out), false, "nothing may be written inside the repo");
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test("SITE-5 CLI: no arguments, or a page without a reference, is a usage error (exit 2)", () => {
  assert.equal(run().status, 2);
  assert.equal(run("Button", tmpDir("site5-u")).status, 2, "<page> <out-dir> with no ref");
  assert.equal(run("Button", "ref.png", "Checkbox", tmpDir("site5-u2")).status, 2, "odd pairs");
});

test("SITE-5 CLI: one page and one ref writes one PNG, ours left at the ref's size, ref right", { skip: NO_PW, timeout: 180000 }, () => {
  const tmp = tmpDir("site5-one");
  try {
    const ref = path.join(tmp, "ref-reusables-button.png");
    fs.writeFileSync(ref, solidPng(321, 207, [10, 120, 200]));
    const out = path.join(tmp, "out");
    const r = run("--storybook", site(path.join(tmp, "sb")), "Button", ref, out);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const files = pngs(out);
    assert.equal(files.length, 1, files.join(","));
    assert.deepEqual(pngSize(fs.readFileSync(path.join(out, files[0]))), { width: 642, height: 207 });
    assert.match(files[0], /Button/);
    assert.match(r.stdout, /wrote /);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("SITE-5 CLI: given 4 pages and one missing reference, 3 PNGs are written and it exits 1 naming the missing file", { skip: NO_PW, timeout: 180000 }, () => {
  const tmp = tmpDir("site5-four");
  try {
    const refs = NAMES.map((n) => path.join(tmp, `ref-${n.toLowerCase()}.png`));
    // Accordion's reference is missing; it sits second-to-last so the pages after it prove the run carried on.
    refs.forEach((f, i) => { if (i !== 2) fs.writeFileSync(f, solidPng(120 + i * 10, 80)); });
    const out = path.join(tmp, "out");
    const args = NAMES.flatMap((n, i) => [n, refs[i]]);
    const r = run("--storybook", site(path.join(tmp, "sb")), ...args, out);
    const text = r.stdout + r.stderr;
    assert.equal(r.status, 1, text);
    assert.match(text, /ref-accordion\.png/);
    assert.match(text, /missing|not found/i);
    const files = pngs(out).sort();
    assert.equal(files.length, 3, files.join(","));
    assert.ok(files.some((f) => /Toast/.test(f)), "the page after the missing one is still shot");
    assert.ok(!files.some((f) => /Accordion/.test(f)));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("SITE-5 CLI: a reference that is not a PNG fails by name, the rest still run", { skip: NO_PW, timeout: 180000 }, () => {
  const tmp = tmpDir("site5-bad");
  try {
    const bad = path.join(tmp, "ref-bad.png");
    fs.writeFileSync(bad, "not a png");
    const good = path.join(tmp, "ref-good.png");
    fs.writeFileSync(good, solidPng(100, 60));
    const out = path.join(tmp, "out");
    const r = run("--storybook", site(path.join(tmp, "sb")), "Button", bad, "Toast", good, out);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /ref-bad\.png/);
    assert.equal(pngs(out).length, 1);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("SITE-5 CLI: a page with no docs entry fails by name and writes no PNG for it", { skip: NO_PW, timeout: 180000 }, () => {
  const tmp = tmpDir("site5-nopage");
  try {
    const ref = path.join(tmp, "ref-a.png");
    fs.writeFileSync(ref, solidPng(100, 60));
    const out = path.join(tmp, "out");
    const r = run("--storybook", site(path.join(tmp, "sb")), "Nonesuch", ref, "Button", ref, out);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /Nonesuch/);
    assert.equal(pngs(out).length, 1);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("SITE-5 post: parseArgs takes pairs then out-dir; --mode only light or dark", async () => {
  const { parseArgs } = await mod();
  const a = parseArgs(["--mode", "dark", "Button", "r1.png", "Toast", "r2.png", "/tmp/out"]);
  assert.equal(a.mode, "dark");
  assert.equal(a.outDir, "/tmp/out");
  assert.deepEqual(a.pairs, [{ page: "Button", ref: "r1.png" }, { page: "Toast", ref: "r2.png" }]);
  assert.throws(() => parseArgs(["--mode", "dim", "Button", "r.png", "/tmp/o"]), /light or dark/);
  assert.throws(() => parseArgs(["--frobnicate", "Button", "r.png", "/tmp/o"]), /unknown option/);
  assert.equal(run("--mode", "dim", "Button", "r.png", tmpDir("site5-m")).status, 2);
});

test("SITE-5 post: pngSize rejects non-PNG, zero and oversize images", async () => {
  const { pngSize: size } = await mod();
  assert.deepEqual(size(solidPng(7, 3)), { width: 7, height: 3 });
  assert.throws(() => size(Buffer.from("hello world, not a png at all")), /not a PNG/);
  const zero = solidPng(1, 1); zero.writeUInt32BE(0, 16);
  assert.throws(() => size(zero), /unusable/);
  const huge = solidPng(1, 1); huge.writeUInt32BE(9000, 16);
  assert.throws(() => size(huge), /unusable/);
});
