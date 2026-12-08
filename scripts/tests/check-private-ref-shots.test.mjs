// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-6 (docs/product/SPEC-SITE-REUSABLES.md, PR 2): scripts/check-private.mjs fails on any committed ref-*.png
// (reference screenshots of other sites stay outside this public repo), in any folder and any letter case.
// Runs the real script in a throwaway git repo. Written first (red) by qa-tdd, 2026-12-04.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { solidPng, tmpDir } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "check-private.mjs");

function repoWith(files) {
  const dir = tmpDir("site6-git");
  const git = (...a) => spawnSync("git", a, { cwd: dir, encoding: "utf8" });
  git("init", "-q");
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), solidPng(4, 4));
  }
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "x");
  return dir;
}
const scan = (dir, ...a) => spawnSync(process.execPath, [SCRIPT, ...a], { cwd: dir, encoding: "utf8", env: { ...process.env, STUDIO_CHECKS: "none.json" } });

test("SITE-6 check-private fails on a committed ref-*.png, naming it", () => {
  const dir = repoWith(["ref-reusables-checkbox-dark.png", "docs/shots/ours-button.png"]);
  try {
    const r = scan(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /ref-reusables-checkbox-dark\.png/);
    assert.match(r.stdout, /reference screenshot/);
    assert.doesNotMatch(r.stdout, /ours-button\.png/, "our own screenshots are fine");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-6 check-private catches ref shots in a subfolder and in other letter cases", () => {
  const dir = repoWith(["docs/feedback/ref-a.png", "Ref-Checkbox.PNG"]);
  try {
    const r = scan(dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /docs\/feedback\/ref-a\.png/);
    assert.match(r.stdout, /Ref-Checkbox\.PNG/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-6 check-private --staged catches a staged ref-*.png", () => {
  const dir = repoWith(["ok.png"]);
  try {
    fs.writeFileSync(path.join(dir, "ref-new.png"), solidPng(4, 4));
    spawnSync("git", ["add", "ref-new.png"], { cwd: dir });
    const r = scan(dir, "--staged");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /ref-new\.png/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-6 check-private stays clean with no ref shots (prefref.png and ours-ref.png are not ref-*.png)", () => {
  const dir = repoWith(["ours.png", "prefref.png", "docs/ours-ref.png"]);
  try {
    const r = scan(dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-6 post: a studio-checks skip rule cannot hide a ref-*.png", () => {
  const dir = repoWith(["docs/feedback/ref-a.png"]);
  try {
    fs.writeFileSync(path.join(dir, "checks.json"), JSON.stringify({ private: { skip: ["^docs/"] } }));
    const r = spawnSync(process.execPath, [SCRIPT], { cwd: dir, encoding: "utf8", env: { ...process.env, STUDIO_CHECKS: "checks.json" } });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /docs\/feedback\/ref-a\.png/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
