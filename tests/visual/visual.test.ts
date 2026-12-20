// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// VB-0..VB-8 (visual baselines for the 20 most-used components): the parts that run without a browser.
// The capture and compare run is tests/visual/visual.browser.test.mjs (Chromium, built Storybook, 390 px, light and
// dark); it skips, printing why, when there is no Chromium or no build (this sandbox, `npm test`).
// The helpers are ES modules, so they are driven through `node` here.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'tests', 'visual');
const LIB = path.join(DIR, 'visual-lib.mjs');
const PNG = path.join(DIR, 'png.mjs');
const LIST = path.join(DIR, 'components.mjs');
const BROWSER = path.join(DIR, 'visual.browser.test.mjs');
const UPDATE = path.join(DIR, 'update-baselines.mjs');
const DOC = path.join(ROOT, 'docs', 'eng', 'VISUAL-BASELINES.md');

/** Runs an ES module snippet with `L` (lib), `P` (png) and `C` (the list) in scope; returns what it prints as JSON. */
function run<T>(body: string): T {
  const code = `import * as L from ${JSON.stringify(LIB)}; import * as P from ${JSON.stringify(PNG)}; import * as C from ${JSON.stringify(LIST)};\nconst out = await (async () => { ${body} })();\nprocess.stdout.write(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`node exited ${r.status}: ${r.stderr}`);
  return JSON.parse(r.stdout) as T;
}

describe('VB-0/VB-1 the list of 20 components', () => {
  it('VB-0 the list, lib, PNG helper, browser test, update script and doc exist', () => {
    expect([LIB, PNG, LIST, BROWSER, UPDATE, DOC].filter((f) => !fs.existsSync(f)).map((f) => path.relative(ROOT, f))).toEqual([]);
  });

  it('VB-1 exactly 20 different names, each with a Light and a Dark story; 390 px; light and dark', () => {
    const r = run<{ n: number; unique: number; width: number; modes: string[]; noStory: string[] }>(`
      const idx = L.indexFromSources(process.cwd());
      const noStory = C.VISUAL_COMPONENTS.flatMap((name) => C.MODES.filter((m) => !L.storyFor(idx, name, m)).map((m) => name + ' ' + m));
      return { n: C.VISUAL_COMPONENTS.length, unique: new Set(C.VISUAL_COMPONENTS).size, width: C.VIEWPORT.width, modes: C.MODES, noStory };`);
    expect(r).toEqual({ n: 20, unique: 20, width: 390, modes: ['light', 'dark'], noStory: [] });
  });

  it('VB-1 storyFor picks the Light story for light and the Dark story for dark', () => {
    const r = run<(string | null)[]>("const idx = L.indexFromSources(process.cwd()); return [L.storyFor(idx, 'Button', 'light'), L.storyFor(idx, 'Button', 'dark'), L.storyFor(idx, 'Nope', 'light')];");
    expect(r).toEqual(['native-button--light', 'native-button--dark', null]);
  });

  it('VB-1 story ids built from the files match Storybook\'s naming (checked against a real build, Dec 20)', () => {
    const r = run<string[]>("return ['Light', 'Dark', 'LongWrapped320', 'SeveralOpenLight'].map(L.exportToId);");
    expect(r).toEqual(['light', 'dark', 'long-wrapped-320', 'several-open-light']);
  });

  it('VB-1 the ranking that picked the list counts uses in src, leaving out tests and the component\'s own story', () => {
    const r = run<{ name: string; uses: number }[]>('return L.rankComponents(process.cwd());');
    expect(r.length).toBeGreaterThanOrEqual(20);
    expect(r[0]?.name).toBe('Txt');
    for (let i = 1; i < r.length; i++) expect(r[i - 1]?.uses ?? 0).toBeGreaterThanOrEqual(r[i]?.uses ?? 0);
  });
});

describe('VB-2 a missing baseline is named', () => {
  it('VB-2 missingBaselines lists every name and mode with no PNG in the folder', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vb2-'));
    fs.writeFileSync(path.join(dir, 'Button-light.png'), 'x');
    const r = run<string[]>(`return L.missingBaselines(['Button', 'Card'], ['light', 'dark'], ${JSON.stringify(dir)});`);
    expect(r).toEqual(['Button-dark.png', 'Card-light.png', 'Card-dark.png']);
  });

  it('VB-2 BUG-1 each shot\'s plan: update writes; otherwise a missing baseline fails before comparing, and one that exists is compared', () => {
    const r = run<string[]>(`return [
      L.shotPlan({ update: true, exists: false }), L.shotPlan({ update: true, exists: true }),
      L.shotPlan({ update: false, exists: false }), L.shotPlan({ update: false, exists: true })];`);
    expect(r).toEqual(['write', 'write', 'missing', 'compare']);
  });

  it('VB-2 the committed folder holds only listed names and modes, each image under 150 KB', () => {
    const r = run<{ strays: string[]; big: string[] }>(`
      const dir = L.BASELINE_DIR;
      const want = new Set(C.VISUAL_COMPONENTS.flatMap((n) => C.MODES.map((m) => L.baselineName(n, m))));
      const fs = await import('node:fs');
      const have = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.png')) : [];
      return { strays: have.filter((f) => !want.has(f)), big: have.filter((f) => fs.statSync(dir + '/' + f).size > 150 * 1024) };`);
    expect(r).toEqual({ strays: [], big: [] });
  });
});

describe('VB-3/VB-4 PNG reading and comparing', () => {
  it('VB-3 encodePng then decodePng gives the same pixels back (RGBA, 3 x 2)', () => {
    const r = run<{ w: number; h: number; same: boolean }>(`
      const data = Buffer.from([255,0,0,255, 0,255,0,255, 0,0,255,255, 10,20,30,40, 50,60,70,80, 90,100,110,120]);
      const img = P.decodePng(P.encodePng({ width: 3, height: 2, data }));
      return { w: img.width, h: img.height, same: Buffer.compare(img.data, data) === 0 };`);
    expect(r).toEqual({ w: 3, h: 2, same: true });
  });

  it('VB-3 decodePng undoes every PNG row filter (Sub, Up, Average, Paeth) and RGB images', () => {
    const r = run<boolean[]>(`
      const zlib = await import('node:zlib');
      const w = 4, h = 3;
      const px = Buffer.alloc(w * h * 3); for (let i = 0; i < px.length; i++) px[i] = (i * 37 + 11) % 256;
      const raw = [];
      const paeth = (a, b, c) => { const p = a + b - c; const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
      for (let y = 0; y < h; y++) {
        const f = (y % 4) + 1; raw.push(f);
        for (let x = 0; x < w * 3; x++) {
          const cur = px[y * w * 3 + x], a = x >= 3 ? px[y * w * 3 + x - 3] : 0, b = y > 0 ? px[(y - 1) * w * 3 + x] : 0, c = x >= 3 && y > 0 ? px[(y - 1) * w * 3 + x - 3] : 0;
          const pred = f === 1 ? a : f === 2 ? b : f === 3 ? Math.floor((a + b) / 2) : paeth(a, b, c);
          raw.push((cur - pred + 256) % 256);
        }
      }
      const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(P.crc32(td)); return Buffer.concat([len, td, crc]); };
      const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
      const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.from(raw))), chunk('IEND', Buffer.alloc(0))]);
      const img = P.decodePng(png);
      const ok = [];
      for (let i = 0; i < w * h; i++) ok.push(img.data[i*4] === px[i*3] && img.data[i*4+1] === px[i*3+1] && img.data[i*4+2] === px[i*3+2] && img.data[i*4+3] === 255);
      return ok;`);
    expect(r.every(Boolean)).toBe(true);
  });

  it('VB-3 decodePng refuses what it cannot read (not a PNG, interlaced, 16-bit)', () => {
    const r = run<string[]>(`
      const tryIt = (b) => { try { P.decodePng(b); return 'read'; } catch (e) { return String(e.message); } };
      const good = P.encodePng({ width: 1, height: 1, data: Buffer.from([1,2,3,4]) });
      const patch = (off, v) => { const b = Buffer.from(good); b[off] = v; const crc = P.crc32(b.subarray(12, 29)); b.writeUInt32BE(crc, 29); return b; };
      return [tryIt(Buffer.from('hello')), tryIt(patch(28, 1)), tryIt(patch(24, 16))];`);
    expect(r[0]).toMatch(/not a PNG/);
    expect(r[1]).toMatch(/interlaced/);
    expect(r[2]).toMatch(/8-bit/);
  });

  it('VB-4 compare: same pixels pass; a different size fails; a few off pixels pass; many fail, with a diff image', () => {
    const r = run<{ same: boolean; size: [boolean, string]; few: boolean; many: [boolean, string, boolean] }>(`
      const img = (w, h, f) => { const d = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) { const [r, g, b] = f(i); d[i*4] = r; d[i*4+1] = g; d[i*4+2] = b; d[i*4+3] = 255; } return P.encodePng({ width: w, height: h, data: d }); };
      const base = img(100, 100, () => [200, 200, 200]);
      const few = img(100, 100, (i) => (i < 5 ? [0, 0, 0] : [200, 200, 200]));
      const many = img(100, 100, (i) => (i < 500 ? [0, 0, 0] : [200, 200, 200]));
      const a = L.compareImages(base, base), b = L.compareImages(base, img(100, 90, () => [200, 200, 200])), c = L.compareImages(base, few), d = L.compareImages(base, many);
      return { same: a.ok, size: [b.ok, b.reason], few: c.ok, many: [d.ok, d.reason, P.decodePng(d.diff).width === 100] };`);
    expect(r.same).toBe(true);
    expect(r.size[0]).toBe(false);
    expect(r.size[1]).toMatch(/size/);
    expect(r.few).toBe(true);
    expect(r.many[0]).toBe(false);
    expect(r.many[1]).toMatch(/500 pixels/);
    expect(r.many[2]).toBe(true);
  });

  it('VB-4 small colour noise (anti-aliasing, at most 24 per channel) is not a difference', () => {
    const r = run<boolean>(`
      const img = (v) => { const d = Buffer.alloc(16 * 4); for (let i = 0; i < 16; i++) { d[i*4] = v; d[i*4+1] = v; d[i*4+2] = v; d[i*4+3] = 255; } return P.encodePng({ width: 4, height: 4, data: d }); };
      return L.compareImages(img(100), img(120)).ok;`);
    expect(r).toBe(true);
  });
});

describe('VB-5/VB-6 without a browser: skip and say why; the update step is explicit', () => {
  const env = { ...process.env, VISUAL_STORYBOOK: path.join(ROOT, 'no-such-storybook-build') };

  it('VB-5 skipReason names what is missing, in order: Playwright, Chromium, the Storybook build', () => {
    const r = run<(string | null)[]>(`
      const noPw = () => { throw new Error('Cannot find module playwright'); };
      const pw = (exe) => () => ({ chromium: { executablePath: () => exe } });
      return [
        L.skipReason({ loadPlaywright: noPw, storybookDir: '/sb', exists: () => true }),
        L.skipReason({ loadPlaywright: pw('/chrome'), storybookDir: '/sb', exists: (p) => p !== '/chrome' }),
        L.skipReason({ loadPlaywright: pw('/chrome'), storybookDir: '/sb', exists: (p) => p === '/chrome' }),
        L.skipReason({ loadPlaywright: pw('/chrome'), storybookDir: '/sb', exists: () => true }),
      ];`);
    expect(r[0]).toMatch(/Playwright/);
    expect(r[1]).toMatch(/Chromium/);
    expect(r[2]).toMatch(/Storybook build/);
    expect(r[3]).toBeNull();
  });

  it('VB-5 the browser test with no build exits 0 and prints "visual: SKIP <reason>"', () => {
    const r = spawnSync(process.execPath, ['--test', BROWSER], { cwd: ROOT, encoding: 'utf8', env: { ...env, VISUAL_REQUIRE_BROWSER: '' } });
    expect({ status: r.status, said: /visual: SKIP \S/.test(r.stdout + r.stderr) }).toEqual({ status: 0, said: true });
  });

  it('VB-5 with VISUAL_REQUIRE_BROWSER=1 (the Mac dispatch job) the same skip is a failure', () => {
    const r = spawnSync(process.execPath, ['--test', BROWSER], { cwd: ROOT, encoding: 'utf8', env: { ...env, VISUAL_REQUIRE_BROWSER: '1' } });
    expect(r.status).not.toBe(0);
  });

  it('VB-6 updating is a separate, explicit step: only VISUAL_UPDATE=1 writes baselines, and the update script is what sets it', () => {
    const r = run<{ plain: boolean; one: boolean; yes: boolean }>("return { plain: L.updateMode({}), one: L.updateMode({ VISUAL_UPDATE: '1' }), yes: L.updateMode({ VISUAL_UPDATE: 'yes' }) };");
    expect(r).toEqual({ plain: false, one: true, yes: false });
    const script = fs.existsSync(UPDATE) ? fs.readFileSync(UPDATE, 'utf8') : '';
    expect(script).toMatch(/VISUAL_UPDATE/);
  });

  it('VB-6 the update script with no build says why and exits non-zero (it never pretends it wrote images)', () => {
    const r = spawnSync(process.execPath, [UPDATE], { cwd: ROOT, encoding: 'utf8', env });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toMatch(/visual: SKIP|cannot run/);
  });
});

describe('VB-7 how to update a baseline on purpose is written down', () => {
  it('VB-7 docs/eng/VISUAL-BASELINES.md names the update script, the Mac dispatch, the list file and the size rule', () => {
    const doc = fs.existsSync(DOC) ? fs.readFileSync(DOC, 'utf8') : '';
    for (const s of ['tests/visual/update-baselines.mjs', 'mac-bb-browser', 'update_baselines', 'tests/visual/components.mjs', '150 KB']) expect({ s, has: doc.includes(s) }).toEqual({ s, has: true });
  });
});
