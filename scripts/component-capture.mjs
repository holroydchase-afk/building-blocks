#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Per-arm capture tool for the component cycle (docs/cycles/building-blocks/CYCLE.md).
// Writes OUT/<Unit>/{props.md,docs.md,shots/<viewport>-<mode>.png}, the layout scripts/component-packet.mjs reads.
// Only network use: a static server bound to 127.0.0.1 for the built Storybook.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export const VIEWPORTS = {
  "phone-320": { width: 320, height: 700 },
  "phone-390": { width: 390, height: 844 },
  "laptop-1280": { width: 1280, height: 800 },
};
const MODES = ["light", "dark"];

export function parseUnits(text) {
  const units = [];
  const seen = new Set();
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const [idRaw = "", split = "", ...rest] = line.split("|").map((s) => s.trim());
    const id = idRaw.replace(/^component:/, "");
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) throw new Error(`bad unit id: ${JSON.stringify(idRaw)}`);
    if (seen.has(id)) throw new Error(`repeated unit id: ${id}`);
    seen.add(id);
    units.push({ id, split, scope: rest.join(" | ") });
  }
  return units;
}

/** Units whose story title does not end in the unit's own name: unit id -> the last title segment. */
export const STORY_ALIASES = { chat: "ChatScreen" };

export function resolveStories(units, index) {
  const entries = Object.values((index && index.entries) || {});
  const stories = {};
  const darkStories = {};
  const missing = [];
  for (const { id } of units) {
    const own = entries.filter((e) => e.type === "story" && String(e.title).split("/").pop() === (STORY_ALIASES[id] ?? id));
    const pick = own.find((e) => String(e.name).toLowerCase() === "light") ?? own[0];
    if (pick) stories[id] = pick.id;
    else missing.push(id);
    const dark = own.find((e) => String(e.name).toLowerCase() === "dark");
    if (pick && dark) darkStories[id] = dark.id;
  }
  return { stories, darkStories, missing };
}

export function buildIframeUrl(base, storyId, { mode }) {
  if (mode !== "light" && mode !== "dark") throw new Error(`mode must be light or dark, got ${mode}`);
  const u = new URL("iframe.html", base.replace(/\/+$/, "") + "/");
  u.searchParams.set("id", storyId);
  u.searchParams.set("viewMode", "story");
  u.searchParams.set("globals", `mode:${mode}`);
  return u.toString();
}

// Remove comments, leaving string and template literals alone.
function stripComments(src) {
  let out = "";
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (c === "'" || c === '"' || c === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      out += src.slice(i, j + 1);
      i = j;
    } else if (c === "/" && n === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      out += "\n";
    } else if (c === "/" && n === "*") {
      const e = src.indexOf("*/", i + 2);
      i = e < 0 ? src.length : e + 1;
      out += " ";
    } else out += c;
  }
  return out;
}

function matchBrace(s, open) {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === "'" || c === '"' || c === "`") {
      i++;
      while (i < s.length && s[i] !== c) i += s[i] === "\\" ? 2 : 1;
    } else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i;
  }
  return -1;
}

// Split a type body into members at top-level `;`, `,` or newline.
function splitMembers(body) {
  const members = [];
  let cur = "";
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "'" || c === '"' || c === "`") {
      let j = i + 1;
      while (j < body.length && body[j] !== c) j += body[j] === "\\" ? 2 : 1;
      cur += body.slice(i, j + 1);
      i = j;
      continue;
    }
    if (c === "=" && body[i + 1] === ">") { cur += "=>"; i++; continue; }
    if ("([{<".includes(c)) depth++;
    else if (")]}>".includes(c)) depth--;
    if (depth === 0 && (c === ";" || c === ",")) { members.push(cur); cur = ""; continue; }
    if (depth === 0 && c === "\n") {
      const rest = body.slice(i + 1).trimStart();
      const t = cur.trim();
      if (/^[|&]/.test(rest) || /[|&:]$/.test(t)) { cur += " "; continue; }
      members.push(cur); cur = ""; continue;
    }
    cur += c;
  }
  members.push(cur);
  return members.map((m) => m.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function propsFrom(unit, source) {
  const clean = stripComments(source);
  const re = new RegExp(`(?:^|\\n)\\s*(?:export\\s+)?(?:interface\\s+${unit}Props\\b[^{=]*|type\\s+${unit}Props\\b\\s*=)`);
  const m = re.exec(clean);
  if (!m) return null;
  const open = clean.indexOf("{", m.index + m[0].length - (m[0].endsWith("=") ? 0 : 1));
  if (open < 0) return null;
  const close = matchBrace(clean, open);
  if (close < 0) return null;
  const lines = [];
  for (const mem of splitMembers(clean.slice(open + 1, close))) {
    const pm = /^(?:readonly\s+)?([A-Za-z_$][\w$]*)(\?)?\s*:\s*([\s\S]+)$/.exec(mem);
    if (pm) lines.push(`- \`${pm[1]}\` (${pm[2] ? "optional" : "required"}): \`${pm[3].trim()}\``);
  }
  return lines.length ? lines : null;
}

export function extractProps(unit, source, kitSource = "") {
  for (const src of [source, kitSource]) {
    const lines = src ? propsFrom(unit, src) : null;
    if (lines) return { found: true, markdown: `# ${unit} props\n\n${lines.join("\n")}\n` };
  }
  return { found: false, reason: `no exported ${unit}Props interface or type found` };
}

export function safeOutPath(outDir, ...parts) {
  for (const p of parts) if (path.isAbsolute(p)) throw new Error(`absolute path refused: ${p}`);
  const root = path.resolve(outDir);
  const target = path.resolve(root, ...parts);
  if (target !== root && !target.startsWith(root + path.sep)) throw new Error(`path escapes out dir: ${target}`);
  // Resolve symlinks on the deepest existing ancestor.
  const real = (p) => {
    let cur = p;
    const tail = [];
    while (!fs.existsSync(cur)) { tail.unshift(path.basename(cur)); const up = path.dirname(cur); if (up === cur) break; cur = up; }
    return path.join(fs.realpathSync(cur), ...tail);
  };
  const realRoot = real(root);
  const realTarget = real(target);
  if (realTarget !== realRoot && !realTarget.startsWith(realRoot + path.sep)) throw new Error(`symlink escapes out dir: ${target}`);
  return target;
}

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".ico": "image/x-icon", ".map": "application/json" };

function serve(dir) {
  const root = path.resolve(dir);
  const server = http.createServer((req, res) => {
    try {
      const p = path.resolve(root, "." + decodeURIComponent(new URL(req.url, "http://x").pathname));
      if (p !== root && !p.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
      const f = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, "index.html") : p;
      const data = fs.readFileSync(f);
      res.writeHead(200, { "content-type": MIME[path.extname(f)] ?? "application/octet-stream" }).end(data);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

const CONCURRENCY = 4;

// Screenshot every unit at every viewport and mode, CONCURRENCY units at a time. A story that throws, or whose
// root never fills, is returned in `errors` rather than photographed as a flat page.
export async function takeShots({ storybook, jobs, outDir, concurrency = CONCURRENCY }) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const { server, base } = await serve(storybook);
  const browser = await chromium.launch();
  const errors = [];
  const queue = [...jobs];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { unit, storyId, darkStoryId } = job;
      for (const [vp, size] of Object.entries(VIEWPORTS)) {
        for (const mode of MODES) {
          const shot = `${vp}-${mode}`;
          const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, colorScheme: mode });
          try {
            const page = await ctx.newPage();
            const thrown = [];
            page.on("pageerror", (e) => thrown.push(e.message));
            await page.goto(buildIframeUrl(base, mode === "dark" && darkStoryId ? darkStoryId : storyId, { mode }), { waitUntil: "load" });
            try {
              await page.waitForFunction(() => document.querySelector("#storybook-root")?.childElementCount > 0, null, { timeout: 15000 });
              await page.evaluate(() => document.fonts.ready);
              await page.waitForTimeout(300);
            } catch { thrown.push("story did not render (#storybook-root stayed empty)"); }
            if (await page.locator(".sb-show-errordisplay").isVisible().catch(() => false)) thrown.push("Storybook error display shown");
            for (const m of new Set(thrown)) errors.push(`${unit} ${shot}: ${m.split("\n")[0].slice(0, 160)}`);
            const file = safeOutPath(outDir, unit, "shots", `${shot}.png`);
            fs.mkdirSync(path.dirname(file), { recursive: true });
            await page.screenshot({ path: file });
          } finally { await ctx.close(); }
        }
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, jobs.length)) }, worker));
  } finally {
    await browser.close();
    server.close();
  }
  return { errors };
}

// True when the PNG has fewer than 3 distinct colours: a flat page, or a page plus one border, not a rendered story.
export function isBlankPng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 33 || !buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error("not a PNG");
  let w = 0, h = 0, depth = 0, type = 0, interlace = 0;
  const idat = [];
  for (let i = 8; i + 8 <= buf.length;) {
    const len = buf.readUInt32BE(i);
    const name = buf.toString("latin1", i + 4, i + 8);
    const data = buf.subarray(i + 8, i + 8 + len);
    if (name === "IHDR") { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; interlace = data[12]; }
    else if (name === "IDAT") idat.push(data);
    else if (name === "IEND") break;
    i += 12 + len;
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!channels || depth !== 8 || interlace) throw new Error(`unsupported PNG (type ${type}, depth ${depth}, interlace ${interlace})`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * channels;
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  const seen = new Set();
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i];
      const a = i >= channels ? cur[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      let v;
      if (f === 0) v = x;
      else if (f === 1) v = x + a;
      else if (f === 2) v = x + b;
      else if (f === 3) v = x + ((a + b) >> 1);
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      else throw new Error(`bad PNG filter ${f}`);
      cur[i] = v & 255;
    }
    for (let px = 0; px < w; px++) {
      seen.add(cur.toString("latin1", px * channels, px * channels + channels));
      if (seen.size >= 3) return false;
    }
    cur.copy(prev);
  }
  return true;
}

// Look at the shots just taken: flat ones, and a dark shot byte-identical to its light shot (the theme never applied).
function auditShots(jobs, outDir) {
  const lines = [];
  for (const { unit } of jobs) {
    for (const vp of Object.keys(VIEWPORTS)) {
      const read = (mode) => { const f = safeOutPath(outDir, unit, "shots", `${vp}-${mode}.png`); return fs.existsSync(f) ? fs.readFileSync(f) : null; };
      const light = read("light");
      const dark = read("dark");
      for (const [mode, buf] of [["light", light], ["dark", dark]]) {
        if (!buf) continue;
        let blank;
        try { blank = isBlankPng(buf); } catch (e) { lines.push(`error: ${unit} ${vp}-${mode}: ${e.message}`); continue; }
        if (blank) lines.push(`blank: ${unit} ${vp}-${mode}`);
      }
      if (light && dark && light.equals(dark) && !isBlankPng(dark)) lines.push(`blank: ${unit} ${vp}-dark (identical to ${vp}-light)`);
    }
  }
  return lines;
}

function parseArgs(argv) {
  const o = { dry: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") o.dry = true;
    else if (["--units", "--storybook", "--source", "--root", "--out"].includes(a)) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      o[a === "--root" ? "source" : a.slice(2)] = v;
    } else throw new Error(`unknown argument: ${a}`);
  }
  for (const k of ["units", "storybook", "source", "out"]) if (!o[k]) throw new Error(`missing --${k}`);
  return o;
}

function findComponentSource(root, unit) {
  const base = path.join(root, "src");
  const hits = [];
  const walk = (d) => {
    for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== "__tests__") walk(p); }
      else if (e.name === `${unit}.tsx` || e.name === `${unit}.ts`) hits.push(p);
    }
  };
  walk(base);
  return hits.map((p) => fs.readFileSync(p, "utf8")).join("\n");
}

export async function run(argv, deps = { takeShots }) {
  let out = "";
  let err = "";
  let o;
  try { o = parseArgs(argv); } catch (e) { return { code: 2, out, err: `${e.message}\n` }; }
  const source = path.resolve(o.source);
  const outDir = path.resolve(o.out);
  if (outDir === source || source.startsWith(outDir + path.sep)) return { code: 2, out, err: "--out must not be the source root or contain it\n" };
  try {
    const units = parseUnits(fs.readFileSync(o.units, "utf8"));
    const index = JSON.parse(fs.readFileSync(path.join(o.storybook, "index.json"), "utf8"));
    const { stories, darkStories, missing } = resolveStories(units, index);
    const kitPath = path.join(source, "src/native/kit.tsx");
    const kit = fs.existsSync(kitPath) ? fs.readFileSync(kitPath, "utf8") : "";
    const jobs = [];
    const noProps = [];
    for (const { id } of units) {
      if (!(id in stories)) continue;
      jobs.push({ unit: id, storyId: stories[id], ...(darkStories[id] ? { darkStoryId: darkStories[id] } : {}) });
      out += `${id} -> ${stories[id]}\n`;
    }
    if (missing.length) out += `no story: ${missing.join(", ")}\n`;
    if (o.dry) return { code: 0, out, err };
    fs.mkdirSync(outDir, { recursive: true });
    for (const { id } of units) {
      if (!(id in stories)) continue;
      const props = extractProps(id, findComponentSource(source, id), kit);
      const md = props.found ? props.markdown : "Props: see docs.md\n";
      if (!props.found) noProps.push(id);
      fs.mkdirSync(safeOutPath(outDir, id), { recursive: true });
      fs.writeFileSync(safeOutPath(outDir, id, "props.md"), md);
      const docs = path.join(source, "docs/components", `${id}.md`);
      if (fs.existsSync(docs)) fs.copyFileSync(docs, safeOutPath(outDir, id, "docs.md"));
      else out += `no docs: ${id}\n`;
    }
    if (noProps.length) out += `no props: ${noProps.join(", ")}\n`;
    let bad = 0;
    if (jobs.length) {
      const res = await deps.takeShots({ storybook: path.resolve(o.storybook), jobs, outDir });
      for (const m of (res && res.errors) || []) { out += `error: ${m}\n`; bad++; }
      for (const l of auditShots(jobs, outDir)) { out += `${l}\n`; bad++; }
    }
    out += `shots: ${jobs.length} unit(s)\n`;
    return { code: bad ? 1 : 0, out, err };
  } catch (e) {
    return { code: 1, out, err: `${e.message}\n` };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).then((r) => {
    process.stdout.write(r.out);
    process.stderr.write(r.err);
    process.exit(r.code);
  });
}
