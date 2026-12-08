#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-8 (docs/product/SPEC-SITE-REUSABLES.md): the built docs site serves under /building-blocks/. Every asset URL in
// the built index.html (src, href, srcset) starts with /building-blocks/ or is relative; an absolute /assets/... or
// another root path fails. Links to other sites (https:, mailto:, #anchors, data:) are not assets and are skipped.
//   node scripts/site-base-check.mjs [site-dist/index.html]
// Exit 0 ok, 1 bad URLs (each named), 2 no built index.html.
import fs from "node:fs";
import { pathToFileURL } from "node:url";

export const BASE = "/building-blocks/";

/** Every src, href and srcset URL in an HTML string. */
export function assetUrls(html) {
  const urls = [];
  for (const m of String(html).matchAll(/\s(src|href|srcset)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const v = m[3] ?? m[4] ?? m[5] ?? "";
    if (m[1].toLowerCase() === "srcset") for (const part of v.split(",")) { const u = part.trim().split(/\s+/)[0]; if (u) urls.push(u); }
    else urls.push(v);
  }
  return urls;
}

/** URLs that would break under /building-blocks/: root-absolute paths outside the base, and protocol-relative ones. */
export function badAssetUrls(html, base = BASE) {
  return assetUrls(html).filter((u) => {
    if (u === "" || u.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(u)) return false; // anchors, https:, data:, mailto:
    if (u.startsWith("//")) return true;
    if (u.startsWith("/")) return !u.startsWith(base);
    return false; // relative
  });
}

function main(argv) {
  const file = argv[0] ?? "site-dist/index.html";
  if (!fs.existsSync(file)) { console.error(`site-base-check: no ${file}: build the site first (npm run build-site)`); return 2; }
  const bad = badAssetUrls(fs.readFileSync(file, "utf8"));
  for (const u of bad) console.log(`FAIL ${u}: not under ${BASE} and not relative`);
  if (!bad.length) console.log(`PASS ${file}: every asset URL is under ${BASE} or relative`);
  return bad.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
