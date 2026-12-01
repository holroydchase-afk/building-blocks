// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Failing-first tests for scripts/component-packet.mjs (CP-1..CP-30): the pairwise packet builder for non-run units
// (docs/v1-to-v2-cycle.md, Gaps item 1). Modelled on studio-agents tools/mvp-eval.mjs. Red until the engineer builds it.
//   node scripts/component-packet.mjs pack --v1 DIR --v2 DIR --units FILE --out DIR --seed S [--both-orders]
//   node scripts/component-packet.mjs tally --grades FILE --key FILE
// Exit 0 ok, 2 usage or refusal (one-line reason on stderr, never a stack). Never calls a model or the network.
// ASSUMPTIONS the spec leaves open (each is a QA-R finding in the run record):
//   - units file lines are `id | split | scope` (as docs/cycles/*/units.txt); `#` and blank lines skipped; DIR/<Unit> uses
//     the id after an optional `component:` prefix.
//   - hard refusals (symlink, secret, leak word) exit 2 and write nothing; a missing arm or differing shot-name sets skip
//     that unit, name it on stdout as `skipped: <Unit> (<reason>)`, and the rest are still packed (exit 0).
//   - key.json = { version, arms: ["v1","v2"], pairs: { "p-01": { X: "v1", Y: "v2" } } }, beside (never inside) packets.
//   - tally prints `grader lines: n`, `v1: n`, `v2: n`, `ties: n`, `N: n` (decisive pairs, ties dropped), `p: x`, `verdict: W`.
//     Verdict: N<6 Not proven; equal wins No difference; p>=0.05 Not proven; else Better (v2 ahead) or Worse (v1 ahead).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const TOOL = path.join(ROOT, "scripts", "component-packet.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "component-packet-"));
process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
let n = 0;
const fresh = (name) => path.join(tmp, `${n++}-${name}`);
const write = (name, text) => { const p = fresh(name); fs.writeFileSync(p, text); return p; };

const run = (args) => {
  const r = spawnSync(process.execPath, [TOOL, ...args], { encoding: "utf8", timeout: 30000 });
  return { code: r.status, out: r.stdout || "", err: r.stderr || "" };
};
const ok = (r) => { assert.equal(r.code, 0, `expected exit 0, got ${r.code}: ${r.out}${r.err}`); return r; };
const bad = (r, why = "") => {
  assert.equal(r.code, 2, `expected exit 2 ${why}, got ${r.code}: ${r.out}${r.err}`);
  assert.ok(r.err.trim().length > 0, "a reason on stderr");
  assert.ok(!/^\s+at /m.test(r.err), `no stack trace: ${r.err}`);
  assert.ok(!/node:internal|TypeError|ReferenceError|Cannot find module/.test(r.err), `no raw error: ${r.err}`);
  return r;
};

const PNG = (seed) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(`pixels-${seed}`)]);
const SHOTS = ["phone-light", "phone-dark", "laptop-light"];

// Build one arm dir. unit spec: { props, docs, shots: names[], extra: {file: text} }
function arm(units, tag) {
  const dir = fresh(`arm-${tag}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, spec] of Object.entries(units)) {
    if (spec === null) continue; // unit absent from this arm
    const u = path.join(dir, name);
    fs.mkdirSync(path.join(u, "shots"), { recursive: true });
    fs.writeFileSync(path.join(u, "props.md"), spec.props ?? `# ${name} props\n\n- label: string\n- onPress: function\n`);
    fs.writeFileSync(path.join(u, "docs.md"), spec.docs ?? `# ${name}\n\nA ${name} control with a visible label.\n`);
    for (const s of spec.shots ?? SHOTS) fs.writeFileSync(path.join(u, "shots", `${s}.png`), PNG(`${tag}-${name}-${s}`));
    for (const [f, t] of Object.entries(spec.extra ?? {})) fs.writeFileSync(path.join(u, f), t);
  }
  return dir;
}
const unitsFile = (names) => write("units.txt", ["# units", "", ...names.map((x, i) => `component:${x} | ${i % 3 === 0 ? "held-out" : "dev"} | docs/components/${x}.md`)].join("\n") + "\n");
const names = (k) => Array.from({ length: k }, (_, i) => `Unit${String.fromCharCode(65 + i)}`);
const same = (list) => Object.fromEntries(list.map((x) => [x, {}]));

function setup(k = 3, opts = {}) {
  const list = names(k);
  const v1 = arm(opts.v1 ?? same(list), "v1");
  const v2 = arm(opts.v2 ?? same(list), "v2");
  const units = unitsFile(list);
  const out = fresh("out");
  return { list, v1, v2, units, out };
}
const pack = (s, extra = []) => run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", s.units, "--out", s.out, "--seed", "7", ...extra]);
const readKey = (out) => JSON.parse(fs.readFileSync(path.join(out, "key.json"), "utf8"));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const wrote = (out) => fs.existsSync(out) && fs.readdirSync(out).length > 0;

test("CP-1 no arguments or an unknown command exits 2 with a one-line reason, no stack", () => {
  bad(run([]));
  bad(run(["frobnicate"]));
});

test("CP-2 pack writes OUT/packets/<pair>/{X,Y}/ with props.md, docs.md and shots copied byte for byte", () => {
  const s = setup(3);
  ok(pack(s));
  const key = readKey(s.out);
  assert.equal(Object.keys(key.pairs).length, 3);
  const armDir = { v1: s.v1, v2: s.v2 };
  const seenUnits = new Set();
  for (const [pair, k] of Object.entries(key.pairs)) {
    for (const side of ["X", "Y"]) {
      const d = path.join(s.out, "packets", pair, side);
      assert.deepEqual(fs.readdirSync(d).sort(), ["docs.md", "props.md", "shots"], `${pair}/${side} holds exactly the neutral files`);
      assert.deepEqual(fs.readdirSync(path.join(d, "shots")).sort(), SHOTS.map((x) => `${x}.png`).sort());
    }
    // find which unit this pair is by matching X's props.md to a source arm
    const x = fs.readFileSync(path.join(s.out, "packets", pair, "X", "props.md"), "utf8");
    const unit = s.list.find((u) => fs.readFileSync(path.join(armDir[k.X], u, "props.md"), "utf8") === x);
    assert.ok(unit, "X props.md comes from the arm the key says");
    seenUnits.add(unit);
    for (const side of ["X", "Y"]) {
      for (const f of ["props.md", "docs.md", ...SHOTS.map((q) => `shots/${q}.png`)]) {
        assert.ok(fs.readFileSync(path.join(s.out, "packets", pair, side, f)).equals(fs.readFileSync(path.join(armDir[k[side]], unit, f))), `${pair}/${side}/${f} is a byte copy of arm ${k[side]}`);
      }
    }
  }
  assert.equal(seenUnits.size, 3);
});

test("CP-3 pair ids are opaque p-01.. and never carry a unit name or arm", () => {
  const s = setup(3);
  ok(pack(s));
  const ids = Object.keys(readKey(s.out).pairs).sort();
  assert.deepEqual(ids, ["p-01", "p-02", "p-03"]);
  assert.deepEqual(fs.readdirSync(path.join(s.out, "packets")).sort(), ids);
});

test("CP-4 key.json maps pair to {X,Y} arms, one of each; same seed same key, other seed other key, both arms land on X", () => {
  const s = setup(20);
  ok(pack(s));
  const a = readKey(s.out);
  assert.deepEqual(a.arms, ["v1", "v2"]);
  for (const k of Object.values(a.pairs)) assert.deepEqual([k.X, k.Y].sort(), ["v1", "v2"]);
  const xs = new Set(Object.values(a.pairs).map((k) => k.X));
  assert.equal(xs.size, 2, "v1 and v2 each take the X side somewhere");
  const again = { ...s, out: fresh("out") };
  ok(pack(again));
  assert.deepEqual(readKey(again.out), a, "same seed, same assignment");
  const other = { ...s, out: fresh("out") };
  ok(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", s.units, "--out", other.out, "--seed", "8"]));
  assert.notDeepEqual(readKey(other.out), a, "different seed, different assignment");
});

test("CP-5 key sits beside packets, and nothing under packets names an arm, a version or the key", () => {
  const s = setup(3);
  ok(pack(s));
  assert.ok(fs.existsSync(path.join(s.out, "key.json")));
  for (const f of walk(path.join(s.out, "packets"))) {
    const rel = path.relative(path.join(s.out, "packets"), f);
    assert.ok(!/key|v1|v2|arm/i.test(rel), `path leaks: ${rel}`);
    if (/\.md$/.test(f)) assert.ok(!/\bv[12]\b/i.test(fs.readFileSync(f, "utf8")));
  }
});

test("CP-6 a unit missing from one arm is reported by name, skipped, and the others are still packed", () => {
  const list = names(3);
  const s = setup(3, { v1: same(list), v2: { ...same(list), UnitB: null } });
  const r = ok(pack(s));
  assert.match(r.out, /skipped: UnitB/i);
  assert.match(r.out, /v2/);
  assert.equal(Object.keys(readKey(s.out).pairs).length, 2);
});

test("CP-7 a unit missing props.md or docs.md in one arm is reported, not silently packed", () => {
  const list = names(2);
  const s = setup(2);
  fs.rmSync(path.join(s.v2, "UnitA", "docs.md"));
  const r = ok(pack(s));
  assert.match(r.out, /skipped: UnitA/i);
  assert.equal(Object.keys(readKey(s.out).pairs).length, 1);
  void list;
});

test("CP-8 differing shot-name sets between arms are reported, the unit is skipped", () => {
  const list = names(2);
  const s = setup(2, { v1: same(list), v2: { ...same(list), UnitA: { shots: ["phone-light", "phone-dark"] } } });
  const r = ok(pack(s));
  assert.match(r.out, /skipped: UnitA/i);
  assert.match(r.out, /shot/i);
  assert.equal(Object.keys(readKey(s.out).pairs).length, 1);
});

test("CP-9 if every unit is skipped there is nothing to grade: exit 2 and no packets", () => {
  const list = names(2);
  const s = setup(2, { v1: same(list), v2: { UnitA: null, UnitB: null } });
  bad(pack(s));
  assert.ok(!fs.existsSync(path.join(s.out, "key.json")));
});

test("CP-10 units in the arm dirs but not in the units file are ignored; units file comments and blank lines are skipped", () => {
  const list = names(3);
  const s = setup(3, { v1: same([...list, "Stray"]), v2: same([...list, "Stray"]) });
  ok(pack(s));
  assert.equal(Object.keys(readKey(s.out).pairs).length, 3);
});

test("CP-11 only props.md, docs.md and shots/*.png are copied; extra files stay behind", () => {
  const s = setup(1, { v1: { UnitA: { extra: { "NOTES.md": "private scratch", "stats.json": "{}" } } }, v2: { UnitA: { extra: { "NOTES.md": "x" } } } });
  ok(pack(s));
  for (const f of walk(path.join(s.out, "packets"))) assert.ok(!/NOTES|stats/.test(f), f);
});

test("CP-12 a symlink anywhere in an arm is refused, nothing written", () => {
  const s = setup(2);
  fs.symlinkSync(path.join(s.v1, "UnitA", "docs.md"), path.join(s.v1, "UnitB", "link.md"));
  bad(pack(s), "symlinked file");
  assert.ok(!wrote(s.out));
  const s2 = setup(2);
  fs.rmSync(path.join(s2.v2, "UnitA", "shots", "phone-light.png"));
  fs.symlinkSync(path.join(s2.v2, "UnitB", "shots", "phone-light.png"), path.join(s2.v2, "UnitA", "shots", "phone-light.png"));
  bad(pack(s2), "symlinked shot");
  assert.ok(!wrote(s2.out));
  const s3 = setup(2);
  const real = fresh("real-unit");
  fs.renameSync(path.join(s3.v1, "UnitA"), real);
  fs.symlinkSync(real, path.join(s3.v1, "UnitA"));
  bad(pack(s3), "symlinked unit dir");
  assert.ok(!wrote(s3.out));
});

test("CP-13 a symlinked arm dir, units file or out dir is refused", () => {
  const s = setup(2);
  const link = fresh("v1-link");
  fs.symlinkSync(s.v1, link);
  bad(run(["pack", "--v1", link, "--v2", s.v2, "--units", s.units, "--out", s.out, "--seed", "1"]));
  const ul = fresh("units-link");
  fs.symlinkSync(s.units, ul);
  bad(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", ul, "--out", s.out, "--seed", "1"]));
  assert.ok(!wrote(s.out));
});

test("CP-14 a secret in props.md or docs.md is refused, the value is never echoed, nothing written", () => {
  const secret = ["sk", "ABCDEFGHIJKLMNOPQRSTUVWX1234"].join("-");
  for (const file of ["props", "docs"]) {
    const s = setup(2, { v1: { UnitA: { [file]: `# x\n\nexample key ${secret}\n` }, UnitB: {} }, v2: same(["UnitA", "UnitB"]) });
    const r = bad(pack(s), `secret in ${file}`);
    assert.ok(!r.err.includes(secret) && !r.out.includes(secret), "secret not echoed");
    assert.ok(!wrote(s.out));
  }
  const s = setup(1, { v1: { UnitA: { docs: "api_key = abcdefgh12345678\n" } }, v2: same(["UnitA"]) });
  bad(pack(s));
});

const LEAKS = [
  ["v1", "Same as v1 but nicer."], ["V2", "Rewritten for V2."], ["a version tag", "Shipped in v1.2.0."], ["a semver tag", "released 2.0.1-rc.1"],
  ["sonnet", "Written by Sonnet."], ["opus", "reviewed by Opus 5"], ["before", "Looks better than before."], ["after", "The look after the fix."],
  ["old", "The old padding."], ["new", "The new padding."], ["a full sha", "fixed in 8b242d8591c087699c71a4c9e7933ce436ae73de"], ["a short sha", "see commit 8b242d8"],
  ["a case variant", "The OLD one"], ["a fullwidth variant", "The ｎｅｗ one"],
];
for (const [label, text] of LEAKS) {
  test(`CP-15 leak word refused in props.md: ${label}`, () => {
    const s = setup(1, { v1: { UnitA: { props: `# props\n\n${text}\n` } }, v2: same(["UnitA"]) });
    const r = bad(pack(s), label);
    assert.match(r.err, /UnitA|props/i, "names where");
    assert.ok(!wrote(s.out));
  });
}

test("CP-16 leak words are refused in docs.md of either arm, too", () => {
  const a = setup(1, { v1: same(["UnitA"]), v2: { UnitA: { docs: "# x\n\nThis is the new look.\n" } } });
  bad(pack(a));
  const b = setup(1, { v1: { UnitA: { docs: "# x\n\nrefactor of the old one\n" } }, v2: same(["UnitA"]) });
  bad(pack(b));
});

test("CP-17 a leak word in a shot file name is refused", () => {
  const s = setup(1, { v1: { UnitA: { shots: ["phone-light", "phone-dark", "laptop-v2"] } }, v2: { UnitA: { shots: ["phone-light", "phone-dark", "laptop-v2"] } } });
  bad(pack(s));
  assert.ok(!wrote(s.out));
});

test("CP-18 whole words only: renew, newsletter, afterglow, holder and boldest are not leaks", () => {
  const s = setup(1, { v1: { UnitA: { docs: "# x\n\nRenew the newsletter. Afterglow on the holder, boldest weight. Newline kept.\n" } }, v2: same(["UnitA"]) });
  ok(pack(s));
});

test("CP-19 a refusal is atomic: a bad second unit leaves no partial packets or key", () => {
  const s = setup(3, { v1: { UnitA: {}, UnitB: {}, UnitC: { docs: "the old way\n" } }, v2: same(names(3)) });
  bad(pack(s));
  assert.ok(!fs.existsSync(path.join(s.out, "key.json")));
  assert.ok(!fs.existsSync(path.join(s.out, "packets")));
});

test("CP-20 --both-orders writes each unit twice with X and Y swapped and the same content", () => {
  const s = setup(3);
  ok(pack(s, ["--both-orders"]));
  const key = readKey(s.out);
  const ids = Object.keys(key.pairs);
  assert.equal(ids.length, 6);
  const byProps = {};
  for (const id of ids) {
    const x = fs.readFileSync(path.join(s.out, "packets", id, "X", "props.md"), "utf8");
    const y = fs.readFileSync(path.join(s.out, "packets", id, "Y", "props.md"), "utf8");
    const unit = x.match(/# (Unit\w)/)[1];
    (byProps[unit] ??= []).push({ id, k: key.pairs[id], x, y });
  }
  for (const [unit, two] of Object.entries(byProps)) {
    assert.equal(two.length, 2, `${unit} twice`);
    assert.equal(two[0].k.X, two[1].k.Y, `${unit}: X and Y swapped`);
    assert.equal(two[0].k.Y, two[1].k.X);
  }
});

test("CP-21 without --both-orders each unit is packed once", () => {
  const s = setup(4);
  ok(pack(s));
  assert.equal(Object.keys(readKey(s.out).pairs).length, 4);
});

test("CP-22 existing key.json or packets in OUT is never overwritten silently", () => {
  const s = setup(2);
  ok(pack(s));
  const before = fs.readFileSync(path.join(s.out, "key.json"), "utf8");
  bad(pack(s), "second run into the same OUT");
  assert.equal(fs.readFileSync(path.join(s.out, "key.json"), "utf8"), before);
});

test("CP-23 usage errors: missing flag, unknown flag, flag without value, bad or negative seed, missing dirs", () => {
  const s = setup(2);
  bad(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", s.units, "--out", s.out]));
  bad(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", s.units, "--out", s.out, "--seed", "1", "--model", "x"]));
  bad(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", s.units, "--out", s.out, "--seed"]));
  bad(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", s.units, "--out", s.out, "--seed", "abc"]));
  bad(run(["pack", "--v1", path.join(tmp, "nope"), "--v2", s.v2, "--units", s.units, "--out", s.out, "--seed", "1"]));
  bad(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", path.join(tmp, "nope.txt"), "--out", s.out, "--seed", "1"]));
  assert.ok(!wrote(s.out));
});

test("CP-24 unit ids that climb out of the arm dir are refused", () => {
  const s = setup(1);
  const units = write("evil-units.txt", "component:../UnitA | dev | x\n");
  bad(run(["pack", "--v1", s.v1, "--v2", s.v2, "--units", units, "--out", s.out, "--seed", "1"]));
  assert.ok(!wrote(s.out));
});

test("CP-25 the tool never calls a model, the network or another process", () => {
  const src = fs.readFileSync(TOOL, "utf8");
  assert.ok(!/child_process|node:https?|node:net|node:dgram|node:dns|\bfetch\s*\(|XMLHttpRequest|WebSocket|@anthropic-ai/.test(src));
});

// ---------- tally ----------
function key(pairs) { return write("key.json", JSON.stringify({ version: 1, arms: ["v1", "v2"], pairs }, null, 2)); }
// grades: array of [arm-winner|"tie"] per pair, key pairs alternate X=v1 / X=v2
function tallyCase(results) {
  const pairs = {};
  const lines = [];
  results.forEach((res, i) => {
    const id = `p-${String(i + 1).padStart(2, "0")}`;
    const v2First = i % 2 === 1;
    pairs[id] = v2First ? { X: "v2", Y: "v1" } : { X: "v1", Y: "v2" };
    const g = res === "tie" ? "tie" : pairs[id].X === res ? "X" : "Y";
    lines.push(`${id} | ${g}`);
  });
  return run(["tally", "--grades", write("grades.txt", lines.join("\n") + "\n"), "--key", key(pairs)]);
}
const field = (out, name) => { const m = out.match(new RegExp(`^${name}:\\s*(.+)$`, "mi")); assert.ok(m, `output has "${name}:" ${out}`); return m[1].trim(); };
const rep = (arm, k) => Array(k).fill(arm);

test("CP-26 tally Better: v2 wins 8 of 8 decisive", () => {
  const r = ok(tallyCase(rep("v2", 8)));
  assert.equal(field(r.out, "verdict"), "Better");
  assert.equal(field(r.out, "v2"), "8");
  assert.equal(field(r.out, "v1"), "0");
  assert.equal(field(r.out, "N"), "8");
  assert.ok(Math.abs(Number(field(r.out, "p")) - 2 / 256) < 0.0005, "exact two-sided binomial p = 0.0078");
});

test("CP-27 tally Worse: v1 wins 9, v2 wins 1 (p 0.0215)", () => {
  const r = ok(tallyCase([...rep("v1", 9), "v2"]));
  assert.equal(field(r.out, "verdict"), "Worse");
  assert.ok(Math.abs(Number(field(r.out, "p")) - 0.02148) < 0.0005);
});

test("CP-28 tally No difference: equal wins at N>=6", () => {
  const r = ok(tallyCase([...rep("v1", 4), ...rep("v2", 4)]));
  assert.equal(field(r.out, "verdict"), "No difference");
  assert.equal(Number(field(r.out, "p")), 1);
});

test("CP-29 tally Not proven when N<6, even at 5 to 0", () => {
  const r = ok(tallyCase(rep("v2", 5)));
  assert.equal(field(r.out, "verdict"), "Not proven");
  assert.equal(field(r.out, "N"), "5");
});

test("CP-30 tally Not proven when p>=0.05 at N>=6: 5 to 1 (p 0.219) and 8 to 2 (p 0.109)", () => {
  assert.equal(field(ok(tallyCase([...rep("v2", 5), "v1"])).out, "verdict"), "Not proven");
  assert.equal(field(ok(tallyCase([...rep("v2", 8), ...rep("v1", 2)])).out, "verdict"), "Not proven");
});

test("CP-31 the smallest proven result: 6 to 0 is Better (p 0.031), 6 to 0 for v1 is Worse", () => {
  assert.equal(field(ok(tallyCase(rep("v2", 6))).out, "verdict"), "Better");
  assert.equal(field(ok(tallyCase(rep("v1", 6))).out, "verdict"), "Worse");
});

test("CP-32 ties are dropped from the sign test and counted apart: 6 v2 wins plus 5 ties is still Better with N 6", () => {
  const r = ok(tallyCase([...rep("v2", 6), ...rep("tie", 5)]));
  assert.equal(field(r.out, "ties"), "5");
  assert.equal(field(r.out, "N"), "6");
  assert.equal(field(r.out, "verdict"), "Better");
});

test("CP-33 all ties is Not proven with N 0", () => {
  const r = ok(tallyCase(rep("tie", 7)));
  assert.equal(field(r.out, "N"), "0");
  assert.equal(field(r.out, "verdict"), "Not proven");
});

test("CP-34 tally names the grader line count (ties included)", () => {
  const r = ok(tallyCase([...rep("v2", 6), ...rep("tie", 3)]));
  assert.equal(field(r.out, "grader lines"), "9");
});

test("CP-35 tally maps X and Y through the key, not by label: swapping the key swaps the verdict", () => {
  const k1 = key({ "p-01": { X: "v1", Y: "v2" }, "p-02": { X: "v1", Y: "v2" }, "p-03": { X: "v1", Y: "v2" }, "p-04": { X: "v1", Y: "v2" }, "p-05": { X: "v1", Y: "v2" }, "p-06": { X: "v1", Y: "v2" } });
  const k2 = key({ "p-01": { X: "v2", Y: "v1" }, "p-02": { X: "v2", Y: "v1" }, "p-03": { X: "v2", Y: "v1" }, "p-04": { X: "v2", Y: "v1" }, "p-05": { X: "v2", Y: "v1" }, "p-06": { X: "v2", Y: "v1" } });
  const g = write("grades.txt", ["p-01", "p-02", "p-03", "p-04", "p-05", "p-06"].map((p) => `${p} | X`).join("\n") + "\n");
  assert.equal(field(ok(run(["tally", "--grades", g, "--key", k1])).out, "verdict"), "Worse");
  assert.equal(field(ok(run(["tally", "--grades", g, "--key", k2])).out, "verdict"), "Better");
});

test("CP-36 grades are case and space tolerant (`p-01|x`, `p-02 |  TIE`), blank lines skipped", () => {
  const k = key(Object.fromEntries(["p-01", "p-02", "p-03", "p-04", "p-05", "p-06", "p-07"].map((p) => [p, { X: "v2", Y: "v1" }])));
  const g = write("grades.txt", "p-01|x\n\np-02 |  TIE\np-03 | X\np-04 | x\np-05 | X\np-06 | x\np-07 | X\n");
  const r = ok(run(["tally", "--grades", g, "--key", k]));
  assert.equal(field(r.out, "ties"), "1");
  assert.equal(field(r.out, "v2"), "6");
});

test("CP-37 tally refuses bad input: unknown pair, graded twice, bad grade, no bar, ungraded pair in the key", () => {
  const k = key({ "p-01": { X: "v1", Y: "v2" }, "p-02": { X: "v2", Y: "v1" } });
  const t = (text) => run(["tally", "--grades", write("g.txt", text), "--key", k]);
  bad(t("p-01 | X\np-02 | Y\np-99 | X\n"), "unknown pair");
  bad(t("p-01 | X\np-01 | Y\np-02 | X\n"), "duplicate");
  bad(t("p-01 | X\np-02 | maybe\n"), "bad grade");
  bad(t("p-01 X\np-02 | X\n"), "no bar");
  bad(t("p-01 | X\n"), "ungraded pair");
  bad(t("p-01 | X\np-02 | no\n"), "`no` is not a grade here");
});

test("CP-38 tally refuses a malformed key and a missing or symlinked file", () => {
  const g = write("g.txt", "p-01 | X\n");
  bad(run(["tally", "--grades", g, "--key", write("k.json", "not json")]));
  bad(run(["tally", "--grades", g, "--key", write("k.json", JSON.stringify({ pairs: { "p-01": { X: "v1", Y: "v1" } } }))]));
  bad(run(["tally", "--grades", g]));
  bad(run(["tally", "--grades", path.join(tmp, "nope.txt"), "--key", key({ "p-01": { X: "v1", Y: "v2" } })]));
  const ln = fresh("g-link");
  fs.symlinkSync(g, ln);
  bad(run(["tally", "--grades", ln, "--key", key({ "p-01": { X: "v1", Y: "v2" } })]));
});

test("CP-39 pack then tally round trip, both orders: 12 grader lines, and a grader who always says X is a tie in effect", () => {
  const s = setup(6);
  ok(pack(s, ["--both-orders"]));
  const k = readKey(s.out);
  const g = write("g.txt", Object.keys(k.pairs).map((p) => `${p} | X`).join("\n") + "\n");
  const r = ok(run(["tally", "--grades", g, "--key", path.join(s.out, "key.json")]));
  assert.equal(field(r.out, "grader lines"), "12");
  assert.equal(field(r.out, "v1"), "6");
  assert.equal(field(r.out, "v2"), "6", "position bias cancels across both orders");
  assert.equal(field(r.out, "verdict"), "No difference");
});

test("CP-40 tally writes nothing and prints no stack", () => {
  const before = fs.readdirSync(tmp).length;
  const r = ok(tallyCase(rep("v2", 6)));
  assert.ok(!/^\s+at /m.test(r.err));
  assert.equal(fs.readdirSync(tmp).length, before + 2 + 0, "only the grades and key fixtures the test itself made");
});
