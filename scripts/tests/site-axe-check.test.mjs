// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-AXE-1..A11Y-AXE-23: automated accessibility checks in a real browser (headless Chromium via Playwright, with
// axe-core) over the docs site pages of the components the merged accessibility PRs 177-185 fixed, in light, dark and
// high contrast.
//   node scripts/site-axe-check.mjs <built site folder> [--slugs a,b,c] [--all]
// Contract these tests pin (the engineer builds to it):
//   - exports TARGET_SLUGS (sorted, unique, literal), MODES ([{ name, query, media }]: light ?mode=light, dark
//     ?mode=dark, contrast ?mode=light with page.emulateMedia({ forcedColors: "active", contrast: "more" })),
//     AXE_TAGS (wcag2a wcag2aa wcag21a wcag21aa wcag22aa), AXE_SOURCE (axe-core/axe.min.js on disk), SCOPE_ATTR,
//     parseArgs(argv) -> { site, slugs: string[] | null, all: boolean } (throws on a usage error),
//     formatLine, formatViolation, formatMissing, formatPageError, summarize(lines) -> { pages, checks, fails, text },
//     scanInPage({ attr, tags }) (runs inside the page: tags the preview box [data-preview] and every direct child of
//     <body> other than #root, script, style and noscript, then runs window.axe on those nodes only).
//   - one line per page x mode x state: `ok <slug> <mode> <state>`, or one
//     `FAIL <slug> <mode> <state> <rule-id> (<n> nodes): <first target>` per violated rule (1 node: "(1 node)");
//     a slug with no built page: `FAIL <slug> - - missing page ...`; a scan that cannot run: rule-id `page-error`.
//     States: "default", then "open" only when the preview holds a visible aria-expanded="false" control (clicked first).
//     Summary `<pages> pages, <checks> checks, <fails> failing`. Exit 1 on any FAIL or 0 pages, 2 on a usage error
//     or a missing folder. One bad page never stops the rest.
// Browser cases need Playwright with its Chromium and skip, labeled, where either is missing (CI's npm test job, this
// sandbox); the a11y-browser CI job runs them. The scanInPage cases need jsdom and skip, labeled, where it is missing.
// Written first (red, the script does not exist) by qa-tdd, 2026-12-16. Never edited to get green.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fakeStaticSite, hasPlaywright, tmpDir } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "site-axe-check.mjs");
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8", timeout: 240000 });
const NO_PW = hasPlaywright() ? false : "Playwright or its Chromium not installed here (CI npm test job); the a11y-browser job runs it";
const mod = () => import(pathToFileURL(SCRIPT).href);
const req = createRequire(import.meta.url);
const loadJsdom = () => { try { return req("jsdom"); } catch { return null; } };
const NO_JSDOM = loadJsdom() ? false : "jsdom not installed here; the browser cases cover the same scope";
const lines = (out) => out.split("\n").filter((l) => /^(ok|FAIL) /.test(l));

// The slugs the merges of PRs 177-185 touched (see the derivation comment in the script). Literal on purpose.
const EXPECTED_SLUGS = [
  "accordion", "avatar", "avatartile", "bottomsheet", "button", "chip", "choice", "datepicker", "fab", "feedcard",
  "iconbutton", "imagetile", "imageviewer", "inputgroup", "listrow", "loading", "menu", "menurow", "otpinput",
  "passwordfield", "popover", "rating", "screen", "select", "sensitivefield", "spinner", "statusaction", "stepper",
  "stepscale", "stickysectionlist", "swipeablerow", "switch", "tabs", "uploadstatus", "videoplayer",
];

// ---------- fixture: the real site's shape (body > #root holding header.top, nav.side, main .col; portals beside #root) ----------
const IMG = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
/**
 * A built site like site-dist: fakeStaticSite lays out components/<slug>/index.html, then each page is rewritten to the
 * docs app's markup. page = { preview, header?, portal?, script?, noPreview? }.
 */
function appSite(tag, pages) {
  const dir = fakeStaticSite(tmpDir(tag), Object.fromEntries(Object.keys(pages).map((n) => [n, ""])));
  for (const [name, p] of Object.entries(pages)) {
    const slug = name.toLowerCase();
    const preview = p.noPreview ? "" : `<div class="preview" data-preview="${slug}"><div class="stage">${p.preview ?? ""}</div></div>`;
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name}</title>
<style>body{margin:0;background:#fff;color:#111;font:16px sans-serif} html.dark body{background:#111;color:#eee}</style>
<script>document.documentElement.classList.toggle("dark", new URLSearchParams(location.search).get("mode") === "dark")</script>
</head><body><div id="root"><nav class="side" aria-label="Site"><a href="#">Home</a></nav>
<header class="top"><a class="top-brand" href="#">Building Blocks</a>${p.header ?? ""}</header>
<main class="main"><article class="col"><h1>${name}</h1>${preview}<h2>Usage</h2><pre><code>&lt;${name} /&gt;</code></pre></article></main></div>
${p.portal ?? ""}${p.script ? `<script>${p.script}</script>` : ""}</body></html>`;
    fs.writeFileSync(path.join(dir, "components", slug, "index.html"), html);
  }
  return dir;
}
const withSite = (tag, pages, fn) => {
  const dir = appSite(tag, pages);
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
const CLEAN = `<p>Hello there</p><button type="button">Save</button>`;

// ---------- the script and its pure exports (run here) ----------
test("A11Y-AXE-1 the script exists (red until scripts/site-axe-check.mjs is written)", () => {
  assert.ok(fs.existsSync(SCRIPT), "scripts/site-axe-check.mjs is missing");
});

test("A11Y-AXE-2 AXE_TAGS are exactly the WCAG 2.0, 2.1 and 2.2 A and AA tags", async () => {
  const { AXE_TAGS } = await mod();
  assert.deepEqual([...AXE_TAGS], ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
});

test("A11Y-AXE-3 MODES: light (?mode=light), dark (?mode=dark), contrast (?mode=light plus forced colors and more contrast)", async () => {
  const { MODES } = await mod();
  assert.deepEqual(MODES.map((m) => m.name), ["light", "dark", "contrast"]);
  assert.deepEqual(MODES.map((m) => m.query), ["light", "dark", "light"]);
  const byName = Object.fromEntries(MODES.map((m) => [m.name, m]));
  assert.ok(!byName.light.media, "light has no media emulation");
  assert.ok(!byName.dark.media, "dark has no media emulation");
  assert.deepEqual(byName.contrast.media, { forcedColors: "active", contrast: "more" });
});

test("A11Y-AXE-4 TARGET_SLUGS is the literal list derived from PRs 177-185, sorted and unique", async () => {
  const { TARGET_SLUGS } = await mod();
  assert.deepEqual([...TARGET_SLUGS], EXPECTED_SLUGS);
  assert.deepEqual([...TARGET_SLUGS], [...new Set(TARGET_SLUGS)].sort(), "sorted, no repeats");
});

test("A11Y-AXE-5 every target slug is a docs site page backed by components/<Name>.tsx or a kit.tsx export", async () => {
  const { TARGET_SLUGS } = await mod();
  const { siteData } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
  const pages = (await siteData(ROOT)).pages;
  const kit = fs.readFileSync(path.join(ROOT, "src", "native", "kit.tsx"), "utf8");
  for (const slug of TARGET_SLUGS) {
    const page = pages.find((p) => p.slug === slug);
    assert.ok(page, `${slug} is not a docs site page`);
    const file = fs.existsSync(path.join(ROOT, "src", "native", "components", `${page.name}.tsx`));
    const exported = new RegExp(`^export function ${page.name}\\b`, "m").test(kit);
    assert.ok(file || exported, `${slug}: neither components/${page.name}.tsx nor a kit.tsx export`);
  }
});

test("A11Y-AXE-6 AXE_SOURCE resolves to axe-core's axe.min.js on disk", async () => {
  const { AXE_SOURCE } = await mod();
  assert.equal(path.basename(AXE_SOURCE), "axe.min.js");
  assert.ok(fs.statSync(AXE_SOURCE).isFile(), `${AXE_SOURCE} is not a file`);
});

test("A11Y-AXE-7 parseArgs: folder alone, --slugs (trimmed, lower-case, no repeats), --all; usage errors throw", async () => {
  const { parseArgs } = await mod();
  assert.deepEqual(parseArgs(["site-dist"]), { site: "site-dist", slugs: null, all: false });
  assert.deepEqual(parseArgs(["site-dist", "--slugs", " Button ,listrow,button"]), { site: "site-dist", slugs: ["button", "listrow"], all: false });
  assert.deepEqual(parseArgs(["--slugs", "menu", "site-dist"]), { site: "site-dist", slugs: ["menu"], all: false });
  assert.deepEqual(parseArgs(["site-dist", "--all"]), { site: "site-dist", slugs: null, all: true });
  for (const bad of [[], ["--all"], ["a", "b"], ["site-dist", "--nope"], ["site-dist", "--slugs"], ["site-dist", "--slugs", " , "], ["site-dist", "--slugs", "a", "--all"]]) {
    assert.throws(() => parseArgs(bad), undefined, `should throw: ${JSON.stringify(bad)}`);
  }
});

test("A11Y-AXE-8 line formats: ok, FAIL per rule with node count and first target, missing page, page-error", async () => {
  const { formatLine, formatViolation, formatMissing, formatPageError } = await mod();
  assert.equal(formatLine("button", "light", "default"), "ok button light default");
  assert.equal(formatViolation("button", "dark", "open", { id: "image-alt", nodes: [{ target: ["img.a"] }, { target: ["img.b"] }] }),
    "FAIL button dark open image-alt (2 nodes): img.a");
  assert.equal(formatViolation("menu", "contrast", "default", { id: "button-name", nodes: [{ target: ["#b"] }] }),
    "FAIL menu contrast default button-name (1 node): #b");
  assert.match(formatMissing("nosuch"), /^FAIL nosuch - - missing page\b/);
  assert.match(formatPageError("tabs", "light", "default", "boom\nsecond line"), /^FAIL tabs light default page-error: boom$/);
});

test("A11Y-AXE-9 summarize counts pages, checks (page x mode x state) and failing checks, not FAIL lines", async () => {
  const { summarize } = await mod();
  const s = summarize([
    "ok alpha light default", "ok alpha dark default",
    "FAIL alpha contrast default image-alt (1 node): img", "FAIL alpha contrast default button-name (1 node): button",
    "ok beta light default", "ok beta light open",
    "FAIL gone - - missing page (no components/gone/index.html)",
  ]);
  assert.equal(s.pages, 3);
  assert.equal(s.checks, 6);
  assert.equal(s.fails, 2);
  assert.equal(s.text, "3 pages, 6 checks, 2 failing");
});

// ---------- the command line without a browser (run here) ----------
test("A11Y-AXE-10 usage errors and a missing folder exit 2", () => {
  for (const args of [[], ["--all"], ["x", "--nope"], ["x", "--slugs", "a", "--all"]]) {
    const r = run(...args);
    assert.equal(r.status, 2, `${JSON.stringify(args)}: ${r.stdout}${r.stderr}`);
  }
  const r = run(path.join(tmpDir("axe-nofolder"), "absent"));
  assert.equal(r.status, 2, r.stdout + r.stderr);
});

test("A11Y-AXE-11 a built site with 0 pages exits 1 with '0 pages' (default list and --all)", () => {
  const dir = fakeStaticSite(tmpDir("axe-empty"), {});
  try {
    for (const args of [[dir], [dir, "--all"]]) {
      const r = run(...args);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout + r.stderr, /0 pages/);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("A11Y-AXE-12 a target slug with no built page is a FAIL 'missing page' line, never a silent skip (no browser needed)", () => {
  withSite("axe-missing", { Alpha: { preview: CLEAN } }, (dir) => {
    const one = run(dir, "--slugs", "nosuch");
    assert.equal(one.status, 1, one.stdout + one.stderr);
    const ones = lines(one.stdout);
    assert.equal(ones.length, 1, one.stdout);
    assert.match(ones[0], /^FAIL nosuch - - missing page/);
    assert.match(one.stdout, /^1 pages?, 1 checks?, 1 failing$/m);
    const all = run(dir);
    assert.equal(all.status, 1, all.stdout + all.stderr);
    const ls = lines(all.stdout);
    assert.equal(ls.length, EXPECTED_SLUGS.length, all.stdout);
    for (const slug of EXPECTED_SLUGS) assert.ok(ls.some((l) => l.startsWith(`FAIL ${slug} - - missing page`)), `${slug} missing line`);
    assert.match(all.stdout, new RegExp(`^${EXPECTED_SLUGS.length} pages, ${EXPECTED_SLUGS.length} checks, ${EXPECTED_SLUGS.length} failing$`, "m"));
  });
});

// ---------- scanInPage, the in-page scan, in jsdom (local only) ----------
test("A11Y-AXE-13 scanInPage scans the preview and body-level portals only: header, nav and #root page text are out of scope", { skip: NO_JSDOM }, async () => {
  const { scanInPage, SCOPE_ATTR, AXE_TAGS, AXE_SOURCE } = await mod();
  const { JSDOM } = loadJsdom();
  const dom = new JSDOM(`<!doctype html><html><body><div id="root"><header class="top"><img src="${IMG}" class="in-header"></header>
<main><article class="col"><img src="${IMG}" class="in-text"><div data-preview="x"><img src="${IMG}" class="in-preview"></div></article></main></div>
<div class="portal"><img src="${IMG}" class="in-portal"></div><noscript><img src="${IMG}" class="in-noscript"></noscript><script></script></body></html>`,
  { runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.eval(fs.readFileSync(AXE_SOURCE, "utf8"));
  // The same path page.evaluate takes: the function's source, run inside the page.
  const result = await dom.window.eval(`(${scanInPage.toString()})`)({ attr: SCOPE_ATTR, tags: [...AXE_TAGS] });
  const v = result.violations.find((x) => x.id === "image-alt");
  assert.ok(v, JSON.stringify(result));
  const targets = v.nodes.map((n) => JSON.stringify(n.target)).join(" ");
  assert.match(targets, /in-preview/);
  assert.match(targets, /in-portal/);
  assert.doesNotMatch(targets, /in-header|in-text|in-noscript/);
});

// ---------- browser cases (skip here; the a11y-browser CI job runs them) ----------
test("A11Y-AXE-14 a clean page is ok in light, dark and contrast, default state only", { skip: NO_PW, timeout: 240000 }, () => {
  withSite("axe-clean", { Clean: { preview: CLEAN } }, (dir) => {
    const r = run(dir, "--all");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(lines(r.stdout), ["ok clean light default", "ok clean dark default", "ok clean contrast default"]);
    assert.match(r.stdout, /^1 pages?, 3 checks, 0 failing$/m);
  });
});

test("A11Y-AXE-15 a preview holding <img src> with no alt FAILs image-alt in every mode", { skip: NO_PW, timeout: 240000 }, () => {
  withSite("axe-img", { Pic: { preview: `<img src="${IMG}" width="20" height="20">` } }, (dir) => {
    const r = run(dir, "--all");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    for (const mode of ["light", "dark", "contrast"]) assert.match(r.stdout, new RegExp(`^FAIL pic ${mode} default image-alt \\(1 node\\): img`, "m"));
  });
});

test("A11Y-AXE-16 a violation in header.top outside the preview is ignored", { skip: NO_PW, timeout: 240000 }, () => {
  withSite("axe-header", { Head: { preview: CLEAN, header: `<img src="${IMG}" width="20" height="20">` } }, (dir) => {
    const r = run(dir, "--all");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(lines(r.stdout).filter((l) => l.startsWith("ok head ")).length, 3, r.stdout);
  });
});

test("A11Y-AXE-17 a violation in a body-level portal outside #root is caught", { skip: NO_PW, timeout: 240000 }, () => {
  withSite("axe-portal", { Port: { preview: CLEAN, portal: `<div class="portal"><img src="${IMG}" width="20" height="20"></div>` } }, (dir) => {
    const r = run(dir, "--all");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    for (const mode of ["light", "dark", "contrast"]) assert.match(r.stdout, new RegExp(`^FAIL port ${mode} default image-alt `, "m"));
  });
});

test("A11Y-AXE-18 a closed control whose click opens a body-level portal with a violation: ok on default, FAIL on open", { skip: NO_PW, timeout: 240000 }, () => {
  const script = `document.getElementById("opener").addEventListener("click", function () {
  this.setAttribute("aria-expanded", "true");
  var d = document.createElement("div"); d.className = "menu-portal"; d.innerHTML = '<img src="${IMG}" width="20" height="20">';
  document.body.appendChild(d);
});`;
  withSite("axe-open", { Opens: { preview: `<button type="button" id="opener" aria-expanded="false">Open menu</button>`, script } }, (dir) => {
    const r = run(dir, "--all");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    for (const mode of ["light", "dark", "contrast"]) {
      assert.match(r.stdout, new RegExp(`^ok opens ${mode} default$`, "m"));
      assert.match(r.stdout, new RegExp(`^FAIL opens ${mode} open image-alt `, "m"));
    }
  });
});

test("A11Y-AXE-19 a preview that only breaks under forced colors FAILs only in contrast mode", { skip: NO_PW, timeout: 240000 }, () => {
  const svg = `<svg width="16" height="16" aria-hidden="true"><rect width="16" height="16"/></svg>`;
  const script = `if (matchMedia("(forced-colors: active)").matches) document.getElementById("icon").removeAttribute("aria-label");`;
  withSite("axe-forced", { Forced: { preview: `<button type="button" id="icon" aria-label="Save">${svg}</button>`, script } }, (dir) => {
    const r = run(dir, "--all");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^ok forced light default$/m);
    assert.match(r.stdout, /^ok forced dark default$/m);
    assert.match(r.stdout, /^FAIL forced contrast default button-name /m);
  });
});

test("A11Y-AXE-20 with pages to scan, a requested slug missing from the site still FAILs 'missing page' and the rest are scanned", { skip: NO_PW, timeout: 240000 }, () => {
  withSite("axe-missing-pw", { Alpha: { preview: CLEAN } }, (dir) => {
    const r = run(dir, "--slugs", "alpha,nosuch");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^FAIL nosuch - - missing page/m);
    assert.equal(lines(r.stdout).filter((l) => l.startsWith("ok alpha ")).length, 3, r.stdout);
  });
});

// ---------- CI, npm script, dependency and docs (run here) ----------
const ci = () => fs.readFileSync(path.join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
const jobBlock = (text, name) => {
  const start = text.indexOf(`\n  ${name}:\n`);
  if (start < 0) return null;
  const rest = text.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[A-Za-z0-9_-]+:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
};

test("A11Y-AXE-21 CI job a11y-browser: pinned actions like checks, read-only, builds the site, installs Chromium, runs the tests and the sweep 3x in one step", () => {
  const text = ci();
  const checks = jobBlock(text, "checks");
  const job = jobBlock(text, "a11y-browser");
  assert.ok(checks, "checks job not found");
  assert.ok(job, "a11y-browser job not found in .github/workflows/ci.yml");
  assert.match(job, /runs-on: ubuntu-latest/);
  assert.match(job, /permissions:\s*(\{\s*contents:\s*read\s*\}|\n\s+contents:\s*read)/);
  for (const action of ["actions/checkout", "actions/setup-node"]) {
    const pinned = checks.match(new RegExp(`uses: ${action}@[0-9a-f]{40}`));
    assert.ok(pinned, `checks job pins ${action}`);
    assert.ok(job.includes(pinned[0]), `a11y-browser uses the same pinned ${action}`);
  }
  assert.match(job, /node-version-file: \.nvmrc/);
  for (const cmd of ["npm ci", "npm run build-site", "npm i --no-save playwright@1.63.0", "npx playwright install --with-deps chromium",
    "node --test scripts/tests/site-axe-check.test.mjs"]) assert.ok(job.includes(cmd), `a11y-browser runs: ${cmd}`);
  const steps = job.split(/\n {6}- /);
  const sweep = steps.find((s) => s.includes("node scripts/site-axe-check.mjs site-dist"));
  assert.ok(sweep, "a step runs the sweep");
  assert.equal(sweep.split("node scripts/site-axe-check.mjs site-dist").length - 1, 3, `the sweep runs 3 times in one step:\n${sweep}`);
});

test("A11Y-AXE-22 npm script check-site-a11y, and axe-core is an explicit devDependency at the locked version", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8"));
  assert.equal(pkg.scripts["check-site-a11y"], "node scripts/site-axe-check.mjs site-dist");
  const locked = lock.packages["node_modules/axe-core"]?.version;
  assert.ok(locked, "axe-core is in package-lock.json");
  const spec = pkg.devDependencies?.["axe-core"];
  assert.ok(spec, "axe-core is a devDependency");
  assert.equal(spec.replace(/^[~^]/, ""), locked, `devDependency ${spec} matches the lock ${locked}`);
  assert.equal(lock.packages[""].devDependencies?.["axe-core"], spec, "the lockfile's root lists the same devDependency");
});

test("A11Y-AXE-23 README documents 'Accessibility checks in a browser': what, how to run locally with Chromium, and that CI runs it", () => {
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const at = readme.indexOf("Accessibility checks in a browser");
  assert.ok(at >= 0, "README has no 'Accessibility checks in a browser' section");
  const section = readme.slice(at, at + 2000);
  assert.match(section, /check-site-a11y|site-axe-check/);
  assert.match(section, /playwright install/i);
  assert.match(section, /axe/i);
  assert.match(section, /\bCI\b/);
  assert.match(section, /dark/i);
  assert.match(section, /contrast/i);
});

// BUG-1 (found post-build, qa-tdd 2026-12-16): an empty preview was reported ok.
test("A11Y-AXE-24 BUG-1 a page whose preview rendered nothing FAILs page-error 'empty preview' in every mode", { skip: NO_PW, timeout: 240000 }, () => {
  withSite("axe-hollow", { Hollow: { preview: `<div><div style="width:10px;height:10px"></div></div>` } }, (dir) => {
    const r = run(dir, "--all");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    for (const mode of ["light", "dark", "contrast"]) assert.match(r.stdout, new RegExp(`^FAIL hollow ${mode} default page-error: empty preview`, "m"));
    assert.doesNotMatch(r.stdout, /^ok hollow /m);
  });
});

// A11Y-AXE-25: proves on real Chromium why axe's label-content-name-mismatch is off (A11Y-AXE-44..46): a tab drawn as
// "Inbox" and a badge "3" in two flex boxes, named "Inbox, 3", is fine; a button whose visible words are not in its name
// still FAILs, under the sweep's own label-in-name rule. Written first (red), by hand, 2026-12-16.
test("A11Y-AXE-25 a row drawn from two boxes passes; a name that leaves out the visible label FAILs label-in-name", { skip: NO_PW, timeout: 240000 }, () => {
  withSite("axe-label", {
    Rowok: { preview: `<div role="tablist"><div role="tab" aria-selected="true" tabindex="0" aria-label="Inbox, 3" style="display:flex"><div>Inbox</div><div>3</div></div></div>` },
    Rowbad: { preview: `<button type="button" id="b" aria-label="Send"><div>Pick a day</div></button>` },
  }, (dir) => {
    const r = run(dir, "--slugs", "rowok,rowbad");
    const out = lines(r.stdout);
    assert.ok(out.includes("ok rowok light default"), r.stdout);
    assert.ok(out.some((l) => /^FAIL rowbad light default label-in-name \(1 node\): #b$/.test(l)), r.stdout);
    assert.ok(!out.some((l) => / label-content-name-mismatch /.test(l)), r.stdout);
  });
});
