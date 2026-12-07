// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FDF-2, 4, 5, 6, 8, 11..17 (docs/product/SPEC-FRONT-DOOR-FINISH.md) in a real browser: the front door page at
// site/public/front-door/index.html, both doors (3D swarm and vending machine), at 390x844 and 1280x800.
// Written first (red) by qa-tdd, 2026-12-07, before the build. The static-source checks live in tests/site-front-door.test.ts.
// Browser cases need Playwright with Chromium and skip, labeled, where it is missing (CI's npm test job), like the SITE-* browser tests.
//
// DOM CONTRACT the engineer builds to (the spec leaves names open; these are the hooks this file reads):
//   <script type="application/json" id="parts-data">[{n,d,g,i,p}]</script>  the generated list: name, one-line description, group,
//       import line, has-preview flag. Every other place reads it; there is no hand-typed part array (FDF-12).
//   body[data-door="swarm"] on index.html when the swarm is showing (List view or the swarm; WebGL and motion permitting).
//   buttons named "3D swarm" and "Vending machine" in the header (aria-pressed), the chooser (FDF-13). The machine door is a
//       separate page, site/public/front-door/machine.html (built by another thread). Choosing it saves one localStorage key and
//       navigates there. While machine.html does not exist, the "Vending machine" button is disabled (disabled or aria-disabled)
//       or hidden, with a visible reason on the page (words like "coming soon" or "not available"). The page must keep
//       connect-src 'none' (FD-9), so how it learns the file exists is the engineer's call (no fetch).
//   #showall (button "Show all") opens #drawer; #drawer-q is its labelled text box; #drawer button[data-n] one per part;
//       the text "No parts match" shows when the filter finds nothing (FDF-2). One drawer serves both doors.
//   #lv toggles List view; #listview .lcard[data-n] one per part; #q the dock input, #log the reply area, #chips the chip row.
//   window.__m = { mode: 'swarm'|'focus'|..., cards: [names drawn in the swarm] } (swarm hook; mode exists today).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { hasPlaywright } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIR = path.join(ROOT, "site", "public", "front-door");
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";
const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const FAKE = { n: "Zzfakepart", g: "Layout", d: "A fake part for tests.", i: "import { Zzfakepart } from '@holroyd/building-blocks/native';", p: false };
const LONG = "x".repeat(400);
const SHOTS = path.join(os.tmpdir(), "fdf-shots");
const GL_ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

let server = null; let base = ""; let browser = null; let machineStub = false;
before(async () => {
  if (NO_PW) return;
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/front-door\//, "");
    if (p === "machine.html" && machineStub) { res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>machine stub</title><body data-door=\"machine\"><div id=\"machine\">stub</div>"); return; }
    const f = path.join(DIR, p === "" ? "index.html" : p);
    if (!f.startsWith(DIR) || !fs.existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type": f.endsWith(".js") ? "text/javascript" : "text/html" }).end(fs.readFileSync(f));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/front-door/`;
  const { loadPlaywright } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-code-check.mjs")).href);
  browser = await loadPlaywright().chromium.launch({ args: GL_ARGS });
  fs.mkdirSync(SHOTS, { recursive: true });
});
after(async () => { await browser?.close(); server?.close(); });

/** Opens the page. fake: parts added to the generated list before the page runs; noGL, lsThrow: stubs; door: click the chooser. */
async function open({ stub = false, vp = PHONE, reduced = false, noGL = false, lsThrow = false, fake = [], saved = null, door = null } = {}) {
  machineStub = stub;
  const ctx = await browser.newContext({ viewport: vp, reducedMotion: reduced ? "reduce" : "no-preference" });
  const errors = [];
  const page = await ctx.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(({ noGL, lsThrow, saved }) => {
    if (noGL) { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : g.call(this, t, ...a); }; }
    if (lsThrow) Object.defineProperty(window, "localStorage", { get() { throw new Error("denied"); } });
    else if (saved) try { for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v); } catch { /* ignore */ }
  }, { noGL, lsThrow, saved });
  await page.route("**/front-door/", async (route) => {
    const r = await route.fetch(); let body = (await r.text()).replace(/const MACHINE_READY=(?:true|false);/, `const MACHINE_READY=${stub};`); // the page learns of machine.html from this build-time constant (CSP keeps connect-src none), so the stubbed file flips it
    if (fake.length) body = body.replace(/(<script[^>]*id="parts-data"[^>]*>)([\s\S]*?)(<\/script>)/, (m, a, j, c) => a + JSON.stringify([...JSON.parse(j), ...fake]) + c);
    await route.fulfill({ response: r, body });
  });
  await page.goto(base);
  await page.waitForFunction(() => document.body?.dataset.door || location.pathname.endsWith("machine.html"), null, { timeout: 4000 });
  if (door) await goDoor(page, door);
  return { page, ctx, errors };
}
/** Makes sure the swarm door is showing on index.html (the machine door is another page, tested elsewhere). */
const goDoor = async (page, d) => {
  assert.equal(d, "swarm");
  if (await page.evaluate(() => document.body.dataset.door) === d) return;
  await page.getByRole("button", { name: "3D swarm" }).click();
  await page.waitForFunction((x) => document.body.dataset.door === x, d);
};
const partsData = (page) => page.evaluate(() => JSON.parse(document.getElementById("parts-data").textContent));
const visible = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return c.display !== "none" && c.visibility !== "hidden" && r.width > 0 && r.height > 0; }, sel);
const rect = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const overlap = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const ask = async (page, q) => { await page.fill("#q", q); await page.press("#q", "Enter"); };
const done = async ({ ctx, errors }) => { await ctx.close(); return errors; };

test("FDF-2 Show all opens a searchable drawer: 'but' finds Button, 'zzz' says No parts match, the box has a label", { skip: NO_PW }, async () => {
  const s = await open({ door: "swarm" }); const { page } = s;
  const n = (await partsData(page)).length;
  await page.getByRole("button", { name: "Show all" }).click();
  assert.equal(await page.locator("#drawer button[data-n]").count(), n, "the drawer lists every part");
  const box = page.getByLabel(/search|filter|find/i);
  await box.fill("BUT");
  assert.ok(await page.locator('#drawer button[data-n="Button"]').isVisible(), "case-insensitive 'but' finds Button");
  await box.fill("zzz");
  assert.ok(await page.getByText("No parts match").isVisible());
  assert.deepEqual(await done(s), []);
});

test("FDF-2 Escape closes the drawer and returns focus to Show all; tapping a part closes it and focuses that card (also in List view and with reduced motion)", { skip: NO_PW }, async () => {
  for (const reduced of [false, true]) {
    const s = await open({ reduced, door: reduced ? null : "swarm" }); const { page } = s;
    await page.click("#showall"); assert.ok(await visible(page, "#drawer"));
    await page.keyboard.press("Escape");
    assert.ok(!(await visible(page, "#drawer")), `drawer closed (reduced=${reduced})`);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "showall");
    await page.click("#lv");
    await page.click("#showall"); await page.fill("#drawer-q", "Toast"); await page.click('#drawer button[data-n="Toast"]');
    assert.ok(!(await visible(page, "#drawer")));
    assert.equal(await page.evaluate(() => document.activeElement?.dataset?.n), "Toast", "List view card focused");
    await done(s);
  }
});

test("FDF-4 UXFD3-R1 List view hides #back, #use, #focusbar, has 56px top padding and no item under the header (390 and 1280)", { skip: NO_PW }, async () => {
  for (const vp of [PHONE, LAPTOP]) {
    const s = await open({ vp, door: "swarm" }); const { page } = s;
    await page.click("#showall"); await page.click('#drawer button[data-n="Button"]'); // focus a card first, the case that overlapped
    await page.click("#lv");
    for (const id of ["back", "use", "focusbar"]) assert.ok(!(await visible(page, `#${id}`)), `#${id} hidden in List view at ${vp.width}`);
    assert.ok(parseFloat(await page.evaluate(() => getComputedStyle(document.getElementById("listview")).paddingTop)) >= 56);
    const head = await rect(page, "header.top"); const first = await rect(page, "#listview .lcard");
    assert.ok(first.t >= head.b, `first list item (${first.t}) sits below the header (${head.b})`);
    assert.ok(!(await visible(page, "#hero")) || !overlap(await rect(page, "#hero"), first), "no item under the hero");
    await done(s);
  }
});

test("FDF-5 UXFD3-R3 a focused card: the back button does not cover the description and '4 of 4' is gone (390 and 1280)", { skip: NO_PW }, async () => {
  for (const vp of [PHONE, LAPTOP]) {
    const s = await open({ vp, door: "swarm" }); const { page } = s;
    await page.click("#showall"); await page.click('#drawer button[data-n="Button"]');
    await page.waitForFunction(() => window.__m?.mode === "focus");
    await page.waitForTimeout(700);
    assert.doesNotMatch(await page.locator("#focusbar").innerText(), /\d+ of \d+/);
    const back = await rect(page, "#back");
    for (const sel of ["#fname", "#fdesc"]) assert.ok(!overlap(back, await rect(page, sel)), `${sel} clear of #back at ${vp.width}`);
    await done(s);
  }
});

test("FDF-6 UXFD3-R4 a 400 character reply is fully readable and the chips sit in one scrolling row of 44px chips (390)", { skip: NO_PW }, async () => {
  const s = await open({ fake: [{ ...FAKE, d: LONG }], door: "swarm" }); const { page } = s;
  const chips = await page.evaluate(() => { const row = document.getElementById("chips"); const c = getComputedStyle(row); const k = [...row.querySelectorAll("button,.chip")]; return { wrap: c.flexWrap, ox: c.overflowX, tops: [...new Set(k.map((e) => Math.round(e.getBoundingClientRect().top)))].length, minH: Math.min(...k.map((e) => e.getBoundingClientRect().height)), n: k.length }; });
  assert.deepEqual({ wrap: chips.wrap, tops: chips.tops, ok: chips.n > 0 && chips.minH >= 44 && ["auto", "scroll"].includes(chips.ox) }, { wrap: "nowrap", tops: 1, ok: true });
  await ask(page, "Zzfakepart");
  await page.waitForFunction(() => document.getElementById("log").innerText.includes("xxxxxxxx"));
  const r = await page.evaluate(() => { const l = document.getElementById("log"); l.scrollTop = l.scrollHeight; const last = document.createRange(); last.selectNodeContents(l.lastElementChild || l); const lr = l.getBoundingClientRect(); const t = last.getBoundingClientRect(); return { h: lr.height, bottomOk: t.bottom <= lr.bottom + 1, topOk: t.top >= 0, dockBottom: document.querySelector(".dock").getBoundingClientRect().bottom <= innerHeight + 1 }; });
  assert.ok(r.h >= 80, `the reply area shows at least four lines (${r.h}px)`);
  assert.deepEqual({ bottomOk: r.bottomOk, dockBottom: r.dockBottom }, { bottomOk: true, dockBottom: true });
  await page.screenshot({ path: path.join(SHOTS, "390-dock-long-reply.png") });
  await done(s);
});

test("FDF-7 UXFD3-R5 the hero is on screen at 390x844 and at 1280x800 keeps a 16px gutter", { skip: NO_PW }, async () => {
  for (const vp of [PHONE, LAPTOP]) {
    const s = await open({ vp, door: "swarm" }); const { page } = s;
    const h = await rect(page, "#hero .h"); const head = await rect(page, "header.top");
    assert.ok(h.l >= 16 && h.r <= vp.width && h.t >= head.b - 1 && h.b <= vp.height, `hero line inside the screen at ${vp.width}`);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await done(s);
  }
});

test("FDF-8 R8 only one visible Use button when a part is focused and in the tray", { skip: NO_PW }, async () => {
  const s = await open({ door: "swarm" }); const { page } = s;
  await page.click("#showall"); await page.click('#drawer button[data-n="Button"]');
  await page.waitForFunction(() => window.__m?.mode === "focus"); await page.waitForTimeout(600);
  await page.click("#use");
  const uses = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => /^Use\b/.test(b.textContent.trim()) && b.getBoundingClientRect().width > 0 && getComputedStyle(b).display !== "none").length);
  assert.ok(uses <= 1, `${uses} visible Use buttons`);
  assert.doesNotMatch(await page.locator("body").innerText(), /Served for you/);
  await done(s);
});

test("FDF-12 a fake part added to the generated list appears in all five places (swarm cards, drawer, List view, reply lookup; the machine page reads the same list, tested by its own thread)", { skip: NO_PW }, async () => {
  const s = await open({ fake: [FAKE], door: "swarm" }); const { page } = s;
  assert.ok((await page.evaluate(() => window.__m.cards)).includes("Zzfakepart"), "swarm cards");
  await page.click("#showall"); await page.fill("#drawer-q", "zzfake");
  assert.ok(await page.locator('#drawer button[data-n="Zzfakepart"]').isVisible(), "drawer");
  await page.keyboard.press("Escape");
  await page.click("#lv");
  assert.equal(await page.locator('#listview .lcard[data-n="Zzfakepart"]').count(), 1, "List view");
  await page.click("#lv");
  await ask(page, "Zzfakepart");
  await page.waitForFunction(() => document.getElementById("log").innerText.includes("Zzfakepart") || document.getElementById("tray").innerText.includes("Zzfakepart"));
  assert.deepEqual(await done(s), []);
});

test("FDF-13 default door: with machine.html present, reduced motion or no WebGL (even with a saved swarm) lands on it; without it the page falls back to List view; a throwing localStorage gives no error", { skip: NO_PW }, async () => {
  const onMachine = (page) => page.waitForURL(/machine\.html/);
  let s = await open({ stub: true, reduced: true }); await onMachine(s.page); await done(s);
  s = await open({ stub: true, noGL: true, saved: { "front-door-choice": "swarm", door: "swarm", choice: "swarm" } }); await onMachine(s.page); await done(s);
  s = await open({ stub: false, noGL: true }); assert.equal(await s.page.getAttribute("#lv", "aria-pressed"), "true", "no WebGL and no machine page: List view, never a dead swarm"); assert.deepEqual(s.errors.filter((e) => !/Failed to load resource/.test(e)), []); await s.ctx.close();
  s = await open({ stub: true, lsThrow: true }); assert.deepEqual(s.errors.filter((e) => !/Failed to load resource/.test(e)), []); await s.ctx.close();
  s = await open({ stub: true }); assert.equal(await s.page.evaluate(() => document.body.dataset.door), "swarm", "first visit with WebGL and motion: swarm (needs WebGL in this sandbox)"); await done(s);
});

test("FDF-13 the chooser: labelled 44px buttons with aria-pressed; choosing the machine saves one localStorage key, goes to machine.html and is read on the next load; no cookies", { skip: NO_PW }, async () => {
  const s = await open({ stub: true }); const { page } = s;
  const sw = page.getByRole("button", { name: "3D swarm" }); const vm = page.getByRole("button", { name: "Vending machine" });
  for (const b of [sw, vm]) { const bb = await b.boundingBox(); assert.ok(bb.height >= 44 && bb.width >= 44); }
  assert.equal(await sw.getAttribute("aria-pressed"), "true"); assert.equal(await vm.getAttribute("aria-pressed"), "false");
  assert.ok(await vm.isEnabled(), "enabled while machine.html exists");
  await vm.click(); await page.waitForURL(/machine\.html/);
  assert.equal(await page.evaluate(() => Object.keys(localStorage).length), 1, "one key");
  assert.equal(await page.evaluate(() => document.cookie), "");
  await page.goto(base); await page.waitForURL(/machine\.html/); // saved choice wins on load
  await done(s);
});

// UXFD4-R1 (decision, Dec 7) deliberately REPLACES the earlier "disabled with a visible reason / Coming soon" test: while machine.html
// does not exist (MACHINE_READY false) the whole chooser group (.seg, both buttons, #vm-why, #sw-why) is hidden or absent, and no
// "Coming soon" text is visible. The enabled path (stub true) is kept by the "FDF-13 the chooser" test above.
test("FDF-13 UXFD4-R1 while machine.html does not exist the whole chooser is hidden: no Vending machine button, no 'Coming soon' (390 and 1280); with it the chooser shows", { skip: NO_PW }, async () => {
  for (const vp of [PHONE, LAPTOP]) {
    const s = await open({ stub: false, vp }); const { page } = s;
    assert.equal(await visible(page, ".seg"), false, "chooser group hidden");
    assert.equal(await visible(page, "#door-machine"), false, "Vending machine button hidden or absent");
    assert.equal(await visible(page, "#door-swarm"), false, "3D swarm button of the chooser hidden too (one option is not a choice)");
    assert.equal(await visible(page, "#vm-why"), false);
    assert.doesNotMatch(await page.locator("body").innerText(), /coming soon/i);
    assert.equal(page.url().includes("machine.html"), false);
    await s.ctx.close();
  }
  const t = await open({ stub: true });
  assert.equal(await visible(t.page, ".seg"), true, "chooser shows when machine.html exists");
  assert.equal(await visible(t.page, "#door-machine"), true);
  await t.ctx.close();
});

test("FDF-17 (swarm, chooser and List view scope) with reduced motion and no WebGL the page still offers List view, every button is labelled and there are no console errors", { skip: NO_PW }, async () => {
  const s = await open({ reduced: true, noGL: true }); const { page } = s;
  assert.ok(await visible(page, "#lv"), "List view reachable");
  const unlabelled = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => !b.textContent.trim() && !b.getAttribute("aria-label")).length);
  assert.equal(unlabelled, 0);
  assert.deepEqual(await done(s), []);
});

test("FDF-11 phone check: screenshots of the swarm views at 390x844 and the same at 1280x800, and 0 console errors", { skip: NO_PW }, async () => {
  for (const [vp, tag] of [[PHONE, "390"], [LAPTOP, "1280"]]) {
    const s = await open({ vp, door: "swarm", fake: [{ ...FAKE, d: LONG }] }); const { page } = s;
    const shot = (n) => page.screenshot({ path: path.join(SHOTS, `${tag}-${n}.png`) });
    await shot("swarm");
    await page.click("#showall"); await shot("drawer"); await page.click('#drawer button[data-n="Button"]');
    await page.waitForTimeout(700); await shot("focused");
    await page.click("#lv"); await shot("list"); await page.click("#lv");
    await ask(page, "Zzfakepart"); await page.waitForTimeout(300); await shot("dock-long-reply");
    assert.deepEqual(await done(s), [], `console errors at ${tag}`);
    for (const n of ["swarm", "drawer", "focused", "list", "dock-long-reply"]) assert.ok(fs.existsSync(path.join(SHOTS, `${tag}-${n}.png`)) && fs.statSync(path.join(SHOTS, `${tag}-${n}.png`)).size > 1000, `${tag}-${n}.png`);
  }
});

// ===== Round 2 (docs/reviews/2026-12-07-ux-front-door-finish.md, UXFD4-R2..R7), written red first by qa-tdd, 2026-12-07 =====
// HOOK the engineer adds (window.__m.proj, PROJECTION HELPER): returns { w, h, cards } for the swarm as it is drawn right now.
//   w, h: the stage's CSS size. cards: one entry per card currently shown in the swarm, { n, z, l, t, r, b, title } where
//   z is camera-space depth (smaller = nearer), l/t/r/b the projected card quad in stage CSS px, and title is the projected
//   rect {l,t,r,b} of the title text AS DRAWN on that card, or null when no title is drawn (rear cards draw none, UXFD4-R2).
//   Also window.__m.tints: { [group]: '#rrggbb' }, the plate tint of each group (UXFD4-R3).
const sleep = (page, ms) => page.waitForTimeout(ms);
const proj = (page) => page.evaluate(() => window.__m.proj());
const inter = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

test("FDF-8 UXFD4-R2 settled swarm: every title that is drawn is inside the stage and not covered by a nearer card; rear-half cards draw no title (390 and 1280, three moments)", { skip: NO_PW }, async () => {
  for (const vp of [PHONE, LAPTOP]) {
    const s = await open({ vp, door: "swarm" }); const { page } = s;
    await sleep(page, 1800);
    for (let k = 0; k < 3; k++) {
      const { w, cards } = await proj(page);
      assert.ok(cards.length >= 60, "cards projected");
      const zs = cards.map((c) => c.z).sort((a, b) => a - b); const mid = zs[Math.floor(zs.length / 2)];
      const rear = cards.filter((c) => c.z > mid); const titled = cards.filter((c) => c.title);
      assert.ok(titled.length >= 8, "some titles are drawn");
      assert.deepEqual(rear.filter((c) => c.title).map((c) => c.n), [], "rear-half cards draw no title");
      const outside = titled.filter((c) => c.title.l < 0 || c.title.r > w).map((c) => c.n);
      assert.deepEqual(outside, [], `titles cut by the stage edge at ${vp.width}`);
      const covered = titled.filter((c) => cards.some((o) => o !== c && o.z < c.z && inter(o, c.title))).map((c) => c.n);
      assert.deepEqual(covered, [], `titles covered by a nearer card at ${vp.width}`);
      await sleep(page, 1500);
    }
    await s.ctx.close();
  }
});

test("FDF-8 UXFD4-R4 laptop swarm 1280x800: the shell spans at least 80% of the stage width and is centred within 5% (three moments)", { skip: NO_PW }, async () => {
  const s = await open({ vp: LAPTOP, door: "swarm" }); const { page } = s;
  await sleep(page, 1800);
  for (let k = 0; k < 3; k++) {
    const { w, cards } = await proj(page);
    const l = Math.min(...cards.map((c) => c.l)); const r = Math.max(...cards.map((c) => c.r));
    assert.ok((r - l) / w >= 0.8, `extent ${((r - l) / w).toFixed(2)} of stage width`);
    assert.ok(Math.abs((l + r) / 2 - w / 2) / w <= 0.05, `centre off by ${(Math.abs((l + r) / 2 - w / 2) / w).toFixed(3)} of width`);
    await sleep(page, 1500);
  }
  await s.ctx.close();
});

test("FDF-10 UXFD4-R3 name-only cards use a generated plate: no 'No preview drawn' text, and each group has its own tint", { skip: NO_PW }, async () => {
  const src = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
  assert.doesNotMatch(src, /No preview drawn|for this part yet/);
  const s = await open({ door: "swarm" }); const { page } = s;
  const tints = await page.evaluate(() => window.__m.tints);
  const groups = [...new Set((await partsData(page)).map((p) => p.g))];
  assert.deepEqual(Object.keys(tints).sort(), groups.sort(), "one tint per group");
  assert.equal(new Set(Object.values(tints)).size, groups.length, "tints are distinct");
  await s.ctx.close();
});

test("FDF-8 UXFD4-R5 List view: a card that shows a picture does not repeat its name and description as visible text; its accessible name is kept", { skip: NO_PW }, async () => {
  const s = await open({ door: "swarm" }); const { page } = s;
  await page.click("#lv");
  const rows = await page.evaluate(() => [...document.querySelectorAll("#listview .lcard")].map((b) => ({ n: b.dataset.n, img: !!b.querySelector("img"), text: b.innerText.trim(), label: b.getAttribute("aria-label") || b.querySelector("img")?.alt || "" })));
  const withImg = rows.filter((r) => r.img);
  assert.ok(withImg.length >= 16, "the 16 drawn previews have pictures");
  assert.deepEqual(withImg.filter((r) => r.text !== "").map((r) => r.n), [], "no visible text repeated under a picture");
  assert.deepEqual(rows.filter((r) => !r.label.includes(r.n) && !r.text.includes(r.n)).map((r) => r.n), [], "every card still has its name as accessible name");
  await s.ctx.close();
});

test("FDF-6 UXFD4-R6 phone dock: at rest it is at most 32% of the viewport, after a sign-in ask too, and no log line is clipped at the top", { skip: NO_PW }, async () => {
  const s = await open({ door: "swarm" }); const { page } = s;
  assert.ok((await rect(page, ".dock")).h <= 0.32 * 844, "dock at rest");
  await page.getByRole("button", { name: "I need a sign-in form" }).click(); await sleep(page, 300);
  assert.ok((await rect(page, ".dock")).h <= 0.32 * 844, `dock after an ask is ${(await rect(page, ".dock")).h}px`);
  const clipped = await page.evaluate(() => { const lg = document.getElementById("log").getBoundingClientRect(); return [...document.getElementById("log").children].filter((c) => { const r = c.getBoundingClientRect(); return r.top < lg.top - 0.5 && r.bottom > lg.top + 1; }).map((c) => c.textContent.slice(0, 20)); });
  assert.deepEqual(clipped, [], "a line is cut at the top of the log");
  await s.ctx.close();
});

test("FDF-2 UXFD4-R7 Show all lists the parts alphabetically by shown name, case-insensitive", { skip: NO_PW }, async () => {
  const s = await open({ door: "swarm", fake: [{ ...FAKE, n: "aaLowerPart" }, { ...FAKE, n: "Zzfakepart" }] }); const { page } = s;
  await page.click("#showall");
  const names = await page.evaluate(() => [...document.querySelectorAll("#drawer-list button")].map((b) => b.dataset.n));
  const sorted = [...names].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  assert.deepEqual(names, sorted);
  assert.equal(names[0], "aaLowerPart");
  await s.ctx.close();
});
