// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Test helpers for SITE-4..6 (docs/product/SPEC-SITE-REUSABLES.md, PR 2): a tiny fake built Storybook and tiny PNGs,
// both made at runtime in a temp folder (nothing binary is committed). Written by qa-tdd, 2026-12-04.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";

/** True when Playwright and its Chromium can be loaded here (local sandbox yes; CI's npm test job has neither). */
export function hasPlaywright() {
  const req = createRequire(import.meta.url);
  const tries = ["playwright", ...(process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean).map((p) => path.join(p, "playwright"))];
  for (const t of tries) { try { req(t); return true; } catch { /* next */ } }
  return false;
}

export const tmpDir = (tag) => fs.mkdtempSync(path.join(os.tmpdir(), `${tag}-`));

/**
 * Writes a fake built Storybook into dir: index.json with the given docs entries, and an iframe.html that renders
 * into #storybook-docs the HTML given for the `id` query parameter.
 * @param {string} dir
 * @param {Record<string, {title: string, html: string}>} pages docs id -> title and rendered body
 */
export function fakeStorybook(dir, pages) {
  fs.mkdirSync(dir, { recursive: true });
  const entries = {};
  for (const [id, p] of Object.entries(pages)) entries[id] = { id, title: p.title, name: "Docs", type: "docs", importPath: "./x.tsx", storiesImports: [] };
  fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify({ v: 5, entries }));
  const bodies = Object.fromEntries(Object.entries(pages).map(([id, p]) => [id, p.html]));
  fs.writeFileSync(path.join(dir, "iframe.html"), `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;background:#fff;color:#111;font:16px sans-serif}</style></head>
<body><div id="storybook-root"></div><div id="storybook-docs"></div><script>
const bodies = ${JSON.stringify(bodies)};
const id = new URLSearchParams(location.search).get("id");
document.getElementById("storybook-docs").innerHTML = '<div class="sbdocs sbdocs-wrapper">' + (bodies[id] ?? "") + '</div>';
</script></body></html>`);
  return dir;
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (name, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(name, "latin1"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

/** A solid-colour RGB PNG of w x h. */
export function solidPng(w, h, [r, g, b] = [200, 30, 30]) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) { row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = b; }
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/** Width and height from a PNG's IHDR. */
export function pngSize(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
