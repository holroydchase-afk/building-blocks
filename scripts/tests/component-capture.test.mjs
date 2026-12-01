// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Failing-first tests for scripts/component-capture.mjs (CC-1..CC-31): the PURE parts of the per-arm capture tool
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
import zlib from "node:zlib";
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

// ---- blank-shot guard (CC-25..CC-29). Root cause it guards: a Storybook build whose preview threw on load
// (`require is not defined`) screenshots as one flat page, light and dark identical, with no error in the capture run.
//   isBlankPng(buffer) -> boolean   true when the decoded image has fewer than 3 distinct colours
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
// RGBA 8-bit PNG; px(x, y) -> [r, g, b, a]. `filter` 0 (none) or 1 (sub) to exercise the unfilter step.
function png(w, h, px, filter = 0) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    const raw = Buffer.alloc(w * 4);
    for (let x = 0; x < w; x++) Buffer.from(px(x, y)).copy(raw, x * 4);
    if (filter === 1) { const f = Buffer.from(raw); for (let i = w * 4 - 1; i >= 4; i--) f[i] = (raw[i] - raw[i - 4]) & 255; rows.push(Buffer.concat([Buffer.from([1]), f])); }
    else rows.push(Buffer.concat([Buffer.from([0]), raw]));
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
const WHITE = [255, 255, 255, 255], INK = [20, 20, 20, 255], DARK = [18, 18, 24, 255], BLUE = [0, 80, 200, 255];

test("CC-25 isBlankPng is true for a flat image and false for one with text-like content", async () => {
  const { isBlankPng } = await load();
  assert.equal(isBlankPng(png(40, 30, () => WHITE)), true);
  assert.equal(isBlankPng(png(40, 30, (x, y) => (x < 20 && y < 10 ? INK : WHITE))), true);
  assert.equal(isBlankPng(png(40, 30, (x, y) => (x < 20 && y < 10 ? INK : x > 30 ? BLUE : WHITE))), false);
});
test("CC-26 isBlankPng treats two colours as blank (page and one border), reads sub-filtered rows, and rejects non-PNG", async () => {
  const { isBlankPng } = await load();
  assert.equal(isBlankPng(png(40, 30, (x) => (x === 0 ? INK : WHITE))), true);
  assert.equal(isBlankPng(png(40, 30, (x, y) => (x % 7 === 0 ? INK : y % 5 === 0 ? BLUE : WHITE), 1)), false);
  assert.equal(isBlankPng(png(40, 30, () => DARK, 1)), true);
  assert.throws(() => isBlankPng(Buffer.from("not a png")));
});

const writeShot = (out, unit, name, buf) => { const f = path.join(out, unit, "shots", `${name}.png`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); };
const good = (seed) => png(40, 30, (x, y) => (x < 20 && y < 10 ? INK : x > 30 ? [0, seed, 200, 255] : WHITE));

test("CC-27 run reports `blank: <Unit> <shot>` and exits 1 when a shot is blank", async () => {
  const { run } = await load();
  const f = fixture();
  const r = await run(args(f), { takeShots: async ({ outDir }) => {
    writeShot(outDir, "Accordion", "phone-320-light", good(1));
    writeShot(outDir, "Accordion", "phone-320-dark", png(40, 30, () => WHITE));
  } });
  assert.equal(r.code, 1);
  assert.match(r.out + r.err, /blank: Accordion phone-320-dark/);
  assert.ok(!/blank: Accordion phone-320-light/.test(r.out + r.err));
});
test("CC-28 run flags a dark shot identical to its light shot, and passes when they differ", async () => {
  const { run } = await load();
  const f = fixture();
  const same = good(1);
  const r = await run(args(f), { takeShots: async ({ outDir }) => { writeShot(outDir, "Accordion", "laptop-1280-light", same); writeShot(outDir, "Accordion", "laptop-1280-dark", Buffer.from(same)); } });
  assert.equal(r.code, 1);
  assert.match(r.out + r.err, /blank: Accordion laptop-1280-dark/);
  const g = fixture();
  const ok = await run(args(g), { takeShots: async ({ outDir }) => { writeShot(outDir, "Accordion", "laptop-1280-light", good(1)); writeShot(outDir, "Accordion", "laptop-1280-dark", png(40, 30, (x, y) => (x < 20 && y < 10 ? WHITE : x > 30 ? BLUE : DARK))); } });
  assert.equal(ok.code, 0, ok.out + ok.err);
  assert.ok(!/blank:/.test(ok.out));
});
test("CC-29 run surfaces page errors returned by takeShots as `error:` lines and exits 1", async () => {
  const { run } = await load();
  const f = fixture();
  const r = await run(args(f), { takeShots: async () => ({ errors: ["Accordion phone-320-light: require is not defined"] }) });
  assert.equal(r.code, 1);
  assert.match(r.out + r.err, /error: Accordion phone-320-light: require is not defined/);
});

// A story's own `globals` (the Light and Dark stories set mode) beat `?globals=mode:dark` in the URL, so the dark shot has to
// come from the unit's Dark story. Without that every dark shot was the light page.
test("CC-30 resolveStories also returns each unit's Dark story (absent when it has none)", async () => {
  const { resolveStories } = await load();
  const r = resolveStories([{ id: "Accordion" }, { id: "Badge" }], INDEX);
  assert.equal(r.darkStories.Accordion, "native-accordion--dark");
  assert.ok(!("Badge" in r.darkStories));
});
test("CC-31 run hands takeShots the dark story id with each job", async () => {
  const { run } = await load();
  const f = fixture(); let jobs;
  await run(args(f), { takeShots: async (j) => { jobs = j.jobs; } });
  assert.deepEqual(jobs, [{ unit: "Accordion", storyId: "native-accordion--light", darkStoryId: "native-accordion--dark" }]);
});

// ---- CC-32 (CAP-R1, review round 2): the chat unit's story is titled Chat/ChatScreen
test("CC-32 resolveStories maps the unit `chat` to the Chat/ChatScreen stories (Light preferred, Dark returned)", async () => {
  const { resolveStories } = await load();
  const index = { entries: {
    "chat-chatscreen--docs": { id: "chat-chatscreen--docs", title: "Chat/ChatScreen", name: "Docs", type: "docs" },
    "chat-chatscreen--errorstart": { id: "chat-chatscreen--errorstart", title: "Chat/ChatScreen", name: "ErrorStart", type: "story" },
    "chat-chatscreen--light": { id: "chat-chatscreen--light", title: "Chat/ChatScreen", name: "Light", type: "story" },
    "chat-chatscreen--dark": { id: "chat-chatscreen--dark", title: "Chat/ChatScreen", name: "Dark", type: "story" },
  } };
  const r = resolveStories([{ id: "chat" }], index);
  assert.deepEqual(r.missing, []);
  assert.equal(r.stories.chat, "chat-chatscreen--light");
  assert.equal(r.darkStories.chat, "chat-chatscreen--dark");
});
test("CC-32 the chat mapping does not make an unrelated unit resolve to ChatScreen", async () => {
  const { resolveStories } = await load();
  const index = { entries: { "chat-chatscreen--light": { id: "chat-chatscreen--light", title: "Chat/ChatScreen", name: "Light", type: "story" } } };
  assert.deepEqual(resolveStories([{ id: "create-app" }, { id: "tokens-themes" }], index).missing.sort(), ["create-app", "tokens-themes"]);
});
