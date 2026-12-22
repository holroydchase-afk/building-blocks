// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-1..CL-5 (docs/product/SPEC-LEAN-CORE-WAVE1.md, BB PR A, item 6): the whole of docs/cycles and docs/reviews leaves
// the tree (scope shrank on Chase's call: the screenshots under docs/runs stay); the md run logs stay (agent-memory reads them);
// git history is the archive, named by a sha in docs/runs/README.md. Written first (red) by qa-tdd, 2026-12-06.
// CL-3 is "npm test, typecheck and lint 3x" and is a run, not a test file. CL-6..CL-8 belong to PR B and studio-agents.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const node = (script, ...a) => spawnSync(process.execPath, [path.join(ROOT, "scripts", script), ...a], { cwd: ROOT, encoding: "utf8" });
const git = (...a) => spawnSync("git", a, { cwd: ROOT, encoding: "utf8" });

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");

// 132 md logs were in docs/runs at 7563347 (the spec says 136; that figure does not match the tree, see QA-R1).
const MD_LOGS_AT_START = 132;

// docs/reviews keeps receiving new ux-reviewer files, so only the files archived at 7563347 must be gone.
const ARCHIVED_REVIEWS = [
  "docs/reviews/2026-12-01-select-menu-ux.md",
  "docs/reviews/2026-12-01-ux-reviewer-p11.md",
  "docs/reviews/2026-12-01-ux-reviewer-p2.md",
  "docs/reviews/2026-12-01-ux-reviewer-p6.md",
  "docs/reviews/2026-12-01-ux-reviewer-p7.md",
  "docs/reviews/2026-12-01-ux-reviewer-p9.md",
  "docs/reviews/2026-12-04-privacy-security-copy-in-cli.md",
  "docs/reviews/2026-12-04-ux-reviewer-copy-in-cli.md"
];

test("CL-1 nothing is left under docs/cycles, and the archived files are gone from docs/reviews", () => {
  const cycles = walk(path.join(ROOT, "docs", "cycles")).map(rel);
  const reviews = ARCHIVED_REVIEWS.filter((f) => fs.existsSync(path.join(ROOT, f)));
  const left = [...cycles, ...reviews];
  assert.equal(left.length, 0, `${left.length} files still there, e.g. ${left.slice(0, 3).join(", ")}`);
});

test("CL-1 the run logs stay: docs/runs still holds every md log, and the screenshots stay too", () => {
  const files = walk(path.join(ROOT, "docs", "runs"));
  const logs = files.filter((f) => f.endsWith(".md") && path.basename(f) !== "README.md" && path.dirname(f) === path.join(ROOT, "docs", "runs"));
  assert.ok(logs.length >= MD_LOGS_AT_START, `only ${logs.length} md logs, expected at least ${MD_LOGS_AT_START}`);
  assert.ok(files.filter((f) => /\.png$/i.test(f)).length >= 140, "the 140 screenshots under docs/runs must stay (Chase's call)");
});

test("CL-2 docs/runs/README.md exists (the folder stays, with its archive note)", () => {
  assert.ok(fs.existsSync(path.join(ROOT, "docs", "runs", "README.md")), "docs/runs/README.md is missing");
});

function emptyRunsRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cl2-"));
  const runs = path.join(root, "docs", "runs");
  fs.mkdirSync(runs, { recursive: true });
  const readme = path.join(ROOT, "docs", "runs", "README.md");
  // The real README goes in, so a README that the readers choke on fails here. Missing README: fail, never skip.
  fs.copyFileSync(readme, path.join(runs, "README.md"));
  fs.writeFileSync(path.join(runs, "2026-01-01-qa-tdd.md"), [
    "```agentrun", "date: 2026-01-01", "agent: qa-tdd", "product: Fixture", "tier: supervised", "model: fixture-1",
    "tokens: 0", "cost_usd: 0", "input: fixture", "tool: Bash | ok | fixture", "verdict: green", "findings: 1", "p0: 0",
    "artifact: none", "escalated: yes", "escalation_reason: fixture", "```", "",
    "QA-R1 | P2 | fixture | the share sheet label is wrong | none", ""].join("\n"));
  return root;
}

test("CL-2 with docs/runs holding only README.md and one fixture log, agent-memory exits 0 with no matches", () => {
  const root = emptyRunsRoot();
  try {
    const r = node("agent-memory.mjs", "staff-pm", "pace", "--root", root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /no matches/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// Deliberate test change (BB PR B, 2026-12-06): this test used to run scripts/agent-scorecard.mjs, which studio-agents
// retired and PR B deletes. It now proves the same thing without it: agent-memory reads the one fixture log's finding
// (so the fixture is counted and README.md is not) and a query that matches nothing still exits 0 with "no matches".
test("CL-2 with docs/runs holding only README.md and one fixture log, agent-memory finds the fixture's finding and still exits 0 on an empty query", () => {
  const root = emptyRunsRoot();
  try {
    const hit = node("agent-memory.mjs", "share", "sheet", "--root", root, "--json");
    assert.equal(hit.status, 0, hit.stdout + hit.stderr);
    assert.equal(JSON.parse(hit.stdout).length, 1, "the one fixture finding is found; README.md adds none");
    const none = node("agent-memory.mjs", "staff-pm", "pace", "--root", root);
    assert.equal(none.status, 0, none.stdout + none.stderr);
    assert.match(none.stdout, /no matches/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("CL-2 the real repo still remembers past findings after the removal (the md logs are the dedupe memory)", () => {
  const r = node("agent-memory.mjs", "scroll", "follow", "--root", ROOT, "--json");
  assert.equal(r.status, 0, r.stderr);
  assert.ok(JSON.parse(r.stdout).length >= 1, "agent-memory found nothing in the real docs/runs");
});

test("CL-4 gen-llms regenerates llms.txt with an empty diff", () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cl4-")), "llms.txt");
  try {
    const r = node("gen-llms.mjs", "--out", out);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(fs.readFileSync(out, "utf8"), fs.readFileSync(path.join(ROOT, "llms.txt"), "utf8"));
    assert.equal(node("gen-llms.mjs", "--check").status, 0);
  } finally { fs.rmSync(path.dirname(out), { recursive: true, force: true }); }
});

test("CL-4 llms.txt, AGENT.md and gen-llms.mjs name none of docs/runs, docs/cycles, docs/reviews", () => {
  for (const f of ["llms.txt", "AGENT.md", path.join("scripts", "gen-llms.mjs")]) {
    const text = fs.readFileSync(path.join(ROOT, f), "utf8");
    assert.doesNotMatch(text, /docs\/(runs|cycles|reviews)/, `${f} names a removed or archived folder`);
  }
});

// ---- CL-5: history is the archive ----
const readme = () => fs.readFileSync(path.join(ROOT, "docs", "runs", "README.md"), "utf8");
const archiveSha = () => readme().match(/\b[0-9a-f]{40}\b/)?.[0];
const listedPaths = () => [...new Set([...readme().matchAll(/`((?:docs\/(?:runs|cycles|reviews))\/[^`\s]+)`/g)].map((m) => m[1]))];

test("CL-5 docs/runs/README.md records one 40-character archive sha that is a commit in this clone", () => {
  const sha = archiveSha();
  assert.ok(sha, "no 40-character sha in docs/runs/README.md");
  const r = git("cat-file", "-e", `${sha}^{commit}`);
  assert.equal(r.status, 0, `sha ${sha} is not a commit here (a shallow clone also fails this): ${r.stderr}`);
});

test("CL-5 the note lists removed paths from both removed folders", () => {
  const paths = listedPaths();
  assert.ok(paths.length >= 3, `${paths.length} paths listed, need at least 3`);
  for (const dir of ["docs/cycles", "docs/reviews"]) {
    assert.ok(paths.some((p) => p.startsWith(`${dir}/`)), `no listed path under ${dir}`);
  }
  assert.ok(paths.every((p) => !p.startsWith("docs/runs/")), "docs/runs files are not removed, do not list them");
});

test("CL-5 git show <sha>:<path> prints a non-empty file for 3 sampled removed paths, and the paths are gone from the tree", () => {
  const sha = archiveSha();
  const paths = listedPaths();
  assert.ok(sha && paths.length >= 3, "needs the archive sha and 3 listed paths first");
  const pick = [paths[0], paths[Math.floor(paths.length / 2)], paths[paths.length - 1]];
  for (const p of pick) {
    const r = spawnSync("git", ["show", `${sha}:${p}`], { cwd: ROOT, encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, `git show ${sha}:${p} failed: ${r.stderr}`);
    assert.ok(r.stdout.length > 0, `${p} is empty at ${sha}`);
    assert.ok(!fs.existsSync(path.join(ROOT, p)), `${p} is listed as removed but is still in the tree`);
  }
});

test("CL-5 the sha predates the removal: docs/cycles and docs/reviews are in its tree", () => {
  const sha = archiveSha();
  assert.ok(sha, "no archive sha");
  const tree = git("ls-tree", "-r", "--name-only", sha, "--", "docs/cycles", "docs/reviews").stdout.split("\n").filter(Boolean);
  assert.ok(tree.some((p) => p.startsWith("docs/cycles/")) && tree.some((p) => p.startsWith("docs/reviews/")), "docs/cycles or docs/reviews not in the archive tree");
});

// ---- CL-6 / CL-8 (BB PR B, item 1): stop carrying the studio-only scripts. Written first (red) by qa-tdd, 2026-12-06. ----
// The list is studio-agents templates/manifest.json "retired" at c18c204 (13 files; the spec said 16, then 15).
const RETIRED = [
  "agent-scorecard", "eval-miss-cases", "eval-miss-score", "eval-pipeline", "eval-protocol", "feedback-merge-check",
  "portfolio-drift", "product-review", "release-train", "studio-scorecard", "studio-sync", "triage-report", "ux-build-eval"
];
const BB_OWNED = ["component-capture", "component-packet", "gen-llms", "hearth-gate", "site-base-check", "site-code-check", "site-pages", "site-shots", "smoke-create-app"];
const KEPT_SYNCED = [
  "agent-guard", "agent-memory", "agent-prompt", "check-agent-run", "check-agent-runs", "check-agents", "log-agent-run", "check-handoff-status",
  "check-private", "check-spec", "spec-lint", "check-qa-report", "check-findings", "check-story-entry", "check-ux-run", "stamp-run", "qa-cycle",
  "qa-run3", "ux-flows", "ux-issues", "ux-recheck", "ux-refs", "ux-rules", "ux-search", "ux-shots", "ux-state", "pipeline-run",
  "check-triage", "check-logs", "feedback-guard"
];
const scriptFile = (n) => ["mjs", "sh"].map((e) => path.join(ROOT, "scripts", `${n}.${e}`)).find((f) => fs.existsSync(f));

test("CL-6 the retired list has 13 entries and each script file is absent from scripts/", () => {
  assert.equal(RETIRED.length, 13);
  const present = RETIRED.filter((n) => fs.existsSync(path.join(ROOT, "scripts", `${n}.mjs`)));
  assert.deepEqual(present, [], `${present.length} retired scripts still in scripts/`);
});

test("CL-6 each retired script has 0 references in package.json, .github, tests, scripts and .claude (the sync record is the one exception)", () => {
  const files = [
    path.join(ROOT, "package.json"),
    ...[".github", "tests", "scripts", ".claude"].flatMap((d) => walk(path.join(ROOT, d))),
  ].filter((f) => fs.existsSync(f) && !/\.(png|jpe?g|woff2?|ttf)$/i.test(f) && path.basename(f) !== "lean-core-wave1.test.mjs");
  const hits = [];
  for (const f of files) {
    const text = fs.readFileSync(f, "utf8");
    for (const n of RETIRED) if (text.includes(`${n}.mjs`)) hits.push(`${rel(f)} -> ${n}.mjs`);
  }
  assert.deepEqual(hits, [], `${hits.length} references, e.g. ${hits.slice(0, 5).join("; ")}`);
});

test("CL-6 .studio-sync.json no longer records a retired script", () => {
  const rec = JSON.parse(fs.readFileSync(path.join(ROOT, ".studio-sync.json"), "utf8"));
  const left = RETIRED.map((n) => `scripts/${n}.mjs`).filter((d) => d in rec.files);
  assert.deepEqual(left, []);
});

test("CL-6 the 9 BB-owned scripts still exist, and so do the kept studio-synced scripts", () => {
  const missing = [...BB_OWNED, ...KEPT_SYNCED].filter((n) => !scriptFile(n));
  assert.deepEqual(missing, [], `missing: ${missing.join(", ")}`);
  assert.equal(BB_OWNED.length, 9);
});

// CL-8 runs the real sync from studio-agents (a sibling clone, or STUDIO_AGENTS_DIR) on a throwaway copy of this repo.
const STUDIO = process.env.STUDIO_AGENTS_DIR || path.resolve(ROOT, "..", "studio-agents");
const haveStudio = fs.existsSync(path.join(STUDIO, "tools", "studio-sync.mjs"));
const skipStudio = haveStudio ? false : `studio-agents not found at ${STUDIO} (set STUDIO_AGENTS_DIR): CL-8 NOT RUN`;

function copyOfRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cl8-"));
  const files = git("ls-files", "-z", "--", ":!docs/runs", ":!site", ":!docs/assets").stdout.split("\0").filter(Boolean);
  for (const f of files) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  spawnSync("git", ["init", "-q"], { cwd: dir });
  return dir;
}
const sync = (dir) => spawnSync(process.execPath, [path.join(STUDIO, "tools", "studio-sync.mjs"), dir, "--json"], { encoding: "utf8" });

test("CL-8 running studio-sync twice against studio-agents main leaves run 2 with 0 changes (and no conflicts)", { skip: skipStudio }, () => {
  const dir = copyOfRepo();
  try {
    const r1 = sync(dir);
    assert.equal(r1.status, 0, `run 1 exited ${r1.status} (conflicts mean BB still carries local edits to synced files): ${r1.stdout.slice(0, 600)}${r1.stderr}`);
    const r2 = sync(dir);
    assert.equal(r2.status, 0, r2.stdout.slice(0, 600) + r2.stderr);
    const j = JSON.parse(r2.stdout);
    for (const k of ["updated", "seeded", "removed", "conflicts"]) assert.deepEqual(j[k] ?? [], [], `run 2 reports ${k}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("CL-8 after the sync, the synced check-private still fails a staged ref-x.png", { skip: skipStudio }, () => {
  const dir = copyOfRepo();
  try {
    sync(dir);
    fs.writeFileSync(path.join(dir, "ref-x.png"), Buffer.from("89504e470d0a1a0a", "hex"));
    spawnSync("git", ["add", "ref-x.png"], { cwd: dir });
    const r = spawnSync(process.execPath, [path.join(dir, "scripts", "check-private.mjs")], { cwd: dir, encoding: "utf8", env: { ...process.env, STUDIO_CHECKS: "none.json" } });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /ref-x\.png/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
