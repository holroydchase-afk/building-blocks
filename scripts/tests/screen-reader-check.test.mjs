// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SRC-1..SRC-7: docs/product/SCREEN-READER-CHECK.md, the manual VoiceOver, TalkBack and browser screen reader script for
// every accessibility fix marked Fixed in docs/product/A11Y-CODE-FOLLOWUPS.md (queue issue abundance-town#382).
// Written first (red), 2026-12-19. Contract:
//   - A "Fixed line" is a bullet in A11Y-CODE-FOLLOWUPS.md starting "- Fixed (" or "- <Word> fixed (" (e.g. "Pan fixed").
//     Its component part is the text between the first and second ":" once every (...) group is set aside; each
//     comma-separated piece of it names one component by its first capitalised word. Platforms in a (...) group inside
//     the component part (iPhone, iOS, Android, web) say which screen readers the fix is for.
//   - The check page has a markdown table whose header row has the cells Component, Device, Expect to hear, Pass/Fail
//     and Notes. A row belongs to a component when its Component cell starts with that component's name.
//   - Device cells name VoiceOver for iPhone or iOS, TalkBack for Android, and Browser for web.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FOLLOWUPS = path.join(ROOT, "docs", "product", "A11Y-CODE-FOLLOWUPS.md");
const CHECK = path.join(ROOT, "docs", "product", "SCREEN-READER-CHECK.md");
const RUN_LOG = path.join(ROOT, "docs", "runs", "2026-12-15-qa-tdd-a11y-announce.md");

const DEVICE_FOR = { iphone: /VoiceOver/, ios: /VoiceOver/, android: /TalkBack/, web: /Browser/ };

// Replace every balanced (...) group with ⟦n⟧ and keep its contents, so colons inside them don't split.
function setAsideParens(text) {
  const groups = [];
  let out = "";
  let depth = 0;
  let buf = "";
  for (const ch of text) {
    if (ch === "(") {
      if (depth === 0) buf = "";
      else buf += ch;
      depth += 1;
    } else if (ch === ")" && depth > 0) {
      depth -= 1;
      if (depth === 0) {
        out += `⟦${groups.length}⟧`;
        groups.push(buf);
      } else buf += ch;
    } else if (depth > 0) buf += ch;
    else out += ch;
  }
  return { out, groups };
}

export function fixedComponents(md) {
  const found = new Map(); // name -> Set of platforms ("" when the line names none)
  for (const line of md.split("\n")) {
    if (!/^- (?:Fixed|\w+ fixed) \(/.test(line)) continue;
    const { out, groups } = setAsideParens(line);
    const part = out.split(":")[1];
    if (part === undefined) continue;
    const platforms = [];
    for (const m of part.matchAll(/⟦(\d+)⟧/g)) {
      for (const word of groups[Number(m[1])].split(/[,\s]+/)) {
        const key = word.toLowerCase();
        if (key in DEVICE_FOR) platforms.push(key);
      }
    }
    for (const piece of part.replace(/⟦\d+⟧/g, "").split(",")) {
      const name = piece.match(/\b[A-Z][A-Za-z0-9]+\b/)?.[0];
      if (!name) continue;
      const set = found.get(name) ?? new Set();
      if (platforms.length === 0) set.add("");
      for (const p of platforms) set.add(p);
      found.set(name, set);
    }
  }
  return found;
}

const cells = (row) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function checkRows(md) {
  const lines = md.split("\n");
  const rows = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].trim().startsWith("|")) continue;
    const head = cells(lines[i]);
    const need = ["Component", "Device", "Expect to hear", "Pass/Fail", "Notes"];
    if (!need.every((h) => head.includes(h))) continue;
    const at = Object.fromEntries(need.map((h) => [h, head.indexOf(h)]));
    let j = i + 2; // skip the |---| line
    for (; j < lines.length && lines[j].trim().startsWith("|"); j += 1) {
      const c = cells(lines[j]);
      rows.push({ component: c[at.Component] ?? "", device: c[at.Device] ?? "", hear: c[at["Expect to hear"]] ?? "", passFail: c[at["Pass/Fail"]], notes: c[at.Notes], width: c.length, headWidth: head.length });
    }
    i = j;
  }
  return rows;
}

const read = (f) => fs.readFileSync(f, "utf8");
const exists = fs.existsSync(CHECK);
const checkMd = () => (exists ? read(CHECK) : "");
const rowsFor = (rows, name) => rows.filter((r) => r.component === name || r.component.startsWith(`${name} `) || r.component.startsWith(`${name},`));

function exportedComponents() {
  const names = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== "__tests__" && e.name !== "stories") walk(p);
      } else if (/\.tsx?$/.test(e.name)) {
        for (const m of read(p).matchAll(/export (?:function|const) ([A-Z][A-Za-z0-9]+)\b/g)) names.add(m[1]);
      }
    }
  };
  walk(path.join(ROOT, "src"));
  return names;
}

describe("screen reader check page (SRC)", () => {
  const fixed = fixedComponents(read(FOLLOWUPS));

  test("SRC-0 the Fixed-line reader finds the known fixes and only real components", () => {
    for (const known of ["Loading", "Spinner", "UploadStatus", "VideoPlayer", "Switch", "StatusAction", "ImageViewer", "Tabs"]) {
      assert.ok(fixed.has(known), `${known} should be read from a Fixed line`);
    }
    assert.ok(!fixed.has("Modal"), "Modal's line says Not a bug, not Fixed");
    assert.deepEqual([...fixed.get("Loading")].sort(), ["iphone", "web"]);
    const real = exportedComponents();
    const fake = [...fixed.keys()].filter((n) => !real.has(n));
    assert.deepEqual(fake, [], `names read from Fixed lines that are not exported from src/: ${fake.join(", ")}`);
  });

  test("SRC-0 post: lines of other shapes (a script path, a note, a parenthesis with a colon) read as expected", () => {
    const md = [
      "- Fixed (duet/x, web scroll padding; the content already ended with the bar's room): Screen with a floating tab bar: no scroll padding.",
      "- Fixed (duet/y): scripts/a11y-standards.mjs: Apple's Gauges page is missing from HIG_PAGES; RangeBar would cite it.",
      "- Pan fixed (duet/z: Pan buttons while zoomed); fade not a bug (MOTION-1): ImageViewer: panning is drag only.",
      "- A11Y-SR-1 Accordion (iPhone, Android): not fixed yet.",
      "- Spinner (Android): relies on the live region alone.",
    ].join("\n");
    const got = fixedComponents(md);
    assert.deepEqual([...got.keys()], ["Screen", "ImageViewer"]);
    assert.deepEqual([...got.get("Screen")], [""]);
  });

  test("SRC-1 docs/product/SCREEN-READER-CHECK.md exists", () => {
    assert.ok(exists, "docs/product/SCREEN-READER-CHECK.md is missing");
  });

  test("SRC-2 every component named on a Fixed line has a row", () => {
    const rows = checkRows(checkMd());
    const missing = [...fixed.keys()].filter((n) => rowsFor(rows, n).length === 0);
    assert.deepEqual(missing, [], `no check row for: ${missing.join(", ")}`);
  });

  test("SRC-3 each platform a Fixed line names has a row on that screen reader", () => {
    const rows = checkRows(checkMd());
    const gaps = [];
    for (const [name, platforms] of fixed) {
      for (const p of platforms) {
        if (p === "") continue;
        if (!rowsFor(rows, name).some((r) => DEVICE_FOR[p].test(r.device))) gaps.push(`${name} on ${p}`);
      }
    }
    assert.deepEqual(gaps, [], `missing device rows: ${gaps.join(", ")}`);
  });

  test("SRC-4 every row has a device, expected words, and empty Pass/Fail and Notes cells to fill in", () => {
    const rows = checkRows(checkMd());
    assert.ok(rows.length > 0, "no check table found");
    for (const r of rows) {
      assert.equal(r.width, r.headWidth, `row ${r.component} has ${r.width} cells, header has ${r.headWidth}`);
      assert.match(r.device, /VoiceOver|TalkBack|Browser/, `row ${r.component}: device must name VoiceOver, TalkBack or Browser`);
      assert.ok(r.hear.length > 0, `row ${r.component}: Expect to hear is empty`);
      assert.equal(r.passFail, "", `row ${r.component}: Pass/Fail is for the tester, leave it empty in the script`);
      assert.equal(r.notes, "", `row ${r.component}: Notes is for the tester, leave it empty in the script`);
    }
    for (const sr of [/VoiceOver/, /TalkBack/, /Browser/]) {
      assert.ok(rows.some((r) => sr.test(r.device)), `no row uses ${sr.source}`);
    }
  });

  test("SRC-5 every QA-R finding on a component in the announcement run log is cited", () => {
    const md = checkMd();
    const ids = [...read(RUN_LOG).matchAll(/^(QA-R\d+) \| P\d \| src\/native\/components\//gm)].map((m) => m[1]);
    assert.ok(ids.length >= 4, "expected the run log's component findings (QA-R1..R4)");
    const uncited = ids.filter((id) => !new RegExp(`\\b${id}\\b`).test(md));
    assert.deepEqual(uncited, [], `not cited on the check page: ${uncited.join(", ")}`);
  });

  test("SRC-6 the follow-ups doc links the check page", () => {
    assert.match(read(FOLLOWUPS), /\]\(SCREEN-READER-CHECK\.md\)/);
  });

  test("SRC-7 the page has a results template", () => {
    const md = checkMd();
    assert.match(md, /^## Results template/m);
    for (const field of ["Date", "Tester", "Device and OS", "Screen reader and version", "Build"]) {
      assert.ok(md.includes(field), `results template is missing ${field}`);
    }
  });
});
