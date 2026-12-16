// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Test helper for A11Y-AXE post-build cases: a stand-in for Playwright's browser and page, backed by jsdom, so the
// sweep's per-page flow (scanMode in scripts/site-axe-check.mjs) runs where no Chromium can (this sandbox). It does
// what scanMode asks of a page and nothing more: emulateMedia (forced colors and more contrast reach matchMedia),
// goto (a file of the fixture site, inline scripts run), locator().first().waitFor, evaluate (the function's source
// run inside the page, as Playwright sends it), addScriptTag({ path }), click, waitForTimeout, close.
// jsdom has no layout, so every element reports a 10 x 10 box unless it is display:none. Not a browser: colour
// contrast and focus are not checked here, and the real browser cases in site-axe-check.test.mjs still run on CI.
// Written by qa-tdd, 2026-12-16.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const req = createRequire(import.meta.url);
export const loadJsdom = () => { try { return req("jsdom"); } catch { return null; } };
export const FAKE_BASE = "http://127.0.0.1:9/building-blocks/";

/**
 * @param {string} siteDir a fixture site (components/<slug>/index.html)
 * @param {{ failGoto?: boolean, failClick?: boolean, reloadOnClick?: boolean }} [opts]
 *   reloadOnClick: a click loads the page again (a fresh window: axe is gone, as after a navigation)
 */
export function fakeBrowser(siteDir, opts = {}) {
  const { JSDOM, VirtualConsole } = loadJsdom();
  const pages = [];
  const browser = {
    pages,
    async newPage() {
      let dom = null;
      let media = {};
      let lastUrl = null;
      const load = (url) => {
        const rel = decodeURIComponent(new URL(url).pathname).replace(/^\/building-blocks\//, "");
        const file = path.join(siteDir, rel, rel === "" || rel.endsWith("/") ? "index.html" : "");
        const html = fs.readFileSync(file, "utf8");
        dom?.window.close();
        dom = new JSDOM(html, {
          url, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
          beforeParse(w) {
            w.matchMedia = (q) => ({
              matches: (media.forcedColors === "active" && /forced-colors:\s*active/.test(q)) || (media.contrast === "more" && /prefers-contrast:\s*more/.test(q)),
              media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; },
            });
            Object.defineProperty(w.document, "fonts", { value: { ready: Promise.resolve() }, configurable: true });
            w.Element.prototype.getBoundingClientRect = function () {
              const hidden = w.getComputedStyle(this).display === "none";
              const s = hidden ? 0 : 10;
              return { x: 0, y: 0, top: 0, left: 0, right: s, bottom: s, width: s, height: s, toJSON() { return this; } };
            };
          },
        });
      };
      const page = {
        media: () => ({ ...media }),
        async emulateMedia(m) { media = { ...media, ...m }; },
        async goto(url) {
          if (opts.failGoto) throw new Error("net::ERR_CONNECTION_REFUSED at " + url);
          lastUrl = url;
          load(url);
        },
        locator(sel) {
          return { first: () => ({ async waitFor({ timeout } = {}) { if (!dom?.window.document.querySelector(sel)) throw new Error(`Timeout ${timeout}ms waiting for ${sel}`); } }) };
        },
        async evaluate(fn, arg) { return dom.window.eval(`(${fn.toString()})`)(arg); },
        async addScriptTag({ path: p }) { dom.window.eval(fs.readFileSync(p, "utf8")); },
        async click(sel) {
          if (opts.failClick) throw new Error(`Timeout 5000ms exceeded clicking ${sel}: element is not stable`);
          const el = dom.window.document.querySelector(sel);
          if (!el) throw new Error(`no element for ${sel}`);
          el.click();
          if (opts.reloadOnClick) load(lastUrl);
        },
        async waitForTimeout() {},
        async close() { dom?.window.close(); page.closed = true; },
        closed: false,
      };
      pages.push(page);
      return page;
    },
  };
  return browser;
}

/**
 * A fixture site shaped like the docs app: body > #root (nav.side, header.top, main article.col with the preview box
 * [data-preview] > .stage) and anything else (portals) beside #root. page = { preview, header?, portal?, script?,
 * noPreview?, wrap? } (wrap: #root sits inside a body-level <div class="wrap"> next to a header with a violation).
 */
export function axeSite(dir, pages) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><html><body><h1>Introduction</h1></body></html>");
  for (const [name, p] of Object.entries(pages)) {
    const slug = name.toLowerCase();
    const d = path.join(dir, "components", slug);
    fs.mkdirSync(d, { recursive: true });
    const preview = p.noPreview ? "" : `<div class="preview" data-preview="${slug}"><div class="stage">${p.preview ?? ""}</div></div>`;
    let app = `<div id="root"><nav class="side" aria-label="Site"><a href="#">Home</a></nav>
<header class="top"><a class="top-brand" href="#">Building Blocks</a>${p.header ?? ""}</header>
<main class="main"><article class="col"><h1>${name}</h1>${preview}<h2>Usage</h2><pre><code>&lt;${name} /&gt;</code></pre></article></main></div>`;
    if (p.wrap) app = `<div class="wrap"><header class="other">${p.wrap}</header>${app}</div>`;
    fs.writeFileSync(path.join(d, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name}</title></head>
<body>${app}${p.portal ?? ""}${p.script ? `<script>${p.script}</script>` : ""}</body></html>`);
  }
  return dir;
}
