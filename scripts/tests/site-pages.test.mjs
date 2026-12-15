// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-9..15 (docs/product/SPEC-SITE-REUSABLES.md, PR 4): the generated component pages of the static docs site in
// site/ (docs/eng/ADR-001-docs-site-base.md), checked on a FRESH `npm run build-site` served under /building-blocks/
// the way Pages serves it. Pages: Button, Checkbox (its own page, PR 2 QA-R1), Accordion, Toast.
// Contract these tests pin (the engineer builds to it):
//   - each component page is a real file at components/<lowercase name>/index.html (deep links work on Pages, no
//     SPA fallback); ?mode=dark opens it dark (PR 2 QA-R2); the switch is two buttons named "Light" and "Dark";
//   - a preview box is `.preview` or `[data-preview]`; the contents rail is the complementary landmark "On this page";
//   - scripts/site-pages.mjs exports sectionsFor({ props }) -> the h2 list (SITE-9's 0-props case); since
//     SPEC-SITE-A11Y-NOTES (A11Y-2) pages with Accessibility prose end with an "Accessibility" h2.
// Browser cases need Playwright with Chromium and skip, labeled, where it is missing (CI's npm test job).
// SITE_DIST=<built folder> reuses a build you just made instead of building fresh.
// Pixel numbers: +-8 px (spec); font size and radius +-2 px. Written first (red) by qa-tdd, 2026-12-04.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSite, hasPlaywright, serveUnder, SITE_BASE } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";
const PAGES = ["Button", "Checkbox", "Accordion", "Toast"];
const W = 1886;
const H = 858;
const near = (actual, want, tol, what) => assert.ok(Math.abs(actual - want) <= tol, `${what}: ${actual} px, want ${want} +-${tol}`);

let site = null;
let srv = null;
let browser = null;

before(async () => {
  if (NO_PW) return;
  site = process.env.SITE_DIST || buildSite(ROOT);
  srv = await serveUnder(site);
  const { loadPlaywright } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-code-check.mjs")).href);
  browser = await loadPlaywright().chromium.launch();
});

after(async () => {
  await browser?.close();
  srv?.server.close();
  if (site && !process.env.SITE_DIST) fs.rmSync(site, { recursive: true, force: true });
});

const pageUrl = (name, mode) => `${srv.base}components/${name.toLowerCase()}/${mode ? `?mode=${mode}` : ""}`;

/** Opens a component page and waits for its h1 to read the component name. */
async function open(name, { width = W, height = H, mode } = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  const res = await page.goto(pageUrl(name, mode), { waitUntil: "load" });
  assert.equal(res?.status(), 200, `${name}: no page at ${SITE_BASE}components/${name.toLowerCase()}/ (HTTP ${res?.status()})`);
  await page.getByRole("heading", { level: 1, name, exact: true }).waitFor({ timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  return page;
}

/** h2 texts in order. */
const h2s = (page) => page.getByRole("heading", { level: 2 }).allInnerTexts().then((a) => a.map((t) => t.trim()));

/** Text of the first <pre> after the h2 with that text, or null. */
const preAfter = (page, heading) => page.evaluate((h) => {
  let seen = false;
  for (const el of document.querySelectorAll("h2, pre")) {
    if (el.tagName === "H2") { if (seen) return null; seen = el.textContent.trim() === h; continue; }
    if (seen) return el.innerText;
  }
  return null;
}, heading);

// ---------- story source (SITE-10) ----------
function storiesFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) storiesFiles(p, out);
    else if (/\.stories\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

/** The stories file whose default title's last segment is the name (like SITE-4's docs match). */
export function storyFileFor(name) {
  const hits = storiesFiles(path.join(ROOT, "src")).filter((f) => {
    const m = fs.readFileSync(f, "utf8").match(/export default\s*\{[^}]*?title:\s*['"]([^'"]+)['"]/);
    return m && m[1].split("/").pop().trim().toLowerCase() === name.toLowerCase();
  });
  assert.equal(hits.length, 1, `${name}: want exactly 1 stories file titled .../${name}, found ${hits.length} (${hits.map((f) => path.relative(ROOT, f)).join(", ")})`);
  return hits[0];
}

/** The JSX the first exported story renders: `render: () => (...)` inline, or `render: fn` / `render,` -> `const fn = () => ...`. */
export function firstStoryJsx(src) {
  const start = src.search(/export default/);
  const m = /export const (\w+)\s*(?::[^=]+)?=\s*\{/g;
  m.lastIndex = Math.max(0, start);
  const story = m.exec(src);
  if (!story) throw new Error("no exported story");
  const next = src.indexOf("export const", story.index + 1);
  const body = src.slice(story.index, next === -1 ? undefined : next);
  let at;
  const inline = body.match(/render\s*:\s*\(\s*\)\s*=>/);
  if (inline) at = story.index + inline.index + inline[0].length;
  else {
    const ref = body.match(/render\s*:\s*([A-Za-z_$][\w$]*)/) ?? body.match(/[{,]\s*(render)\s*[,}]/);
    if (!ref) throw new Error(`first story ${story[1]} has no render function`);
    const def = new RegExp(`const ${ref[1]}\\s*=\\s*\\(\\s*\\)\\s*=>`).exec(src);
    if (!def) throw new Error(`first story ${story[1]}: no "const ${ref[1]} = () =>" found`);
    at = def.index + def[0].length;
  }
  while (/\s/.test(src[at])) at++;
  if (src[at] === "(") {
    let depth = 0;
    for (let i = at; i < src.length; i++) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")" && --depth === 0) return src.slice(at + 1, i).trim();
    }
    throw new Error("unbalanced render");
  }
  return src.slice(at, src.indexOf(";", at)).trim();
}

const lines = (t) => String(t).split("\n").map((l) => l.trim()).filter(Boolean);
const containsRun = (hay, needle) => hay.some((_, i) => needle.every((l, j) => hay[i + j] === l));
const INSTALL_LINE = fs.readFileSync(path.join(ROOT, "docs", "GETTING-STARTED.md"), "utf8").split("\n").find((l) => /^npm install /.test(l.trim()))?.trim();

// ---------- SITE-9 headings ----------
test("SITE-9 sectionsFor: 0 documented props gives 3 headings, no API Reference; props give 4", async () => {
  const { sectionsFor } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
  assert.deepEqual(sectionsFor({ props: [] }), ["Preview", "Installation", "Usage"]);
  assert.deepEqual(sectionsFor({ props: [{ name: "label" }] }), ["Preview", "Installation", "Usage", "API Reference"]);
});

// SPEC-SITE-A11Y-NOTES A11Y-2 changed this: the four batch-1 pages now end with an "Accessibility" h2 (qa-tdd, 2026-12-15).
for (const name of PAGES) {
  test(`SITE-9 ${name} page h2 headings are Preview, Installation, Usage, API Reference, Accessibility in order`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await open(name);
    try { assert.deepEqual(await h2s(page), ["Preview", "Installation", "Usage", "API Reference", "Accessibility"]); } finally { await page.close(); }
  });
}

test("SITE-9 Button API Reference lists its documented props label and onPress", { skip: NO_PW, timeout: 60000 }, async () => {
  const page = await open("Button");
  try {
    const api = await page.evaluate(() => {
      const h = [...document.querySelectorAll("h2")].find((e) => e.textContent.trim() === "API Reference");
      let t = "";
      for (let el = h?.nextElementSibling; el && el.tagName !== "H2"; el = el.nextElementSibling) t += ` ${el.innerText}`;
      return t;
    });
    assert.match(api, /\blabel\b/);
    assert.match(api, /\bonPress\b/);
  } finally { await page.close(); }
});

// ---------- SITE-10 install line and usage ----------
test("SITE-10 GETTING-STARTED has one shared install line to compare against", () => {
  assert.ok(INSTALL_LINE, "no line starting 'npm install ' in docs/GETTING-STARTED.md");
});

for (const name of PAGES) {
  test(`SITE-10 ${name} Installation shows the GETTING-STARTED install line, string-equal`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await open(name);
    try { assert.equal((await preAfter(page, "Installation"))?.trim(), INSTALL_LINE); } finally { await page.close(); }
  });

  test(`SITE-10 ${name} Usage code is the first story's source`, { skip: NO_PW, timeout: 60000 }, async () => {
    const jsx = firstStoryJsx(fs.readFileSync(storyFileFor(name), "utf8"));
    const page = await open(name);
    try {
      const usage = await preAfter(page, "Usage");
      assert.ok(usage, `${name}: no code block under "Usage"`);
      assert.ok(containsRun(lines(usage), lines(jsx)), `${name}: Usage code does not contain the first story's JSX.\n--- story ---\n${jsx}\n--- usage ---\n${usage}`);
    } finally { await page.close(); }
  });
}

// ---------- SITE-11 menu ----------
test("SITE-11 menu: groups Getting started, Blocks, Components in order; one link per component; no Light, Dark or Easy View entries", { skip: NO_PW, timeout: 90000 }, async () => {
  const page = await open("Button");
  try {
    const menu = await page.evaluate(() => {
      const navs = [...document.querySelectorAll("nav, [role=navigation]")].map((n) => ({ n, r: n.getBoundingClientRect() }))
        .filter(({ r }) => r.left < 10 && r.width > 100).sort((a, b) => b.r.height - a.r.height);
      const nav = navs[0]?.n;
      if (!nav) return null;
      return {
        lines: nav.innerText.split("\n").map((l) => l.trim()).filter(Boolean),
        links: [...nav.querySelectorAll("a")].filter((a) => a.getBoundingClientRect().height > 0).map((a) => ({ text: a.innerText.trim(), href: a.href })),
      };
    });
    assert.ok(menu, "no left navigation landmark");
    const groups = menu.lines.filter((l) => ["Getting started", "Blocks", "Components"].includes(l));
    assert.deepEqual(groups, ["Getting started", "Blocks", "Components"]);
    const names = menu.links.map((l) => l.text);
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], "duplicate menu entries");
    assert.deepEqual(names.filter((n) => /^(light|dark|easy ?view)$/i.test(n)), [], "story-variant entries in the menu");
    const afterComponents = menu.lines.slice(menu.lines.indexOf("Components") + 1);
    for (const n of PAGES) {
      assert.ok(afterComponents.includes(n), `${n} is not listed under Components`);
      const link = menu.links.find((l) => l.text === n);
      assert.ok(link, `no ${n} link`);
      assert.ok(new URL(link.href).pathname.startsWith(SITE_BASE), `${n} link leaves ${SITE_BASE}: ${link.href}`);
      const res = await page.request.get(link.href);
      assert.equal(res.status(), 200, `${n} link ${link.href} -> ${res.status()}`);
    }
    await page.getByRole("link", { name: "Checkbox", exact: true }).first().click();
    await page.getByRole("heading", { level: 1, name: "Checkbox", exact: true }).waitFor({ timeout: 15000 });
  } finally { await page.close(); }
});

// ---------- SITE-12 layout ----------
test("SITE-12 layout at 1886 x 858: menu 255, title 30/600, column 796, preview box, top bar 48", { skip: NO_PW, timeout: 60000 }, async () => {
  const page = await open("Button");
  try {
    const m = await page.evaluate(() => {
      const box = (el) => el?.getBoundingClientRect();
      const nav = [...document.querySelectorAll("nav, [role=navigation]")].filter((n) => box(n).left < 10 && box(n).width > 100)
        .sort((a, b) => box(b).height - box(a).height)[0];
      const h1 = document.querySelector("h1");
      const heads = [h1, ...document.querySelectorAll("h2")];
      let col = h1?.parentElement;
      while (col && !heads.every((h) => col.contains(h))) col = col.parentElement;
      const cs = col ? getComputedStyle(col) : null;
      const header = [...document.querySelectorAll("header, [role=banner]")].filter((e) => box(e).top <= 1 && box(e).height > 0)
        .sort((a, b) => box(b).width - box(a).width)[0];
      const pv = document.querySelector("[data-preview], .preview");
      const ps = pv ? getComputedStyle(pv) : null;
      let u = null;
      if (pv) for (const el of pv.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (el.childElementCount || r.width === 0 || r.height === 0) continue;
        u = u ? { l: Math.min(u.l, r.left), t: Math.min(u.t, r.top), r: Math.max(u.r, r.right), b: Math.max(u.b, r.bottom) } : { l: r.left, t: r.top, r: r.right, b: r.bottom };
      }
      const pr = box(pv);
      return {
        nav: nav ? box(nav).width : null,
        h1Size: h1 ? parseFloat(getComputedStyle(h1).fontSize) : null,
        h1Weight: h1 ? Number(getComputedStyle(h1).fontWeight) : null,
        col: col ? col.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : null,
        header: header ? box(header).height : null,
        pv: pv ? { h: pr.height, borders: ["Top", "Right", "Bottom", "Left"].map((s) => parseFloat(ps[`border${s}Width`])), radius: parseFloat(ps.borderTopLeftRadius) } : null,
        gap: pv && u ? { l: u.l - pr.left - 1, r: pr.right - 1 - u.r, t: u.t - pr.top - 1, b: pr.bottom - 1 - u.b } : null,
      };
    });
    assert.ok(m.nav !== null, "no left menu"); near(m.nav, 255, 8, "menu width");
    assert.ok(m.h1Size !== null, "no title"); near(m.h1Size, 30, 2, "title font size");
    assert.ok(m.h1Weight >= 600, `title weight ${m.h1Weight}, want 600 or more`);
    assert.ok(m.col !== null, "no content column"); near(m.col, 796, 8, "content column width");
    assert.ok(m.header !== null, "no top bar"); near(m.header, 48, 8, "top bar height");
    assert.ok(m.pv, "no preview box (.preview or [data-preview])");
    assert.ok(m.pv.h >= 450 - 8, `preview ${m.pv.h} px tall, want at least 450`);
    assert.deepEqual(m.pv.borders, [1, 1, 1, 1], "preview border 1 px on every side");
    near(m.pv.radius, 8, 2, "preview radius");
    assert.ok(m.gap, "preview has no visible content");
    for (const [side, g] of Object.entries(m.gap)) assert.ok(g >= 32 - 8, `preview content ${side} gap ${g.toFixed(1)} px, want at least 32`);
    near(m.gap.l, m.gap.r, 8, "preview content centred left/right (left gap vs right gap)");
    near(m.gap.t, m.gap.b, 8, "preview content centred top/bottom (top gap vs bottom gap)");
  } finally { await page.close(); }
});

// ---------- SITE-13 contents rail ----------
const rail = (page) => page.getByRole("complementary", { name: /on this page/i });
const activeRail = (page) => rail(page).locator("a[aria-current]:not([aria-current=false])").allInnerTexts().then((a) => a.map((t) => t.trim()));

async function waitActive(page, want) {
  let got = [];
  for (let i = 0; i < 20; i++) { got = await activeRail(page); if (got.length === 1 && got[0] === want) return got; await page.waitForTimeout(100); }
  return got;
}

test("SITE-13 rail at about x 1620 with a 1 px vertical line; scrolling Usage to the top makes it active, back to top gives Preview", { skip: NO_PW, timeout: 60000 }, async () => {
  const page = await open("Button");
  try {
    const r = rail(page);
    await r.waitFor({ timeout: 5000 });
    const geo = await r.evaluate((el) => ({
      left: el.getBoundingClientRect().left,
      line: [el, ...el.querySelectorAll("*")].some((e) => {
        const s = getComputedStyle(e); const b = e.getBoundingClientRect();
        return (s.borderLeftStyle !== "none" && parseFloat(s.borderLeftWidth) === 1 && b.height >= 40) || (Math.round(b.width) === 1 && b.height >= 40);
      }),
    }));
    near(geo.left, 1620, 8, "rail left");
    assert.ok(geo.line, "no 1 px vertical line in the rail");
    await page.evaluate(() => [...document.querySelectorAll("h2")].find((h) => h.textContent.trim() === "Usage").scrollIntoView({ block: "start" }));
    assert.deepEqual(await waitActive(page, "Usage"), ["Usage"]);
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.deepEqual(await waitActive(page, "Preview"), ["Preview"]);
  } finally { await page.close(); }
});

for (const name of PAGES) {
  test(`SITE-13 ${name} rail lists exactly the page's h2 headings, in order`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await open(name);
    try {
      const items = (await rail(page).locator("a").allInnerTexts()).map((t) => t.trim());
      assert.deepEqual(items, await h2s(page));
    } finally { await page.close(); }
  });
}

// ---------- SITE-14 one switch (and PR 2 QA-R2: the docs page follows the mode) ----------
const rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
const looks = (page) => page.evaluate(() => {
  const bgOf = (el) => { for (; el; el = el.parentElement) { const c = getComputedStyle(el).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return "rgb(255, 255, 255)"; };
  const h1 = document.querySelector("h1");
  return {
    page: bgOf(document.body),
    title: h1 ? getComputedStyle(h1).color : "",
    previews: [...document.querySelectorAll("[data-preview], .preview")].map((p) => ({
      box: bgOf(p),
      paint: [...p.querySelectorAll("*")].map((e) => { const s = getComputedStyle(e); return `${s.color}|${s.backgroundColor}|${s.borderTopColor}`; }).join(";"),
    })),
  };
});
const within = (c, want, tol) => rgb(c).slice(0, 3).every((v, i) => Math.abs(v - want[i]) <= tol);

test("SITE-14 choosing Dark darkens the page and every preview at once; Light brings it back", { skip: NO_PW, timeout: 60000 }, async () => {
  const page = await open("Button");
  try {
    const light = await looks(page);
    assert.ok(within(light.page, [255, 255, 255], 12), `light page ${light.page}, want near white`);
    assert.ok(light.previews.length >= 1, "no preview on the page");
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.waitForTimeout(300);
    const dark = await looks(page);
    assert.ok(within(dark.page, [0, 0, 0], 12), `dark page ${dark.page}, want rgb(0, 0, 0) within 12`);
    assert.ok(rgb(dark.title).slice(0, 3).every((v) => v >= 230), `dark title ${dark.title}, want near white`);
    assert.equal(dark.previews.length, light.previews.length);
    dark.previews.forEach((p, i) => {
      assert.ok(within(p.box, [0, 0, 0], 30), `preview ${i + 1} box ${p.box} stayed light in dark mode`);
      assert.notEqual(p.paint, light.previews[i].paint, `preview ${i + 1} content did not change with the switch`);
    });
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await page.waitForTimeout(300);
    const back = await looks(page);
    assert.ok(within(back.page, [255, 255, 255], 12), `light again: page ${back.page}`);
    assert.deepEqual(back.previews.map((p) => p.paint), light.previews.map((p) => p.paint), "previews did not return to light");
  } finally { await page.close(); }
});

for (const name of PAGES) {
  test(`SITE-14 QA-R2 ${name} opened with ?mode=dark is dark, previews included (what a dark side-by-side captures)`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await open(name, { mode: "dark" });
    try {
      const d = await looks(page);
      assert.ok(within(d.page, [0, 0, 0], 12), `${name} ?mode=dark page ${d.page}`);
      assert.ok(d.previews.length >= 1, `${name}: no preview`);
      d.previews.forEach((p, i) => assert.ok(within(p.box, [0, 0, 0], 30), `${name} preview ${i + 1} box ${p.box} light under ?mode=dark`));
      await page.getByRole("button", { name: "Light", exact: true }).click();
      await page.waitForTimeout(300);
      const l = await looks(page);
      assert.ok(within(l.page, [255, 255, 255], 12), `${name} Light after ?mode=dark: page ${l.page}`);
      l.previews.forEach((p, i) => assert.notEqual(p.paint, d.previews[i].paint, `${name} preview ${i + 1} ignored the switch`));
    } finally { await page.close(); }
  });
}

// ---------- SITE-15 black and white ----------
for (const name of PAGES) {
  for (const mode of ["light", "dark"]) {
    test(`SITE-15 ${name} ${mode}: chrome colours are greys (R, G, B within 6) and #0B7A4B appears 0 times`, { skip: NO_PW, timeout: 60000 }, async () => {
      const page = await open(name, { mode });
      try {
        const r = await page.evaluate(() => {
          const pvs = [...document.querySelectorAll("[data-preview], .preview")];
          const offenders = []; let emerald = 0;
          for (const el of document.querySelectorAll("body *")) {
            const s = getComputedStyle(el);
            if (s.display === "none") continue;
            const props = ["color", "backgroundColor"];
            for (const side of ["Top", "Right", "Bottom", "Left"]) if (s[`border${side}Style`] !== "none" && parseFloat(s[`border${side}Width`]) > 0) props.push(`border${side}Color`);
            if (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) props.push("outlineColor");
            if (el instanceof SVGElement) props.push("fill", "stroke");
            const chrome = !pvs.some((p) => p.contains(el));
            for (const p of props) {
              const v = s[p]; const n = (v.match(/[\d.]+/g) ?? []).map(Number);
              if (n.length < 3 || (n.length > 3 && n[3] === 0)) continue;
              if (n[0] === 11 && n[1] === 122 && n[2] === 75) emerald++;
              if (chrome && Math.max(n[0], n[1], n[2]) - Math.min(n[0], n[1], n[2]) > 6) offenders.push(`${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} ${p} ${v}`);
            }
          }
          return { offenders: [...new Set(offenders)].slice(0, 10), emerald };
        });
        assert.deepEqual(r.offenders, [], "coloured chrome");
        assert.equal(r.emerald, 0, "#0B7A4B (emerald) painted on the page");
      } finally { await page.close(); }
    });
  }
}

// ---------- SITE-25 pre-check (manual on the live site; automated here on the build) ----------
for (const name of PAGES) {
  test(`SITE-25 ${name} at 390 px wide has no sideways scroll`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await open(name, { width: 390, height: 844 });
    try {
      const sw = await page.evaluate(() => document.scrollingElement.scrollWidth);
      assert.ok(sw <= 390, `${name}: page is ${sw} px wide at 390`);
    } finally { await page.close(); }
  });
}

// ---------- PR 4 review round 1 (docs/runs/2026-12-04-ux-reviewer-site-pr4.md) and ARC-R5 ----------
// Written first (red) by qa-tdd, 2026-12-04. Not covered here: UXR-R7 (Storybook chrome, later PR) and UXR-R10 (dark
// page near pure black and white): a deliberate exception, Chase asked for black and white; SITE-14 keeps pinning
// the dark page to rgb(0, 0, 0) within 12, so do not "fix" it toward #0a0a0a / #ededed without his call.
const PORTFOLIO = "https://chaseholroyd.com";
const ALL = [null, ...PAGES]; // null = Introduction
const label = (name) => name ?? "Introduction";

/** Opens the Introduction (name null) or a component page. extra: { colorScheme, query, storage } for the context. */
async function openAny(name, { width = W, height = H, mode, colorScheme, query = "", storage } = {}) {
  if (name && !colorScheme && !query && !storage) return open(name, { width, height, mode });
  const ctx = await browser.newContext({ viewport: { width, height }, ...(colorScheme ? { colorScheme } : {}) });
  if (storage) await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
  const page = await ctx.newPage();
  page.once("close", () => ctx.close().catch(() => {}));
  const q = query || (mode ? `?mode=${mode}` : "");
  const url = name ? `${pageUrl(name)}${q}` : `${srv.base}${q}`;
  const res = await page.goto(url, { waitUntil: "load" });
  assert.equal(res?.status(), 200, `${label(name)}: HTTP ${res?.status()} at ${url}`);
  await page.getByRole("heading", { level: 1, name: label(name), exact: true }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);
  return page;
}

/** The text of the first paragraph after the h1 and before the first h2 (the page's lead), or null. */
const leadText = (page) => page.evaluate(() => {
  const h1 = document.querySelector("h1");
  if (!h1) return null;
  for (const el of document.querySelectorAll("h1 ~ *, h1 ~ * *, .head ~ *, .head ~ * *")) {
    if (el.tagName === "H2") return null;
    if (el.tagName === "P" && (h1.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return el.innerText.trim();
  }
  return null;
});

/** Visible links inside the top bar (banner landmark at the top of the page). */
const barLinks = (page) => page.evaluate(() => {
  const bars = [...document.querySelectorAll("header, [role=banner]")].filter((e) => e.getBoundingClientRect().top <= 1 && e.getBoundingClientRect().height > 0);
  return bars.flatMap((b) => [...b.querySelectorAll("a")]).filter((a) => {
    const r = a.getBoundingClientRect(); const s = getComputedStyle(a);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && r.right > 0 && r.left < innerWidth;
  }).map((a) => ({ text: a.innerText.trim(), name: (a.getAttribute("aria-label") || a.innerText).trim(), href: a.href, raw: a.getAttribute("href") }));
});

// ---------- UXR-R1 (P0): what this is, who built it, and a way back to the portfolio ----------
for (const width of [390, W]) {
  test(`UXR-R1 Introduction at ${width} px: a lead under the heading says what Building Blocks is and "Built by Chase Holroyd", on the first screen`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await openAny(null, { width, height: width === 390 ? 844 : H });
    try {
      const lead = await leadText(page);
      assert.ok(lead, "Introduction has no lead paragraph between the heading and the first section");
      assert.match(lead, /React Native/i, `lead does not say what it is: "${lead}"`);
      assert.match(lead, /Built by Chase Holroyd/, `lead has no "Built by Chase Holroyd": "${lead}"`);
      const box = await page.locator("p", { hasText: "Built by Chase Holroyd" }).first().boundingBox();
      assert.ok(box && box.y + box.height <= (width === 390 ? 844 : H), `lead is below the first screen (${box?.y})`);
    } finally { await page.close(); }
  });
}

for (const name of ALL) {
  for (const width of [390, W]) {
    test(`UXR-R1 ${label(name)} at ${width} px: the top bar has a visible link to ${PORTFOLIO}`, { skip: NO_PW, timeout: 60000 }, async () => {
      const page = await openAny(name, { width, height: width === 390 ? 844 : H });
      try {
        const links = await barLinks(page);
        const home = links.find((l) => /^https:\/\/chaseholroyd\.com\/?$/.test(l.raw ?? ""));
        assert.ok(home, `no top bar link to ${PORTFOLIO}; top bar links: ${JSON.stringify(links.map((l) => l.raw))}`);
        assert.ok(home.name.length > 0, "portfolio link has no name");
      } finally { await page.close(); }
    });
  }
}

// ---------- UXR-R2 (P1): brand link in the top bar under 900 px ----------
for (const name of ALL) {
  test(`UXR-R2 ${label(name)} at 390 px: the top bar shows a "Building Blocks" link to ${SITE_BASE}`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await openAny(name, { width: 390, height: 844 });
    try {
      const links = await barLinks(page);
      const brand = links.find((l) => l.text === "Building Blocks");
      assert.ok(brand, `no visible "Building Blocks" link in the top bar at 390; top bar links: ${JSON.stringify(links.map((l) => l.text))}`);
      assert.equal(new URL(brand.href).pathname, SITE_BASE, `brand link goes to ${brand.href}`);
    } finally { await page.close(); }
  });
}

// ---------- UXR-R3 (P1): the API table fits its box ----------
for (const name of PAGES) {
  test(`UXR-R3 ${name} at ${W} px: the API Reference table fits its container (no sideways scroll)`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await open(name);
    try {
      const t = await page.evaluate(() => { const el = document.querySelector(".table") ?? document.querySelector("table")?.parentElement; return el ? { sw: el.scrollWidth, cw: el.clientWidth } : null; });
      assert.ok(t, `${name}: no API table`);
      assert.ok(t.sw <= t.cw + 1, `${name}: API table is ${t.sw} px wide in a ${t.cw} px box`);
    } finally { await page.close(); }
  });
}

// ---------- UXR-R4: unselected "Code" tab text reaches 4.5:1 ----------
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const name of PAGES) {
  for (const mode of ["light", "dark"]) {
    test(`UXR-R4 ${name} ${mode}: the unselected "Code" tab text reaches 4.5:1 on its background`, { skip: NO_PW, timeout: 60000 }, async () => {
      const page = await open(name, { mode });
      try {
        const tab = page.getByRole("tab", { name: "Code", exact: true });
        assert.equal(await tab.getAttribute("aria-selected"), "false", "Code tab should start unselected");
        const c = await tab.evaluate((el) => {
          const bgOf = (e) => { for (; e; e = e.parentElement) { const v = getComputedStyle(e).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(v)) return v; } return getComputedStyle(document.documentElement).backgroundColor; };
          return { fg: getComputedStyle(el).color, bg: bgOf(el) };
        });
        const r = ratio(rgb(c.fg).slice(0, 3), rgb(c.bg).slice(0, 3));
        assert.ok(r >= 4.5, `${name} ${mode}: Code tab ${c.fg} on ${c.bg} is ${r.toFixed(2)}:1, want 4.5:1`);
      } finally { await page.close(); }
    });
  }
}

// ---------- UXR-R5: with nothing saved, follow the system appearance ----------
const isDarkPage = (page) => looks(page).then((l) => within(l.page, [0, 0, 0], 30));
for (const name of [null, "Button"]) {
  test(`UXR-R5 ${label(name)} with nothing saved opens in the system setting (dark system -> dark, light -> light); a saved choice and ?mode still win`, { skip: NO_PW, timeout: 60000 }, async () => {
    let page = await openAny(name, { colorScheme: "dark" });
    try { assert.ok(await isDarkPage(page), `${label(name)}: system dark, nothing saved, page is ${(await looks(page)).page}`); } finally { await page.close(); }
    page = await openAny(name, { colorScheme: "light" });
    try { assert.ok(!(await isDarkPage(page)), `${label(name)}: system light, page is dark`); } finally { await page.close(); }
    page = await openAny(name, { colorScheme: "dark", storage: { "building-blocks-site-mode": "light" } });
    try { assert.ok(!(await isDarkPage(page)), `${label(name)}: saved light on a dark system, page is dark`); } finally { await page.close(); }
    page = await openAny(name, { colorScheme: "dark", query: "?mode=light" });
    try { assert.ok(!(await isDarkPage(page)), `${label(name)}: ?mode=light on a dark system, page is dark`); } finally { await page.close(); }
  });
}

// ---------- UXR-R6: the switch is a 44 x 44 target on a phone ----------
for (const name of [null, "Button"]) {
  test(`UXR-R6 ${label(name)} at 390 px: Light and Dark each have at least a 44 x 44 tap area`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await openAny(name, { width: 390, height: 844 });
    try {
      for (const b of ["Light", "Dark"]) {
        const box = await page.getByRole("button", { name: b, exact: true }).boundingBox();
        assert.ok(box, `no ${b} button`);
        assert.ok(box.width >= 44 && box.height >= 44, `${b} tap area ${box.width} x ${box.height}, want at least 44 x 44`);
      }
    } finally { await page.close(); }
  });
}

// ---------- UXR-R8: Usage code uses only what the package exports (no story-only wrappers) ----------
const nativeExports = () => {
  const src = fs.readFileSync(path.join(ROOT, "src", "native", "index.ts"), "utf8");
  return new Set([...src.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(",").map((s) => s.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop()).filter(Boolean)));
};
const declaredIn = (code) => new Set([...code.matchAll(/\b(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]));
const importedFrom = (code, from) => new Set([...code.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)].filter((m) => m[2] === from).flatMap((m) => m[1].split(",").map((s) => s.trim()).filter(Boolean)));

for (const name of PAGES) {
  test(`UXR-R8 ${name} Usage code has no <Frame> and every component tag is exported by the package or defined in the snippet`, async () => {
    const { pageData } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
    const usage = pageData(name).usage;
    assert.doesNotMatch(usage, /<Frame\b/, `${name}: Usage wraps the example in the story-only <Frame>`);
    const exported = nativeExports();
    const imported = importedFrom(usage, "@holroyd/building-blocks/native");
    for (const n of imported) assert.ok(exported.has(n), `${name}: Usage imports ${n}, which @holroyd/building-blocks/native does not export`);
    const local = declaredIn(usage);
    const tags = [...new Set([...usage.matchAll(/<([A-Z][\w$]*)/g)].map((m) => m[1]))];
    const unknown = tags.filter((t) => !(imported.has(t) && exported.has(t)) && !local.has(t));
    assert.deepEqual(unknown, [], `${name}: Usage uses tags that are neither exported nor defined:\n${usage}`);
  });
}

// QA-R1 (found writing UXR-R8): Button and Toast Usage call `noop`, a story helper the snippet neither imports nor
// defines, so the copied code throws "noop is not defined". No story helper may appear in Usage undeclared.
for (const name of PAGES) {
  test(`QA-R1 ${name} Usage code uses no story helper (noop, Frame, LIGHT, DARK...) it does not define`, async () => {
    const { pageData } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
    const usage = pageData(name).usage;
    const helpers = [...fs.readFileSync(path.join(ROOT, "src", "native", "stories", "helpers.tsx"), "utf8").matchAll(/export\s+(?:const|function|let)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
    const local = declaredIn(usage);
    const used = helpers.filter((h) => new RegExp(`(^|[^\\w$.'"])${h.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")}(?![\\w$])`).test(usage) && !local.has(h));
    assert.deepEqual(used, [], `${name}: Usage uses story helpers it does not define:\n${usage}`);
  });
}

// ---------- UXR-R9: no page lead says "Easy view" ----------
test("UXR-R9 the generated lead of every component page avoids the jargon \"Easy view\"", async () => {
  const { pageData } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
  const bad = PAGES.map((n) => [n, pageData(n).lead]).filter(([, l]) => /easy\s*view/i.test(l));
  assert.deepEqual(bad, [], "leads that say Easy view");
});

for (const name of ALL) {
  test(`UXR-R9 ${label(name)} page lead as shown does not say "Easy view"`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await openAny(name);
    try { assert.doesNotMatch((await leadText(page)) ?? "", /easy\s*view/i); } finally { await page.close(); }
  });
}

// ---------- ARC-R5: old Storybook ?path= links on the site root land in Storybook ----------
for (const p of ["/docs/native-button--docs", "/story/native-button--light"]) {
  test(`ARC-R5 ${SITE_BASE}?path=${p} redirects to ${SITE_BASE}storybook/?path=${p}`, { skip: NO_PW, timeout: 60000 }, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(`${srv.base}?path=${p}`, { waitUntil: "load" });
      const want = `${srv.base}storybook/?path=${p}`;
      await page.waitForURL((u) => u.pathname === `${SITE_BASE}storybook/` && u.searchParams.get("path") === p, { timeout: 5000 }).catch(() => {});
      const got = new URL(page.url());
      assert.equal(`${got.origin}${got.pathname}?path=${got.searchParams.get("path")}`, want, `stayed at ${page.url()}`);
    } finally { await page.close(); }
  });
}

test(`ARC-R5 guard: ${SITE_BASE} and ${SITE_BASE}?mode=dark stay on the Introduction (no redirect without ?path=)`, { skip: NO_PW, timeout: 60000 }, async () => {
  for (const q of ["", "?mode=dark"]) {
    const page = await openAny(null, { query: q });
    try { assert.equal(new URL(page.url()).pathname, SITE_BASE, `${q || "(no query)"} left the Introduction: ${page.url()}`); } finally { await page.close(); }
  }
});
