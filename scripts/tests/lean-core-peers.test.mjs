// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-18..CL-22 (item 5a, docs/product/SPEC-LEAN-CORE-WAVE2.md). Written first (red) by qa-tdd, 2026-12-06; moved here verbatim from the Wave 2 red file.
// Names fixed for the engineer: scripts/gen-peer-map.mjs (--check exits 0 when the committed map is current),
// docs/design/PEER-MAP.json shaped {"subpaths": {"./native": ["react", ...]}} (sorted static external package names, lazy require/import() excluded).
// CL-21 is manual (hearth-gate.sh against Hearth main); CL-22 is gated on M2.6 (5b). Both are todos.
// The fixture installs use `npm install --package-lock-only` (real registry metadata): the lock holds exactly what a full install would put on disk.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const sh = (cmd, args, o = {}) => spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...o });
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const pkg = JSON.parse(read("package.json"));
const mk = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

// ---- item 5a: peer map and fixtures ---------------------------------------------------------------------------------------------
const MAP = "docs/design/PEER-MAP.json";
const CORE = ["./native", "./blocks", "./chat", "./easy-view"];
// engineer, 2026-12-06 (QA-R4 flag for qa-tdd): "./app-kit" and "./media/expo" added. Hearth imports both (HANDOFF), and the negative control below walks every map key,
// so a key whose externals are not installed in fixture B (./media/expo needs the four expo media peers) can never resolve and fails for an unrelated reason. Wider install = stronger check.
const HEARTH = ["./platform", "./messenger", "./media", "./media/expo", "./upload", "./crypto", "./media-cache", "./visibility", "./app-kit"];
const peers = pkg.peerDependencies;
const optional = () => Object.entries(JSON.parse(read("package.json")).peerDependenciesMeta ?? {}).filter(([, v]) => v.optional).map(([k]) => k);
const mapOf = () => JSON.parse(read(MAP)).subpaths;

test("CL-18 the generator's map equals the committed map, and 0 optional peers appear for /native, /blocks, /chat, /easy-view", () => {
  assert.ok(fs.existsSync(path.join(ROOT, "scripts/gen-peer-map.mjs")), "scripts/gen-peer-map.mjs is missing");
  assert.ok(fs.existsSync(path.join(ROOT, MAP)), `${MAP} is missing`);
  const r = sh(process.execPath, ["scripts/gen-peer-map.mjs", "--check"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const map = mapOf();
  const opt = new Set(optional());
  for (const k of CORE) assert.ok(k in map, `${k} not in the map`);
  for (const k of CORE) assert.deepEqual(map[k].filter((p) => opt.has(p)), [], `${k} needs an optional peer`);
  assert.deepEqual(map["./easy-view"], [], "/easy-view needs no external package");
  for (const p of ["react-native-safe-area-context", "expo-symbols"]) assert.ok(map["./native"].includes(p), `./native should list ${p}`);
  for (const p of ["expo-crypto", "expo-file-system", "expo-haptics"]) assert.ok(map["./platform"].includes(p), `./platform should list ${p}`);
  for (const p of ["@react-native-async-storage/async-storage", "expo-secure-store"]) assert.ok(!map["./platform"].includes(p), `${p} is loaded lazily, so ./platform must not list it as static`);
  assert.ok(map["./media"].includes("jpeg-js"));
});

test("CL-18 async-storage and expo-secure-store are optional peers, so required peers fall from 11 to 9", () => {
  const meta = pkg.peerDependenciesMeta ?? {};
  for (const p of ["@react-native-async-storage/async-storage", "expo-secure-store"]) assert.equal(meta[p]?.optional, true, `${p} is not optional`);
  const required = Object.keys(peers).filter((p) => !meta[p]?.optional);
  assert.equal(required.length, 9, `required peers: ${required.length}`);
});

/** Packs the repo, then asks npm for the lock a full `npm install` of `deps` plus the tarball would produce (no legacy-peer-deps). */
function lockFor(externals) {
  const dir = mk("cl19-");
  const pk = sh("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", dir]);
  assert.equal(pk.status, 0, pk.stderr);
  const tgz = path.join(dir, JSON.parse(pk.stdout)[0].filename);
  const deps = { "@holroyd/building-blocks": `file:${tgz}`, expo: peers.expo };
  for (const p of externals) if (peers[p]) deps[p] = peers[p];
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "fixture", version: "1.0.0", private: true, dependencies: deps }, null, 2));
  const r = sh("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: dir, timeout: 280000 });
  const lock = fs.existsSync(path.join(dir, "package-lock.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "package-lock.json"), "utf8")) : { packages: {} };
  const have = new Set(Object.keys(lock.packages).filter((k) => k.startsWith("node_modules/")).map((k) => k.split("node_modules/").pop()));
  return { r, have, dir };
}
const union = (map, keys) => [...new Set(keys.flatMap((k) => map[k] ?? []))].sort();

// ARCH-R2: `npm install --package-lock-only` auto-installs REQUIRED peers, so a clean exit here proves there is no ERESOLVE and that the
// optional peers are absent from the lock. It does not prove the whole set resolves to working versions.
test("CL-19 fixture A (the /native set only): 0 ERESOLVE, every static external of the 4 core subpaths resolves, no optional peer installed", { timeout: 300000 }, () => {
  const map = mapOf();
  const set = union(map, CORE);
  const { r, have } = lockFor(set);
  assert.equal(r.status, 0, (r.stderr || "").slice(0, 600));
  assert.ok(!/ERESOLVE/.test(r.stderr), "ERESOLVE");
  const missing = set.filter((p) => !have.has(p));
  assert.deepEqual(missing, [], `unresolved: ${missing.join(", ")}`);
  for (const p of ["@react-native-async-storage/async-storage", "expo-secure-store"]) assert.ok(!have.has(p), `${p} was installed for a /native-only app`);
});

// ARCH-R2: `npm install --package-lock-only` auto-installs REQUIRED peers, so a clean exit here proves there is no ERESOLVE and that the
// optional peers are absent from the lock. It does not prove the whole set resolves to working versions.
// The negative control is simulated on the PEER-MAP (drop one package, list the subpaths that fail), not by a real install without it.
test("CL-20 fixture B (the Hearth set): every static external resolves; removing one required peer fails exactly the subpaths the map lists", { timeout: 300000 }, () => {
  const map = mapOf();
  const set = union(map, [...CORE, ...HEARTH]);
  const { r, have } = lockFor(set);
  assert.equal(r.status, 0, (r.stderr || "").slice(0, 600));
  const builtin = new Set(["react", "react-native", "react/jsx-runtime"]);
  const resolves = (pkgs, gone = null) => pkgs.every((p) => p !== gone && (builtin.has(p) || have.has(p) || Object.hasOwn(pkg.dependencies, p)));
  for (const k of [...CORE, ...HEARTH]) assert.ok(resolves(map[k]), `${k} has an unresolved external`);
  const victim = "expo-crypto";
  assert.ok(Object.keys(peers).includes(victim) && !pkg.peerDependenciesMeta?.[victim]?.optional);
  const failing = Object.keys(map).filter((k) => !resolves(map[k], victim)).sort();
  const expected = Object.keys(map).filter((k) => map[k].includes(victim)).sort();
  assert.ok(expected.length > 0 && expected.includes("./platform") && !expected.includes("./native"));
  assert.deepEqual(failing, expected);
});

test("CL-21 (manual) hearth-gate.sh against Hearth main with this PR's tarball exits 0 for Hearth typecheck and tests; run before PR 3 merges, paste the result in the PR", { todo: "manual: needs Hearth main and a device-free runner; steps: bash scripts/hearth-gate.sh, paste output" }, () => {
  assert.fail("not run here");
});

test("CL-22 (gated, M2.6) 5b: fixture B without ts-mls fails only /messenger; dependencies holds only @noble/ciphers", { todo: "gated: waits for Hearth to list the four packages (M2.6)", timeout: 300000 }, () => {
  assert.deepEqual(Object.keys(pkg.dependencies), ["@noble/ciphers"]);
  const meta = pkg.peerDependenciesMeta ?? {};
  for (const p of ["ts-mls", "@noble/curves", "@noble/hashes", "jpeg-js"]) assert.equal(meta[p]?.optional, true, `${p} is not an optional peer`);
  const map = mapOf();
  assert.deepEqual(Object.keys(map).filter((k) => map[k].includes("ts-mls")), ["./messenger"]);
});
