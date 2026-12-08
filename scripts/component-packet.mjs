#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// component-packet: blind pairwise packets for non-run units (docs/v1-to-v2-cycle.md, Gaps item 1).
// Modelled on studio-agents tools/mvp-eval.mjs. It only prepares and tallies: it never calls a model or the network.
//   node scripts/component-packet.mjs pack --v1 DIR --v2 DIR --units FILE --out DIR --seed S [--both-orders]
//   node scripts/component-packet.mjs tally --grades FILE --key FILE
// pack: units file lines are `id | split | scope` (`#` and blank lines skipped; id may start `component:`). Each unit
//       DIR/<Unit>/{props.md,docs.md,shots/*.png} is copied byte for byte into OUT/packets/<pair>/{X,Y}/ with the arm
//       order shuffled by the seed; OUT/key.json sits beside packets. A unit missing from an arm, or whose shot names
//       differ, is skipped and named on stdout. A symlink, a secret or an arm-revealing word exits 2 and writes nothing.
// tally: grades lines are `pair | X|Y|tie`. N counts decisive pairs (ties dropped); exact two-sided sign test.
// Exit 0 ok, 2 usage or refusal (one-line reason on stderr, never a stack).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, lstatSync } from "node:fs";
import { resolve, join, dirname } from "node:path";

class Usage extends Error {}

const FILE_MAX = 1024 * 1024;
const MIN_N = 6;
const UNIT_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const SHOT = /\.png$/i;

const SECRET_LINE = [
  /(api[_-]?key|secret|token|passw(?:or)?d|pwd)[A-Za-z0-9_-]*["']?\s*[:=]\s*["']?\S{8,}/i,
  /(?<![A-Za-z0-9])[sr]k_test_[A-Za-z0-9]{16,}/,
  /(?<![A-Za-z0-9])sbp_[0-9a-f]{40}/,
  /(?<![A-Za-z0-9])sb_secret_[A-Za-z0-9_-]{20,}/,
  /(?<![A-Za-z0-9])glpat-[A-Za-z0-9_-]{20,}/,
  /(?<![A-Za-z0-9])SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/,
  /(?<![A-Za-z0-9])hf_[A-Za-z0-9]{30,}/,
  /(?<![A-Za-z0-9])ya29\.[A-Za-z0-9_-]{20,}/,
  /Bearer\s+[A-Za-z0-9._~+/=-]{20,}/i,
  /[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s:/@]+:[^\s@/]{4,}@/,
  /hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]{16,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY( BLOCK)?-----/,
  /gh[pousr]_[A-Za-z0-9]{30,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}/,
  /(?<![A-Za-z0-9])[sr]k_live_[A-Za-z0-9]{16,}/,
  /(?<![A-Za-z0-9])xox[abprs]-[A-Za-z0-9-]{10,}/,
  /(AKIA|ASIA)[0-9A-Z]{16}(?![A-Za-z0-9])/,
  /(?<![A-Za-z0-9])npm_[A-Za-z0-9]{36}/,
  /AIza[0-9A-Za-z_-]{35}/,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
];

// Fold text before scanning: drop invisible and combining characters, fullwidth to plain, lowercase.
const strip = (s) => String(s).normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "").replace(/\p{Cc}/gu, (c) => (c === "\n" || c === "\r" || c === "\t" ? c : ""));
const fold = (s) => strip(s).toLowerCase();
const safe = (s) => String(s).replace(/[^\x20-\x7e]/g, "?");

// Words and tags that tell a grader which arm or model made a packet (whole words, any case, after folding).
const LEAK = new RegExp([
  "(?<![a-z0-9])(?:sonnet|opus|haiku|before|after|old|new)(?![a-z0-9])",
  "(?<![a-z0-9])v\\d+(?:\\.\\d+)*(?![a-z0-9])",
  "(?<![a-z0-9.])\\d+\\.\\d+\\.\\d+(?:-[a-z0-9.]+)?",
  "(?<![a-z0-9])(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}(?![a-z0-9])",
].join("|"), "i");

function parse(argv) {
  const [cmd, ...rest] = argv;
  const spec = {
    pack: { value: ["v1", "v2", "units", "out", "seed"], bool: ["both-orders"], need: ["v1", "v2", "units", "out", "seed"] },
    tally: { value: ["grades", "key"], bool: [], need: ["grades", "key"] },
  }[cmd ?? ""];
  if (!spec) throw new Usage("usage: component-packet.mjs pack|tally (see the header of the tool)");
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i] ?? "";
    if (!a.startsWith("--") || a.length <= 2) throw new Usage("unexpected argument");
    const name = a.slice(2);
    if (spec.bool.includes(name)) { flags[name] = true; continue; }
    if (!spec.value.includes(name)) throw new Usage("unknown flag");
    const v = rest[i + 1];
    if (v === undefined || v.startsWith("--")) throw new Usage(`--${name} needs a value`);
    flags[name] = v;
    i++;
  }
  for (const n of spec.need) if (flags[n] === undefined) throw new Usage(`--${n} is required`);
  return { cmd, flags };
}

// seeded shuffle: mulberry32, same seed gives the same order on every machine
function rng(seed) {
  let a = seed % 4294967296;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

function readText(p, what) {
  let st;
  try { st = lstatSync(p); } catch { throw new Usage(`${what} not found`); }
  if (st.isSymbolicLink()) throw new Usage(`${what} is a symlink: refusing to follow it`);
  if (!st.isFile()) throw new Usage(`${what} is not a regular file`);
  if (st.size > FILE_MAX) throw new Usage(`${what} is larger than 1 MB`);
  const buf = readFileSync(p);
  if (buf.includes(0)) throw new Usage(`${what} is not text`);
  return buf.toString("utf8").replace(/^\uFEFF/, "");
}

function checkText(text, what) {
  const lines = strip(text).split(/\r?\n/);
  lines.forEach((line, i) => {
    if (SECRET_LINE.some((re) => re.test(line))) throw new Usage(`${what} line ${i + 1} looks like a secret (value not shown): remove it and try again`);
  });
  const hit = fold(text).match(LEAK);
  if (hit) throw new Usage(`${what} mentions "${safe(hit[0])}", which would unblind the packet: edit it and try again`);
}

function dirKind(p, what) {
  let st;
  try { st = lstatSync(p); } catch { throw new Usage(`${what} not found`); }
  if (st.isSymbolicLink()) throw new Usage(`${what} is a symlink: refusing to follow it`);
  if (!st.isDirectory()) throw new Usage(`${what} is not a folder`);
}

// refuse any symlink anywhere under an arm
function noLinks(dir, what) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) throw new Usage(`${what} holds a symlink (${safe(e.name)}): refusing to follow it`);
    if (e.isDirectory()) noLinks(p, what);
  }
}

function exists(p) { try { lstatSync(p); return true; } catch { return false; } }

function parseUnits(file) {
  const ids = [];
  for (const raw of readText(file, "units file").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const first = (line.split("|")[0] ?? "").trim().replace(/^component:/, "");
    if (!UNIT_ID.test(first)) throw new Usage(`units file has a unit id that is not a plain name (${safe(first).slice(0, 40)})`);
    if (ids.includes(first)) throw new Usage(`units file repeats ${first}`);
    ids.push(first);
  }
  if (!ids.length) throw new Usage("the units file has no units");
  return ids;
}

function loadUnit(dir, unit) {
  const u = join(dir, unit);
  if (!exists(u)) return { missing: "unit folder" };
  const out = { files: {}, shots: {} };
  for (const f of ["props.md", "docs.md"]) {
    if (!exists(join(u, f))) return { missing: f };
    out.files[f] = join(u, f);
  }
  const sd = join(u, "shots");
  if (!exists(sd)) return { missing: "shots folder" };
  for (const e of readdirSync(sd, { withFileTypes: true })) if (e.isFile() && SHOT.test(e.name)) out.shots[e.name] = join(sd, e.name);
  return out;
}

function cmdPack(f) {
  if (!/^\d{1,15}$/.test(f.seed)) throw new Usage("--seed must be a whole number, 0 or more");
  const seed = Number(f.seed);
  const arms = { v1: resolve(f.v1), v2: resolve(f.v2) };
  dirKind(arms.v1, "--v1 folder");
  dirKind(arms.v2, "--v2 folder");
  const unitsPath = resolve(f.units);
  const units = parseUnits(unitsPath);
  const out = resolve(f.out);
  let ost = null;
  try { ost = lstatSync(out); } catch { ost = null; }
  if (ost) {
    if (ost.isSymbolicLink()) throw new Usage("--out is a symlink: refusing to follow it");
    if (!ost.isDirectory()) throw new Usage("--out exists and is not a folder");
    if (readdirSync(out).length > 0) throw new Usage("--out is not empty: use a new folder (a second run would relabel packets already graded)");
  }
  for (const [name, d] of Object.entries(arms)) {
    if (out === d || out.startsWith(d + "/")) throw new Usage(`--out must not sit inside the ${name} folder`);
    noLinks(d, `${name} folder`);
  }

  const skipped = [];
  const ready = [];
  for (const unit of units) {
    const a = loadUnit(arms.v1, unit);
    const b = loadUnit(arms.v2, unit);
    const miss = [["v1", a], ["v2", b]].find(([, x]) => x.missing);
    if (miss) { skipped.push(`skipped: ${unit} (${miss[1].missing} missing from ${miss[0]})`); continue; }
    const sa = Object.keys(a.shots).sort().join(",");
    const sb = Object.keys(b.shots).sort().join(",");
    if (sa !== sb) { skipped.push(`skipped: ${unit} (shot names differ between v1 and v2)`); continue; }
    if (!sa) { skipped.push(`skipped: ${unit} (no shots in v1 or v2)`); continue; }
    ready.push({ unit, v1: a, v2: b });
  }
  if (!ready.length) throw new Usage(`nothing to grade: every unit was skipped${skipped.length ? ` (first: ${skipped[0]})` : ""}`);

  // read everything and scan it before writing anything
  const loaded = ready.map(({ unit, v1, v2 }) => {
    const copy = {};
    for (const [arm, x] of [["v1", v1], ["v2", v2]]) {
      const files = {};
      for (const [name, p] of Object.entries(x.files)) {
        const text = readText(p, `${unit}/${arm} ${name}`);
        checkText(text, `${unit}/${arm} ${name}`);
        files[name] = Buffer.from(text, "utf8");
      }
      const shots = {};
      for (const [name, p] of Object.entries(x.shots)) {
        const hit = fold(name).match(LEAK);
        if (hit) throw new Usage(`${unit}/${arm} shot name "${safe(name)}" mentions "${safe(hit[0])}", which would unblind the packet: rename it`);
        shots[name] = readFileSync(p);
      }
      copy[arm] = { files, shots };
    }
    return { unit, copy };
  });

  const rand = rng(seed);
  const entries = [];
  for (const { unit, copy } of shuffle(loaded, rand)) {
    const flip = rand() < 0.5;
    entries.push({ unit, copy, X: flip ? "v2" : "v1" });
    if (f["both-orders"]) entries.push({ unit, copy, X: flip ? "v1" : "v2" });
  }
  const order = shuffle(entries, rand);
  const width = Math.max(2, String(order.length).length);
  const key = { version: 1, arms: ["v1", "v2"], pairs: {} };
  const writes = [];
  order.forEach((e, i) => {
    const id = `p-${String(i + 1).padStart(width, "0")}`;
    const Y = e.X === "v1" ? "v2" : "v1";
    key.pairs[id] = { X: e.X, Y };
    for (const [side, arm] of [["X", e.X], ["Y", Y]]) {
      const c = e.copy[arm];
      const d = join(out, "packets", id, side);
      for (const [n, buf] of Object.entries(c.files)) writes.push([join(d, n), buf]);
      for (const [n, buf] of Object.entries(c.shots)) writes.push([join(d, "shots", n), buf]);
    }
  });
  for (const [p, buf] of writes) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, buf); }
  writeFileSync(join(out, "key.json"), JSON.stringify(key, null, 2) + "\n");
  return [...skipped, `${order.length} packets in ${f.out}/packets, key in ${f.out}/key.json (do not open it until grading is done)`].join("\n");
}

// exact two-sided binomial sign test, p = 0.5
function signTest(a, b) {
  const n = a + b;
  if (n === 0) return 1;
  const k = Math.min(a, b);
  let c = 1n;
  let sum = 0n;
  for (let i = 0; i <= k; i++) {
    sum += c;
    c = (c * BigInt(n - i)) / BigInt(i + 1);
  }
  const scaled = (sum * 2n * 1000000000n) / (1n << BigInt(n));
  return Math.min(1, Number(scaled) / 1e9);
}

function cmdTally(f) {
  let key;
  try { key = JSON.parse(readText(resolve(f.key), "key file")); } catch (e) {
    if (e instanceof Usage) throw e;
    throw new Usage("key file is not valid JSON");
  }
  if (!key || typeof key !== "object" || !Array.isArray(key.arms) || key.arms.length !== 2 || key.arms.some((a) => typeof a !== "string") || key.arms[0] === key.arms[1] || !key.pairs || typeof key.pairs !== "object") throw new Usage("key file has the wrong shape");
  const [a1, a2] = key.arms;
  for (const [p, k] of Object.entries(key.pairs)) {
    if (!k || !key.arms.includes(k.X) || !key.arms.includes(k.Y) || k.X === k.Y) throw new Usage(`key file pair ${safe(p)} is not valid`);
  }
  const seen = new Set();
  const wins = { [a1]: 0, [a2]: 0 };
  let ties = 0;
  let lines = 0;
  for (const raw of readText(resolve(f.grades), "grades file").split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const bar = raw.indexOf("|");
    if (bar < 0) throw new Usage("each grade line must be `pair | X`, `Y` or `tie`");
    const pair = raw.slice(0, bar).trim();
    const g = raw.slice(bar + 1).trim().toLowerCase();
    if (!Object.hasOwn(key.pairs, pair)) throw new Usage("a grade names a pair that is not in the key");
    if (seen.has(pair)) throw new Usage("a pair is graded twice");
    if (g !== "x" && g !== "y" && g !== "tie") throw new Usage("a grade must be X, Y or tie");
    seen.add(pair);
    lines++;
    if (g === "tie") ties++;
    else wins[key.pairs[pair][g.toUpperCase()]]++;
  }
  const ungraded = Object.keys(key.pairs).filter((p) => !seen.has(p));
  if (ungraded.length) throw new Usage(`${ungraded.length} pair${ungraded.length === 1 ? "" : "s"} in the key ${ungraded.length === 1 ? "has" : "have"} no grade (${ungraded.slice(0, 5).map(safe).join(", ")}${ungraded.length > 5 ? ", ..." : ""}): grade every pair`);
  const w1 = wins[a1] ?? 0;
  const w2 = wins[a2] ?? 0;
  const n = w1 + w2;
  const p = signTest(w1, w2);
  let verdict;
  if (n < MIN_N) verdict = "Not proven";
  else if (w1 === w2) verdict = "No difference";
  else if (p >= 0.05) verdict = "Not proven";
  else verdict = w2 > w1 ? "Better" : "Worse";
  return [`grader lines: ${lines}`, `${a1}: ${w1}`, `${a2}: ${w2}`, `ties: ${ties}`, `N: ${n}`, `p: ${p.toFixed(4)}`, `verdict: ${verdict}`].join("\n");
}

export function main(argv) {
  try {
    const { cmd, flags } = parse(argv);
    const text = cmd === "pack" ? cmdPack(flags) : cmdTally(flags);
    process.stdout.write(text + "\n");
    return 0;
  } catch (e) {
    process.stderr.write(`${e instanceof Usage ? e.message : "unexpected failure: check the inputs and try again"}\n`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${resolve(process.argv[1])}`).href) {
  process.exitCode = main(process.argv.slice(2));
}
