// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Failing-first tests for scripts/component-capture.mjs (CC-1..CC-24): the PURE parts of the per-arm capture tool
// (docs/cycles/building-blocks/CYCLE.md). Output dirs feed scripts/component-packet.mjs: DIR/<Unit>/{props.md,docs.md,shots/<name>.png}.
// Screenshot-taking (Playwright + a 127.0.0.1 static server) is NOT unit-tested; only that it is not invoked in --dry-run.
// API the engineer builds (named exports of scripts/component-capture.mjs, which is also the CLI when run directly):
//   parseUnits(text) -> [{ id, split, scope }]            id has any `component:` prefix removed; `#` and blank lines skipped
//   resolveStories(units, index) -> { stories: { Unit: storyId }, missing: [Unit] }   index = Storybook index.json
//   VIEWPORTS: { "phone-320": {width:320,height:700}, "phone-390": {width:390,height:844}, "laptop-1280": {width:1280,height:800} }
//   buildIframeUrl(base, storyId, { mode: "light"|"dark" }) -> string
//   extractProps(unit, source, kitSource?) -> { found: true, markdown } | { found: false, reason }
//   safeOutPath(outDir, ...parts) -> absolute path, throws if the result is outside outDir
//   run(argv, deps = { takeShots }) -> { code, out, err }   --dry-run never calls deps.takeShots
// ASSUMPTIONS (QA-R findings): a story is a `type: "story"` entry whose title's last segment equals the unit name;
// "Light" matches case-insensitively on the story `name`; props.md lines are `- \`name\` (required|optional): \`type\``.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const load = () => import(pathToFileURL(path.join(ROOT, "scripts", "component-capture.mjs")).href);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "component-capture-"));
process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));

const INDEX = { v: 5, entries: {
  "native-accordion--docs": { id: "native-accordion--docs", title: "Native/Accordion", name: "Docs", type: "docs" },
  "native-accordion--dark": { id: "native-accordion--dark", title: "Native/Accordion", name: "Dark", type: "story" },
  "native-accordion--light": { id: "native-accordion--light", title: "Native/Accordion", name: "Light", type: "story" },
  "native-badge--docs": { id: "native-badge--docs", title: "Native/Badge", name: "Docs", type: "docs" },
  "native-badge--counts": { id: "native-badge--counts", title: "Native/Badge", name: "Counts", type: "story" },
  "native-badge--many": { id: "native-badge--many", title: "Native/Badge", name: "Many", type: "story" },
  "native-avatar--docs": { id: "native-avatar--docs", title: "Native/Avatar", name: "Docs", type: "docs" },
  "native-avataritem--light": { id: "native-avataritem--light", title: "Native/AvatarItem", name: "Light", type: "story" },
} };

// ---- units file
test("CC-1 parseUnits reads id | split | scope and strips the component: prefix", async () => {
  const { parseUnits } = await load();
  const u = parseUnits("component:Accordion | dev | docs/components/Accordion.md + its story\nBadge | held-out | x\n");
  assert.deepEqual(u.map((x) => [x.id, x.split]), [["Accordion", "dev"], ["Badge", "held-out"]]);
  assert.equal(u[0].scope, "docs/components/Accordion.md + its story");
});
test("CC-2 parseUnits skips comments, blank lines and CRLF", async () => {
  const { parseUnits } = await load();
  const u = parseUnits("# head\r\n\r\ncomponent:Avatar | dev | s\r\n   \r\n# tail\r\n");
  assert.deepEqual(u.map((x) => x.id), ["Avatar"]);
});
test("CC-3 parseUnits rejects an id that is not a plain name (path traversal)", async () => {
  const { parseUnits } = await load();
  for (const bad of ["component:../evil | dev | s", "a/b | dev | s", " | dev | s"]) assert.throws(() => parseUnits(bad), undefined, bad);
});
test("CC-4 parseUnits rejects a repeated unit id", async () => {
  const { parseUnits } = await load();
  assert.throws(() => parseUnits("Avatar | dev | s\ncomponent:Avatar | dev | s"));
});

// ---- story resolution
test("CC-5 resolveStories prefers the Light story over earlier ones", async () => {
  const { resolveStories } = await load();
  const r = resolveStories([{ id: "Accordion" }], INDEX);
  assert.equal(r.stories.Accordion, "native-accordion--light");
  assert.deepEqual(r.missing, []);
});
test("CC-6 resolveStories falls back to the first non-docs story when there is no Light", async () => {
  const { resolveStories } = await load();
  assert.equal(resolveStories([{ id: "Badge" }], INDEX).stories.Badge, "native-badge--counts");
});
test("CC-7 resolveStories reports a unit whose only entry is docs, and one not in the index", async () => {
  const { resolveStories } = await load();
  const r = resolveStories([{ id: "Avatar" }, { id: "Ghost" }, { id: "Badge" }], INDEX);
  assert.deepEqual(r.missing.sort(), ["Avatar", "Ghost"]);
  assert.deepEqual(Object.keys(r.stories), ["Badge"]);
});
test("CC-8 resolveStories matches the title exactly, so Avatar does not pick AvatarItem", async () => {
  const { resolveStories } = await load();
  const r = resolveStories([{ id: "Avatar" }], INDEX);
  assert.ok(!("Avatar" in r.stories));
});
test("CC-9 resolveStories tolerates an empty or entry-less index", async () => {
  const { resolveStories } = await load();
  assert.deepEqual(resolveStories([{ id: "Badge" }], {}).missing, ["Badge"]);
  assert.deepEqual(resolveStories([{ id: "Badge" }], { entries: {} }).missing, ["Badge"]);
});

// ---- viewports and URLs
test("CC-10 VIEWPORTS has the three sizes the packet needs", async () => {
  const { VIEWPORTS } = await load();
  assert.deepEqual(VIEWPORTS["phone-320"], { width: 320, height: 700 });
  assert.deepEqual(VIEWPORTS["phone-390"], { width: 390, height: 844 });
  assert.deepEqual(VIEWPORTS["laptop-1280"], { width: 1280, height: 800 });
});
test("CC-11 buildIframeUrl sets id, viewMode and the light globals", async () => {
  const { buildIframeUrl } = await load();
  const u = new URL(buildIframeUrl("http://127.0.0.1:6006", "native-accordion--light", { mode: "light" }));
  assert.equal(u.pathname, "/iframe.html");
  assert.equal(u.searchParams.get("id"), "native-accordion--light");
  assert.equal(u.searchParams.get("viewMode"), "story");
  assert.equal(u.searchParams.get("globals"), "mode:light");
});
test("CC-12 buildIframeUrl sets mode:dark for dark", async () => {
  const { buildIframeUrl } = await load();
  assert.equal(new URL(buildIframeUrl("http://127.0.0.1:6006/", "x--y", { mode: "dark" })).searchParams.get("globals"), "mode:dark");
});
test("CC-13 buildIframeUrl tolerates a trailing slash on base and encodes the id", async () => {
  const { buildIframeUrl } = await load();
  const s = buildIframeUrl("http://127.0.0.1:6006/", "a b&c--d", { mode: "light" });
  assert.ok(!s.includes("//iframe.html"));
  assert.equal(new URL(s).searchParams.get("id"), "a b&c--d");
});
test("CC-14 buildIframeUrl rejects a mode other than light or dark", async () => {
  const { buildIframeUrl } = await load();
  assert.throws(() => buildIframeUrl("http://127.0.0.1:1", "a--b", { mode: "sepia" }));
});

// ---- props extraction
const ACC = `
export interface AccordionProps {
  items: AccordionItem[];
  /** Let several items stay open at once. */
  multiple?: boolean; // trailing note
  defaultOpen?: string[];
  onToggle?: (key: string, open: boolean) => void;
  testID?: string;
}
export function Accordion(p: AccordionProps) {}
`;
test("CC-15 extractProps lists name, type and optional flag from an exported interface", async () => {
  const { extractProps } = await load();
  const r = extractProps("Accordion", ACC);
  assert.equal(r.found, true);
  assert.match(r.markdown, /^- `items` \(required\): `AccordionItem\[\]`$/m);
  assert.match(r.markdown, /^- `multiple` \(optional\): `boolean`$/m);
  assert.match(r.markdown, /^- `defaultOpen` \(optional\): `string\[\]`$/m);
});
test("CC-16 extractProps keeps a function type containing a colon and parens whole", async () => {
  const { extractProps } = await load();
  assert.match(extractProps("Accordion", ACC).markdown, /^- `onToggle` \(optional\): `\(key: string, open: boolean\) => void`$/m);
});
test("CC-17 extractProps drops comments from names and types", async () => {
  const { extractProps } = await load();
  const md = extractProps("Accordion", ACC).markdown;
  assert.ok(!md.includes("trailing note") && !md.includes("Let several"), md);
});
test("CC-18 extractProps reads an exported type alias (type BadgeProps = { ... })", async () => {
  const { extractProps } = await load();
  const src = `export type BadgeProps = {\n  count?: number;\n  tone?: 'accent' | 'neutral' | 'danger';\n  label?: string;\n};`;
  const r = extractProps("Badge", src);
  assert.equal(r.found, true);
  assert.match(r.markdown, /^- `tone` \(optional\): `'accent' \| 'neutral' \| 'danger'`$/m);
});
test("CC-19 extractProps falls back to the kit source when the component file has no props type", async () => {
  const { extractProps } = await load();
  const kit = `export type BadgeProps = {\n  count?: number;\n};\nexport type OtherProps = { nope: string };`;
  const r = extractProps("Badge", "export const x = 1;", kit);
  assert.equal(r.found, true);
  assert.match(r.markdown, /`count` \(optional\): `number`/);
  assert.ok(!r.markdown.includes("nope"));
});
test("CC-20 extractProps reports a unit with no props type instead of guessing", async () => {
  const { extractProps } = await load();
  const r = extractProps("Button", "export function Button({ label }: { label: string }) {}", "export const k = 1;");
  assert.equal(r.found, false);
  assert.ok(r.reason && r.reason.length > 0);
  assert.ok(!("markdown" in r) || !r.markdown);
});
test("CC-21 extractProps does not take another unit's props type (ButtonProps for Button only)", async () => {
  const { extractProps } = await load();
  assert.equal(extractProps("Button", "export interface IconButtonProps { a: string }").found, false);
});

// ---- output containment
test("CC-22 safeOutPath joins inside the out dir and refuses ../, absolute and symlink escapes", async () => {
  const { safeOutPath } = await load();
  const out = fs.mkdtempSync(path.join(tmp, "out-"));
  assert.equal(safeOutPath(out, "Accordion", "props.md"), path.join(path.resolve(out), "Accordion", "props.md"));
  assert.throws(() => safeOutPath(out, "..", "evil"));
  assert.throws(() => safeOutPath(out, "Accordion", "../../evil"));
  assert.throws(() => safeOutPath(out, "/etc/passwd"));
  const outside = fs.mkdtempSync(path.join(tmp, "outside-"));
  fs.symlinkSync(outside, path.join(out, "link"));
  assert.throws(() => safeOutPath(out, "link", "x.png"));
});

// ---- CLI / dry run
function fixture() {
  const sb = fs.mkdtempSync(path.join(tmp, "sb-")); fs.writeFileSync(path.join(sb, "index.json"), JSON.stringify(INDEX));
  const root = fs.mkdtempSync(path.join(tmp, "root-"));
  fs.mkdirSync(path.join(root, "src/native/components"), { recursive: true });
  fs.mkdirSync(path.join(root, "docs/components"), { recursive: true });
  fs.writeFileSync(path.join(root, "src/native/components/Accordion.tsx"), ACC);
  fs.writeFileSync(path.join(root, "src/native/kit.tsx"), "export const k = 1;");
  fs.writeFileSync(path.join(root, "docs/components/Accordion.md"), "# Accordion\n");
  const units = path.join(tmp, `units-${Math.random()}.txt`); fs.writeFileSync(units, "component:Accordion | dev | s\ncomponent:Ghost | dev | s\n");
  return { sb, root, units, out: path.join(tmp, `o-${Math.random()}`) };
}
const args = (f, extra = []) => ["--storybook", f.sb, "--root", f.root, "--units", f.units, "--out", f.out, ...extra];

test("CC-23 --dry-run never calls takeShots, writes no screenshots, and reports units with no story", async () => {
  const { run } = await load();
  const f = fixture(); let calls = 0;
  const r = await run(args(f, ["--dry-run"]), { takeShots: async () => { calls++; } });
  assert.equal(r.code, 0, r.err);
  assert.equal(calls, 0);
  assert.match(r.out, /Accordion/);
  assert.match(r.out, /no story: Ghost/);
  assert.ok(!fs.existsSync(f.out) || !fs.readdirSync(f.out, { recursive: true }).some((p) => String(p).endsWith(".png")));
});
test("CC-24 a real run calls takeShots once per resolved unit, writes props.md and docs.md, and refuses --out equal to the source root", async () => {
  const { run } = await load();
  const f = fixture(); const seen = [];
  const r = await run(args(f), { takeShots: async (job) => { seen.push(job); } });
  assert.equal(r.code, 0, r.err);
  assert.equal(seen.length, 1);
  assert.match(fs.readFileSync(path.join(f.out, "Accordion", "props.md"), "utf8"), /`items` \(required\)/);
  assert.equal(fs.readFileSync(path.join(f.out, "Accordion", "docs.md"), "utf8"), "# Accordion\n");
  const g = fixture(); let c = 0;
  const bad = await run(["--storybook", g.sb, "--root", g.root, "--units", g.units, "--out", g.root], { takeShots: async () => { c++; } });
  assert.equal(bad.code, 2); assert.ok(bad.err.trim()); assert.equal(c, 0);
});
